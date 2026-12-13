/* ---------- flöde (som TikTok): en sak i taget, svep upp för nästa ----------
   Två lägen: #feed blandar videor, kombinationer och övningar (fliken Feed, med sortering),
   #vflode är bara videor från videosidan (samma filter som listan).
   Kombinationer och övningar spelas som video: animationen ritas i en stor SVG med samma gränssnitt som <video>
   (play/pause/currentTime + händelser), så paus, förloppsrad och visningar fungerar likadant.
   Ett och samma <video>-element flyttas mellan sidorna, så att ljudet som slagits på med ett tryck fortsätter gälla (iPhone). */
let FV=null,VFROM=null,FD=null;
const FSORT=[['new','Senaste'],['views','Mest visade'],['com','Senast kommenterade'],['likes','Flest gillar']];
const FKIND={v:'Video',t:'Kombination',x:'Övning'};
const fKind=it=>it.k==='v'&&isImg(it.o)?'Bild':FKIND[it.k];
const fms=s=>s?new Date(s).getTime()||0:0;
function vfList(){const q=VS.q.toLowerCase();
  return VD.videos.filter(v=>v.status==='ready'&&(!VS.kind||v.kind===VS.kind)&&(!q||(v.title+' '+(v.opponent||'')+' '+v.description).toLowerCase().includes(q)))}
function fiVideo(v){return{k:'v',id:v.id,key:'v-'+v.id,o:v,title:v.title,desc:v.description,meta:vMeta(v),by:v.by,by_p:v.by_p||{first_name:v.by||'?'},src:v.src_team_name,
  likes:v.likes,liked:!!v.liked,comments:v.comments||0,views:v.views||0,at:fms(v.created_at),last:fms(FD&&FD.vlast&&FD.vlast[v.id]),open:'#v-'+v.id}}
function fiTactic(t,s){return{k:'t',id:t.id,key:'t-'+t.id,o:t,title:t.name+(t.call?' – '+t.call:''),desc:t.desc||'',meta:[t.type==='off'?'Anfall':'Försvar',t.system,nMoves(t)].filter(Boolean).join(' · '),
  by:t.src_team_name||CUR.name,by_p:null,src:null,likes:s.likes|0,liked:!!s.liked,comments:s.comments|0,views:s.views|0,at:fms(s.at),last:fms(s.last_com),open:'#t-'+encodeURIComponent(t.id)}}
function fiEx(e){const d=e.data||{};return{k:'x',id:e.id,key:'x-'+e.id,o:e,title:e.name,desc:d.desc||'',meta:[(d.cats||[])[0],d.min?d.min+' min':''].filter(Boolean).join(' · '),
  by:e.by,by_p:e.by_p||{first_name:e.by||'?'},src:null,likes:e.likes|0,liked:!!e.liked,comments:e.comments|0,views:e.views|0,at:fms(e.at),last:fms(e.last_com),open:(xCanBank()?'#o-':'#to-')+e.id}}
function fSort(L,m){const by={new:(a,b)=>b.at-a.at,views:(a,b)=>b.views-a.views||b.at-a.at,likes:(a,b)=>b.likes-a.likes||b.at-a.at,com:(a,b)=>b.last-a.last||b.at-a.at}[m]||((a,b)=>b.at-a.at);return L.sort(by)}

