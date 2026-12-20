import { error, json } from '../../../lib/http.js';

export async function onRequestPost({ env, data }) {
  const { id } = data.body;
  if (!Number.isSafeInteger(id) || id < 1) return error('Invalid reply ID.');
  const { meta } = await env.DB.prepare('DELETE FROM rsvps WHERE id = ?').bind(id).run();
  return json({ ok: true, deleted: meta.changes });
}
