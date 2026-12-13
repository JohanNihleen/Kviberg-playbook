{
const $=(s,r=document)=>r.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const SB_BASE='https://rqmiagzfetlrnztrttmz.supabase.co';
const SB_URL=SB_BASE+'/rest/v1/rpc/';
const FN_URL=SB_BASE+'/functions/v1/interpret';
const SB_KEY='sb_publishable_vFrBWXU9j7dFyqNNWy4xUA_yZYderdM';
/* körs vi i iOS-/Android-appen (Capacitor)? Då pekar länkar vi delar på webbadressen och webbpush/service worker används inte */
const NATIVE=!!(window.Capacitor&&window.Capacitor.isNativePlatform&&window.Capacitor.isNativePlatform());const WEB_URL='https://app.e-playbook.org/';if(NATIVE)document.documentElement.classList.add('native');
let DATA={tactics:[],glossary:'',pending:0},LANDED=false;
async function rpc(fn,args){
  const h={apikey:SB_KEY,'Content-Type':'application/json'},tk=await token();if(tk)h.Authorization='Bearer '+tk;
  const r=await fetch(SB_URL+fn,{method:'POST',headers:h,body:JSON.stringify(args||{})});
  const txt=await r.text();let j=null;try{j=txt?JSON.parse(txt):null}catch(e){}
  if(!r.ok){const err=new Error((j&&j.message)||('HTTP '+r.status));err.code=j&&j.message;throw err}
  return j;
}
const root=document.getElementById('root');
const VIS={grid:ls0('kv-grid')!=='0',zone:ls0('kv-zone')!=='0',att:ls0('kv-att')!=='0',def:ls0('kv-def')!=='0',path:ls0('kv-path')!=='0',home:ls0('kv-home')!=='0'};
function ls0(k){try{return localStorage.getItem(k)}catch(e){return null}}
function applyVis(){const c=document.documentElement.classList;c.toggle('nogrid',!VIS.grid);c.toggle('nozone',!VIS.zone);c.toggle('noatt',!VIS.att);c.toggle('nodef',!VIS.def);c.toggle('nopath',!VIS.path);document.querySelectorAll('[data-vis]').forEach(b=>b.setAttribute('aria-pressed',VIS[b.dataset.vis]))}
const D3={on:ls0('kv-3d')==='1',cam:ls0('kv-3dcam')||'coach',mod:null,p:null};
const visTog=(hm)=>`<div class="vis">${hm?`<button id="b3d" aria-pressed="${D3.on}" title="Spela upp kombinationen i 3D">◆ 3D</button>`:''}<button data-vis="grid" aria-pressed="${VIS.grid}">▦ Rutnät</button><button data-vis="zone" aria-pressed="${VIS.zone}">▥ Zoner</button><button data-vis="att" aria-pressed="${VIS.att}">▲ Anfall</button><button data-vis="def" aria-pressed="${VIS.def}">● Försvar</button><button data-vis="path" aria-pressed="${VIS.path}" title="Visa eller dölj rörelsebanorna (pilarna)">↗ Banor</button>${hm?`<button data-vis="home" aria-pressed="${VIS.home}">↩ Hemgång</button>`:''}</div>`;
document.addEventListener('click',e=>{const b=e.target.closest('[data-vis]');if(!b)return;const k=b.dataset.vis;VIS[k]=!VIS[k];try{localStorage.setItem('kv-'+k,VIS[k]?'1':'0')}catch(_){}applyVis();if(k==='home')onHomeToggle()});
applyVis();
const COLS='ABCDEFGHIJKLMNOPQRST';
const ATT=['LW','LB','CB','RB','RW','LP'];
const DEF=['V1','V2','V3','H3','H2','H1','GK'];
const ALLP=[...ATT,...DEF];
const ATTPOS={LW:'A1',LB:'C10',CB:'J11',RB:'R10',RW:'T1',LP:'K8'};
const SYS={'6-0':{V1:'C5',V2:'F6',V3:'I7',H3:'L7',H2:'O6',H1:'R5',GK:'K1'},'5-1':{V1:'C5',V2:'F6',V3:'J7',H3:'K9',H2:'O6',H1:'R5',GK:'K1'},'3-2-1':{V1:'C5',V2:'F9',V3:'J7',H3:'K12',H2:'O9',H1:'R5',GK:'K1'},'4-2':{V1:'C5',V2:'G7',V3:'H10',H3:'M10',H2:'N7',H1:'R5',GK:'K1'}};
const OFFTAGS=['mot 6-0','mot 5-1','mot 3-2-1','mot 4-2','Kontring','Överläge','Underläge','Frikast'];
const DEFTAGS=['6-0','5-1','3-2-1','4-2'];
const OFF=[.48,.38];
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const ease=u=>{u=clamp(u);return u<.5?2*u*u:1-((-2*u+2)**2)/2};
const lerp=(a,b,u)=>[a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u];
const isCell=s=>/^[A-T](1[0-5]|[1-9])$/.test(s);
function cellXY(c){const m=/^([A-T])(\d{1,2})$/.exec(String(c||'').toUpperCase());if(!m)return[10,10];return[COLS.indexOf(m[1])+.5,clamp(+m[2],1,20)-.5]}
function xyCell(p){const c=clamp(Math.floor(p[0]),0,19),r=clamp(Math.floor(p[1])+1,1,15);return COLS[c]+r}
const sideOf=id=>ATT.includes(id)?'A':'D';
const isOurs=(t,id)=>(t.type==='off')===(sideOf(id)==='A');
const ourIds=t=>(t.type==='off'?ATT:DEF).filter(id=>t.setup.pos[id]);
const theirIds=t=>(t.type==='off'?DEF:ATT).filter(id=>t.setup.pos[id]);
function pushOut(p){const px=clamp(p[0],8.5,11.5);let dx=p[0]-px,dy=Math.max(p[1],0);const d=Math.hypot(dx,dy);if(d>=6.1)return p;if(d<1e-6){dx=0;dy=1}const L=Math.hypot(dx,dy);return[px+dx/L*6.15,dy/L*6.15]}
function guard(tg){const dx=10-tg[0],dy=0-tg[1],L=Math.hypot(dx,dy)||1;return pushOut([tg[0]+dx/L*1.1,tg[1]+dy/L*1.1])}
const MOVES=['run','feint','dribble','screen','mark'],BALLS=['pass','shot'];
/* hemgång: anfallare som springer hem när skottet går (klipptyp 'home', tiden följer skottet) */
const HOME_TO={LW:'E15',RW:'P15',LB:'G15',CB:'J15',RB:'N15',LP:'K15'};
const homeDur=id=>id==='LW'||id==='RW'?2.4:2.2;
const lastShot=t=>t.clips.filter(c=>c.t==='shot'&&t.setup.pos[c.p]).sort((a,b)=>b.s-a.s)[0]||null;
/* standard när ingen valt: båda kanterna + den nia som står längst ut och inte sköt (balansspelaren) */
function defaultHome(t){
  t.hg=1;if(t.type!=='off'||t.clips.some(c=>c.t==='home'))return t;
  t.hgAuto=1;
  const sh=lastShot(t);if(!sh)return t;
  const sim=prep(t),stay={LW:'RW',RW:'LW',LB:'RB',RB:'LB'}[sh.p],ids=ATT.filter(id=>t.setup.pos[id]);
  let bal=null,by=-1;for(const id of ['LB','CB','RB'].filter(id=>ids.includes(id)&&id!==sh.p&&id!==stay)){const y=pos(sim,id,sh.s)[1];if(y>by){by=y;bal=id}}
  for(const id of ids)if(id!==sh.p&&id!==stay&&(id==='LW'||id==='RW'||id===bal))t.clips.push({id:nid(),p:id,t:'home',to:HOME_TO[id],s:r2(sh.s),d:homeDur(id)});
  return t;
}
const r2=v=>Math.round(v*100)/100;
const fmt=v=>String(r2(v)).replace('.',',');
const GOALP=[10.6,-.45];
let CID=0;const nid=()=>'c'+(Date.now()%1e7).toString(36)+(CID++).toString(36);
const newTid=()=>'t'+Date.now().toString(36);
const clone=o=>JSON.parse(JSON.stringify(o));
const cEnd=c=>c.t==='pass'?c.s+(c.fly||.4):c.t==='shot'?c.s+.4:c.s+(c.d||0);
function tLen(t){let e=1.5;for(const c of t.clips)e=Math.max(e,cEnd(c)+.6);for(const m of t.markers)e=Math.max(e,m.t+1);return r2(e)}

/* ---------- v1 -> v2 ---------- */
function toV2(t){
  const o={v:2,id:t.id,name:t.name||'',type:t.type||'off',system:t.system||'6-0',tags:t.tags||[],draft:!!t.draft,desc:t.desc||'',roles:t.roles||{},setup:clone(t.setup||{pos:{},ball:null}),markers:[],clips:[]};
  let T=0;
  for(const st of (t.steps||[])){
    const D=st.dur||1.5;o.markers.push({t:r2(T),note:st.note||''});
    const ba=(st.actions||[]).find(a=>a.t==='pass'||a.t==='shot'),mid=ba&&ba.t==='pass'&&ba.mid,md=ba&&!mid?.62*D:D;
    for(const a of (st.actions||[])){
      const c={id:nid(),p:a.p,t:a.t};
      if(a.t==='mark'){c.s=r2(T);c.d=r2(D);c.on=a.on}
      else if(MOVES.includes(a.t)){c.s=r2(T);c.d=r2(md);c.to=a.to;if(a.on)c.on=a.on;if(a.t==='feint')c.side='R'}
      else if(a.t==='pass'){c.to=a.to;if(mid){c.s=r2(T+.3*D);c.fly=r2(.55*D)}else{c.s=r2(T+.62*D);c.fly=r2(.38*D)}}
      else if(a.t==='shot')c.s=r2(T+.62*D);
      else continue;
      o.clips.push(c);
    }
    T+=D;
  }
  return o;
}
/* gamla positionsnamn -> internationella (LW LB CB RB RW LP GK) */
const OLDP={VY:'LW',HY:'RW',VN:'LB',HN:'RB',M9:'CB',VK:'LW',VB:'LB',MB:'CB',HB:'RB',HK:'RW',LS:'LP',MV:'GK'};
const oldTxt=s=>typeof s==='string'?s.replace(/\b(VY|HY|VN|HN|M9|VK|VB|MB|HB|HK|LS|MV)\b/g,m=>OLDP[m]):s;
function renameOld(t){
  if(!t||!t.setup||!t.setup.pos||!Object.keys(t.setup.pos).some(k=>OLDP[k]))return t;
  const P=id=>OLDP[id]||id,pos={},roles={};
  for(const k in t.setup.pos)pos[P(k)]=t.setup.pos[k];t.setup.pos=pos;t.setup.ball=t.setup.ball&&P(t.setup.ball);
  for(const k in (t.roles||{}))roles[P(k)]=oldTxt(t.roles[k]);t.roles=roles;
  t.desc=oldTxt(t.desc);
  for(const m of (t.markers||[]))m.note=oldTxt(m.note);
  for(const st of (t.steps||[])){st.note=oldTxt(st.note);for(const a of (st.actions||[])){a.p=P(a.p);if(a.on)a.on=P(a.on);if(a.t==='pass'&&a.to)a.to=P(a.to)}}
  for(const c of (t.clips||[])){c.p=P(c.p);if(c.on)c.on=P(c.on);if(c.t==='pass'&&c.to)c.to=P(c.to)}
  return t;
}
function norm(t){if(!t)return t;t=renameOld(t);if(t.v!==2)t=toV2(t);t.markers=t.markers||[];t.clips=t.clips||[];t.call=t.call||'';t.start=t.start==='H'?'H':'V';t.roles=t.roles||{};t.tags=t.tags||[];t.clips=t.clips.filter(c=>!(c.p==='GK'&&MOVES.includes(c.t)));for(const c of t.clips)if(!c.id)c.id=nid();brNorm(t);if(!t.hg)defaultHome(t);return t}

/* ---------- alternativa avslut ----------
   t.branch={at,cur,alts:[{name,read,markers,clips}]}. Allt som börjar före tiden 'at' (och hemgången) är stammen
   och delas av alla avslut. t.markers/t.clips = stammen + avslutet 'cur' (det som visas/redigeras); alts[cur] kan
   vara inaktuellt tills brSync körs. Sparas alltid med cur=0, så t.clips är en hel kombination även för gammal kod. */
const BR_E=1e-3,BR_MAX=4;
const inTrunk=(c,at)=>c.t==='home'||c.s<at-BR_E;
const altName=(b,i)=>(b.alts[i]&&b.alts[i].name)||'Avslut '+(i+1);
function brNorm(t){
  const b=t.branch;if(!b)return;
  if(!Array.isArray(b.alts)||b.alts.length<2||!(b.at>=0)){delete t.branch;return}
  b.at=r2(b.at);b.cur=clamp(b.cur|0,0,b.alts.length-1);
  for(const a of b.alts){a.name=String(a.name||'').trim();a.read=String(a.read||'').trim();a.clips=(a.clips||[]).filter(c=>!(c.p==='GK'&&MOVES.includes(c.t)));a.markers=a.markers||[];for(const c of a.clips)if(!c.id)c.id=nid()}
}
function brSync(t){const b=t.branch;if(!b)return t;const a=b.alts[b.cur||0];a.clips=t.clips.filter(c=>!inTrunk(c,b.at));a.markers=t.markers.filter(m=>m.t>=b.at-BR_E);return t}
/* hemgången räknas om per avslut när den är appens standardval (hgAuto) */
function autoHome(t){if(!t.hgAuto)return t;t.clips=t.clips.filter(c=>c.t!=='home');t.hg=0;return defaultHome(t)}
function brUse(t,k,noSync){
  const b=t.branch;if(!b)return t;if(!noSync)brSync(t);k=clamp(k|0,0,b.alts.length-1);const a=b.alts[k];
  t.clips=t.clips.filter(c=>inTrunk(c,b.at)).concat(clone(a.clips));
  t.markers=t.markers.filter(m=>m.t<b.at-BR_E).concat(clone(a.markers));
  if(!t.markers.some(m=>Math.abs(m.t-b.at)<BR_E))t.markers.push({t:b.at,note:''});
  t.markers.sort((x,y)=>x.t-y.t);b.cur=k;return autoHome(t);
}
const altFlat=(t,k)=>t.branch?brUse(clone(t),k):t;
const brCanon=t=>{const o=clone(t);if(o.branch){brUse(o,0);o.branch.cur=0}return o};
const homeSet=t=>t.clips.filter(c=>c.t==='home').map(c=>c.p).sort().join();
const reId=a=>{a.clips=a.clips.map(c=>({...clone(c),id:nid()}));return a};
function brCreate(t,at){
  if(t.branch)return t;
  if(!t.hgAuto&&t.type==='off'&&homeSet(t)){const x=clone(t);x.clips=x.clips.filter(c=>c.t!=='home');x.hg=0;defaultHome(x);if(homeSet(x)===homeSet(t))t.hgAuto=1}
  t.branch={at:r2(at),cur:0,alts:[{name:'Avslut 1',read:'',clips:[],markers:[]}]};brSync(t);
  t.branch.alts.push(reId({...clone(t.branch.alts[0]),name:'Avslut 2',read:''}));
  return brUse(t,1);
}
function brAdd(t){const b=t.branch;if(!b||b.alts.length>=BR_MAX)return t;brSync(t);b.alts.push(reId({...clone(b.alts[b.cur]),name:'Avslut '+(b.alts.length+1),read:''}));return brUse(t,b.alts.length-1,true)}
function brDel(t,k){
  const b=t.branch;if(!b)return t;brSync(t);b.alts.splice(k,1);
  if(b.alts.length<2){const a=b.alts[0];t.clips=t.clips.filter(c=>inTrunk(c,b.at)).concat(a.clips);t.markers=t.markers.filter(m=>m.t<b.at-BR_E).concat(a.markers);delete t.branch;return autoHome(t)}
  return brUse(t,Math.min(k,b.alts.length-1),true);
}

/* spegling: start vänster <-> start höger */
const MIRP={LW:'RW',RW:'LW',LB:'RB',RB:'LB'};
const mId=id=>MIRP[id]||(/^[VH][123]$/.test(id||'')?(id[0]==='V'?'H':'V')+id[1]:id);
const mCell=c=>isCell(c)?COLS[19-COLS.indexOf(c[0])]+c.slice(1):c;
function mirrorT(t0){
  const t=clone(t0),pos={},roles={};
  for(const id in t.setup.pos)pos[mId(id)]=mCell(t.setup.pos[id]);t.setup.pos=pos;
  t.setup.ball=mId(t.setup.ball);
  for(const id in t.roles)roles[mId(id)]=t.roles[id];t.roles=roles;
  for(const c of t.clips){c.p=mId(c.p);if(c.to)c.to=isCell(c.to)?mCell(c.to):mId(c.to);if(c.on)c.on=mId(c.on);if(c.via)c.via=mCell(c.via);if(c.side)c.side=c.side==='L'?'R':'L';if(typeof c.ang==='number')c.ang=(360-c.ang)%360}
  t.start=t.start==='H'?'V':'H';return t;
}
/* ---------- spärr: försvarare + sida (vinkel) ----------
   ang i grader runt försvararen: 0 = mot mål (baksidan), 90 = höger, 180 = ut mot planen (framsidan), 270 = vänster. */
const SCR_D=1;
const scrOK=c=>c.t==='screen'&&!!c.on&&typeof c.ang==='number'&&isFinite(c.ang);
const angOff=a=>{const r=a*Math.PI/180;return[Math.sin(r)*SCR_D,-Math.cos(r)*SCR_D]};
const angOf=(from,to)=>((Math.round(Math.atan2(to[0]-from[0],-(to[1]-from[1]))*180/Math.PI/15)*15)%360+360)%360;
function sideWord(a){a=((a%360)+360)%360;const v=Math.cos(a*Math.PI/180),h=Math.sin(a*Math.PI/180);
  if(Math.abs(v)>=Math.abs(h)-1e-6)return v>0?'baksidan':'framsidan';
  return h>0?'höger sida':'vänster sida'}
function scrAt(sim,c,x,dep){const d=pos(sim,c.on,x,dep+1);if(!d)return null;const o=angOff(c.ang);return pushOut([d[0]+o[0],d[1]+o[1]])}
function setScrTo(sim,c,cell){if(scrOK(c)&&sim.home[c.on]){const d=pos(sim,c.on,c.s+c.d);c.ang=angOf(d,cellXY(cell))}else c.to=cell}
/* ---------- engine ---------- */
function holderAt(sim,tm){let h=sim.h0;for(const e of sim.bt){if(tm<e.s)break;h=e.t==='pass'?(tm>=e.s+(e.fly||.4)?e.to:null):null}return h}
function prep(t){
  const home={},mv={};
  for(const id in t.setup.pos){home[id]=cellXY(t.setup.pos[id]);mv[id]=[]}
  const sim={t,home,mv,bt:[],warn:{},T:tLen(t),h0:t.setup.ball&&home[t.setup.ball]?t.setup.ball:null};
  const sh=lastShot(t);
  for(const c of t.clips){
    if(!home[c.p]){sim.warn[c.id]=c.p+' är inte med i uppställningen';continue}
    if(c.t==='home'){
      if(t.type!=='off'||!ATT.includes(c.p)){sim.warn[c.id]='Hemgång gäller bara anfallare';continue}
      if(!sh){sim.warn[c.id]='Ingen avslutning – hemgången startar när skottet går';continue}
      if(!isCell(c.to))c.to=HOME_TO[c.p]||'J15';if(!(c.d>0))c.d=homeDur(c.p);
      c.s=r2(sh.s);mv[c.p].push(c);continue}
    if(MOVES.includes(c.t)){if(c.p==='GK'){sim.warn[c.id]='Målvakten följer bollen automatiskt – klippet används inte';continue}if(c.t==='mark'?!home[c.on]:scrOK(c)?!home[c.on]:!isCell(c.to)){sim.warn[c.id]='Saknar mål';continue}mv[c.p].push(c)}
  }
  for(const id in mv){mv[id].sort((a,b)=>a.s-b.s||(a.t==='home')-(b.t==='home'));const L=mv[id];for(let i=1;i<L.length;i++)if(L[i].t==='home'&&L[i].s<L[i-1].s+L[i-1].d)L[i].s=r2(L[i-1].s+L[i-1].d);else if(L[i].s<L[i-1].s+L[i-1].d-1e-3)sim.warn[L[i].id]='Krockar med '+id+'s förra klipp'}
  let h=sim.h0;
  for(const e of t.clips.filter(c=>BALLS.includes(c.t)).sort((a,b)=>a.s-b.s)){
    if(!h){sim.warn[e.id]='Ingen har bollen här';continue}
    if(h!==e.p){sim.warn[e.id]=h+' har bollen här, inte '+e.p;continue}
    if(e.t==='pass'&&(!home[e.to]||e.to===e.p||sideOf(e.to)!==sideOf(e.p))){sim.warn[e.id]='Ogiltig mottagare';continue}
    sim.bt.push(e);h=e.t==='pass'?e.to:null;
  }
  for(const id in mv)for(const c of mv[id])if(c.t==='dribble'&&holderAt(sim,c.s+.01)!==c.p&&!sim.warn[c.id])sim.warn[c.id]=c.p+' har inte bollen när studsen börjar';
  gkTrack(sim);
  for(const id in mv)for(const c of mv[id])if(scrOK(c)){const e=pos(sim,c.p,c.s+c.d),d=pos(sim,c.on,c.s+c.d);if(e)c.to=xyCell(e)}
  return sim;
}
function bez(A,V,B,u){if(!V)return lerp(A,B,u);const C=[2*V[0]-(A[0]+B[0])/2,2*V[1]-(A[1]+B[1])/2],m=1-u;return[m*m*A[0]+2*m*u*C[0]+u*u*B[0],m*m*A[1]+2*m*u*C[1]+u*u*B[1]]}
function clipPt(c,A,B,u){
  let q=bez(A,c.via?cellXY(c.via):null,B,u);
  if(c.t==='feint'){const dx=B[0]-A[0],dy=B[1]-A[1],L=Math.hypot(dx,dy)||1,o=Math.sin(Math.PI*2*u)*.75*(c.side==='L'?-1:1);q=[q[0]-dy/L*o,q[1]+dx/L*o]}
  return q;
}
function pos(sim,id,tm,dep=0){
  let P=sim.home[id];if(!P)return null;
  if(id==='GK'&&sim.gk)return gkAt(sim.gk,tm);
  for(const c of sim.mv[id]){
    if(tm<=c.s)return P;
    const A=P,end=c.s+c.d;
    if(c.t==='mark'){
      const tg=x=>dep>3?A:guard(pos(sim,c.on,x,dep+1));
      if(tm<end)return lerp(A,tg(tm),ease((tm-c.s)/Math.min(.6,c.d)));
      P=tg(end);continue;
    }
    if(scrOK(c)&&sim.home[c.on]){
      const tg=x=>dep>3?A:(scrAt(sim,c,x,dep)||A);
      if(tm<end)return clipPt(c,A,tg(tm),ease((tm-c.s)/c.d));
      P=tg(end);continue;
    }
    const B=cellXY(c.to);
    if(tm<end)return clipPt(c,A,B,ease((tm-c.s)/c.d));
    P=B;
  }
  return P;
}
const withOff=p=>[p[0]+OFF[0],p[1]+OFF[1]];
function ball(sim,tm){
  let h=sim.h0;
  for(const e of sim.bt){
    if(tm<e.s)break;
    const fl=e.t==='pass'?(e.fly||.4):.35,A=withOff(pos(sim,e.p,e.s));
    if(tm<e.s+fl){const u=(tm-e.s)/fl,B=e.t==='pass'?withOff(pos(sim,e.to,e.s+fl)):GOALP;return{xy:lerp(A,B,u),s:1+.45*Math.sin(Math.PI*u)}}
    if(e.t==='shot')return{xy:GOALP,s:1,goal:tm-(e.s+fl)};
    h=e.to;
  }
  if(!h)return null;
  let s=1;const d=sim.mv[h].find(c=>c.t==='dribble'&&tm>c.s&&tm<c.s+c.d);if(d)s=.72+.28*Math.abs(Math.cos((tm-d.s)*Math.PI*4.4));
  return{xy:withOff(pos(sim,h,tm)),s,h};
}
/* ---------- målvakten ----------
   GK följer bollen automatiskt: en liten båge framför mål (högst ~0,5 m ut), och ut ~3 m mot bollen när en
   bollhållare kommer in mot 6 m-linjen (mindre mot kanterna, där GK tar korta hörnet). Vid skott står GK kvar
   där skottet släpptes; har GK själv bollen står GK still. Spåret räknas fram en gång i prep() med en högsta
   fart, så att rörelsen blir mjuk. Egna GK-rörelser i taktiken används inte. */
const GK_A=1.3,GK_B=.5,GK_OUT=2.5,GK_V=6,GK_DT=1/60;
function gkAt(g,tm){
  const n=g.pts.length;if(!n)return g.home;
  const k=Math.max(0,tm/g.dt),i=Math.floor(k);
  return i>=n-1?g.pts[n-1]:lerp(g.pts[i],g.pts[i+1],k-i);
}
function gkTarget(sim,tm){
  let B=null;
  for(const e of sim.bt){if(e.s>tm)break;if(e.t==='shot'){B=pos(sim,e.p,e.s);break}}
  if(!B){const b=ball(sim,tm);if(!b||!b.xy||b.h==='GK')return null;B=b.h?pos(sim,b.h,tm):b.xy} /* bollhållarens egen position */
  const th=clamp(Math.atan2(Math.max(B[1],.05),B[0]-10),.17,Math.PI-.17);
  const P=[10+GK_A*Math.cos(th),GK_B*Math.sin(th)];
  const px=clamp(B[0],8.5,11.5),s=Math.hypot(B[0]-px,Math.max(B[1],0))-6; /* hur långt utanför 6 m-linjen bollen är */
  const w=clamp((2.6-s)/1.2),L=Math.hypot(B[0]-P[0],B[1]-P[1]),e=Math.min(GK_OUT*w*Math.sin(th),L-1.2);
  return e>0?[P[0]+(B[0]-P[0])/L*e,P[1]+(B[1]-P[1])/L*e]:P;
}
function gkTrack(sim){
  if(!sim.home.GK)return;
  const g={dt:GK_DT,pts:[],home:sim.home.GK},n=Math.ceil(sim.T/GK_DT)+1,mx=GK_V*GK_DT;sim.gk=g;
  let P=gkTarget(sim,0)||sim.home.GK;g.pts.push(P);
  for(let i=1;i<n;i++){
    const tg=gkTarget(sim,i*GK_DT);
    if(tg){const dx=tg[0]-P[0],dy=tg[1]-P[1],L=Math.hypot(dx,dy);P=L<=mx?tg:[P[0]+dx/L*mx,P[1]+dy/L*mx]}
    g.pts.push(P);
  }
}
function stepList(t,T){
  const ms=[...t.markers].sort((a,b)=>a.t-b.t);
  if(!ms.length)return[{t0:0,t1:T,note:'',mi:-1}];
  return ms.map((m,i)=>({t0:i===0?0:m.t,t1:i+1<ms.length?ms[i+1].t:T,note:m.note||'',mi:t.markers.indexOf(m)}));
}
function stepIdx(steps,tm){let k=0;for(let i=0;i<steps.length;i++)if(steps[i].t0<=tm+1e-6)k=i;return k}
const clipsOfStep=(t,steps,k)=>t.clips.filter(c=>stepIdx(steps,c.s)===k).sort((a,b)=>a.s-b.s);

/* ---------- SVG ---------- */
const VB='-1.4 -1.5 22.8 17.9';
document.body.insertAdjacentHTML('afterbegin',`<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
<linearGradient id="floor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3b97c9"/><stop offset="1" stop-color="#3690c2"/></linearGradient>
<pattern id="planks" width="1.6" height="20" patternUnits="userSpaceOnUse"><rect width="1.6" height="20" fill="none"/><path d="M1.6 0V20" stroke="#a8682a" stroke-opacity=".12" stroke-width=".04"/></pattern>
<pattern id="net" width=".3" height=".3" patternUnits="userSpaceOnUse"><path d="M0 0H.3M0 0V.3" stroke="#fff" stroke-width=".03"/></pattern>
<marker id="ar-o" viewBox="0 0 10 10" refX="7" refY="5" markerWidth=".7" markerHeight=".7" markerUnits="userSpaceOnUse" orient="auto"><path d="M0 0L10 5L0 10z" fill="#7d0619"/></marker>
<marker id="ar-t" viewBox="0 0 10 10" refX="7" refY="5" markerWidth=".7" markerHeight=".7" markerUnits="userSpaceOnUse" orient="auto"><path d="M0 0L10 5L0 10z" fill="#0f1e2b"/></marker>
<marker id="ar-b" viewBox="0 0 10 10" refX="7" refY="5" markerWidth=".75" markerHeight=".75" markerUnits="userSpaceOnUse" orient="auto"><path d="M0 0L10 5L0 10z" fill="#fff"/></marker>
</defs></svg>`);
function courtSVG(){
  let gl='';for(let i=1;i<20;i++)gl+=`M${i} 0V15`;for(let i=1;i<15;i++)gl+=`M0 ${i}H20`;
  let lab='';
  for(let i=0;i<20;i++)lab+=`<text x="${i+.5}" y="15.85" class="lb">${COLS[i]}</text>`;
  for(let r=1;r<=15;r++)lab+=`<text x="-.7" y="${r-.5}" class="lb">${r}</text>`;
  return `<style>.lb{font:600 .52px Barlow,sans-serif;fill:#fff;fill-opacity:.8;text-anchor:middle;dominant-baseline:central}.pl{font:700 .5px "Barlow Condensed",sans-serif;text-anchor:middle;dominant-baseline:central;pointer-events:none}.hd{cursor:grab}.zn{font:700 1.5px "Barlow Condensed",sans-serif;fill:#2373a3;fill-opacity:1;text-anchor:middle;dominant-baseline:central;pointer-events:none}</style>
<rect x="-1.4" y="-1.5" width="22.8" height="17.9" fill="#3383b4"/><rect x="0" y="0" width="20" height="15" fill="url(#floor)"/>
<g class="vgrid"><path d="${gl}" stroke="#fff" stroke-opacity=".16" stroke-width=".035"/>
<path d="M5 0V15M10 0V15M15 0V15M0 5H20M0 10H20" stroke="#fff" stroke-opacity=".2" stroke-width=".05"/></g>
<g class="vzone"><path d="M7.8 5.96L6.1 15M12.2 5.96L13.9 15M3.9 3.86L0 8.9M16.1 3.86L20 8.9" stroke="#0b2c48" stroke-opacity=".6" stroke-width=".09"/>
${[[1.6,3.4,1],[4.8,6.9,2],[10,7.7,3],[15.2,6.9,2],[18.4,3.4,1]].map(([x,y,z])=>`<text x="${x}" y="${y}" class="zn">${z}</text>`).join('')}</g>
<path d="M2.5 0A6 6 0 0 0 8.5 6H11.5A6 6 0 0 0 17.5 0Z" fill="#da9a48" stroke="#fff" stroke-width=".1"/>
<path d="M0 2.958A9 9 0 0 0 8.5 9H11.5A9 9 0 0 0 20 2.958" fill="none" stroke="#fff" stroke-width=".1" stroke-dasharray=".45 .35"/>
<path d="M9.5 7H10.5M9.92 4H10.08" stroke="#fff" stroke-width=".1"/>
<path d="M0 15V0H20V15" fill="none" stroke="#fff" stroke-width=".12"/>
<rect x="8.5" y="-.95" width="3" height=".95" fill="#3a3a3a" fill-opacity=".25"/><rect x="8.5" y="-.95" width="3" height=".95" fill="url(#net)"/>
<path d="M8.5 0V-.95H11.5V0" fill="none" stroke="#c8102e" stroke-width=".14" stroke-dasharray=".2 .2"/>
<g class="vgrid">${lab}</g>`;
}
function pieceSVG(t,id,p,o={}){
  if(!p)return'';
  const ours=isOurs(t,id),[x,y]=p.map(v=>+v.toFixed(3)),op=o.dim?' opacity=".4"':'';
  let s='';
  if(o.hi)s+=`<circle cx="${x}" cy="${y}" r="1.05" fill="#ffd21f" fill-opacity=".55" stroke="#111" stroke-width=".06"/>`;
  if(o.sel)s+=`<circle cx="${x}" cy="${y}" r="1" fill="none" stroke="#111" stroke-width=".12" stroke-dasharray=".25 .15"/>`;
  if(ours)s+=`<g${op}><path d="M${x} ${y-.8}L${x-.74} ${y+.52}L${x+.74} ${y+.52}Z" fill="#c8102e" stroke="#111" stroke-width=".12" stroke-linejoin="round"/><text x="${x}" y="${y+.17}" class="pl" fill="#fff" style="font-size:.42px">${esc(id)}</text></g>`;
  else s+=`<g${op}><circle cx="${x}" cy="${y}" r=".58" fill="#1d2d3b" stroke="#fff" stroke-width=".07"/><text x="${x}" y="${y+.02}" class="pl" fill="#fff">${esc(id)}</text></g>`;
  return s;
}
const f=p=>p[0].toFixed(2)+' '+p[1].toFixed(2);
function trimEnd(pts,d){
  const B=pts[pts.length-1];let i=pts.length-2;
  while(i>=0&&Math.hypot(pts[i][0]-B[0],pts[i][1]-B[1])<d)i--;
  if(i<0)return null;
  const P=pts[i],L=Math.hypot(B[0]-P[0],B[1]-P[1]);
  return[...pts.slice(0,i+1),[B[0]-(B[0]-P[0])/L*d,B[1]-(B[1]-P[1])/L*d]];
}
function clipPts(sim,c,n=24){
  const pts=[];
  if(c.t==='mark'){for(let i=0;i<=n;i++)pts.push(pos(sim,c.p,c.s+c.d*i/n));return pts}
  if(scrOK(c)&&sim.home[c.on]){for(let i=0;i<=n;i++)pts.push(pos(sim,c.p,c.s+c.d*i/n));return pts}
  const A=pos(sim,c.p,c.s),B=cellXY(c.to);for(let i=0;i<=n;i++)pts.push(clipPt(c,A,B,i/n));return pts;
}
function clipArrow(sim,c,o={}){
  const t=sim.t;if(!sim.home[c.p])return'';
  const ours=isOurs(t,c.p),col=ours?'#7d0619':'#0f1e2b',mk=ours?'ar-o':'ar-t',op=o.dim?' opacity=".22"':'',k=o.sel?1.7:1;
  if(c.t==='pass'||c.t==='shot'){
    if(!sim.bt.includes(c))return'';
    const fl=c.t==='pass'?(c.fly||.4):.35,A=withOff(pos(sim,c.p,c.s)),B=c.t==='pass'?withOff(pos(sim,c.to,c.s+fl)):[10.6,-.2];
    const E=trimEnd([A,B],.3);if(!E)return'';
    return `<path d="M${f(E[0])}L${f(E[1])}" stroke="#fff" stroke-width="${(c.t==='shot'?.14:.1)*k}" marker-end="url(#ar-b)"${op}/>`;
  }
  if(sim.warn[c.id]&&!sim.mv[c.p].includes(c))return'';
  const pts=clipPts(sim,c),tr=trimEnd(pts,.68);if(!tr)return'';
  const d='M'+tr.map(f).join('L');let s='';
  if(c.t==='mark')s=`<path d="${d}" fill="none" stroke="${col}" stroke-width="${.08*k}" stroke-dasharray=".08 .16" stroke-linecap="round" marker-end="url(#${mk})"${op}/>`;
  else if(c.t==='dribble')s=`<path d="${d}" fill="none" stroke="${col}" stroke-width="${.11*k}" stroke-dasharray=".05 .2" stroke-linecap="round" marker-end="url(#${mk})"${op}/>`;
  else if(c.t==='feint')s=`<path d="${d}" fill="none" stroke="${col}" stroke-width="${.11*k}" marker-end="url(#${mk})"${op}/>`;
  else s=`<path d="${d}" fill="none" stroke="${col}" stroke-width="${.1*k}" stroke-dasharray=".32 .2" marker-end="url(#${mk})"${op}/>`;
  if(c.t==='screen'){const B=pts[pts.length-1],on=c.on&&sim.home[c.on]?pos(sim,c.on,c.s+c.d):null;let dx=0,dy=-1;if(on){dx=on[0]-B[0];dy=on[1]-B[1];const L=Math.hypot(dx,dy)||1;dx/=L;dy/=L}const q=[B[0]+dx*.72,B[1]+dy*.72];s+=`<path d="M${f([q[0]-dy*.6,q[1]+dx*.6])}L${f([q[0]+dy*.6,q[1]-dx*.6])}" stroke="${col}" stroke-width=".2" stroke-linecap="round"${op}/>`}
  return s;
}
function sceneSVG(sim,tm,o={}){
  const t=sim.t;let s='';
  for(const c of (o.clips||[]))if(!(o.noDef&&sideOf(c.p)==='D'))s+=`<g class="pa sd-${sideOf(c.p)}${c.t==='pass'||c.t==='shot'?' sd-ball':''}">`+clipArrow(sim,c,{dim:o.role&&c.p!==o.role&&!(c.t==='pass'&&c.to===o.role),sel:o.selC===c.id})+'</g>';
  const ids=Object.keys(sim.home);ids.sort((a,b)=>(a===o.role)-(b===o.role));
  for(const id of ids)s+=`<g class="sd-${sideOf(id)}">`+pieceSVG(t,id,pos(sim,id,tm),{dim:o.role&&id!==o.role,hi:o.role===id,sel:o.sel===id})+'</g>';
  const b=ball(sim,tm);
  if(b&&b.xy)s+=`<circle class="sd-ball" cx="${b.xy[0].toFixed(3)}" cy="${b.xy[1].toFixed(3)}" r="${(.27*b.s).toFixed(3)}" fill="#ffd21f" stroke="#3a2a00" stroke-width=".07"/>`;
  if(b&&b.goal!=null&&b.goal<1.6)s+=`<rect x="8.5" y="-.95" width="3" height=".95" fill="#ffd21f" opacity="${(.45+.35*Math.sin(b.goal*20)).toFixed(2)}"/>`;
  return s;
}
/* planen i listans kort: samma plan som i visningen men utan rutnät, zoner och etiketter */
const MINICOURT=`<rect x="-.3" y="-1.1" width="20.6" height="16.4" fill="#3383b4"/><rect width="20" height="15" fill="url(#floor)"/><path d="M2.5 0A6 6 0 0 0 8.5 6H11.5A6 6 0 0 0 17.5 0Z" fill="#da9a48" stroke="#fff" stroke-width=".1"/><path d="M0 2.958A9 9 0 0 0 8.5 9H11.5A9 9 0 0 0 20 2.958" fill="none" stroke="#fff" stroke-width=".1" stroke-dasharray=".45 .35"/><path d="M9.5 7H10.5M9.92 4H10.08" stroke="#fff" stroke-width=".1"/><path d="M0 15V0H20V15" fill="none" stroke="#fff" stroke-width=".12"/><rect x="8.5" y="-.95" width="3" height=".95" fill="#3a3a3a" fill-opacity=".25"/><rect x="8.5" y="-.95" width="3" height=".95" fill="url(#net)"/><path d="M8.5 0V-.95H11.5V0" fill="none" stroke="#c8102e" stroke-width=".14" stroke-dasharray=".2 .2"/>`;
/* stillbild: startuppställningen med bollen hos bollhållaren (animationens första bildruta, inga linjer).
   .an fylls med animationen när man hovrar. */
function miniSVG(t){
  return `<svg viewBox="-.3 -1.1 20.6 16.4" aria-hidden="true">${MINICOURT}<g class="st">${cardFrame(prep(t),0)}</g><g class="an"></g></svg>`;
}
/* en bildruta av animationen i kortet: bara spelare och boll (inga banor), oberoende av visningens filter */
function cardFrame(sim,tm){
  let s='';
  for(const id in sim.home)s+=pieceSVG(sim.t,id,pos(sim,id,tm));
  const b=ball(sim,tm);
  if(b&&b.xy)s+=`<circle cx="${b.xy[0].toFixed(3)}" cy="${b.xy[1].toFixed(3)}" r="${(.32*b.s).toFixed(3)}" fill="#ffd21f" stroke="#3a2a00" stroke-width=".07"/>`;
  if(b&&b.goal!=null&&b.goal<1.6)s+=`<rect x="8.5" y="-.95" width="3" height=".95" fill="#ffd21f" opacity="${(.45+.35*Math.sin(b.goal*20)).toFixed(2)}"/>`;
  return s;
}
let CP=null;
function cardPlay(a){
  if(MOB||thTouch())return;
  if(CP&&CP.a===a)return;
  cardStop();
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const t=DATA.tactics.find(x=>x.id===a.dataset.tid),g=a.querySelector('.an');if(!t||!g)return;
  const sim=prep(t),steps=stepList(t,sim.T),bars=[...a.querySelectorAll('.cprog b')],HOLD=1.2;
  CP={a,g,raf:0,t0:null};a.classList.add('playing');
  const fr=ts=>{
    if(!CP||CP.a!==a)return;
    if(!a.isConnected){CP=null;return}
    if(CP.t0==null)CP.t0=ts;
    const tm=Math.min(sim.T,((ts-CP.t0)/1000*PSPD)%(sim.T+HOLD*PSPD));
    g.innerHTML=cardFrame(sim,tm);
    steps.forEach((s,i)=>{if(bars[i])bars[i].style.width=(clamp((tm-s.t0)/Math.max(.001,s.t1-s.t0),0,1)*100).toFixed(1)+'%'});
    CP.raf=requestAnimationFrame(fr);
  };
  CP.raf=requestAnimationFrame(fr);
}
/* mobil: alla synliga kort animerar i loop */
let MA=null;
function mobAnimStop(){if(!MA)return;cancelAnimationFrame(MA.raf);MA.io.disconnect();MA.on.forEach(c=>{c.a.classList.remove('playing');c.g.innerHTML=''});MA=null}
/* förhandsvisningar (kort och miniatyrer) spelas i halv fart; paus i slutet är i riktiga sekunder */
const PSPD=.5;
function mobAnimAll(){
  mobAnimStop();
  if(!thTouch()||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const cards=[...root.querySelectorAll('.card[data-tid]')];if(!cards.length)return;
  const HOLD=1.2,on=new Map();
  const io=new IntersectionObserver(es=>es.forEach(e=>{const a=e.target;
    if(e.isIntersecting){if(on.has(a))return;const t=DATA.tactics.find(x=>x.id===a.dataset.tid),g=a.querySelector('.an');if(!t||!g)return;
      const sim=prep(t);on.set(a,{a,g,sim,steps:stepList(t,sim.T),bars:[...a.querySelectorAll('.cprog b')],t0:null});a.classList.add('playing')}
    else{const c=on.get(a);if(c){c.a.classList.remove('playing');c.g.innerHTML='';c.bars.forEach(b=>b.style.width='');on.delete(a)}}
  }),{rootMargin:'80px 0px'});
  cards.forEach(a=>io.observe(a));
  MA={io,on,raf:0};
  const fr=ts=>{
    if(!MA||MA.on!==on)return;
    if(!cards[0].isConnected){mobAnimStop();return}
    on.forEach(c=>{if(c.t0==null)c.t0=ts;const tm=Math.min(c.sim.T,((ts-c.t0)/1000*PSPD)%(c.sim.T+HOLD*PSPD));
      c.g.innerHTML=cardFrame(c.sim,tm);
      c.steps.forEach((s,i)=>{if(c.bars[i])c.bars[i].style.width=(clamp((tm-s.t0)/Math.max(.001,s.t1-s.t0),0,1)*100).toFixed(1)+'%'})});
    MA.raf=requestAnimationFrame(fr);
  };
  MA.raf=requestAnimationFrame(fr);
}
function cardStop(a){
  if(!CP||(a&&CP.a!==a))return;
  cancelAnimationFrame(CP.raf);CP.a.classList.remove('playing');CP.g.innerHTML='';CP=null;
}
/* förhandsbilder utanför kombinationslistan (träningspass, övningsbank, väljare, klubbens bibliotek):
   rör sig vid hovring på dator, och av sig själva när de syns på mobil/surfplatta */
const TH=new Map();let THN=0;
function thReg(f){
  if(TH.size>600){const live=new Set([...document.querySelectorAll('svg[data-th]')].map(s=>+s.dataset.th));for(const k of TH.keys())if(!live.has(k))TH.delete(k)}
  TH.set(++THN,f);return THN;
}
function tacThumb(t){
  const sim=prep(t),k=thReg({T:sim.T,fr:tm=>cardFrame(sim,tm)});
  return `<svg viewBox="-.3 -1.1 20.6 16.4" data-th="${k}" aria-hidden="true">${MINICOURT}<g class="thf">${cardFrame(sim,0)}</g></svg>`;
}
const THA={on:new Map(),raf:0,hov:null,io:null};
/* förhandsvisningar spelar alltid (i halv fart, PSPD) när de syns – även på dator */
const thTouch=()=>true;
const thRM=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
function thStart(svg){
  if(THA.on.has(svg)||thRM())return;
  const f=TH.get(+svg.dataset.th),g=svg.querySelector('.thf');if(!f||!g||!(f.T>0))return;
  THA.on.set(svg,{g,f,t0:null});if(!THA.raf)THA.raf=requestAnimationFrame(thTick);
}
function thStop(svg){const c=THA.on.get(svg);if(!c)return;THA.on.delete(svg);try{c.g.innerHTML=c.f.fr(0)}catch(e){}}
function thTick(ts){
  THA.raf=0;
  THA.on.forEach((c,svg)=>{
    if(!svg.isConnected){THA.on.delete(svg);return}
    if(c.t0==null)c.t0=ts;
    try{c.g.innerHTML=c.f.fr(Math.min(c.f.T,((ts-c.t0)/1000*PSPD)%(c.f.T+1.2*PSPD)))}catch(e){THA.on.delete(svg)}
  });
  if(THA.on.size)THA.raf=requestAnimationFrame(thTick);
}
function thInit(){
  if(!('IntersectionObserver' in window))return;
  THA.io=new IntersectionObserver(es=>es.forEach(e=>{if(!thTouch())return;if(e.isIntersecting)thStart(e.target);else thStop(e.target)}),{rootMargin:'60px 0px'});
  let q=0;
  const scan=()=>{q=0;document.querySelectorAll('svg[data-th]:not([data-tho])').forEach(s=>{s.dataset.tho='1';THA.io.observe(s)})};
  new MutationObserver(()=>{if(!q)q=setTimeout(scan,30)}).observe(document.body,{childList:true,subtree:true});
  scan();
  document.addEventListener('pointerover',e=>{
    if(e.pointerType!=='mouse'||thTouch())return;
    const c=e.target.closest&&(e.target.closest('.trb')||e.target.closest('a,button,label,.trpimg,.card,figure')),svg=c?c.querySelector('svg[data-th]'):null;
    if(svg===THA.hov)return;
    if(THA.hov)thStop(THA.hov);
    THA.hov=svg;if(svg)thStart(svg);
  });
}
const nMoves=t=>{const n=Math.max(1,t.markers.length);return n+(n===1?' rörelse':' rörelser')};

/* ---------- text ---------- */
const VERB={run:'spring',dribble:'studs',feint:'fint',screen:'spärr',mark:'markera',pass:'pass',shot:'skott',home:'hemgång'};
const VERBS={spring:'run',springa:'run',springer:'run',löp:'run',löpning:'run',run:'run',studs:'dribble',studsa:'dribble',studsar:'dribble',dribbla:'dribble',fint:'feint',finta:'feint',fintar:'feint',spärr:'screen',spärra:'screen',spärrar:'screen',markera:'mark',markerar:'mark',pass:'pass',passa:'pass',passar:'pass',passning:'pass',skott:'shot',skjut:'shot',skjuter:'shot',hemgång:'home',hem:'home'};
/* plats i ord: zon + linje (för texter till spelarna) */
function place(cell){
  const [x,y]=cellXY(cell),dx=x<8.5?8.5-x:x>11.5?x-11.5:0,d=Math.hypot(dx,y);
  const cr=(a,b,px,py)=>(b[0]-a[0])*(py-a[1])-(b[1]-a[1])*(px-a[0]);
  const L=x<10,X=L?x:20-x;
  const z=cr([3.9,3.86],[0,8.9],X,y)>0?1:cr([7.8,5.96],[6.1,15],X,y)>0?2:3;
  const ln=z===1&&y<3?'ute i hörnet':d<7?'vid sexmeterslinjen':d<8.3?'mellan sex och nio':d<9.8?'vid niometerslinjen':'utanför nio';
  return `zon ${z}${z===3?'':L?' vänster':' höger'} ${ln}`;
}
function phrase(c,zt){
  const W=zt?place:x=>x,zp=x=>place(x).replace(/ (vid|mellan|utanför|ute) .*/,''),via=c.via&&zt?(c.to&&zp(c.via)===zp(c.to)?'':zp(c.via)):c.via;
  const v=c.via?(via?` i båge via ${via}`:' i båge'):'';c={...c,to:c.t==='pass'||c.t==='mark'?c.to:c.to&&W(c.to)};
  switch(c.t){
    case'run':return`Spring till ${c.to}${v}`;
    case'feint':return`Finta åt ${c.side==='L'?'vänster':'höger'}, gå mot ${c.to}${v}`;
    case'dribble':return`Studsa till ${c.to}${v}`;
    case'screen':return scrOK(c)?`Spärra ${c.on} på ${sideWord(c.ang)}`:`Spärra ${c.on||''} ${zt?'i':'vid'} ${c.to}${v}`;
    case'mark':return`Markera ${c.on}`;
    case'pass':return`Passa till ${c.to}`;
    case'shot':return'Skjut!';
    case'home':return'Hemgång – spring hem när skottet går';
  }return'';
}
const lc=s=>s.charAt(0).toLowerCase()+s.slice(1);
const nn=v=>String(r2(v));
function clipLine(c){
  switch(c.t){
    case'mark':return`${c.p} markera ${c.on} ${nn(c.s)}-${nn(c.s+c.d)}`;
    case'pass':return`${c.p} pass ${c.to} @${nn(c.s)}`+(c.fly&&Math.abs(c.fly-.4)>.001?` flyg ${nn(c.fly)}`:'');
    case'shot':return`${c.p} skott @${nn(c.s)}`;
    case'home':return`${c.p} hemgång`+(c.to&&c.to!==HOME_TO[c.p]?' '+c.to:'')+(c.d&&Math.abs(c.d-homeDur(c.p))>.001?' '+nn(c.d)+'s':'');
  }
  if(scrOK(c))return`${c.p} spärr på ${c.on} sida ${Math.round(c.ang)} ${nn(c.s)}-${nn(c.s+c.d)}`+(c.via?' via '+c.via:'');
  return `${c.p} ${VERB[c.t]} ${c.to}`+(c.t==='feint'?' '+(c.side==='L'?'vänster':'höger'):'')+(c.t==='screen'&&c.on?' på '+c.on:'')+` ${nn(c.s)}-${nn(c.s+c.d)}`+(c.via?' via '+c.via:'');
}
function toText(t){
  const L=['namn '+t.name];if(t.call)L.push('callsign '+t.call);L.push('typ '+(t.type==='off'?'anfall':'försvar'));if(t.start==='H')L.push('sida höger');
  if(t.system)L.push('system '+t.system);
  if(t.tags&&t.tags.length)L.push('taggar '+t.tags.join(', '));
  if(t.desc)L.push('beskrivning '+t.desc.replace(/\s*\n\s*/g,' '));
  if(t.draft)L.push('utkast ja');
  for(const id of ourIds(t))if(t.roles&&t.roles[id])L.push(`roll ${id}: ${t.roles[id].replace(/\s*\n\s*/g,' ')}`);
  L.push('start '+ALLP.filter(id=>t.setup.pos[id]).map(id=>id+' '+t.setup.pos[id]).join(', ')+(t.setup.ball?' boll '+t.setup.ball:''));
  const body=(clips,markers)=>{const cs=[...clips].sort((a,b)=>a.s-b.s),ms=[...markers].sort((a,b)=>a.t-b.t);
    if(ms.length&&ms[0].t>0)cs.filter(c=>c.s<ms[0].t-1e-6).forEach(c=>L.push(clipLine(c)));
    ms.forEach((m,i)=>{L.push(`## ${nn(m.t)}${m.note?' '+m.note.replace(/\s*\n\s*/g,' '):''}`);cs.filter(c=>c.s>=m.t-1e-6&&(i+1>=ms.length||c.s<ms[i+1].t-1e-6)).forEach(c=>L.push(clipLine(c)))});
    if(!ms.length)cs.forEach(c=>L.push(clipLine(c)))};
  const hs=t.hgAuto?[]:t.clips.filter(c=>c.t==='home'),nh=t.clips.filter(c=>c.t!=='home');
  if(t.branch){const b=brSync(clone(t)).branch;
    body(nh.filter(c=>inTrunk(c,b.at)),t.markers.filter(m=>m.t<b.at-BR_E));hs.forEach(c=>L.push(clipLine(c)));
    b.alts.forEach((a,i)=>{L.push(`avslut "${altName(b,i).replace(/"/g,"'")}"`+(a.read?` när "${a.read.replace(/"/g,"'")}"`:''));body(a.clips.filter(c=>c.t!=='home'),a.markers)});
  }else{body(nh,t.markers);hs.forEach(c=>L.push(clipLine(c)))}
  if(t.type==='off'&&t.hg&&!t.hgAuto&&!t.clips.some(c=>c.t==='home'))L.push('hemgång ingen');
  return L.join('\n');
}
const NUM=s=>{const v=parseFloat(String(s??'').replace(',','.'));return isFinite(v)?v:null};
const NRE='(\\d+(?:[.,]\\d+)?)';
function fromText(src,base){
  src=String(src||'').replace(/\b([VvHh])([YyNn])\b/g,(m,a,b)=>a.toUpperCase()+(/y/i.test(b)?'K':'B')).replace(/\b(VK|VB|MB|HB|HK|LS|MV)\b/g,m=>OLDP[m]);
  const t={v:2,id:base&&base.id||newTid(),name:'',call:'',start:'V',type:'off',system:'6-0',tags:[],draft:false,desc:'',roles:{},setup:{pos:{},ball:null},markers:[],clips:[]};
  const errs=[];let hadStart=false;const alts=[];let cur=null;
  String(src||'').replace(/\r/g,'').split('\n').forEach((raw,i)=>{
    const line=raw.trim();if(!line||line.startsWith('//'))return;
    const E=m=>errs.push(`Rad ${i+1}: ${m}`);
    if(line.startsWith('#')){const m=new RegExp('^#+\\s*@?'+NRE+'\\s*(?:s\\b|sek\\b)?\\s*[:–-]?\\s*(.*)$').exec(line);if(!m)return E('rörelsemarkören behöver en tid, t.ex. "## 1.5 Kommentar"');(cur||t).markers.push({t:r2(NUM(m[1])),note:m[2].trim()});return}
    const sp=line.search(/\s/),kw=(sp<0?line:line.slice(0,sp)).toLowerCase().replace(/:$/,''),rest=sp<0?'':line.slice(sp+1).trim();
    switch(kw){
      case'namn':t.name=rest;return;
      case'callsign':case'call-sign':case'call':case'anrop':t.call=rest;return;
      case'sida':t.start=/^h/i.test(rest)?'H':'V';return;
      case'typ':t.type=/^(f|def)/i.test(rest)?'def':'off';return;
      case'system':t.system=rest;return;
      case'taggar':t.tags=rest.split(',').map(s=>s.trim()).filter(Boolean);return;
      case'beskrivning':t.desc=rest;return;
      case'utkast':t.draft=/^(ja|j|true|1)/i.test(rest);return;
      case'hemgång':t.hg=1;return;
      case'avslut':{const m=/^"([^"]*)"\s*(?:(?:när|läsning)\s*:?\s*"?([^"]*)"?)?\s*$/i.exec(rest)||/^([^|]*?)\s*(?:\|\s*(.*))?$/.exec(rest);cur={name:(m&&m[1]||'').trim()||'Avslut '+(alts.length+1),read:(m&&m[2]||'').trim(),markers:[],clips:[]};alts.push(cur);return}
      case'roll':{const m=/^([A-Za-z0-9]{2})\s*:?\s*(.*)$/.exec(rest);if(!m||!ALLP.includes(m[1].toUpperCase()))return E('okänd position i roll');t.roles[m[1].toUpperCase()]=m[2].trim();return}
      case'start':{hadStart=true;const tk=rest.replace(/[,;]/g,' ').split(/\s+/).filter(Boolean);
        for(let j=0;j<tk.length;j++){const a=tk[j].toUpperCase();
          if(a==='BOLL'||a==='BOLLEN'){const b=(tk[j+1]||'').toUpperCase();if(ALLP.includes(b))t.setup.ball=b;else E('"boll" ska följas av en position');j++;continue}
          if(ALLP.includes(a)){const c=(tk[j+1]||'').toUpperCase();if(isCell(c)){t.setup.pos[a]=c;j++}else E(a+' saknar ruta i start');continue}
          E('förstod inte "'+tk[j]+'" i start')}
        return}
    }
    const tk=line.split(/\s+/),p=tk[0].toUpperCase().replace(/:$/,'');
    if(!ALLP.includes(p))return E('förstod inte raden – den ska börja med ett nyckelord eller en position');
    const ty=VERBS[(tk[1]||'').toLowerCase()];
    if(!ty)return E('okänd handling "'+(tk[1]||'')+'"');
    if(ty==='home'){const c={id:nid(),p,t:'home',to:HOME_TO[p]||'J15',s:0,d:homeDur(p)};t.hg=1;
      if(!ATT.includes(p))return E('hemgång gäller bara anfallare');
      for(const w0 of tk.slice(2)){const w=w0.replace(/[,;]$/,''),W=w.toUpperCase(),m=new RegExp('^'+NRE+'s?$').exec(w);if(isCell(W))c.to=W;else if(m)c.d=r2(clamp(NUM(m[1]),.5,5));else if(!['mot','till','vid','skottet','när'].includes(w.toLowerCase()))return E('förstod inte "'+w+'" – skriv t.ex. "LW hemgång"')}
      t.clips.push(c);return}
    const c={id:nid(),p,t:ty};c.ln=i+1;let range=null,at=null,bad=false;
    for(let j=2;j<tk.length;j++){
      const w=tk[j].replace(/[,;]$/,''),W=w.toUpperCase(),lw=w.toLowerCase();let m;
      if(lw==='via'){const v=(tk[++j]||'').toUpperCase().replace(/[,;]$/,'');if(isCell(v))c.via=v;else{E('"via" ska följas av en ruta');bad=true}continue}
      if(lw==='på'){const v=(tk[++j]||'').toUpperCase();if(ALLP.includes(v))c.on=v;else{E('"på" ska följas av en position');bad=true}continue}
      if(lw==='sida'&&ty==='screen'){const v=(tk[++j]||'').toLowerCase().replace(/[,;°]$/,''),W2={bak:0,baksidan:0,höger:90,fram:180,framsidan:180,vänster:270}[v];const a=W2!=null?W2:NUM(v);if(isFinite(a))c.ang=((Math.round(a)%360)+360)%360;else{E('"sida" ska följas av grader (0 = mot mål, 90 = höger, 180 = fram, 270 = vänster)');bad=true}continue}
      if(lw==='flyg'){c.fly=NUM(tk[++j]);continue}
      if(lw==='vänster'||lw==='vänster,'){c.side='L';continue}
      if(lw==='höger'){c.side='R';continue}
      if(lw==='@'){at=NUM(tk[++j]);continue}
      if(m=new RegExp('^'+NRE+'\\s*[-–]\\s*'+NRE+'s?$').exec(w)){range=[NUM(m[1]),NUM(m[2])];continue}
      if(m=new RegExp('^@'+NRE+'s?$').exec(w)){at=NUM(m[1]);continue}
      if(['till','mot','s','sek','i','båge'].includes(lw))continue;
      if((ty==='mark'||ty==='pass')&&!c[ty==='mark'?'on':'to']&&ALLP.includes(W)){c[ty==='mark'?'on':'to']=W;continue}
      if(MOVES.includes(ty)&&ty!=='mark'&&!c.to&&isCell(W)){c.to=W;continue}
      if(ty==='screen'&&!c.on&&ALLP.includes(W)){c.on=W;continue}
      if(new RegExp('^'+NRE+'$').test(w)&&at==null&&!range){at=NUM(w);continue}
      E('förstod inte "'+w+'"');bad=true;
    }
    if(bad)return;
    const s0=range?range[0]:at;
    if(s0==null)return E('tid saknas (t.ex. 0.5-1.5 eller @1.2)');
    c.s=r2(s0);
    if(MOVES.includes(ty)){
      if(ty==='screen'&&c.ang!=null&&!c.on)return E('vem ska spärras? (t.ex. på V3)');
      if(ty==='mark'?!c.on:!c.to&&!(ty==='screen'&&c.ang!=null))return E(ty==='mark'?'vem ska markeras?':'ruta saknas');
      const d=range?range[1]-range[0]:1;if(!(d>.05))return E('sluttiden måste vara efter starttiden');c.d=r2(d);
      if(ty==='feint'&&!c.side)c.side='R';
    }else if(ty==='pass'){if(!c.to)return E('vem ska få passningen?');c.fly=r2(c.fly||.4)}
    (cur||t).clips.push(c);
  });
  if(!hadStart){t.setup.pos={...ATTPOS,...(SYS[t.system]||SYS['6-0'])};t.setup.ball=t.setup.ball||'CB'}
  if(!t.name)t.name=(base&&base.name)||'Ny kombination';
  for(const c of [...t.clips,...alts.flatMap(a=>a.clips)]){if(!t.setup.pos[c.p])errs.push(`${c.p} används men står inte i start`);if((c.on&&!t.setup.pos[c.on])||(c.t==='pass'&&!t.setup.pos[c.to]))errs.push(`${c.on||c.to} används men står inte i start`)}
  if(alts.length===1){t.markers.push(...alts[0].markers);t.clips.push(...alts[0].clips)}
  else if(alts.length>1){
    const firsts=alts.map(a=>Math.min(...a.markers.map(m=>m.t),...a.clips.map(c=>c.s),1e9)).filter(v=>v<1e9),at=r2(firsts.length?Math.min(...firsts):tLen(t));
    for(const c of t.clips)if(c.t!=='home'&&c.s>=at-BR_E)errs.push(`Rad ${c.ln}: ${c.p} ${VERB[c.t]} vid ${nn(c.s)} s ligger i stammen men efter förgreningen (${nn(at)} s) – flytta raden in under ett avslut`);
    for(const a of alts){a.clips=a.clips.filter(c=>{if(c.t==='home'){t.clips.push(c);return false}return true});
      for(const c of a.clips)if(c.s<at-BR_E)errs.push(`Rad ${c.ln}: i avslut "${a.name}" börjar ${c.p} ${VERB[c.t]} (${nn(c.s)} s) före förgreningen vid ${nn(at)} s`)}
    t.markers=t.markers.filter(m=>m.t<at-BR_E);
    t.branch={at,cur:0,alts:alts.slice(0,BR_MAX)};if(alts.length>BR_MAX)errs.push('Högst '+BR_MAX+' avslut – resten hoppades över');
    brUse(t,0,true);
  }
  for(const c of [...t.clips,...alts.flatMap(a=>a.clips)])delete c.ln;
  t.markers.sort((a,b)=>a.t-b.t);
  if(!t.markers.length)t.markers.push({t:0,note:''});
  if(!t.hg)defaultHome(t);
  return{t,errs};
}

/* ---------- state + persistence ---------- */
const ss={get:k=>{try{return sessionStorage.getItem(k)}catch(e){return null}},set:(k,v)=>{try{sessionStorage.setItem(k,v)}catch(e){}},del:k=>{try{sessionStorage.removeItem(k)}catch(e){}}};
const ls={get:k=>{try{return localStorage.getItem(k)}catch(e){return null}},set:(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}},del:k=>{try{localStorage.removeItem(k)}catch(e){}}};
let VW=null,ED=null;
function errMsg(e){const c=e&&e.code;if(c==='not_coach'||c==='no_access'||c==='not_signed_in')return'Du har inte behörighet till det här längre – logga ut och in igen.';if(c==='not_clubadmin')return'Det kan bara klubbadmin göra.';if(c==='too_large')return'Det är för stort för att sparas.';if(c==='bad_name')return'Namnet behövs.';if(c==='not_youth')return'Lagkod finns bara för ungdomslag (U13 eller yngre).';if(c==='bad_team'||c==='no_tactic')return'Det gick inte – ladda om sidan och försök igen.';if(c==='over_quota')return'Lagets videolagring är full – ta bort gamla videor eller be klubbadmin höja kvoten.';if(c==='too_long')return'Videon är för lång – max 2 timmar.';if(c==='too_large')return'Filen är för stor – max 2 GB.';if(c==='terms')return'Bocka i texten om samtycke först.';if(c==='not_uploaded')return'Filen kom inte fram – försök igen.';if(c==='bad_quota')return'Ange ett antal GB mellan 0 och 2000.';if(c==='last_admin')return'Klubben måste ha minst en klubbadmin.';if(c==='not_in_club')return'Personen är inte med i klubben.';if(c==='name_taken')return'Det lagnamnet är upptaget – välj ett annat.';if(c==='bad_body')return'Skriv något först.';if(c==='bad_youtube')return'Det ser inte ut som en YouTube-länk.';if(c==='no_exercise')return'Övningen finns inte längre.';if(c==='no_session')return'Passet finns inte längre.';if(c==='bad_date')return'Välj ett datum för passet.';if(c==='not_owner')return'Bara den som skapade övningen, tränarna i det laget och klubbadmin kan ändra den – gör en egen kopia.';if(c==='rate_limited')return'Lugna ner dig lite – vänta en minut och försök igen.';if(c==='no_mail_key')return'Mejl är inte inställt än.';if(c==='already_sent')return'Laget har redan fått mejl om den här videon.';if(c==='mail_failed')return'Mejlet kunde inte skickas – försök igen senare.';if(c==='bad_code_name')return'Lagnamnet ska vara 3–40 tecken: bokstäver, siffror och bindestreck.';if(c==='youth_upload')return'I ungdomslag (U13 och yngre) kan spelare inte ladda upp bilder eller videor.';if(c==='card_rel')return'Där anhöriga är med kan bara bilder och videor som är markerade Publikt delas.';if(c==='bad_card')return'Det går inte att dela – det finns inte längre eller syns inte för dig.';if(c==='group_rule')return'Någon av dem du valde kan inte vara med i en grupp med dig.';if(c==='edit_late')return'Meddelanden kan bara redigeras i 15 minuter.';if(c==='bad_players')return'Välj spelare som finns i laget (högst 8).';if(c==='bad_role')return'Anhöriga kan inte byta roll – ta bort personen och bjud in igen i stället.';if(c==='no_member')return'Personen finns inte längre i laget.';return'Kunde inte spara ('+((e&&e.message)||'nätverksfel')+'). Försök igen.'}
function backup(){ls.set('kv-backup',JSON.stringify({at:Date.now(),data:DATA}))}
async function saveTactic(t){
  try{t=norm(t);await rpc('tactic_save',{p_team:CUR.id,p_tactic:t});const i=DATA.tactics.findIndex(x=>x.id===t.id);if(i>=0)DATA.tactics[i]=t;else DATA.tactics.push(t);backup();return{ok:true,msg:'Sparat!'}}
  catch(e){return{ok:false,msg:errMsg(e)}}
}
function load(d){if(d&&d.role)setTimeout(()=>{if(ME&&CUR)nfLoad()},60);ROLE=d.role;DATA.tactics=(d.tactics||[]).map(norm);DATA.glossary=d.glossary||'';DATA.pending=d.pending||0;DATA.reports=d.reports||0;DATA.cnew=d.cnew||0;DATA.youth=!!d.youth;DATA.vnew=d.vnew||0;DATA.tnew=d.tnew||0;DATA.training=d.training||null;TR=null;if(d.team){CUR={...(CUR&&CUR.id===d.team.id?CUR:{}),...d.team};applyTeam(CUR)}}