/* fliken Feed */
async function feedPage(startKey){
  root.innerHTML=header()+`<main class="g"><div class="wrap"><p class="muted" id="fdl">Laddar flödet…</p></div></main>`;bindHeader();
  const REL=ROLE==='relative';
  try{const[f]=await Promise.all([REL?{tactics:{},exercises:[]}:rpc('feed_list',{p_team:CUR.id}),VD&&VD.team===CUR.id?null:vLoad(),ME&&!REL?mnLoad():null]);FD=f;FD.team=CUR.id;for(const e of FD.exercises){e.anim=xNorm(e.anim);e.data=e.data||{}}}
  catch(e){const p=$('#fdl');if(p)p.textContent='Kunde inte läsa flödet. '+errMsg(e);return}
  if(!/^#feed/.test(location.hash))return;
  const L=[...VD.videos.filter(v=>v.status==='ready').map(fiVideo),
    ...DATA.tactics.filter(t=>!t.draft&&FD.tactics[t.id]).map(t=>fiTactic(t,FD.tactics[t.id])),
    ...FD.exercises.map(fiEx)];
  if(!L.length){root.innerHTML=header()+`<main class="g"><div class="wrap"><h1>Feed</h1><div class="empty">${REL?`Här kommer bilder och videor från ${esc(CUR.name)} att synas när tränarna gör dem publika.<p><a class="btn" href="#chatt">Öppna anhörigchatten</a></p>`:`Här kommer lagets videor, bilder, kombinationer och övningar att synas.${VD.can_upload?`<p><a class="btn pri" href="#videor-ny" onclick="UFROM='#feed'">+ Lägg till video eller bild</a></p>`:''}`}</div></div></main>`;bindHeader();return}
  const m=FSORT.some(s=>s[0]===ls.get('kv-fsort'))?ls.get('kv-fsort'):'new';
  /* olästa taggningar: kommentaren visas ovanpå inlägget; när man kommer in i appen ligger de taggade inläggen först */
  const U=MN&&MN.team===CUR.id?MN.list.filter(x=>!x.seen):[];
  for(const it of L){const ms=U.filter(x=>x.kind===it.k&&String(x.item_id)===String(it.id));if(ms.length)it.mn=ms}
  let list=fSort(L,m);
  if(FMNFIRST){FMNFIRST=false;const tg=list.filter(it=>it.mn).sort((a,b)=>String(b.mn[0].created_at).localeCompare(String(a.mn[0].created_at)));
    if(tg.length){list=[...tg,...list.filter(it=>!it.mn)];if(!startKey)startKey=tg[0].key}}
  vfOpen(list,startKey,{mode:'feed',sort:m,close:'#',label:'Feed – svep upp för nästa'});
  if(FOPENC&&FOPENC===startKey){FOPENC=null;const i=FV.list.findIndex(x=>x.key===startKey);if(i>=0)setTimeout(()=>{if(FV&&FV.list[i]&&FV.list[i].key===startKey)vfComOpen(i)},350)}
}
/* videosidans "Spela i flöde" */
async function vFeedPage(startId){
  if(!VD||VD.team!==CUR.id){root.innerHTML=header()+`<main class="g"><div class="wrap"><p class="muted">Laddar videor…</p></div></main>`;bindHeader();
    try{await vLoad()}catch(e){NOTE='Kunde inte läsa videorna. '+errMsg(e);location.hash='#videor';return}
    if(!/^#(vflode|vf-)/.test(location.hash))return}
  let list=vfList();if(startId&&!list.some(v=>v.id===startId))list=VD.videos.filter(v=>v.status==='ready');
  if(!list.length){NOTE='Det finns inga videor att spela.';location.hash='#videor';return}
  vfOpen(list.map(fiVideo),startId?'v-'+startId:null,{mode:'video',close:'#videor',label:'Media – svep upp för nästa'});
}

const FIC={heart:'<svg viewBox="0 0 24 24"><path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 2.9 4.5 6.6 4.5c2.2 0 3.7 1.2 5.4 3.2 1.7-2 3.2-3.2 5.4-3.2 3.7 0 5.7 3.9 4.2 7.3C19.5 16.4 12 21 12 21z"/></svg>',
  com:'<svg viewBox="0 0 24 24"><path d="M12 3C6.5 3 2 6.8 2 11.5c0 2.6 1.4 4.9 3.6 6.5-.2 1.4-.9 2.7-2 3.6 2.3 0 4.3-.8 5.8-2 .8.2 1.7.3 2.6.3 5.5 0 10-3.8 10-8.5S17.5 3 12 3z"/><circle cx="7.5" cy="11.5" r="1.4" fill="#000" opacity=".55"/><circle cx="12" cy="11.5" r="1.4" fill="#000" opacity=".55"/><circle cx="16.5" cy="11.5" r="1.4" fill="#000" opacity=".55"/></svg>',
  open:'<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7"/></svg>'};
/* kombinationer saknar upphovsperson: visa klubbens logga */
function fAv(it){if(it.by_p)return avHTML(it.by_p,'vfav');
  return TEAM&&TEAM.logo?`<span class="av vfav vflogo" aria-hidden="true"><img src="${esc(TEAM.logo)}" alt=""></span>`:avHTML({first_name:it.by||'?'},'vfav')}
function fMedia(it){
  if(it.k==='v')return `<div class="vfm${isImg(it.o)?' vfimg':''}"${thAttr(it.o)}></div>`;
  return `<div class="vfm vfan"><div class="vfanim">${it.k==='t'?`<svg viewBox="-.3 -1.1 20.6 16.4" aria-hidden="true">${MINICOURT}<g class="thf"></g></svg>`:`<svg viewBox="${xVB(it.o.anim)}" aria-hidden="true">${xCourt(it.o.anim,true)}<g class="thf"></g></svg>`}</div></div>`}
function fSlide(it,i){return `<section class="vfi" data-i="${i}" aria-label="${esc(fKind(it)+': '+it.title)}">${fMedia(it)}<div class="vftap" aria-hidden="true"></div><div class="vfpp" aria-hidden="true">▶</div>
    <div class="vfinfo"><p class="vfby">${esc(it.by||'')}${it.src?` <span>· från ${esc(it.src)}</span>`:''}</p>${FV&&FV.opt.mode==='feed'?`<span class="vfkind k${it.k}">${fKind(it)}</span>`:''}<h2>${esc(it.title)}</h2>${it.desc?`<p class="vfdesc">${it.k==='v'?pBody(it.desc,it.o.people):esc(it.desc)}</p>`:''}<p class="vfmeta">${esc(it.meta)}</p><p class="vfwith">${fWith(it)}</p></div>
    <div class="vfact"><span class="vfwho" title="${esc(it.k==='t'?'Kombination i '+(it.by||''):(it.k==='x'?'Skapad av ':it.o.yt?'Länkad av ':'Uppladdad av ')+(it.by||''))}">${fAv(it)}</span>
      <button type="button" class="vfbtn vflike" data-like="${i}" aria-pressed="${it.liked}" aria-label="Gilla"><span class="vfic" aria-hidden="true">${FIC.heart}</span><b>${it.likes}</b></button>
      ${ROLE==='relative'?'':`<button type="button" class="vfbtn vfcom" data-com="${i}" aria-label="Kommentarer"><span class="vfic" aria-hidden="true">${FIC.com}</span><b>${it.comments}</b></button>`}
      <a class="vfbtn vfopen" href="${esc(it.open)}" data-open="${i}" aria-label="Öppna ${it.k==='v'&&isImg(it.o)?'bilden':{v:'videon',t:'kombinationen',x:'övningen'}[it.k]} i vanliga vyn"><span class="vfic" aria-hidden="true">${FIC.open}</span><b>Öppna</b></a>
      ${ROLE==='relative'||!VD||VD.can_upload===false?'':'<a class="vfadd" href="#videor-ny" aria-label="Lägg till video eller bild"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" fill="none"/></svg></a>'}</div>
    ${it.mn?mnOver(it,i):''}<div class="vfbar" aria-hidden="true"><i></i></div><p class="vferr" hidden></p></section>`}

function vfOpen(list,startKey,opt){
  const i0=Math.max(0,list.findIndex(it=>it.key===startKey));
  FV={list,opt,i:-1,el:null,vid:null,muted:ls.get('kv-vfmute')==='1',view:null,max:0,lastMax:0,sent:0,moved:false};
  const F=FV,hasV=list.some(it=>it.k==='v');
  root.innerHTML=`<div class="vfeed${ls.get('kv-vfclean')==='1'?' clean':''}" id="vfeed" role="region" aria-label="${esc(opt.label)}">
  <div class="vftop"><a class="vfx" href="${opt.close}" aria-label="Stäng flödet">✕</a>
    ${opt.mode==='feed'?`<div class="vfsort"><button type="button" id="vfsb" aria-haspopup="true" aria-expanded="false">${esc(FSORT.find(s=>s[0]===opt.sort)[1])} <span aria-hidden="true">▾</span></button><div class="vfsm" id="vfsm" hidden>${FSORT.map(([k,l])=>`<button type="button" data-sort="${k}" aria-pressed="${k===opt.sort}">${l}</button>`).join('')}</div></div>`:`<span class="vfh">${esc(CUR.name)}</span>`}
    ${hasV?'<button type="button" class="vfsnd" id="vfsnd"></button>':''}<button type="button" class="vfclr" id="vfclr" aria-label="Dölj kontrollerna" aria-pressed="${ls.get('kv-vfclean')==='1'}" title="Dölj/visa kontrollerna"><svg class="eo" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3l18 18M10.6 5.1A9.7 9.7 0 0 1 12 5c5.5 0 9 5.5 9.6 7a13 13 0 0 1-3 3.9M6.6 6.6C4.3 8 2.9 10.2 2.4 12c.6 1.5 4.1 7 9.6 7a9.6 9.6 0 0 0 5.4-1.6M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg><svg class="ec" viewBox="0 0 24 24" aria-hidden="true"><path d="M2.4 12C3 10.5 6.5 5 12 5s9 5.5 9.6 7c-.6 1.5-4.1 7-9.6 7s-9-5.5-9.6-7z"/><circle cx="12" cy="12" r="3"/></svg></button></div>
  <div class="vfs" id="vfs">${list.map(fSlide).join('')}</div>
  <div class="vfnav"><button type="button" id="vfup" aria-label="Föregående">↑</button><button type="button" id="vfdn" aria-label="Nästa">↓</button></div>
  ${list.length>1?'<p class="vfhint" id="vfhint" aria-hidden="true">Svep upp för nästa</p>':''}
  <div class="vfcs" id="vfcs" hidden><div class="vfcsbg" data-csclose></div><div class="vfcsp" role="dialog" aria-modal="true" aria-labelledby="vfcsh">
    <div class="vfcshd"><b id="vfcsh">Kommentarer</b><button type="button" class="vfcsx" data-csclose aria-label="Stäng kommentarerna">✕</button></div>
    <div class="vfcsl" id="vfcsl"></div>
    <p class="vfcsat" id="vfcsat" hidden></p>
    <form class="vfcsf" id="vfcsf">${avHTML(ME&&ME.profile||{},'sm')}<input type="text" id="vfcsi" maxlength="1000" autocomplete="off" placeholder="Kommentera – eller bara @namn för att tagga" aria-label="Skriv en kommentar"><button type="submit" aria-label="Skicka kommentaren">↑</button></form>
  </div></div></div>`;
  document.documentElement.classList.add('vfon');
  F.scroller=$('#vfs');F.slides=[...document.querySelectorAll('#vfs .vfi')];
  if(hasV){const vid=document.createElement('video');vid.playsInline=true;vid.setAttribute('playsinline','');vid.preload='auto';vid.className='vfv';F.vid=vid;vfMedia(vid)}
  vfSnd();vThumbs();fillAv();
  F.io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting&&e.intersectionRatio>=.6)vfActivate(+e.target.dataset.i)}),{root:F.scroller,threshold:[.6]});
  F.slides.forEach(s=>F.io.observe(s));
  F.scroller.addEventListener('scroll',()=>{if(!F.moved&&F.scroller.scrollTop>20){F.moved=true;const h=$('#vfhint');if(h)h.classList.add('gone')}},{passive:true});
  /* ett tryck = paus/spela, dubbeltryck = gilla (som TikTok) */
  F.scroller.onclick=e=>{const mo=e.target.closest('.vfmn');if(mo){mnOverClick(e,mo);return}const lb=e.target.closest('[data-like]');if(lb)return vfLike(lb);const cb=e.target.closest('[data-com]');if(cb)return vfComOpen(+cb.dataset.com);
    const op=e.target.closest('[data-open]');if(op){VFROM=location.hash;return}
    if(e.target.closest('a,button')||!e.target.closest('.vftap'))return;
    const now=Date.now();if(F.tapT&&now-F.tapT<300){clearTimeout(F.tapTm);F.tapT=0;vfBurst(e);const c=vfCur();if(c&&!c.v.liked)vfLike(c.sl.querySelector('[data-like]'));return}
    F.tapT=now;F.tapTm=setTimeout(()=>{F.tapT=0;vfToggle()},260)};
  const cs=$('#vfcs');cs.onclick=e=>{if(e.target.closest('[data-csclose]'))return vfComClose();const t=e.target.closest('[data-at]');if(t)return vfComJump(+t.dataset.at);const d=e.target.closest('[data-cdel]');if(d)return vfComDel(d);const u=e.target.closest('[data-crep],[data-cblk]');if(u)vfComUgc(u)};
  $('#vfcsi').onfocus=()=>{if(F.cs&&F.cs.v.k==='v'&&F.cs.at==null&&F.el){F.cs.at=F.el.currentTime||0;const p=$('#vfcsat');p.hidden=false;p.textContent='Kommentaren sparas vid '+fmtDur(F.cs.at)+' i videon'}};
  mAttach($('#vfcsi'));
  $('#vfcsf').onsubmit=e=>{e.preventDefault();vfComSend()};
  $('#vfs').addEventListener('click',e=>{if(e.target.closest('.vfadd'))UFROM=location.hash});
  /* dölj allt som ligger över videon (sparas på enheten); bara knappen själv syns kvar */
  $('#vfclr').onclick=e=>{const on=!$('#vfeed').classList.contains('clean');$('#vfeed').classList.toggle('clean',on);e.currentTarget.setAttribute('aria-pressed',on);ls.set('kv-vfclean',on?'1':'0')};
  const sn=$('#vfsnd');if(sn)sn.onclick=()=>{F.muted=!F.muted;ls.set('kv-vfmute',F.muted?'1':'0');vfApplyMute();vfSnd();if(F.el&&F.el.paused)vfToggle()};
  const sb=$('#vfsb');if(sb){const sm=$('#vfsm'),tg=o=>{sm.hidden=!o;sb.setAttribute('aria-expanded',o)};
    sb.onclick=()=>tg(sm.hidden);
    sm.onclick=e=>{const b=e.target.closest('[data-sort]');if(!b)return;tg(false);if(b.dataset.sort===opt.sort)return;ls.set('kv-fsort',b.dataset.sort);
      vfLeave();vfOpen(fSort(list,b.dataset.sort),null,{...opt,sort:b.dataset.sort})};
    F.docClick=e=>{if(!e.target.closest('.vfsort'))tg(false)};document.addEventListener('click',F.docClick)}
  $('#vfup').onclick=()=>vfGo(F.i-1);$('#vfdn').onclick=()=>vfGo(F.i+1);
  F.key=e=>{if(FV!==F)return;if(F.cs){if(e.key==='Escape')vfComClose();return}if(/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName))return;
    if(e.key==='ArrowDown'||e.key==='PageDown'||e.key==='j'){e.preventDefault();vfGo(F.i+1)}
    else if(e.key==='ArrowUp'||e.key==='PageUp'||e.key==='k'){e.preventDefault();vfGo(F.i-1)}
    else if(e.key===' '&&e.target.tagName!=='BUTTON'&&e.target.tagName!=='A'){e.preventDefault();vfToggle()}
    else if(e.key==='m'&&sn){sn.click()}
    else if(e.key==='Escape'){if(sb&&!$('#vfsm').hidden){$('#vfsm').hidden=true;sb.setAttribute('aria-expanded','false')}else location.hash=opt.close}};
  document.addEventListener('keydown',F.key);
  if(i0>0)F.slides[i0].scrollIntoView({block:'start'});
  vfActivate(i0);
}
/* adressen följer posten som syns, så att bakåt från "Öppna" landar på samma post */
function vfHash(it){const h=FV.opt.mode==='feed'?'#feed-'+it.key:'#vf-'+it.id;if(location.hash!==h)history.replaceState(null,'',h)}

