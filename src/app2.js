
/* ---------- viewer ---------- */
const SPEEDS=[.1,.25,.5,1];
const ALTSEL={};
/* zoom på planen: reglage i planens överkant; dra (visning) eller scrolla för att panorera när man zoomat in */
const ZW=22.8,ZH=17.9,ZX=-1.4,ZY=-1.5;
const ZM={z:Math.min(3,Math.max(1,+(ls.get('kv-zoom')||1))),cx:10,cy:null};
const zoomCtl=()=>`<div class="zoomc" title="Zooma planen"><span aria-hidden="true">−</span><input type="range" class="zr" min="1" max="3" step="0.05" value="${ZM.z}" aria-label="Zooma planen"><span aria-hidden="true">+</span></div>`;
function zoomBox(){const w=ZW/ZM.z,h=ZH/ZM.z;if(ZM.cy==null)ZM.cy=ZY+h/2;
  ZM.cx=Math.min(Math.max(ZM.cx,ZX+w/2),ZX+ZW-w/2);ZM.cy=Math.min(Math.max(ZM.cy,ZY+h/2),ZY+ZH-h/2);
  return[ZM.cx-w/2,ZM.cy-h/2,w,h].map(v=>+v.toFixed(3)).join(' ')}
function bindZoom(svg,dragPan){
  if(!svg)return;const wrap=svg.closest('.courtwrap'),r=wrap&&wrap.querySelector('.zr');
  const apply=()=>{svg.setAttribute('viewBox',zoomBox());svg.classList.toggle('zoomed',ZM.z>1.01);if(r)r.value=ZM.z};
  apply();
  if(r)r.oninput=()=>{const old=ZW/ZM.z,top=ZM.cy-(ZH/ZM.z)/2;ZM.z=+r.value;ls.set('kv-zoom',ZM.z);const h=ZH/ZM.z;ZM.cy=top+h/2;apply()};
  svg.addEventListener('wheel',e=>{if(ZM.z<=1.01)return;e.preventDefault();const k=(ZW/ZM.z)/svg.getBoundingClientRect().width;ZM.cx+=e.deltaX*k;ZM.cy+=e.deltaY*k;apply()},{passive:false});
  if(!dragPan)return;let d=null;
  svg.addEventListener('pointerdown',e=>{if(ZM.z<=1.01||e.button)return;d={x:e.clientX,y:e.clientY,cx:ZM.cx,cy:ZM.cy,id:e.pointerId,m:false}});
  svg.addEventListener('pointermove',e=>{if(!d)return;const dx=e.clientX-d.x,dy=e.clientY-d.y;if(!d.m){if(Math.hypot(dx,dy)<4)return;d.m=true;try{svg.setPointerCapture(d.id)}catch(_){}}
    const k=(ZW/ZM.z)/svg.getBoundingClientRect().width;ZM.cx=d.cx-dx*k;ZM.cy=d.cy-dy*k;apply()});
  const up=e=>{if(d&&d.m){svg.addEventListener('click',x=>{x.stopPropagation();x.preventDefault()},{capture:true,once:true})}d=null};
  svg.addEventListener('pointerup',up);svg.addEventListener('pointercancel',()=>d=null);
}
const spLab=v=>String(v).replace('.',',')+'×';
/* mobil: plan + knappar först, sedan Start/Jag är och rörelser (beskrivningen visas inte) */
function mobLayout(){const st=$('.stage'),cw=st&&st.querySelector('.courtwrap');if(!cw)return;
  const vis=cw.querySelector('.vis'),zc=cw.querySelector('.zoomc'),fb=cw.querySelector('#fsb');if(vis){if(zc)vis.append(zc);if(fb)vis.append(fb)}
  const vc=$('.vctl'),vp=$('.vpick'),p=$('.tvhead p');if(vc)cw.after(vc);if(vp)(vc||cw).after(vp);if(p)p.remove()}
function stopView(){if(VW&&VW.raf)cancelAnimationFrame(VW.raf);if(D3.mod)D3.mod.detach();VW=null;FS=false;fsDrop()}
/* fullskärm: planen + draglinjen + knapparna flyttas in i en modal ovanpå sidan */
let FS=false;
const FSICON='<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const FSX='<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>';
function fsDrop(){const o=document.getElementById('fsov');if(o)o.remove();document.body.style.overflow='';document.removeEventListener('keydown',fsKey)}
function fsKey(e){if(e.key==='Escape'){e.preventDefault();exitFs()}}
function enterFs(){
  const cw=$('.stage .courtwrap'),vc=$('.vctl');if(!cw||!vc||document.getElementById('fsov'))return;FS=true;
  const ph1=document.createElement('i'),ph2=document.createElement('i');ph1.id='fsph1';ph2.id='fsph2';ph1.hidden=ph2.hidden=true;
  cw.before(ph1);vc.before(ph2);
  const ov=document.createElement('div');ov.id='fsov';ov.className='fsov';ov.setAttribute('role','dialog');ov.setAttribute('aria-modal','true');ov.setAttribute('aria-label','Planen i helskärm');
  const h=document.createElement('div');h.className='fsbody';h.append(cw,vc);ov.append(h);document.body.append(ov);
  /* liggande mobil: en smal list till höger med meny, stäng, lodrät tidslinje och uppspelning – resten ligger under menyn */
  vc.insertAdjacentHTML('afterbegin',`<div class="fsrt"><button type="button" class="fsmn" id="fsmn" aria-expanded="false" aria-label="Visa fler val" title="Fler val"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg></button><button type="button" class="fsmn" id="fsx" aria-label="Stäng helskärm" title="Stäng helskärm">${FSX}</button></div>`);
  const mn=$('#fsmn'),setM=o=>{ov.classList.toggle('fsmo',o);mn.setAttribute('aria-expanded',o);mn.setAttribute('aria-label',o?'Dölj valen':'Visa fler val')};
  mn.onclick=e=>{e.stopPropagation();setM(!ov.classList.contains('fsmo'))};$('#fsx').onclick=()=>exitFs();
  ov.addEventListener('click',e=>{if(ov.classList.contains('fsmo')&&!e.target.closest('.vis,.ctrl .sp,#rs,.fsmn'))setM(false)});
  document.body.style.overflow='hidden';document.addEventListener('keydown',fsKey);fsBtn();const b=$('#fsb');if(b)b.focus()}
function exitFs(){
  FS=false;const ov=document.getElementById('fsov');if(!ov)return;
  const cw=ov.querySelector('.courtwrap'),vc=ov.querySelector('.vctl'),p1=$('#fsph1'),p2=$('#fsph2');
  const rt=vc&&vc.querySelector('.fsrt');if(rt)rt.remove();
  if(p1&&cw)p1.replaceWith(cw);if(p2&&vc)p2.replaceWith(vc);fsDrop();fsBtn();if(VW)alignSide();const b=$('#fsb');if(b)b.focus()}