/* mobil eller dator avgörs automatiskt: smal skärm, eller pekskärm utan mus på en liten enhet */
const isMob=()=>matchMedia('(max-width:760px)').matches||(matchMedia('(hover:none) and (pointer:coarse)').matches&&Math.min(screen.width,screen.height)<=820);
let MOB=isMob();document.documentElement.classList.toggle('mob',MOB);
addEventListener('resize',()=>{const m=isMob();if(m===MOB)return;MOB=m;document.documentElement.classList.toggle('mob',m);if(MOB&&root.querySelector('.card[data-tid]'))mobAnimAll();else mobAnimStop();if(typeof VW!=='undefined'&&VW&&!VW.preview)openView(VW.t0,false,VW.side,VW.tm)});
const initials=n=>n.replace(/\b(IF|HK|HF|IFK|IK|OV|BK)\b/g,'').trim().split(/\s+/).map(w=>w[0]).join('').slice(0,2).toUpperCase()||n.slice(0,2);
const crest=(t,cls='')=>t.logo?`<img class="crest ${cls}" src="${t.logo}" alt="">`:`<span class="crest ini ${cls}" aria-hidden="true">${esc(initials(t.name))}</span>`;
function route(){
  stopView();vLeave();xLeave();chLeave();
  const h=decodeURIComponent(location.hash.slice(1));
  if(ME&&h.startsWith('anhorig-'))return relPickPage(h.slice(8));
  /* anhöriga: bara Feed, Media och Chatt */
  if(ME&&ROLE==='relative'&&!ED){LANDED=true;
    if(h==='chatt')return chatPage();if(h.startsWith('c-'))return chatConv(h.slice(2));
    if(h==='videor')return videoPage();if(h.startsWith('v-'))return videoPlay(h.slice(2));
    if(h==='vflode'||h.startsWith('vf-'))return vFeedPage(h.startsWith('vf-')?h.slice(3):null);
    if(h==='profil')return profilePage();
    if(h==='notiser')return notifPage();
    if(h.startsWith('feed-'))return feedPage(h.slice(5));
    if(h!=='feed')history.replaceState(null,'','#feed');return feedPage(null)}
  /* Nyheter (Start) är startsidan när man kommer in utan adress; där körs också guiden för den som inte sett den */
  if(ME&&ROLE&&!ED&&!LANDED)LANDED=true;
  if(XE&&h!=='ovning-edit'){xStopEd();XE=null}
  if(PE&&h!=='pass-edit')PE=null;
  if(h==='klubben'&&ME&&isAdminAny()&&!ED)return clubPage();
  if(h==='klubbkomb'&&ME&&libClubs().length&&!ED)return libPage();
  if(!ROLE){if(ME)return h==='profil'?profilePage():noTeam();return gate()}
  if(ED)return renderEditor();
  if(h==='traning')return trPage();
  if(h.startsWith('p-'))return trSessionPage(h.slice(2));
  if(h.startsWith('to-'))return trExPage(h.slice(3));
  if(ME&&h==='pass-edit'&&PE&&trMgr())return peRender();
  if(ME&&h==='chatt')return chatPage();
  if(ME&&h.startsWith('c-'))return chatConv(h.slice(2));
  if(ME&&h==='videor')return videoPage();
  if(ME&&h==='videor-ny')return uploadPage();
  if(ME&&(h==='vflode'||h.startsWith('vf-')))return vFeedPage(h.startsWith('vf-')?h.slice(3):null);
  if(ME&&h.startsWith('feedc-')){FOPENC=h.slice(6);history.replaceState(null,'','#feed-'+FOPENC);return feedPage(FOPENC)}
  if(ME&&(h==='feed'||h.startsWith('feed-')))return feedPage(h.startsWith('feed-')?h.slice(5):null);
  if(ME&&h.startsWith('v-'))return videoPlay(h.slice(2));
  if(ME&&h==='ovningar'&&xCanBank())return xBankPage();
  if(ME&&h==='ovning-edit'&&XE)return xRenderEditor();
  if(ME&&h.startsWith('o-')&&xCanBank())return xViewPage(h.slice(2));
  if(h==='profil'&&ME)return profilePage();
  if(h==='notiser'&&ME)return notifPage();
  if(h==='laget'&&canManage())return teamPage();
  if(h.startsWith('t-')){const t=DATA.tactics.find(x=>x.id===h.slice(2));if(t)return openView(t)}
  if(h==='kombinationer')return home();
  startPage();
}
window.addEventListener('hashchange',()=>{if(!ED)route()});