async function vfLike(b){const F=FV,it=F&&F.list[+b.dataset.like];if(!it||b.disabled)return;const on=!it.liked,n=b.querySelector('b');
  b.disabled=true;b.setAttribute('aria-pressed',on);n.textContent=it.likes+(on?1:-1);if(on){b.classList.remove('pop');void b.offsetWidth;b.classList.add('pop')}
  try{it.likes=+(it.k==='v'?await rpc('video_like',{p_video:it.id,p_team:CUR.id,p_on:on}):await rpc('feed_like',{p_team:CUR.id,p_kind:it.k,p_id:it.id,p_on:on}));it.liked=on;
    if(it.k==='v'){it.o.likes=it.likes;it.o.liked=on}else if(it.k==='x'){it.o.likes=it.likes;it.o.liked=on}else if(FD&&FD.tactics[it.id]){FD.tactics[it.id].likes=it.likes;FD.tactics[it.id].liked=on}}
  catch(e){b.setAttribute('aria-pressed',!on)}
  n.textContent=it.likes;b.disabled=false}
function vfBurst(e){const sl=e.target.closest('.vfi');if(!sl)return;const r=sl.getBoundingClientRect(),h=document.createElement('span');h.className='vfburst';h.setAttribute('aria-hidden','true');h.textContent='♥';
  h.style.left=(e.clientX-r.left)+'px';h.style.top=(e.clientY-r.top)+'px';sl.appendChild(h);setTimeout(()=>h.remove(),800)}

