import { copy } from './copy.mjs';
import { calendar } from './calendar.mjs';

const esc = s => String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt = (date,hi,options) => new Intl.DateTimeFormat(hi?'hi-IN':'en-GB',{...options,timeZone:'UTC'}).format(date);
const dayOf = iso => new Date(iso.slice(0,10)+'T00:00:00Z');
const dateText = (date,hi) => fmt(date,hi,{day:'numeric',month:'long',year:'numeric'});
const weekday = (date,hi) => fmt(date,hi,{weekday:'long'});
const clock = (iso,hi) => fmt(new Date(iso.slice(0,16)+'Z'),hi,{hour:'numeric',minute:'2-digit',hour12:true}).toUpperCase();

function language(c,hi) {
  const pick = (obj,key) => (hi && obj[key+'Hi']) || obj[key];
  const translated = key => c[key].map((v,i)=>esc(hi && c[key+'Hi'][i] || v));
  const names=c.names.map((v,i)=>hi && c.namesHi[i] || v);
  const [a,b]=names.map(esc), [parentsA,parentsB]=translated('parents'), [hostA,hostB]=translated('contacts');
  const pair=names.join(hi?' संग ':' weds ');
  const date=c.date ? dayOf(c.date) : null;
  const dateLabel=date ? dateText(date,hi) : '';
  const t={
    ...copy[hi?'hi':'en'],
    docTitle:[pair,dateLabel,pick(c,'city')].filter(Boolean).join(' · '),
    guestTitle:hi ? `{name}, आप सादर आमंत्रित हैं · ${pair}` : `{name}, you’re invited! · ${pair}`,
    namesBig:`${a} <span class="amp">${hi?'संग':'&amp;'}</span> ${b}`,
    nameA:a,nameB:b,parentsA,parentsB,hostA,hostB,
    sideA:hi ? a+' का परिवार' : a+'’s family',
    sideB:hi ? b+' का परिवार' : b+'’s family',
    errSide:hi?'कृपया एक परिवार चुनें।':'Please choose a family.',
    dateDots:hi ? dateLabel : c.date.split('-').reverse().join(' · '),
    riseDate:date ? dateLabel+' · '+weekday(date,hi) : '',
    closingFrom:hi ? `दर्शनाभिलाषी<strong>${a} एवं ${b} के परिवारजन</strong>` : `Eagerly awaiting your gracious presence<strong>The families of ${a} &amp; ${b}</strong>`,
    preview:hi?'स्थानीय परीक्षण • केवल काल्पनिक जानकारी भरें।':'Local preview · Use fictional guest details only.'
  };
  if (!c.siteUrl) t.rsvpIntro=hi?'यह उत्तर केवल इस कंप्यूटर पर सहेजा जाएगा।':'Replies here stay on this computer.';
  for(const e of c.events) {
    const key='event'+e.id;
    const date=dayOf(e.start);
    const title=esc(pick(e,'title'));
    const dateLine=dateText(date,hi)+', '+weekday(date,hi);
    t[key+'Name']=title;
    t[key+'Day']=dateLine;
    const crossesDay = e.start.slice(0,10)!==e.end.slice(0,10);
    const endDay = crossesDay ? ' ('+fmt(dayOf(e.end),hi,{day:'numeric',month:'short'})+')' : '';
    const hours = clock(e.start,hi)+' – '+clock(e.end,hi)+endDay;
    t[key+'Time']=esc([hours,pick(e,'note')].filter(Boolean).join(' · '));
    t[key+'Place']=esc(pick(e,'venue') || (hi?'स्थान शीघ्र बताया जाएगा':'Venue to be announced'));
    t[key+'Addr']=esc(pick(e,'address') || pick(c,'city'));
    t[key+'Choice']=title+' · '+fmt(date,hi,{day:'numeric',month:'short'});
  }
  return t;
}

function fill(template,values) {
  return template.replace(/\{\{(\w+)\}\}/g,(_,key)=>{
    if(!Object.hasOwn(values,key)) throw Error('Missing template key '+key);
    return values[key];
  });
}
function art(kind) {
  const images=kind==='wedding'?['ghodi','mandap']:[kind];
  return '<div class="event__art'+(images.length>1?' event__art--pair':'')+'" data-anim>'+
    images.map(i=>`<div class="plate"><img class="art-img" src="/designs/img/wc-${i}.webp" alt="" loading="lazy"></div>`).join('')+'</div>';
}
export function render(c,template,eventTemplate) {
  const translations={en:language(c,false),hi:language(c,true)};
  const calendars=new Map();
  const events=c.events.map(e=>{
    const {ics,google}=calendar(c,e);
    calendars.set(e.id,ics);
    const destination=[e.venue,e.address||c.city].filter(Boolean).join(', ');
    const directions=e.mapUrl || ('https://www.google.com/maps/dir/?api=1&destination='+encodeURIComponent(destination));
    const image=e.image ? `<div class="venue__frame"><img class="venue__art" src="/venues/${e.image}" loading="lazy" alt=""></div>` : '';
    const card=fill(eventTemplate,{id:e.id,art:art(e.art),image,google:esc(google),directions:esc(directions)});
    return e.venue || e.mapUrl ? card : card.replace(/<a class="btn" href=.*?<\/a>/,'');
  }).join('\n');
  const choices=c.events.map(e=>`<label class="pill"><input type="checkbox" name="events" value="${e.id}" checked><span data-i18n="event${e.id}Choice"></span></label>`).join('\n');
  const flags={live:!!c.siteUrl,invocation:c.invocation,music:c.music,schedule:!!c.date,rsvp:c.rsvp};
  const title=translations.en.docTitle;
  const description='With joy we invite you to the wedding of '+c.names.join(' & ')+(c.date ? ' on '+dateText(dayOf(c.date),false):'')+(c.city?' in '+c.city:'')+'. Tap to open your invitation.';
  const initial = s=>new Intl.Segmenter().segment(s)[Symbol.iterator]().next().value.segment.toUpperCase();
  const body=template.replace(/<!--if (\w+)-->([\s\S]*?)<!--end-->/g,(_,flag,block)=>flags[flag]?block:'');
  const html=fill(body,{
    firstSection:c.invocation?"invocation":"invitation",title:esc(title),description:esc(description),couple:esc(c.names.join(' & ')),siteUrl:esc(c.siteUrl),
    initials:esc(c.names.map(initial).join(' | ')),hashtag:esc(c.hashtag),events,choices,
    notice:c.siteUrl?'':'<p class="preview-note" data-i18n="preview"></p>'
  }).replace(/(data-i18n="(\w+)">)(?=<\/)/g,(_,start,key)=>{
    if(!Object.hasOwn(translations.en,key)) throw Error('Missing translation '+key);
    return start+translations.en[key];
  });
  return {html,calendars,translations};
}
