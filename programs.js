import SAMPLE from '../../src/data.sample.json';
const SIZE=24,MAX_OFFSET=96,hits=new Map(),key=d=>d.u+'|'+d.p;
let DATA,UNIS,META;
async function init(env){
 if(DATA)return;
 DATA=(env.PROGRAMS&&await env.PROGRAMS.get('data','json'))||SAMPLE;
 const cnt={};DATA.forEach(d=>cnt[d.u]=(cnt[d.u]||0)+1);
 UNIS=Object.keys(cnt).sort((a,b)=>cnt[b]-cnt[a]);
 META={programs:DATA.length,reports:DATA.reduce((n,d)=>n+d.o+d.r+d.w+d.f,0),unis:UNIS.length};
}
const fit=(d,a)=>d.o<3?'few':a==null?null:a>=d.med?'above':a>=d.p25?'in':'reach';
const out=(o,s=200)=>new Response(JSON.stringify(o),{status:s,headers:{'content-type':'application/json','cache-control':'no-store'}});
const SORT={n:(a,b)=>b.o+b.r-a.o-a.r,hi:(a,b)=>(b.o>2)-(a.o>2)||b.med-a.med,lo:(a,b)=>(b.o>2)-(a.o>2)||a.med-b.med,az:(a,b)=>a.p.localeCompare(b.p)};
export async function onRequestPost({request,env}){
 await init(env);
 const ip=request.headers.get('cf-connecting-ip')||'x',now=Date.now(),h=(hits.get(ip)||[]).filter(t=>now-t<60000);
 h.push(now);hits.set(ip,h);if(hits.size>5000)hits.clear();
 if(h.length>40)return out({error:'Too many requests. Wait a minute and try again.'},429);
 const org=request.headers.get('origin');
 if(org&&org!==new URL(request.url).origin)return out({error:'Not allowed.'},403);
 let B;try{B=await request.json()}catch(e){return out({error:'Bad request.'},400)}
 const q=String(B.q||'').trim().toLowerCase().slice(0,60),u=String(B.u||'').slice(0,60),n=Number(B.avg),avg=n>=50&&n<=100?n:null;
 const off=Math.min(Math.max(parseInt(B.offset)||0,0),MAX_OFFSET),keys=new Set((Array.isArray(B.keys)?B.keys:[]).slice(0,60).map(String));
 const counts={above:0,in:0,reach:0};
 if(avg!=null)DATA.forEach(d=>{const f=fit(d,avg);if(f in counts)counts[f]++});
 let r=DATA.filter(d=>(!u||d.u===u)&&(!q||(d.p+' '+d.u+' '+d.c).toLowerCase().includes(q)));
 if(B.fit==='saved')r=r.filter(d=>keys.has(key(d)));
 else if(avg!=null&&['above','in','reach'].includes(B.fit))r=r.filter(d=>fit(d,avg)===B.fit);
 r.sort(SORT[B.sort]||SORT.n);
 const items=r.slice(off,off+SIZE).map(d=>({k:key(d),u:d.u,p:d.p,c:d.c,o:d.o,r:d.r,w:d.w,f:d.f,fit:fit(d,avg),...(d.o>=3?{p25:Math.round(d.p25),med:Math.round(d.med),p75:Math.round(d.p75)}:{})}));
 return out({total:r.length,items,counts:avg!=null?counts:null,unis:UNIS,meta:META,capped:off>=MAX_OFFSET&&r.length>off+SIZE});
}