/* kommentarer i ett blad som glider upp nerifrån; videon/animationen spelar vidare ovanför */
const fComList=it=>it.k==='v'?rpc('video_comments',{p_video:it.id,p_team:CUR.id}):rpc('feed_comments_list',{p_team:CUR.id,p_kind:it.k,p_id:it.id});
async function vfComOpen(i){const F=FV,v=F&&F.list[i];if(!v)return;F.cs={i,v,at:null,com:null};
  const cs=$('#vfcs');cs.hidden=false;F.scroller.style.overflow='hidden';$('#vfeed').classList.add('csopen');requestAnimationFrame(()=>cs.classList.add('open'));
  $('#vfcsat').hidden=true;$('#vfcsi').value='';$('#vfcsh').textContent=(v.comments||0)+' kommentarer';$('#vfcsl').innerHTML='<p class="vfcse">Laddar…</p>';
  setTimeout(()=>{const x=cs.querySelector('.vfcsx');if(x&&F.cs)x.focus()},50);
  try{const C=await fComList(v);if(FV!==F||!F.cs||F.cs.v!==v)return;F.cs.com=C;vfComRender()}
  catch(e){if(F.cs&&F.cs.v===v)$('#vfcsl').innerHTML='<p class="vfcse">Kunde inte läsa kommentarerna.</p>'}}
