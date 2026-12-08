
/* ================= ÖVNINGAR: motor, bank, visning, editor, utskrift =================
   anim = {v:1, court:'half'|'full', pcs:[{id,k:'p'|'gk'|'cone'|'ball',c,lab,x,y,h}], steps:[{note,d,mv:[{id,t,p,to,via}]}]}
   Halvplan: x 0–20 (bredd), y 0–20 (mållinje → mittlinje), mål överst. Helplan: x 0–40 (längd), y 0–20, mål vänster och höger.
   Rörelser per steg: run/dribble/screen (to=[x,y], via=[x,y] böjer vägen), pass (to=mottagarens id), shot (mot närmaste mål).
   Flera bollar: varje boll har en hållare (h) eller ligger fritt; en spelare som springer fram till en fri boll tar upp den. */
const XCAT=['Uppvärmning','Passning och fångst','Skott','Finter och 1 mot 1','Anfallsspel','Försvarsspel','Kontring och omställning','Målvakt','Fys och koordination','Lek'];
const XLEV=['Ungdom ≤12','Ungdom 13–16','Junior/senior','Alla'];
const XCOL=[['#c8102e','#fff','Röd'],['#1f5fbf','#fff','Blå'],['#f2c200','#111','Gul']];
const XGK='#1e9e58';
const XT={run:'Spring',dribble:'Studs',screen:'Spärr',pass:'Passa',shot:'Skott'};
const XTEMPO=[[2.2,'Lugnt'],[1.5,'Normalt'],[1,'Snabbt']];
const XPASS0=.4;
const xW=a=>a.court==='full'?40:20;
const xVB=a=>a.court==='full'?'-1.6 -1.4 43.2 22.8':'-1.4 -1.5 22.8 22.6';
const xVBn=a=>xVB(a).split(' ').map(Number);
const xr1=v=>Math.round(v*10)/10;
let XID=0;const xid=p=>p+(Date.now()%1e6).toString(36)+(XID++).toString(36);
function xBlank(court){return{v:1,court:court||'half',pcs:[],steps:[{note:'',d:1.5,mv:[]}]}}
function xNorm(a){
  a=a&&typeof a==='object'?a:{};a.v=1;a.court=a.court==='full'?'full':'half';
  a.pcs=(Array.isArray(a.pcs)?a.pcs:[]).filter(p=>p&&['p','gk','cone','ball'].includes(p.k)&&isFinite(p.x)&&isFinite(p.y)).slice(0,80);
  const W=xW(a),seen=new Set();
  for(const p of a.pcs){if(!p.id||seen.has(p.id))p.id=xid(p.k[0]);seen.add(p.id);p.x=xr1(clamp(+p.x,-1,W+1));p.y=xr1(clamp(+p.y,-1,21));if(p.k==='p')p.c=clamp(p.c|0,0,2);p.lab=String(p.lab??'').slice(0,3)}
  for(const b of a.pcs)if(b.k==='ball'&&b.h&&!a.pcs.some(p=>p.id===b.h&&(p.k==='p'||p.k==='gk')))delete b.h;
  a.steps=(Array.isArray(a.steps)?a.steps:[]).slice(0,40).map(s=>({note:String(s&&s.note||'').slice(0,600),d:clamp(+(s&&s.d)||1.5,.6,4),mv:(Array.isArray(s&&s.mv)?s.mv:[]).filter(m=>m&&XT[m.t]&&seen.has(m.p)).map(m=>{const o={id:m.id||xid('m'),t:m.t,p:m.p};
    if(m.t==='pass'){if(!seen.has(m.to))return null;o.to=m.to}else if(m.t!=='shot'){if(!Array.isArray(m.to))return null;o.to=[xr1(+m.to[0]),xr1(+m.to[1])];if(Array.isArray(m.via))o.via=[xr1(+m.via[0]),xr1(+m.via[1])]}return o}).filter(Boolean)}));
  if(!a.steps.length)a.steps.push({note:'',d:1.5,mv:[]});
  return a;
}
const xPc=(a,id)=>a.pcs.find(p=>p.id===id);
const xLab=(a,id)=>{const p=xPc(a,id);return p?(p.lab||(p.k==='gk'?'MV':'?')):'?'};
const xGoal=(a,P)=>a.court==='full'?(P&&P[0]<20?[-.45,10]:[40.45,10]):[10,-.45];

