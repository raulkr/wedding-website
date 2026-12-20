import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { configure, hosting } from './config.mjs';
import { render } from './render.mjs';

process.chdir(fileURLToPath(new URL('../',import.meta.url)));
const read = path => readFileSync(path,'utf8');
const production = process.argv.includes('--production');
if (!existsSync('wedding.json')) throw Error('Run scripts/create.mjs from the skill first. Run npm commands inside the new project.');
const c=configure(JSON.parse(read('wedding.json')),production);
const settings=production ? hosting(JSON.parse(read('hosting.json')),c.rsvp) : {
  name:'invitation-local',pages_build_output_dir:'./public',compatibility_date:'2025-09-01',
  d1_databases:[{binding:'DB',database_name:'local-replies',database_id:'local-only'}]
};
const {html,calendars,translations}=render(c,read('templates/invitation.html'),read('templates/event.html'));
const js=value=>JSON.stringify(value,null,2).replaceAll('<','\\u003c');
for(const dir of ['lib','public/cal','public/js/vendor']) mkdirSync(dir,{recursive:true});
copyFileSync('node_modules/gsap/dist/gsap.min.js','public/js/vendor/gsap.min.js');
// Encode the wide lake poster as a JPEG for messaging clients.
await sharp('public/designs/img/mahal-reveal-wide-poster.webp').resize(1200,630).jpeg({quality:84}).toFile('public/img/preview.jpg');
for(const name of readdirSync('public/cal')) if(name.endsWith('.ics')) unlinkSync('public/cal/'+name);
for(const [id,ics] of calendars) writeFileSync('public/cal/'+id+'.ics',ics);
writeFileSync('lib/config.js',`export const config = ${js(c)};\n`);
writeFileSync('public/config.js',`window.WEDDING = ${js(c)};\n`);
writeFileSync('public/designs/i18n.js',`window.INVITATION = ${js(translations)};\n`);
writeFileSync('public/index.html',html);
writeFileSync('wrangler.json',JSON.stringify(settings,null,2)+'\n');
console.log(production ? 'Built for '+c.siteUrl : 'Built a local preview.', 'Online RSVP form:',c.rsvp?'on':'off');
