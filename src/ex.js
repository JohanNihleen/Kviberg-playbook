
/* ================= ÖVNINGAR: motor, bank, visning, editor, utskrift =================
   anim v2 = {v:2, court:'half'|'full', pcs:[{id,k:'p'|'gk'|'cone'|'ball',c,lab,at,h}], markers:[{t,note}], clips:[{id,p,t,s,d,to,via}]}
   Rutor (1 m) som i kombinationerna: bokstav A–T över bredden, siffra = meter från målet.
   Halvplan: mål överst, rad 1–20 (x 0–20, y 0–20). Helplan: mål vänster/höger, rad 1–40 från vänstra målet (x 0–40, y 0–20).
   Klipp: run/dribble/screen (to=ruta, via=ruta böjer vägen, s=start, d=längd), pass (to=mottagarens id, d=flygtid), shot (mot närmaste mål).
   En spelares rörelser ligger efter varandra. Bollar följer hållaren; en spelare vars rörelse slutar nära en fri boll tar upp den.
   Markörer delar in övningen i rörelser med text. Gamla övningar (v1 med steps) konverteras i xNorm. */
const XCAT=['Uppvärmning','Passning och fångst','Skott','Finter och 1 mot 1','Anfallsspel','Försvarsspel','Kontring och omställning','Målvakt','Fys och koordination','Lek'];
const XLEV=['Ungdom ≤12','Ungdom 13–16','Junior/senior','Alla'];
const XCOL=[['#c8102e','#fff','Röd'],['#1f5fbf','#fff','Blå'],['#f2c200','#111','Gul']];
const XGK='#1e9e58';
const XT={run:'Spring',dribble:'Studs',screen:'Spärr',pass:'Passa',shot:'Skott'};
const XMOVES=['run','dribble','screen'];
const XSPEED={run:5,dribble:4,screen:3};
const XTEMPO=[[2.2,'Lugnt'],[1.5,'Normalt'],[1,'Snabbt']];
const XPASS0=.4;
const XCOLS='ABCDEFGHIJKLMNOPQRST';
const xW=a=>a.court==='full'?40:20;
const xRows=a=>a.court==='full'?40:20;
const xVB=a=>a.court==='full'?'-1.6 -1.4 43.2 22.8':'-1.4 -1.5 22.8 22.6';
const xVBn=a=>xVB(a).split(' ').map(Number);
const xr1=v=>Math.round(v*10)/10;
let XID=0;const xid=p=>p+(Date.now()%1e6).toString(36)+(XID++).toString(36);
/* ruta <-> meter */
function xXY(a,c){const m=/^([A-T])(\d{1,2})$/.exec(String(c||'').toUpperCase());if(!m)return null;const i=XCOLS.indexOf(m[1]),r=+m[2];if(r<1||r>xRows(a))return null;return a.court==='full'?[r-.5,i+.5]:[i+.5,r-.5]}
function xCell(a,p){const full=a.court==='full',u=full?p[1]:p[0],v=full?p[0]:p[1];return XCOLS[clamp(Math.floor(u),0,19)]+clamp(Math.floor(v)+1,1,xRows(a))}
function xBlank(court){return{v:2,court:court||'half',pcs:[],markers:[{t:0,note:''}],clips:[]}}
const xNum0=v=>typeof v==='number'&&isFinite(v);
function xNorm(a){
  a=a&&typeof a==='object'?a:{};
  const o={v:2,court:a.court==='full'?'full':'half',pcs:[],markers:[],clips:[]},v1=a.v!==2&&Array.isArray(a.steps),seen=new Set();
  const cellOf=xy=>Array.isArray(xy)&&xNum0(+xy[0])&&xNum0(+xy[1])?xCell(o,[+xy[0],+xy[1]]):null;
  for(const p of(Array.isArray(a.pcs)?a.pcs:[]).slice(0,80)){
    if(!p||!['p','gk','cone','ball'].includes(p.k))continue;
    const at=p.at&&xXY(o,p.at)?String(p.at).toUpperCase():xNum0(p.x)&&xNum0(p.y)?cellOf([p.x,p.y]):null;if(!at)continue;
    const q={id:p.id&&!seen.has(String(p.id))?String(p.id):xid(p.k[0]),k:p.k,at};seen.add(q.id);
    if(p.k==='p')q.c=clamp(p.c|0,0,2);
    if(p.k==='p'||p.k==='gk')q.lab=String(p.lab??'').slice(0,3);
    if(p.k==='ball'&&p.h)q.h=String(p.h);
    o.pcs.push(q);
  }
  const pl=new Set(o.pcs.filter(p=>p.k==='p'||p.k==='gk').map(p=>p.id));
  for(const b of o.pcs)if(b.k==='ball'&&b.h){if(!pl.has(b.h))delete b.h;else b.at=o.pcs.find(p=>p.id===b.h).at}
  for(const p of o.pcs)[p.x,p.y]=xXY(o,p.at);
  let src=[];
  if(v1){let T=0;
    for(const s of a.steps.slice(0,40)){const d=clamp(+(s&&s.d)||1.5,.6,4);o.markers.push({t:r2(T),note:String(s&&s.note||'').slice(0,600)});
      for(const m of(Array.isArray(s&&s.mv)?s.mv:[])){if(!m)continue;const c={id:m.id,p:m.p,t:m.t};
        if(m.t==='pass'||m.t==='shot'){c.s=T+XPASS0*d;c.d=(1-XPASS0)*d;if(m.t==='pass')c.to=m.to}
        else{c.s=T;c.d=d;c.to=cellOf(m.to);if(m.via)c.via=cellOf(m.via)}
        src.push(c)}
      T+=d}
  }else{src=Array.isArray(a.clips)?a.clips:[];for(const m of(Array.isArray(a.markers)?a.markers:[]).slice(0,60))if(m&&xNum0(+m.t))o.markers.push({t:r2(clamp(+m.t,0,120)),note:String(m.note||'').slice(0,600)})}
  const cs=new Set();
  for(const m of src.slice(0,400)){
    if(!m||!XT[m.t]||!pl.has(m.p))continue;
    const c={id:m.id&&!cs.has(String(m.id))?String(m.id):xid('m'),p:m.p,t:m.t,s:r2(clamp(+m.s||0,0,120)),d:r2(clamp(+m.d||(m.t==='shot'?.4:m.t==='pass'?.5:1),.15,10))};cs.add(c.id);
    if(m.t==='pass'){if(!pl.has(m.to)||m.to===m.p)continue;c.to=m.to}
    else if(m.t!=='shot'){if(!xXY(o,m.to))continue;c.to=String(m.to).toUpperCase();if(m.via&&xXY(o,m.via)&&String(m.via).toUpperCase()!==c.to)c.via=String(m.via).toUpperCase()}
    o.clips.push(c);
  }
  /* en spelares rörelser får inte överlappa: senare rörelser skjuts fram */
  for(const id of pl){let end=0;for(const c of o.clips.filter(c=>c.p===id&&XMOVES.includes(c.t)).sort((x,y)=>x.s-y.s)){if(c.s<end)c.s=r2(end);end=c.s+c.d}}
  o.markers.sort((x,y)=>x.t-y.t);
  if(!o.markers.length)o.markers.push({t:0,note:''});
  o.markers[0].t=0;
  return o;
}
const xPc=(a,id)=>a.pcs.find(p=>p.id===id);
const xLab=(a,id)=>{const p=xPc(a,id);return p?(p.lab||(p.k==='gk'?'MV':'?')):'?'};
/* namn i text: färg + nummer när övningen har flera färger */
function xNm(a,id){const p=xPc(a,id);if(!p)return'?';if(p.k==='gk')return p.lab||'MV';const many=new Set(a.pcs.filter(q=>q.k==='p').map(q=>q.c|0)).size>1;return many?XCOL[p.c|0][2]+' '+(p.lab||'?'):p.lab||'?'}
const xName=(a,id)=>{const p=xPc(a,id);return !p?'?':p.k==='gk'?'Målvakt '+(p.lab||'MV'):XCOL[p.c|0][2]+' '+(p.lab||'?')};
const xGoal=(a,P)=>a.court==='full'?(P&&P[0]<20?[-.45,10]:[40.45,10]):[10,-.45];

