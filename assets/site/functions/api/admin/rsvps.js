import { json } from '../../../lib/http.js';

export async function onRequestGet({ env }) {
  const { results } = await env.DB.prepare(
    'SELECT id, created_at, name, phone, side, attending, guests, events, invited_as, ' +
    'message, is_public, hidden FROM rsvps ORDER BY id DESC'
  ).all();
  return json({ ok: true, rsvps: results.map(row => ({ ...row, events: JSON.parse(row.events) })) });
}
