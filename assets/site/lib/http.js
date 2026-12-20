export function json(data, status = 200, headers = {}) {
  return Response.json(data, {
    status,
    headers: {
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
      ...headers,
    },
  });
}

export function error(message, status = 400) {
  return json({ ok: false, error: message }, status);
}

// Check the actual body size as well as Content-Length on streamed requests.
export async function readBody(request) {
  if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get('content-type') || '')) {
    throw error('Expected JSON.', 415);
  }
  const limit = 8192;
  if (Number(request.headers.get('content-length')) > limit) throw error('Message too long.', 413);
  if (!request.body) throw error('Missing request body.');
  const reader = request.body.getReader();
  const bytes = new Uint8Array(limit);
  let length = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (length + value.length > limit) {
      await reader.cancel();
      throw error('Message too long.', 413);
    }
    bytes.set(value, length);
    length += value.length;
  }
  let data;
  try {
    data = JSON.parse(new TextDecoder().decode(bytes.subarray(0, length)));
  } catch {
    throw error('Invalid JSON.');
  }
  if (!data || Array.isArray(data) || typeof data !== 'object') throw error('Invalid request.');
  return data;
}

export function cleanLine(value, max) {
  return typeof value === 'string'
    ? value.replace(/[\u0000-\u001f\u007f\s]+/g, ' ').trim().slice(0, max)
    : '';
}

export function cleanText(value, max) {
  return typeof value === 'string'
    ? value.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ')
      .replace(/ +/g, ' ').replace(/\n{3,}/g, '\n\n').trim().slice(0, max)
    : '';
}

export async function sha256Hex(value) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
}

export async function safeEqual(value, expected) {
  const [a, b] = await Promise.all([sha256Hex(value), sha256Hex(expected)]);
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
