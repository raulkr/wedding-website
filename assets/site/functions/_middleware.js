import { config } from '../lib/config.js';

// Keep personalized metadata out of caches. No guest list is used for these links.
export async function onRequest({ request, next }) {
  const url=new URL(request.url);
  if (url.pathname!=='/') return next();
  if(config.siteUrl && url.origin!==config.siteUrl && request.method==='GET') {
    return Response.redirect(config.siteUrl+'/'+url.search,302);
  }
  const response=await next();
  const guest=(url.searchParams.get('to') || '').replace(/[<>{}"\x60\\]/g,'').replace(/[\x00-\x1f\x7f\s]+/g,' ').trim().slice(0,60);
  const hi=url.searchParams.get('lang')==='hi';
  if ((!guest && !hi) || !response.headers.get('content-type')?.includes('text/html')) return response;
  const names=config.names.map((v,i)=>(hi && config.namesHi[i]) || v);
  const pair=names.join(hi?' संग ':' weds ');
  const event=config.events.find(e=>e.id===config.mainEvent);
  const day=config.date ? new Intl.DateTimeFormat(hi?'hi-IN':'en-GB',{dateStyle:'long',timeZone:'UTC'}).format(new Date(config.date)) : '';
  const title=(guest ? guest+(hi?', आप सादर आमंत्रित हैं · ':', you’re invited! · '):'')+pair;
  const description=[hi?'सादर आमंत्रण':'Wedding invitation',day,(hi && event?.venueHi) || event?.venue,(hi && config.cityHi) || config.city].filter(Boolean).join(' · ');
  const params=new URLSearchParams();
  if(guest) params.set('to',guest);
  if(hi) params.set('lang','hi');
  const attr = content=>({element(el){el.setAttribute('content',content);}});
  const rewrite=new HTMLRewriter().on('title',{element(el){el.setInnerContent(title);}})
    .on('meta[property="og:url"]',attr(url.origin+'/?'+params.toString()));
  for(const selector of ['meta[property="og:title"]','meta[name="twitter:title"]']) rewrite.on(selector,attr(title));
  for(const selector of ['meta[property="og:description"]','meta[name="twitter:description"]','meta[name="description"]']) rewrite.on(selector,attr(description));
  const result=rewrite.transform(response);
  result.headers.set('cache-control','private, no-store');
  return result;
}
