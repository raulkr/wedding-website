import { json } from '../../lib/http.js';

export async function onRequestGet({ env }) {
  const { results } = await env.DB.prepare(
    "SELECT name, message, created_at AS at FROM rsvps WHERE is_public = 1 AND hidden = 0 " +
    "AND message IS NOT NULL AND message <> '' ORDER BY id DESC LIMIT 36"
  ).all();
  return json({ ok: true, wishes: results });
}
