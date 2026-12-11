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
  const IC={heart:'<svg viewBox="0 0 24 24"><path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 2.9 4.5 6.6 4.5c2.2 0 3.7 1.2 5.4 3.2 1.7-2 3.2-3.2 5.4-3.2 3.7 0 5.7 3.9 4.2 7.3C19.5 16.4 12 21 12 21z"/></svg>',
    com:'<svg viewBox="0 0 24 24"><path d="M12 3C6.5 3 2 6.8 2 11.5c0 2.6 1.4 4.9 3.6 6.5-.2 1.4-.9 2.7-2 3.6 2.3 0 4.3-.8 5.8-2 .8.2 1.7.3 2.6.3 5.5 0 10-3.8 10-8.5S17.5 3 12 3z"/><circle cx="7.5" cy="11.5" r="1.4" fill="#000" opacity=".55"/><circle cx="12" cy="11.5" r="1.4" fill="#000" opacity=".55"/><circle cx="16.5" cy="11.5" r="1.4" fill="#000" opacity=".55"/></svg>',
    open:'<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7"/></svg>'};
  const who=v=>v.by_p||{first_name:v.by||'?'};
  root.innerHTML=`<div class="vfeed" id="vfeed" role="region" aria-label="Videoflöde – svep upp för nästa video">
  <div class="vftop"><a class="vfx" href="#videor" aria-label="Stäng flödet">✕</a><span class="vfh">${esc(CUR.name)}</span><button type="button" class="vfsnd" id="vfsnd"></button></div>
  <div class="vfs" id="vfs">${list.map((v,i)=>`<section class="vfi" data-i="${i}" aria-label="${esc(v.title)}"><div class="vfm"${thAttr(v)}></div><div class="vftap" aria-hidden="true"></div><div class="vfpp" aria-hidden="true">▶</div>
    <div class="vfinfo">${v.by?`<p class="vfby">${esc(v.by)}${v.src_team_name?` <span>· från ${esc(v.src_team_name)}</span>`:''}</p>`:''}<h2>${esc(v.title)}</h2>${v.description?`<p class="vfdesc">${esc(v.description)}</p>`:''}<p class="vfmeta">${esc(vMeta(v))}</p></div>
    <div class="vfact"><span class="vfwho" title="${v.by?(v.yt?'Länkad av ':'Uppladdad av ')+esc(v.by):''}">${avHTML(who(v),'vfav')}</span>
      <button type="button" class="vfbtn vflike" data-like="${i}" aria-pressed="${!!v.liked}" aria-label="Gilla"><span class="vfic" aria-hidden="true">${IC.heart}</span><b>${v.likes}</b></button>
      <button type="button" class="vfbtn vfcom" data-com="${i}" aria-label="Kommentarer"><span class="vfic" aria-hidden="true">${IC.com}</span><b>${v.comments||0}</b></button>
      <a class="vfbtn vfopen" href="#v-${esc(v.id)}" data-open="${esc(v.id)}" aria-label="Öppna i vanliga videovyn"><span class="vfic" aria-hidden="true">${IC.open}</span><b>Öppna</b></a></div>
    <div class="vfbar" aria-hidden="true"><i></i></div><p class="vferr" hidden></p></section>`).join('')}</div>
  <div class="vfnav"><button type="button" id="vfup" aria-label="Föregående video">↑</button><button type="button" id="vfdn" aria-label="Nästa video">↓</button></div>
  ${list.length>1?'<p class="vfhint" id="vfhint" aria-hidden="true">Svep upp för nästa</p>':''}
  <div class="vfcs" id="vfcs" hidden><div class="vfcsbg" data-csclose></div><div class="vfcsp" role="dialog" aria-modal="true" aria-labelledby="vfcsh">
    <div class="vfcshd"><b id="vfcsh">Kommentarer</b><button type="button" class="vfcsx" data-csclose aria-label="Stäng kommentarerna">✕</button></div>
    <div class="vfcsl" id="vfcsl"></div>
    <p class="vfcsat" id="vfcsat" hidden></p>
    <form class="vfcsf" id="vfcsf">${avHTML(ME&&ME.profile||{},'sm')}<input type="text" id="vfcsi" maxlength="1000" autocomplete="off" placeholder="Lägg till en kommentar…" aria-label="Skriv en kommentar"><button type="submit" aria-label="Skicka kommentaren">↑</button></form>
  </div></div></div>`;
  document.documentElement.classList.add('vfon');
  const vid=document.createElement('video');vid.playsInline=true;vid.setAttribute('playsinline','');vid.preload='auto';vid.className='vfv';
  FV={list,i:-1,el:null,vid,muted:ls.get('kv-vfmute')==='1',view:null,max:0,lastMax:0,sent:0,scroller:$('#vfs'),slides:[...document.querySelectorAll('#vfs .vfi')],moved:false};
  vfMedia(vid);vfSnd();vThumbs();fillAv();
  const F=FV;
  F.io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting&&e.intersectionRatio>=.6)vfActivate(+e.target.dataset.i)}),{root:F.scroller,threshold:[.6]});
  F.slides.forEach(s=>F.io.observe(s));
  F.scroller.addEventListener('scroll',()=>{if(!F.moved&&F.scroller.scrollTop>20){F.moved=true;const h=$('#vfhint');if(h)h.classList.add('gone')}},{passive:true});
  /* ett tryck = paus/spela, dubbeltryck = gilla (som TikTok) */
  F.scroller.onclick=e=>{const lb=e.target.closest('[data-like]');if(lb)return vfLike(lb);const cb=e.target.closest('[data-com]');if(cb)return vfComOpen(+cb.dataset.com);
    if(e.target.closest('a,button')||!e.target.closest('.vftap'))return;
    const now=Date.now();if(F.tapT&&now-F.tapT<300){clearTimeout(F.tapTm);F.tapT=0;vfBurst(e);const c=vfCur();if(c&&!c.v.liked)vfLike(c.sl.querySelector('[data-like]'));return}
    F.tapT=now;F.tapTm=setTimeout(()=>{F.tapT=0;vfToggle()},260)};
  const cs=$('#vfcs');cs.onclick=e=>{if(e.target.closest('[data-csclose]'))return vfComClose();const t=e.target.closest('[data-at]');if(t)return vfComJump(+t.dataset.at);const d=e.target.closest('[data-cdel]');if(d)vfComDel(d)};
  $('#vfcsi').onfocus=()=>{if(F.cs&&F.cs.at==null&&F.el){F.cs.at=F.el.currentTime||0;const p=$('#vfcsat');p.hidden=false;p.textContent='Kommentaren sparas vid '+fmtDur(F.cs.at)+' i videon'}};
  $('#vfcsf').onsubmit=e=>{e.preventDefault();vfComSend()};
  F.scroller.addEventListener('click',e=>{const a=e.target.closest('[data-open]');if(a)VFROM=a.dataset.open});
  $('#vfsnd').onclick=()=>{F.muted=!F.muted;ls.set('kv-vfmute',F.muted?'1':'0');vfApplyMute();vfSnd();if(F.el&&F.el.paused)vfToggle()};
  $('#vfup').onclick=()=>vfGo(F.i-1);$('#vfdn').onclick=()=>vfGo(F.i+1);
  F.key=e=>{if(FV!==F)return;if(F.cs){if(e.key==='Escape')vfComClose();return}if(/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName))return;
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
function vfBurst(e){const sl=e.target.closest('.vfi');if(!sl)return;const r=sl.getBoundingClientRect(),h=document.createElement('span');h.className='vfburst';h.setAttribute('aria-hidden','true');h.textContent='♥';
  h.style.left=(e.clientX-r.left)+'px';h.style.top=(e.clientY-r.top)+'px';sl.appendChild(h);setTimeout(()=>h.remove(),800)}
