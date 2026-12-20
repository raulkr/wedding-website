import { config } from '../../lib/config.js';
import { error, readBody } from '../../lib/http.js';

function isInvitationHost(url) {
  if (config.siteUrl === '') return ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  if (!config.siteUrl || url.protocol !== 'https:') return false;
  return url.origin === new URL(config.siteUrl).origin;
}

// Apply to all endpoints, including the public wall and every admin operation.
// A preview deployment must never read or write the production guest list.
export async function onRequest({ request, env, data, next }) {
  try {
    const url = new URL(request.url);
    if (!config.rsvp || !isInvitationHost(url) || !env.DB || !env.ADMIN_KEY?.trim() || !env.HASH_SALT?.trim()) {
      return error('Online replies are unavailable here. Please contact the family.', 503);
    }
    const origin = request.headers.get('origin');
    if (origin && origin !== url.origin) return error('Please use the invitation page.', 403);
    if (request.method === 'POST') data.body = await readBody(request);
    data.events = config.events;
    return await next();
  } catch (reason) {
    if (reason instanceof Response) return reason;
    return error('Could not reach the guest list. Please try again later.', 500);
  }
}