/* ---------- motor ---------- */
function xSim(a){
  let P={},B={};
  for(const p of a.pcs)if(p.k!=='ball')P[p.id]=[p.x,p.y];
  for(const b of a.pcs)if(b.k==='ball')B[b.id]=b.h&&P[b.h]?{h:b.h}:{xy:[b.x,b.y]};
  const st=[],warn={};let T=0;
  for(const s of a.steps){
    const S={t0:T,d:s.d||1.5,P,B,mv:{},ev:[],s};
    const busy=new Set(),nB=clone(B);
    for(const m of s.mv){
      if(!P[m.p]){warn[m.id]='Spelaren finns inte';continue}
      if(m.t==='pass'||m.t==='shot'){
        const b=Object.keys(B).find(k=>B[k].h===m.p&&!busy.has(k));
        if(!b){warn[m.id]=xLab(a,m.p)+' har ingen boll här';continue}
        if(m.t==='pass'&&(!P[m.to]||m.to===m.p)){warn[m.id]='Ogiltig mottagare';continue}
        busy.add(b);S.ev.push({b,m});nB[b]=m.t==='pass'?{h:m.to}:{goal:1};
      }else S.mv[m.p]=m;
    }
    const PE={};for(const id in P)PE[id]=S.mv[id]?S.mv[id].to.slice():P[id];
    for(const e of S.ev)if(e.m.t==='shot')nB[e.b]={goal:1,xy:xGoal(a,P[e.m.p])};
    for(const k in nB){const v=nB[k];if(!v.xy||v.goal)continue;let best=null,bd=1.1;for(const id in S.mv){const q=PE[id],dd=Math.hypot(q[0]-v.xy[0],q[1]-v.xy[1]);if(dd<bd){bd=dd;best=id}}if(best)nB[k]={h:best}}
    S.PE=PE;st.push(S);P=PE;B=nB;T+=S.d;
  }
  return{a,st,T:r2(T),P,B,warn};
}
function xStep(sim,tm){if(!sim.st.length)return -1;for(let i=sim.st.length-1;i>=0;i--)if(tm>=sim.st[i].t0-1e-6)return i;return 0}
function xPos(sim,id,tm){
  const i=xStep(sim,tm);if(i<0)return sim.P[id];
  const S=sim.st[i],u=clamp((tm-S.t0)/S.d),m=S.mv[id],A=S.P[id];if(!A)return null;
  if(!m)return A;
  return bez(A,m.via||null,m.to,ease(u));
}
const xOff=p=>[p[0]+.48,p[1]+.38];
function xBalls(sim,tm){
  const out=[],i=xStep(sim,tm);
  if(i<0){for(const k in sim.B){const v=sim.B[k];out.push(v.h?{xy:xOff(sim.P[v.h]),s:1}:v.goal?{xy:v.xy,s:.8,g:1}:{xy:v.xy,s:1})}return out}
  const S=sim.st[i],u=clamp((tm-S.t0)/S.d);
  for(const k in S.B){
    const v=S.B[k],e=S.ev.find(x=>x.b===k);
    if(e&&u>=XPASS0){
      const w=(u-XPASS0)/(1-XPASS0),A=xOff(xPos(sim,e.m.p,S.t0+XPASS0*S.d));
      const Bx=e.m.t==='pass'?xOff(xPos(sim,e.m.to,S.t0+S.d)):xGoal(sim.a,S.P[e.m.p]);
      out.push({xy:lerp(A,Bx,w),s:1+.45*Math.sin(Math.PI*w),b:k});continue}
    if(v.h){let s=1;const m=S.mv[v.h];if(m&&m.t==='dribble'&&u>0&&u<1)s=.72+.28*Math.abs(Math.cos(u*S.d*Math.PI*4.4));out.push({xy:xOff(xPos(sim,v.h,tm)),s,b:k})}
    else if(v.goal)out.push({xy:v.xy,s:.8,g:1,b:k});
    else out.push({xy:v.xy,s:1,b:k});
  }
  return out;
}
/* ---------- rita ---------- */
function xHalfLines(net){
  return `<path d="M2.5 0A6 6 0 0 0 8.5 6H11.5A6 6 0 0 0 17.5 0Z" fill="#da9a48" stroke="#fff" stroke-width=".1"/>
<path d="M0 2.958A9 9 0 0 0 8.5 9H11.5A9 9 0 0 0 20 2.958" fill="none" stroke="#fff" stroke-width=".1" stroke-dasharray=".45 .35"/>
<path d="M9.5 7H10.5M9.92 4H10.08" stroke="#fff" stroke-width=".1"/>
<rect x="8.5" y="-.95" width="3" height=".95" fill="#3a3a3a" fill-opacity=".25"/>${net?'<rect x="8.5" y="-.95" width="3" height=".95" fill="url(#net)"/>':''}
<path d="M8.5 0V-.95H11.5V0" fill="none" stroke="#c8102e" stroke-width=".14" stroke-dasharray=".2 .2"/>`;
}
function xCourt(a,mini){
  const st='<style>.xl{font:700 .5px "Barlow Condensed",sans-serif;text-anchor:middle;dominant-baseline:central;pointer-events:none}</style>';
  if(a.court==='full')return st+`<rect x="-1.6" y="-1.4" width="43.2" height="22.8" fill="#3383b4"/><rect width="40" height="20" fill="url(#floor)"/>
<g transform="matrix(0 1 1 0 0 0)">${xHalfLines(!mini)}</g><g transform="matrix(0 1 -1 0 40 0)">${xHalfLines(!mini)}</g>
<path d="M20 0V20" stroke="#fff" stroke-width=".12"/><circle cx="20" cy="10" r=".12" fill="#fff"/><rect width="40" height="20" fill="none" stroke="#fff" stroke-width=".12"/>`;
  return st+`<rect x="-1.4" y="-1.5" width="22.8" height="22.6" fill="#3383b4"/><rect width="20" height="20" fill="url(#floor)"/>${xHalfLines(!mini)}
<path d="M0 20V0H20V20" fill="none" stroke="#fff" stroke-width=".12"/><path d="M0 20H20" stroke="#fff" stroke-width=".16"/>`;
}
function xPieceSVG(p,P,o={}){
  if(!P)return'';const x=+P[0].toFixed(3),y=+P[1].toFixed(3),op=o.dim?' opacity=".35"':'';let s='';
  if(o.hi)s+=`<circle cx="${x}" cy="${y}" r="1.05" fill="#ffd21f" fill-opacity=".55" stroke="#111" stroke-width=".06"/>`;
  if(o.sel)s+=`<circle cx="${x}" cy="${y}" r="1" fill="none" stroke="#111" stroke-width=".12" stroke-dasharray=".25 .15"/>`;
  if(p.k==='cone')return s+`<path${op} d="M${x} ${y-.45}L${x-.38} ${y+.3}L${x+.38} ${y+.3}Z" fill="#ff8a00" stroke="#6b3200" stroke-width=".06" stroke-linejoin="round"/>`;
  const gk=p.k==='gk',c=gk?[XGK,'#fff']:XCOL[p.c|0]||XCOL[0],lab=p.lab||(gk?'MV':'');
  return s+`<g${op}>${gk?`<rect x="${x-.6}" y="${y-.6}" width="1.2" height="1.2" rx=".32" fill="${c[0]}" stroke="#111" stroke-width=".08"/>`:`<circle cx="${x}" cy="${y}" r=".6" fill="${c[0]}" stroke="#111" stroke-width=".08"/>`}<text x="${x}" y="${y+.03}" class="xl" fill="${c[1]}" style="font-size:${lab.length>2?.36:.48}px">${esc(lab)}</text></g>`;
}
const xBallSVG=b=>`<circle cx="${b.xy[0].toFixed(3)}" cy="${b.xy[1].toFixed(3)}" r="${(.27*b.s).toFixed(3)}" fill="#ffd21f" stroke="#3a2a00" stroke-width=".07"${b.g?' opacity=".7"':''}/>`;
function xArrow(sim,S,m,o={}){
  const op=o.dim?' opacity=".22"':'',k=o.sel?1.6:1;
  if(m.t==='pass'||m.t==='shot'){
    const e=S.ev.find(x=>x.m===m);if(!e)return'';
    const A=xOff(xPos(sim,m.p,S.t0+XPASS0*S.d)),B=m.t==='pass'?xOff(xPos(sim,m.to,S.t0+S.d)):xGoal(sim.a,S.P[m.p]);
    const E=trimEnd([A,B],.3);if(!E)return'';
    return `<path d="M${f(E[0])}L${f(E[1])}" stroke="#fff" stroke-width="${(m.t==='shot'?.15:.1)*k}" marker-end="url(#ar-b)"${op}/>`;
  }
  const A=S.P[m.p];if(!A)return'';const pts=[];for(let i=0;i<=24;i++)pts.push(bez(A,m.via||null,m.to,i/24));
  const tr=trimEnd(pts,.68);if(!tr)return'';const d='M'+tr.map(f).join('L'),col='#0f1e2b';
  let s=m.t==='dribble'?`<path d="${d}" fill="none" stroke="${col}" stroke-width="${.11*k}" stroke-dasharray=".05 .2" stroke-linecap="round" marker-end="url(#ar-t)"${op}/>`
    :m.t==='screen'?`<path d="${d}" fill="none" stroke="${col}" stroke-width="${.1*k}"${op}/>`
    :`<path d="${d}" fill="none" stroke="${col}" stroke-width="${.1*k}" stroke-dasharray=".32 .2" marker-end="url(#ar-t)"${op}/>`;
  if(m.t==='screen'){const B=pts[pts.length-1],P2=pts[pts.length-3];let dx=B[0]-P2[0],dy=B[1]-P2[1];const L=Math.hypot(dx,dy)||1;dx/=L;dy/=L;const q=[B[0]-dx*.68,B[1]-dy*.68];s+=`<path d="M${f([q[0]-dy*.6,q[1]+dx*.6])}L${f([q[0]+dy*.6,q[1]-dx*.6])}" stroke="${col}" stroke-width=".2" stroke-linecap="round"${op}/>`}
  return s;
}
/* en bildruta: pilar för steget, spelare/koner, bollar */
function xFrame(sim,tm,o={}){
  const a=sim.a,i=xStep(sim,tm);let s='';
  if(i>=0&&!o.noArrows){const S=sim.st[i];for(const m of S.s.mv)if(!sim.warn[m.id])s+=xArrow(sim,S,m,{dim:o.role&&m.p!==o.role&&m.to!==o.role,sel:o.selM===m.id})}
  const ps=a.pcs.filter(p=>p.k!=='ball').sort((x,y)=>(x.k==='cone'?0:1)-(y.k==='cone'?0:1)||(x.id===o.role)-(y.id===o.role));
  for(const p of ps)s+=xPieceSVG(p,xPos(sim,p.id,tm),{dim:o.role&&p.id!==o.role&&p.k!=='cone',hi:o.role===p.id,sel:o.sel===p.id});
  for(const b of xBalls(sim,tm))s+=xBallSVG(b);
  return s;
}
/* stillbild av ett steg (startläget + stegets pilar) – kort och utskrift */
function xStill(a,k,cls){
  const sim=xSim(a),tm=k<0||!sim.st.length?0:sim.st[Math.min(k,sim.st.length-1)].t0;
  return `<svg viewBox="${xVB(a)}"${cls?` class="${cls}"`:''} aria-hidden="true">${xCourt(a,true)}${xFrame(sim,tm,{noArrows:k<0})}</svg>`;
}
function xEquip(a){
  const n=k=>a.pcs.filter(p=>p.k===k).length,cols=new Set(a.pcs.filter(p=>p.k==='p').map(p=>p.c|0)).size,o=[];
  const b=n('ball'),c=n('cone'),g=n('gk');
  if(b)o.push(b+(b===1?' boll':' bollar'));if(c)o.push(c+(c===1?' kon':' koner'));if(cols>1)o.push('västar i '+cols+' färger');if(g)o.push(g===1?'1 målvakt':g+' målvakter');
  return o.join(' · ');
}
function xMoveTxt(a,m){const L=xLab(a,m.p);return m.t==='pass'?L+' passar '+xLab(a,m.to):m.t==='shot'?L+' skjuter':L+' '+(m.t==='dribble'?'studsar':m.t==='screen'?'spärrar':'springer')}
function xMirror(a0){
  const a=clone(a0),W=xW(a),F=a.court==='full'?p=>[p[0],20-p[1]]:p=>[W-p[0],p[1]];
  for(const p of a.pcs){[p.x,p.y]=F([p.x,p.y]);if(MIRP[p.lab])p.lab=MIRP[p.lab]}
  for(const s of a.steps)for(const m of s.mv){if(Array.isArray(m.to))m.to=F(m.to);if(m.via)m.via=F(m.via)}
  return a;
}