function vfComRender(msg){const F=FV;if(!F||!F.cs)return;const{v,com:C,i}=F.cs;v.comments=C.length;if(v.k!=='t')v.o.comments=C.length;
  $('#vfcsh').textContent=C.length===1?'1 kommentar':C.length+' kommentarer';
  const b=F.slides[i]&&F.slides[i].querySelector('[data-com] b');if(b)b.textContent=C.length;
  $('#vfcsl').innerHTML=(C.length?`<ol>${C.map(c=>`<li data-cid="${c.id}">${avHTML(c,'sm')}<div><b>${esc(fullName(c))}</b><p>${mBody(c.body,c.mentions)}</p><div class="vfcsm">${v.k==='v'&&!isImg(v.o)?`<button type="button" class="vfts" data-at="${c.at}" aria-label="Spela från ${fmtDur(c.at)}">▶ ${fmtDur(c.at)}</button>`:''}<span>${fmtDay(c.created_at)}${c.edited?' · ändrad':''}</span>${c.can_delete?`<button type="button" class="vfcsd" data-cdel="${c.id}">Ta bort</button>`:''}${c.mine?'':`<button type="button" class="vfcsd" data-crep="${c.id}">Anmäl</button>${c.user_id?`<button type="button" class="vfcsd" data-cblk="${c.id}">Blockera</button>`:''}`}</div></div></li>`).join('')}</ol>`:'<p class="vfcse">Inga kommentarer än.<br>Skriv den första!</p>')+(msg?`<p class="vfcse" role="status">${esc(msg)}</p>`:'');
  fillAv()}