const GEAR='<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M12 15.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4z" fill="none" stroke="currentColor" stroke-width="2"/><path d="M19.4 13.5a7.6 7.6 0 0 0 0-3l2-1.6-2-3.4-2.4 1a7.5 7.5 0 0 0-2.6-1.5L14 2.5h-4l-.4 2.5a7.5 7.5 0 0 0-2.6 1.5l-2.4-1-2 3.4 2 1.6a7.6 7.6 0 0 0 0 3l-2 1.6 2 3.4 2.4-1a7.5 7.5 0 0 0 2.6 1.5l.4 2.5h4l.4-2.5a7.5 7.5 0 0 0 2.6-1.5l2.4 1 2-3.4z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>';
const gearBtn=(id,lab)=>`<button type="button" class="gearb" id="${id}" aria-label="${lab}" title="${lab}">${GEAR}</button>`;
function fsBtn(){const b=$('#fsb');if(!b)return;b.innerHTML=FS?FSX:FSICON;b.setAttribute('aria-label',FS?'Stäng helskärm':'Visa planen i helskärm');b.title=FS?'Stäng helskärm (Esc)':'Helskärm'}
function openView(t0,preview,side,keepTm){
  stopEd();
  const base=t0.start==='H'?'H':'V';side=side||ls.get('kv-side-'+t0.id)||base;if(side!=='V'&&side!=='H')side=base;
  const B=t0.branch,ak=B?clamp(ALTSEL[t0.id]|0,0,B.alts.length-1):0,tA=B?altFlat(t0,ak):t0;
  const tm0=side===base?tA:mirrorT(tA),t=VIS.home?tm0:noHome(tm0);
  const sim=prep(t),steps=stepList(t,sim.T);
  let role=[CUR&&CUR.position,ls.get('kv-me')].find(r=>r&&ourIds(t).includes(r))||null;
  fsDrop();
  VW={t,t0,side,alt:ak,sim,steps,tm:keepTm||0,playing:false,until:null,speed:.5,role,raf:0,last:null,preview,lastK:-1};
  root.innerHTML=header()+`<main class="g"><div class="wrap">
  ${preview?'<div class="banner">Förhandsgranskning – inte sparad<button class="btn sm" id="bk">Tillbaka till editorn</button></div>':''}
  <div class="tvhead">${canEdit()&&!preview&&!t0.src_team?gearBtn('edit','Redigera kombinationen'):''}<div>${preview?'':t0.from_lib?'<a class="back" href="#klubbkomb" id="bklib">← Klubbens kombinationer</a>':'<a class="back" href="#kombinationer">← Alla kombinationer</a>'}<h1>${esc(t.name)}</h1>${!preview&&!t0.from_lib&&!t0.draft?chShareBtn('t',t0.id,false,'btn sm tvshare'):''}${t.call?`<div class="cs big">Call-sign: “${esc(t.call)}”</div>`:''}<div style="margin-top:8px">${t.draft?'<span class="tag draft">UTKAST – kontrollera</span>':''}${(t.tags||[]).map(g=>`<span class="tag">${esc(g)}</span>`).join('')}</div>${t.desc?`<p>${hl(t.desc)}</p>`:''}</div><div class="vpick">${t0.src_team?`<p class="fine srcnote">Från <b>${esc(t0.src_team_name||'ett annat lag')}</b> – bara det laget kan ändra den.</p>`:''}${canEdit()&&!preview&&t0.src_team?'<button class="btn" id="cpy">Gör egen kopia</button>':''}<div class="roles"><h3>Start</h3><div class="chips" id="sch"><button class="chip" data-sd="V" aria-pressed="${side==='V'}">▶ Start vänster</button><button class="chip" data-sd="H" aria-pressed="${side==='H'}">Start höger ◀</button></div></div>${B?`<div class="roles alts"><h3>Avslut</h3><div class="chips" id="ach">${B.alts.map((a,i)=>`<button class="chip alt" data-alt="${i}" aria-pressed="${i===ak}">⑂ ${esc(altName(B,i))}</button>`).join('')}</div>${B.alts[ak].read?`<p class="aread"><b>När:</b> ${hl(B.alts[ak].read.replace(/^när\s+/i,''))}</p>`:''}</div>`:''}<div class="roles"><h3>Jag är</h3><div class="chips" id="rch"><button class="chip" data-r="" aria-pressed="${!role}">Alla</button>${ourIds(t).map(id=>`<button class="chip me" data-r="${id}" aria-pressed="${role===id}">${id}</button>`).join('')}</div></div><div class="vctl">
    <div class="scrub" id="scrub" role="slider" aria-label="Tid" tabindex="0"><div class="segs">${steps.map((s,i)=>`<div style="flex:${Math.max(.001,s.t1-s.t0)}" title="Rörelse ${i+1}"><b></b></div>`).join('')}</div><i id="knob"></i></div>
    <div class="ctrl"><button class="ib" id="rs" aria-label="Börja om">↺</button><button class="ib" id="pv" aria-label="Föregående rörelse">‹</button><button class="pb" id="pp" aria-label="Spela">▶</button><button class="ib" id="nx" aria-label="Nästa rörelse">›</button><span class="stepno" id="sn"></span><span class="tm" id="tmx"></span>
    <div class="sp">${SPEEDS.map(v=>`<button data-sp="${v}" aria-pressed="${v===.5}" title="${v<1?'Slow motion ':''}${String(v).replace('.',',')}×">${spLab(v)}</button>`).join('')}</div></div>
  </div></div></div>
  <div class="tv"><div class="stage">
    <div class="courtwrap"><svg id="cv" viewBox="${VB}" role="img" aria-label="Halvplan med spelare">${courtSVG()}<g id="dyn"></g><g id="vhl" pointer-events="none"></g></svg>${d3HTML()}${zoomCtl()}<button class="fsb" id="fsb" type="button" aria-label="Visa planen i helskärm" title="Helskärm">${FSICON}</button>${visTog(true)}</div>
  </div>
  <aside class="side" id="vside"><ol class="tl" id="tl"></ol><div id="task"></div></aside></div><div class="tlwrap vtl" id="vtl"></div>${preview?'':'<section class="panel tvid" id="tvid" hidden></section>'}</div></main>`;
  $('#vtl').innerHTML=vtlHTML();bindVtl();bindZoom($('#cv'),true);if(MOB){mobLayout();if(keepTm===undefined&&!preview&&!FS)scrollTo(0,0)}$('#fsb').onclick=()=>FS&&$('#fsov')?exitFs():enterFs();if(FS)enterFs();alignSide();if(document.fonts)document.fonts.ready.then(()=>{if(VW)alignSide()});
  bindHeader();
  if(preview)$('#bk').onclick=()=>{stopView();renderEditor()};
  const eb=$('#edit');if(eb)eb.onclick=()=>{const x=clone(t0);if(x.branch)brUse(x,ak);openEditor(x,false)};
  const bl=$('#bklib');if(bl)bl.onclick=e=>{e.preventDefault();libPage()};
  const cb=$('#cpy');if(cb)cb.onclick=()=>{const x=clone(t0);delete x.src_team;delete x.src_team_name;delete x.src_id;delete x.from_lib;x.id=newTid();x.name=x.name+' (kopia)';if(x.branch)brUse(x,ak);openEditor(x,true)};
  root.querySelectorAll('#ach [data-alt]').forEach(b=>b.onclick=()=>{const k=+b.dataset.alt;if(k===VW.alt)return;ALTSEL[t0.id]=k;const was=VW.playing,sp=VW.speed,tm=Math.min(VW.tm,B.at);openView(t0,preview,VW.side,tm);VW.speed=sp;root.querySelectorAll('[data-sp]').forEach(x=>x.setAttribute('aria-pressed',+x.dataset.sp===sp));if(was)play()});
  root.querySelectorAll('#sch [data-sd]').forEach(b=>b.onclick=()=>{const sd=b.dataset.sd;if(sd===VW.side)return;if(!preview)ls.set('kv-side-'+t0.id,sd);const tm=VW.tm,sp=VW.speed;openView(t0,preview,sd,tm);VW.speed=sp;root.querySelectorAll('[data-sp]').forEach(x=>x.setAttribute('aria-pressed',+x.dataset.sp===sp))});
  const T=sim.T;
  $('#pp').onclick=()=>{if(VW.playing){VW.playing=false;updCtrl();return}if(VW.tm>=T-.01)VW.tm=0;VW.until=null;play()};
  $('#nx').onclick=()=>{const k=stepIdx(steps,VW.tm);gotoStep(VW.tm<=steps[k].t0+.02&&!VW.playing?k:Math.min(steps.length-1,k+1))};
  $('#pv').onclick=()=>{const k=stepIdx(steps,VW.tm);if(VW.tm-steps[k].t0>.3)gotoStep(k);else if(k>0)gotoStep(k-1);else{VW.playing=false;VW.tm=0;drawView()}};
  $('#rs').onclick=()=>{VW.playing=false;VW.tm=0;drawView()};
  root.querySelectorAll('[data-sp]').forEach(b=>b.onclick=()=>{VW.speed=+b.dataset.sp;root.querySelectorAll('[data-sp]').forEach(x=>x.setAttribute('aria-pressed',x===b))});
  const sc=$('#scrub');
  /* lodrät i liggande helskärm på mobil: då räknas tiden uppifrån och ned */
  const setX=e=>{const r=sc.getBoundingClientRect(),v=r.height>r.width*1.5;VW.tm=clamp(v?(e.clientY-r.top)/r.height:(e.clientX-r.left)/r.width)*T;drawView()};
  sc.onpointerdown=e=>{VW.playing=false;sc.setPointerCapture(e.pointerId);setX(e);sc.onpointermove=ev=>setX(ev)};
  sc.onpointerup=()=>{sc.onpointermove=null};
  sc.onkeydown=e=>{const f=e.key==='ArrowRight'||e.key==='ArrowDown',b=e.key==='ArrowLeft'||e.key==='ArrowUp';if(f||b){e.preventDefault();VW.playing=false;VW.tm=clamp(VW.tm+(f?.1:-.1),0,T);drawView()}};
  root.querySelectorAll('#rch [data-r]').forEach(b=>b.onclick=()=>{VW.role=b.dataset.r||null;ls.set('kv-me',VW.role||'');root.querySelectorAll('#rch [data-r]').forEach(x=>x.setAttribute('aria-pressed',x===b));renderSide();VW.lastK=-1;drawView();d3Role()});
  $('#b3d').onclick=()=>{D3.on=!D3.on;ls.set('kv-3d',D3.on?'1':'0');d3Apply()};
  root.querySelectorAll('#cam3 [data-cam]').forEach(b=>b.onclick=()=>{D3.cam=b.dataset.cam;ls.set('kv-3dcam',D3.cam);if(D3.mod)D3.mod.setCam(D3.cam);d3Cams()});
  renderSide();drawView();d3Apply();
  if(!preview)tVideos(t0);
}
/* 3D-uppspelning: three.js-modulen (3d/kv3d.js) laddas först när man slår på 3D */
const CAM3=[['coach','Tränare'],['gk','Målvakt'],['stand','Läktare'],['me','Min vy']];
function d3HTML(){return `<div class="v3" id="v3" hidden><div class="cam3" id="cam3" role="group" aria-label="Kameravinkel">${CAM3.map(([k,l])=>`<button type="button" data-cam="${k}">${l}</button>`).join('')}</div><div class="v3msg" id="v3msg">Laddar 3D…</div></div>`}
function d3State(){if(!VW)return null;const k=stepIdx(VW.steps,Math.min(VW.tm,VW.sim.T-.001));if(VW.k3!==k){VW.k3=k;VW.c3=clipsOfStep(VW.t,VW.steps,k)}return{sim:VW.sim,tm:VW.tm,role:VW.role,k,clips:VW.c3,vis:VIS}}
function d3Cams(){const m=D3.mod?D3.mod.getMode():D3.cam;document.querySelectorAll('#cam3 [data-cam]').forEach(b=>{b.setAttribute('aria-pressed',b.dataset.cam===m);if(b.dataset.cam==='me'){b.disabled=!VW||!VW.role;b.title=b.disabled?'Välj först vem du är under ”Jag är”':'Kameran följer din spelare'}})}
function d3Role(){if(!D3.mod)return;if(!VW.role&&D3.mod.getMode()==='me'){D3.cam='coach';D3.mod.setCam('coach')}d3Cams()}
function d3Apply(){
  const cw=$('.courtwrap'),v=$('#v3'),b=$('#b3d');if(!cw||!v)return;
  cw.classList.toggle('is3d',D3.on);v.hidden=!D3.on;if(b)b.setAttribute('aria-pressed',D3.on);
  if(!D3.on){if(D3.mod)D3.mod.detach();return}
  const msg=$('#v3msg');msg.hidden=false;msg.textContent='Laddar 3D…';
  if(D3.cam==='me'&&!(VW&&VW.role))D3.cam='coach';
  D3.p=D3.p||import(new URL('3d/kv3d.js?v=2',location.href).href);
  D3.p.then(m=>{D3.mod=m;if(!D3.on||!v.isConnected)return;
    return m.attach(v,{state:d3State,fn:{pos,ball,isOurs,sideOf,clipPts},onMode:k=>{D3.cam=k;d3Cams()}},f=>{if(msg.isConnected)msg.textContent='Laddar 3D… '+Math.round(f*100)+' %'})
      .then(()=>{msg.hidden=true;if(m.getMode()!==D3.cam&&D3.cam!=='free')m.setCam(D3.cam);d3Cams()})})
  .catch(e=>{console.error(e);D3.p=null;D3.mod=null;if(msg.isConnected){msg.hidden=false;msg.textContent='3D kunde inte laddas på den här enheten.'}});
}
function gotoStep(k){if(!VW)return;const s=VW.steps[k];VW.tm=s.t0;VW.until=s.t1;play()}
function play(){VW.playing=true;VW.last=null;VW.hold=null;if(VW.raf)cancelAnimationFrame(VW.raf);VW.raf=requestAnimationFrame(tick);updCtrl()}
function tick(ts){
  if(!VW||!VW.playing)return;
  const dt=VW.last==null?0:Math.min(.1,(ts-VW.last)/1000);VW.last=ts;
  VW.tm+=dt*VW.speed;
  if(VW.until!=null&&VW.tm>=VW.until){VW.tm=VW.until;VW.playing=false}
  if(VW.tm>=VW.sim.T){VW.tm=VW.sim.T;if(VW.hold==null)VW.hold=ts;else if(ts-VW.hold>900){VW.tm=0;VW.hold=null;VW.lastK=-1}}else VW.hold=null;
  drawView();
  if(VW.playing)VW.raf=requestAnimationFrame(tick);
}
function updCtrl(){const b=$('#pp');if(b){b.textContent=VW.playing?'❚❚':'▶';b.setAttribute('aria-label',VW.playing?'Pausa':'Spela')}}
/* hovra över spelare / ruta / zon i texten → markeras på planen */
const HL_RE=/\b(LW|LB|CB|RB|RW|LP|GK|[VH][123])\b|\b([A-T](?:1[0-5]|[1-9]))\b|\b([Zz]on(?:en)?\s+([123]))\b/g;
function hl(x){return esc(x).replace(HL_RE,(m,p,c,z,zn)=>`<span class="hl" data-hl="${p?'p':c?'c':'z'}${p||c||zn}">${m}</span>`)}
const ZARC=(a0,a1)=>{const o=[];for(let i=0;i<=8;i++){const a=a0+(a1-a0)*i/8;o.push([8.5-6*Math.cos(a),6*Math.sin(a)])}return o};
const ZA=Math.acos(4.6/6),ZB=Math.acos(.7/6);
const ZPOLY={1:ZARC(0,ZA).concat([[0,8.9],[0,0]]),2:ZARC(ZA,ZB).concat([[6.1,15],[0,15],[0,8.9]]),3:ZARC(ZB,Math.PI/2).concat(ZARC(ZB,Math.PI/2).reverse().map(([x,y])=>[20-x,y]),[[13.9,15],[6.1,15]])};
function showHL(el){
  const g=$('#vhl');if(!g||!VW)return;VW.hl=el;
  const k=el.dataset.hl[0],v=el.dataset.hl.slice(1),mir=VW.side!==(VW.t0.start==='H'?'H':'V'),Y='#ffd21f';let s='';
  if(k==='p'){const P=VW.sim.home[mir?mId(v):v]?pos(VW.sim,mir?mId(v):v,VW.tm):null;if(P)s=`<circle cx="${P[0]}" cy="${P[1]}" r="1.15" fill="${Y}" fill-opacity=".3" stroke="${Y}" stroke-width=".18"/>`}
  else if(k==='c'){const[x,y]=cellXY(mir?mCell(v):v);s=`<rect x="${x-.5}" y="${y-.5}" width="1" height="1" fill="${Y}" fill-opacity=".6" stroke="${Y}" stroke-width=".12"/>`}
  else{const P=ZPOLY[v],f=L=>L.map(q=>q.map(n=>n.toFixed(2)).join(',')).join(' ');const sh=L=>`<polygon points="${f(L)}" fill="${Y}" fill-opacity=".28" stroke="${Y}" stroke-width=".12"/>`;s=sh(P)+(v==='3'?'':sh(P.map(([x,y])=>[20-x,y])))}
  g.innerHTML=s;
}
function hideHL(){if(VW)VW.hl=null;const g=$('#vhl');if(g)g.innerHTML=''}
document.addEventListener('mouseover',e=>{const el=e.target.closest&&e.target.closest('.hl');if(el&&$('#vhl'))showHL(el)});
document.addEventListener('mouseout',e=>{const el=e.target.closest&&e.target.closest('.hl');if(el&&!(e.relatedTarget&&el.contains(e.relatedTarget)))hideHL()});
document.addEventListener('focusin',e=>{const el=e.target.closest&&e.target.closest('.hl');if(el&&$('#vhl'))showHL(el)});
document.addEventListener('focusout',e=>{if(e.target.closest&&e.target.closest('.hl'))hideHL()});
/* skrivskyddad tidslinje i visningen */
function vtlHTML(){
  const{t,sim,steps}=VW,T=sim.T||1,P=v=>(clamp(v/T,0,1)*100).toFixed(3)+'%';
  let ru='';for(let v=0;v<=T+1e-6;v+=.5){const mj=Math.abs(v-Math.round(v))<1e-6;ru+=`<i class="tk${mj?' mj':''}" style="left:${P(v)}">${mj?`<span>${v}</span>`:''}</i>`}
  let ml='';if(steps.length>1)steps.forEach((s,i)=>{ru+=`<div class="mk" style="left:${P(s.t0)}" title="Rörelse ${i+1}${s.note?': '+esc(s.note):''}">${i+1}</div>`;if(i)ml+=`<i class="ml" style="left:${P(s.t0)}"></i>`});
  const clip=c=>{let d,lab;if(c.t==='pass'){d=c.fly||.4;lab='→ '+c.to}else if(c.t==='shot'){d=.4;lab='Skott'}else{d=c.d;lab=VERB[c.t]+' '+(c.t==='mark'?c.on:c.to)+(c.via?' ⌒':'')}
    if(c.gen)lab='Hemgång '+c.to;
    return `<div class="clip k-${c.t}${isOurs(t,c.p)?'':' th'}${c.gen?' gen':''}" style="left:${P(c.s)};width:max(18px,${P(d)})" title="${esc(c.p+': '+(c.gen?'hemgång mot '+c.to:phrase(c))+' · '+fmt(c.s)+'–'+fmt(c.s+d)+' s')}">${esc(lab)}</div>`};
  const ours=ourIds(t),th=theirIds(t);
  const lane=id=>`<div class="lane" data-lane="${id}">${t.clips.filter(c=>c.p===id).map(clip).join('')}</div>`;
  const nm=id=>`<div><span class="sw ${isOurs(t,id)?'o':'t'}"></span>${id}</div>`;
  return `<div class="tlbar"><b>Tidslinje</b><span class="muted">Klicka för att hoppa i tiden</span></div>
  <div class="tlgrid"><div class="tlnames"><div class="rul"></div>${ours.map(nm).join('')}<div class="dv">Motst.</div>${th.map(nm).join('')}</div>
  <div class="tlsc"><div class="tltracks" id="vtr"><div class="ruler">${ru}</div>${ours.map(lane).join('')}<div class="dv"></div>${th.map(lane).join('')}${ml}<div class="ph" id="vph" style="left:${P(VW.tm)}"></div></div></div></div>`;
}
function bindVtl(){
  const tr=$('#vtr');if(!tr)return;
  const seek=e=>{const r=tr.getBoundingClientRect();VW.playing=false;VW.until=null;VW.tm=r2(clamp((e.clientX-r.left)/r.width,0,1)*VW.sim.T);drawView()};
  tr.addEventListener('pointerdown',e=>{seek(e);tr.setPointerCapture(e.pointerId);tr.onpointermove=seek});
  tr.addEventListener('pointerup',()=>{tr.onpointermove=null});
}
/* rörelse 1 i listan ska börja i höjd med planen (bara när kolumnerna står bredvid varandra) */
function alignSide(){
  const a=$('#tl'),c=$('#cv'),v=$('.vctl'),p=$('.tvhead p');if(!a||!c)return;a.style.marginTop='';if(v)v.style.marginTop='';
  if(FS||!matchMedia('(min-width:900px)').matches)return;
  if(v&&p&&v.getBoundingClientRect().left>p.getBoundingClientRect().right){const d=p.getBoundingClientRect().top-v.getBoundingClientRect().top;if(d>0)v.style.marginTop=d+'px'}
  /* planen är sticky: mät i vila, annars blir avståndet fel om sidan är scrollad (t.ex. när helskärm stängs) */
  const st=c.closest('.stage'),ps=st&&st.style.position;if(st)st.style.position='static';
  const d=(c.closest('.courtwrap')||c).getBoundingClientRect().top-a.getBoundingClientRect().top;if(st)st.style.position=ps;if(d>0)a.style.marginTop=d+'px'}