/* ---------- banken ---------- */
let XB=null,XS={q:'',cat:'',lev:'',n:'',team:''},XV=null,XE=null;
const xCanBank=()=>ROLE==='coach'||ROLE==='clubadmin';
async function xLoad(){XB=await rpc('ex_list',{p_team:CUR.id});XB.team=CUR.id;for(const e of XB.exercises){e.anim=xNorm(e.anim);e.data=e.data||{}}}
async function xBankPage(){
  root.innerHTML=header()+`<main class="g"><div class="wrap"><div id="xp"><p class="muted">Laddar övningsbanken…</p></div></div></main>`;bindHeader();
  try{await xLoad()}catch(e){const p=$('#xp');if(p)p.textContent='Kunde inte läsa övningarna. '+errMsg(e);return}
  if(location.hash==='#ovningar')xRenderBank();
}
function xMeta(e){const d=e.data||{},o=[];if(d.pmin||d.pmax)o.push((d.pmin&&d.pmax&&d.pmin!==d.pmax?d.pmin+'–'+d.pmax:d.pmax||d.pmin)+' spelare');if(d.min)o.push(d.min+' min');return o.join(' · ')}
function xCard(e){
  const d=e.data;
  return `<a class="card xcard" href="#o-${esc(e.id)}"><div class="cimg xcimg">${xStill(e.anim,-1)}</div><div class="cbody"><h3>${esc(e.name)}</h3><div>${e.draft?'<span class="tag draft">UTKAST – kontrollera</span>':''}${(d.cats||[]).map(c=>`<span class="tag">${esc(c)}</span>`).join('')}${(d.levels||[]).map(c=>`<span class="tag xlev">${esc(c)}</span>`).join('')}</div>${d.desc?`<p>${esc(d.desc)}</p>`:''}<div class="cmeta">${esc([xMeta(e),e.team_name?'Skapad av '+e.team_name:e.club_id?'':'e-Playbook'].filter(Boolean).join(' · '))}</div></div></a>`;
}
function xRenderBank(msg){
  const L=XB.exercises,q=XS.q.toLowerCase(),n=+XS.n||0;
  const teams=[...new Map(L.filter(e=>e.team_id).map(e=>[e.team_id,e.team_name||'Lag'])).entries()];
  const list=L.filter(e=>{const d=e.data;return(!XS.cat||(d.cats||[]).includes(XS.cat))&&(!XS.lev||(d.levels||[]).includes(XS.lev)||(d.levels||[]).includes('Alla'))&&(!XS.team||e.team_id===XS.team)
    &&(!n||((d.pmin||0)<=n&&(!d.pmax||d.pmax>=n)))&&(!q||(e.name+' '+(d.desc||'')+' '+(d.tags||[]).join(' ')+' '+(d.syfte||'')).toLowerCase().includes(q))});
  const nt=NOTE;NOTE='';
  $('#xp').innerHTML=`${nt?`<div class="note">${esc(nt)}</div>`:''}<div class="homehead"><div><h1>Övningsbank</h1><p class="muted" style="margin:6px 0 0">Klubbens träningsövningar – alla tränare i ${esc(CUR.club_name||'klubben')} delar banken.</p></div><button class="btn pri" id="xnew">+ Ny övning</button></div>
  <div class="filters xfil"><input type="text" id="xq" placeholder="Sök på namn, beskrivning eller tagg" value="${esc(XS.q)}" aria-label="Sök övning">
  <div class="xsel"><select id="xlev" aria-label="Ålder och nivå"><option value="">Alla åldrar</option>${XLEV.filter(l=>l!=='Alla').map(l=>`<option${XS.lev===l?' selected':''}>${esc(l)}</option>`).join('')}</select>
  <input type="number" id="xn" min="1" max="60" placeholder="Antal spelare" value="${esc(XS.n)}" aria-label="Antal spelare på träningen">
  ${teams.length>1?`<select id="xteam" aria-label="Skapad av lag"><option value="">Alla lag</option>${teams.map(([id,nm])=>`<option value="${esc(id)}"${XS.team===id?' selected':''}>${esc(nm)}</option>`).join('')}</select>`:''}</div>
  <div class="chips">${['',...XCAT].map(c=>`<button class="chip" data-xc="${esc(c)}" aria-pressed="${XS.cat===c}">${c?esc(c):'Alla'}</button>`).join('')}</div></div>
  <div class="cards">${list.map(xCard).join('')||`<div class="empty">${L.length?'Inga övningar matchar filtret.':'Banken är tom – skapa klubbens första övning med “+ Ny övning”.'}</div>`}</div><div class="status" id="xst" role="status">${esc(msg||'')}</div>`;
  $('#xnew').onclick=()=>xOpenEditor({id:null,name:'',data:{cats:[],levels:[],tags:[]},anim:xBlank('half'),draft:false},true);
  root.querySelectorAll('[data-xc]').forEach(b=>b.onclick=()=>{XS.cat=b.dataset.xc;xRenderBank()});
  const qi=$('#xq');qi.oninput=()=>{XS.q=qi.value;const p=qi.selectionStart;xRenderBank();const nq=$('#xq');nq.focus();nq.setSelectionRange(p,p)};
  $('#xlev').onchange=e=>{XS.lev=e.target.value;xRenderBank()};
  const xn=$('#xn');xn.onchange=()=>{XS.n=xn.value;xRenderBank()};
  const xt=$('#xteam');if(xt)xt.onchange=e=>{XS.team=e.target.value;xRenderBank()};
}