/* kommentarer i ett blad som glider upp nerifrån; videon spelar vidare ovanför */
async function vfComOpen(i){const F=FV,v=F&&F.list[i];if(!v)return;F.cs={i,v,at:null,com:null};
  const cs=$('#vfcs');cs.hidden=false;F.scroller.style.overflow='hidden';$('#vfeed').classList.add('csopen');requestAnimationFrame(()=>cs.classList.add('open'));
  $('#vfcsat').hidden=true;$('#vfcsi').value='';$('#vfcsh').textContent=(v.comments||0)+' kommentarer';$('#vfcsl').innerHTML='<p class="vfcse">Laddar…</p>';
  setTimeout(()=>{const x=cs.querySelector('.vfcsx');if(x&&F.cs)x.focus()},50);
  try{const C=await rpc('video_comments',{p_video:v.id,p_team:CUR.id});if(FV!==F||!F.cs||F.cs.v!==v)return;F.cs.com=C;vfComRender()}
  catch(e){if(F.cs&&F.cs.v===v)$('#vfcsl').innerHTML='<p class="vfcse">Kunde inte läsa kommentarerna.</p>'}}
function vfComRender(msg){const F=FV;if(!F||!F.cs)return;const{v,com:C,i}=F.cs;v.comments=C.length;
  $('#vfcsh').textContent=C.length===1?'1 kommentar':C.length+' kommentarer';
  const b=F.slides[i]&&F.slides[i].querySelector('[data-com] b');if(b)b.textContent=C.length;
  $('#vfcsl').innerHTML=(C.length?`<ol>${C.map(c=>`<li data-cid="${c.id}">${avHTML(c,'sm')}<div><b>${esc(fullName(c))}</b><p>${esc(c.body)}</p><div class="vfcsm"><button type="button" class="vfts" data-at="${c.at}" aria-label="Spela från ${fmtDur(c.at)}">▶ ${fmtDur(c.at)}</button><span>${fmtDay(c.created_at)}${c.edited?' · ändrad':''}</span>${c.can_delete?`<button type="button" class="vfcsd" data-cdel="${c.id}">Ta bort</button>`:''}</div></div></li>`).join('')}</ol>`:'<p class="vfcse">Inga kommentarer än.<br>Skriv den första!</p>')+(msg?`<p class="vfcse" role="status">${esc(msg)}</p>`:'');
  fillAv()}
