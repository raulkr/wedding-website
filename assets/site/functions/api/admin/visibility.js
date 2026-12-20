import { error, json } from '../../../lib/http.js';

export async function onRequestPost({ env, data }) {
  const { id, hidden } = data.body;
  if (!Number.isSafeInteger(id) || id < 1 || typeof hidden !== 'boolean') return error('Invalid request.');
  // Moderation cannot make a private blessing public.
  const { meta } = await env.DB.prepare(
    'UPDATE rsvps SET hidden = ? WHERE id = ? AND is_public = 1'
  ).bind(Number(hidden), id).run();
  if (!meta.changes) return error('No shared blessing found.', 404);
  return json({ ok: true });
}
