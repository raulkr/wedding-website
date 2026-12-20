import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calendar } from '../tools/calendar.mjs';

const config = { names: ['A & A', 'अनु'], siteUrl: 'https://ourday.example', city: 'Jaipur', date: '2031-01-01' };
const event = {
  id: 'sangeet', title: 'Music & Dance', venue: 'Hall, West', address: 'Gate 3; Jaipur',
  start: '2031-01-01T00:10+05:30', end: '2031-01-01T03:30+05:30',
  note: 'Blue \\ gold, please!\r\nBring a guest.', mapUrl: 'https://maps.example/?q=hall&gate=3',
};

test('Google and ICS describe the same instants, place, title and links', () => {
  const { ics, google } = calendar(config, event);
  const { origin, searchParams: params } = new URL(google);
  assert.equal(origin, 'https://calendar.google.com');
  assert.equal(params.get('action'), 'TEMPLATE');
  assert.equal(params.get('dates'), '20301231T184000Z/20301231T220000Z');
  assert.equal(params.get('text'), 'Music & Dance · A & A & अनु');
  assert.equal(params.get('location'), 'Hall, West, Gate 3; Jaipur');
  assert.equal(params.get('details'), [event.note, event.mapUrl, 'Invitation: ' + config.siteUrl].join('\n'));
  const unfolded = ics.replaceAll('\r\n ', '');
  assert.ok(unfolded.includes('DTSTART:20301231T184000Z\r\nDTEND:20301231T220000Z'));
  assert.ok(unfolded.includes('SUMMARY:' + params.get('text')));
  assert.ok(unfolded.includes('LOCATION:Hall\\, West\\, Gate 3\\; Jaipur'));
  assert.ok(unfolded.includes('DESCRIPTION:Blue \\\\ gold\\, please!\\nBring a guest.\\n' + event.mapUrl));
  assert.ok(unfolded.includes('URL:https://ourday.example/\r\n'));
  assert.ok(ics.endsWith('END:VCALENDAR\r\n'));
});

test('long Unicode lines survive folding, and text cannot create extra properties', () => {
  const title = 'आशीर्वाद 🌺 '.repeat(24);
  const { ics } = calendar(config, { ...event, title, note: '\nEND:VEVENT\r\nBEGIN:VEVENT\rTEST:abc' });
  for (const line of ics.split('\r\n')) assert.ok(Buffer.byteLength(line) <= 75);
  assert.equal(ics.split('\r\n').filter(line => line === 'BEGIN:VEVENT').length, 1);
  assert.ok(ics.replaceAll('\r\n ', '').includes('SUMMARY:' + title + ' · '));
  assert.ok(ics.replaceAll('\r\n ', '').includes('DESCRIPTION:\\nEND:VEVENT\\nBEGIN:VEVENT\\nTEST:abc'));
});

test('UID survives configuration and time changes and distinguishes celebrations', () => {
  const uid = (c, e) => calendar(c, e).ics.match(/^UID:(.+)$/m)[1];
  const draft = { ...config, siteUrl: '' };
  const revised = { ...event, start: '2030-12-31T19:00Z', title: 'Dance' };
  assert.equal(uid(config, event), uid(draft, revised));
  assert.notEqual(uid(config, event), uid(config, { ...event, id: 'ceremony' }));
  assert.equal(new URL(calendar(draft, revised).google).searchParams.get('dates'), '20301231T190000Z/20301231T220000Z');
});

test('preview addresses do not appear in calendar files or Google links', () => {
  for (const url of ['', 'http://localhost:8788', 'https://localhost', 'https://127.0.0.1', 'https://[::1]', 'https://demo.localhost', 'https://secret@ourday.example']) {
    const { ics, google } = calendar({ ...config, siteUrl: url }, { ...event, note: '', mapUrl: url });
    assert.doesNotMatch(ics, /^(DESCRIPTION|URL):/m);
    assert.equal(new URL(google).searchParams.get('details'), '');
  }
});
