import { error, safeEqual } from '../../../lib/http.js';

export async function onRequest({ request, env, next }) {
  const token = /^Bearer (.+)$/.exec(request.headers.get('authorization') || '')?.[1];
  if (!env.ADMIN_KEY || !token || !(await safeEqual(token, env.ADMIN_KEY))) {
    return error('That admin key did not work.', 401);
  }
  return next();
}