/* ---------- home ---------- */
let HS={tab:'off',q:'',tag:null};
function tCard(t){const T=tLen(t);return `<a class="card" href="#t-${esc(t.id)}" data-tid="${esc(t.id)}"><div class="cimg">${miniSVG(t)}<div class="cprog" aria-hidden="true">${stepList(t,T).map(s=>`<i style="flex:${Math.max(.001,s.t1-s.t0).toFixed(3)}"><b></b></i>`).join('')}</div></div><div class="cbody"><h3>${esc(t.name)}</h3>${t.call?`<div class="cs">“${esc(t.call)}”</div>`:''}<div>${t.src_team_name?`<span class="tag src">Från ${esc(t.src_team_name)}</span>`:''}${t.draft?'<span class="tag draft">UTKAST – kontrollera</span>':''}${(t.tags||[]).map(g=>`<span class="tag">${esc(g)}</span>`).join('')}</div><p>${esc(t.desc||'')}</p><div class="cmeta">${nMoves(t)} · ${fmt(T)} s${t.branch?` · ⑂ ${t.branch.alts.length} avslut`:''}</div></div></a>`}
function bindTCards(){
  root.querySelectorAll('.card[data-tid]').forEach(a=>{
    a.onpointerenter=e=>{if(e.pointerType==='mouse'&&!MOB)cardPlay(a)};
    a.onpointerleave=()=>{if(document.activeElement!==a)cardStop(a)};
    a.onfocus=()=>{if(!MOB&&a.matches(':focus-visible'))cardPlay(a)};a.onblur=()=>{if(!a.matches(':hover'))cardStop(a)};
  });
  mobAnimAll();
}
function home(){
  const list=DATA.tactics.filter(t=>t.type===HS.tab);
  const tags=[...new Set(list.flatMap(t=>t.tags||[]))];
  if(HS.tag&&!tags.includes(HS.tag))HS.tag=null;
  const q=HS.q.toLowerCase();
  const shown=list.filter(t=>(!HS.tag||(t.tags||[]).includes(HS.tag))&&(!q||(t.name+' '+(t.call||'')+' '+(t.desc||'')).toLowerCase().includes(q)));
  root.innerHTML=header()+`<main class="g"><div class="wrap">
  ${NOTE?`<div class="note">${esc(NOTE)}</div>`:''}${canManage()&&DATA.pending?`<a class="note act" href="#laget">${DATA.pending} ${DATA.pending===1?'person väntar':'personer väntar'} på godkännande – öppna Laget</a>`:''}
  <div class="homehead"><div><h1>Våra kombinationer</h1><p class="muted" style="margin:6px 0 0">Välj en kombination, välj din position och följ ditt jobb rörelse för rörelse.</p></div>${canEdit()?'<button class="btn pri" id="new">+ Ny kombination</button>':''}</div>
  <div id="newf"></div>
  <div class="tabs" role="tablist"><button role="tab" aria-selected="${HS.tab==='off'}" data-tab="off">Anfall</button><button role="tab" aria-selected="${HS.tab==='def'}" data-tab="def">Försvar</button></div>
  <div class="filters"><input type="text" id="q" placeholder="Sök på namn eller call-sign" value="${esc(HS.q)}"><div class="chips">${tags.map(g=>`<button class="chip" data-tag="${esc(g)}" aria-pressed="${HS.tag===g}">${esc(g)}</button>`).join('')}</div></div>
  <div class="cards">${shown.map(tCard).join('')||`<div class="empty">Inga kombinationer här än${canEdit()?' – skapa en med “+ Ny kombination”.':'.'}</div>`}</div>
  ${canEdit()?settingsHTML():''}
  </div></main>`;
  NOTE='';bindHeader();bindTCards();
  root.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{HS.tab=b.dataset.tab;HS.tag=null;home()});
  root.querySelectorAll('[data-tag]').forEach(b=>b.onclick=()=>{HS.tag=HS.tag===b.dataset.tag?null:b.dataset.tag;home()});
  const qi=$('#q');qi.oninput=()=>{HS.q=qi.value;const p=qi.selectionStart;home();const n=$('#q');n.focus();n.setSelectionRange(p,p)};
  if(canEdit()){$('#new').onclick=newForm;bindSettings()}
}
function blankTactic(name,type,sys,call=''){return{v:2,id:newTid(),name,call,type,system:sys,tags:[type==='off'?'mot '+sys:sys],draft:false,desc:'',roles:{},setup:{pos:{...ATTPOS,...SYS[sys]},ball:'CB'},markers:[{t:0,note:''}],clips:[]}}
function newForm(){
  const sysOpts=Object.keys(SYS).map(s=>`<option>${s}</option>`).join('');
  $('#newf').innerHTML=`<div class="panel" style="max-width:640px"><h3>Ny kombination</h3><label class="f" for="nn">Namn</label><input type="text" id="nn" placeholder="T.ex. Kryss CB–RB"><label class="f" for="ncs">Call-sign (internt smeknamn, valfritt)</label><input type="text" id="ncs" placeholder="T.ex. Röd" maxlength="40">
  <div class="row2"><div><label class="f" for="nt">Typ</label><select id="nt"><option value="off">Anfall</option><option value="def">Försvar</option></select></div><div><label class="f" for="nsys">Försvarssystem (startuppställning)</label><select id="nsys">${sysOpts}</select></div></div>
  <p class="muted" style="font-size:14px;margin:10px 0 0">I editorn kan du beskriva kombinationen i text och låta Playbook AI bygga den.</p>
  <div style="display:flex;gap:8px;margin-top:14px"><button class="btn pri" id="nok">Skapa och öppna editorn</button><button class="btn" id="nno">Avbryt</button></div><div class="status" id="nst"></div></div>`;
  $('#nt').value=HS.tab;$('#nn').focus();
  $('#nno').onclick=()=>$('#newf').innerHTML='';
  $('#nok').onclick=()=>{const name=$('#nn').value.trim()||'Ny kombination';openEditor(blankTactic(name,$('#nt').value,$('#nsys').value,$('#ncs').value.trim()),true)};
}
function settingsHTML(){
  const bk=ls.get('kv-backup');
  return `<details class="set"><summary>Ordlista och säkerhetskopia</summary>
  <label class="f" for="gl">Ordlista för Playbook AI – hur vi säger saker i ${esc(CUR.club_name)} (gäller hela föreningen)</label><textarea id="gl" style="min-height:200px">${esc(DATA.glossary)}</textarea>
  <button class="btn sm" id="glsave" style="margin-top:8px">Spara ordlista</button>
  <label class="f" for="json">Hela playbooken som JSON (kopiera för säkerhetskopia, eller klistra in och importera)</label><textarea id="json" style="min-height:120px;font-family:ui-monospace,monospace;font-size:12px">${esc(JSON.stringify({tactics:DATA.tactics}))}</textarea>
  <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px"><button class="btn sm" id="imp">Importera och spara</button>${bk?'<button class="btn sm" id="rest">Läs in lokal kopia</button>':''}</div>
  <div class="status" id="setst"></div></details>`;
}
function bindSettings(){
  const st=$('#setst');
  $('#glsave').onclick=async()=>{const v=$('#gl').value;st.textContent='Sparar ordlistan…';try{await rpc('glossary_save',{p_club:CUR.club_id,p_text:v});DATA.glossary=v;st.textContent='Ordlistan är sparad. Playbook AI använder den från nästa tolkning.'}catch(e){st.textContent=errMsg(e)}};
  $('#imp').onclick=async()=>{let list;try{const d=JSON.parse($('#json').value);list=Array.isArray(d)?d:d.tactics;if(!Array.isArray(list)||list.some(t=>!t||!t.id||!t.setup||!(Array.isArray(t.steps)||Array.isArray(t.clips))))throw 0}catch(e){st.textContent='Ogiltig JSON – inget ändrades.';return}
    st.textContent='Sparar '+list.length+' kombinationer…';let ok=0,err='';for(const t of list){const r=await saveTactic(t);if(r.ok)ok++;else err=r.msg}
    st.textContent=ok+' av '+list.length+' sparade.'+(err?' '+err:'');};
  const rb=$('#rest');if(rb)rb.onclick=()=>{try{const b=JSON.parse(ls.get('kv-backup'));$('#json').value=JSON.stringify({tactics:b.data.tactics});st.textContent='Lokal kopia från '+new Date(b.at).toLocaleString('sv-SE')+' inläst i rutan. Tryck “Importera och spara”.'}catch(e){st.textContent='Kunde inte läsa lokal kopia.'}};
}