addEventListener('resize',()=>{if(VW)alignSide()});
function drawView(){
  const{t,sim,steps,role}=VW,tm=VW.tm,k=stepIdx(steps,Math.min(tm,sim.T-.001)),N=steps.length;
  $('#dyn').innerHTML=sceneSVG(sim,tm,{role,clips:clipsOfStep(t,steps,k),noDef:true});
  document.querySelectorAll('#scrub .segs b').forEach((b,i)=>{const s=steps[i];b.style.setProperty('--w',(tm>=s.t1?100:tm<=s.t0?0:(tm-s.t0)/(s.t1-s.t0)*100)+'%')});
  $('#knob').style.setProperty('--p',(tm/sim.T*100)+'%');
  $('#tmx').textContent=tm.toFixed(1).replace('.',',')+' s';
  if(VW.lastK!==k){
    VW.lastK=k;
    $('#sn').textContent=`Rörelse ${k+1}/${N}`;
    if($('#note'))$('#note').innerHTML=hl(steps[k].note||(t.clips.length?'—':'Kombinationen har inga rörelser än.'));
    root.querySelectorAll('#tl>li').forEach(li=>li.classList.toggle('on',+li.dataset.k===k));
  }
  if(VW.hl)showHL(VW.hl);
  const vph=$('#vph');if(vph)vph.style.left=(tm/sim.T*100)+'%';
  root.querySelectorAll('#vtl .lane').forEach(l=>l.classList.toggle('sel',l.dataset.lane===role));
  updCtrl();
}
function stepLines(t,steps,k,role){
  const st=steps[k],out=[];
  for(const c of clipsOfStep(t,steps,k)){
    if(c.gen)continue;
    const tt='';
    if(role){if(c.p===role)out.push(phrase(c,1)+tt);else if(c.t==='pass'&&c.to===role)out.push(`Ta emot från ${c.p}`+tt)}
    else if(isOurs(t,c.p))out.push(`${c.p}: ${lc(phrase(c,1))}`);
  }
  return out;
}
/* hemgång efter avslut (bara anfall med skott) */
const HG_BYTE='Byte? Ta närmaste vägen till bänken – den som hoppar in tar direkt en central plats i försvaret.';
function homeKinds(t,sim){
  if(t.type!=='off')return null;
  const shot=lastShot(t);if(!shot)return null;
  const sh=shot.p,k={},hm=new Set(t.clips.filter(c=>c.t==='home').map(c=>c.p));
  for(const id of ourIds(t))k[id]=hm.has(id)?(id===sh?'shhome':id==='LW'||id==='RW'?'kant':'bal'):id===sh?'shooter':id==='LP'?'ls':'stay';
  return{shot,k};
}
/* hemgångsknappen av: visa kombinationen utan hemgång */
function noHome(t0){if(!t0.clips.some(c=>c.t==='home'))return t0;const t=clone(t0);t.clips=t.clips.filter(c=>c.t!=='home');return t}
function homeTasks(t,sim){
  const H=homeKinds(t,sim);if(!H)return null;
  const out={};
  for(const id in H.k){const kind=H.k[id];
    if(kind==='shooter')out[id]='Du sköt: stör målvaktens utkast och jaga returen (om det inte blev mål) – spring sedan hem via mitten.';
    else if(kind==='stay')out[id]=`Stanna kvar när ${H.shot.p} avslutar – du är inte den som ska springa hem först.`;
    else if(kind==='ls')out[id]='Stör målvaktens utkast och jaga returen – spring sedan hem via mitten.';
    else if(kind==='kant')out[id]='Hemgång direkt: spring raka vägen hem mot egen 6-meterslinje. Centrera först, sprid sedan ut mot kanten – tvinga dem att sakta ner.';
    else if(kind==='bal')out[id]='Balansspelare: vänd hem så fort skottet går – du är första hindret i mitten.';
    else if(kind==='shhome')out[id]='Du sköt: landa och spring hem direkt via mitten.';
  }
  return out;
}
function onHomeToggle(){if(!VW)return;const tm=VW.tm,sp=VW.speed;openView(VW.t0,VW.preview,VW.side,0);VW.tm=Math.min(tm,VW.sim.T);VW.speed=sp;root.querySelectorAll('[data-sp]').forEach(x=>x.setAttribute('aria-pressed',+x.dataset.sp===sp));VW.lastK=-1;drawView()}
function hgHTML(t,sim,role){
  if(!VIS.home)return'';
  const H=homeTasks(t,sim);if(!H)return'';
  if(role)return H[role]?`<div class="hg"><b>Efter avslutet</b>${hl(H[role])}<div class="muted">${esc(HG_BYTE)}</div></div>`:'';
  return `<div class="hg"><b>Efter avslutet – hemgång</b><ul>${Object.keys(H).map(id=>`<li><b>${hl(id)}:</b> ${hl(H[id])}</li>`).join('')}</ul><div class="muted">Spring alltid i mitten först. ${esc(HG_BYTE)}</div></div>`;
}
function renderSide(){
  const{t,role,steps}=VW;
  $('#task').innerHTML=role&&t.roles&&t.roles[role]?`<div class="task"><b>Din uppgift som ${esc(role)}</b>${hl(t.roles[role])}</div>`:'';
  $('#tl').innerHTML=steps.map((st,i)=>{
    const L=stepLines(t,steps,i,role),hg=st.mi>=0&&t.markers[st.mi]&&t.markers[st.mi].gen,idle=!hg&&role&&!L.length;
    const HK2=hg&&role?homeKinds(t,VW.sim):null,urgent=HK2&&['kant','bal'].includes(HK2.k[role]);
    const main=hg?(role?(urgent?'Hemgång – spring hem direkt!':'Ingen akut hemgång för dig'):'Hemgång'):idle?'Stå kvar / håll din motspelare':L.join(' · ')||'—';
    const bt=VW.t0.branch&&Math.abs(st.t0-VW.t0.branch.at)<.01?`<span class="atag">⑂ ${esc(altName(VW.t0.branch,VW.alt))}</span>`:'';
    return `<li data-k="${i}" class="${VW.lastK===i?'on':''}"><button><span class="n">${i+1}</span><span>${bt}<span class="a${idle?' idle':''}">${hl(main)}</span>${st.note?`<div class="s">${hl(st.note)}</div>`:''}${i===steps.length-1?hgHTML(t,VW.sim,role):''}</span></button></li>`;
  }).join('');
  root.querySelectorAll('#tl>li').forEach(li=>li.querySelector('button').onclick=()=>gotoStep(+li.dataset.k));
}

/* ---------- editor ---------- */
const TOOLS=[['run','Spring'],['dribble','Studs'],['feint','Fint'],['screen','Spärr'],['mark','Markera'],['pass','Passa'],['shot','Skott'],['home','Hemgång']];
const PAD=14;
function stopEd(){if(ED&&ED.raf)cancelAnimationFrame(ED.raf);if(ED)ED.playing=false}
function openEditor(t,isNew){
  stopView();
  ED={t:norm(t),isNew,orig:isNew?null:t.id,time:0,selP:null,selC:null,selM:null,tool:'run',tab:'clip',speed:1,pxs:110,hideTh:false,hist:[],fut:[],prop:null,playing:false,raf:0,aiBusy:false,src:null,setupBall:false,msg:'',ok:false,sim:null};
  renderEditor();
}
const curT=()=>ED.prop?ED.prop.t:ED.t;
const selClip=()=>ED.selC&&curT().clips.find(c=>c.id===ED.selC);
const snap=()=>JSON.stringify({t:ED.t,n:!!ED.isNew});
function restore(s){const o=JSON.parse(s),r=o&&o.t&&o.t.clips?o:{t:o,n:!!ED.isNew},chg=r.n!==!!ED.isNew;ED.t=r.t;ED.isNew=r.n;ED.aiNew=null;return chg}
function snapHist(){ED.hist.push(snap());if(ED.hist.length>200)ED.hist.shift();ED.fut=[];ED.src=null;ED.aiNew=null}
function mut(fn,msg,ok=true){snapHist();fn();if(msg!==undefined){ED.msg=msg;ED.ok=ok}refresh()}
function fixSel(){if(ED.selC&&!ED.t.clips.find(c=>c.id===ED.selC))ED.selC=null;if(ED.selM!=null&&!ED.t.markers[ED.selM])ED.selM=null}
function undo(){if(ED.prop){discardProp();return}if(!ED.hist.length){emsg('Inget mer att ångra.');return}stopEd();ED.fut.push(snap());const chg=restore(ED.hist.pop());ED.src=null;fixSel();ED.msg='Ångrat.';ED.ok=true;chg?renderEditor():refresh()}
function redo(){if(ED.prop||!ED.fut.length)return;stopEd();ED.hist.push(snap());const chg=restore(ED.fut.pop());ED.src=null;fixSel();ED.msg='Gjort om.';ED.ok=true;chg?renderEditor():refresh()}
function emsg(m,ok){ED.msg=m;ED.ok=!!ok;const e=$('#emsg');if(e){e.textContent=m;e.className='msg'+(ok?' ok':'')}}
function settle(p,keep){
  const ms=ED.t.clips.filter(x=>x.p===p&&MOVES.includes(x.t)).sort((a,b)=>a.s-b.s||(a===keep?-1:b===keep?1:0));
  for(let i=1;i<ms.length;i++){const e=ms[i-1].s+ms[i-1].d;if(ms[i].s<e-1e-3)ms[i].s=r2(e)}
}

