import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { writeFileSync,existsSync,readFileSync } from 'node:fs';

const config = JSON.parse(readFileSync('wrangler.json','utf8'));
if(config.name!=='invitation-local' || config.d1_databases?.[0]?.database_id!=='local-only') {
  throw Error('Run npm run dev to build local settings first.');
}
const port=process.env.PORT || '8788';
if(!existsSync('.dev.vars')) {
  const key = () => randomBytes(32).toString('hex');
  writeFileSync('.dev.vars', `ADMIN_KEY=${key()}\nHASH_SALT=${key()}\n`, {flag:'wx',mode:0o600});
}
function run(...args) {
  const child=spawnSync(process.execPath,['node_modules/wrangler/bin/wrangler.js',...args],{stdio:'inherit'});
  if(child.error) throw child.error;
  if(child.status!==0) process.exit(child.status ?? 1);
}
run('d1','execute','local-replies','--local','--file=schema.sql');
console.log('Preview at http://127.0.0.1:'+port+' • Local admin key is in .dev.vars');
run('pages','dev','public','--ip','127.0.0.1','--port',port);