/* ---------- visning ---------- */
function xLeave(){if(XV&&XV.raf)cancelAnimationFrame(XV.raf);XV=null;document.removeEventListener('keydown',xFsKey)}
async function xViewPage(id){
  let e=XB&&XB.team===CUR.id&&XB.exercises.find(x=>x.id===id);
  if(!e){root.innerHTML=header()+`<main class="g"><div class="wrap"><p class="muted">Laddar övningen…</p></div></main>`;bindHeader();
    try{e=await rpc('ex_get',{p_team:CUR.id,p_id:id});e.anim=xNorm(e.anim);e.data=e.data||{}}catch(er){NOTE='Kunde inte öppna övningen. '+errMsg(er);location.hash='#ovningar';return}}
  xView(e);
}
const XTXT=[['syfte','Syfte'],['org','Organisation'],['genomf','Genomförande'],['coach','Coachningspunkter'],['vari','Variationer och progression']];
function xView(e,preview){
  xLeave();
  const d=e.data,a0=e.anim,mir=ls.get('kv-xmir-'+e.id)==='1'&&!preview,a=mir?xMirror(a0):a0,sim=xSim(a);
  const roles=a.pcs.filter(p=>p.k==='p'||p.k==='gk');
  let role=ls.get('kv-xme-'+e.id)||null;if(!roles.some(p=>p.id===role))role=null;
  XV={e,a,sim,tm:0,playing:false,speed:1,role,raf:0,last:null,z:1,cx:null,cy:null,preview};
  const eq=[xEquip(a),d.equip].filter(Boolean).join(' · ');
  const nt=NOTE;NOTE='';
  root.innerHTML=header()+`<main class="g"><div class="wrap">${nt?`<div class="note">${esc(nt)}</div>`:''}
  ${preview?'<div class="banner">Förhandsgranskning – inte sparad<button class="btn sm" id="xbk">Tillbaka till editorn</button></div>':''}
  <div class="tvhead"><div>${preview?'':`<a class="back" href="${(XBACK||['#ovningar'])[0]}">${esc((XBACK||[0,'← Övningsbank'])[1])}</a>`}<h1>${esc(e.name)}</h1>
  <div style="margin-top:8px">${e.draft?'<span class="tag draft">UTKAST – kontrollera</span>':''}${(d.cats||[]).map(c=>`<span class="tag">${esc(c)}</span>`).join('')}${(d.levels||[]).map(c=>`<span class="tag xlev">${esc(c)}</span>`).join('')}${(d.tags||[]).map(c=>`<span class="tag">#${esc(c)}</span>`).join('')}</div>
  ${d.desc?`<p>${esc(d.desc)}</p>`:''}<p class="muted xfacts">${esc([xMeta(e),eq?'Utrustning: '+eq:''].filter(Boolean).join(' · '))}${e.team_name?`<br>Skapad av ${esc(e.team_name)}${e.by?' ('+esc(e.by)+')':''}`:''}</p></div>
  <div class="vpick"><div class="xbtns">${!preview&&e.can_edit?'<button class="btn" id="xed">Redigera</button>':''}${!preview&&xCanBank()?'<button class="btn" id="xcp">Gör egen kopia</button><button class="btn" id="xtm" hidden></button>':''}<button class="btn" id="xpr">Skriv ut</button>${!preview&&e.can_edit?'<button class="btn danger" id="xdel">Ta bort</button>':''}</div>
  <div class="roles"><h3>Sida</h3><div class="chips"><button class="chip" id="xmir" aria-pressed="${mir}">⇋ Spegla</button></div></div>
  ${roles.length?`<div class="roles"><h3>Jag är</h3><div class="chips" id="xrch"><button class="chip" data-r="" aria-pressed="${!role}">Alla</button>${roles.map(p=>`<button class="chip me" data-r="${esc(p.id)}" aria-pressed="${role===p.id}"><i class="xdot" style="background:${p.k==='gk'?XGK:XCOL[p.c|0][0]}"></i>${esc(p.lab||(p.k==='gk'?'MV':'?'))}</button>`).join('')}</div></div>`:''}
  <div class="vctl"><div class="scrub" id="xscrub" role="slider" aria-label="Tid" tabindex="0"><div class="segs">${sim.st.map((s,i)=>`<div style="flex:${s.d}" title="Rörelse ${i+1}"><b></b></div>`).join('')}</div><i id="xknob"></i></div>
  <div class="ctrl"><button class="ib" id="xrs" aria-label="Börja om">↺</button><button class="ib" id="xpv" aria-label="Föregående rörelse">‹</button><button class="pb" id="xpp" aria-label="Spela">▶</button><button class="ib" id="xnx" aria-label="Nästa rörelse">›</button><span class="stepno" id="xsn"></span>
  <div class="sp">${SPEEDS.map(v=>`<button data-xsp="${v}" aria-pressed="${v===1}" title="${v<1?'Slow motion ':''}${String(v).replace('.',',')}×">${spLab(v)}</button>`).join('')}</div></div></div></div></div>
  <div class="tv"><div class="stage"><div class="courtwrap" id="xcw"><svg id="xcv" viewBox="${xVB(a)}" role="img" aria-label="${a.court==='full'?'Helplan':'Halvplan'} med övningen">${xCourt(a)}<g id="xdyn"></g></svg>
  <div class="zoomc" title="Zooma planen"><span aria-hidden="true">−</span><input type="range" class="zr" id="xzr" min="1" max="3" step="0.05" value="1" aria-label="Zooma planen"><span aria-hidden="true">+</span></div><button class="fsb" id="xfsb" type="button" aria-label="Visa planen i helskärm" title="Helskärm">${FSICON}</button></div></div>
  <aside class="side"><ol class="tl" id="xtl"></ol>
  ${XTXT.filter(([k])=>d[k]).map(([k,l])=>`<section class="xsec"><h3>${l}</h3><p>${esc(d[k])}</p></section>`).join('')}</aside></div>
  ${preview?'':'<section class="panel tvid" id="xvid" hidden></section>'}</div></main>`;
  bindHeader();
  if(preview)$('#xbk').onclick=()=>{xLeave();xRenderEditor()};
  const ed=$('#xed');if(ed)ed.onclick=()=>xOpenEditor(clone(e),false);
  const cp=$('#xcp');if(cp)cp.onclick=()=>{const x=clone(e);x.id=null;x.name=(x.name+' (kopia)').slice(0,80);x.can_edit=true;xOpenEditor(x,true)};
  const dl=$('#xdel');if(dl)dl.onclick=async()=>{if(!dl.dataset.c){dl.dataset.c=1;dl.textContent='Säker? Ta bort';return}
    try{await rpc('ex_delete',{p_team:CUR.id,p_id:e.id});if(XB)XB.exercises=XB.exercises.filter(x=>x.id!==e.id);NOTE='Övningen är borttagen.';location.hash='#ovningar'}catch(er){dl.textContent='Ta bort';delete dl.dataset.c;alert(errMsg(er))}};
  $('#xpr').onclick=()=>xPrint([e]);
  $('#xmir').onclick=()=>{ls.set('kv-xmir-'+e.id,mir?'0':'1');xView(e,preview)};
  root.querySelectorAll('#xrch [data-r]').forEach(b=>b.onclick=()=>{XV.role=b.dataset.r||null;ls.set('kv-xme-'+e.id,XV.role||'');root.querySelectorAll('#xrch [data-r]').forEach(x=>x.setAttribute('aria-pressed',x===b));xDraw(true)});
  const T=sim.T;
  $('#xpp').onclick=()=>{if(XV.playing){XV.playing=false;xCtrl();return}if(XV.tm>=T-.01)XV.tm=0;XV.until=null;xPlay()};
  const k0=()=>Math.max(0,xStep(sim,XV.tm));
  const go=k=>{const s=sim.st[k];if(!s)return;XV.tm=s.t0;XV.until=s.t0+s.d;xPlay()};
  $('#xnx').onclick=()=>{const k=k0();go(XV.tm<=sim.st[k].t0+.02&&!XV.playing?k:Math.min(sim.st.length-1,k+1))};
  $('#xpv').onclick=()=>{const k=k0();if(XV.tm-sim.st[k].t0>.3)go(k);else if(k>0)go(k-1);else{XV.playing=false;XV.tm=0;xDraw()}};
  $('#xrs').onclick=()=>{XV.playing=false;XV.tm=0;xDraw()};
  root.querySelectorAll('[data-xsp]').forEach(b=>b.onclick=()=>{XV.speed=+b.dataset.xsp;root.querySelectorAll('[data-xsp]').forEach(x=>x.setAttribute('aria-pressed',x===b))});
  const sc=$('#xscrub'),setX=x=>{const r=sc.getBoundingClientRect();XV.tm=clamp((x-r.left)/r.width)*T;xDraw()};
  sc.onpointerdown=ev=>{XV.playing=false;sc.setPointerCapture(ev.pointerId);setX(ev.clientX);sc.onpointermove=v=>setX(v.clientX)};sc.onpointerup=()=>{sc.onpointermove=null};
  sc.onkeydown=ev=>{if(ev.key==='ArrowRight'||ev.key==='ArrowLeft'){ev.preventDefault();XV.playing=false;XV.tm=clamp(XV.tm+(ev.key==='ArrowRight'?.1:-.1),0,T);xDraw()}};
  xZoomBind($('#xcv'),a,XV);
  $('#xfsb').onclick=xFsToggle;
  $('#xtl').onclick=ev=>{const b=ev.target.closest('[data-k]');if(b)go(+b.dataset.k)};
  xDraw(true);
  if(!preview&&typeof xVideos==='function')xVideos(e);
  if(!preview&&xCanBank()&&ME)trExToggle(e);
}
function xPlay(){XV.playing=true;XV.last=null;if(XV.raf)cancelAnimationFrame(XV.raf);XV.raf=requestAnimationFrame(xTick);xCtrl()}
function xTick(ts){
  if(!XV||!XV.playing)return;const dt=XV.last==null?0:Math.min(.1,(ts-XV.last)/1000);XV.last=ts;XV.tm+=dt*XV.speed;
  if(XV.until!=null&&XV.tm>=XV.until){XV.tm=XV.until;XV.playing=false}
  if(XV.tm>=XV.sim.T){XV.tm=XV.sim.T;if(XV.hold==null)XV.hold=ts;else if(ts-XV.hold>900){XV.tm=0;XV.hold=null}}else XV.hold=null;
  xDraw();if(XV.playing)XV.raf=requestAnimationFrame(xTick);else xCtrl();
}
function xCtrl(){const b=$('#xpp');if(b){b.textContent=XV.playing?'❚❚':'▶';b.setAttribute('aria-label',XV.playing?'Pausa':'Spela')}}
function xDraw(full){
  if(!XV)return;const{sim,tm}=XV,T=sim.T,g=$('#xdyn');if(!g)return;
  g.innerHTML=xFrame(sim,Math.min(tm,T),{role:XV.role});
  const k=Math.max(0,xStep(sim,Math.min(tm,T-1e-6)));
  root.querySelectorAll('#xscrub .segs b').forEach((b,i)=>{const s=sim.st[i];b.style.width=(tm>=s.t0+s.d?100:tm<=s.t0?0:100*(tm-s.t0)/s.d)+'%'});
  const kn=$('#xknob');if(kn)kn.style.left=(T?100*tm/T:0)+'%';
  const sn=$('#xsn');if(sn)sn.textContent=sim.st.length?'Rörelse '+(k+1)+' av '+sim.st.length:'';
  if(full||XV.lastK!==k){XV.lastK=k;const tl=$('#xtl');if(tl)tl.innerHTML=sim.st.map((S,i)=>{const mv=S.s.mv.filter(m=>!sim.warn[m.id]),mine=XV.role?mv.filter(m=>m.p===XV.role||m.to===XV.role):mv;
    return `<li class="${i===k?'on':''}"><button data-k="${i}"><span class="n">${i+1}</span><span><span class="a${mine.length?'':' idle'}">${esc(S.s.note||(mine.length?mine.map(m=>xMoveTxt(XV.a,m)).join(', '):XV.role?'Du står kvar':'Ingen rörelse'))}</span>${S.s.note&&mine.length?`<span class="s">${esc(mine.map(m=>xMoveTxt(XV.a,m)).join(', '))}</span>`:''}</span></button></li>`}).join('')}
  xCtrl();
}
/* zoom + panorering i en vy (egen viewBox) */
function xZoomBind(svg,a,st){
  const[vx,vy,vw,vh]=xVBn(a),zr=svg.parentElement.querySelector('input[type=range]');
  const apply=()=>{const w=vw/st.z,h=vh/st.z;if(st.cx==null){st.cx=vx+vw/2;st.cy=vy+vh/2}
    st.cx=clamp(st.cx,vx+w/2,vx+vw-w/2);st.cy=clamp(st.cy,vy+h/2,vy+vh-h/2);svg.setAttribute('viewBox',`${st.cx-w/2} ${st.cy-h/2} ${w} ${h}`)};
  if(zr)zr.oninput=()=>{st.z=+zr.value;apply()};
  let drag=null;
  svg.addEventListener('pointerdown',e=>{if(st.z<=1.01||st.noPan)return;drag={x:e.clientX,y:e.clientY,cx:st.cx,cy:st.cy};svg.setPointerCapture(e.pointerId)});
  svg.addEventListener('pointermove',e=>{if(!drag)return;const r=svg.getBoundingClientRect(),k=vw/st.z/r.width;st.cx=drag.cx-(e.clientX-drag.x)*k;st.cy=drag.cy-(e.clientY-drag.y)*k;apply()});
  svg.addEventListener('pointerup',()=>{drag=null});
  st.zapply=apply;
}
function xFsKey(e){if(e.key==='Escape'){const w=$('#xcw');if(w&&w.classList.contains('xfs')){e.preventDefault();xFsToggle()}}}
function xFsToggle(){const w=$('#xcw');if(!w)return;const on=!w.classList.contains('xfs');w.classList.toggle('xfs',on);document.body.style.overflow=on?'hidden':'';const b=$('#xfsb');b.innerHTML=on?FSX:FSICON;b.setAttribute('aria-label',on?'Stäng helskärm':'Visa planen i helskärm');
  if(on)document.addEventListener('keydown',xFsKey);else document.removeEventListener('keydown',xFsKey)}

/* ---------- utskrift ---------- */
function xPrintHTML(e,compact){
  const d=e.data,a=e.anim,n=a.steps.length;
  const imgs=`<div class="xpimgs">${a.steps.map((s,i)=>`<figure>${xStill(a,i)}<figcaption><b>${n>1?i+1+'. ':''}</b>${esc(s.note||a.steps[i].mv.map(m=>xMoveTxt(a,m)).join(', '))}</figcaption></figure>`).join('')}</div>`;
  const txt=(compact?XTXT.filter(([k])=>k==='org'||k==='coach'):XTXT).filter(([k])=>d[k]).map(([k,l])=>`<h4>${l}</h4><p>${esc(d[k])}</p>`).join('');
  const eq=[xEquip(a),d.equip].filter(Boolean).join(' · ');
  return `<article class="xpex"><h2>${esc(e.name)}</h2><p class="xpmeta">${esc([xMeta(e),(d.cats||[]).join(', '),eq?'Utrustning: '+eq:''].filter(Boolean).join(' · '))}</p>${d.desc&&!compact?`<p>${esc(d.desc)}</p>`:''}${imgs}${txt}</article>`;
}
function xPrint(list,head){
  let el=document.getElementById('xprint');if(!el){el=document.createElement('div');el.id='xprint';document.body.appendChild(el)}
  el.innerHTML=(head||'')+list.map(e=>typeof e==='string'?e:xPrintHTML(e)).join('');
  document.documentElement.classList.add('xprinting');
  const done=()=>{document.documentElement.classList.remove('xprinting');removeEventListener('afterprint',done)};addEventListener('afterprint',done);
  setTimeout(()=>{print();setTimeout(done,1500)},60);
}

/* ---------- editor ---------- */
function xOpenEditor(e,isNew){
  xLeave();e=clone(e);e.anim=xNorm(e.anim);e.data=e.data||{};for(const k of['cats','levels','tags'])if(!Array.isArray(e.data[k]))e.data[k]=[];
  XE={e,isNew,k:-1,tool:'sel',col:0,sel:null,selM:null,hist:[],fut:[],msg:'',ok:false,tm:null,playing:false,raf:0,z:1,cx:null,cy:null,noPan:true};
  location.hash==='#ovning-edit'?xRenderEditor():(location.hash='#ovning-edit');
}
const xSnap=()=>JSON.stringify({n:XE.e.name,d:XE.e.data,a:XE.e.anim,r:XE.e.draft});
function xMut(fn,msg,ok=true){XE.hist.push(xSnap());if(XE.hist.length>150)XE.hist.shift();XE.fut=[];fn();XE.e.anim=xNorm(XE.e.anim);XE.dirty=true;if(msg!==undefined){XE.msg=msg;XE.ok=ok}xRefresh()}
function xRestore(s){const o=JSON.parse(s);XE.e.name=o.n;XE.e.data=o.d;XE.e.anim=o.a;XE.e.draft=o.r;if(XE.k>=XE.e.anim.steps.length)XE.k=XE.e.anim.steps.length-1}
function xUndo(){if(!XE.hist.length){xMsg('Inget mer att ångra.');return}XE.fut.push(xSnap());xRestore(XE.hist.pop());XE.msg='Ångrat.';XE.ok=true;xRenderEditor()}
function xRedo(){if(!XE.fut.length)return;XE.hist.push(xSnap());xRestore(XE.fut.pop());XE.msg='Gjort om.';XE.ok=true;xRenderEditor()}
function xMsg(m,ok){XE.msg=m;XE.ok=!!ok;const el=$('#xemsg');if(el){el.textContent=m;el.className='msg'+(ok?' ok':'')}}
function xRenderEditor(){
  if(!XE)return;xStopEd();const e=XE.e,d=e.data;
  root.innerHTML=header()+`<main class="g"><div class="wrap">
  <p class="mob banner">Editorn är byggd för dator – på mobil fungerar den men blir trång.</p>
  <div class="edtop"><div class="names"><span class="muted">${XE.isNew?'Ny övning':'Redigerar övning'}</span><input class="ename" id="xname" value="${esc(e.name)}" aria-label="Övningens namn" placeholder="Namn på övningen" maxlength="80"></div>
  <div class="act2"><button class="btn" id="xundo" title="Ångra (⌘Z)"${XE.hist.length?'':' disabled'}>↶ Ångra</button><button class="btn" id="xcancel">Avbryt</button><button class="btn" id="xprev">Förhandsgranska</button><button class="btn pri" id="xsave">Spara</button></div></div>
  <div class="status" id="xsvst"></div>
  <div id="xai"></div>
  <div class="ed2 edmain"><section>
   <div class="xsteps" id="xsteps"></div><div class="tools" id="xtools"></div>
   <div class="courtwrap" id="xcw"><svg id="xecv" viewBox="${xVB(e.anim)}" style="cursor:crosshair;touch-action:none">${xCourt(e.anim)}<g id="xedyn"></g><g id="xhdl"></g></svg>
   <div class="zoomc" title="Zooma planen"><span aria-hidden="true">−</span><input type="range" class="zr" min="1" max="3" step="0.05" value="${XE.z}" aria-label="Zooma planen"><span aria-hidden="true">+</span></div></div>
   <div class="edinfo"><span class="msg" id="xemsg"></span></div>
   <div id="xstepp"></div></section>
  <aside class="edside" id="xside">${xFormHTML()}</aside></div></div></main>`;
  bindHeader();xBindEditor();xZoomBind($('#xecv'),e.anim,XE);if(XE.zapply)XE.zapply();xRefresh();
  if(typeof xAiUI==='function')xAiUI();
}
function xFormHTML(){
  const e=XE.e,d=e.data,ck=(k,v)=>(d[k]||[]).includes(v);
  return `<div class="panel xform"><h3>Om övningen</h3>
  <label class="f" for="xf-desc">Kort beskrivning</label><textarea id="xf-desc" data-xf="desc" maxlength="400" rows="2">${esc(d.desc||'')}</textarea>
  <label class="f">Kategori</label><div class="chips xchips">${XCAT.map(c=>`<button type="button" class="chip" data-xa="cats" data-v="${esc(c)}" aria-pressed="${ck('cats',c)}">${esc(c)}</button>`).join('')}</div>
  <label class="f">Ålder och nivå</label><div class="chips xchips">${XLEV.map(c=>`<button type="button" class="chip" data-xa="levels" data-v="${esc(c)}" aria-pressed="${ck('levels',c)}">${esc(c)}</button>`).join('')}</div>
  <div class="row3"><div><label class="f" for="xf-pmin">Spelare min</label><input type="number" id="xf-pmin" data-xf="pmin" min="1" max="60" value="${esc(d.pmin||'')}"></div><div><label class="f" for="xf-pmax">Spelare max</label><input type="number" id="xf-pmax" data-xf="pmax" min="1" max="60" value="${esc(d.pmax||'')}"></div><div><label class="f" for="xf-min">Tid (min)</label><input type="number" id="xf-min" data-xf="min" min="1" max="180" value="${esc(d.min||'')}"></div></div>
  <label class="f" for="xf-equip">Utrustning</label><p class="fine" id="xeq"></p><input type="text" id="xf-equip" data-xf="equip" maxlength="200" placeholder="Mer utrustning, t.ex. hopprep, plintar" value="${esc(d.equip||'')}">
  ${XTXT.map(([k,l])=>`<label class="f" for="xf-${k}">${l}</label><textarea id="xf-${k}" data-xf="${k}" maxlength="3000" rows="${k==='genomf'||k==='coach'?4:2}">${esc(d[k]||'')}</textarea>`).join('')}
  <label class="f" for="xf-tags">Egna taggar (komma emellan)</label><input type="text" id="xf-tags" maxlength="300" value="${esc((d.tags||[]).join(', '))}">
  <label class="chk"><input type="checkbox" id="xf-draft"${e.draft?' checked':''}> Utkast – kontrollera (visas som UTKAST tills du bockar ur)</label></div>`;
}
function xStopEd(){if(XE&&XE.raf)cancelAnimationFrame(XE.raf);if(XE){XE.playing=false;XE.tm=null}}
const xESim=()=>xSim(XE.e.anim);
function xRefresh(){
  if(!XE)return;const a=XE.e.anim;XE.sim=xESim();
  const sv=$('#xecv');if(sv&&sv.dataset.court!==a.court){sv.dataset.court=a.court;sv.innerHTML=xCourt(a)+'<g id="xedyn"></g><g id="xhdl"></g>';XE.cx=null;XE.z=1;const zr=sv.parentElement.querySelector('input[type=range]');if(zr)zr.value=1;xZoomBind(sv,a,XE);XE.zapply()}
  if(XE.sel&&!xPc(a,XE.sel))XE.sel=null;
  $('#xsteps').innerHTML=`<button data-xk="-1" aria-current="${XE.k<0}">Uppställning</button>${a.steps.map((s,i)=>`<button data-xk="${i}" aria-current="${XE.k===i}" title="${esc(s.note||'Rörelse '+(i+1))}">${i+1}</button>`).join('')}<button data-xk="add" title="Lägg till en rörelse efter den sista">+ Rörelse</button><button class="xplay" id="xeplay" title="Spela upp hela övningen">${XE.playing?'❚❚':'▶'} Spela</button>`;
  xTools();xDrawEd();xStepPanel();
  const u=$('#xundo');if(u)u.disabled=!XE.hist.length;
  const eq=$('#xeq');if(eq)eq.textContent='Räknas ut från planen: '+(xEquip(a)||'inget än');
}
function xTools(){
  const el=$('#xtools'),a=XE.e.anim;
  if(XE.k<0){
    el.innerHTML=`<span class="xtg"><button data-xc="half" aria-pressed="${a.court==='half'}">Halvplan</button><button data-xc="full" aria-pressed="${a.court==='full'}">Helplan</button></span>
    <span class="xtg"><button data-xt="sel" aria-pressed="${XE.tool==='sel'}" title="Dra för att flytta, klicka för att välja">✥ Flytta</button>${XCOL.map((c,i)=>`<button data-xt="p" data-col="${i}" aria-pressed="${XE.tool==='p'&&XE.col===i}" title="Klicka på planen för att ställa ut en ${c[2].toLowerCase()} spelare"><i class="xdot" style="background:${c[0]}"></i>+ Spelare</button>`).join('')}<button data-xt="gk" aria-pressed="${XE.tool==='gk'}"><i class="xdot sq" style="background:${XGK}"></i>+ Målvakt</button><button data-xt="ball" aria-pressed="${XE.tool==='ball'}"><i class="xdot" style="background:#ffd21f"></i>+ Boll</button><button data-xt="cone" aria-pressed="${XE.tool==='cone'}"><i class="xdot tri"></i>+ Kon</button><button data-xt="del" aria-pressed="${XE.tool==='del'}">✕ Ta bort</button></span>`;
    return;
  }
  const p=XE.sel&&xPc(a,XE.sel);
  el.innerHTML=p&&p.k!=='cone'?`<span class="xtg">${Object.entries(XT).map(([k,l])=>`<button data-xt="${k}" aria-pressed="${XE.tool===k}">${l}</button>`).join('')}</span><span class="muted xtsel">${esc(p.lab||(p.k==='gk'?'MV':''))} vald</span>`:'<span class="muted">Klicka på en spelare och välj vad den ska göra – eller dra spelaren dit den ska springa.</span>';
}
function xHint(){
  const a=XE.e.anim;
  if(XE.k<0){if(XE.tool==='p')return'Klicka på planen där spelaren ska stå. Byt namn på spelaren i panelen under planen.';if(XE.tool==='gk')return'Klicka i målet där målvakten ska stå.';if(XE.tool==='ball')return'Klicka på en spelare för att ge bollen – eller på planen för en boll som ligger fritt (t.ex. i en hink).';if(XE.tool==='cone')return'Klicka där konen ska stå.';if(XE.tool==='del')return'Klicka på det som ska bort.';return'Dra spelare, bollar och koner för att flytta dem. Släpp en boll på en spelare så har spelaren bollen.'}
  const p=XE.sel&&xPc(a,XE.sel);if(!p)return'Rörelse '+(XE.k+1)+': välj en spelare. Dra en spelare för att låta den springa.';
  const L=p.lab||'MV';
  if(XE.tool==='pass')return'Klicka på spelaren som '+L+' ska passa till.';
  if(XE.tool==='shot')return L+' skjuter i den här rörelsen.';
  return 'Klicka där '+L+' ska ('+XT[XE.tool].toLowerCase()+') – eller dra spelaren. Dra i romben för att böja vägen.';
}
function xFrameTm(){const sim=XE.sim;if(XE.tm!=null)return XE.tm;if(XE.k<0||!sim.st.length)return 0;const S=sim.st[Math.min(XE.k,sim.st.length-1)];return S.t0}
function xDrawEd(){
  const sim=XE.sim,tm=xFrameTm(),setup=XE.k<0&&XE.tm==null;
  let s='';
  if(setup){for(const p of XE.e.anim.pcs.filter(q=>q.k!=='ball').sort((x,y)=>(x.k==='cone'?0:1)-(y.k==='cone'?0:1)))s+=xPieceSVG(p,[p.x,p.y],{sel:XE.sel===p.id});for(const b of xBalls(xSim({...XE.e.anim,steps:[]}),0))s+=xBallSVG(b)}
  else s=xFrame(sim,tm,{sel:XE.sel,selM:XE.selM});
  if(!setup&&XE.tm==null){const S=sim.st[XE.k];if(S)for(const id in S.mv){const p=xPc(XE.e.anim,id);if(p)s+=xPieceSVG(p,S.mv[id].to,{dim:true})}}
  $('#xedyn').innerHTML=s;
  let h='';
  if(!setup&&XE.tm==null&&XE.sel){const S=sim.st[XE.k],m=S&&S.mv[XE.sel];if(m){const A=S.P[m.p],B=m.to,M=m.via||[(A[0]+B[0])/2,(A[1]+B[1])/2];
    h=`<rect class="hd" data-h="via" x="${M[0]-.3}" y="${M[1]-.3}" width=".6" height=".6" transform="rotate(45 ${M[0]} ${M[1]})" fill="${m.via?'#fff':'#ffffffb0'}" stroke="#111" stroke-width=".08"><title>Dra för att böja vägen (dubbelklicka = rak)</title></rect><circle class="hd" data-h="to" cx="${B[0]}" cy="${B[1]}" r=".45" fill="#fff" fill-opacity=".85" stroke="#111" stroke-width=".1"><title>Dra för att ändra slutpunkt</title></circle>`}}
  $('#xhdl').innerHTML=h;
  const em=$('#xemsg');if(em){em.textContent=XE.msg||xHint();em.className='msg'+(XE.ok?' ok':'')}
}
function xStepPanel(){
  const el=$('#xstepp'),a=XE.e.anim;
  if(XE.k<0){const p=XE.sel&&xPc(a,XE.sel);
    el.innerHTML=p&&p.k!=='cone'&&p.k!=='ball'?`<div class="panel xpp"><label class="f" for="xlab">Namn på ${p.k==='gk'?'målvakten':'spelaren'} (nummer, bokstav eller position, högst 3 tecken)</label><div class="xrow"><input type="text" id="xlab" maxlength="3" value="${esc(p.lab||'')}">${p.k==='p'?XCOL.map((c,i)=>`<button type="button" class="xcolb" data-pc="${i}" aria-pressed="${(p.c|0)===i}" title="${c[2]}" style="background:${c[0]}"></button>`).join(''):''}<button class="btn sm danger" id="xpdel">Ta bort</button></div></div>`:'';
    return}
  const s=a.steps[XE.k],sim=XE.sim;
  el.innerHTML=`<div class="panel xpp"><h3>Rörelse ${XE.k+1}</h3><label class="f" for="xnote">Vad händer? (visas i övningen)</label><textarea id="xnote" maxlength="600" rows="2" placeholder="T.ex. 1 passar 2 och springer runt konen">${esc(s.note)}</textarea>
  <div class="xrow"><label class="f" for="xtempo" style="margin:0">Tempo</label><select id="xtempo">${XTEMPO.map(([v,l])=>`<option value="${v}"${Math.abs(s.d-v)<.01?' selected':''}>${l}</option>`).join('')}${XTEMPO.some(([v])=>Math.abs(s.d-v)<.01)?'':`<option value="${s.d}" selected>${fmt(s.d)} s</option>`}</select>
  <button class="btn sm" id="xsl" ${XE.k?'':'disabled'} title="Flytta rörelsen ett steg tidigare">← Flytta</button><button class="btn sm" id="xsr" ${XE.k<a.steps.length-1?'':'disabled'} title="Flytta rörelsen ett steg senare">Flytta →</button><button class="btn sm danger" id="xsdel">Ta bort rörelsen</button></div>
  <ul class="xmv">${s.mv.map(m=>`<li class="${sim.warn[m.id]?'bad':''}${XE.selM===m.id?' on':''}" data-m="${esc(m.id)}"><span>${esc(xMoveTxt(a,m))}${sim.warn[m.id]?' – ⚠ '+esc(sim.warn[m.id]):''}</span><button class="x" data-mdel="${esc(m.id)}" aria-label="Ta bort">✕</button></li>`).join('')||'<li class="muted">Inga rörelser än.</li>'}</ul></div>`;
}
function xSvgPt(svg,e){const pt=svg.createSVGPoint();pt.x=e.clientX;pt.y=e.clientY;const q=pt.matrixTransform(svg.getScreenCTM().inverse());return[q.x,q.y]}
function xHit(a,P,pt,kinds){let best=null,bd=.85;for(const p of a.pcs){if(kinds&&!kinds.includes(p.k))continue;const q=P[p.id];if(!q)continue;const d=Math.hypot(q[0]-pt[0],q[1]-pt[1]);if(d<bd){bd=d;best=p.id}}return best}
function xPosMap(){
  const a=XE.e.anim,P={};
  if(XE.k<0){for(const p of a.pcs)if(p.k!=='ball')P[p.id]=[p.x,p.y];for(const b of a.pcs)if(b.k==='ball')P[b.id]=b.h&&P[b.h]?xOff(P[b.h]):[b.x,b.y];return P}
  const S=XE.sim.st[XE.k];for(const id in S.P)P[id]=S.P[id];return P;
}
function xInCourt(a,p){const W=xW(a);return[clamp(xr1(p[0]),-.8,W+.8),clamp(xr1(p[1]),-.8,a.court==='full'?20.8:20.8)]}
function xNextLab(a,c){const used=new Set(a.pcs.filter(p=>p.k==='p'&&(p.c|0)===c).map(p=>p.lab));let n=1;while(used.has(String(n)))n++;return String(n)}
function xBindEditor(){
  const e=XE.e,svg=$('#xecv');
  $('#xname').oninput=ev=>{e.name=ev.target.value;XE.dirty=true};
  $('#xundo').onclick=xUndo;
  $('#xcancel').onclick=()=>{if(XE.dirty&&!confirm('Lämna utan att spara ändringarna?'))return;const id=e.id;xStopEd();XE=null;location.hash=id?'#o-'+id:'#ovningar'};
  $('#xprev').onclick=()=>{xStopEd();xView({...clone(e),anim:xNorm(clone(e.anim))},true)};
  $('#xsave').onclick=xSave;
  $('#xsteps').onclick=ev=>{const b=ev.target.closest('button');if(!b)return;
    if(b.id==='xeplay')return xEdPlay();
    xStopEd();const k=b.dataset.xk;
    if(k==='add'){xMut(()=>{e.anim.steps.push({note:'',d:1.5,mv:[]});XE.k=e.anim.steps.length-1;XE.tool='run'},'Ny rörelse – spelarna står där förra rörelsen slutade.');return}
    XE.k=+k;XE.selM=null;XE.msg='';if(XE.k>=0&&!XT[XE.tool])XE.tool='run';if(XE.k<0&&XT[XE.tool])XE.tool='sel';xRefresh()};
  $('#xtools').onclick=ev=>{const b=ev.target.closest('button');if(!b)return;
    if(b.dataset.xc){const to=b.dataset.xc;if(to===e.anim.court)return;xMut(()=>xConvert(e.anim,to),to==='full'?'Helplan – övningen ligger på högra planhalvan.':'Halvplan.');return}
    const t=b.dataset.xt;if(!t)return;XE.msg='';
    if(t==='shot'&&XE.k>=0&&XE.sel){xAddMove({t:'shot',p:XE.sel});return}
    XE.tool=t;if(b.dataset.col!=null)XE.col=+b.dataset.col;xRefresh()};
  $('#xstepp').onclick=ev=>{
    const a=e.anim,md=ev.target.closest('[data-mdel]');
    if(md){xMut(()=>{const s=a.steps[XE.k];s.mv=s.mv.filter(m=>m.id!==md.dataset.mdel)},'Borttagen. ⌘Z ångrar.');return}
    const li=ev.target.closest('li[data-m]');if(li){const m=a.steps[XE.k].mv.find(x=>x.id===li.dataset.m);if(m){XE.sel=m.p;XE.selM=m.id;xRefresh()}return}
    const pc=ev.target.closest('[data-pc]');if(pc){xMut(()=>{const p=xPc(a,XE.sel);if(p){const was=p.c|0;p.c=+pc.dataset.pc;if(/^\d+$/.test(p.lab||'')&&was!==p.c)p.lab=xNextLab(a,p.c)}});return}
    if(ev.target.id==='xpdel'){xDelPiece(XE.sel);return}
    if(ev.target.id==='xsdel'){xMut(()=>{a.steps.splice(XE.k,1);if(!a.steps.length)a.steps.push({note:'',d:1.5,mv:[]});XE.k=Math.min(XE.k,a.steps.length-1)},'Rörelsen borttagen. ⌘Z ångrar.');return}
    if(ev.target.id==='xsl'||ev.target.id==='xsr'){const j=XE.k+(ev.target.id==='xsl'?-1:1);xMut(()=>{const s=a.steps.splice(XE.k,1)[0];a.steps.splice(j,0,s);XE.k=j},'Flyttad.');return}};
  $('#xstepp').oninput=ev=>{const a=e.anim;
    if(ev.target.id==='xlab'){const p=xPc(a,XE.sel);if(p){p.lab=ev.target.value.trim().slice(0,3);XE.dirty=true;xDrawEd()}}
    if(ev.target.id==='xnote'){a.steps[XE.k].note=ev.target.value.slice(0,600);XE.dirty=true}};
  $('#xstepp').onchange=ev=>{if(ev.target.id==='xtempo')xMut(()=>{e.anim.steps[XE.k].d=+ev.target.value});if(ev.target.id==='xlab'){XE.hist.push(xSnap());xRefresh()}};
  const side=$('#xside');
  side.oninput=ev=>{const k=ev.target.dataset.xf,d=e.data;XE.dirty=true;
    if(k){const v=ev.target.value;if(['pmin','pmax','min'].includes(k)){const n=parseInt(v,10);if(n>0)d[k]=Math.min(n,k==='min'?180:60);else delete d[k]}else d[k]=v}
    if(ev.target.id==='xf-tags')d.tags=ev.target.value.split(',').map(s=>s.trim()).filter(Boolean).slice(0,15)};
  side.onchange=ev=>{if(ev.target.id==='xf-draft'){e.draft=ev.target.checked;XE.dirty=true}};
  side.onclick=ev=>{const b=ev.target.closest('[data-xa]');if(!b)return;const k=b.dataset.xa,v=b.dataset.v,L=e.data[k]=e.data[k]||[];const i=L.indexOf(v);if(i<0)L.push(v);else L.splice(i,1);b.setAttribute('aria-pressed',i<0);XE.dirty=true};
  /* planen */
  let drag=null;
  svg.onpointerdown=ev=>{
    if(XE.playing)return;const a=e.anim,pt=xSvgPt(svg,ev),hd=ev.target.closest('.hd');
    if(hd&&XE.k>=0){const S=XE.sim.st[XE.k],m=a.steps[XE.k].mv.find(x=>x.p===XE.sel&&!['pass','shot'].includes(x.t));if(m){drag={h:hd.dataset.h,m,snap:xSnap(),moved:false};svg.setPointerCapture(ev.pointerId)}return}
    const P=xPosMap();
    if(XE.k<0){
      const hit=xHit(a,P,pt,XE.tool==='ball'?['p','gk','ball']:null);
      if(XE.tool==='del'){if(hit)xDelPiece(hit);return}
      if(XE.tool==='sel'||hit&&XE.tool!=='ball'){if(hit){drag={id:hit,snap:xSnap(),moved:false,o:[pt[0]-P[hit][0],pt[1]-P[hit][1]]};svg.setPointerCapture(ev.pointerId);XE.sel=hit;xRefresh()}else{XE.sel=null;xRefresh()}return}
      const q=xInCourt(a,pt);
      if(XE.tool==='ball'){const ph=hit&&xPc(a,hit).k!=='ball'?hit:null;xMut(()=>a.pcs.push(ph?{id:xid('b'),k:'ball',x:q[0],y:q[1],h:ph}:{id:xid('b'),k:'ball',x:q[0],y:q[1]}),ph?xLab(a,ph)+' har en boll.':'En boll ligger fritt – en spelare som springer fram till den tar upp den.');return}
      if(XE.tool==='p'){const p={id:xid('p'),k:'p',c:XE.col,lab:xNextLab(a,XE.col),x:q[0],y:q[1]};xMut(()=>{a.pcs.push(p);XE.sel=p.id},'');return}
      if(XE.tool==='gk'){const p={id:xid('g'),k:'gk',lab:'MV',x:q[0],y:q[1]};xMut(()=>{a.pcs.push(p);XE.sel=p.id},'');return}
      if(XE.tool==='cone'){xMut(()=>a.pcs.push({id:xid('k'),k:'cone',x:q[0],y:q[1]}),'');return}
      return;
    }
    const hit=xHit(a,P,pt,['p','gk']);
    if(XE.tool==='pass'&&XE.sel&&hit&&hit!==XE.sel){xAddMove({t:'pass',p:XE.sel,to:hit});return}
    if(hit){XE.sel=hit;XE.selM=null;XE.msg='';if(!XT[XE.tool]||XE.tool==='shot'||XE.tool==='pass')XE.tool='run';drag={run:hit,from:pt,moved:false};svg.setPointerCapture(ev.pointerId);xRefresh();return}
    if(!XE.sel){xMsg('Välj först en spelare.');return}
    if(XE.tool==='pass'){xMsg('Klicka på spelaren som ska få bollen.');return}
    xAddMove({t:XE.tool==='shot'?'run':XE.tool,p:XE.sel,to:xInCourt(a,pt)});
  };
  svg.onpointermove=ev=>{
    if(!drag)return;const a=e.anim,pt=xInCourt(a,xSvgPt(svg,ev));
    if(drag.h){drag.moved=true;if(drag.h==='to')drag.m.to=pt;else drag.m.via=pt;XE.sim=xESim();xDrawEd();return}
    if(drag.run){if(Math.hypot(pt[0]-drag.from[0],pt[1]-drag.from[1])<.5&&!drag.moved)return;drag.moved=true;const S=XE.sim.st[XE.k],A=S.P[drag.run];
      $('#xhdl').innerHTML=`<path d="M${f(A)}L${f(pt)}" stroke="#0f1e2b" stroke-width=".1" stroke-dasharray=".32 .2" marker-end="url(#ar-t)"/>`;drag.to=pt;return}
    if(drag.id){const p=xPc(a,drag.id);drag.moved=true;p.x=xr1(pt[0]-drag.o[0]);p.y=xr1(pt[1]-drag.o[1]);if(p.k==='ball'&&p.h){delete p.h}xDrawEd()}
  };
  svg.onpointerup=()=>{
    const dg=drag;drag=null;if(!dg)return;const a=e.anim;
    if(dg.h){if(dg.moved){XE.hist.push(dg.snap);XE.fut=[];XE.dirty=true;xRefresh()}return}
    if(dg.run){if(dg.moved&&dg.to){const t=['run','dribble','screen'].includes(XE.tool)?XE.tool:'run';xAddMove({t,p:dg.run,to:dg.to})}return}
    if(dg.id&&dg.moved){const p=xPc(a,dg.id);
      if(p.k==='ball'){const P={};for(const q of a.pcs)if(q.k==='p'||q.k==='gk')P[q.id]=[q.x,q.y];const h=xHit(a,P,[p.x,p.y]);if(h){p.h=h;XE.msg=xLab(a,h)+' har bollen.';XE.ok=true}}
      else for(const b of a.pcs)if(b.k==='ball'&&b.h===p.id){b.x=p.x;b.y=p.y}
      XE.hist.push(dg.snap);XE.fut=[];XE.e.anim=xNorm(a);XE.dirty=true;xRefresh()}
  };
  svg.ondblclick=ev=>{const hd=ev.target.closest('.hd');if(hd&&hd.dataset.h==='via'&&XE.k>=0){const m=e.anim.steps[XE.k].mv.find(x=>x.p===XE.sel&&x.via);if(m)xMut(()=>delete m.via,'Rak väg.')}};
  document.onkeydown=ev=>{if(!XE||location.hash!=='#ovning-edit')return;const tg=ev.target.tagName;if(tg==='INPUT'||tg==='TEXTAREA'||tg==='SELECT')return;
    if((ev.metaKey||ev.ctrlKey)&&ev.key.toLowerCase()==='z'){ev.preventDefault();ev.shiftKey?xRedo():xUndo();return}
    if((ev.key==='Delete'||ev.key==='Backspace')&&XE.sel){ev.preventDefault();if(XE.k<0)xDelPiece(XE.sel);else{const s=e.anim.steps[XE.k];if(s.mv.some(m=>m.p===XE.sel))xMut(()=>{s.mv=s.mv.filter(m=>m.p!==XE.sel)},'Rörelsen borttagen.')}}};
}
function xAddMove(m){
  const a=XE.e.anim,s=a.steps[XE.k];m.id=xid('m');
  if(m.t==='pass'||m.t==='shot'){const S=XE.sim.st[XE.k];if(!Object.values(S.B).some(v=>v.h===m.p))return xMsg(xLab(a,m.p)+' har ingen boll i början av rörelse '+(XE.k+1)+'.')}
  xMut(()=>{
    if(m.t==='pass'||m.t==='shot')s.mv=s.mv.filter(x=>!(x.p===m.p&&(x.t==='pass'||x.t==='shot')));
    else s.mv=s.mv.filter(x=>!(x.p===m.p&&!['pass','shot'].includes(x.t)));
    s.mv.push(m);XE.selM=m.id;if(m.t==='pass'||m.t==='shot')XE.tool='run';
  },xMoveTxt(a,m)+'.');
}
function xDelPiece(id){
  const a=XE.e.anim,p=xPc(a,id);if(!p)return;
  xMut(()=>{a.pcs=a.pcs.filter(q=>q.id!==id);for(const b of a.pcs)if(b.k==='ball'&&b.h===id){delete b.h;b.x=p.x;b.y=p.y}for(const s of a.steps)s.mv=s.mv.filter(m=>m.p!==id&&m.to!==id);XE.sel=null},'Borttagen. ⌘Z ångrar.');
}
/* halvplan <-> helplan: halvplanen blir högra planhalvan (mål till höger) */
function xConvert(a,to){
  const H2F=p=>[40-p[1],p[0]],F2H=p=>[clamp(p[1],0,20),clamp(40-p[0],-.8,20.8)],F=to==='full'?H2F:F2H;
  for(const p of a.pcs)[p.x,p.y]=F([p.x,p.y]).map(xr1);
  for(const s of a.steps)for(const m of s.mv){if(Array.isArray(m.to))m.to=F(m.to).map(xr1);if(m.via)m.via=F(m.via).map(xr1)}
  a.court=to;
}
function xEdPlay(){
  if(XE.playing){xStopEd();xRefresh();return}
  const sim=XE.sim;if(!sim.st.length)return;XE.playing=true;XE.tm=XE.k>0?sim.st[XE.k].t0:0;let last=null;
  const tick=ts=>{if(!XE||!XE.playing)return;const dt=last==null?0:Math.min(.1,(ts-last)/1000);last=ts;XE.tm+=dt;
    if(XE.tm>=sim.T+.6){xStopEd();xRefresh();return}const g=$('#xedyn');if(!g){xStopEd();return}g.innerHTML=xFrame(sim,Math.min(XE.tm,sim.T));$('#xhdl').innerHTML='';XE.raf=requestAnimationFrame(tick)};
  const b=$('#xeplay');if(b)b.textContent='❚❚ Stoppa';XE.raf=requestAnimationFrame(tick);
}
async function xSave(){
  const e=XE.e,st=$('#xsvst');e.name=($('#xname').value||'').trim();
  if(!e.name){st.textContent='Ge övningen ett namn först.';$('#xname').focus();return}
  const a=xNorm(clone(e.anim));for(const s of a.steps)s.note=s.note.trim();
  const d={...e.data};for(const k of Object.keys(d)){if(typeof d[k]==='string'){d[k]=d[k].trim();if(!d[k])delete d[k]}}
  if(d.pmin&&d.pmax&&d.pmin>d.pmax)[d.pmin,d.pmax]=[d.pmax,d.pmin];
  st.textContent='Sparar…';$('#xsave').disabled=true;
  try{const id=await rpc('ex_save',{p_team:CUR.id,p_id:XE.isNew?null:e.id,p_name:e.name,p_data:d,p_anim:a,p_draft:!!e.draft});
    XE=null;XB=null;NOTE='Övningen är sparad.';location.hash='#o-'+id}
  catch(er){st.textContent=errMsg(er);const b=$('#xsave');if(b)b.disabled=false}
}

/* ---------- Playbook AI för övningar ---------- */
const XAI_URL=SB_BASE+'/functions/v1/exercise-ai';
const XCN=['röd','blå','gul'];
const xNum=v=>String(Math.round(v*10)/10);
function xRef(a,id){const p=xPc(a,id);return !p?'?':p.k==='gk'?'mv '+(p.lab||'MV'):XCN[p.c|0]+' '+p.lab}
/* övningen som textformatet AI:n läser och skriver (samma som i supabase/functions/exercise-ai) */
function xToText(e){
  const a=e.anim,d=e.data||{},L=[];
  L.push('namn '+(e.name||''),'plan '+(a.court==='full'?'hel':'halv'));
  if(d.desc)L.push('beskrivning '+d.desc.replace(/\n/g,' '));
  if((d.cats||[]).length)L.push('kategorier '+d.cats.join(', '));
  if((d.levels||[]).length)L.push('nivå '+d.levels.join(', '));
  if(d.pmin||d.pmax)L.push('spelare '+(d.pmin||d.pmax)+'-'+(d.pmax||d.pmin));
  if(d.min)L.push('tid '+d.min);
  if(d.equip)L.push('utrustning '+d.equip);
  for(const[k,w]of[['syfte','syfte'],['org','organisation'],['genomf','genomförande'],['coach','coachning'],['vari','variationer']])if(d[k])for(const s of String(d[k]).split('\n'))if(s.trim())L.push(w+' '+s.trim());
  if((d.tags||[]).length)L.push('taggar '+d.tags.join(', '));
  if(e.draft)L.push('utkast ja');
  L.push('pjäser');
  for(const p of a.pcs){if(p.k==='p')L.push(XCN[p.c|0]+' '+(p.lab||'?')+' '+xNum(p.x)+' '+xNum(p.y));else if(p.k==='gk')L.push('mv '+(p.lab||'MV')+' '+xNum(p.x)+' '+xNum(p.y));else if(p.k==='cone')L.push('kon '+xNum(p.x)+' '+xNum(p.y))}
  for(const b of a.pcs)if(b.k==='ball')L.push(b.h?'boll '+xRef(a,b.h):'boll '+xNum(b.x)+' '+xNum(b.y));
  for(const s of a.steps){L.push('## '+(s.note||'').replace(/\n/g,' '));const tp=XTEMPO.find(([v])=>Math.abs(v-s.d)<.01);if(tp&&tp[1]!=='Normalt')L.push('tempo '+tp[1].toLowerCase());
    for(const m of s.mv){const R=xRef(a,m.p);if(m.t==='pass')L.push(R+' pass '+xRef(a,m.to));else if(m.t==='shot')L.push(R+' skott');else L.push(R+' '+({run:'spring',dribble:'studs',screen:'spärr'})[m.t]+' '+xNum(m.to[0])+' '+xNum(m.to[1])+(m.via?' via '+xNum(m.via[0])+' '+xNum(m.via[1]):''))}}
  return L.join('\n');
}
function xAiUI(){
  const el=$('#xai');if(!el)return;
  if(ROLE!=='coach'){el.innerHTML='';return}
  const q=XE.aiQ||'';
  el.innerHTML=`<div class="aitop"><div class="ai"><textarea id="xaiq" placeholder="Beskriv övningen med egna ord – t.ex. ”skott i två led från nio meter, alla med boll, byt led efter skott” eller ”Barcakontring 3 mot 2”. Finns det redan en övning kan du be om ändringar: ”lägg till en passare i mitten”.">${esc(q)}</textarea><button class="btn pri" id="xaig">Skapa med AI</button></div>
  <div class="aist${XE.aiErr?' err':''}" id="xaist">${esc(XE.aiMsg||'Playbook AI bygger hela övningen – plan, uppställning, rörelser och texter. Ångra tar tillbaka det som var.')}</div></div>`;
  const ta=$('#xaiq');ta.oninput=()=>{XE.aiQ=ta.value};
  ta.onkeydown=ev=>{if(ev.key==='Enter'&&(ev.metaKey||ev.ctrlKey)){ev.preventDefault();xInterpret()}};
  $('#xaig').onclick=xInterpret;
  if(XE.aiBusy)$('#xaig').disabled=true;
}
function xAiSet(m,err){if(!XE)return;XE.aiMsg=m;XE.aiErr=!!err;const s=$('#xaist');if(s){s.textContent=m;s.className='aist'+(err?' err':'')}}
async function xInterpret(){
  const me=XE,q=(($('#xaiq')||{}).value||'').trim();if(!q){xAiSet('Skriv först vad övningen ska innehålla.',true);return}if(me.aiBusy)return;
  me.aiBusy=true;$('#xaig').disabled=true;const t0=Date.now(),iv=setInterval(()=>xAiSet('Bygger övningen … '+Math.round((Date.now()-t0)/1000)+' s (brukar ta 20–60 s)'),500);
  const e=me.e,empty=!e.anim.pcs.length&&!e.name.trim();
  try{
    const tk=await token();
    const r=await fetch(XAI_URL,{method:'POST',headers:{apikey:SB_KEY,'Content-Type':'application/json',...(tk?{Authorization:'Bearer '+tk}:{})},body:JSON.stringify({team_id:CUR.id,prompt:q,current:empty?null:xToText(e),glossary:DATA.glossary||''})});
    const j=await r.json().catch(()=>({}));
    if(!r.ok||j.error)throw new Error(aiErr(j.error,j.detail));
    if(XE!==me)return;
    const x=j.exercise||{};if(!x.anim||!(x.anim.pcs||[]).length)throw new Error('AI:ns svar gick inte att läsa – försök beskriva övningen lite tydligare.');
    clearInterval(iv);
    xStopEd();me.hist.push(xSnap());me.fut=[];
    e.name=x.name||e.name;e.data={cats:[],levels:[],tags:[],...(x.data||{})};e.anim=xNorm(x.anim);e.draft=true;
    me.k=-1;me.sel=null;me.selM=null;me.tool='sel';me.dirty=true;me.msg='Övningen är inlagd som UTKAST – kontrollera den och spara. Ångra tar tillbaka det som var.';me.ok=true;
    me.aiMsg='Klart på '+Math.round((Date.now()-t0)/1000)+' s. '+(j.summary||'');me.aiErr=false;me.aiBusy=false;
    xRenderEditor();xEdPlay();
  }catch(er){if(XE===me)xAiSet(er.message||String(er),true)}
  finally{clearInterval(iv);me.aiBusy=false;const b=$('#xaig');if(b)b.disabled=false}
}
