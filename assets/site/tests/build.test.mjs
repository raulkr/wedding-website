import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { configure,hosting } from '../tools/config.mjs';
import { render } from '../tools/render.mjs';

const read=path=>readFileSync(new URL('../templates/'+path,import.meta.url),'utf8');
const site=c=>render(c,read('invitation.html'),read('event.html'));
const names=['Sam & Lee','Riya'];
const ceremony={id:'wedding',title:'Wedding',venue:'Rose Garden',start:'2029-01-20T18:00+05:30',end:'2029-01-21T00:30+05:30'};
const info={names,city:'Pune',events:[ceremony],mainEvent:'wedding',siteUrl:'https://celebrate.pages.dev',draft:false};

test('a names-only draft has no sample date, replies, or fake schedule',()=>{
  const c=configure({names,music:false,invocation:false});
  const {html,calendars,translations}=site(c);
  assert.match(html,/Sam &amp; Lee/);
  assert.doesNotMatch(html,/id="(?:countdown|events|bgm|musicBtn|invocation|rsvpForm|blessings)"|\d{4}-\d\d-\d\d/);
  assert.match(html,/class="rise__cue" href="#invitation"/);
  assert.equal(calendars.size,0);
  assert.equal(translations.hi.nameB,'Riya');
});
test('event cards and calendars agree on local time, overnight end and location',()=>{
  const c=configure({...info,events:[{...ceremony,titleHi:'विवाह'}]});
  const {html,calendars,translations}=site(c);
  assert.equal(c.siteUrl,'');
  assert.equal(c.date,'2029-01-20');
  assert.match(html,/6:00 PM – 12:30 AM \(21 Jan\)/);
  assert.match(html,/Rose%20Garden%2C%20Pune/);
  assert.equal(translations.hi.eventweddingName,'विवाह');
  assert.match(calendars.get('wedding'),/DTSTART:20290120T123000Z/);
  assert.match(calendars.get('wedding'),/DTEND:20290120T190000Z/);
  assert.doesNotMatch(html,/celebrate\.pages\.dev/);
});
test('multiple events and public text are rendered safely in both languages',()=>{
  const input={...info,names:['<Ash>','Noor'],contacts:['A & B',''],events:[
    {...ceremony,id:'lunch',title:'Lunch',venue:'<img src=x>'},
    {...ceremony,id:'dance',title:'Dinner & Dance'},ceremony]};
  const {html,calendars,translations}=site(configure(input,true));
  assert.equal(calendars.size,3);
  assert.equal(html.match(/name="events"/g).length,3);
  assert.match(html,/content="https:\/\/celebrate.pages.dev\/img\/preview.jpg"/);
  assert.doesNotMatch(html,/<Ash>|<img src=x>|<!--if |\{\{\w+\}\}/);
  for (const lang of Object.values(translations)) {
    for(const [,key] of html.matchAll(/data-i18n(?:-ph|-aria)?="([^"]+)"/g)) assert.ok(Object.hasOwn(lang,key),key);
    assert.equal(lang.hostA,'A &amp; B');
    assert.equal(lang.eventlunchPlace,'&lt;img src=x&gt;');
  }
});
test('rejects invalid dates, times, duplicate IDs, unsafe links, and private fields',()=>{
  for(const changes of [{start:'2029-02-30T19:00+05:30'},{start:'2029-01-20T10:00'},{end:ceremony.start},
      {mapUrl:'javascript:alert(1)'},{image:'../private.jpg'},{id:'../../unsafe'}]){
    assert.throws(()=>configure({...info,events:[{...ceremony,...changes}]}));
  }
  assert.throws(()=>configure({...info,events:[ceremony,ceremony]}));
  assert.throws(()=>configure({...info,privateList:['guest']}));
});
test('production requires an intentional release and valid hosting configuration',()=>{
  for (const changes of [{draft:true},{siteUrl:''},{siteUrl:'http://example.test'},{siteUrl:'https://valid.org/a'},{events:[]},{events:[{...ceremony,venue:''}]}]){
    assert.throws(()=>configure({...info,...changes},true));
  }
  assert.throws(()=>hosting({project:'weddings'},true));
  assert.equal(hosting({project:'weddings'},false).d1_databases,undefined);
  const c=configure({...info,rsvp:false},true);
  assert.doesNotMatch(site(c).html,/id="(?:rsvpForm|blessings)"/);
  assert.equal(hosting({project:'weddings',database:'replies',databaseId:'00000000-1234-1234-aaaa-000000000001'},true).d1_databases[0].binding,'DB');
});
