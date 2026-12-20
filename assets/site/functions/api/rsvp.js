import { cleanLine, cleanText, error, json, sha256Hex } from '../../lib/http.js';

const MAX_PER_HOUR = 15;

export async function onRequestPost({ request, env, data }) {
  const body = data.body;
  if (body.website) return json({ ok: true }); // Honeypot field
  const name = cleanLine(body.name, 80);
  if (!name) return error('Please tell us your name.');
  if (body.side !== 'a' && body.side !== 'b') return error('Please choose a family.');
  if (!['yes', 'no', true, false].includes(body.attending)) return error('Please choose whether you can attend.');

  const attending = body.attending === 'yes' || body.attending === true;
  let guests = 0;
  let events = [];
  if (attending) {
    if (!['string', 'number'].includes(typeof body.guests) || !/^\d{1,2}$/.test(body.guests)) {
      return error('Please give a valid guest count.');
    }
    guests = Number(body.guests);
    if (guests < 1 || guests > 30) return error('Please choose between 1 and 30 guests.');
    const allowed = new Set(data.events.map(event => event.id));
    if (!Array.isArray(body.events) || !body.events.length || body.events.some(id => !allowed.has(id))) {
      return error('Please choose at least one listed celebration.');
    }
    events = [...new Set(body.events)];
  }

  const phone = cleanLine(body.phone, 24).replace(/[^\d+()\-\s]/g, '').trim();
  const message = cleanText(body.message, 400);
  const isPublic = !!message && body.public === true;
  const ip = request.headers.get('cf-connecting-ip');
  const ipHash = ip ? await sha256Hex(env.HASH_SALT + '|' + ip) : null;

  // Check the limit in the same statement as the insert. No raw IP or browser fingerprint is saved.
  const { meta } = await env.DB.prepare(
    'INSERT INTO rsvps (name, phone, side, attending, guests, events, invited_as, message, is_public, ip_hash) ' +
    'SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ? WHERE ? IS NULL OR ' +
    "(SELECT COUNT(*) FROM rsvps WHERE ip_hash = ? AND created_at > datetime('now', '-1 hour')) < ?"
  ).bind(
    name, phone || null, body.side, Number(attending), guests, JSON.stringify(events),
    cleanLine(body.invitedAs, 80) || null, message || null, Number(isPublic), ipHash,
    ipHash, ipHash, MAX_PER_HOUR
  ).run();

  if (!meta.changes) return error('Too many replies. Please try again later.', 429);
  return json({ ok: true });
}
