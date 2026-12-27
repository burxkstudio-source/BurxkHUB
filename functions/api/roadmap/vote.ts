import {
  jsonResponse,
  publicStorePayload,
  readEdgeStore,
  writeEdgeStore,
  type PagesContext,
} from '../../../src/shared/cfBackend.ts';

export async function onRequestPost(context: PagesContext): Promise<Response> {
  let body: { id?: unknown; direction?: unknown } | null = null;
  try {
    body = (await context.request.json()) as { id?: unknown; direction?: unknown };
  } catch {
    return jsonResponse({ error: 'Invalid JSON request body.' }, 400);
  }

  const id = typeof body?.id === 'string' ? body.id.trim().slice(0, 64) : '';
  const direction = body?.direction === 'down' ? 'down' : 'up';
  if (!id) {
    return jsonResponse({ error: 'Roadmap item id is required.' }, 400);
  }

  const store = await readEdgeStore(context.env);
  const idx = store.roadmap.findIndex((item) => item.id === id);
  if (idx === -1) {
    return jsonResponse({ error: 'Roadmap item not found.' }, 404);
  }

  const current = store.roadmap[idx];
  const nextVotes =
    direction === 'down'
      ? Math.max(0, current.votes - 1)
      : Math.min(99999, current.votes + 1);
  store.roadmap[idx] = { ...current, votes: nextVotes };

  await writeEdgeStore(context.env, store);
  return jsonResponse(publicStorePayload(store), 200);
}