function vfComJump(t){const F=FV;if(!F||!F.el)return;F.el.currentTime=Math.max(0,t);const p=F.el.play();if(p&&p.catch)p.catch(()=>{})}
async function vfComSend(){const F=FV;if(!F||!F.cs)return;const inp=$('#vfcsi'),body=inp.value.trim();if(!body){inp.focus();return}
  const c=F.cs,it=c.v,at=c.at!=null?c.at:(F.el&&F.el.currentTime)||0,btn=$('#vfcsf button');btn.disabled=true;
  if(it.k==='v'){const only=mOnlyTags(inp);if(only){btn.disabled=true;try{const msg=await vTagPeople(it.o,only);inp.value='';mReset(inp);const w=F.slides[c.i]&&F.slides[c.i].querySelector('.vfwith');if(w)w.innerHTML=fWith(it);vfComRender(msg)}catch(e){vfComRender(errMsg(e))}finally{btn.disabled=false}return}}
  const ids=mCollect(inp),pm=ids.length?ids:null;
  try{const cid=it.k==='v'?await rpc('video_comment_add',{p_video:it.id,p_team:CUR.id,p_at:at,p_body:body,p_mentions:pm}):await rpc('feed_comment_add',{p_team:CUR.id,p_kind:it.k,p_id:it.id,p_body:body,p_mentions:pm});
    mNotify(it.k==='v'?'v':'f',cid,ids);pushSend('comment',(it.k==='v'?'v':'f')+':'+cid);mReset(inp);
    const C=await fComList(it);if(F.cs!==c)return;c.com=C;c.at=null;it.last=Date.now();inp.value='';$('#vfcsat').hidden=true;vfComRender();const l=$('#vfcsl');l.scrollTop=l.scrollHeight}
  catch(e){if(F.cs===c)vfComRender(errMsg(e))}finally{btn.disabled=false}}
async function vfComDel(b){const F=FV;if(!F||!F.cs)return;if(!b.dataset.ok){b.dataset.ok=1;b.textContent='Säker?';return}
  const id=+b.dataset.cdel,c=F.cs;try{await rpc(c.v.k==='v'?'video_comment_delete':'feed_comment_delete',{p_id:id});if(F.cs!==c)return;c.com=c.com.filter(x=>x.id!==id);vfComRender()}catch(e){if(F.cs===c)vfComRender(errMsg(e))}}
