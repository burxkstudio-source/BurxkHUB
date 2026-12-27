import {
  jsonResponse,
  publicStorePayload,
  readEdgeStore,
  type PagesContext,
} from '../../src/shared/cfBackend.ts';

export async function onRequestGet(context: PagesContext): Promise<Response> {
  const store = await readEdgeStore(context.env);
  return jsonResponse(publicStorePayload(store), 200);
}