function renderEditor(){
  stopEd();
  const t=ED.t,q0=($('#aiq')||{}).value||'',st0=$('#aist');const st=st0?[st0.textContent,st0.className]:null;
  root.innerHTML=header()+`<main class="g"><div class="wrap">
  <p class="mob banner">Editorn är byggd för dator – på mobil fungerar den men blir trång.</p>
  <div class="edtop"><div class="names"><span class="muted">${ED.isNew?'Ny kombination':'Redigerar'} – klicka på namnen för att byta</span><input class="ename" id="edname" data-n="name" value="${esc(t.name)}" aria-label="Klassiskt namn" placeholder="Klassiskt namn"><input class="ecall" id="edcall" data-n="call" value="${esc(t.call||'')}" aria-label="Call-sign" placeholder="+ Call-sign (internt smeknamn)" maxlength="40"></div><div class="act"><button class="btn" id="cancel">Avbryt</button></div></div>
  <div class="status" id="svst"></div>
  <div class="ed2 aitop"><div><div class="ai"><textarea id="aiq" placeholder="Beskriv kombinationen med egna ord – t.ex. ”Jugge-start men åt vänster” eller ”CB studsar höger, passar RB i fart, LP spärrar H2 och RB skjuter i luckan”. Finns det redan rörelser kan du be om ändringar: ”låt LP spärra V3 istället”."></textarea><button class="btn pri" id="aig">Tolka</button></div>
  <div class="aist" id="aist">Playbook AI bygger eller ändrar kombinationen direkt – Ångra tar tillbaka det som var. Texten du skriver skickas till Anthropic (Claude) för att tolkas.</div></div>
  <div class="act2"><button class="btn" id="aundo" title="Ångra senaste ändringen (⌘Z)"${ED.hist.length?'':' disabled'}>↶ Ångra</button>${ED.isNew?'':`<button class="btn danger trash" id="deltac" title="Radera kombination" aria-label="Radera kombination"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14M10 11v6M14 11v6"/></svg></button>`}<button class="btn" id="prev">Förhandsgranska</button><button class="btn pri" id="save">Spara</button></div></div>
  <div class="ed2 edmain">
   <section><div class="tools" id="tools"></div>
    <div class="courtwrap"><svg id="ecv" viewBox="${VB}" style="cursor:crosshair;touch-action:none">${courtSVG()}<g id="hov"></g><g id="edyn"></g><g id="hdl"></g></svg>${zoomCtl()}${visTog()}<div class="apop" id="apop" hidden></div></div>
    <div class="edinfo"><span class="msg" id="emsg"></span><span class="muted" id="ecell">Ruta: –</span></div></section>
   <div class="tlwrap" id="tlw"></div>
  </div>
  <aside id="side" class="edside"></aside>
  </div></main>`;
  bindHeader();
  bindEditor();bindZoom($('#ecv'),false);
  refresh();
  fitTL();
  if(q0)$('#aiq').value=q0;if(st){const e=$('#aist');e.textContent=st[0];e.className=st[1]}
}
/* anpassa tidslinjens zoom så hela kombinationen syns i kolumnen */
function fitTL(){const sc=$('#tlsc');if(!sc||!ED)return;const w=sc.clientWidth;if(w<120)return;ED.pxs=clamp((w-PAD-8)/((ED.sim.T||4)+.6),40,320);drawTL()}
function refresh(){if(!ED)return;ED.sim=prep(curT());drawTools();drawCourt();drawTL();drawSide();const au=$('#aundo');if(au)au.disabled=!!ED.prop||!ED.hist.length;const T2=curT(),n=$('#edname'),cl=$('#edcall');if(n&&document.activeElement!==n)n.value=T2.name;if(cl&&document.activeElement!==cl)cl.value=T2.call||'';if(n)n.disabled=cl.disabled=!!ED.prop}

function drawTools(){
  const el=$('#tools');
  if(ED.prop){el.innerHTML='<span class="muted" style="font-weight:600">Förslag från AI – ✓ Behåll eller ✕ Ångra till höger.</span>';return}
  if(ED.tab==='setup'){el.innerHTML=`<button data-tool="place" aria-pressed="${!ED.setupBall}">Flytta spelare</button><button data-tool="ball" aria-pressed="${ED.setupBall}">Ge bollen</button>`;return}
  el.innerHTML='';
}
function hint(){
  if(ED.prop)return'Förslaget spelas upp på planen. Gröna klipp är nya, överstrukna försvinner.';
  if(ED.tab==='setup')return ED.setupBall?'Klicka på den spelare som ska ha bollen från start.':(ED.selP?`Klicka på rutan där ${ED.selP} ska stå från start.`:'Dra en spelare till en ny ruta – eller klicka på spelaren och sedan på rutan.');
  const at=fmt(ED.time)+' s';
  if(ED.selP==='GK'&&!ED.armed)return 'GK följer bollen automatiskt: en liten båge högst ~0,5 m framför mål, och ut ~3 m mot bollen när en spelare med boll går in mot 6 m-linjen.';
  if(!ED.armed)return ED.popFor?`Välj vad ${ED.popFor} ska göra i menyn.`:ED.selP?`${ED.selP} vald – dubbelklicka för att välja vad ${ED.selP} ska göra, klicka på en ruta så springer ${ED.selP} dit, eller dra för att flytta.`:'Dubbelklicka på en spelare – på planen eller på spelarens rad i tidslinjen – för att välja vad spelaren ska göra. Dra en spelare för att ändra utgångsläget.';
  if(ED.tool==='pass')return`Klicka på medspelaren som bollhållaren ska passa till (vid ${at}).`;
  if(ED.tool==='shot')return`Klicka på planen så skjuter bollhållaren vid ${at}.`;
  if(ED.tool==='screen')return ED.selP?`Klicka på försvarsspelaren som ${ED.selP} ska spärra (från ${at}). Sidan väljer du sedan i cirkeln till höger.`:'Klicka på spelaren som ska spärra.';
  if(ED.tool==='mark')return ED.selP?`Klicka på motspelaren som ${ED.selP} ska markera (från ${at}).`:'Klicka på spelaren som ska markera.';
  const tl=TOOLS.find(x=>x[0]===ED.tool)[1].toLowerCase();
  return ED.selP?`Klicka på rutan dit ${ED.selP} ska (${tl}) – startar vid ${at}. Dra i vit ring/romb för att ändra mål och båge.`:'Klicka på en spelare – på planen eller i tidslinjen – och välj vad spelaren ska göra. Klippet startar vid tidslinjens röda markör.';
}
function drawCourt(){
  const t=curT(),sim=ED.sim,setup=ED.tab==='setup'&&!ED.prop,tm=setup?0:ED.time;
  const steps=stepList(t,sim.T),k=stepIdx(steps,tm);
  const clips=setup?[]:clipsOfStep(t,steps,k);
  const sc=selClip();if(sc&&!setup&&!clips.includes(sc))clips.push(sc);
  $('#edyn').innerHTML=sceneSVG(sim,tm,{clips,sel:ED.selP,selC:ED.selC});
  $('#hdl').innerHTML=ED.prop||setup||!sc?'':BALLS.includes(sc.t)?ballHandles(sim,sc):sim.mv[sc.p]&&sim.mv[sc.p].includes(sc)?handlesSVG(sim,sc):'';
  const e=$('#emsg');e.textContent=ED.msg||hint();e.className='msg'+(ED.ok?' ok':'');
  drawPop();
}
/* åtgärdsmeny vid vald spelare: välj spelare först, sedan rörelse */
function drawPop(){
  const el=$('#apop');if(!el)return;
  const id=ED.popFor;
  if(!id||ED.selP!==id||ED.prop||ED.tab==='setup'||ED.playing||!ED.sim.home[id]){el.hidden=true;return}
  const P=pos(ED.sim,id,ED.time),svg=$('#ecv'),pt=svg.createSVGPoint();pt.x=P[0];pt.y=P[1];
  const q=pt.matrixTransform(svg.getScreenCTM()),wr=el.parentElement.getBoundingClientRect();
  const h=holderAt(ED.sim,ED.time+.001),ball=h===id;
  const why={dribble:'Bara bollhållaren kan studsa',pass:'Bara bollhållaren kan passa',shot:'Bara bollhållaren kan skjuta'};
  el.innerHTML=`<div class="aph"><b>${esc(id)}</b><span>vid ${fmt(ED.time)} s</span><button data-ax="x" aria-label="Stäng">✕</button></div>`+
    TOOLS.map(([v,l])=>{
      if(v==='home'){const has=ED.t.clips.some(c=>c.p===id&&c.t==='home'),no=homeBlock(id);
        return `<button data-ax="home" class="hm${has?' on':''}" ${no&&!has?`disabled title="${esc(no)}"`:`title="${has?'Ta bort hemgången':'Springer hem när skottet går'}"`}>${has?'✓ Hemgång':'↩ Hemgång'}</button>`}
      const gk=id==='GK'&&MOVES.includes(v),off=gk||why[v]&&!ball;return `<button data-ax="${v}" ${off?`disabled title="${gk?'Målvakten följer bollen automatiskt':why[v]}"`:''} class="${ED.tool===v?'on':''}">${l}</button>`}).join('');
  el.hidden=false;
  let x=q.x-wr.left+22,y=q.y-wr.top-18;
  const w=el.offsetWidth,hh=el.offsetHeight;
  if(x+w>wr.width-6)x=q.x-wr.left-22-w;
  y=clamp(y,6,Math.max(6,wr.height-hh-6));
  el.style.left=x+'px';el.style.top=y+'px';
}
function popPick(v){
  const id=ED.popFor;ED.popFor=null;if(!id)return;
  if(v==='x'){refresh();return}
  if(v==='home')return toggleHome(id);
  ED.tool=v;ED.armed=true;ED.selP=id;ED.selC=null;
  if(v==='shot')return addClip({p:id,t:'shot',s:r2(ED.time)});
  ED.msg=v==='pass'?`Klicka på medspelaren som ${id} ska passa till.`:v==='mark'?`Klicka på motspelaren som ${id} ska markera.`:`Klicka på rutan dit ${id} ska (${TOOLS.find(x=>x[0]===v)[1].toLowerCase()}).`;
  ED.ok=false;refresh();
}
/* var spelaren står still vid tiden tm: uppställningen, eller slutet på senaste avslutade rörelse (null mitt i en rörelse/efter markering) */
function standSrc(sim,id,tm){
  if(id==='GK'&&sim.gk)return null; /* GK flyttas automatiskt efter bollen */
  let last=null;
  for(const c of (sim.mv[id]||[])){if(c.s<tm-1e-3){if(c.s+c.d>tm+1e-3)return null;last=c}}
  if(!last)return{start:true,get:()=>sim.t.setup.pos[id],set:v=>{sim.t.setup.pos[id]=v}};
  if(last.t==='mark')return null;
  return{start:false,get:()=>last.to,set:v=>setScrTo(sim,last,v)};
}
/* var rörelsens startpunkt bestäms: uppställningen (första rörelsen) eller förra rörelsens slutruta */
function fromSrc(sim,c){
  const L=sim.mv[c.p]||[],i=L.indexOf(c);if(i<0)return null;
  if(i===0)return{get:()=>sim.t.setup.pos[c.p],set:v=>{sim.t.setup.pos[c.p]=v}};
  const pv=L[i-1];if(pv.t==='mark')return null;
  return{get:()=>pv.to,set:v=>setScrTo(sim,pv,v)};
}
function ballHandles(sim,c){
  const A=pos(sim,c.p,c.s);if(!A)return'';
  let h=`<rect class="hd" data-h="bfrom" x="${A[0]-.5}" y="${A[1]-.5}" width="1" height="1" rx=".15" fill="#fff" fill-opacity=".35" stroke="#fff" stroke-width=".1" stroke-dasharray=".2 .12"><title>Dra till en medspelare för att ändra vem som ${c.t==='pass'?'passar':'skjuter'}</title></rect>`;
  if(c.t==='pass'&&sim.home[c.to]){const B=pos(sim,c.to,c.s+(c.fly||.4));h+=`<circle class="hd" data-h="bto" cx="${B[0]}" cy="${B[1]}" r=".6" fill="#fff" fill-opacity=".35" stroke="#fff" stroke-width=".1" stroke-dasharray=".2 .12"><title>Dra till en medspelare för att ändra mottagare</title></circle>`}
  return h;
}
function mates0(c){return Object.keys(ED.t.setup.pos).find(id=>id!==c.p&&sideOf(id)===sideOf(c.p))}
function mateAt(sim,c,p,tm){const P={};for(const id in sim.home)if(sideOf(id)===sideOf(c.p))P[id]=pos(sim,id,tm);return hitPiece(P,p)}
function handlesSVG(sim,c){
  if(c.t==='mark'){const A=pos(sim,c.p,c.s);return fromSrc(sim,c)?`<rect class="hd" data-h="from" x="${A[0]-.38}" y="${A[1]-.38}" width=".76" height=".76" rx=".12" fill="#fff" fill-opacity=".85" stroke="#111" stroke-width=".1"><title>Dra för att ändra startruta</title></rect>`:''}
  const A=pos(sim,c.p,c.s),B=cellXY(c.to),M=c.via?cellXY(c.via):[(A[0]+B[0])/2,(A[1]+B[1])/2];
  return (fromSrc(sim,c)?`<rect class="hd" data-h="from" x="${A[0]-.38}" y="${A[1]-.38}" width=".76" height=".76" rx=".12" fill="#fff" fill-opacity=".85" stroke="#111" stroke-width=".1"><title>Dra för att ändra startruta</title></rect>`:'')+`<rect class="hd" data-h="via" x="${M[0]-.3}" y="${M[1]-.3}" width=".6" height=".6" transform="rotate(45 ${M[0]} ${M[1]})" fill="${c.via?'#fff':'#ffffffb0'}" stroke="#111" stroke-width=".08"><title>Dra för att böja vägen (dubbelklicka = rak)</title></rect>
  <circle class="hd" data-h="to" cx="${B[0]}" cy="${B[1]}" r=".45" fill="#fff" fill-opacity=".85" stroke="#111" stroke-width=".1"><title>Dra för att ändra slutruta</title></circle>`;
}
function hitPiece(P,p){let best=null,bd=.85;for(const id in P){if(!P[id])continue;const d=Math.hypot(P[id][0]-p[0],P[id][1]-p[1]);if(d<bd){bd=d;best=id}}return best}
function courtClick(p){
  const t=ED.t,sim=ED.sim,setup=ED.tab==='setup',tm=setup?0:ED.time;
  const P={};for(const id in sim.home)P[id]=pos(sim,id,tm);
  const hit=hitPiece(P,p),inC=p[0]>=0&&p[0]<20&&p[1]>=0&&p[1]<15,cell=inC?xyCell(p):null;
  if(setup){
    if(ED.setupBall){if(hit)mut(()=>t.setup.ball=hit,hit+' har bollen från start.');return}
    if(hit){ED.selP=hit;ED.msg='';return refresh()}
    if(ED.selP==='GK'&&cell)return emsg('Målvakten följer bollen automatiskt – den placeras inte för hand.');
    if(ED.selP&&cell)mut(()=>t.setup.pos[ED.selP]=cell,ED.selP+' står på '+cell+' från start.');
    return;
  }
  const h=holderAt(sim,tm+.001);
  if(!ED.armed){
    if(hit){ED.selP=hit;ED.selC=null;ED.popFor=null;ED.msg='';return refresh()}
    if(!ED.selP||!cell){ED.popFor=null;return emsg('Dubbelklicka på en spelare för att välja vad den ska göra.')}
    return addClip({p:ED.selP,t:'run',to:cell,s:r2(tm),d:1});
  }
  const tool=ED.tool;
  if(tool==='pass'){
    if(!h)return emsg('Ingen har bollen vid '+fmt(tm)+' s.');
    if(!hit)return emsg('Klicka på medspelaren som ska få bollen.');
    if(hit===h)return emsg('Klicka på medspelaren som ska få bollen.');
    if(hit===h||sideOf(hit)!==sideOf(h))return emsg('Välj en medspelare till '+h+'.');
    return addClip({p:h,t:'pass',to:hit,s:r2(tm),fly:.4});
  }
  if(tool==='shot'){if(!h)return emsg('Ingen har bollen vid '+fmt(tm)+' s.');return addClip({p:h,t:'shot',s:r2(tm)})}
  if(tool==='mark'){
    if(hit&&ED.selP&&sideOf(hit)!==sideOf(ED.selP))return addClip({p:ED.selP,t:'mark',on:hit,s:r2(tm),d:1.5});
    if(hit){ED.selP=hit;ED.selC=null;ED.popFor=null;ED.msg='';return refresh()}
    return emsg('Klicka först på spelaren som ska markera, sedan på motspelaren.');
  }
  if(tool==='screen'&&hit&&ED.selP&&sideOf(hit)!==sideOf(ED.selP)){
    if(hit==='GK')return emsg('Välj en utespelare att spärra.');
    const D=pos(ED.sim,hit,tm+1)||P[hit],S=pos(ED.sim,ED.selP,tm)||D;
    return addClip({p:ED.selP,t:'screen',on:hit,ang:angOf(D,S),s:r2(tm),d:1});
  }
  if(hit){ED.selP=hit;ED.selC=null;ED.popFor=null;ED.msg='';return refresh()}
  if(!ED.selP)return emsg('Välj först en spelare.');
  if(!cell)return;
  if(tool==='dribble'&&h!==ED.selP)return emsg('Bara bollhållaren ('+(h||'ingen')+') kan studsa vid '+fmt(tm)+' s.');
  const c={p:ED.selP,t:tool,to:cell,s:r2(tm),d:1};
  if(tool==='feint')c.side='R';
  if(tool==='screen'){const tp=cellXY(cell);let best=null,bd=1e9;for(const id in P)if(P[id]&&sideOf(id)!==sideOf(ED.selP)&&id!=='GK'){const d=Math.hypot(P[id][0]-tp[0],P[id][1]-tp[1]);if(d<bd){bd=d;best=id}}c.on=best;if(best){c.ang=angOf(P[best],tp);delete c.to}}
  addClip(c);
}
function addClip(c){
  if(c.p==='GK'&&MOVES.includes(c.t))return emsg('Målvakten följer bollen automatiskt – den behöver inga egna rörelser. GK kan bara passa när GK har bollen.');
  c.id=nid();
  mut(()=>{
    if(MOVES.includes(c.t)){const cov=ED.t.clips.find(x=>x.p===c.p&&MOVES.includes(x.t)&&x.s<c.s-1e-3&&x.s+x.d>c.s+1e-3);if(cov)c.s=r2(cov.s+cov.d)}
    ED.t.clips.push(c);ED.popFor=null;ED.armed=false;if(MOVES.includes(c.t))settle(c.p,c);ED.selC=c.id;ED.selM=null;ED.tab='clip';
  },`${c.p}: ${lc(phrase(c))} – från ${fmt(c.s)} s.`);
}
/* hemgång: av/på per spelare, läggs vid skottets tid */
function homeBlock(id){const t=ED.t;if(t.type!=='off')return'Hemgång finns bara i anfallskombinationer';if(!ATT.includes(id))return'Hemgång gäller bara anfallare';if(!lastShot(t))return'Lägg först in ett skott – hemgången startar när skottet går';return''}
function toggleHome(id){
  const t=ED.t,ex=t.clips.find(c=>c.p===id&&c.t==='home');ED.armed=false;ED.selP=id;
  if(ex)return mut(()=>{t.clips=t.clips.filter(c=>c!==ex);t.hg=1;t.hgAuto=0;ED.selC=null},`${id} springer inte hem längre.`);
  const no=homeBlock(id);if(no)return emsg(no);
  const sh=lastShot(t),c={id:nid(),p:id,t:'home',to:HOME_TO[id]||'J15',s:r2(sh.s),d:homeDur(id)};
  mut(()=>{t.clips.push(c);t.hg=1;t.hgAuto=0;ED.selC=c.id;ED.selM=null;ED.tab='clip'},`${id}: hemgång när ${sh.p} skjuter (${fmt(sh.s)} s).`);
}
function delClip(id){mut(()=>{const x=ED.t.clips.find(c=>c.id===id);if(x&&x.t==='home')ED.t.hgAuto=0;ED.t.clips=ED.t.clips.filter(c=>c.id!==id);ED.selC=null},'Klippet borttaget. ⌘Z ångrar.')}

/* timeline */
function clipHTML(c,sim,X,pxs,extra){
  const t=sim.t;let w,lab;
  if(c.t==='pass'){w=(c.fly||.4)*pxs;lab='→ '+c.to}else if(c.t==='shot'){w=.4*pxs;lab='Skott'}else{w=c.d*pxs;lab=VERB[c.t]+' '+(c.t==='mark'?c.on:c.to)+(c.via?' ⌒':'')}
  const nw=ED.prop?ED.prop.newIds:ED.aiNew,isNew=!extra&&!!nw&&nw.has(c.id);
  const cls=['clip','k-'+c.t,isOurs(t,c.p)?'':'th',!extra&&ED.selC===c.id?'sel':'',!extra&&sim.warn[c.id]?'bad':'',extra||'',isNew?'new':''].filter(Boolean).join(' ');
  const tip=c.p+': '+phrase(c)+' · '+fmt(c.s)+'–'+fmt(cEnd(c))+' s'+(!extra&&sim.warn[c.id]?' · ⚠ '+sim.warn[c.id]:'');
  return `<div class="${cls}" ${extra?'':`data-c="${c.id}"`} style="left:${X(c.s)}px;width:${Math.max(18,w)}px" title="${esc(tip)}">${esc(lab)}${extra||ED.prop?'':'<span class="rh"></span>'}</div>`;
}
function drawTL(){
  const t=curT(),sim=ED.sim,T=sim.T,pxs=ED.pxs,X=v=>PAD+v*pxs,W=X(T+2);
  const ours=ourIds(t),th=theirIds(t);
  let ru='';
  for(let v=0;v<=T+2+1e-6;v+=.5){const mj=Math.abs(v-Math.round(v))<1e-6;ru+=`<i class="tk${mj?' mj':''}" style="left:${X(v)}px">${mj?`<span>${v}</span>`:''}</i>`}
  const ms=t.markers.map((m,i)=>({...m,i})).sort((a,b)=>a.t-b.t);
  let ml='';
  ms.forEach((m,j)=>{const bm=t.branch&&Math.abs(m.t-t.branch.at)<BR_E;ru+=`<div class="mk${ED.selM===m.i&&!ED.prop?' sel':''}${bm?' brmk':''}" data-mk="${m.i}" style="left:${X(m.t)}px" title="Rörelse ${j+1}${m.note?': '+esc(m.note):''}${bm?' – här förgrenar sig avsluten':' – dra för att flytta, klicka för att skriva kommentar'}">${j+1}${bm?' ⑂':''}</div>`;ml+=`<i class="ml" style="left:${X(m.t)}px"></i>`});
  const lane=id=>{let h='';for(const c of t.clips.filter(c=>c.p===id))h+=clipHTML(c,sim,X,pxs,'');if(ED.prop)for(const c of ED.prop.gone.filter(c=>c.p===id))h+=clipHTML(c,sim,X,pxs,'gone');return `<div class="lane${ED.selP===id?' sel':''}" data-lane="${id}">${h}</div>`};
  const nm=id=>`<div data-pn="${id}" class="${ED.selP===id?'sel':''}"><span class="sw ${isOurs(t,id)?'o':'t'}"></span>${id}</div>`;
  const sc=$('#tlsc'),sl=sc?sc.scrollLeft:0,B=t.branch;
  if(B)ml+=`<i class="brl" style="left:${X(B.at)}px"></i>`;
  const ab=B?`<div class="altbar"><span class="muted">Avslut</span>${B.alts.map((a,i)=>`<button class="atab" data-alt="${i}" aria-pressed="${i===B.cur}">⑂ ${esc(altName(B,i))}</button>`).join('')}${B.alts.length<BR_MAX?`<button class="atab add" id="altadd" title="Nytt avslut – börjar som en kopia av det valda" ${ED.prop?'disabled':''}>+ Avslut</button>`:''}
   <div class="altf"><input id="altname" value="${esc(B.alts[B.cur].name)}" placeholder="Avslutets namn" aria-label="Avslutets namn" maxlength="40" ${ED.prop?'disabled':''}><input id="altread" value="${esc(B.alts[B.cur].read)}" placeholder="Läsning (valfri): när väljer man det här avslutet?" aria-label="Läsning" maxlength="140" ${ED.prop?'disabled':''}><button class="btn sm danger" id="altdel" ${ED.prop?'disabled':''}>Ta bort avslutet</button></div>
   <div class="muted althelp">Allt före ⑂-linjen är gemensamt – ändrar du där ändras alla avslut. Allt efter linjen gäller bara det valda avslutet.</div></div>`:'';
  $('#tlw').innerHTML=ab+`<div class="tlbar"><button class="pb" id="tplay" aria-label="Spela">${ED.playing?'❚❚':'▶'}</button><span class="tm" id="ttime" style="min-width:52px">${fmt(ED.time)} s</span><select id="tspeed" aria-label="Uppspelningsfart" style="width:auto;padding:4px 8px;font-size:14px">${SPEEDS.map(v=>`<option value="${v}" ${v===ED.speed?'selected':''}>${spLab(v)}</option>`).join('')}</select>
   <button class="btn sm" id="addmk" ${ED.prop?'disabled':''}>+ Rörelsemarkör vid ${fmt(ED.time)} s</button>
   <button class="btn sm" id="tundo" ${ED.prop||!ED.hist.length?'disabled':''} title="⌘Z">↶ Ångra</button><button class="btn sm" id="tredo" ${ED.prop||!ED.fut.length?'disabled':''} title="⇧⌘Z">↷ Gör om</button>
   <span class="muted tlhelp" style="margin-left:auto" title="Dubbelklicka på en spelares rad = välj vad spelaren gör · dra klipp = flytta · kanten = längd · Alt = utan magnet · Delete = ta bort · mellanslag = spela">ⓘ Tips</span></div>
  <div class="tlgrid"><div class="tlnames"><div class="rul"><button id="zo" title="Zooma ut">−</button><button id="zi" title="Zooma in">+</button></div>${ours.map(nm).join('')}<div class="dv" id="dvt">${ED.hideTh?'▸':'▾'} Motst.</div>${ED.hideTh?'':th.map(nm).join('')}</div>
  <div class="tlsc" id="tlsc"><div class="tltracks" id="tracks" style="width:${W}px"><div class="ruler" id="ruler">${ru}</div>${ours.map(lane).join('')}<div class="dv"></div>${ED.hideTh?'':th.map(lane).join('')}${ml}<div class="ph" id="ph" style="left:${X(ED.time)}px"></div></div></div></div>`;
  $('#tlsc').scrollLeft=sl;
}
function updPh(){const p=$('#ph');if(p)p.style.left=(PAD+ED.time*ED.pxs)+'px';const tt=$('#ttime');if(tt)tt.textContent=fmt(ED.time)+' s';const b=$('#tplay');if(b)b.textContent=ED.playing?'❚❚':'▶';const a=$('#addmk');if(a)a.textContent='+ Rörelsemarkör vid '+fmt(ED.time)+' s'}
function setTime(v){ED.time=r2(clamp(v,0,ED.sim.T));drawCourt();updPh()}
function edPlay(){
  if(ED.playing){ED.playing=false;cancelAnimationFrame(ED.raf);updPh();return}
  if(ED.time>=ED.sim.T-.01)ED.time=0;
  if(ED.tab==='setup'&&!ED.prop){ED.tab='clip';drawSide();drawTools()}
  ED.playing=true;ED.last=null;ED.raf=requestAnimationFrame(edTick);updPh();
}
function edTick(ts){
  if(!ED||!ED.playing)return;
  const dt=ED.last==null?0:Math.min(.1,(ts-ED.last)/1000);ED.last=ts;
  ED.time=Math.min(ED.sim.T,ED.time+dt*ED.speed);if(ED.time>=ED.sim.T)ED.playing=false;
  drawCourt();updPh();
  if(ED.playing)ED.raf=requestAnimationFrame(edTick);
}
function snapT(v,alt,self,dur){
  if(alt)return v;const th=8/ED.pxs,tg=[0,ED.time,...ED.t.markers.map(m=>m.t)];
  for(const c of ED.t.clips)if(c!==self)tg.push(c.s,cEnd(c));
  let best=null,bd=th;for(const g of tg)for(const off of dur?[0,dur]:[0]){const d=Math.abs(v+off-g);if(d<bd){bd=d;best=g-off}}
  return best==null?v:best;
}

/* side panel */
function drawSide(){
  const el=$('#side');
  const tabs=[['clip','Klipp'],['text','Text'],['meta','Om kombinationen'],['setup','Uppställning']];
  el.innerHTML=`<div class="ptabs">${tabs.map(([v,l])=>`<button data-ptab="${v}" aria-selected="${ED.tab===v}">${l}</button>`).join('')}</div>`+
    (ED.tab==='clip'?clipPanel():ED.tab==='text'?textPanel():ED.tab==='meta'?metaPanel():setupPanel());
  if(ED.tab==='clip')bindDial();
}
/* spärr: välj sida genom att dra i en cirkel runt försvararen */
function autoScr(c){const sim=ED.sim,tp=c.to?cellXY(c.to):pos(sim,c.p,c.s+c.d);
  if(!c.on){let best=null,bd=1e9;for(const id in sim.home)if(id!=='GK'&&sideOf(id)!==sideOf(c.p)){const q=pos(sim,id,c.s+c.d);const d=Math.hypot(q[0]-tp[0],q[1]-tp[1]);if(d<bd){bd=d;best=id}}if(best)c.on=best}
  if(c.on&&sim.home[c.on])c.ang=angOf(pos(sim,c.on,c.s+c.d),pos(sim,c.p,c.s)||tp)}
const dialAng=c=>scrOK(c)?c.ang:c.on&&ED.sim.home[c.on]&&isCell(c.to)?angOf(pos(ED.sim,c.on,c.s+c.d),cellXY(c.to)):null;
function scrDial(c){
  const A0=dialAng(c);
  if(A0==null)return`<div style="grid-column:1/-1" class="help">Välj vem som ska spärras, så väljer du sedan sidan i en cirkel.</div>`;
  const R0=46,a=A0*Math.PI/180,hx=70+Math.sin(a)*R0,hy=70-Math.cos(a)*R0;
  return`<div style="grid-column:1/-1"><label class="f">Sida – dra pricken runt ${esc(c.on)}</label><div class="sdial"><svg id="sdial" viewBox="0 0 140 140" width="140" height="140" role="slider" aria-label="Spärrens sida" aria-valuemin="0" aria-valuemax="345" aria-valuenow="${A0}" aria-valuetext="${esc(sideWord(A0))}" tabindex="0">
  <text x="70" y="11" class="dl">mål ↑</text><text x="70" y="137" class="dl">planen ↓</text>
  <circle cx="70" cy="70" r="${R0}" class="dr"/>${[0,90,180,270].map(d=>{const r=d*Math.PI/180;return`<line x1="${70+Math.sin(r)*(R0-5)}" y1="${70-Math.cos(r)*(R0-5)}" x2="${70+Math.sin(r)*(R0+5)}" y2="${70-Math.cos(r)*(R0+5)}" class="dt"/>`}).join('')}
  <circle cx="70" cy="70" r="15" class="dd"/><text x="70" y="70" class="dn">${esc(c.on)}</text>
  <line x1="70" y1="70" x2="${hx}" y2="${hy}" class="dk"/><circle id="sdh" cx="${hx}" cy="${hy}" r="11" class="dh"/></svg>
  <div class="sdv" id="sdv">${esc(sideWord(A0))}</div></div></div>`}
function bindDial(){
  const sv=$('#sdial');if(!sv)return;const c=selClip();if(!c)return;let drag=false,moved=false;
  const set=a=>{if(a===c.ang)return;if(!moved){snapHist();moved=true}c.ang=a;ED.sim=prep(ED.t);drawCourt();
    const r=a*Math.PI/180,hx=70+Math.sin(r)*46,hy=70-Math.cos(r)*46,h=$('#sdh');h.setAttribute('cx',hx);h.setAttribute('cy',hy);const k=sv.querySelector('.dk');k.setAttribute('x2',hx);k.setAttribute('y2',hy);
    sv.setAttribute('aria-valuenow',a);const w=sideWord(a);sv.setAttribute('aria-valuetext',w);$('#sdv').textContent=w};
  const at=e=>{const b=sv.getBoundingClientRect();return angOf([b.left+b.width/2,b.top+b.height/2],[e.clientX,e.clientY])};
  sv.addEventListener('pointerdown',e=>{e.preventDefault();drag=true;moved=false;try{sv.setPointerCapture(e.pointerId)}catch(_){}set(at(e))});
  sv.addEventListener('pointermove',e=>{if(drag)set(at(e))});
  const end=()=>{if(!drag)return;drag=false;if(moved){ED.msg=`${c.p} spärrar ${c.on} på ${sideWord(c.ang)}.`;ED.ok=true;refresh()}};
  sv.addEventListener('pointerup',end);sv.addEventListener('pointercancel',end);
  sv.addEventListener('keydown',e=>{const k={ArrowRight:15,ArrowUp:15,ArrowLeft:-15,ArrowDown:-15}[e.key];if(!k)return;e.preventDefault();e.stopPropagation();moved=false;set(((dialAng(c)+k)%360+360)%360);ED.msg=`${c.p} spärrar ${c.on} på ${sideWord(c.ang)}.`;ED.ok=true;$('#emsg').textContent=ED.msg});
}
function clipPanel(){
  const t=ED.t,c=selClip(),sim=ED.sim;
  if(c){
    const mates=Object.keys(t.setup.pos).filter(id=>id!==c.p&&sideOf(id)===sideOf(c.p)),opps=Object.keys(t.setup.pos).filter(id=>sideOf(id)!==sideOf(c.p));
    const opt=(L,v)=>L.map(id=>`<option ${id===v?'selected':''}>${id}</option>`).join('');
    let h=`<div class="panel"><h3>${esc(c.p)} · ${esc(phrase(c))}</h3>${sim.warn[c.id]?`<div class="warnbox">⚠ ${esc(sim.warn[c.id])}</div>`:''}<div class="fgrid">`;
    if(MOVES.includes(c.t))h+=`<div><label class="f">Typ</label><select data-f="type">${MOVES.map(v=>`<option value="${v}" ${v===c.t?'selected':''}>${TOOLS.find(x=>x[0]===v)[1]}</option>`).join('')}</select></div>`;
    if(c.t==='mark'||c.t==='screen')h+=`<div><label class="f">${c.t==='mark'?'Markerar':'Spärrar'}</label><select data-f="on">${c.t==='screen'?'<option value="">–</option>':''}${opt(c.t==='screen'?opps.filter(x=>x!=='GK'):opps,c.on)}</select></div>`;
    if(MOVES.includes(c.t)){const fs=fromSrc(sim,c);h+=`<div><label class="f">Från ruta</label><input type="text" data-f="from" value="${esc(fs?fs.get():'')}" maxlength="3" ${fs?'':'disabled placeholder="följer markering"'}></div>`}
    if(c.t==='screen')h+=scrDial(c);
    if(MOVES.includes(c.t)&&c.t!=='mark'&&!scrOK(c))h+=`<div><label class="f">Till ruta</label><input type="text" data-f="to" value="${esc(c.to)}" maxlength="3"></div><div><label class="f">Båge via</label><input type="text" data-f="via" value="${esc(c.via||'')}" maxlength="3" placeholder="rak"></div>`;
    if(c.t==='feint')h+=`<div><label class="f">Fint åt</label><select data-f="side"><option value="L" ${c.side==='L'?'selected':''}>vänster</option><option value="R" ${c.side!=='L'?'selected':''}>höger</option></select></div>`;
    if(BALLS.includes(c.t))h+=`<div><label class="f">Från</label><select data-f="p">${opt([c.p,...mates],c.p)}</select></div>`;
    if(c.t==='pass')h+=`<div><label class="f">Till</label><select data-f="to">${opt(mates,c.to)}</select></div><div><label class="f">Flygtid (s)</label><input type="number" data-f="fly" step="0.05" min="0.15" max="2" value="${c.fly||.4}"></div>`;
    if(c.t==='home')h+=`<div style="grid-column:1/-1" class="help">Startar när skottet går (${fmt(c.s)} s) och flyttar med om skottet flyttas.</div><div><label class="f">Spring mot ruta</label><input type="text" data-f="to" value="${esc(c.to)}" maxlength="3"></div>`;
    else h+=`<div><label class="f">Start (s)</label><input type="number" data-f="s" step="0.1" min="0" value="${c.s}"></div>`;
    if(MOVES.includes(c.t)||c.t==='home')h+=`<div><label class="f">Längd (s)</label><input type="number" data-f="d" step="0.1" min="0.2" value="${c.d}"></div>`;
    h+=`</div><button class="btn sm danger" id="cdel" style="margin-top:14px">Ta bort klippet</button></div>`;
    return h;
  }
  if(ED.selM!=null&&t.markers[ED.selM]){
    const m=t.markers[ED.selM],no=[...t.markers].sort((a,b)=>a.t-b.t).indexOf(m)+1;
    return `<div class="panel"><h3>Rörelse ${no}</h3><label class="f">Börjar vid (s)</label><input type="number" data-f="mk-t" step="0.1" min="0" value="${m.t}">
    <label class="f">Kommentar till spelarna</label><textarea data-f="mk-note" placeholder="T.ex. Vänta tills V2 kliver ut">${esc(m.note||'')}</textarea>
    ${t.branch?(Math.abs(m.t-t.branch.at)<BR_E||(no===1&&t.branch.at===0)?'<p class="help">⑂ Här förgrenar sig kombinationen. Rörelsen och allt efter den hör till det valda avslutet.</p>':''):`<button class="btn sm" id="brk" style="margin-top:10px" title="Gör alternativa avslut från den här rörelsen">⑂ Förgrena härifrån</button>`}
    ${t.branch&&(Math.abs(m.t-t.branch.at)<BR_E)?'':'<button class="btn sm danger" id="mkdel" style="margin-top:10px">Ta bort rörelsemarkören</button>'}</div>`;
  }
  const warns=Object.entries(sim.warn);
  return `<div class="panel"><h3>Bygg kombinationen</h3><p class="help" style="margin:0">Skriv i rutan ovanför och tryck <b>Tolka</b>, eller bygg för hand: dubbelklicka på en spelare (på planen eller på spelarens rad i tidslinjen), välj vad spelaren ska göra och klicka sedan på en ruta eller spelare. Dra en spelare för att ändra utgångsläget. Klippet startar där den röda markören står i tidslinjen.</p>
  <p class="help">Klicka på ett klipp för att ändra det. Rörelsemarkörerna (svarta flaggor) delar upp kombinationen i rörelser som spelarna ser – klicka på en för att skriva kommentaren, dubbelklicka på linjalen för att lägga till.</p>
  ${warns.length?`<div class="warnbox">Att titta på:<ul>${warns.map(([id,w])=>{const c=t.clips.find(x=>x.id===id);return`<li>${esc(c?c.p+' '+VERB[c.t]+' @'+fmt(c.s)+': ':'')}${esc(w)}</li>`}).join('')}</ul></div>`:''}</div>`;
}
function textPanel(){
  return `<div class="panel"><h3>Text</h3><p class="help" style="margin:0 0 8px">Hela kombinationen som text. Ändra och tryck <b>Använd texten</b>.</p>
  <textarea id="src" class="mono" spellcheck="false" style="min-height:400px;white-space:pre;overflow-x:auto">${esc(ED.src??toText(ED.t))}</textarea>
  <div style="display:flex;gap:8px;margin-top:8px;flex-wrap:wrap"><button class="btn sm pri" id="srcok">Använd texten</button><button class="btn sm" id="srcreset">Återställ</button></div>
  <div id="srcerr"></div>
  <details style="margin-top:10px"><summary class="help" style="cursor:pointer">Hur skriver man?</summary><pre class="mono help" style="white-space:pre-wrap">start LW A1, LB C10, … boll CB
## 0 Kommentar för rörelse 1
CB studs M11 0-1.6
LB spring H12 0-1.2 via G11
LB fint E8 vänster 2-2.8
LP spärr I8 på V3 0.2-1
H3 markera CB 0-1.6
CB pass LB @1.6 flyg 0.4
LW skott @4.2</pre></details></div>`;
}
function metaPanel(){
  const t=ED.t,tags=t.type==='off'?OFFTAGS:DEFTAGS;
  return `<div class="panel"><label class="f" style="margin-top:0">Klassiskt namn (huvudnamn)</label><input type="text" data-f="name" value="${esc(t.name)}"><label class="f">Call-sign (internt smeknamn)</label><input type="text" data-f="call" maxlength="40" value="${esc(t.call||'')}">
  <label class="f">Ritad med start</label><select data-f="start"><option value="V" ${t.start!=='H'?'selected':''}>Vänster</option><option value="H" ${t.start==='H'?'selected':''}>Höger</option></select><div class="muted" style="font-size:13px;margin-top:4px">Spelarna kan välja start vänster/höger – kombinationen speglas då.</div>
  <label class="f">Taggar (kommaseparerade)</label><input type="text" data-f="tags" value="${esc((t.tags||[]).join(', '))}"><div class="muted" style="font-size:13px;margin-top:4px">Förslag: ${tags.join(', ')}</div>
  <label class="f">Beskrivning</label><textarea data-f="desc">${esc(t.desc||'')}</textarea>
  <label class="chk"><input type="checkbox" data-f="draft" ${t.draft?'checked':''}>Markera som utkast</label>
  <h3 style="margin-top:14px">Uppgift per position</h3>${ourIds(t).map(id=>`<label class="f">${id}</label><input type="text" data-f="role-${id}" value="${esc((t.roles||{})[id]||'')}">`).join('')}</div>`;
}
function setupPanel(){
  const t=ED.t;
  return `<div class="panel"><h3>Uppställning</h3><p class="muted" style="margin:0 0 8px;font-size:14px">Dra en spelare till en ny ruta (eller klicka på spelaren och sedan på rutan). Bollen från start: <b>${esc(t.setup.ball||'ingen')}</b>.</p>
  <label class="f">Typ</label><select data-f="type-t"><option value="off" ${t.type==='off'?'selected':''}>Anfall (vi är trianglar i anfall)</option><option value="def" ${t.type==='def'?'selected':''}>Försvar (vi är trianglar i försvar)</option></select>
  <label class="f">Med på planen</label><div class="pieces">${ALLP.map(id=>`<label><input type="checkbox" data-f="pc-${id}" ${t.setup.pos[id]?'checked':''}>${id}</label>`).join('')}</div>
  <label class="f">Ställ upp försvaret i system</label><div style="display:flex;gap:8px"><select id="rsys">${Object.keys(SYS).map(s=>`<option ${s===t.system?'selected':''}>${s}</option>`).join('')}</select><button class="btn sm" id="rsysb">Ställ upp</button></div></div>`;
}
function onSideChange(e){
  const el=e.target,fk=el.dataset.f;if(!fk||ED.prop)return;
  const t=ED.t,c=selClip(),v=el.type==='checkbox'?el.checked:el.value;
  if(fk==='name'){mut(()=>t.name=String(v).trim()||t.name);return}
  if(fk==='call'){mut(()=>t.call=String(v).trim());return}
  if(fk==='start'){mut(()=>t.start=v==='H'?'H':'V');return}
  if(fk==='tags'){mut(()=>t.tags=String(v).split(',').map(s=>s.trim()).filter(Boolean));return}
  if(fk==='desc'){mut(()=>t.desc=String(v).trim());return}
  if(fk==='draft'){mut(()=>t.draft=v);return}
  if(fk.startsWith('role-')){const id=fk.slice(5);mut(()=>{const s=String(v).trim();if(s)t.roles[id]=s;else delete t.roles[id]});return}
  if(fk==='type-t'){mut(()=>t.type=v,v==='off'?'Vi anfaller (trianglar = anfall).':'Vi försvarar (trianglar = försvar).');return}
  if(fk.startsWith('pc-')){const id=fk.slice(3);mut(()=>{if(v)t.setup.pos[id]=ATTPOS[id]||SYS[t.system||'6-0'][id];else{delete t.setup.pos[id];if(t.setup.ball===id)t.setup.ball=null;t.clips=t.clips.filter(c=>c.p!==id&&c.to!==id&&c.on!==id)}});return}
  if(fk==='mk-t'||fk==='mk-note'){const m=t.markers[ED.selM];if(!m)return;const B=t.branch;if(fk==='mk-t'&&B&&Math.abs(m.t-B.at)<BR_E){el.value=m.t;emsg('Förgreningens markör ligger fast.');return}mut(()=>{if(fk==='mk-t'){let x=r2(Math.max(0,NUM(v)||0));if(B)x=m.t<B.at?Math.min(x,r2(B.at-.1)):Math.max(x,r2(B.at+.1));m.t=x}else m.note=String(v).trim()});return}
  if(!c)return;
  if(fk==='to'&&(MOVES.includes(c.t)||c.t==='home')){const s=String(v).trim().toUpperCase();if(!isCell(s)){emsg('Skriv en ruta mellan A1 och T15.');el.value=c.to;return}}
  if(fk==='from'){const fs=fromSrc(ED.sim,c),s=String(v).trim().toUpperCase();if(!fs)return;if(!isCell(s)){emsg('Skriv en ruta mellan A1 och T15.');el.value=fs.get();return}mut(()=>fs.set(s),`${c.p} startar nu från ${s}.`);return}
  if(fk==='via'){const s=String(v).trim().toUpperCase();if(s&&!isCell(s)){emsg('Skriv en ruta (eller lämna tomt för rak väg).');el.value=c.via||'';return}}
  mut(()=>{
    if(c.t==='home')t.hgAuto=0;
    switch(fk){
      case'type':c.t=v;if(v==='mark'){c.on=c.on||theirIds(t)[0]||Object.keys(t.setup.pos).find(id=>sideOf(id)!==sideOf(c.p));delete c.via;delete c.side}else{if(!c.to)c.to=xyCell(pos(ED.sim,c.p,c.s+c.d));if(v==='feint')c.side=c.side||'R';if(v!=='screen'&&v!=='mark')delete c.on;if(v!=='screen')delete c.ang;else autoScr(c)}break;
      case'on':if(v){c.on=v;if(c.t==='screen'&&c.ang==null)autoScr(c)}else{if(c.t==='screen'&&scrOK(c)){c.to=c.to||xyCell(pos(ED.sim,c.p,c.s+c.d))}delete c.on;delete c.ang}break;
      case'to':c.to=c.t==='pass'?v:String(v).trim().toUpperCase();break;
      case'via':{const s=String(v).trim().toUpperCase();if(s)c.via=s;else delete c.via;break}
      case'side':c.side=v;break;
      case'p':if(BALLS.includes(c.t)){c.p=v;if(c.t==='pass'&&c.to===v)c.to=mates0(c)}break;
      case'fly':c.fly=r2(clamp(NUM(v)||.4,.15,2));break;
      case's':c.s=r2(Math.max(0,NUM(v)||0));break;
      case'd':c.d=r2(Math.max(.2,NUM(v)||1));break;
    }
    if(MOVES.includes(c.t))settle(c.p,c);
  });
}

/* AI */
function setAi(m,err){const e=$('#aist');if(e){e.textContent=m;e.className='aist'+(err?' err':'')}}
function aiErr(code,detail){return({not_coach:'Bara lagets tränare kan använda Playbook AI.',not_signed_in:'Du är utloggad – logga in igen.',quota:'Föreningens Playbook AI-kvot för den här månaden är slut. Kontakta e-Playbook för att höja den.',no_key:'API-nyckeln saknas i Supabase (ANTHROPIC_API_KEY under Edge Functions → Secrets).',bad_key:'API-nyckeln i Supabase fungerar inte – kontrollera den.',busy:'Playbook AI är upptagen just nu – försök igen om en stund.',refusal:'Playbook AI ville inte svara på den beskrivningen – formulera om.',too_large:'Beskrivningen är för lång.',bad_output:'AI:ns svar gick inte att läsa – försök igen.'})[code]||('Något gick fel'+(detail?' ('+detail+')':'')+'. Försök igen.')}
async function interpret(){
  const q=$('#aiq').value.trim();if(!q){setAi('Skriv först vad som ska hända.',true);return}if(ED.aiBusy)return;
  if(ED.prop)discardProp();
  const me=ED;me.aiBusy=true;$('#aig').disabled=true;
  const t0=Date.now(),iv=setInterval(()=>setAi('Tolkar … '+Math.round((Date.now()-t0)/1000)+' s (brukar ta 20–60 s)'),500);
  const others=DATA.tactics.filter(x=>x.id!==me.t.id).map(x=>({name:x.name,source:toText(x)}));
  try{
    const tk=await token();
    const r=await fetch(FN_URL,{method:'POST',headers:{apikey:SB_KEY,'Content-Type':'application/json',...(tk?{Authorization:'Bearer '+tk}:{})},body:JSON.stringify({team_id:CUR.id,prompt:q,current:me.isNew&&!me.t.clips.length?null:toText(me.t),templates:others,glossary:DATA.glossary||''})});
    const j=await r.json().catch(()=>({}));
    if(!r.ok||j.error)throw new Error(aiErr(j.error,j.detail));
    if(ED!==me)return;
    const res=fromText(j.source||'',me.t);
    if(!res.t.clips.length&&res.errs.length)throw new Error('AI:ns svar gick inte att läsa: '+res.errs.slice(0,3).join(' · '));
    clearInterval(iv);
    applyAi(res.t,j.summary||'',j.mode,res.errs,Math.round((Date.now()-t0)/1000));
  }catch(e){if(ED===me)setAi(e.message||String(e),true)}
  finally{clearInterval(iv);me.aiBusy=false;const b=$('#aig');if(b)b.disabled=false}
}
function applyAi(nt,summary,mode,errs,secs){
  const old=ED.t,r1=v=>Math.round((v||0)*10)/10;
  const sig=c=>[c.p,c.t,c.to||'',c.on||'',c.via||'',c.side||'',r1(c.s),r1(c.d),r1(c.t==='pass'?(c.fly||.4):0)].join('|');
  const os=new Set(old.clips.map(sig));
  const asNew=mode==='new'&&!ED.isNew&&old.clips.length>0;
  if(!asNew&&!nt.call&&old.call)nt.call=old.call;if(!asNew&&old.start==='H'&&nt.start!=='H')nt.start='H';
  nt.id=asNew?newTid():old.id;
  stopEd();snapHist();ED.t=nt;ED.prop=null;
  ED.aiNew=new Set(nt.clips.filter(c=>!os.has(sig(c))).map(c=>c.id));
  ED.selC=null;ED.selM=null;ED.selP=null;ED.popFor=null;ED.armed=false;ED.time=0;ED.src=null;
  ED.msg=asNew?'Inlagt som ny kombination – originalet ändras inte. Spara för att behålla den.':'Ändringen är inlagd (nya klipp är gröna). Spara för att behålla den.';ED.ok=true;
  if(asNew){ED.isNew=true;renderEditor()}else refresh();
  setAi('Klart på '+secs+' s. '+summary+(errs.length?' ('+errs.length+' rad(er) i svaret kunde inte läsas och hoppades över.)':''));
  edPlay();
}
function discardProp(){stopEd();ED.prop=null;ED.time=0;ED.msg='Förslaget togs bort – inget ändrades.';ED.ok=true;refresh()}

const k0=inp=>ED.t[inp.dataset.n]||'';
/* Dubbelklick räknas själva på pointerdown: webbläsarens dblclick tappas när första klicket ritar om planen/tidslinjen. */
function dbl(key,e){const now=performance.now(),L=ED.lastDown,hit=!!(L&&L.key===key&&now-L.t<500&&Math.hypot(e.clientX-L.x,e.clientY-L.y)<8);ED.lastDown=hit?null:{key,t:now,x:e.clientX,y:e.clientY};if(hit)ED.dblAt=now;return hit}
const dblEcho=()=>{if(ED.dblAt&&performance.now()-ED.dblAt<700){ED.dblAt=0;return true}return false};
function openPop(id,scroll){ED.selP=id;ED.selC=null;ED.popFor=id;ED.armed=false;ED.msg='';refresh();if(scroll){const c=$('#ecv');if(c)c.scrollIntoView({block:'nearest',behavior:'smooth'})}}
/* editor bindings (once per renderEditor) */
function bindEditor(){
  const svg=$('#ecv');
  const toM=e=>{const pt=svg.createSVGPoint();pt.x=e.clientX;pt.y=e.clientY;const q=pt.matrixTransform(svg.getScreenCTM().inverse());return[q.x,q.y]};
  const pieceAt=p=>{const tm=ED.tab==='setup'?0:ED.time,P={};for(const id in ED.sim.home)P[id]=pos(ED.sim,id,tm);const id=hitPiece(P,p);return id?{id,tm}:null};
  svg.addEventListener('pointerdown',e=>{
    const h=e.target.closest('[data-h]');
    if(h){if(ED.prop)return;const c=selClip();if(!c)return;e.preventDefault();svg.setPointerCapture(e.pointerId);ED.cdrag={kind:h.dataset.h,c,moved:false};return}
    if(ED.prop||e.button!==0)return;
    const pc=pieceAt(toM(e));
    if(dbl(pc?'p:'+pc.id:'-',e)&&pc&&ED.tab!=='setup'){e.preventDefault();return openPop(pc.id)}
    if(!pc)return;const src=standSrc(ED.sim,pc.id,pc.tm);if(!src)return;
    e.preventDefault();ED.pdrag={id:pc.id,src,x0:e.clientX,y0:e.clientY,pid:e.pointerId,moved:false};
  });
  svg.addEventListener('pointercancel',()=>{ED.pdrag=null;ED.cdrag=null});
  svg.addEventListener('pointermove',e=>{
    const p=toM(e),inC=p[0]>=0&&p[0]<20&&p[1]>=0&&p[1]<15;
    $('#ecell').textContent='Ruta: '+(inC?xyCell(p):'–');
    $('#hov').innerHTML=inC&&!ED.prop?`<rect x="${Math.floor(p[0])}" y="${Math.floor(p[1])}" width="1" height="1" fill="#fff" fill-opacity=".45"/>`:'';
    const pd=ED.pdrag;
    if(pd){
      if(!pd.moved){if(Math.hypot(e.clientX-pd.x0,e.clientY-pd.y0)<6)return;pd.moved=true;snapHist();ED.popFor=null;try{svg.setPointerCapture(pd.pid)}catch(_){}svg.style.cursor='grabbing'}
      if(!inC)return;const cell=xyCell(p);if(pd.src.get()===cell)return;pd.src.set(cell);ED.sim=prep(ED.t);drawCourt();return;
    }
    if(!ED.cdrag&&!ED.prop){const pc=inC?pieceAt(p):null;svg.style.cursor=pc?(standSrc(ED.sim,pc.id,pc.tm)?'grab':'pointer'):'crosshair'}
    const d=ED.cdrag;if(!d||!inC)return;
    const cell=xyCell(p);
    if(d.kind==='bfrom'||d.kind==='bto'){const tm=d.kind==='bfrom'?d.c.s:d.c.s+(d.c.fly||.4),id=mateAt(ED.sim,d.c,p,tm);if(!id)return;
      if(d.kind==='bfrom'){if(id===d.c.p)return;if(!d.moved){snapHist();d.moved=true}if(d.c.to===id)d.c.to=d.c.p;d.c.p=id}
      else{if(id===d.c.to||id===d.c.p)return;if(!d.moved){snapHist();d.moved=true}d.c.to=id}}
    else if(d.kind==='from'){const fs=fromSrc(ED.sim,d.c);if(!fs||fs.get()===cell)return;if(!d.moved){snapHist();d.moved=true}fs.set(cell)}
    else if(d.kind==='to'&&scrOK(d.c)){const a=angOf(pos(ED.sim,d.c.on,d.c.s+d.c.d),p);if(a===d.c.ang)return;if(!d.moved){snapHist();d.moved=true}d.c.ang=a}
    else{const key=d.kind==='to'?'to':'via';if(d.c[key]===cell)return;if(!d.moved){snapHist();d.moved=true}d.c[key]=cell}
    ED.sim=prep(ED.t);drawCourt();
  });
  svg.addEventListener('pointerup',()=>{const pd=ED.pdrag;ED.pdrag=null;if(pd&&pd.moved){svg.style.cursor='grab';ED.skipClick=true;ED.selP=pd.id;ED.selC=null;ED.msg=pd.src.start?`${pd.id} startar nu från ${pd.src.get()}.`:`${pd.id} springer nu till ${pd.src.get()}.`;ED.ok=true;refresh();return}const d=ED.cdrag;ED.cdrag=null;if(d&&d.moved){ED.skipClick=true;ED.msg=d.kind==='bfrom'?`Nu ${d.c.t==='pass'?'passar':'skjuter'} ${d.c.p}.`:d.kind==='bto'?`${d.c.p} passar nu till ${d.c.to}.`:d.kind==='from'?`${d.c.p} startar nu från ${(fromSrc(ED.sim,d.c)||{get:()=>''}).get()}.`:d.kind==='to'?`${d.c.p} springer nu till ${d.c.to}.`:`${d.c.p} går i båge via ${d.c.via}.`;ED.ok=true;refresh()}});
  svg.addEventListener('pointerleave',()=>{$('#hov').innerHTML='';$('#ecell').textContent='Ruta: –'});
  svg.addEventListener('click',e=>{if(ED.skipClick){ED.skipClick=false;return}if(dblEcho())return;if(ED.prop||e.target.closest('[data-h]'))return;const wasArmed=ED.armed;courtClick(toM(e));if(wasArmed)ED.lastDown=null});
  svg.addEventListener('dblclick',e=>{const h=e.target.closest('[data-h="via"]'),c=selClip();if(h&&c&&c.via)return mut(()=>delete c.via,c.p+' springer rakt igen.')});
  $('#apop').addEventListener('click',e=>{const b=e.target.closest('[data-ax]');if(b&&!b.disabled)popPick(b.dataset.ax)});
  $('#tools').onclick=e=>{const b=e.target.closest('[data-tool]');if(!b)return;const v=b.dataset.tool;if(v==='place'||v==='ball')ED.setupBall=v==='ball';else{ED.tool=v;ED.armed=true;ED.popFor=null;if(v==='pass'||v==='shot')ED.selP=null}ED.msg='';refresh()};
  root.querySelectorAll('[data-n]').forEach(inp=>{
    inp.onchange=()=>{if(ED.prop)return;const k=inp.dataset.n,v=inp.value.trim();if(k==='name'&&!v){inp.value=ED.t.name;emsg('Kombinationen måste ha ett klassiskt namn.');return}if((ED.t[k]||'')===v)return;mut(()=>ED.t[k]=v,k==='name'?'Namnet ändrat till ”'+v+'”.':(v?'Call-sign: ”'+v+'”.':'Call-sign borttaget.'))};
    inp.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();inp.blur()}if(e.key==='Escape'){inp.value=k0(inp);inp.blur()}};
  });
  const side=$('#side');
  side.addEventListener('change',onSideChange);
  side.addEventListener('input',e=>{if(e.target.id==='src')ED.src=e.target.value});
  side.addEventListener('click',e=>{
    const tb=e.target.closest('[data-ptab]');if(tb){ED.tab=tb.dataset.ptab;ED.msg='';stopEd();refresh();return}
    const id=e.target.id;
    if(id==='cdel'&&ED.selC)return delClip(ED.selC);
    if(id==='brk'&&ED.selM!=null&&!ED.t.branch&&!ED.prop){const m=ED.t.markers[ED.selM];if(!m)return;const first=[...ED.t.markers].sort((a,b)=>a.t-b.t)[0]===m,at=first?0:m.t;return mut(()=>{brCreate(ED.t,at);ED.selC=null;ED.selM=null;ED.time=at},'Förgrenad! Avslut 2 är en kopia av avslut 1 – ändra det som ska skilja. Byt avslut med flikarna ovanför tidslinjen.')}
    if(id==='mkdel'&&ED.selM!=null){const i=ED.selM;return mut(()=>{ED.t.markers.splice(i,1);ED.selM=null},'Rörelsemarkören borttagen.')}
    if(id==='srcreset'){ED.src=null;drawSide();return}
    if(id==='srcok'){const r=fromText($('#src').value,ED.t);if(r.errs.length){$('#srcerr').innerHTML=`<div class="warnbox">Inget ändrades:<ul>${r.errs.slice(0,10).map(x=>`<li>${esc(x)}</li>`).join('')}</ul></div>`;return}
      return mut(()=>{ED.t=r.t;fixSel()},'Texten är inläst.')}
    if(id==='rsysb'){const sy=$('#rsys').value;return mut(()=>{ED.t.system=sy;for(const d of DEF)if(ED.t.setup.pos[d])ED.t.setup.pos[d]=SYS[sy][d]},'Försvaret uppställt i '+sy+'.')}
  });
  const tlw=$('#tlw');
  tlw.addEventListener('click',e=>{
    const id=e.target.id;
    if(id==='tplay')return edPlay();
    const at=e.target.closest('[data-alt]');if(at&&ED.t.branch&&!ED.prop){const k=+at.dataset.alt;if(k===ED.t.branch.cur)return;stopEd();brUse(ED.t,k);ED.selC=null;ED.selM=null;ED.popFor=null;ED.src=null;ED.msg='Visar '+altName(ED.t.branch,k)+'.';ED.ok=true;refresh();return}
    if(id==='altadd'&&ED.t.branch&&!ED.prop)return mut(()=>{brAdd(ED.t);ED.selC=null;ED.selM=null},'Nytt avslut – en kopia av det förra. Ändra det som ska skilja.');
    if(id==='altdel'&&ED.t.branch&&!ED.prop){const b=e.target;if(!b.dataset.c){b.dataset.c=1;b.textContent='Säker? Klicka igen';return}const k=ED.t.branch.cur,nm=altName(ED.t.branch,k);return mut(()=>{brDel(ED.t,k);ED.selC=null;ED.selM=null},'”'+nm+'” borttaget.'+(ED.t.branch.alts.length>2?'':' Kombinationen har bara ett avslut nu.'))}
    if(id==='tundo')return undo();
    if(id==='tredo')return redo();
    if(id==='addmk'){const tm=ED.time;return mut(()=>{ED.t.markers.push({t:tm,note:''});ED.selM=ED.t.markers.length-1;ED.selC=null;ED.tab='clip'},'Ny rörelsemarkör vid '+fmt(tm)+' s – skriv en kommentar till höger.')}
    if(id==='zi'||id==='zo'){ED.pxs=clamp(ED.pxs*(id==='zi'?1.3:1/1.3),40,320);drawTL();return}
    if(id==='dvt'){ED.hideTh=!ED.hideTh;drawTL();return}
    const pn=e.target.closest('[data-pn]');if(pn){if(dblEcho())return;const id=pn.dataset.pn;ED.selP=ED.selP===id?null:id;ED.popFor=null;ED.selC=null;ED.msg='';refresh()}
  });
  tlw.addEventListener('change',e=>{if(e.target.id==='tspeed')ED.speed=+e.target.value;
    if((e.target.id==='altname'||e.target.id==='altread')&&ED.t.branch&&!ED.prop){const a=ED.t.branch.alts[ED.t.branch.cur],k=e.target.id==='altname'?'name':'read',v=e.target.value.trim();if((a[k]||'')===v)return;mut(()=>{a[k]=v})}});
  tlw.addEventListener('keydown',e=>{if((e.target.id==='altname'||e.target.id==='altread')&&e.key==='Enter'){e.preventDefault();e.target.blur()}});
  tlw.addEventListener('pointerdown',e=>{
    const pn=e.target.closest('[data-pn]');
    if(pn){if(e.button===0&&!ED.prop&&dbl('n:'+pn.dataset.pn,e)){e.preventDefault();openPop(pn.dataset.pn,true)}return}
    if(e.button!==0||!e.target.closest('#tracks'))return;
    const tx=x=>(x-$('#tracks').getBoundingClientRect().left-PAD)/ED.pxs;
    const ce=e.target.closest('[data-c]'),mk=e.target.closest('[data-mk]');
    let d=null;
    if(!ED.prop&&mk){const i=+mk.dataset.mk,B=ED.t.branch,v0=ED.t.markers[i].t;if(B&&Math.abs(v0-B.at)<BR_E){ED.selM=i;ED.selC=null;ED.tab='clip';ED.time=v0;ED.msg='Förgreningens markör ligger fast.';ED.ok=true;refresh();return}d={kind:'mk',i,x0:e.clientX,v0}}
    else if(!ED.prop&&ce){const c=ED.t.clips.find(x=>x.id===ce.dataset.c);if(!c)return;d={kind:e.target.classList.contains('rh')?'rs':'mv',c,x0:e.clientX,s0:c.s,d0:c.d||0,f0:c.fly||.4};ED.selC=c.id;ED.selP=c.p;ED.selM=null;if(ED.tab!=='clip'){ED.tab='clip'}}
    else{
      const ln=e.target.closest('[data-lane]'),onR=!!e.target.closest('#ruler');
      if(dbl(ln?'l:'+ln.dataset.lane:onR?'r':'-',e)&&!ED.prop&&(ln||onR)){
        e.preventDefault();ED.tdrag=null;
        if(ln)return openPop(ln.dataset.lane,true);
        const tm=r2(Math.max(0,tx(e.clientX)));return mut(()=>{ED.t.markers.push({t:tm,note:''});ED.selM=ED.t.markers.length-1;ED.selC=null;ED.tab='clip'},'Ny rörelsemarkör vid '+fmt(tm)+' s.');
      }
      d={kind:'scrub'};if(ED.playing){ED.playing=false;cancelAnimationFrame(ED.raf)}setTime(tx(e.clientX));if(ln&&ED.selP!==ln.dataset.lane&&!ED.prop){ED.selP=ln.dataset.lane;ED.selC=null}}
    d.moved=false;d.tx=tx;ED.tdrag=d;e.preventDefault();
  });
}
window.addEventListener('pointermove',e=>{
  if(!ED||!ED.tdrag)return;const d=ED.tdrag;
  if(d.kind==='scrub'){setTime(d.tx(e.clientX));return}
  if(!d.moved&&Math.abs(e.clientX-d.x0)<3)return;
  if(!d.moved){snapHist();d.moved=true}
  const dx=(e.clientX-d.x0)/ED.pxs;
  if(d.kind==='mk'){let v=r2(Math.max(0,snapT(d.v0+dx,e.altKey,null,0)));const B=ED.t.branch;if(B)v=d.v0<B.at?Math.min(v,r2(B.at-.1)):Math.max(v,r2(B.at+.1));ED.t.markers[d.i].t=v}
  else if(d.kind==='mv'){const self=d.c;d.c.s=r2(Math.max(0,snapT(d.s0+dx,e.altKey,self,MOVES.includes(self.t)?d.d0:0)))}
  else if(d.kind==='rs'){if(d.c.t==='pass')d.c.fly=r2(clamp(d.f0+dx,.15,2));else if(MOVES.includes(d.c.t))d.c.d=r2(Math.max(.2,snapT(d.s0+d.d0+dx,e.altKey,d.c,0)-d.c.s))}
  ED.sim=prep(ED.t);drawTL();drawCourt();
});
window.addEventListener('pointerup',()=>{
  if(!ED||!ED.tdrag)return;const d=ED.tdrag;ED.tdrag=null;
  if(d.kind==='scrub'){refresh();return}
  if(d.moved){if(d.c&&MOVES.includes(d.c.t))settle(d.c.p,d.c);ED.msg='';ED.src=null;refresh();return}
  if(d.kind==='mk'){ED.selM=d.i;ED.selC=null;ED.tab='clip';ED.time=ED.t.markers[d.i].t;refresh();return}
  refresh();
});
document.addEventListener('keydown',e=>{
  if(!ED||VW)return;
  const tag=(document.activeElement&&document.activeElement.tagName)||'',inField=/INPUT|TEXTAREA|SELECT/.test(tag);
  if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='z'&&!inField){e.preventDefault();e.shiftKey?redo():undo();return}
  if(inField)return;
  if((e.key==='Delete'||e.key==='Backspace')&&ED.selC&&!ED.prop){e.preventDefault();delClip(ED.selC);return}
  if(e.key===' '){e.preventDefault();edPlay();return}
  if(e.key==='Escape'){if(ED.prop)discardProp();else{ED.selC=null;ED.selP=null;ED.selM=null;ED.popFor=null;ED.armed=false;ED.msg='';refresh()}}
});

/* top buttons – delegated on root so they survive re-renders */
root.addEventListener('click',async e=>{
  if(!ED)return;const id=e.target.id;
  if(id==='aig')return interpret();
  if(id==='aundo')return undo();
  if(id==='cancel'){const o=ED.orig;stopEd();ED=null;location.hash=o?'t-'+o:'kombinationer';route();return}
  if(id==='prev'){stopEd();const x=clone(curT());if(x.branch)ALTSEL[x.id]=x.branch.cur;openView(x,true);return}
  if(id==='save'){
    if(ED.prop){$('#svst').textContent='Behåll eller ångra AI-förslaget först.';return}
    const t=ED.t;if(!t.name.trim()){$('#svst').textContent='Kombinationen behöver ett namn.';return}
    $('#svst').textContent='Sparar…';const r=await saveTactic(brCanon(t));$('#svst').textContent=r.msg;
    if(r.ok){stopEd();ED=null;if(location.hash==='#t-'+t.id)route();else location.hash='t-'+t.id}
    return;
  }
  if(id==='deltac'){const b=e.target;if(!b.dataset.c){b.dataset.c=1;b.textContent='Säker? Klicka igen';return}
    $('#svst').textContent='Raderar…';try{await rpc('tactic_delete',{p_team:CUR.id,p_id:ED.orig});DATA.tactics=DATA.tactics.filter(x=>x.id!==ED.orig);backup();stopEd();ED=null;location.hash='kombinationer';route()}catch(er){$('#svst').textContent=errMsg(er)}}
});
root.addEventListener('keydown',e=>{if(ED&&e.target.id==='aiq'&&e.key==='Enter'&&(e.metaKey||e.ctrlKey)){e.preventDefault();interpret()}});

/* ---------- boot ---------- */
async function boot(){
  const h0=location.hash,qs=new URLSearchParams(location.search);
  const rec=/type=recovery/.test(h0),hErr=/[#&]error(_code)?=/.test(h0)?decodeURIComponent((/error_description=([^&]+)/.exec(h0)||[])[1]||'').replace(/\+/g,' '):null;
  if(hErr!==null)history.replaceState(null,'',location.pathname+location.search);
  /* inbjudan: ?join= får ligga kvar i adressen tills man gått med – annars tappas den om sidan öppnas på nytt
     (t.ex. “Öppna i Safari” från en apps inbyggda webbläsare, som har egen lagring) */
  const j=qs.get('join');if(j)ls.set('kv-join',j);
  ss.del('kv-pin');
  try{const m=await import(SB_JS);SB=m.createClient(SB_BASE,SB_KEY,{auth:{flowType:'implicit',detectSessionInUrl:true,persistSession:true,autoRefreshToken:true,storageKey:'kv-auth'}})}
  catch(e){return gate('Kunde inte ladda inloggningen – kontrollera nätet och ladda om sidan.')}
  SB.auth.onAuthStateChange(ev=>{if(ev==='PASSWORD_RECOVERY'){GS.m='newpw';setTimeout(gate,0)}});
  let session=null;try{const{data}=await SB.auth.getSession();session=data.session}catch(e){}
  if(/access_token=|type=/.test(location.hash))history.replaceState(null,'',location.pathname+location.search);
  const J=joinTok();if(J){try{const r=await rpc('join_info',{p_token:J});if(r&&!r.error){GS.join=r;GS.m='up'}else{joinDone();GS.msg='Inbjudningslänken gäller inte längre – be tränaren om en ny.'}}catch(e){}}
  if(hErr!==null){GS.m='in';GS.msg=/expired|invalid/i.test(hErr)||!hErr?'Länken har gått ut eller redan använts. Logga in, eller begär en ny länk via “Glömt lösenordet?”.':hErr}
  if(rec&&session){GS.m='newpw';return gate()}
  if(session){if(GS.join)GS.m='in';try{await afterLogin()}catch(e){gate('Kunde inte nå servern – kontrollera nätet.')}return}
  if(CODE){try{const d=await rpc('code_playbook',{p_name:CODE.n,p_pin:CODE.p});if(d.error)throw d;load(d);route()}catch(e){ss.del('kv-code');CODE=null;GS.m='code';gate('Lagnamnet eller PIN gäller inte längre – be tränaren om de nya.')}return}
  gate();
}
/* iOS-/Android-appen: länkar till app.e-playbook.org öppnas här, och Androids bakåtknapp går bakåt i appen */
if(NATIVE){const CA=(window.Capacitor.Plugins||{}).App||(window.Capacitor.registerPlugin?window.Capacitor.registerPlugin('App'):null);
  if(CA){
    CA.addListener('appUrlOpen',e=>{try{const u=new URL(e.url);if(u.hostname!=='app.e-playbook.org')return;
      if(u.search)location.href=location.origin+location.pathname+u.search+u.hash;else if(u.hash&&u.hash!==location.hash)location.hash=u.hash}catch(x){}});
    CA.addListener('backButton',e=>{if(e&&e.canGoBack)history.back();else if(location.hash&&location.hash!=='#start'&&location.hash!=='#')location.hash='#start';else CA.minimizeApp?CA.minimizeApp().catch(()=>CA.exitApp()):CA.exitApp()});
  }}
thInit();
boot();
}