/* ---------- motor ---------- */
function xSim(a){
  const S={a,P0:{},segs:{},cs:{},warn:{},bl:{}};let T=1;
  for(const p of a.pcs)if(p.k!=='ball')S.P0[p.id]=[p.x,p.y];
  for(const id in S.P0){let A=S.P0[id],end=0;const L=[];
    for(const c of a.clips.filter(c=>c.p===id&&XMOVES.includes(c.t)).sort((x,y)=>x.s-y.s)){
      const B=xXY(a,c.to);if(!B){S.warn[c.id]='Okänd ruta';continue}
      const s=Math.max(c.s,end),g={c,s,e:s+c.d,A,B,V:c.via?xXY(a,c.via):null};L.push(g);S.cs[c.id]=g;A=B;end=g.e}
    S.segs[id]=L;T=Math.max(T,end)}
  /* bollar: händelser i tidsordning */
  const B={},evs=[],set=(k,v)=>{B[k]=v;S.bl[k].push(v)};
  for(const b of a.pcs)if(b.k==='ball'){B[b.id]=b.h&&S.P0[b.h]?{t:0,h:b.h}:{t:0,xy:[b.x,b.y]};S.bl[b.id]=[B[b.id]]}
  for(const c of a.clips)if(c.t==='pass'||c.t==='shot'){evs.push({t:c.s,k:1,c});T=Math.max(T,c.s+c.d)}
  for(const id in S.segs)for(const g of S.segs[id])evs.push({t:g.e,k:0,id});
  evs.sort((x,y)=>x.t-y.t||x.k-y.k);
  for(const ev of evs){
    if(ev.k===0){const q=xPos(S,ev.id,ev.t);for(const k in B){const v=B[k];if(v.xy&&!v.goal&&v.t<=ev.t+1e-6&&Math.hypot(q[0]-v.xy[0],q[1]-v.xy[1])<=1.1){set(k,{t:ev.t,h:ev.id});break}}continue}
    const c=ev.c,k=Object.keys(B).find(k=>B[k].h===c.p&&B[k].t<=c.s+1e-6);
    if(!k){S.warn[c.id]=xNm(a,c.p)+' har ingen boll här';continue}
    if(c.t==='pass'){if(!S.P0[c.to]){S.warn[c.id]='Ogiltig mottagare';continue}set(k,{t:c.s,fly:c});set(k,{t:c.s+c.d,h:c.to})}
    else{const g=xGoal(a,xPos(S,c.p,c.s));set(k,{t:c.s,fly:c,goal:g});set(k,{t:c.s+c.d,xy:g,goal:1})}
  }
  const M=[...a.markers].sort((x,y)=>x.t-y.t);if(!M.length)M.push({t:0,note:''});
  T=Math.max(T,M[M.length-1].t+1);S.T=r2(T);
  S.st=M.map((m,i)=>({t0:m.t,d:Math.max(.01,(i<M.length-1?M[i+1].t:S.T)-m.t),note:m.note,cl:[]}));
  for(const c of a.clips){const g=S.cs[c.id],k=xStep(S,g?g.s:c.s);if(k>=0)S.st[k].cl.push(c)}
  for(const s of S.st)s.cl.sort((x,y)=>x.s-y.s);
  return S;
}
function xStep(sim,tm){if(!sim.st||!sim.st.length)return -1;for(let i=sim.st.length-1;i>=0;i--)if(tm>=sim.st[i].t0-1e-6)return i;return 0}
function xPos(sim,id,tm){const L=sim.segs[id];let P=sim.P0[id];if(!L)return P||null;for(const g of L){if(tm<g.s)return P;if(tm<g.e)return bez(g.A,g.V,g.B,ease((tm-g.s)/(g.e-g.s)));P=g.B}return P}
const xSeg=(sim,id,tm)=>(sim.segs[id]||[]).find(g=>g.s<=tm&&tm<g.e);
const xOff=p=>[p[0]+.48,p[1]+.38];
function xBallSt(L,tm){let v=L[0];for(const x of L){if(x.t<=tm+1e-6)v=x;else break}return v}
function xHolds(sim,id,tm){for(const k in sim.bl){const v=xBallSt(sim.bl[k],tm);if(v.h===id)return k}return null}
function xBalls(sim,tm){
  const out=[];
  for(const k in sim.bl){const v=xBallSt(sim.bl[k],tm);
    if(v.fly){const c=v.fly,w=clamp((tm-c.s)/c.d),A=xOff(xPos(sim,c.p,c.s)),Bx=c.t==='pass'?xOff(xPos(sim,c.to,c.s+c.d)):v.goal;out.push({xy:lerp(A,Bx,w),s:1+.45*Math.sin(Math.PI*w),b:k});continue}
    if(v.h){let s=1;const g=xSeg(sim,v.h,tm);if(g&&g.c.t==='dribble')s=.72+.28*Math.abs(Math.cos((tm-g.s)*Math.PI*4.4));out.push({xy:xOff(xPos(sim,v.h,tm)),s,b:k});continue}
    out.push(v.goal?{xy:v.xy,s:.8,g:1,b:k}:{xy:v.xy,s:1,b:k});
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
/* rutnät med rutnamn (samma som kombinationerna) */
function xGrid(a){
  const full=a.court==='full',W=xW(a);let gl='',g5='',lab='';
  for(let i=1;i<W;i++){const d=`M${i} 0V20`;if(i%5)gl+=d;else g5+=d}
  for(let i=1;i<20;i++){const d=`M0 ${i}H${W}`;if(i%5)gl+=d;else g5+=d}
  if(full){for(let i=0;i<20;i++)lab+=`<text x="-1.25" y="${i+.5}" class="xlb">${XCOLS[i]}</text>`;for(let r=1;r<=40;r++)lab+=`<text x="${r-.5}" y="20.75" class="xlb">${r}</text>`}
  else{for(let i=0;i<20;i++)lab+=`<text x="${i+.5}" y="20.75" class="xlb">${XCOLS[i]}</text>`;for(let r=1;r<=20;r++)lab+=`<text x="-.7" y="${r-.5}" class="xlb">${r}</text>`}
  return `<g class="vgrid"><path d="${gl}" stroke="#fff" stroke-opacity=".16" stroke-width=".035"/><path d="${g5}" stroke="#fff" stroke-opacity=".26" stroke-width=".05"/>${lab}</g>`;
}
function xCourt(a,mini){
  const st='<style>.xl{font:700 .5px "Barlow Condensed",sans-serif;text-anchor:middle;dominant-baseline:central;pointer-events:none}.xlb{font:600 .5px Barlow,sans-serif;fill:#fff;fill-opacity:.8;text-anchor:middle;dominant-baseline:central;pointer-events:none}.hd{cursor:grab}</style>';
  const g=mini?'':xGrid(a);
  if(a.court==='full')return st+`<rect x="-1.6" y="-1.4" width="43.2" height="22.8" fill="#3383b4"/><rect width="40" height="20" fill="url(#floor)"/>${g}
<g transform="matrix(0 1 1 0 0 0)">${xHalfLines(!mini)}</g><g transform="matrix(0 1 -1 0 40 0)">${xHalfLines(!mini)}</g>
<path d="M20 0V20" stroke="#fff" stroke-width=".12"/><circle cx="20" cy="10" r=".12" fill="#fff"/><rect width="40" height="20" fill="none" stroke="#fff" stroke-width=".12"/>`;
  return st+`<rect x="-1.4" y="-1.5" width="22.8" height="22.6" fill="#3383b4"/><rect width="20" height="20" fill="url(#floor)"/>${g}${xHalfLines(!mini)}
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
function xArrow(sim,c,o={}){
  const op=o.dim?' opacity=".22"':'',k=o.sel?1.6:1;
  if(c.t==='pass'||c.t==='shot'){
    const A=xOff(xPos(sim,c.p,c.s)),B=c.t==='pass'?xOff(xPos(sim,c.to,c.s+c.d)):xGoal(sim.a,xPos(sim,c.p,c.s));
    const E=trimEnd([A,B],.3);if(!E)return'';
    return `<path d="M${f(E[0])}L${f(E[1])}" stroke="#fff" stroke-width="${(c.t==='shot'?.15:.1)*k}" marker-end="url(#ar-b)"${op}/>`;
  }
  const g=sim.cs[c.id];if(!g)return'';const pts=[];for(let i=0;i<=24;i++)pts.push(bez(g.A,g.V,g.B,i/24));
  const tr=trimEnd(pts,.68);if(!tr)return'';const d='M'+tr.map(f).join('L'),col='#0f1e2b';
  let s=c.t==='dribble'?`<path d="${d}" fill="none" stroke="${col}" stroke-width="${.11*k}" stroke-dasharray=".05 .2" stroke-linecap="round" marker-end="url(#ar-t)"${op}/>`
    :c.t==='screen'?`<path d="${d}" fill="none" stroke="${col}" stroke-width="${.1*k}"${op}/>`
    :`<path d="${d}" fill="none" stroke="${col}" stroke-width="${.1*k}" stroke-dasharray=".32 .2" marker-end="url(#ar-t)"${op}/>`;
  if(c.t==='screen'){const B=pts[pts.length-1],P2=pts[pts.length-3];let dx=B[0]-P2[0],dy=B[1]-P2[1];const L=Math.hypot(dx,dy)||1;dx/=L;dy/=L;const q=[B[0]-dx*.68,B[1]-dy*.68];s+=`<path d="M${f([q[0]-dy*.6,q[1]+dx*.6])}L${f([q[0]+dy*.6,q[1]-dx*.6])}" stroke="${col}" stroke-width=".2" stroke-linecap="round"${op}/>`}
  return s;
}
/* en bildruta: pilar för rörelsen (markören) som pågår, spelare/koner, bollar */
function xFrame(sim,tm,o={}){
  const a=sim.a,i=xStep(sim,tm);let s='';
  if(!o.noArrows){const L=i>=0?sim.st[i].cl.slice():[];if(o.selC){const c=a.clips.find(c=>c.id===o.selC);if(c&&!L.includes(c))L.push(c)}
    let ar='';for(const c of L)if(!sim.warn[c.id])ar+=xArrow(sim,c,{dim:o.role&&c.p!==o.role&&c.to!==o.role,sel:o.selC===c.id});if(ar)s+=`<g class="pa">${ar}</g>`}
  const ps=a.pcs.filter(p=>p.k!=='ball').sort((x,y)=>(x.k==='cone'?0:1)-(y.k==='cone'?0:1)||(x.id===o.role)-(y.id===o.role));
  for(const p of ps)s+=xPieceSVG(p,xPos(sim,p.id,tm),{dim:o.role&&p.id!==o.role&&p.k!=='cone',hi:o.role===p.id,sel:o.sel===p.id});
  for(const b of xBalls(sim,tm))s+=xBallSVG(b);
  return s;
}
/* stillbild av en rörelse (läget vid markören + rörelsens pilar) – kort och utskrift */
function xStill(a,k,cls){
  const sim=xSim(a),tm=k<0||!sim.st.length?0:sim.st[Math.min(k,sim.st.length-1)].t0;
  return `<svg viewBox="${xVB(a)}"${cls?` class="${cls}"`:''} aria-hidden="true">${xCourt(a,true)}${xFrame(sim,tm,{noArrows:k<0})}</svg>`;
}
/* förhandsbild som rör sig (se thInit) */
function xThumb(a){
  const sim=xSim(a),k=thReg({T:sim.T,fr:tm=>xFrame(sim,tm,{noArrows:true})});
  return `<svg viewBox="${xVB(a)}" data-th="${k}" aria-hidden="true">${xCourt(a,true)}<g class="thf">${xFrame(sim,0,{noArrows:true})}</g></svg>`;
}
function xEquip(a){
  const n=k=>a.pcs.filter(p=>p.k===k).length,cols=new Set(a.pcs.filter(p=>p.k==='p').map(p=>p.c|0)).size,o=[];
  const b=n('ball'),c=n('cone'),g=n('gk');
  if(b)o.push(b+(b===1?' boll':' bollar'));if(c)o.push(c+(c===1?' kon':' koner'));if(cols>1)o.push('västar i '+cols+' färger');if(g)o.push(g===1?'1 målvakt':g+' målvakter');
  return o.join(' · ');
}
function xClipTxt(a,c){const L=xNm(a,c.p);return c.t==='pass'?L+' passar '+xNm(a,c.to):c.t==='shot'?L+' skjuter':L+' '+(c.t==='dribble'?'studsar till ':c.t==='screen'?'spärrar på ':'springer till ')+c.to}
const xMoveTxt=xClipTxt;
function xClipLab(a,c){return c.t==='pass'?'→ '+xNm(a,c.to):c.t==='shot'?'Skott':XT[c.t]+' '+c.to+(c.via?' ⌒':'')}
/* spegling: bokstaven vänds (A↔T) på både halv- och helplan */
function xMirror(a0){
  const a=clone(a0),fl=c=>c?XCOLS[19-XCOLS.indexOf(c[0])]+c.slice(1):c;
  for(const p of a.pcs){p.at=fl(p.at);[p.x,p.y]=xXY(a,p.at);if(MIRP[p.lab])p.lab=MIRP[p.lab]}
  for(const c of a.clips)if(XMOVES.includes(c.t)){c.to=fl(c.to);if(c.via)c.via=fl(c.via)}
  return a;
}
/* spelarna i tidslinjen: färg för färg, målvakter sist */
function xLanes(a){return a.pcs.filter(p=>p.k==='p'||p.k==='gk').sort((x,y)=>(x.k==='gk')-(y.k==='gk')||(x.c|0)-(y.c|0)||String(x.lab).localeCompare(String(y.lab),'sv',{numeric:true}))}
const xSw=p=>`<i class="xdot${p.k==='gk'?' sq':''}" style="background:${p.k==='gk'?XGK:XCOL[p.c|0][0]}"></i>`;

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
  return `<a class="card xcard" href="#o-${esc(e.id)}"><div class="cimg xcimg">${xThumb(e.anim)}</div><div class="cbody"><h3>${esc(e.name)}</h3><div>${e.draft?'<span class="tag draft">UTKAST – kontrollera</span>':''}${(d.cats||[]).map(c=>`<span class="tag">${esc(c)}</span>`).join('')}${(d.levels||[]).map(c=>`<span class="tag xlev">${esc(c)}</span>`).join('')}</div>${d.desc?`<p>${esc(d.desc)}</p>`:''}<div class="cmeta">${esc([xMeta(e),e.team_name?'Skapad av '+e.team_name:e.club_id?'':'e-Playbook'].filter(Boolean).join(' · '))}</div></div></a>`;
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
/* skrivskyddad tidslinje: en rad per spelare */
function xVtlHTML(a,sim,role){
  const L=xLanes(a);if(!L.length||!a.clips.length)return'';
  const T=sim.T||1,P=v=>(clamp(v/T,0,1)*100).toFixed(3)+'%';
  let ru='';for(let v=0;v<=T+1e-6;v+=.5){const mj=Math.abs(v-Math.round(v))<1e-6;ru+=`<i class="tk${mj?' mj':''}" style="left:${P(v)}">${mj?`<span>${v}</span>`:''}</i>`}
  let ml='';if(sim.st.length>1)sim.st.forEach((s,i)=>{ru+=`<div class="mk" style="left:${P(s.t0)}" title="Rörelse ${i+1}${s.note?': '+esc(s.note):''}">${i+1}</div>`;if(i)ml+=`<i class="ml" style="left:${P(s.t0)}"></i>`});
  const clip=c=>{const g=sim.cs[c.id],s=g?g.s:c.s;return `<div class="clip k-${c.t}" style="left:${P(s)};width:max(18px,${P(c.d)})" title="${esc(xClipTxt(a,c)+' · '+fmt(s)+'–'+fmt(s+c.d)+' s')}">${esc(xClipLab(a,c))}</div>`};
  return `<div class="tlbar"><b>Tidslinje</b><span class="muted">En rad per spelare – klicka för att hoppa i tiden</span></div>
  <div class="tlgrid"><div class="tlnames"><div class="rul"></div>${L.map(p=>`<div class="${role===p.id?'sel':''}" title="${esc(xName(a,p.id))}">${xSw(p)}${esc(p.lab||(p.k==='gk'?'MV':'?'))}</div>`).join('')}</div>
  <div class="tlsc"><div class="tltracks" id="xvtr"><div class="ruler">${ru}</div>${L.map(p=>`<div class="lane${role===p.id?' sel':''}">${a.clips.filter(c=>c.p===p.id&&!sim.warn[c.id]).map(clip).join('')}</div>`).join('')}${ml}<div class="ph" id="xvph" style="left:0%"></div></div></div></div>`;
}
function xBindVtl(){
  const el=$('#xvtl');if(!el||!XV)return;el.innerHTML=xVtlHTML(XV.a,XV.sim,XV.role);el.hidden=!el.innerHTML;
  const tr=$('#xvtr');if(!tr)return;
  const seek=ev=>{const r=tr.getBoundingClientRect();XV.playing=false;XV.until=null;XV.tm=r2(clamp((ev.clientX-r.left)/r.width)*XV.sim.T);xDraw()};
  tr.addEventListener('pointerdown',ev=>{seek(ev);tr.setPointerCapture(ev.pointerId);tr.onpointermove=seek});
  tr.addEventListener('pointerup',()=>{tr.onpointermove=null});
}
function xView(e,preview){
  xLeave();
  const d=e.data,a0=e.anim,mir=ls.get('kv-xmir-'+e.id)==='1'&&!preview,a=mir?xMirror(a0):a0,sim=xSim(a);
  const roles=xLanes(a);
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
  <div class="roles"><h3>Sida</h3><div class="chips"><button class="chip" id="xmir" aria-pressed="${mir}">⇋ Spegla</button><button class="chip" data-vis="grid" aria-pressed="${VIS.grid}">▦ Rutnät</button><button class="chip" data-vis="path" aria-pressed="${VIS.path}">↗ Banor</button></div></div>
  ${roles.length?`<div class="roles"><h3>Jag är</h3><div class="chips" id="xrch"><button class="chip" data-r="" aria-pressed="${!role}">Alla</button>${roles.map(p=>`<button class="chip me" data-r="${esc(p.id)}" aria-pressed="${role===p.id}">${xSw(p)}${esc(p.lab||(p.k==='gk'?'MV':'?'))}</button>`).join('')}</div></div>`:''}
  <div class="vctl"><div class="scrub" id="xscrub" role="slider" aria-label="Tid" tabindex="0"><div class="segs">${sim.st.map((s,i)=>`<div style="flex:${s.d}" title="Rörelse ${i+1}"><b></b></div>`).join('')}</div><i id="xknob"></i></div>
  <div class="ctrl"><button class="ib" id="xrs" aria-label="Börja om">↺</button><button class="ib" id="xpv" aria-label="Föregående rörelse">‹</button><button class="pb" id="xpp" aria-label="Spela">▶</button><button class="ib" id="xnx" aria-label="Nästa rörelse">›</button><span class="stepno" id="xsn"></span>
  <div class="sp">${SPEEDS.map(v=>`<button data-xsp="${v}" aria-pressed="${v===1}" title="${v<1?'Slow motion ':''}${String(v).replace('.',',')}×">${spLab(v)}</button>`).join('')}</div></div></div></div></div>
  <div class="tv"><div class="stage"><div class="courtwrap" id="xcw"><svg id="xcv" viewBox="${xVB(a)}" role="img" aria-label="${a.court==='full'?'Helplan':'Halvplan'} med övningen">${xCourt(a)}<g id="xdyn"></g></svg>
  <div class="zoomc" title="Zooma planen"><span aria-hidden="true">−</span><input type="range" class="zr" id="xzr" min="1" max="3" step="0.05" value="1" aria-label="Zooma planen"><span aria-hidden="true">+</span></div><button class="fsb" id="xfsb" type="button" aria-label="Visa planen i helskärm" title="Helskärm">${FSICON}</button></div></div>
  <aside class="side"><ol class="tl" id="xtl"></ol>
  ${XTXT.filter(([k])=>d[k]).map(([k,l])=>`<section class="xsec"><h3>${l}</h3><p>${esc(d[k])}</p></section>`).join('')}</aside></div>
  <div class="tlwrap vtl" id="xvtl"></div>
  ${preview?'':'<section class="panel tvid" id="xvid" hidden></section>'}</div></main>`;
  bindHeader();
  if(preview)$('#xbk').onclick=()=>{xLeave();xRenderEditor()};
  const ed=$('#xed');if(ed)ed.onclick=()=>xOpenEditor(clone(e),false);
  const cp=$('#xcp');if(cp)cp.onclick=()=>{const x=clone(e);x.id=null;x.name=(x.name+' (kopia)').slice(0,80);x.can_edit=true;xOpenEditor(x,true)};
  const dl=$('#xdel');if(dl)dl.onclick=async()=>{if(!dl.dataset.c){dl.dataset.c=1;dl.textContent='Säker? Ta bort';return}
    try{await rpc('ex_delete',{p_team:CUR.id,p_id:e.id});if(XB)XB.exercises=XB.exercises.filter(x=>x.id!==e.id);NOTE='Övningen är borttagen.';location.hash='#ovningar'}catch(er){dl.textContent='Ta bort';delete dl.dataset.c;alert(errMsg(er))}};
  $('#xpr').onclick=()=>xPrint([e]);
  $('#xmir').onclick=()=>{ls.set('kv-xmir-'+e.id,mir?'0':'1');xView(e,preview)};
  root.querySelectorAll('#xrch [data-r]').forEach(b=>b.onclick=()=>{XV.role=b.dataset.r||null;ls.set('kv-xme-'+e.id,XV.role||'');root.querySelectorAll('#xrch [data-r]').forEach(x=>x.setAttribute('aria-pressed',x===b));xBindVtl();xDraw(true)});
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
  xBindVtl();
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
  const ph=$('#xvph');if(ph)ph.style.left=(T?clamp(tm/T)*100:0)+'%';
  const sn=$('#xsn');if(sn)sn.textContent=sim.st.length>1?'Rörelse '+(k+1)+' av '+sim.st.length:'';
  if(full||XV.lastK!==k){XV.lastK=k;const tl=$('#xtl');if(tl)tl.innerHTML=sim.st.map((S,i)=>{const mv=S.cl.filter(c=>!sim.warn[c.id]),mine=XV.role?mv.filter(c=>c.p===XV.role||c.to===XV.role):mv,tx=mine.map(c=>xClipTxt(XV.a,c)).join(', ');
    return `<li class="${i===k?'on':''}"><button data-k="${i}"><span class="n">${i+1}</span><span><span class="a${mine.length?'':' idle'}">${esc(S.note||(mine.length?tx:XV.role?'Du står kvar':'Ingen rörelse'))}</span>${S.note&&mine.length?`<span class="s">${esc(tx)}</span>`:''}</span></button></li>`}).join('')}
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
  const d=e.data,a=e.anim,sim=xSim(a),n=sim.st.length;
  const imgs=`<div class="xpimgs">${sim.st.map((S,i)=>`<figure>${xStill(a,i)}<figcaption><b>${n>1?i+1+'. ':''}</b>${esc(S.note||S.cl.filter(c=>!sim.warn[c.id]).map(c=>xClipTxt(a,c)).join(', '))}</figcaption></figure>`).join('')}</div>`;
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

/* ---------- editor: uppställning + tidslinje med en rad per spelare ---------- */
const XPAD=14;
function xOpenEditor(e,isNew){
  xLeave();e=clone(e);e.anim=xNorm(e.anim);e.data=e.data||{};for(const k of['cats','levels','tags'])if(!Array.isArray(e.data[k]))e.data[k]=[];
  XE={e,isNew,tab:null,mode:isNew||!e.anim.pcs.length?'setup':'move',tool:'sel',col:0,sel:null,selC:null,selM:null,pop:null,arm:null,hist:[],fut:[],msg:'',ok:false,time:0,playing:false,raf:0,speed:1,pxs:null,z:1,cx:null,cy:null,noPan:true};
  location.hash==='#ovning-edit'?xRenderEditor():(location.hash='#ovning-edit');
}
const xSnap=()=>JSON.stringify({n:XE.e.name,d:XE.e.data,a:XE.e.anim,r:XE.e.draft});
function xHist(s){XE.hist.push(s);if(XE.hist.length>150)XE.hist.shift();XE.fut=[];XE.dirty=true}
function xMut(fn,msg,ok=true){xHist(xSnap());fn();XE.e.anim=xNorm(XE.e.anim);if(msg!==undefined){XE.msg=msg;XE.ok=ok}xRefresh()}
function xRestore(s){const o=JSON.parse(s);XE.e.name=o.n;XE.e.data=o.d;XE.e.anim=o.a;XE.e.draft=o.r;XE.selC=null;XE.selM=null;XE.pop=null;XE.arm=null}
function xUndo(){if(!XE.hist.length){xMsg('Inget mer att ångra.');return}XE.fut.push(xSnap());xRestore(XE.hist.pop());XE.msg='Ångrat.';XE.ok=true;xRenderEditor()}
function xRedo(){if(!XE.fut.length)return;XE.hist.push(xSnap());xRestore(XE.fut.pop());XE.msg='Gjort om.';XE.ok=true;xRenderEditor()}
function xMsg(m,ok){XE.msg=m;XE.ok=!!ok;const el=$('#xemsg');if(el){el.textContent=m;el.className='msg'+(ok?' ok':'')}}
function xRenderEditor(){
  if(!XE)return;xStopEd();const e=XE.e;
  root.innerHTML=header()+`<main class="g"><div class="wrap">
  <p class="mob banner">Editorn är byggd för dator – på mobil fungerar den men blir trång.</p>
  <div class="edtop"><div class="names"><span class="muted">${XE.isNew?'Ny övning':'Redigerar övning'}</span><input class="ename" id="xname" value="${esc(e.name)}" aria-label="Övningens namn" placeholder="Namn på övningen" maxlength="80"></div>
  <div class="act2"><button class="btn" id="xundo" title="Ångra (⌘Z)"${XE.hist.length?'':' disabled'}>↶ Ångra</button><button class="btn" id="xcancel">Avbryt</button><button class="btn" id="xprev">Förhandsgranska</button><button class="btn pri" id="xsave">Spara</button></div></div>
  <div class="status" id="xsvst"></div>
  <div id="xai"></div>
  <div class="ed2 edmain"><section>
   <div class="tools" id="xtools"></div>
   <div class="courtwrap" id="xcw"><svg id="xecv" viewBox="${xVB(e.anim)}" data-court="${e.anim.court}" style="cursor:crosshair;touch-action:none">${xCourt(e.anim)}<g id="xedyn"></g><g id="xhdl"></g></svg>
   <div class="zoomc" title="Zooma planen"><span aria-hidden="true">−</span><input type="range" class="zr" min="1" max="3" step="0.05" value="${XE.z}" aria-label="Zooma planen"><span aria-hidden="true">+</span></div>
   <div class="vis"><button data-vis="grid" aria-pressed="${VIS.grid}">▦ Rutnät</button><button data-vis="path" aria-pressed="${VIS.path}" title="Visa eller dölj rörelsebanorna (pilarna)">↗ Banor</button></div><div class="apop" id="xpop" hidden></div></div>
   <div class="edinfo"><span class="msg" id="xemsg"></span><span class="muted" id="xcell">Ruta: –</span></div></section>
  <div class="tlwrap" id="xtlw"></div></div>
  <aside class="edside" id="xside"><div class="ptabs" id="xptabs"></div><div id="xstepp"></div><div id="xform">${xFormHTML()}</div></aside></div></main>`;
  bindHeader();xBindEditor();xZoomBind($('#xecv'),e.anim,XE);if(XE.zapply)XE.zapply();xRefresh();
  if(XE.pxs==null)xFitTL();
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
function xStopEd(){if(XE){if(XE.raf)cancelAnimationFrame(XE.raf);XE.playing=false}}
function xRefresh(){
  if(!XE)return;const a=XE.e.anim;XE.sim=xSim(a);XE.time=r2(clamp(XE.time,0,XE.sim.T));
  const sv=$('#xecv');if(!sv)return;
  if(sv.dataset.court!==a.court){sv.dataset.court=a.court;sv.innerHTML=xCourt(a)+'<g id="xedyn"></g><g id="xhdl"></g>';XE.cx=null;XE.z=1;const zr=sv.parentElement.querySelector('input[type=range]');if(zr)zr.value=1;xZoomBind(sv,a,XE);XE.zapply()}
  if(XE.sel&&!xPc(a,XE.sel))XE.sel=null;
  if(XE.selC&&!a.clips.some(c=>c.id===XE.selC))XE.selC=null;
  if(XE.selM!=null&&!a.markers[XE.selM])XE.selM=null;
  if(XE.pop&&!xPc(a,XE.pop))XE.pop=null;
  if(XE.mode==='setup')XE.tab='setup';else if(!XE.tab||XE.tab==='setup')XE.tab='clip';
  $('#xptabs').innerHTML=[['clip','Klipp'],['meta','Om övningen'],['setup','Uppställning']].map(([v,l])=>`<button data-ptab="${v}" aria-selected="${XE.tab===v}">${l}</button>`).join('');
  $('#xform').hidden=XE.tab!=='meta';$('#xstepp').hidden=XE.tab==='meta';
  xTools();xDrawEd();xPanel();xDrawTL();
  const u=$('#xundo');if(u)u.disabled=!XE.hist.length;
  const eq=$('#xeq');if(eq)eq.textContent='Räknas ut från planen: '+(xEquip(a)||'inget än');
}
function xTools(){
  const el=$('#xtools'),a=XE.e.anim;
  if(XE.mode==='setup'){
    el.innerHTML=`<span class="xtg"><button data-xc="half" aria-pressed="${a.court==='half'}">Halvplan</button><button data-xc="full" aria-pressed="${a.court==='full'}">Helplan</button></span>
    <span class="xtg"><button data-xt="sel" aria-pressed="${XE.tool==='sel'}" title="Dra för att flytta, klicka för att välja">✥ Flytta</button>${XCOL.map((c,i)=>`<button data-xt="p" data-col="${i}" aria-pressed="${XE.tool==='p'&&XE.col===i}" title="Klicka på planen för att ställa ut en ${c[2].toLowerCase()} spelare"><i class="xdot" style="background:${c[0]}"></i>+ Spelare</button>`).join('')}<button data-xt="gk" aria-pressed="${XE.tool==='gk'}"><i class="xdot sq" style="background:${XGK}"></i>+ Målvakt</button><button data-xt="ball" aria-pressed="${XE.tool==='ball'}"><i class="xdot" style="background:#ffd21f"></i>+ Boll</button><button data-xt="cone" aria-pressed="${XE.tool==='cone'}"><i class="xdot tri"></i>+ Kon</button><button data-xt="del" aria-pressed="${XE.tool==='del'}">✕ Ta bort</button></span>${a.pcs.length?'<span class="xtg"><button id="xsetdone">✓ Klar</button></span>':''}`;
    return;
  }
  el.innerHTML=XE.arm?`<span class="xtg"><button id="xdisarm">✕ Avbryt</button></span><span class="muted xtsel">${esc(xName(a,XE.arm.p))}: ${XT[XE.arm.t]}</span>`
    :`<span class="xtg"><button id="xgosetup" title="Flytta, lägg till eller ta bort spelare, bollar och koner">✥ Ändra uppställning</button></span>`;
}
function xHint(){
  const a=XE.e.anim;
  if(XE.mode==='setup'){if(!a.pcs.length&&XE.tool==='sel')return'Välj “+ Spelare” och klicka på planen för att ställa ut spelare. Allt fästs på rutorna.';if(XE.tool==='p')return'Klicka på rutan där spelaren ska stå. Byt namn på spelaren i panelen under planen.';if(XE.tool==='gk')return'Klicka i målet där målvakten ska stå.';if(XE.tool==='ball')return'Klicka på en spelare för att ge bollen – eller på planen för en boll som ligger fritt (t.ex. i en hink).';if(XE.tool==='cone')return'Klicka där konen ska stå.';if(XE.tool==='del')return'Klicka på det som ska bort.';return'Dra spelare, bollar och koner till nya rutor. Släpp en boll på en spelare så har spelaren bollen.'}
  if(XE.arm){const n=xName(a,XE.arm.p);return XE.arm.t==='pass'?'Klicka på spelaren som '+n+' ska passa till (Esc avbryter).':'Klicka på rutan dit '+n+' ska '+(XE.arm.t==='dribble'?'studsa':XE.arm.t==='screen'?'gå och spärra':'springa')+' (Esc avbryter).'}
  if(XE.selC){const c=a.clips.find(x=>x.id===XE.selC);if(c&&XMOVES.includes(c.t))return'Dra den vita ringen för att byta slutruta och romben för att böja vägen. Dra klippet i tidslinjen för att flytta det i tid.';return'Dra klippet i tidslinjen för att flytta det i tid, kanten för att ändra längden.'}
  if(!xLanes(a).length)return'Ställ först ut spelare under Uppställning.';
  return'Klicka på en spelare – eller dubbelklicka i spelarens rad i tidslinjen – och välj vad spelaren gör vid '+fmt(XE.time)+' s.';
}
function xDrawEd(){
  const a=XE.e.anim,sim=XE.sim,setup=XE.mode==='setup';
  $('#xedyn').innerHTML=setup?xFrame(sim,0,{noArrows:true,sel:XE.sel}):xFrame(sim,XE.time,{sel:XE.sel,selC:XE.selC});
  let h='';
  if(!setup&&!XE.playing&&XE.selC){const g=sim.cs[XE.selC];if(g){const M=g.V||[(g.A[0]+g.B[0])/2,(g.A[1]+g.B[1])/2];
    h=`<rect class="hd" data-h="via" x="${M[0]-.3}" y="${M[1]-.3}" width=".6" height=".6" transform="rotate(45 ${M[0]} ${M[1]})" fill="${g.V?'#fff':'#ffffffb0'}" stroke="#111" stroke-width=".08"><title>Dra för att böja vägen (dubbelklicka = rak)</title></rect><circle class="hd" data-h="to" cx="${g.B[0]}" cy="${g.B[1]}" r=".45" fill="#fff" fill-opacity=".85" stroke="#111" stroke-width=".1"><title>Dra för att byta slutruta</title></circle>`}}
  $('#xhdl').innerHTML=h;
  const em=$('#xemsg');if(em){em.textContent=XE.msg||xHint();em.className='msg'+(XE.ok?' ok':'')}
  xDrawPop();
}
/* åtgärdsmeny vid vald spelare (som i kombinationerna) */
function xDrawPop(){
  const el=$('#xpop');if(!el)return;const id=XE.pop,a=XE.e.anim,p=id&&xPc(a,id);
  if(!p||XE.mode!=='move'||XE.playing||XE.arm){el.hidden=true;return}
  const P=xPos(XE.sim,id,XE.time),svg=$('#xecv');if(!P||!svg){el.hidden=true;return}
  const pt=svg.createSVGPoint();pt.x=P[0];pt.y=P[1];
  const q=pt.matrixTransform(svg.getScreenCTM()),wr=el.parentElement.getBoundingClientRect(),ball=!!xHolds(XE.sim,id,XE.time);
  el.innerHTML=`<div class="aph"><b>${esc(xName(a,id))}</b><span>vid ${fmt(XE.time)} s</span><button data-ax="x" aria-label="Stäng">✕</button></div>`+
    Object.entries(XT).map(([k,l])=>{const off=(k==='pass'||k==='shot')&&!ball;return `<button data-ax="${k}"${off?` disabled title="Har ingen boll vid ${fmt(XE.time)} s"`:''}>${l}</button>`}).join('')+
    `<button data-ax="mvstart" class="hm" title="Dra spelaren till en ny startruta">✥ Flytta startplats</button>`+
    (XE.popDel===id?`<button data-ax="del" class="on">Säker? ${(()=>{const n=a.clips.filter(c=>c.p===id||c.to===id).length;return n?'Även '+n+' rörelse'+(n>1?'r':'')+' försvinner':'Ta bort'})()}</button>`:`<button data-ax="del" class="dz">✕ Ta bort ${p.k==='gk'?'målvakten':'spelaren'}</button>`);
  el.hidden=false;
  let x=q.x-wr.left+22,y=q.y-wr.top-18;const w=el.offsetWidth,hh=el.offsetHeight;
  if(x+w>wr.width-6)x=q.x-wr.left-22-w;
  y=clamp(y,6,Math.max(6,wr.height-hh-6));
  el.style.left=x+'px';el.style.top=y+'px';
}
function xGoSetup(id){xStopEd();XE.mode='setup';XE.tab='setup';XE.tool='sel';XE.sel=id&&xPc(XE.e.anim,id)?id:null;XE.pop=null;XE.popDel=null;XE.arm=null;XE.selC=null;XE.selM=null;XE.time=0;
  XE.msg=XE.sel?'Dra '+xName(XE.e.anim,XE.sel)+' till den nya startrutan. Rörelserna följer med. Tryck “✓ Klar” när du är färdig.':'';XE.ok=false;xRefresh()}
function xOpenPop(id){XE.popDel=null;XE.sel=id;XE.pop=id;XE.selC=null;XE.selM=null;XE.arm=null;XE.mode='move';XE.msg='';xRefresh()}
function xPopPick(k){
  const id=XE.pop;if(k!=='del')XE.popDel=null;
  if(k==='del'&&id){const n=XE.e.anim.clips.filter(c=>c.p===id||c.to===id).length;if(n&&XE.popDel!==id){XE.popDel=id;xDrawPop();return}XE.popDel=null;XE.pop=null;xDelPiece(id);return}
  XE.pop=null;if(!id||k==='x'){xDrawEd();return}
  if(k==='mvstart'){xGoSetup(id);return}
  if(k==='shot')return xAddClip({t:'shot',p:id});
  XE.arm={t:k,p:id};XE.msg='';xRefresh();
}
/* ny rörelse vid tidsmarkören (efter spelarens pågående rörelse) */
function xAddClip(c){
  const a=XE.e.anim,sim=XE.sim;c.id=xid('m');XE.arm=null;
  let s=XE.time;
  if(XMOVES.includes(c.t)){const cur=xSeg(sim,c.p,s+1e-6);if(cur)s=cur.e;const A=xPos(sim,c.p,s),B=xXY(a,c.to);
    if(!B||Math.hypot(B[0]-A[0],B[1]-A[1])<.6){XE.arm={t:c.t,p:c.p};return xMsg('Välj en annan ruta än den spelaren står på.')}
    c.d=xr1(clamp(Math.hypot(B[0]-A[0],B[1]-A[1])/XSPEED[c.t],.5,4))}
  else{if(!xHolds(sim,c.p,s)){xRefresh();return xMsg(xName(a,c.p)+' har ingen boll vid '+fmt(s)+' s.')}
    if(c.t==='pass'){if(c.to===c.p)return xMsg('Välj en annan spelare.');const A=xPos(sim,c.p,s),B=xPos(sim,c.to,s);c.d=xr1(clamp(Math.hypot(B[0]-A[0],B[1]-A[1])/11,.3,1.2))}else c.d=.4}
  c.s=r2(s);
  xMut(()=>{a.clips.push(c);XE.selC=c.id;XE.sel=c.p;XE.selM=null},xClipTxt(a,c)+' vid '+fmt(c.s)+' s.');
}
function xAddMarker(t){
  const a=XE.e.anim,ex=a.markers.findIndex(m=>Math.abs(m.t-t)<.05);XE.mode='move';XE.selC=null;XE.time=r2(t);
  if(ex>=0){XE.selM=ex;XE.time=a.markers[ex].t;xRefresh();return}
  xMut(()=>{a.markers.push({t:r2(t),note:''})},'Ny rörelse vid '+fmt(t)+' s – skriv vad som händer under planen.');
  XE.selM=XE.e.anim.markers.findIndex(m=>Math.abs(m.t-t)<.01);xRefresh();
  const n=$('#xnote');if(n)n.focus();
}
function xPanel(){
  const el=$('#xstepp'),a=XE.e.anim,sim=XE.sim;if(!el)return;
  if(XE.mode==='setup'){const p=XE.sel&&xPc(a,XE.sel);
    el.innerHTML=p&&p.k!=='cone'&&p.k!=='ball'?`<div class="panel xpp"><label class="f" for="xlab">Namn på ${p.k==='gk'?'målvakten':'spelaren'} (nummer, bokstav eller position, högst 3 tecken) · står på ${esc(p.at)}</label><div class="xrow"><input type="text" id="xlab" maxlength="3" value="${esc(p.lab||'')}">${p.k==='p'?XCOL.map((c,i)=>`<button type="button" class="xcolb" data-pc="${i}" aria-pressed="${(p.c|0)===i}" title="${c[2]}" style="background:${c[0]}"></button>`).join(''):''}<button class="btn sm danger" id="xpdel">Ta bort</button></div></div>`:`<div class="panel xpp"><p class="muted" style="margin:0">Lägg till pjäser med knapparna ovanför planen. Klicka på en spelare eller målvakt för att byta namn eller färg. ${a.court==='full'?'Helplan':'Halvplan'} · ${esc(xEquip(a)||'inget utställt än')}</p></div>`;
    return}
  const c=XE.selC&&a.clips.find(x=>x.id===XE.selC);
  if(c){const g=sim.cs[c.id],s=g?g.s:c.s,ball=c.t==='pass'||c.t==='shot';
    el.innerHTML=`<div class="panel xpp"><h3>${esc(xClipTxt(a,c))}</h3>
    ${ball?'':`<div class="xrow">${XMOVES.map(k=>`<button type="button" class="chip" data-ct="${k}" aria-pressed="${c.t===k}">${XT[k]}</button>`).join('')}${c.via?'<button class="btn sm" id="xstraight">Rak väg</button>':''}</div>`}
    <div class="xrow"><label class="f" for="xcs" style="margin:0">Start (s)</label><input type="number" id="xcs" step="0.1" min="0" max="120" value="${s}" style="width:86px"><label class="f" for="xcd" style="margin:0">${ball?'Flygtid':'Längd'} (s)</label><input type="number" id="xcd" step="0.1" min="0.2" max="10" value="${c.d}" style="width:86px"><button class="btn sm danger" id="xcdel">Ta bort</button></div>
    ${sim.warn[c.id]?`<p class="msg">⚠ ${esc(sim.warn[c.id])}</p>`:''}</div>`;return}
  const k=Math.max(0,XE.selM!=null&&a.markers[XE.selM]?XE.selM:xStep(sim,XE.time)),S=sim.st[k];if(!S){el.innerHTML='';return}
  el.innerHTML=`<div class="panel xpp"><h3>Rörelse ${k+1} <span class="muted" style="font-weight:500;font-size:14px">från ${fmt(S.t0)} s</span></h3><label class="f" for="xnote">Vad händer? (visas i övningen)</label><textarea id="xnote" data-k="${k}" maxlength="600" rows="2" placeholder="T.ex. 1 passar 2 och springer runt konen">${esc(S.note||'')}</textarea>
  <div class="xrow"><button class="btn sm" id="xmkadd">+ Ny rörelse vid ${fmt(XE.time)} s</button>${k?`<button class="btn sm danger" id="xmkdel" data-k="${k}">Ta bort markören</button>`:''}</div>
  <ul class="xmv">${S.cl.map(c=>{const g=sim.cs[c.id];return `<li class="${sim.warn[c.id]?'bad':''}" data-c="${esc(c.id)}"><span>${esc(xClipTxt(a,c))} · ${fmt(g?g.s:c.s)} s${sim.warn[c.id]?' – ⚠ '+esc(sim.warn[c.id]):''}</span><button class="x" data-cdel="${esc(c.id)}" aria-label="Ta bort">✕</button></li>`}).join('')||'<li class="muted">Inga rörelser börjar här än.</li>'}</ul></div>`;
}
/* tidslinjen */
function xDrawTL(){
  const el=$('#xtlw');if(!el)return;const a=XE.e.anim,sim=XE.sim,T=sim.T,pxs=XE.pxs||100,X=v=>XPAD+v*pxs,W=X(T+2);
  let ru='';for(let v=0;v<=T+2+1e-6;v+=.5){const mj=Math.abs(v-Math.round(v))<1e-6;ru+=`<i class="tk${mj?' mj':''}" style="left:${X(v)}px">${mj?`<span>${v}</span>`:''}</i>`}
  let ml='';a.markers.map((m,i)=>({...m,i})).sort((x,y)=>x.t-y.t).forEach((m,j)=>{ru+=`<div class="mk${XE.selM===m.i?' sel':''}" data-mk="${m.i}" style="left:${X(m.t)}px" title="Rörelse ${j+1}${m.note?': '+esc(m.note):''}${j?' – dra för att flytta':''}">${j+1}</div>`;if(j)ml+=`<i class="ml" style="left:${X(m.t)}px"></i>`});
  const L=xLanes(a);
  const clip=c=>{const g=sim.cs[c.id],s=g?g.s:c.s;return `<div class="clip k-${c.t}${XE.selC===c.id?' sel':''}${sim.warn[c.id]?' bad':''}" data-c="${esc(c.id)}" style="left:${X(s)}px;width:${Math.max(18,c.d*pxs)}px" title="${esc(xClipTxt(a,c)+' · '+fmt(s)+'–'+fmt(s+c.d)+' s'+(sim.warn[c.id]?' · ⚠ '+sim.warn[c.id]:''))}">${esc(xClipLab(a,c))}<span class="rh"></span></div>`};
  const lanes=L.map(p=>`<div class="lane${XE.sel===p.id?' sel':''}" data-lane="${esc(p.id)}">${a.clips.filter(c=>c.p===p.id).map(clip).join('')}</div>`).join('')||'<div class="lane xnol">Ställ ut spelare under Uppställning – varje spelare får en egen rad här.</div>';
  const nm=L.map(p=>`<div data-pn="${esc(p.id)}" class="${XE.sel===p.id?'sel':''}" title="${esc(xName(a,p.id))} – dubbelklicka för att välja vad spelaren gör">${xSw(p)}${esc(p.lab||(p.k==='gk'?'MV':'?'))}</div>`).join('')||'<div></div>';
  const sc=$('#xtlsc'),sl=sc?sc.scrollLeft:0;
  el.innerHTML=`<div class="tlbar"><button class="pb" id="xtplay" aria-label="Spela">${XE.playing?'❚❚':'▶'}</button><span class="tm" id="xttime" style="min-width:52px">${fmt(XE.time)} s</span><select id="xtspeed" aria-label="Uppspelningsfart" style="width:auto;padding:4px 8px;font-size:14px">${SPEEDS.map(v=>`<option value="${v}" ${v===XE.speed?'selected':''}>${spLab(v)}</option>`).join('')}</select>
   <button class="btn sm" id="xaddmk">+ Rörelsemarkör vid ${fmt(XE.time)} s</button>
   <button class="btn sm" id="xtundo" ${XE.hist.length?'':'disabled'} title="⌘Z">↶ Ångra</button><button class="btn sm" id="xtredo" ${XE.fut.length?'':'disabled'} title="⇧⌘Z">↷ Gör om</button>
   <span class="muted tlhelp" style="margin-left:auto" title="Dubbelklicka på en spelares rad = välj vad spelaren gör · dubbelklicka på linjalen = ny rörelsemarkör · dra klipp = flytta · kanten = längd · Alt = utan magnet · Delete = ta bort · mellanslag = spela">ⓘ Tips</span></div>
  <div class="tlgrid"><div class="tlnames"><div class="rul"><button id="xzo" title="Zooma ut">−</button><button id="xzi" title="Zooma in">+</button></div>${nm}</div>
  <div class="tlsc" id="xtlsc"><div class="tltracks" id="xtracks" style="width:${W}px"><div class="ruler" id="xruler">${ru}</div>${lanes}${ml}<div class="ph" id="xph" style="left:${X(XE.time)}px"></div></div></div></div>`;
  $('#xtlsc').scrollLeft=sl;
}
function xFitTL(){const sc=$('#xtlsc');if(!sc||!XE)return;const w=sc.clientWidth;if(w<120)return;XE.pxs=clamp((w-XPAD-8)/((XE.sim.T||4)+.6),40,320);xDrawTL()}
function xUpdPh(){const p=$('#xph');if(p)p.style.left=(XPAD+XE.time*(XE.pxs||100))+'px';const tt=$('#xttime');if(tt)tt.textContent=fmt(XE.time)+' s';const b=$('#xtplay');if(b)b.textContent=XE.playing?'❚❚':'▶';const m=$('#xaddmk');if(m)m.textContent='+ Rörelsemarkör vid '+fmt(XE.time)+' s'}
function xSetTime(v){XE.time=r2(clamp(v,0,XE.sim.T));if(XE.mode!=='move'){XE.mode='move';xRefresh();return}xTools();xDrawEd();xPanel();xUpdPh()}
function xSnapT(v,alt,self,dur){
  if(alt)return v;const th=8/(XE.pxs||100),tg=[0,XE.time,...XE.e.anim.markers.map(m=>m.t)];
  for(const c of XE.e.anim.clips)if(c!==self){const g=XE.sim.cs[c.id],s=g?g.s:c.s;tg.push(s,s+c.d)}
  let best=null,bd=th;for(const g of tg)for(const off of dur?[0,dur]:[0]){const d=Math.abs(v+off-g);if(d<bd){bd=d;best=g-off}}
  return best==null?Math.round(v*20)/20:best;
}
function xDbl(key,e){const now=performance.now(),L=XE.lastDown,hit=!!(L&&L.key===key&&now-L.t<500&&Math.hypot(e.clientX-L.x,e.clientY-L.y)<8);XE.lastDown=hit?null:{key,t:now,x:e.clientX,y:e.clientY};return hit}
window.addEventListener('pointermove',ev=>{
  if(!XE||!XE.tdrag)return;const d=XE.tdrag;
  if(d.kind==='scrub'){xSetTime(d.tx(ev.clientX));return}
  if(!d.moved&&Math.abs(ev.clientX-d.x0)<3)return;
  if(!d.moved){d.snap=xSnap();d.moved=true}
  const dx=(ev.clientX-d.x0)/(XE.pxs||100);
  if(d.kind==='mk')d.m.t=r2(Math.max(.1,xSnapT(d.v0+dx,ev.altKey,null,0)));
  else if(d.kind==='mv')d.c.s=r2(Math.max(0,xSnapT(d.s0+dx,ev.altKey,d.c,d.c.d)));
  else if(d.kind==='rs')d.c.d=r2(clamp(xSnapT(d.s0+d.d0+dx,ev.altKey,d.c,0)-d.s0,.2,10));
  XE.sim=xSim(XE.e.anim);xDrawTL();xDrawEd();
});
window.addEventListener('pointerup',()=>{
  if(!XE||!XE.tdrag)return;const d=XE.tdrag;XE.tdrag=null;
  if(d.kind==='scrub'){xRefresh();return}
  if(d.moved){xHist(d.snap);
    if(d.kind==='mk'){const t=d.m.t;XE.e.anim=xNorm(XE.e.anim);XE.selM=XE.e.anim.markers.findIndex(m=>Math.abs(m.t-t)<.01);XE.time=t}else{if(d.c&&d.kind==='mv'&&XMOVES.includes(d.c.t)){/* det dragna klippet får sin plats, andra rörelser för samma spelare flyttas efter */const c=d.c;for(const o of XE.e.anim.clips)if(o!==c&&o.p===c.p&&XMOVES.includes(o.t)&&o.s<c.s+c.d&&o.s+o.d>c.s)o.s=r2(c.s+c.d)}XE.e.anim=xNorm(XE.e.anim)}
    XE.msg='';xRefresh();return}
  if(d.kind==='mk'){XE.selM=d.i;XE.selC=null;XE.time=d.m.t}
  xRefresh();
});
function xBindEditor(){
  const e=XE.e,svg=$('#xecv');
  $('#xname').oninput=ev=>{e.name=ev.target.value;XE.dirty=true};
  $('#xundo').onclick=xUndo;
  $('#xcancel').onclick=()=>{if(XE.dirty&&!confirm('Lämna utan att spara ändringarna?'))return;const id=e.id;xStopEd();XE=null;location.hash=id?'#o-'+id:'#ovningar'};
  $('#xprev').onclick=()=>{xStopEd();xView({...clone(e),anim:xNorm(clone(e.anim))},true)};
  $('#xsave').onclick=xSave;
  $('#xptabs').onclick=ev=>{const b=ev.target.closest('[data-ptab]');if(!b)return;xStopEd();XE.tab=b.dataset.ptab;XE.mode=XE.tab==='setup'?'setup':'move';XE.pop=null;XE.arm=null;XE.msg='';if(XE.mode==='setup'){XE.selC=null;XE.selM=null}xRefresh()};
  $('#xtools').onclick=ev=>{const b=ev.target.closest('button');if(!b)return;
    if(b.id==='xdisarm'){XE.arm=null;xRefresh();return}
    if(b.id==='xgosetup'){xGoSetup(XE.sel);return}
    if(b.id==='xsetdone'){XE.mode='move';XE.tab='clip';XE.tool='sel';XE.msg='';xRefresh();return}
    if(b.dataset.xc){const to=b.dataset.xc;if(to===e.anim.court)return;xMut(()=>xConvert(e.anim,to),to==='full'?'Helplan – övningen ligger på högra planhalvan.':'Halvplan.');return}
    const t=b.dataset.xt;if(!t)return;XE.msg='';XE.tool=t;if(b.dataset.col!=null)XE.col=+b.dataset.col;xRefresh()};
  $('#xpop').onclick=ev=>{const b=ev.target.closest('[data-ax]');if(b&&!b.disabled)xPopPick(b.dataset.ax)};
  const sp=$('#xstepp');
  sp.onclick=ev=>{
    const a=e.anim,t=ev.target,id=t.id,c=XE.selC&&a.clips.find(x=>x.id===XE.selC);
    const cd=t.closest('[data-cdel]');if(cd){xMut(()=>{a.clips=a.clips.filter(x=>x.id!==cd.dataset.cdel)},'Borttagen. ⌘Z ångrar.');return}
    const li=t.closest('li[data-c]');if(li){const x=a.clips.find(q=>q.id===li.dataset.c);if(x){XE.selC=x.id;XE.sel=x.p;XE.selM=null;const g=XE.sim.cs[x.id];XE.time=g?g.s:x.s;XE.msg='';xRefresh()}return}
    const pc=t.closest('[data-pc]');if(pc){xMut(()=>{const p=xPc(a,XE.sel);if(p){const was=p.c|0;p.c=+pc.dataset.pc;if(/^\d+$/.test(p.lab||'')&&was!==p.c)p.lab=xNextLab(a,p.c)}});return}
    const ct=t.closest('[data-ct]');if(ct&&c){xMut(()=>{c.t=ct.dataset.ct},xClipTxt(a,{...c,t:ct.dataset.ct})+'.');return}
    if(id==='xstraight'&&c){xMut(()=>{delete c.via},'Rak väg.');return}
    if(id==='xcdel'&&c){xMut(()=>{a.clips=a.clips.filter(x=>x!==c)},'Borttagen. ⌘Z ångrar.');return}
    if(id==='xpdel'){xDelPiece(XE.sel);return}
    if(id==='xmkadd'){xAddMarker(XE.time);return}
    if(id==='xmkdel'){const k=+t.dataset.k;xMut(()=>{a.markers.splice(k,1);XE.selM=null},'Markören borttagen – rörelserna ligger kvar. ⌘Z ångrar.');return}};
  sp.oninput=ev=>{const a=e.anim,id=ev.target.id;
    if(id==='xlab'){const p=xPc(a,XE.sel);if(p){p.lab=ev.target.value.trim().slice(0,3);XE.dirty=true;xDrawEd()}}
    if(id==='xnote'){const m=a.markers[+ev.target.dataset.k];if(m){m.note=ev.target.value.slice(0,600);XE.dirty=true}}};
  sp.onchange=ev=>{const a=e.anim,id=ev.target.id,c=XE.selC&&a.clips.find(x=>x.id===XE.selC),v=parseFloat(String(ev.target.value).replace(',','.'));
    if(id==='xlab'){XE.hist.push(xSnap());xRefresh()}
    if(id==='xnote')xDrawTL();
    if(c&&id==='xcs'&&isFinite(v))xMut(()=>{c.s=r2(clamp(v,0,120));for(const o of a.clips)if(o!==c&&o.p===c.p&&XMOVES.includes(c.t)&&XMOVES.includes(o.t)&&o.s<c.s+c.d&&o.s+o.d>c.s)o.s=r2(c.s+c.d)});
    if(c&&id==='xcd'&&isFinite(v))xMut(()=>{c.d=r2(clamp(v,.2,10))})};
  const side=$('#xform');
  side.oninput=ev=>{const k=ev.target.dataset.xf,d=e.data;XE.dirty=true;
    if(k){const v=ev.target.value;if(['pmin','pmax','min'].includes(k)){const n=parseInt(v,10);if(n>0)d[k]=Math.min(n,k==='min'?180:60);else delete d[k]}else d[k]=v}
    if(ev.target.id==='xf-tags')d.tags=ev.target.value.split(',').map(s=>s.trim()).filter(Boolean).slice(0,15)};
  side.onchange=ev=>{if(ev.target.id==='xf-draft'){e.draft=ev.target.checked;XE.dirty=true}};
  side.onclick=ev=>{const b=ev.target.closest('[data-xa]');if(!b)return;const k=b.dataset.xa,v=b.dataset.v,L=e.data[k]=e.data[k]||[];const i=L.indexOf(v);if(i<0)L.push(v);else L.splice(i,1);b.setAttribute('aria-pressed',i<0);XE.dirty=true};
  /* tidslinjen */
  const tlw=$('#xtlw');
  tlw.addEventListener('click',ev=>{const id=ev.target.id;
    if(id==='xtplay')return xEdPlay();
    if(id==='xtundo')return xUndo();
    if(id==='xtredo')return xRedo();
    if(id==='xaddmk')return xAddMarker(XE.time);
    if(id==='xzi'||id==='xzo'){XE.pxs=clamp((XE.pxs||100)*(id==='xzi'?1.3:1/1.3),40,320);xDrawTL()}});
  tlw.addEventListener('change',ev=>{if(ev.target.id==='xtspeed')XE.speed=+ev.target.value});
  tlw.addEventListener('pointerdown',ev=>{
    if(ev.button!==0)return;
    const pn=ev.target.closest('[data-pn]');
    if(pn){const id=pn.dataset.pn;if(xDbl('n:'+id,ev)){ev.preventDefault();xOpenPop(id);return}XE.sel=XE.sel===id?null:id;XE.selC=null;XE.pop=null;XE.mode='move';XE.msg='';xRefresh();return}
    if(!ev.target.closest('#xtracks'))return;
    if(XE.playing)xStopEd();
    const tx=x=>(x-$('#xtracks').getBoundingClientRect().left-XPAD)/(XE.pxs||100);
    const ce=ev.target.closest('[data-c]'),mk=ev.target.closest('[data-mk]');let d=null;
    if(mk){const i=+mk.dataset.mk,m=e.anim.markers[i];if(!m)return;XE.selC=null;XE.mode='move';
      if(!m.t){XE.selM=i;XE.time=0;xRefresh();return}
      d={kind:'mk',i,m,x0:ev.clientX,v0:m.t}}
    else if(ce){const c=e.anim.clips.find(x=>x.id===ce.dataset.c);if(!c)return;const g=XE.sim.cs[c.id];
      d={kind:ev.target.classList.contains('rh')?'rs':'mv',c,x0:ev.clientX,s0:g?g.s:c.s,d0:c.d};XE.selC=c.id;XE.sel=c.p;XE.selM=null;XE.pop=null;XE.arm=null;XE.mode='move';XE.msg=''}
    else{const ln=ev.target.closest('[data-lane]'),onR=!!ev.target.closest('#xruler');
      if((ln||onR)&&xDbl(ln?'l:'+ln.dataset.lane:'r',ev)){ev.preventDefault();XE.tdrag=null;
        if(ln)return xOpenPop(ln.dataset.lane);
        return xAddMarker(r2(Math.max(0,tx(ev.clientX))))}
      d={kind:'scrub'};XE.selC=null;XE.selM=null;XE.pop=null;if(ln)XE.sel=ln.dataset.lane;
      XE.time=r2(clamp(tx(ev.clientX),0,XE.sim.T));XE.mode='move';xRefresh()}
    d.moved=false;d.tx=tx;XE.tdrag=d;ev.preventDefault();
  });
  /* planen */
  let drag=null;
  svg.onpointerdown=ev=>{
    if(XE.playing){xStopEd();xRefresh()}
    const a=e.anim,pt=xSvgPt(svg,ev),hd=ev.target.closest('.hd');
    if(XE.mode==='setup'){
      const P={};for(const p of a.pcs)if(p.k!=='ball')P[p.id]=[p.x,p.y];for(const b of a.pcs)if(b.k==='ball')P[b.id]=b.h&&P[b.h]?xOff(P[b.h]):[b.x,b.y];
      const hit=xHit(a,P,pt,XE.tool==='ball'?['p','gk','ball']:null);
      if(XE.tool==='del'){if(hit)xDelPiece(hit);return}
      if(XE.tool==='sel'||hit&&XE.tool!=='ball'){if(hit){drag={id:hit,snap:xSnap(),moved:false};svg.setPointerCapture(ev.pointerId);XE.sel=hit;xRefresh()}else{XE.sel=null;xRefresh()}return}
      const at=xCell(a,pt);
      if(XE.tool==='ball'){const ph=hit&&xPc(a,hit).k!=='ball'?hit:null;xMut(()=>a.pcs.push(ph?{id:xid('b'),k:'ball',at:xPc(a,ph).at,h:ph}:{id:xid('b'),k:'ball',at}),ph?xName(a,ph)+' har en boll.':'En boll ligger fritt på '+at+' – en spelare som springer fram till den tar upp den.');return}
      if(XE.tool==='p'){const p={id:xid('p'),k:'p',c:XE.col,lab:xNextLab(a,XE.col),at};xMut(()=>{a.pcs.push(p);XE.sel=p.id},'');return}
      if(XE.tool==='gk'){const p={id:xid('g'),k:'gk',lab:'MV',at};xMut(()=>{a.pcs.push(p);XE.sel=p.id},'');return}
      if(XE.tool==='cone'){xMut(()=>a.pcs.push({id:xid('k'),k:'cone',at}),'');return}
      return;
    }
    if(hd){const c=a.clips.find(x=>x.id===XE.selC);if(c&&XMOVES.includes(c.t)){drag={h:hd.dataset.h,c,snap:xSnap(),moved:false};svg.setPointerCapture(ev.pointerId)}return}
    const P={};for(const p of a.pcs)if(p.k==='p'||p.k==='gk')P[p.id]=xPos(XE.sim,p.id,XE.time);
    const hit=xHit(a,P,pt,['p','gk']);
    if(XE.arm){const A=XE.arm;
      if(A.t==='pass'){if(hit&&hit!==A.p)return xAddClip({t:'pass',p:A.p,to:hit});return xMsg('Klicka på spelaren som ska få bollen (Esc avbryter).')}
      return xAddClip({t:A.t,p:A.p,to:xCell(a,pt)})}
    if(hit){XE.sel=hit;XE.selC=null;XE.selM=null;XE.pop=hit;XE.msg='';drag={run:hit,from:pt,moved:false};svg.setPointerCapture(ev.pointerId);xRefresh();return}
    XE.pop=null;XE.sel=null;XE.selC=null;XE.msg='';xRefresh();
  };
  svg.onpointermove=ev=>{
    const a=e.anim,pt=xSvgPt(svg,ev),cell=xCell(a,pt),ce=$('#xcell');if(ce)ce.textContent='Ruta: '+cell;
    if(!drag)return;const q=xXY(a,cell);
    if(drag.h){if(drag.h==='to'){if(drag.c.to===cell)return;drag.c.to=cell}else{if(drag.c.via===cell)return;drag.c.via=cell}drag.moved=true;XE.sim=xSim(a);xDrawEd();return}
    if(drag.run){if(Math.hypot(pt[0]-drag.from[0],pt[1]-drag.from[1])<.6&&!drag.moved)return;drag.moved=true;XE.pop=null;$('#xpop').hidden=true;const A=xPos(XE.sim,drag.run,XE.time);
      $('#xhdl').innerHTML=`<rect x="${q[0]-.5}" y="${q[1]-.5}" width="1" height="1" fill="#fff" fill-opacity=".35"/><path d="M${f(A)}L${f(q)}" stroke="#0f1e2b" stroke-width=".1" stroke-dasharray=".32 .2" marker-end="url(#ar-t)"/>`;drag.to=cell;return}
    if(drag.id){const p=xPc(a,drag.id);if(p.at===cell)return;drag.moved=true;p.at=cell;[p.x,p.y]=q;if(p.k==='ball')delete p.h;XE.sim=xSim(a);xDrawEd()}
  };
  svg.onpointerup=()=>{
    const dg=drag;drag=null;if(!dg)return;const a=e.anim;
    if(dg.h){if(dg.moved){xHist(dg.snap);XE.e.anim=xNorm(a);xRefresh()}return}
    if(dg.run){if(dg.moved&&dg.to)xAddClip({t:'run',p:dg.run,to:dg.to});return}
    if(dg.id&&dg.moved){const p=xPc(a,dg.id);
      if(p.k==='ball'){const P={};for(const q of a.pcs)if(q.k==='p'||q.k==='gk')P[q.id]=[q.x,q.y];const h=xHit(a,P,[p.x,p.y]);if(h){p.h=h;XE.msg=xName(a,h)+' har bollen.';XE.ok=true}}
      else for(const b of a.pcs)if(b.k==='ball'&&b.h===p.id)b.at=p.at;
      xHist(dg.snap);XE.e.anim=xNorm(a);xRefresh()}
  };
  svg.onpointerleave=()=>{const ce=$('#xcell');if(ce)ce.textContent='Ruta: –'};
  svg.ondblclick=ev=>{const hd=ev.target.closest('.hd');if(hd&&hd.dataset.h==='via'){const c=e.anim.clips.find(x=>x.id===XE.selC&&x.via);if(c)xMut(()=>delete c.via,'Rak väg.')}};
  document.onkeydown=ev=>{if(!XE||location.hash!=='#ovning-edit')return;const tg=ev.target.tagName;if(tg==='INPUT'||tg==='TEXTAREA'||tg==='SELECT')return;
    if((ev.metaKey||ev.ctrlKey)&&ev.key.toLowerCase()==='z'){ev.preventDefault();ev.shiftKey?xRedo():xUndo();return}
    if(ev.key===' '){ev.preventDefault();xEdPlay();return}
    if(ev.key==='Escape'){XE.arm=null;XE.pop=null;XE.selC=null;XE.selM=null;XE.msg='';xRefresh();return}
    if(ev.key==='Delete'||ev.key==='Backspace'){const a=e.anim;
      if(XE.mode==='setup'&&XE.sel){ev.preventDefault();xDelPiece(XE.sel);return}
      if(XE.selC){ev.preventDefault();xMut(()=>{a.clips=a.clips.filter(c=>c.id!==XE.selC);XE.selC=null},'Borttagen. ⌘Z ångrar.');return}
      if(XE.selM>0){ev.preventDefault();xMut(()=>{a.markers.splice(XE.selM,1);XE.selM=null},'Markören borttagen. ⌘Z ångrar.')}}};
}
function xSvgPt(svg,e){const pt=svg.createSVGPoint();pt.x=e.clientX;pt.y=e.clientY;const q=pt.matrixTransform(svg.getScreenCTM().inverse());return[q.x,q.y]}
function xHit(a,P,pt,kinds){let best=null,bd=.85;for(const p of a.pcs){if(kinds&&!kinds.includes(p.k))continue;const q=P[p.id];if(!q)continue;const d=Math.hypot(q[0]-pt[0],q[1]-pt[1]);if(d<bd){bd=d;best=p.id}}return best}
function xNextLab(a,c){const used=new Set(a.pcs.filter(p=>p.k==='p'&&(p.c|0)===c).map(p=>p.lab));let n=1;while(used.has(String(n)))n++;return String(n)}
function xDelPiece(id){
  const a=XE.e.anim,p=xPc(a,id);if(!p)return;
  xMut(()=>{a.pcs=a.pcs.filter(q=>q.id!==id);for(const b of a.pcs)if(b.k==='ball'&&b.h===id){delete b.h;b.at=p.at}a.clips=a.clips.filter(c=>c.p!==id&&c.to!==id);XE.sel=null},'Borttagen. ⌘Z ångrar.');
}
/* halvplan <-> helplan: halvplanen blir högra planhalvan (mål till höger); bokstaven behålls, raden räknas om */
function xConvert(a,to){
  const F=c=>{if(!c)return c;const r=+c.slice(1);return c[0]+(to==='full'?41-r:clamp(41-r,1,20))};
  for(const p of a.pcs)p.at=F(p.at);
  for(const c of a.clips)if(XMOVES.includes(c.t)){c.to=F(c.to);if(c.via)c.via=F(c.via)}
  a.court=to;
}
function xEdPlay(){
  if(XE.playing){xStopEd();xRefresh();return}
  if(XE.time>=XE.sim.T-.01)XE.time=0;
  XE.mode='move';XE.pop=null;XE.arm=null;xRefresh();
  XE.playing=true;let last=null;const sim=XE.sim;$('#xhdl').innerHTML='';$('#xpop').hidden=true;
  const tick=ts=>{if(!XE||!XE.playing)return;const g=$('#xedyn');if(!g){xStopEd();return}
    const dt=last==null?0:Math.min(.1,(ts-last)/1000);last=ts;XE.time=Math.min(sim.T,XE.time+dt*XE.speed);
    g.innerHTML=xFrame(sim,XE.time);xUpdPh();
    if(XE.time>=sim.T){XE.playing=false;xRefresh();return}XE.raf=requestAnimationFrame(tick)};
  xUpdPh();XE.raf=requestAnimationFrame(tick);
}
async function xSave(){
  const e=XE.e,st=$('#xsvst');e.name=($('#xname').value||'').trim();
  if(!e.name){st.textContent='Ge övningen ett namn först.';$('#xname').focus();return}
  const a=xNorm(clone(e.anim));for(const p of a.pcs){delete p.x;delete p.y}for(const m of a.markers)m.note=m.note.trim();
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
/* övningen som textformatet AI:n läser och skriver (samma som i supabase/functions/exercise-ai).
   AI:n arbetar i meter och steg – rutorna skrivs som rutans mittpunkt och markörerna som steg. */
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
  const sim=xSim(a);
  for(const S of sim.st){L.push('## '+(S.note||'').replace(/\n/g,' '));if(S.d>=2)L.push('tempo lugnt');else if(S.d<=1.1&&S.cl.length)L.push('tempo snabbt');
    for(const c of S.cl){const R=xRef(a,c.p);if(c.t==='pass')L.push(R+' pass '+xRef(a,c.to));else if(c.t==='shot')L.push(R+' skott');else{const B=xXY(a,c.to),V=c.via&&xXY(a,c.via);if(B)L.push(R+' '+({run:'spring',dribble:'studs',screen:'spärr'})[c.t]+' '+xNum(B[0])+' '+xNum(B[1])+(V?' via '+xNum(V[0])+' '+xNum(V[1]):''))}}}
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
    me.mode='move';me.time=0;me.sel=null;me.selC=null;me.selM=null;me.pop=null;me.arm=null;me.tool='sel';me.pxs=null;me.dirty=true;me.msg='Övningen är inlagd som UTKAST – kontrollera den och spara. Ångra tar tillbaka det som var.';me.ok=true;
    me.aiMsg='Klart på '+Math.round((Date.now()-t0)/1000)+' s. '+(j.summary||'');me.aiErr=false;me.aiBusy=false;
    xRenderEditor();xEdPlay();
  }catch(er){if(XE===me)xAiSet(er.message||String(er),true)}
  finally{clearInterval(iv);me.aiBusy=false;const b=$('#xaig');if(b)b.disabled=false}
}
