#!/usr/bin/env node
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve, basename, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('../', import.meta.url));
const [directory, mode, ...args] = process.argv.slice(2);
const usage = 'Usage: node scripts/create.mjs <new-folder> (--names "Name A" "Name B" | --config file.json | --demo)';
if (!directory || directory.startsWith('-') || !['--names','--demo','--config'].includes(mode)) {
  console.log(usage);
  process.exit(directory === '--help' ? 0 : 1);
}
const target = resolve(directory);
if (existsSync(target)) throw Error('Choose a new folder. Existing files will not be overwritten.');
if (!relative(here,target).startsWith('..' + sep) && !/^[A-Za-z]:/.test(relative(here,target))) {
  throw Error('Create a project outside the skill folder, for example ../our-wedding');
}
let details;
if (mode === '--demo' && !args.length) {
  details = JSON.parse(readFileSync(new URL('../references/example.json',import.meta.url),'utf8'));
} else if (mode === '--config' && args.length === 1) {
  details = JSON.parse(readFileSync(resolve(args[0]),'utf8'));
} else if (mode === '--names' && args.length === 2 && args.every(n=>n.trim())) {
  details = { draft:true, names:args.map(n=>n.trim()), city:'', parents:['',''], contacts:['',''],
    mainEvent:'wedding', events:[], music:true, invocation:true, rsvp:true, siteUrl:'' };
} else throw Error(usage);
const source = resolve(here,'assets/site');
const skip = new Set(['node_modules','.wrangler','.DS_Store','.git','.dev.vars','wedding.json','hosting.json','wrangler.json','wrangler.toml','wrangler.jsonc',
  'public/index.html','public/cal','public/config.js','public/designs/i18n.js','public/img/preview.jpg','public/js/vendor','lib/config.js']);
mkdirSync(target,{recursive:true});
cpSync(source,target,{recursive:true,filter(p) {
  return !skip.has(basename(p)) && !skip.has(relative(source,p).split(sep).join('/')) && !basename(p).startsWith('.env');
}});
writeFileSync(resolve(target,'wedding.json'),JSON.stringify(details,null,2)+'\n',{flag:'wx',mode:0o600});
console.log('Created',target);
console.log('Edit wedding.json in that directory, then run npm ci and npm run dev. No site has been published.');
