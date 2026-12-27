import {
  buildDefaultEdgeStore,
  createEdgeSessionToken,
  extractEdgeBearerToken,
  hashPasswordEdge,
  isEdgeSetupRequired,
  jsonResponse,
  mergeAssistantConfig,
  mergeSiteOverrides,
  publicStorePayload,
  readEdgeStore,
  validateChangelogInput,
  validateProjectInput,
  validateRoadmapInput,
  verifyEdgeSessionToken,
  verifyPasswordEdge,
  writeEdgeStore,
  type PagesContext,
} from '../../../src/shared/cfBackend.ts';
import type { ChangelogEntry, ProjectItem, RoadmapItem } from '../../../src/data/content.ts';

async function parseJsonBody(request: Request): Promise<Record<string, unknown> | null> {
  try {
    const parsed = await request.json();
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

export async function onRequest(
  context: PagesContext<{ route?: string[] | string }>
): Promise<Response> {
  const { request, env, params } = context;
  const method = request.method.toUpperCase();
  const segments = Array.isArray(params.route)
    ? params.route
    : typeof params.route === 'string' && params.route
    ? params.route.split('/').filter(Boolean)
    : [];

  const [head, tail] = segments;

  // --- GET /api/admin/status ---
  if (method === 'GET' && head === 'status' && segments.length === 1) {
    const store = await readEdgeStore(env);
    const token = extractEdgeBearerToken(request);
    const authenticated = await verifyEdgeSessionToken(token, env);
    return jsonResponse({
      setupRequired: isEdgeSetupRequired(store, env),
      authenticated,
      envOverride: Boolean(env.ADMIN_PASSWORD && env.ADMIN_PASSWORD.length > 0),
      kvConfigured: Boolean(env.BURXK_KV),
    });
  }

  // --- POST /api/admin/setup ---
  if (method === 'POST' && head === 'setup' && segments.length === 1) {
    if (!env.BURXK_KV) {
      return jsonResponse(
        { error: 'Persistent admin setup requires BURXK_KV binding or ADMIN_PASSWORD environment variable in Cloudflare Pages.' },
        503
      );
    }
    const store = await readEdgeStore(env);
    if (!isEdgeSetupRequired(store, env)) {
      return jsonResponse({ error: 'Admin password is already configured.' }, 409);
    }
    const body = await parseJsonBody(request);
    const password = typeof body?.password === 'string' ? body.password : '';
    if (password.length < 6 || password.length > 128) {
      return jsonResponse({ error: 'Password must be between 6 and 128 characters.' }, 400);
    }
    store.adminAuth = await hashPasswordEdge(password);
    await writeEdgeStore(env, store);
    const token = await createEdgeSessionToken(env);
    return jsonResponse({ token, setupRequired: false });
  }

  // --- POST /api/admin/login ---
  if (method === 'POST' && head === 'login' && segments.length === 1) {
    const store = await readEdgeStore(env);
    if (isEdgeSetupRequired(store, env)) {
      return jsonResponse(
        { error: 'Initial admin setup required.', setupRequired: true },
        409
      );
    }
    const body = await parseJsonBody(request);
    const password = typeof body?.password === 'string' ? body.password : '';
    const valid = await verifyPasswordEdge(password, store, env);
    if (!valid) {
      return jsonResponse({ error: 'Invalid password.' }, 401);
    }
    const token = await createEdgeSessionToken(env);
    return jsonResponse({ token });
  }

  // --- POST /api/admin/logout ---
  if (method === 'POST' && head === 'logout' && segments.length === 1) {
    // Stateless HMAC tokens expire automatically; client discards token.
    return jsonResponse({ ok: true });
  }

  // All remaining routes require a verified Bearer session token
  const token = extractEdgeBearerToken(request);
  if (!(await verifyEdgeSessionToken(token, env))) {
    return jsonResponse({ error: 'Unauthorized' }, 401);
  }

  // Mutations persist via Cloudflare KV
  if (!env.BURXK_KV) {
    return jsonResponse(
      { error: 'BURXK_KV namespace binding is required to persist admin changes on Cloudflare Pages.' },
      503
    );
  }

  // --- POST /api/admin/change-password ---
  if (method === 'POST' && head === 'change-password' && segments.length === 1) {
    if (env.ADMIN_PASSWORD && env.ADMIN_PASSWORD.length > 0) {
      return jsonResponse(
        { error: 'Password is managed by ADMIN_PASSWORD environment variable.' },
        400
      );
    }
    const store = await readEdgeStore(env);
    const body = await parseJsonBody(request);
    const currentPassword = typeof body?.currentPassword === 'string' ? body.currentPassword : '';
    const newPassword = typeof body?.newPassword === 'string' ? body.newPassword : '';
    if (!(await verifyPasswordEdge(currentPassword, store, env))) {
      return jsonResponse({ error: 'Current password is incorrect.' }, 401);
    }
    if (newPassword.length < 6 || newPassword.length > 128) {
      return jsonResponse({ error: 'New password must be between 6 and 128 characters.' }, 400);
    }
    store.adminAuth = await hashPasswordEdge(newPassword);
    await writeEdgeStore(env, store);
    return jsonResponse({ ok: true });
  }

  // --- PROJECTS ---
  if (head === 'projects') {
    if (method === 'POST' && segments.length === 1) {
      const body = await parseJsonBody(request);
      const project = validateProjectInput(body);
      if (!project) return jsonResponse({ error: 'Invalid project payload.' }, 400);
      const store = await readEdgeStore(env);
      let uniqueId = project.id;
      let counter = 2;
      while (store.projects.some((p) => p.id === uniqueId)) {
        uniqueId = `${project.id}-${counter++}`;
      }
      project.id = uniqueId;
      store.projects.unshift(project);
      await writeEdgeStore(env, store);
      return jsonResponse(publicStorePayload(store), 201);
    }

    if (method === 'POST' && tail === 'reorder' && segments.length === 2) {
      const body = await parseJsonBody(request);
      const order = Array.isArray(body?.ids) ? body.ids : null;
      if (!order) return jsonResponse({ error: 'ids array required.' }, 400);
      const store = await readEdgeStore(env);
      const byId = new Map(store.projects.map((p) => [p.id, p]));
      const reordered: ProjectItem[] = [];
      for (const id of order) {
        if (typeof id === 'string' && byId.has(id)) {
          reordered.push(byId.get(id)!);
          byId.delete(id);
        }
      }
      for (const remaining of byId.values()) {
        reordered.push(remaining);
      }
      store.projects = reordered;
      await writeEdgeStore(env, store);
      return jsonResponse(publicStorePayload(store));
    }

    if (tail && segments.length === 2) {
      const store = await readEdgeStore(env);
      if (method === 'PUT') {
        const idx = store.projects.findIndex((p) => p.id === tail);
        if (idx === -1) return jsonResponse({ error: 'Project not found.' }, 404);
        const body = await parseJsonBody(request);
        const updated = validateProjectInput(body, tail);
        if (!updated) return jsonResponse({ error: 'Invalid project payload.' }, 400);
        store.projects[idx] = updated;
        await writeEdgeStore(env, store);
        return jsonResponse(publicStorePayload(store));
      }
      if (method === 'DELETE') {
        const next = store.projects.filter((p) => p.id !== tail);
        if (next.length === store.projects.length) {
          return jsonResponse({ error: 'Project not found.' }, 404);
        }
        store.projects = next;
        await writeEdgeStore(env, store);
        return jsonResponse(publicStorePayload(store));
      }
    }
  }

  // --- CHANGELOG ---
  if (head === 'changelog') {
    if (method === 'POST' && segments.length === 1) {
      const body = await parseJsonBody(request);
      const entry = validateChangelogInput(body);
      if (!entry) return jsonResponse({ error: 'Invalid changelog payload.' }, 400);
      const store = await readEdgeStore(env);
      store.changelog.unshift(entry);
      await writeEdgeStore(env, store);
      return jsonResponse(publicStorePayload(store), 201);
    }
    if (method === 'DELETE' && tail && segments.length === 2) {
      const store = await readEdgeStore(env);
      const next = store.changelog.filter((c) => c.id !== tail);
      if (next.length === store.changelog.length) {
        return jsonResponse({ error: 'Changelog entry not found.' }, 404);
      }
      store.changelog = next;
      await writeEdgeStore(env, store);
      return jsonResponse(publicStorePayload(store));
    }
  }

  // --- ROADMAP ---
  if (head === 'roadmap') {
    if (method === 'POST' && segments.length === 1) {
      const body = await parseJsonBody(request);
      const item = validateRoadmapInput(body);
      if (!item) return jsonResponse({ error: 'Invalid roadmap payload.' }, 400);
      const store = await readEdgeStore(env);
      store.roadmap.unshift(item);
      await writeEdgeStore(env, store);
      return jsonResponse(publicStorePayload(store), 201);
    }
    if (tail && segments.length === 2) {
      const store = await readEdgeStore(env);
      if (method === 'PUT') {
        const idx = store.roadmap.findIndex((item) => item.id === tail);
        if (idx === -1) return jsonResponse({ error: 'Roadmap item not found.' }, 404);
        const existing = store.roadmap[idx];
        const body = await parseJsonBody(request);
        const merged = validateRoadmapInput({
          ...existing,
          ...(body ?? {}),
          id: existing.id,
        });
        if (!merged) return jsonResponse({ error: 'Invalid roadmap update.' }, 400);
        store.roadmap[idx] = merged;
        await writeEdgeStore(env, store);
        return jsonResponse(publicStorePayload(store));
      }
      if (method === 'DELETE') {
        const next = store.roadmap.filter((item) => item.id !== tail);
        if (next.length === store.roadmap.length) {
          return jsonResponse({ error: 'Roadmap item not found.' }, 404);
        }
        store.roadmap = next;
        await writeEdgeStore(env, store);
        return jsonResponse(publicStorePayload(store));
      }
    }
  }

  // --- SETTINGS ---
  if (method === 'PUT' && head === 'settings' && segments.length === 1) {
    const store = await readEdgeStore(env);
    const body = await parseJsonBody(request);
    if (body?.site && typeof body.site === 'object') {
      store.site = mergeSiteOverrides(store.site, body.site as Record<string, unknown>);
    }
    if (body?.assistant && typeof body.assistant === 'object') {
      store.assistant = mergeAssistantConfig(
        store.assistant,
        body.assistant as Record<string, unknown>
      );
    }
    await writeEdgeStore(env, store);
    return jsonResponse(publicStorePayload(store));
  }

  // --- IMPORT ---
  if (method === 'POST' && head === 'import' && segments.length === 1) {
    const payload = await parseJsonBody(request);
    if (!payload) return jsonResponse({ error: 'Invalid backup JSON.' }, 400);
    const store = await readEdgeStore(env);
    if (Array.isArray(payload.projects)) {
      const validated = payload.projects
        .map((p: unknown) => validateProjectInput(p))
        .filter((p: ProjectItem | null): p is ProjectItem => p !== null);
      if (validated.length > 0) store.projects = validated;
    }
    if (Array.isArray(payload.changelog)) {
      store.changelog = payload.changelog
        .map((c: unknown) => validateChangelogInput(c))
        .filter((c: ChangelogEntry | null): c is ChangelogEntry => c !== null);
    }
    if (Array.isArray(payload.roadmap)) {
      store.roadmap = payload.roadmap
        .map((r: unknown) => validateRoadmapInput(r))
        .filter((r: RoadmapItem | null): r is RoadmapItem => r !== null);
    }
    if (payload.site && typeof payload.site === 'object') {
      store.site = mergeSiteOverrides(store.site, payload.site as Record<string, unknown>);
    }
    if (payload.assistant && typeof payload.assistant === 'object') {
      store.assistant = mergeAssistantConfig(
        store.assistant,
        payload.assistant as Record<string, unknown>
      );
    }
    await writeEdgeStore(env, store);
    return jsonResponse(publicStorePayload(store));
  }

  // --- RESET ---
  if (method === 'POST' && head === 'reset' && segments.length === 1) {
    const existing = await readEdgeStore(env);
    const reset = buildDefaultEdgeStore();
    reset.adminAuth = existing.adminAuth;
    await writeEdgeStore(env, reset);
    return jsonResponse(publicStorePayload(reset));
  }

  return jsonResponse({ error: 'Admin endpoint not found.' }, 404);
}
