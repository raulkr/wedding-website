import { createHash } from 'node:crypto';

const utc = value => new Date(value).toISOString().slice(0, 19).replace(/[-:]/g, '') + 'Z';
const escapeText = value => value.replace(/[\\,;]/g, '\\$&').replace(/\r\n?|\n/g, '\\n');

// A folded iCalendar line has at most 75 UTF-8 bytes, including the space
// at the beginning of each continuation. Never split a Unicode code point.
function fold(line) {
  let result = '', bytes = 0;
  for (const character of line) {
    const size = Buffer.byteLength(character);
    if (bytes + size > 75) {
      result += '\r\n ';
      bytes = 1;
    }
    result += character;
    bytes += size;
  }
  return result;
}

function shareable(value) {
  if (!value || !URL.canParse(value)) return '';
  const { protocol, hostname, username, password } = new URL(value);
  if (protocol !== 'https:' || username || password) return '';
  // Omit local previews, IP literals and single-label development hosts.
  if (!/\.[a-z][a-z0-9-]+$/i.test(hostname) || /\.(?:localhost|local)$/i.test(hostname)) return '';
  return value;
}

export function calendar(config, event) {
  const title = `${event.title} · ${config.names.join(' & ')}`;
  const location = [event.venue, event.address || config.city].filter(Boolean).join(', ');
  const site = shareable(config.siteUrl);
  const details = [event.note, shareable(event.mapUrl), site && `Invitation: ${site}`].filter(Boolean).join('\n');
  const start = utc(event.start);
  const end = utc(event.end);
  // Keep the ID across preview, domain changes, and time or venue corrections.
  const id = createHash('sha256').update(JSON.stringify([config.names, config.date, event.id])).digest('hex').slice(0, 32);
  const ics = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Wedding Invitation//Celebrations//EN',
    'CALSCALE:GREGORIAN', 'BEGIN:VEVENT', `UID:${id}@wedding.invalid`,
    `DTSTAMP:${utc(Date.now())}`, `DTSTART:${start}`, `DTEND:${end}`,
    `SUMMARY:${escapeText(title)}`, `LOCATION:${escapeText(location)}`,
    ...(details ? [`DESCRIPTION:${escapeText(details)}`] : []),
    ...(site ? [`URL:${new URL(site).href}`] : []),
    'END:VEVENT', 'END:VCALENDAR', '',
  ].map(fold).join('\r\n');
  const params = new URLSearchParams({ action: 'TEMPLATE', text: title, dates: `${start}/${end}`, location, details });
  return { ics, google: `https://calendar.google.com/calendar/render?${params}` };
}
