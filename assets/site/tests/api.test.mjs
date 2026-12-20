// Exercise the real Pages handlers and SQL with a synthetic config and an in-memory SQLite DB.
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const fixture = mkdtempSync(join(tmpdir(), 'invite-api-'));
after(() => rmSync(fixture, { recursive: true, force: true }));
writeFileSync(join(fixture, 'package.json'), '{"type":"module"}');
cpSync(new URL('../functions/api/', import.meta.url), join(fixture, 'functions/api'), { recursive: true });
cpSync(new URL('../lib/http.js', import.meta.url), join(fixture, 'lib/http.js'));
const defaults = { siteUrl: '', rsvp: true, events: [{ id: 'mehndi' }, { id: 'party' }, { id: 'lunch' }] };
writeFileSync(join(fixture, 'lib/config.js'), 'export const config = ' + JSON.stringify(defaults));
const load = name => import(pathToFileURL(join(fixture, name)));
const { config } = await load('lib/config.js');
const { onRequest: api } = await load('functions/api/_middleware.js');
const { onRequest: authenticate } = await load('functions/api/admin/_middleware.js');
const schema = readFileSync(new URL('../schema.sql', import.meta.url), 'utf8');
const guest = {
  name: 'Example Guest', attending: 'yes', guests: '3', side: 'a', events: ['mehndi', 'lunch'],
  invitedAs: 'Example Family', phone: '+1 202 555 0100', message: 'So happy for you!',
};
const key = crypto.randomUUID();

function setup(t) {
  Object.assign(config, defaults);
  const db = new DatabaseSync(':memory:');
  db.exec(schema);
  t.after(() => db.close());
  const env = {
    ADMIN_KEY: key,
    HASH_SALT: crypto.randomUUID(),
    DB: {
      prepare(sql) {
        const stmt = db.prepare(sql);
        const q = {
          bind(...values) { return { run: () => ({ meta: stmt.run(...values) }) }; },
          all: () => ({ results: stmt.all() }),
        };
        return q;
      },
    },
  };

  async function request(path, { body, auth, host = 'http://127.0.0.1:8788', headers = {} } = {}) {
    const route = await load('functions/api/' + path + '.js');
    const isPost = body !== undefined;
    const handler = isPost ? route.onRequestPost : route.onRequestGet;
    const request = new Request(host + '/api/' + path, {
      method: isPost ? 'POST' : 'GET',
      headers: {
        'content-type': 'application/json', 'cf-connecting-ip': '192.0.2.1',
        ...(auth ? { authorization: 'Bearer ' + auth } : {}), ...headers,
      },
      body: typeof body === 'string' ? body : JSON.stringify(body),
    });
    const ctx = { request, data: {}, env };
    const run = () => handler(ctx);
    const next = path.startsWith('admin/') ? () => authenticate({ ...ctx, next: run }) : run;
    const res = await api({ ...ctx, next });
    assert.equal(res.headers.get('cache-control'), 'no-store');
    return { status: res.status, ...await res.json() };
  }
  return { env, request, list: async () => (await request('admin/rsvps', { auth: key })).rsvps };
}

test('only explicit consent shares a name, message and timestamp', async t => {
  const { request, list } = setup(t);
  for (const value of [undefined, false, 'true', true]) {
    assert.equal((await request('rsvp', { body: { ...guest, public: value } })).ok, true);
  }
  const { wishes } = await request('wishes');
  assert.equal(wishes.length, 1);
  assert.deepEqual(Object.keys(wishes[0]).sort(), ['at', 'message', 'name']);
  assert.equal(wishes[0].name, guest.name);
  assert.equal(wishes[0].message, guest.message);

  const rows = await list();
  assert.equal(rows.length, 4);
  assert.equal(rows[0].guests, 3);
  assert.deepEqual(rows[0].events, guest.events);
  assert.equal(rows[0].phone, guest.phone);
  assert.equal(rows[0].invited_as, guest.invitedAs);
  assert.equal('ip_hash' in rows[0], false);
  assert.equal((await request('admin/visibility', { auth: key, body: { id: rows[1].id, hidden: false } })).status, 404);
  for (const hidden of [true, false]) {
    assert.ok((await request('admin/visibility', { auth: key, body: { id: rows[0].id, hidden } })).ok);
    assert.equal((await request('wishes')).wishes.length, hidden ? 0 : 1);
  }
  assert.equal((await request('admin/delete', { auth: key, body: { id: rows[0].id } })).deleted, 1);
  assert.deepEqual((await request('wishes')).wishes, []);
  assert.equal((await list()).length, 3);
});

