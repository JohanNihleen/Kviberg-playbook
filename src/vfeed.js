/* ---------- videoflöde: en video i taget, svep upp för nästa (som TikTok) ----------
   Ett och samma <video>-element flyttas mellan sidorna, så att ljudet som slagits på med ett tryck fortsätter gälla (iPhone).
   YouTube-videor får en egen spelare medan de syns. Visningar räknas som i den vanliga spelaren. */
let FV=null,VFROM=null;
function vfList(){const q=VS.q.toLowerCase();
  return VD.videos.filter(v=>v.status==='ready'&&(!VS.kind||v.kind===VS.kind)&&(!q||(v.title+' '+(v.opponent||'')+' '+v.description).toLowerCase().includes(q)))}
async function vFeedPage(startId){
  if(!VD||VD.team!==CUR.id){root.innerHTML=header()+`<main class="g"><div class="wrap"><p class="muted">Laddar videor…</p></div></main>`;bindHeader();
    try{await vLoad()}catch(e){NOTE='Kunde inte läsa videorna. '+errMsg(e);location.hash='#videor';return}
    if(!/^#(vflode|vf-)/.test(location.hash))return}
  let list=vfList();if(startId&&!list.some(v=>v.id===startId))list=VD.videos.filter(v=>v.status==='ready');
  if(!list.length){NOTE='Det finns inga videor att spela.';location.hash='#videor';return}
  const i0=Math.max(0,list.findIndex(v=>v.id===startId));
  root.innerHTML=`<div class="vfeed" id="vfeed" role="region" aria-label="Videoflöde – svep upp för nästa video">
  <div class="vftop"><a class="vfx" href="#videor" aria-label="Stäng flödet">✕</a><span class="vfh" id="vfh"></span><button type="button" class="vfsnd" id="vfsnd"></button></div>
  <div class="vfs" id="vfs">${list.map((v,i)=>`<section class="vfi" data-i="${i}" aria-label="${esc(v.title)}"><div class="vfm"${thAttr(v)}></div><div class="vftap" aria-hidden="true"></div><div class="vfpp" aria-hidden="true">▶</div>
    <div class="vfinfo"><h2>${esc(v.title)}</h2><p class="vfmeta">${esc(vMeta(v))}</p>${v.description?`<p class="vfdesc">${esc(v.description)}</p>`:''}</div>
    <div class="vfact"><a class="vfopen" href="#v-${esc(v.id)}" data-open="${esc(v.id)}"><span class="vfic" aria-hidden="true">⤢</span>Öppna<small>kommentarer m.m.</small></a><button type="button" class="vflike" data-like="${i}" aria-pressed="${!!v.liked}" aria-label="Gilla"><span class="vfic" aria-hidden="true">♥</span><b>${v.likes}</b></button><span class="vfst" aria-label="${v.comments||0} kommentarer">💬 ${v.comments||0}</span></div>
    <div class="vfbar" aria-hidden="true"><i></i></div><p class="vferr" hidden></p></section>`).join('')}</div>
  <div class="vfnav"><button type="button" id="vfup" aria-label="Föregående video">↑</button><button type="button" id="vfdn" aria-label="Nästa video">↓</button></div>
  ${list.length>1?'<p class="vfhint" id="vfhint" aria-hidden="true">Svep upp för nästa</p>':''}</div>`;
  document.documentElement.classList.add('vfon');
  const vid=document.createElement('video');vid.playsInline=true;vid.setAttribute('playsinline','');vid.preload='auto';vid.className='vfv';
  FV={list,i:-1,el:null,vid,muted:ls.get('kv-vfmute')==='1',view:null,max:0,lastMax:0,sent:0,scroller:$('#vfs'),slides:[...document.querySelectorAll('#vfs .vfi')],moved:false};
  vfMedia(vid);vfSnd();vThumbs();
  const F=FV;
  F.io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting&&e.intersectionRatio>=.6)vfActivate(+e.target.dataset.i)}),{root:F.scroller,threshold:[.6]});
  F.slides.forEach(s=>F.io.observe(s));
  F.scroller.addEventListener('scroll',()=>{if(!F.moved&&F.scroller.scrollTop>20){F.moved=true;const h=$('#vfhint');if(h)h.classList.add('gone')}},{passive:true});
  F.scroller.onclick=e=>{const lb=e.target.closest('[data-like]');if(lb)return vfLike(lb);if(e.target.closest('a,button'))return;if(e.target.closest('.vftap'))vfToggle()};
  F.scroller.addEventListener('click',e=>{const a=e.target.closest('[data-open]');if(a)VFROM=a.dataset.open});
  $('#vfsnd').onclick=()=>{F.muted=!F.muted;ls.set('kv-vfmute',F.muted?'1':'0');vfApplyMute();vfSnd();if(F.el&&F.el.paused)vfToggle()};
  $('#vfup').onclick=()=>vfGo(F.i-1);$('#vfdn').onclick=()=>vfGo(F.i+1);
  F.key=e=>{if(FV!==F||/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName))return;
    if(e.key==='ArrowDown'||e.key==='PageDown'||e.key==='j'){e.preventDefault();vfGo(F.i+1)}
    else if(e.key==='ArrowUp'||e.key==='PageUp'||e.key==='k'){e.preventDefault();vfGo(F.i-1)}
    else if(e.key===' '&&e.target.tagName!=='BUTTON'&&e.target.tagName!=='A'){e.preventDefault();vfToggle()}
    else if(e.key==='m'){$('#vfsnd').click()}
    else if(e.key==='Escape'){location.hash='#videor'}};
  document.addEventListener('keydown',F.key);
  if(i0>0)F.slides[i0].scrollIntoView({block:'start'});
  vfActivate(i0);
  history.replaceState(null,'','#vflode');
}
async function vfLike(b){const F=FV,v=F&&F.list[+b.dataset.like];if(!v||b.disabled)return;const on=!v.liked,n=b.querySelector('b');
  b.disabled=true;b.setAttribute('aria-pressed',on);n.textContent=v.likes+(on?1:-1);if(on){b.classList.remove('pop');void b.offsetWidth;b.classList.add('pop')}
  try{v.likes=await rpc('video_like',{p_video:v.id,p_team:CUR.id,p_on:on});v.liked=on}catch(e){b.setAttribute('aria-pressed',!on)}
  n.textContent=v.likes;b.disabled=false}