function vfComJump(t){const F=FV;if(!F||!F.el)return;F.el.currentTime=Math.max(0,t);const p=F.el.play();if(p&&p.catch)p.catch(()=>{})}
async function vfComSend(){const F=FV;if(!F||!F.cs)return;const inp=$('#vfcsi'),body=inp.value.trim();if(!body){inp.focus();return}
  const c=F.cs,at=c.at!=null?c.at:(F.el&&F.el.currentTime)||0,btn=$('#vfcsf button');btn.disabled=true;
  try{await rpc('video_comment_add',{p_video:c.v.id,p_team:CUR.id,p_at:at,p_body:body});const C=await rpc('video_comments',{p_video:c.v.id,p_team:CUR.id});
    if(F.cs!==c)return;c.com=C;c.at=null;inp.value='';$('#vfcsat').hidden=true;vfComRender();const l=$('#vfcsl');l.scrollTop=l.scrollHeight}
  catch(e){if(F.cs===c)vfComRender(errMsg(e))}finally{btn.disabled=false}}
async function vfComDel(b){const F=FV;if(!F||!F.cs)return;if(!b.dataset.ok){b.dataset.ok=1;b.textContent='Säker?';return}
  const id=+b.dataset.cdel,c=F.cs;try{await rpc('video_comment_delete',{p_id:id});if(F.cs!==c)return;c.com=c.com.filter(x=>x.id!==id);vfComRender()}catch(e){if(F.cs===c)vfComRender(errMsg(e))}}
function vfComClose(){const F=FV;if(!F||!F.cs)return;const i=F.cs.i;F.cs=null;const cs=$('#vfcs');cs.classList.remove('open');F.scroller.style.overflow='';$('#vfeed').classList.remove('csopen');
  setTimeout(()=>{if(!FV||!FV.cs)cs.hidden=true},250);const b=F.slides[i]&&F.slides[i].querySelector('[data-com]');if(b)b.focus({preventScroll:true})}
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