test('admin access requires the correct key for every endpoint', async t => {
  const { request, list } = setup(t);
  await request('rsvp', { body: { ...guest, public: true } });
  for (const auth of [undefined, 'invalid']) {
    assert.equal((await request('admin/rsvps', { auth })).status, 401);
    for (const endpoint of ['admin/visibility', 'admin/delete']) {
      assert.equal((await request(endpoint, { auth, body: { id: 1, hidden: true } })).status, 401);
    }
  }
  assert.equal((await list())[0].hidden, 0);
});

test('no writes or reads without bindings, enabled RSVP and the intended host', async t => {
  const { request, env, list } = setup(t);
  async function blocked(host) {
    assert.equal((await request('rsvp', { body: guest, host })).status, 503);
    assert.equal((await request('wishes', { host })).status, 503);
    assert.equal((await request('admin/rsvps', { auth: key, host })).status, 503);
  }
  for (const binding of ['DB', 'HASH_SALT', 'ADMIN_KEY']) {
    const value = env[binding];
    delete env[binding];
    await blocked();
    env[binding] = value;
  }
  config.rsvp = false;
  await blocked();
  config.rsvp = true;
  await blocked('https://wedding.example');
  config.siteUrl = 'https://wedding.example/';
  await blocked();
  await blocked('https://preview.wedding.example');
  await blocked('http://wedding.example');
  const host = 'https://wedding.example';
  assert.equal((await request('rsvp', { host, body: guest, headers: { origin: 'https://other.example' } })).status, 403);
  assert.equal((await request('rsvp', { host, body: guest, headers: { origin: host } })).status, 200);
  assert.equal((await request('admin/rsvps', { host, auth: key })).rsvps.length, 1);
});

test('malformed, oversized and spam submissions do not create records', async t => {
  const { request, list } = setup(t);
  for (const change of [{ name: '' }, { guests: 0 }, { guests: 31 }, { events: [] }, { events: ['missing'] },
    { side: 'bad' }, { attending: null }, { guests: '1abc' }]) {
    assert.equal((await request('rsvp', { body: { ...guest, ...change } })).status, 400);
  }
  assert.equal((await request('rsvp', { body: '{' })).status, 400);
  assert.equal((await request('rsvp', { body: 'x'.repeat(8193) })).status, 413);
  assert.equal((await request('rsvp', { body: guest, headers: { 'content-type': 'text/plain' } })).status, 415);
  assert.ok((await request('rsvp', { body: { ...guest, website: 'spam' } })).ok);
  assert.deepEqual(await list(), []);
});

test('declines clear guest counts and event selections, duplicates count only once', async t => {
  const { request, list } = setup(t);
  await request('rsvp', { body: { ...guest, attending: 'no', side: 'b' } });
  await request('rsvp', { body: { ...guest, events: ['party', 'party'] } });
  const [yes, no] = await list();
  assert.equal(no.guests, 0);
  assert.equal(no.side, 'b');
  assert.deepEqual(no.events, []);
  assert.deepEqual(yes.events, ['party']);
});

test('the rate limit applies separately to each IP address', async t => {
  const { request, list } = setup(t);
  for (let i = 0; i < 15; i++) assert.ok((await request('rsvp', { body: guest })).ok);
  assert.equal((await request('rsvp', { body: guest })).status, 429);
  assert.ok((await request('rsvp', { body: guest, headers: { 'cf-connecting-ip': '192.0.2.2' } })).ok);
  assert.equal((await list()).length, 16);
});