function vfGo(i){const F=FV;if(!F||i<0||i>=F.slides.length)return;F.slides[i].scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'})}
function vfSnd(){const b=$('#vfsnd');if(!b||!FV)return;b.textContent=FV.muted?'🔇 Ljud av':'🔊 Ljud på';b.setAttribute('aria-label',FV.muted?'Slå på ljudet':'Stäng av ljudet');b.classList.toggle('off',FV.muted)}
function vfApplyMute(){const F=FV;if(!F||!F.el)return;if(F.el.ytP){F.muted?F.el.ytP.mute():F.el.ytP.unMute()}else F.el.muted=F.muted}
function vfToggle(){const F=FV;if(!F||!F.el)return;if(F.el.paused){const p=F.el.play();if(p&&p.catch)p.catch(()=>{})}else F.el.pause()}
function vfCur(){const F=FV;return F&&F.i>=0?{v:F.list[F.i],sl:F.slides[F.i]}:null}
/* händelser för det element som spelar just nu (det delade <video> binds en gång, YouTube-spelaren varje gång) */
function vfMedia(el){
  el.addEventListener('play',()=>{const c=vfCur();if(!c||FV.el!==el)return;c.sl.classList.remove('paused');if(!FV.view&&el.currentTime<1)vfStartView(c.v)});
  el.addEventListener('pause',()=>{const c=vfCur();if(!c||FV.el!==el)return;c.sl.classList.add('paused');vfSendPos(true)});
  el.addEventListener('timeupdate',()=>{const F=FV,c=vfCur();if(!c||F.el!==el)return;const t=el.currentTime,d=el.duration||c.v.duration_s||1;
    const b=c.sl.querySelector('.vfbar i');if(b)b.style.width=Math.min(100,100*t/d).toFixed(2)+'%';
    F.max=Math.max(F.max,t);if(Date.now()-F.sent>10000)vfSendPos()});
  /* som TikTok: en färdig video börjar om. Varven räknas som samma visning, så statistiken inte blåses upp. */
  el.addEventListener('ended',()=>{const F=FV;if(!F||F.el!==el)return;vfSendPos(true);el.currentTime=0;const p=el.play();if(p&&p.catch)p.catch(()=>{})});
}
function vfStop(){const F=FV;if(!F||!F.el)return;const el=F.el,sl=F.slides[F.i];vfSendPos(true);F.view=null;F.max=0;F.lastMax=0;
  if(el.ytP){try{el.ytP.destroy()}catch(e){}el.remove()}
  else{el.pause();el.removeAttribute('src');try{el.load()}catch(e){}}
  if(sl){sl.classList.remove('on','paused');const b=sl.querySelector('.vfbar i');if(b)b.style.width='0'}
  F.el=null}
async function vfActivate(i){const F=FV;if(!F||F.i===i||!F.slides[i])return;vfStop();F.i=i;const v=F.list[i],sl=F.slides[i],box=sl.querySelector('.vfm');
  sl.classList.add('on');const h=$('#vfh');if(h)h.textContent=(i+1)+' / '+F.list.length;
  const err=t=>{const p=sl.querySelector('.vferr');if(p){p.hidden=false;p.textContent=t}};
  if(v.yt){const el=document.createElement('div');el.className='vfyt';box.appendChild(el);ytShim(el);vfMedia(el);F.el=el;
    try{await el.ytMount(v.yt);if(FV!==F||F.i!==i||F.el!==el)return;vfApplyMute();el.play()}
    catch(e){if(FV===F&&F.i===i)err(e&&e.yt!=null?ytErrText(e.yt):'Kunde inte nå YouTube.')}
  }else{const el=F.vid;box.appendChild(el);F.el=el;
    const u=await signed([v.path].concat(v.thumb?[thumbPath(v)]:[]));if(FV!==F||F.i!==i)return;
    if(!u[v.path]){err('Kunde inte ladda videon.');return}
    el.poster=v.thumb&&u[thumbPath(v)]||'';el.src=u[v.path];el.muted=F.muted;
    try{await el.play()}catch(e){
      /* telefonen vill inte spela med ljud utan ett tryck: spela tyst och låt ljudknappen slå på det */
      if(FV!==F||F.i!==i)return;if(!F.muted){F.muted=true;el.muted=true;vfSnd();try{await el.play()}catch(e2){sl.classList.add('paused')}}else sl.classList.add('paused')}
  }
  const n=F.list[i+1];if(n&&!n.yt)signed([n.path]);
}
async function vfStartView(v){const F=FV;F.view=null;F.max=0;F.lastMax=0;
  try{const id=await rpc('video_view_start',{p_video:v.id,p_team:CUR.id});if(FV!==F)return;F.view=id;v.views++;v.seen_at=new Date().toISOString();if(!v.seen){v.seen=true;DATA.vnew=Math.max(0,(DATA.vnew||0)-1);vBadge()}}catch(e){}}
function vfSendPos(force){const F=FV;if(!F||!F.view)return;if(!force&&F.max-F.lastMax<1)return;if(F.max<=F.lastMax)return;
  F.lastMax=F.max;F.sent=Date.now();rpc('video_view_pos',{p_view:F.view,p_pos:F.max}).catch(()=>{})}
function vfLeave(){const F=FV;if(!F)return;vfStop();if(F.io)F.io.disconnect();document.removeEventListener('keydown',F.key);document.documentElement.classList.remove('vfon');FV=null}
document.addEventListener('visibilitychange',()=>{if(document.hidden&&FV){vfSendPos(true);if(FV.el&&!FV.el.paused)FV.el.pause()}});