async function vfComUgc(b){const F=FV;if(!F||!F.cs)return;const c=F.cs,rep='crep' in b.dataset,id=+(b.dataset.crep||b.dataset.cblk),x=(c.com||[]).find(y=>y.id===id);if(!x)return;
  if(!b.dataset.ok){b.dataset.ok=1;b.textContent=rep?'Anmäl till tränarna?':`Blockera ${x.first_name||'personen'}?`;return}
  try{if(rep){await rpc('content_report',{p_kind:c.v.k==='v'?'vc':'fc',p_id:String(id)});if(F.cs===c)vfComRender('Tack – tränarna har fått anmälan och tittar på det.')}
    else{await rpc('user_block',{p_user:x.user_id});const C=await fComList(c.v);if(F.cs!==c)return;c.com=C;vfComRender(`${x.first_name||'Personen'} är blockerad. Ångra under Min profil.`)}}
  catch(e){if(F.cs===c)vfComRender(errMsg(e))}}
function vfComClose(){const F=FV;if(!F||!F.cs)return;const i=F.cs.i;F.cs=null;const cs=$('#vfcs');cs.classList.remove('open');F.scroller.style.overflow='';$('#vfeed').classList.remove('csopen');
  setTimeout(()=>{if(!FV||!FV.cs)cs.hidden=true},250);const b=F.slides[i]&&F.slides[i].querySelector('[data-com]');if(b)b.focus({preventScroll:true})}

