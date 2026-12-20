import { existsSync } from 'node:fs';

function check(ok, message) {
  if (!ok) throw new Error(message);
}
function line(value, field, required=false) {
  if (value === undefined && !required) return '';
  check(typeof value === 'string' && (!required || value.trim()) && !/[\x00-\x1F\x7F]/.test(value),
    `Enter one line of text for ${field}`);
  return value.trim();
}
function pair(value,field,required=false) {
  if (value === undefined && !required) return ['',''];
  check(Array.isArray(value) && value.length === 2, `${field} needs two entries`);
  return value.map(s=>line(s,field,required));
}
function timestamp(value,field) {
  const s=line(value,field,true);
  const match=s.match(/^(\d{4}-\d{2}-\d{2})T(?:[01]\d|2[0-3]):[0-5]\d(Z|[+-](?:0\d|1[0-4]):[0-5]\d)$/);
  check(match && Number.isFinite(Date.parse(s)) && new Date(match[1]).toISOString().startsWith(match[1])
    && !/[+-]14:(?!00)/.test(s), `Use a real date and time with UTC offset in ${field}, e.g. 2028-01-21T19:00+05:30`);
  return s;
}
function https(s,field) {
  check(/^https:\/\//i.test(s) && URL.canParse(s), `Use an HTTPS URL in ${field}`);
  const u=new URL(s);
  check(!u.username && !u.password, `Remove credentials from ${field}`);
  return u;
}
function fields(obj, allowed) {
  for (const key of Object.keys(obj)) check(allowed.split(' ').includes(key),`Unknown field “${key}”. Only public invitation details belong in wedding.json.`);
}

export function configure(input,production=false) {
  fields(input,'draft names namesHi parents parentsHi contacts contactsHi city cityHi mainEvent events music invocation rsvp siteUrl hashtag');
  for (const key of ['draft','music','invocation','rsvp']) {
    check(input[key] === undefined || typeof input[key] === 'boolean',`Use true or false for ${key}`);
  }
  const names=pair(input.names,'names',true);
  const city=line(input.city,'city');
  let siteUrl='';
  if (production) {
    check(input.draft === false,'Review all public details, then set draft to false to publish.');
    const url=https(line(input.siteUrl,'siteUrl',true),'siteUrl');
    check(url.origin === input.siteUrl.replace(/\/$/,'') && /\.[a-z]{2,}$/i.test(url.hostname) && !/\.(example|invalid|local|localhost|test)$/.test(url.hostname), 'siteUrl must be the exact public HTTPS origin without a path or query.');
    siteUrl=url.origin;
  }
  const ids=new Set();
  check(Array.isArray(input.events ?? []),'events must be an array');
  const events=(input.events ?? []).map((e,i)=>{
    fields(e,'id title titleHi start end venue venueHi address addressHi note noteHi mapUrl image art');
    const id=line(e.id,`events[${i}].id`,true);
    check(/^[a-z][a-z0-9-]{0,39}$/.test(id) && !ids.has(id),'Use a unique lowercase event ID, e.g. wedding or mehndi.');
    ids.add(id);
    const start=timestamp(e.start,id+'.start'), end=timestamp(e.end,id+'.end');
    check(Date.parse(end)>Date.parse(start),`End must be after start for ${id}`);
    const art=e.art ?? (id === input.mainEvent ? 'wedding':'diya');
    check(['rings','wedding','diya','kalash','mandap','ghodi'].includes(art),`Unknown artwork for ${id}`);
    const event={id,start,end,art};
    for (const key of ['title','titleHi','venue','venueHi','address','addressHi','note','noteHi','image','mapUrl']) {
      event[key]=line(e[key],id+'.'+key,key==='title' || (production && key==='venue'));
    }
    if (event.mapUrl) event.mapUrl=https(event.mapUrl,'mapUrl').href;
    if (event.image) check(/^[\w-]+\.(webp|jpe?g|png)$/i.test(event.image) && existsSync('public/venues/'+event.image),
      `Use a local filename already in public/venues/ for ${id}.image`);
    return event;
  });
  const main=events.find(e=>e.id===input.mainEvent) ?? (events.length===1 && !input.mainEvent ? events[0] : undefined);
  check(main || (!production && !events.length),'mainEvent must identify the event used for the wedding date and countdown.');
  const config={
    names,city,siteUrl,events,mainEvent:main?.id || '',weddingAt:main?.start || '',date:main?.start.slice(0,10) || '',
    cityHi:line(input.cityHi,'cityHi'),rsvp:!!main && input.rsvp!==false, music:input.music!==false, invocation:input.invocation!==false,
    hashtag:input.hashtag===undefined ? '#'+names.map(s=>s.replace(/[^\p{L}\p{M}\p{N}]/gu,'')).join('Weds') : line(input.hashtag,'hashtag')
  };
  for(const k of ['namesHi','parents','parentsHi','contacts','contactsHi']) config[k]=pair(input[k],k);
  return config;
}

export function hosting(settings,rsvp) {
  check(/^[a-z0-9][a-z0-9-]{0,56}[a-z0-9]$/.test(settings.project ?? ''),'Set a valid Pages project in hosting.json.');
  const result={name:settings.project,pages_build_output_dir:'./public',compatibility_date:'2025-09-01'};
  if(rsvp) {
    check(/^[a-zA-Z0-9_-]+$/.test(settings.database ?? '') && /^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(settings.databaseId ?? ''),
      'Set the database name and D1 databaseId in hosting.json.');
    result.d1_databases=[{binding:'DB',database_name:settings.database,database_id:settings.databaseId}];
  }
  return result;
}