function vfGo(i){const F=FV;if(!F||i<0||i>=F.slides.length)return;F.slides[i].scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'})}
function vfSnd(){const b=$('#vfsnd');if(!b||!FV)return;b.innerHTML=`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/>${FV.muted?'<path d="M16 9.5l5 5M21 9.5l-5 5"/>':'<path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/>'}</svg>`;b.title=FV.muted?'Ljud av':'Ljud på';b.setAttribute('aria-label',FV.muted?'Slå på ljudet':'Stäng av ljudet');b.classList.toggle('off',FV.muted)}
function vfApplyMute(){const F=FV;if(!F||!F.el||F.el.anim)return;if(F.el.ytP){F.muted?F.el.ytP.mute():F.el.ytP.unMute()}else F.el.muted=F.muted}
function vfToggle(){const F=FV;if(!F||!F.el)return;if(F.el.paused){const p=F.el.play();if(p&&p.catch)p.catch(()=>{})}else F.el.pause()}
function vfCur(){const F=FV;return F&&F.i>=0?{v:F.list[F.i],sl:F.slides[F.i]}:null}

/* animation som "video": samma fart som förhandsvisningarna (PSPD), kort paus i slutet, sedan om igen */
function animShim(el,T,fr){const g=el.querySelector('.thf'),HOLD=1.2*PSPD,L=T+HOLD;let t=0,pl=false,raf=0,last=0,tu=0;
  const fire=n=>el.dispatchEvent(new Event(n)),draw=()=>{try{g.innerHTML=fr(Math.min(T,t))}catch(e){}};
  const tick=ts=>{raf=0;if(!pl||!el.isConnected)return;if(last)t+=(ts-last)/1000*PSPD;last=ts;if(t>=L)t=0;draw();if(ts-tu>200){tu=ts;fire('timeupdate')}raf=requestAnimationFrame(tick)};
  Object.defineProperties(el,{paused:{get:()=>!pl},duration:{get:()=>T},currentTime:{get:()=>Math.min(T,t),set:x=>{t=Math.max(0,Math.min(T,+x||0));draw();fire('timeupdate')}}});
  el.anim=true;el.play=()=>{if(!pl){pl=true;last=0;fire('play');if(!raf)raf=requestAnimationFrame(tick)}return Promise.resolve()};
  el.pause=()=>{if(pl){pl=false;if(raf){cancelAnimationFrame(raf);raf=0}fire('pause')}};
  draw();return el}
function vfAnimEl(it,sl){const el=sl.querySelector('.vfanim');if(el.anim)return el;
  if(it.k==='t'){const sim=prep(it.o);animShim(el,sim.T,tm=>cardFrame(sim,tm))}
  else{const sim=xSim(it.o.anim);animShim(el,sim.T,tm=>xFrame(sim,tm,{noArrows:true}))}
  vfMedia(el);return el}

/* händelser för det element som spelar just nu (det delade <video> binds en gång, YouTube-spelare och animationer när de skapas) */
function vfMedia(el){
  el.addEventListener('play',()=>{const c=vfCur();if(!c||FV.el!==el)return;c.sl.classList.remove('paused');if(!FV.view&&el.currentTime<1)vfStartView(c.v)});
  el.addEventListener('pause',()=>{const c=vfCur();if(!c||FV.el!==el)return;c.sl.classList.add('paused');vfSendPos(true)});
  el.addEventListener('timeupdate',()=>{const F=FV,c=vfCur();if(!c||F.el!==el)return;const t=el.currentTime,d=el.duration||c.v.o.duration_s||1;
    const b=c.sl.querySelector('.vfbar i');if(b)b.style.width=Math.min(100,100*t/d).toFixed(2)+'%';
    F.max=Math.max(F.max,t);if(Date.now()-F.sent>10000)vfSendPos()});
  /* som TikTok: en färdig video börjar om. Varven räknas som samma visning, så statistiken inte blåses upp. */
  el.addEventListener('ended',()=>{const F=FV;if(!F||F.el!==el)return;vfSendPos(true);el.currentTime=0;const p=el.play();if(p&&p.catch)p.catch(()=>{})});
}
function vfStop(){const F=FV;if(!F||!F.el)return;const el=F.el,sl=F.slides[F.i];vfSendPos(true);F.view=null;F.max=0;F.lastMax=0;clearTimeout(F.vt);
  if(el.anim){el.pause();el.currentTime=0}
  else if(el.ytP){try{el.ytP.destroy()}catch(e){}el.remove()}
  else{el.pause();el.removeAttribute('src');try{el.load()}catch(e){}}
  if(sl){sl.classList.remove('on','paused');const b=sl.querySelector('.vfbar i');if(b)b.style.width='0'}
  F.el=null}
async function vfActivate(i){const F=FV;if(!F||F.i===i||!F.slides[i])return;vfStop();F.i=i;const it=F.list[i],v=it.o,sl=F.slides[i],box=sl.querySelector('.vfm');if(it.mn)mnSeenItem(it);
  sl.classList.add('on');vfHash(it);
  const err=t=>{const p=sl.querySelector('.vferr');if(p){p.hidden=false;p.textContent=t}};
  if(it.k!=='v'){const el=vfAnimEl(it,sl);F.el=el;el.play()}
  else if(isImg(v)){let el=box.querySelector('.vfstill');if(!el){el=document.createElement('div');el.className='vfstill';box.appendChild(el);animShim(el,6,()=>'');vfMedia(el)}F.el=el;el.play()}
  else if(v.yt){const el=document.createElement('div');el.className='vfyt';box.appendChild(el);ytShim(el);vfMedia(el);F.el=el;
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
  const n=F.list[i+1];if(n&&n.k==='v'&&!n.o.yt)signed([n.o.path]);
}
/* visningar: videor som i vanliga spelaren; kombinationer och övningar när de har synts i två sekunder */
async function vfStartView(it){const F=FV;F.view=null;F.max=0;F.lastMax=0;
  if(it.k!=='v'){F.view='pending';F.vt=setTimeout(()=>{if(FV!==F||F.list[F.i]!==it)return;F.view='x';it.views++;rpc('feed_view',{p_team:CUR.id,p_kind:it.k,p_id:it.id}).catch(()=>{})},2000);return}
  const v=it.o;
  try{const id=await rpc('video_view_start',{p_video:v.id,p_team:CUR.id});if(FV!==F)return;F.view=id;v.views++;it.views++;v.seen_at=new Date().toISOString();if(!v.seen){v.seen=true;DATA.vnew=Math.max(0,(DATA.vnew||0)-1);vBadge()}}catch(e){}}
function vfSendPos(force){const F=FV;if(!F||!F.view||typeof F.view==='string')return;if(!force&&F.max-F.lastMax<1)return;if(F.max<=F.lastMax)return;
  F.lastMax=F.max;F.sent=Date.now();rpc('video_view_pos',{p_view:F.view,p_pos:F.max}).catch(()=>{})}
function vfLeave(){const F=FV;if(!F)return;vfStop();if(F.io)F.io.disconnect();document.removeEventListener('keydown',F.key);if(F.docClick)document.removeEventListener('click',F.docClick);document.documentElement.classList.remove('vfon');FV=null}
document.addEventListener('visibilitychange',()=>{if(document.hidden&&FV){vfSendPos(true);if(FV.el&&!FV.el.paused)FV.el.pause()}});
function fWith(it){const L=it.k==='v'&&it.o.people||[];return L.length?'<span aria-hidden="true">👥</span> '+esc(L.map(pName).join(', ')):''}
