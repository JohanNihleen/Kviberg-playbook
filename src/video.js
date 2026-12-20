
/* ================= VIDEOR: lista, spelare, uppladdning, kommentarer, kopplingar, delning ================= */
const MB_JS='https://cdn.jsdelivr.net/npm/mediabunny@1.66.5/dist/bundles/mediabunny.min.mjs';
const VKIND={match:'Match',training:'Träning',exercise:'Övning',other:'Övrigt'};
const V_VBR=1200000,V_ABR=96000,V_MAXDUR=7200,V_MAXORIG=2147483648;
let VD=null,VS={kind:'',q:'',me:false},VP=null,UP=null,VURL={},VNOTE='';
const NOTIFY_URL=SB_BASE+'/functions/v1/video-notify';
const mb=()=>(mb.p=mb.p||import(MB_JS));
const fmtDur=s=>{s=Math.max(0,Math.round(s||0));const h=Math.floor(s/3600),m=Math.floor(s%3600/60),x=s%60;return(h?h+':'+String(m).padStart(2,'0'):m)+':'+String(x).padStart(2,'0')};
const fmtBytes=b=>!b?'0 MB':b>=1073741824?(b/1073741824).toFixed(1).replace('.',',')+' GB':Math.max(1,Math.round(b/1048576))+' MB';
const MON=['jan','feb','mar','apr','maj','jun','jul','aug','sep','okt','nov','dec'];
const fmtDay=d=>{if(!d)return'';const x=new Date(String(d).length===10?d+'T12:00:00':d);return x.getDate()+' '+MON[x.getMonth()]+' '+x.getFullYear()};
const thumbPath=v=>v.team_id+'/'+v.id+'.jpg';
const isImg=v=>!!v&&v.media==='image';
const isImgFile=f=>/^image\//.test(f.type||'')||/\.(jpe?g|png|webp|gif|heic|heif)$/i.test(f.name||'');
/* en stillbild får samma gränssnitt som <video> (står alltid på 0 s), så att kommentarer och visningar fungerar likadant */
function stillShim(el){Object.defineProperties(el,{currentTime:{get:()=>0,set:()=>{}},paused:{get:()=>true},duration:{get:()=>0}});el.play=()=>Promise.resolve();el.pause=()=>{};return el}
const isMgr=()=>ROLE==='coach'||ROLE==='clubadmin';
/* ---------- YouTube ---------- */
const ytThumb=id=>'https://i.ytimg.com/vi/'+id+'/mqdefault.jpg';
const thAttr=v=>v.yt?` data-yt="${esc(v.yt)}"`:v.thumb?` data-thumb="${esc(thumbPath(v))}"`:'';
const ytErrText=c=>c===100?'YouTube-videon finns inte eller är privat.':c===101||c===150?'Den här YouTube-videon får inte spelas på andra sidor – ägaren har stängt av inbäddning.':c===2?'Ogiltig YouTube-länk.':'Kunde inte spela YouTube-videon.';
function ytParse(s){s=String(s||'').trim();if(/^[A-Za-z0-9_-]{11}$/.test(s))return s;let u;try{u=new URL(/^https?:/i.test(s)?s:'https://'+s)}catch(e){return null}
  const h=u.hostname.replace(/^(www|m|music)\./,'');let id=null;
  if(h==='youtu.be')id=u.pathname.slice(1).split('/')[0];
  else if(h==='youtube.com'||h==='youtube-nocookie.com'){id=u.searchParams.get('v');if(!id){const m=u.pathname.match(/^\/(?:embed|shorts|live|v)\/([^/?#]+)/);if(m)id=m[1]}}
  return id&&/^[A-Za-z0-9_-]{11}$/.test(id)?id:null}
function ytApi(){return ytApi.p=ytApi.p||new Promise((res,rej)=>{if(window.YT&&window.YT.Player)return res(window.YT);const prev=window.onYouTubeIframeAPIReady;
  window.onYouTubeIframeAPIReady=()=>{try{prev&&prev()}catch(e){}res(window.YT)};const sc=document.createElement('script');sc.src='https://www.youtube.com/iframe_api';sc.onerror=()=>{ytApi.p=null;rej(new Error('Kunde inte nå YouTube.'))};document.head.appendChild(sc)})}
/* I appen körs sidan som capacitor://localhost, och den adressen godtar inte YouTube ("Fel 153 – videospelarens konfiguration").
   Där går spelaren via mellansidan yt.html på webbplatsen, som styrs med postMessage. Webben spelar YouTube direkt som förut.
   localStorage kv-ytwrap = annan adress till mellansidan (för test). */
function ytWrapUrl(){try{const o=localStorage.getItem('kv-ytwrap');if(o)return o}catch(e){}return NATIVE?WEB_URL+'yt.html':''}
const ytWrapSrc=(u,id,start)=>u+'?v='+encodeURIComponent(id)+'&o='+encodeURIComponent(location.origin)+(start?'&start='+start:'');
/* samma metoder som YT.Player, de som ytShim och flödet använder */
function ytWrapPlayer(box,id,ev,u){const fr=document.createElement('iframe'),org=new URL(u,location.href).origin;
  fr.src=ytWrapSrc(u,id);fr.title='YouTube';fr.allow='autoplay; encrypted-media; picture-in-picture; fullscreen';fr.allowFullscreen=true;box.replaceWith(fr);
  let t=0,at=0,r=1,d=0,s=-1,title='';
  const cmd=(c,x)=>{try{fr.contentWindow.postMessage(Object.assign({ytc:1,c},x||{}),org)}catch(e){}};
  const on=e=>{if(e.source!==fr.contentWindow||e.origin!==org)return;const m=e.data||{};if(!m.ytw)return;
    if(m.t!=null){t=+m.t||0;at=performance.now()}if(m.r)r=+m.r;if(m.d)d=+m.d;
    if(m.e==='ready'){title=m.title||'';ev.onReady()}
    else if(m.e==='state'){s=m.s;ev.onStateChange({data:m.s})}
    else if(m.e==='error')ev.onError({data:m.c})};
  addEventListener('message',on);
  return{getCurrentTime:()=>s===1?t+(performance.now()-at)/1000*r:t,getDuration:()=>d,getPlaybackRate:()=>r,getVideoData:()=>({title}),
    setPlaybackRate:x=>{r=+x||1;cmd('rate',{r})},playVideo:()=>cmd('play'),pauseVideo:()=>cmd('pause'),
    seekTo:x=>{t=+x||0;at=performance.now();cmd('seek',{t})},mute:()=>cmd('mute'),unMute:()=>cmd('unmute'),
    destroy:()=>{removeEventListener('message',on);fr.remove()}}}
/* Gör en <div> till en "video" med samma gränssnitt som <video> (currentTime, play, pause och händelserna play/pause/ended/seeked/timeupdate/loadedmetadata),
   så att kommentarer, kopplingar, ritningar, A–B-loop och visningsstatistik fungerar även för YouTube. */
function ytShim(el){let P=null,st=-1,tm=0,last=0;
  const fire=n=>el.dispatchEvent(new Event(n));
  const tick=()=>{if(!el.isConnected||!P){clearInterval(tm);tm=0;return}const t=P.getCurrentTime();if(Math.abs(t-last)>1.5)fire('seeked');last=t;fire('timeupdate')};
  Object.defineProperties(el,{
    currentTime:{get:()=>P?P.getCurrentTime():0,set:t=>{if(!P)return;const wp=st!==1&&st!==3;P.seekTo(t,true);if(wp)P.pauseVideo();last=t;setTimeout(()=>{fire('seeked');fire('timeupdate')},80)}},
    duration:{get:()=>P?P.getDuration()||NaN:NaN},
    paused:{get:()=>st!==1&&st!==3},
    playbackRate:{get:()=>P?P.getPlaybackRate():1,set:r=>{if(P)P.setPlaybackRate(r)}},
    videoWidth:{get:()=>P?1280:0},videoHeight:{get:()=>P?720:0},
    controls:{get:()=>true,set:()=>{}}});
  el.play=()=>{if(P)P.playVideo();return Promise.resolve()};
  el.pause=()=>{if(P)P.pauseVideo()};
  el.ytMount=async id=>{const W=ytWrapUrl(),Y=W?null:await ytApi();const box=document.createElement('div');el.appendChild(box);
    await new Promise((res,rej)=>{
      const events={onReady:()=>{P=p;el.ytP=p;res()},onError:e=>{el.ytErr=e.data;if(!P)rej(Object.assign(new Error('yt'),{yt:e.data}));else fire('error')},
        onStateChange:e=>{const s2=e.data,was=st;st=s2;
          if(s2===1||s2===3){if(was!==1&&was!==3)fire('play');if(!tm)tm=setInterval(tick,250)}
          else if(s2===2||s2===0){clearInterval(tm);tm=0;fire('timeupdate');fire('pause');if(s2===0)fire('ended')}}};
      const p=W?ytWrapPlayer(box,id,events,W):new Y.Player(box,{videoId:id,host:'https://www.youtube-nocookie.com',playerVars:{rel:0,playsinline:1,modestbranding:1},events});
      if(W)setTimeout(()=>{if(!P){try{p.destroy()}catch(e){}rej(new Error('yt-timeout'))}},20000)});
    fire('loadedmetadata')};
  return el}
async function signed(paths){const now=Date.now(),need=paths.filter(p=>!VURL[p]||now-VURL[p].at>2.5*3600e3);
  if(need.length&&SB){try{const{data}=await SB.storage.from('videos').createSignedUrls(need,3*3600);(data||[]).forEach(d=>{if(d.signedUrl)VURL[d.path]={u:d.signedUrl,at:now}})}catch(e){}}
  return Object.fromEntries(paths.map(p=>[p,VURL[p]&&VURL[p].u]))}
function vMeta(v){return[VKIND[v.kind],fmtDay(v.played_on),v.kind==='match'&&v.opponent?'mot '+v.opponent:''].filter(Boolean).join(' · ')}

/* ---------- lista ---------- */
async function videoPage(){
  root.innerHTML=header()+`<main class="g"><div class="wrap"><div id="vp"><p class="muted">Laddar videor…</p></div></div></main>`;bindHeader();
  try{await vLoad()}catch(e){const p=$('#vp');if(p)p.textContent='Kunde inte läsa videorna. '+errMsg(e);return}
  if(location.hash==='#videor')renderVideos();
}
async function vLoad(){VD=await rpc('videos_list',{p_team:CUR.id});VD.team=CUR.id;DATA.vnew=VD.videos.filter(v=>v.status==='ready'&&!v.seen).length;vBadge()}
function vBadge(){const n=DATA.vnew||0;
  for(const k of ['videor','feed']){const a=document.querySelector(`.tnav a[data-nav=${k}]`);if(!a)continue;let b=a.querySelector('.bdg');
    if(!n){if(b)b.remove();continue}if(!b){b=document.createElement('span');b.className='bdg';a.appendChild(b)}b.textContent=n;b.setAttribute('aria-label',n+(k==='feed'?' nytt i flödet':' nya videor'))}
  navMore()}
function vSeenTxt(t){const a=new Date(t),n=new Date();a.setHours(0,0,0,0);n.setHours(0,0,0,0);const d=Math.max(0,Math.round((n-a)/864e5));
  return d===0?'Du tittade idag':d===1?'Du tittade igår':'Du tittade för '+d+' dagar sedan'}
function vCard(v){
  if(v.status!=='ready'){const old=Date.now()-new Date(v.created_at).getTime()>3*3600e3;
    return `<div class="card vcard vfail" data-vid="${esc(v.id)}"><div class="vth"><span class="vbig">${old?'⚠︎':'⏳'}</span></div><div class="cbody"><h3>${esc(v.title)}</h3><p class="muted">${old?'Uppladdningen avbröts.':(UP&&UP.id===v.id?'Laddas upp just nu…':'Uppladdning pågår eller avbröts.')}</p>${v.can_manage&&!(UP&&UP.id===v.id)?'<button class="btn sm danger" data-act="vdel">Ta bort</button>':''}</div></div>`}
  return `<a class="card vcard" href="#v-${esc(v.id)}" data-vid="${esc(v.id)}"><div class="vth${isImg(v)?' vimg':''}"${thAttr(v)}>${isImg(v)?'':'<span class="vbig" aria-hidden="true">▶</span>'}<span class="vtags">${isImg(v)?'<span class="tag vpic">Bild</span>':''}${v.seen_at?`<span class="tag vseen">${vSeenTxt(v.seen_at)}</span>`:!v.seen?'<span class="tag vnew">Ny</span>':''}${v.src_team_name?`<span class="tag vsrc">Från ${esc(v.src_team_name)}</span>`:''}${v.yt?'<span class="tag vyt">YouTube</span>':''}${v.public&&ROLE!=='relative'?'<span class="tag vpub">Publikt</span>':''}</span>${isImg(v)?'':`<span class="vdur">${fmtDur(v.duration_s)}</span>`}</div>
  <div class="cbody"><h3>${esc(v.title)}</h3><div class="vmeta">${esc(vMeta(v))}</div>${v.description?`<p>${pBody(v.description,v.people)}</p>`:''}<div class="cmeta">${ROLE==='relative'?'':`<span aria-label="${v.views} visningar">👁 ${v.views}</span> · `}<span aria-label="${v.likes} gillar">♥ ${v.likes}</span>${v.comments?` · <span aria-label="${v.comments} kommentarer">💬 ${v.comments}</span>`:''}${v.links&&v.links.length?` · <span>${v.links.length} ${v.links.length===1?'kombination':'kombinationer'}</span>`:''}</div></div></a>`}
function renderVideos(msg){
  const D=VD,q=VS.q.toLowerCase();
  const myId=ME&&ME.profile&&ME.profile.id;
  const list=D.videos.filter(v=>(!VS.media||(VS.media==='image')===isImg(v))&&(!VS.me||(v.people||[]).some(p=>p.id===myId))&&(!VS.kind||v.kind===VS.kind)&&(!q||(v.title+' '+(v.opponent||'')+' '+v.description).toLowerCase().includes(q)));
  const quota=D.quota_gb*1073741824,pct=quota?Math.min(100,Math.round(100*D.used_bytes/quota)):100;
  const nt=NOTE;NOTE='';
  $('#vp').innerHTML=`${nt?`<div class="note">${esc(nt)}</div>`:''}<div class="homehead"><div><h1>Media</h1><p class="muted" style="margin:6px 0 0">${D.relative?`Bilder och videor från ${esc(CUR.name)} som tränarna har gjort publika.`:`Videor och bilder från matcher och träningar för ${esc(CUR.name)}.`}</p>${list.some(v=>v.status==='ready')?`<a class="btn pri vfgo" href="#vflode">▶ Spela i flöde</a>`:''}</div>
  ${D.can_upload?`<div class="vup"><a class="btn pri" href="#videor-ny">+ Lägg till video eller bild</a><div class="vq"><div class="vqb${pct>=90?' full':''}"><i style="width:${pct}%"></i></div><span>Lagring: ${fmtBytes(D.used_bytes)} av ${D.quota_gb} GB</span></div></div>`:''}</div>
  <div class="filters"><input type="text" id="vq" placeholder="Sök på titel eller motståndare" value="${esc(VS.q)}" aria-label="Sök i Media"><div class="chips" role="group" aria-label="Typ">${[['','Allt'],['video','Videor'],['image','Bilder']].map(([k,l])=>`<button class="chip" data-media="${k}" aria-pressed="${(VS.media||'')===k}">${l}</button>`).join('')}</div><div class="chips">${[['','Alla'],['match','Match'],['training','Träning'],['exercise','Övning'],['other','Övrigt']].map(([k,l])=>`<button class="chip" data-k="${k}" aria-pressed="${VS.kind===k}">${l}</button>`).join('')}${D.relative?'':`<button class="chip chme" id="vme" aria-pressed="${VS.me}"># Med mig</button>`}</div></div>
  <div class="cards">${list.map(vCard).join('')||`<div class="empty">${D.videos.length?'Inget matchar.':'Inget här än'+(D.can_upload?' – lägg till lagets första video eller bild med “+ Lägg till video eller bild”.':'.')}</div>`}</div><div class="status" id="vst" role="status">${esc(msg||'')}</div>`;
  const vp=$('#vp');
  vp.querySelectorAll('[data-k]').forEach(b=>b.onclick=()=>{VS.kind=b.dataset.k;renderVideos()});
  vp.querySelectorAll('[data-media]').forEach(b=>b.onclick=()=>{VS.media=b.dataset.media;renderVideos()});
  const mb=$('#vme');if(mb)mb.onclick=()=>{VS.me=!VS.me;renderVideos()};
  const qi=$('#vq');qi.oninput=()=>{VS.q=qi.value;const p=qi.selectionStart;renderVideos();const n=$('#vq');n.focus();n.setSelectionRange(p,p)};
  vp.onclick=async e=>{const b=e.target.closest('button[data-act=vdel]');if(!b)return;const id=b.closest('[data-vid]').dataset.vid,v=VD.videos.find(x=>x.id===id);
    if(!b.dataset.c){b.dataset.c=1;b.textContent='Säker?';return}
    try{await vRemove(v);VD.videos=VD.videos.filter(x=>x.id!==id);renderVideos('Borttagen.')}catch(er){$('#vst').textContent=errMsg(er)}};
  vThumbs();
}
async function vThumbs(){document.querySelectorAll('[data-yt]').forEach(e=>{if(!e.querySelector('img')){const i=document.createElement('img');i.alt='';i.loading='lazy';i.src=ytThumb(e.dataset.yt);e.prepend(i)}});
  const els=[...document.querySelectorAll('[data-thumb]')];if(!els.length)return;
  const u=await signed([...new Set(els.map(e=>e.dataset.thumb))]);
  els.forEach(e=>{const s=u[e.dataset.thumb];if(s&&!e.querySelector('img')){const i=document.createElement('img');i.alt='';i.loading='lazy';i.src=s;e.prepend(i)}})}
async function vRemove(v){if(!v.yt)try{await SB.storage.from('videos').remove([v.path,thumbPath(v)])}catch(e){}await rpc('video_delete',{p_id:v.id})}

/* ---------- spelare ---------- */
function vLeave(){vfLeave();document.documentElement.classList.remove('vupon');if(VP){vSendPos(true);if(VP.raf)cancelAnimationFrame(VP.raf);if(VP.ro)VP.ro.disconnect();VP=null}if(document.fullscreenElement)document.exitFullscreen().catch(()=>{})}
async function videoPlay(arg){
  const[id,atS]=String(arg).split('@'),at0=atS!=null&&isFinite(+atS)?+atS:null;
  if(!VD||VD.team!==CUR.id||!VD.videos.some(v=>v.id===id)){try{await vLoad()}catch(e){NOTE='Kunde inte öppna videon. '+errMsg(e);location.hash='#videor';return}}
  let v=VD.videos.find(x=>x.id===id&&x.status==='ready');
  if(!v&&!videoPlay.hop){let tm=null;try{tm=await rpc('video_home',{p_video:id})}catch(e){}
    if(tm&&tm!==CUR.id&&ME.teams.some(t=>t.id===tm&&t.status==='active')){videoPlay.hop=1;try{await openTeam(tm)}finally{videoPlay.hop=0}return}}
  if(!v){NOTE='Videon finns inte (längre) i '+CUR.name+'.';location.hash='#videor';return}
  const mgr=isMgr(),own=v.team_id===CUR.id,canLink=v.can_manage&&own,img=isImg(v),REL=ROLE==='relative';
  VP={v,view:null,max:0,lastMax:0,sent:0,A:null,B:null,ended:false,fps:30,com:[],cat:null,dr:[],drawing:null,shown:null,lastT:0,raf:0,H:562.5};
  const fromF=VFROM&&/^#(feed|vf)/.test(VFROM)?VFROM:null;VFROM=null;
  root.innerHTML=header()+`<main class="g"><div class="wrap"><a class="back" href="${fromF?esc(fromF):'#videor'}">${fromF?'← Tillbaka till flödet':'← Media'}</a>
  <div class="vplayer${img?' vimgp':''}">${img?'<img id="vimg" alt=""><div id="vv" hidden></div>':v.yt?'<div id="vv" class="ytv"></div>':'<video id="vv" controls playsinline preload="metadata"></video>'}<svg class="vdraw" id="vdraw" aria-hidden="true"></svg><div class="vdnote" id="vdnote" hidden></div></div>
  <div class="vdbar" id="vdbar" hidden></div>
  <div class="vmk" id="vmk" aria-label="Markeringar i videon"${img||REL?' hidden':''}></div>
  <div class="vtools" role="toolbar" aria-label="Analysverktyg"${img?' hidden':''}>
    <div class="chips" id="vspd">${[0.25,0.5,1].map(s=>`<button class="chip" data-spd="${s}" aria-pressed="${s===1}">${String(s).replace('.',',')}×</button>`).join('')}</div>
    <div class="vbtns"><button class="btn sm" data-t="-5" aria-label="Bakåt 5 sekunder">−5 s</button><button class="btn sm" data-f="-1" aria-label="En bild bakåt">‹ bild</button><button class="btn sm" data-f="1" aria-label="En bild framåt">bild ›</button><button class="btn sm" data-t="5" aria-label="Framåt 5 sekunder">+5 s</button></div>
    ${mgr?'<div class="vbtns"><button class="btn sm pri" id="vdrawb" aria-label="Rita på bilden">✎ Rita</button></div>':''}<label class="chk vdp" id="vdpw" hidden><input type="checkbox" id="vdpause"${ls.get('kv-drpause')==='0'?'':' checked'}> Pausa vid ritningar</label>${document.fullscreenEnabled?'<button class="btn sm" id="vfs" aria-label="Helskärm med ritningar">⛶ Helskärm</button>':''}
    <div class="vbtns vab"><button class="btn sm" id="vA">A</button><button class="btn sm" id="vB">B</button><button class="btn sm" id="vAB" hidden>Stoppa loop</button><span class="fine" id="vABt">Loopa ett avsnitt: sätt A och B</span></div>
  </div>
  ${REL?'':'<section class="panel vcomtop" id="vcom"><h3>Kommentarer</h3><p class="muted">Laddar…</p></section>'}
  <div class="vinfo"><div class="vtxt"><h1>${esc(v.title)}</h1><div class="vmeta">${esc(vMeta(v))}${v.public&&!REL?' <span class="tag vpub">Publikt</span>':''}</div>${v.src_team_name?`<p class="fine srcnote">Från <b>${esc(v.src_team_name)}</b> – delad i klubben.</p>`:''}${v.description?`<p>${pBody(v.description,v.people)}</p>`:''}<div class="vppl" id="vppl">${vPplInner(v)}</div><p class="fine">${v.by?(v.yt?'Länkad av ':'Uppladdad av ')+esc(v.by)+' · ':''}${fmtDay(v.created_at)}${img?'':' · '+fmtDur(v.duration_s)}${v.yt?` · <a href="https://www.youtube.com/watch?v=${esc(v.yt)}" target="_blank" rel="noopener">Öppna på YouTube</a>`:''}</p></div>
    <div class="vact"><button class="vlike" id="vlike" aria-pressed="${v.liked}" aria-label="Gilla">♥ <span>${v.likes}</span></button>${REL?'':`<span class="muted" id="vviews">👁 ${v.views} ${v.views===1?'visning':'visningar'}</span>`}${own||REL?chShareBtn('v',v.id,v.public,'btn sm'):''}${own||v.can_manage||mgr?'':'<button class="btn sm" id="vrep">⚑ Anmäl</button>'}</div><div class="status" id="vrepst" role="status"></div></div>
  ${VNOTE?`<p class="note">${esc(VNOTE)}</p>`:''}
  <div class="vcols"><div>
  <section class="panel" id="vlinks"${!v.links.length&&!canLink?' hidden':''}></section>
  </div><div>
  ${mgr?`<section class="panel" id="vstats"><h3>Vem har tittat</h3><p class="muted">Laddar…</p></section>`:''}
  ${v.can_manage||mgr?`<section class="panel" id="vman"><h3>Hantera</h3><div class="lrow">${v.can_manage?'<button class="btn sm" id="vedit">Redigera</button>':''}${v.can_share?'<button class="btn sm" id="vshare" aria-expanded="false">Dela i klubben</button>':''}${v.can_public&&own?`<button class="btn sm" id="vpub" aria-pressed="${!!v.public}" title="Publika bilder och videor syns även för lagets anhöriga">${v.public?'🌐 Publikt – gör privat':'🔒 Privat – gör publikt'}</button>`:''}${v.can_manage&&own&&!v.notified?'<button class="btn sm" id="vmail">Mejla laget</button>':''}${mgr&&!v.yt?'<button class="btn sm" id="vdl">Ladda ner</button>':''}${v.can_manage?'<button class="btn sm danger" id="vdel">Ta bort</button>':''}${!own&&mgr?'<button class="btn sm danger" id="vunpub">Ta bort från laget</button>':''}</div><div id="vform"></div><div class="status" id="vmst" role="status"></div></section>`:''}
  </div></div>
  </div></main>`;
  bindHeader();VNOTE='';
  const vr=$('#vrep');if(vr)vr.onclick=()=>ugcReport(vr,$('#vrepst'),'video',v.id);
  const el=$('#vv');if(v.yt)ytShim(el);if(img)stillShim(el);
  if(!REL){vLinksUI();vExLoad();vComments();vDrawings()}
  if(!v.yt){
    const u=await signed([v.path].concat(v.thumb?[thumbPath(v)]:[]));
    if(!VP||VP.v!==v)return;
    if(!u[v.path]){$('.vplayer').innerHTML=`<p class="empty">Kunde inte ladda ${img?'bilden':'videon'}. Ladda om sidan och försök igen.</p>`;return}
    if(img){const im=$('#vimg');im.alt=v.title;im.src=u[v.path];vStartView()}
    else{if(v.thumb&&u[thumbPath(v)])el.poster=u[thumbPath(v)];el.src=u[v.path]}
  }
  if(at0!=null){el.addEventListener('loadedmetadata',()=>{el.currentTime=Math.min(at0,(el.duration||at0+1)-0.1)},{once:true});history.replaceState(null,'','#v-'+v.id)}
  el.addEventListener('play',()=>{if(el.currentTime<0.5||VP.ended){VP.ended=false;vStartView()}});
  el.addEventListener('ended',()=>{VP.ended=true;vSendPos(true)});
  el.addEventListener('pause',()=>{vSendPos(true);vdCheck()});
  el.addEventListener('seeked',()=>{if(!VP)return;VP.lastT=el.currentTime;vdCheck()});
  el.addEventListener('loadedmetadata',vdRect);
  if(window.ResizeObserver){VP.ro=new ResizeObserver(()=>vdRect());VP.ro.observe($('.vplayer'))}
  VP.raf=requestAnimationFrame(vdTick);
  el.addEventListener('timeupdate',()=>{if(!VP)return;VP.max=Math.max(VP.max,el.currentTime);
    if(VP.A!=null&&VP.B!=null&&el.currentTime>=VP.B){el.currentTime=VP.A}
    vdCross();
    if(VP.cat==null){const c=$('#vcat');if(c)c.textContent=fmtDur(el.currentTime)}
    const lc=$('#vlcat');if(lc)lc.textContent=fmtDur(el.currentTime);
    if(Date.now()-VP.sent>10000)vSendPos()});
  if(v.yt){el.addEventListener('error',()=>{const n=$('#vdnote');if(n){n.hidden=false;n.textContent=ytErrText(el.ytErr)}});
    el.ytMount(v.yt).then(()=>{if(VP&&VP.v===v&&el.duration>0&&Math.abs(el.duration-v.duration_s)>1){v.duration_s=el.duration;vMarks()}})
      .catch(e=>{if(VP&&VP.v===v)$('.vplayer').innerHTML=`<p class="empty">${esc(e.yt!=null?ytErrText(e.yt):'Kunde inte nå YouTube. Ladda om sidan och försök igen.')}</p>`})}
  $('#vspd').onclick=e=>{const b=e.target.closest('[data-spd]');if(!b)return;el.playbackRate=+b.dataset.spd;$('#vspd').querySelectorAll('[data-spd]').forEach(x=>x.setAttribute('aria-pressed',x===b))};
  document.querySelector('.vtools').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
    if(b.dataset.t)vSeek(+b.dataset.t);if(b.dataset.f)vFrame(+b.dataset.f)});
  $('#vA').onclick=()=>{VP.A=el.currentTime;if(VP.B!=null&&VP.B<=VP.A)VP.B=null;vABshow()};
  $('#vB').onclick=()=>{if(VP.A==null||el.currentTime<=VP.A+0.2){$('#vABt').textContent='Sätt A först, sedan B längre fram.';return}VP.B=el.currentTime;el.currentTime=VP.A;el.play();vABshow()};
  $('#vAB').onclick=()=>{VP.A=VP.B=null;vABshow()};
  $('#vlike').onclick=async()=>{const b=$('#vlike'),on=b.getAttribute('aria-pressed')!=='true';b.setAttribute('aria-pressed',on);
    try{const n=await rpc('video_like',{p_video:v.id,p_team:CUR.id,p_on:on});v.liked=on;v.likes=n;b.querySelector('span').textContent=n;if(mgr)vStats()}catch(e){b.setAttribute('aria-pressed',!on)}};
  $('#vmk').onclick=e=>{const b=e.target.closest('[data-at]');if(!b)return;if(b.classList.contains('d'))el.pause();vJump(+b.dataset.at)};
  const db=$('#vdrawb');if(db)db.onclick=()=>VP.drawing?vdStop():vdStart(null);
  $('#vdpause').onchange=e=>ls.set('kv-drpause',e.target.checked?'1':'0');
  const fs=$('#vfs');if(fs)fs.onclick=()=>{const p=$('.vplayer');document.fullscreenElement?document.exitFullscreen():p.requestFullscreen().catch(()=>{})};
  vdBind();
  if(mgr)vStats();
  const ed=$('#vedit');if(ed)ed.onclick=()=>vEditForm(v);
  const sh=$('#vshare');if(sh)sh.onclick=()=>vShareUI(v);
  const ml=$('#vmail');if(ml)ml.onclick=()=>vMailForm(v);
  const pb=$('#vpub');if(pb)pb.onclick=async()=>{const on=!v.public;pb.disabled=true;$('#vmst').textContent='Sparar…';
    try{await rpc('video_public_set',{p_video:v.id,p_on:on});v.public=on;VNOTE=on?(img?'Bilden':'Videon')+' är publik – lagets anhöriga kan nu se den.':(img?'Bilden':'Videon')+' är privat igen – bara laget ser den.';videoPlay(v.id)}catch(e){pb.disabled=false;$('#vmst').textContent=errMsg(e)}};
  const dl=$('#vdl');if(dl)dl.onclick=async()=>{try{const{data,error}=await SB.storage.from('videos').createSignedUrl(v.path,600,{download:(v.title.replace(/[^\wåäöÅÄÖ\- ]+/g,'').trim()||(img?'bild':'video'))+(img?'.jpg':'.mp4')});if(error)throw error;const a=document.createElement('a');a.href=data.signedUrl;document.body.appendChild(a);a.click();a.remove()}catch(e){$('#vmst').textContent='Kunde inte ladda ner. '+errMsg(e)}};
  const dd=$('#vdel');if(dd)dd.onclick=async()=>{if(!dd.dataset.c){dd.dataset.c=1;dd.textContent='Säker? Videon tas bort för alla';return}
    $('#vmst').textContent='Tar bort…';try{VP=null;await vRemove(v);VD.videos=VD.videos.filter(x=>x.id!==v.id);location.hash='#videor'}catch(e){$('#vmst').textContent=errMsg(e)}};
  const up=$('#vunpub');if(up)up.onclick=async()=>{if(!up.dataset.c){up.dataset.c=1;up.textContent='Säker? Lagets kommentarer försvinner';return}
    $('#vmst').textContent='Tar bort…';try{await rpc('video_publish',{p_video:v.id,p_team:CUR.id,p_on:false});VP=null;VD.videos=VD.videos.filter(x=>x.id!==v.id);NOTE='Videon är borttagen från '+CUR.name+'.';location.hash='#videor'}catch(e){$('#vmst').textContent=errMsg(e)}};
}
function vJump(t){const el=$('#vv');if(!el)return;el.currentTime=Math.max(0,Math.min((el.duration||1e9)-0.05,t));el.scrollIntoView({block:'nearest',behavior:'smooth'})}
/* markeringar under videon: kommentarer (prick) och kombinationer (romb) */
function vMarks(){const box=$('#vmk');if(!box||!VP)return;const D=VP.v.duration_s||1,pos=t=>Math.max(0,Math.min(100,100*t/D)).toFixed(2);
  const m=[...VP.com.map(c=>({at:c.at,k:'c',t:fmtDur(c.at)+' · '+fullName(c)+': '+c.body.slice(0,60)})),...VP.v.links.filter(l=>l.at!=null).map(l=>({at:l.at,k:'t',t:fmtDur(l.at)+' · '+l.name})),...(VP.v.ex||[]).filter(l=>l.at!=null).map(l=>({at:l.at,k:'x',t:fmtDur(l.at)+' · Övning: '+l.name})),...VP.dr.map(d=>({at:d.at,k:'d',t:fmtDur(d.at)+' · Ritning'+(d.note?': '+d.note.slice(0,60):'')}))];
  box.hidden=!m.length;
  box.innerHTML=m.map(x=>`<button type="button" class="vm ${x.k}" data-at="${x.at}" style="left:${pos(x.at)}%" title="${esc(x.t)}" aria-label="${esc(x.t)}"></button>`).join('')}
/* kopplade kombinationer och övningar */
async function vExLoad(){const P=VP;if(!P)return;try{const L=await rpc('video_exlinks',{p_video:P.v.id,p_team:CUR.id});if(VP!==P)return;P.v.ex=L;vLinksUI();vMarks()}catch(e){}}
async function vExBank(){const P=VP;try{if(!XB||XB.team!==CUR.id)await xLoad();if(VP===P)vLinksUI(...(P.lm||[]))}catch(e){}}
function vLinksUI(msg,lnk){const box=$('#vlinks');if(!box||!VP)return;const v=VP.v,canLink=v.can_manage&&v.team_id===CUR.id,ex=v.ex||[],canNew=canLink&&canEdit();VP.lm=msg?[msg,lnk]:null;if(msg)FRV=null;
  const own=DATA.tactics.slice().sort((a,b)=>(a.type===b.type?0:a.type==='off'?-1:1)||a.name.localeCompare(b.name,'sv'));
  const bank=XB&&XB.team===CUR.id?XB.exercises.slice().sort((a,b)=>a.name.localeCompare(b.name,'sv')):[];
  if(canLink&&!(XB&&XB.team===CUR.id)&&!VP.xbReq){VP.xbReq=1;vExBank()}
  const all=[...v.links.map(l=>({...l,k:'t'})),...ex.map(l=>({...l,k:'x'}))].sort((a,b)=>(a.at==null?-1:a.at)-(b.at==null?-1:b.at));
  box.hidden=!all.length&&!canLink;
  box.innerHTML=`<h3>Kombinationer och övningar i videon</h3>${all.length?`<div class="vlk">${all.map(l=>`<div class="vl ${l.k}">${l.at!=null?`<button class="vts" data-at="${l.at}" aria-label="Hoppa till ${fmtDur(l.at)}">${fmtDur(l.at)}</button>`:'<span class="vts none">–</span>'}<span class="vlk2">${l.k==='x'?'Övning':'Kombination'}</span><span class="vln">${esc(l.name||'')}</span><a class="btn sm" href="${l.k==='x'?'#to-'+esc(l.eid):'#t-'+esc(l.tid)}">Visa</a>${canLink?`<button class="btn sm" data-${l.k==='x'?'xdel':'ldel'}="${l.id}" aria-label="Ta bort kopplingen till ${esc(l.name||'')}">✕</button>`:''}</div>`).join('')}</div>`:'<p class="muted">Inga kombinationer eller övningar kopplade än.</p>'}
  ${canLink?(own.length||bank.length||canNew?`<div class="vladd"><select id="vlsel" aria-label="Välj kombination eller övning"><option value="">Välj kombination eller övning…</option>${['off','def'].map(ty=>{const g=own.filter(t=>t.type===ty);return g.length?`<optgroup label="${ty==='off'?'Anfall':'Försvar'}">${g.map(t=>`<option value="t:${esc(t.id)}">${esc(t.name)}${t.src_team?' ('+esc(t.src_team_name||'')+')':''}</option>`).join('')}</optgroup>`:''}).join('')}${bank.length?`<optgroup label="Övningar">${bank.map(e=>`<option value="x:${esc(e.id)}">${esc(e.name)}</option>`).join('')}</optgroup>`:''}${canNew?'<optgroup label="Skapa ny"><option value="n:t">＋ Ny kombination…</option><option value="n:x">＋ Ny övning…</option></optgroup>':''}</select><label class="chk"><input type="checkbox" id="vlat" checked> vid <b id="vlcat">${fmtDur(($('#vv')||{}).currentTime||0)}</b></label><button class="btn sm pri" id="vladd">Koppla</button></div><p class="fine">Spela fram till där ni kör kombinationen eller övningen och tryck “Koppla”. Den syns då också under “Videor där vi kör den här”.${canNew?' Finns den inte än? Välj “Ny kombination” eller “Ny övning” längst ner i listan.':''}</p>${canNew?`<div class="vlnew" id="vlnew" hidden><h4 id="vlnh">Ny kombination</h4><label class="f" for="vlnn">Namn</label><input type="text" id="vlnn" maxlength="80" placeholder="T.ex. Kryss CB–RB"><div class="row2" id="vlnts"><div><label class="f" for="vlnt">Typ</label><select id="vlnt"><option value="off">Anfall</option><option value="def">Försvar</option></select></div><div><label class="f" for="vlns">Försvarssystem</label><select id="vlns">${Object.keys(SYS).map(x=>`<option>${esc(x)}</option>`).join('')}</select></div></div><p class="fine" id="vlnf"></p><div class="lrow"><button class="btn sm pri" id="vlnok">Skapa och koppla</button><button class="btn sm" id="vlnno">Avbryt</button></div></div>`:''}`:'<p class="fine">Laget har inga kombinationer eller övningar att koppla än.</p>'):''}
  <div class="status" id="vlst" role="status">${esc(msg||'')}${lnk?` <a href="${esc(lnk[0])}">${esc(lnk[1])}</a>`:''}</div>`;
  const sel=$('#vlsel');if(sel&&canNew)sel.onchange=()=>{const k=sel.value.startsWith('n:')?sel.value.slice(2):null,f=$('#vlnew');f.hidden=!k;if(!k)return;$('#vlst').textContent='';
    $('#vlnh').textContent=k==='t'?'Ny kombination':'Ny övning';$('#vlnts').hidden=k!=='t';$('#vlnn').placeholder=k==='t'?'T.ex. Kryss CB–RB':'T.ex. Passningsfyrkant';
    $('#vlnf').textContent=(k==='t'?'Kombinationen hamnar under Kombinationer':'Övningen hamnar i Övningsbanken')+' med videon kopplad. Uppställningen kan du rita senare.';$('#vlnn').focus()};
  box.onclick=async e=>{const t=e.target.closest('[data-at]');if(t){vJump(+t.dataset.at);return}
    if(e.target.id==='vlnno'){$('#vlsel').value='';$('#vlnew').hidden=true;return}
    if(e.target.id==='vlnok'||(e.target.id==='vladd'&&$('#vlsel').value.startsWith('n:'))){if($('#vlnew').hidden){$('#vlsel').onchange();return}return vNewLink($('#vlsel').value.slice(2))}
    const d=e.target.closest('[data-ldel]');if(d){try{await rpc('video_link_delete',{p_id:+d.dataset.ldel});v.links=v.links.filter(l=>l.id!==+d.dataset.ldel);vLinksUI('Kopplingen är borttagen.');vMarks()}catch(er){$('#vlst').textContent=errMsg(er)}return}
    const x=e.target.closest('[data-xdel]');if(x){try{await rpc('video_exlink_delete',{p_id:+x.dataset.xdel});v.ex=(v.ex||[]).filter(l=>l.id!==+x.dataset.xdel);vLinksUI('Kopplingen är borttagen.');vMarks()}catch(er){$('#vlst').textContent=errMsg(er)}return}
    if(e.target.id==='vladd'){const val=$('#vlsel').value;if(!val){$('#vlst').textContent='Välj en kombination eller övning.';return}
      const el=$('#vv'),at=$('#vlat').checked&&el?el.currentTime:null,[k,id]=[val.slice(0,1),val.slice(2)];
      try{if(k==='t'){const t=DATA.tactics.find(x=>x.id===id);await rpc('video_link_add',{p_video:v.id,p_tteam:t.src_team||CUR.id,p_tid:t.src_id||t.id,p_at:at});v.links=await rpc('video_links',{p_video:v.id,p_team:CUR.id});vLinksUI(`${t.name} är kopplad${at!=null?' vid '+fmtDur(at):''}.`)}
        else{const x=XB.exercises.find(q=>q.id===id);await rpc('video_exlink_add',{p_video:v.id,p_ex:id,p_at:at});v.ex=await rpc('video_exlinks',{p_video:v.id,p_team:CUR.id});vLinksUI(`${x?x.name:'Övningen'} är kopplad${at!=null?' vid '+fmtDur(at):''}.`)}
        vMarks()}catch(er){$('#vlst').textContent=errMsg(er)}}};
}
/* skapa en ny kombination eller övning direkt från videon och koppla den */
async function vNewLink(k){const P=VP;if(!P)return;const v=P.v,name=($('#vlnn').value||'').trim(),el=$('#vv'),at=$('#vlat')&&$('#vlat').checked&&el?el.currentTime:null,st=$('#vlst'),b=$('#vlnok');
  if(!name){st.textContent='Ge den ett namn först.';$('#vlnn').focus();return}
  b.disabled=true;st.textContent='Skapar…';const when=at!=null?' vid '+fmtDur(at):'';
  try{if(k==='t'){const t=blankTactic(name,$('#vlnt').value,$('#vlns').value);const r=await saveTactic(t);if(!r.ok)throw{msg:r.msg};
      await rpc('video_link_add',{p_video:v.id,p_tteam:CUR.id,p_tid:t.id,p_at:at});v.links=await rpc('video_links',{p_video:v.id,p_team:CUR.id});
      if(VP===P)vLinksUI(`Kombinationen ${name} är skapad och kopplad${when}. Den finns nu under Kombinationer.`,['#t-'+t.id,'Öppna den'])}
    else{const id=await rpc('ex_save',{p_team:CUR.id,p_id:null,p_name:name,p_data:{},p_anim:xNorm({}),p_draft:false});XB=null;P.xbReq=0;
      await rpc('video_exlink_add',{p_video:v.id,p_ex:id,p_at:at});v.ex=await rpc('video_exlinks',{p_video:v.id,p_team:CUR.id});
      if(VP===P)vLinksUI(`Övningen ${name} är skapad och kopplad${when}. Den finns nu i Övningsbanken.`,['#o-'+id,'Öppna den'])}
    if(VP===P)vMarks()}
  catch(er){const s2=$('#vlst');if(s2)s2.textContent=er&&er.msg||errMsg(er);const b2=$('#vlnok');if(b2)b2.disabled=false}}
/* kommentarer */
async function vComments(){const box=$('#vcom');if(!box||!VP)return;const P=VP;
  try{P.com=await rpc('video_comments',{p_video:P.v.id,p_team:CUR.id})}catch(e){if(VP===P)box.innerHTML='<h3>Kommentarer</h3><p class="muted">Kunde inte läsa kommentarerna.</p>';return}
  if(VP!==P)return;P.v.comments=P.com.length;vComRender();vMarks()}
function vComRender(msg){const box=$('#vcom');if(!box||!VP)return;const C=VP.com,el=$('#vv');
  box.innerHTML=`<h3>Kommentarer${C.length?` <span class="muted">(${C.length})</span>`:''}</h3>
  <div class="vcin">${avHTML(ME&&ME.profile,'sm')}<div><label class="f" for="vctx">${isImg(VP.v)?'Kommentar':`Kommentar vid <b id="vcat">${fmtDur(VP.cat!=null?VP.cat:el?el.currentTime:0)}</b>`}</label><textarea id="vctx" rows="2" maxlength="1000" placeholder="Skriv en kommentar – eller bara @namn för att tagga någon som är med"></textarea><div class="lrow"><button class="btn sm pri" id="vcsend">Kommentera</button><button class="btn sm" id="vcnow" hidden>Använd tiden där videon är nu</button></div></div></div>
  ${C.length?`<ol class="vcl">${C.map(c=>`<li class="vc" data-cid="${c.id}">${avHTML(c,'sm')}<div class="vcb"><div class="vch"><b>${esc(fullName(c))}</b>${isImg(VP.v)?'':`<button class="vts" data-at="${c.at}" aria-label="Hoppa till ${fmtDur(c.at)}">${fmtDur(c.at)}</button>`}<span class="fine">${fmtDay(c.created_at)}${c.edited?' · ändrad':''}</span></div><p class="vct">${mBody(c.body,c.mentions)}</p><div class="vca">${c.mine?'<button class="lnk" data-ca="edit">Ändra</button>':''}${c.can_delete?'<button class="lnk" data-ca="del">Ta bort</button>':''}${c.mine?'':'<button class="lnk" data-ca="rep">Anmäl</button><button class="lnk" data-ca="blk">Blockera</button>'}</div></div></li>`).join('')}</ol>`:'<p class="muted">Inga kommentarer än – skriv den första.</p>'}
  <div class="status" id="vcst" role="status">${esc(msg||'')}</div>`;
  fillAv();
  const tx=$('#vctx'),now=$('#vcnow');mAttach(tx);
  tx.onfocus=()=>{const v=$('#vv');if(VP.cat==null&&v&&!isImg(VP.v)){VP.cat=v.currentTime;if(!v.paused)v.pause();$('#vcat').textContent=fmtDur(VP.cat);now.hidden=false}};
  now.onclick=()=>{const v=$('#vv');VP.cat=v?v.currentTime:0;$('#vcat').textContent=fmtDur(VP.cat)};
  $('#vcsend').onclick=async()=>{const b=tx.value.trim();if(!b){$('#vcst').textContent='Skriv något först.';tx.focus();return}
    const only=mOnlyTags(tx);if(only){$('#vcst').textContent='Taggar…';try{const msg=await vTagPeople(VP.v,only);tx.value='';mReset(tx);VP.cat=null;const pp=$('#vppl');if(pp){pp.innerHTML=vPplInner(VP.v);fillAv()}$('#vcst').textContent=msg}catch(e){$('#vcst').textContent=errMsg(e)}return}
    const v=$('#vv'),at=VP.cat!=null?VP.cat:v?v.currentTime:0;$('#vcst').textContent='Skickar…';
    try{const ids=mCollect(tx);const cid=await rpc('video_comment_add',{p_video:VP.v.id,p_team:CUR.id,p_at:at,p_body:b,p_mentions:ids.length?ids:null});mNotify('v',cid,ids);pushSend('comment','v:'+cid);VP.cat=null;await vComments();const s=$('#vcst');if(s)s.textContent='Kommentaren är sparad.'}catch(e){$('#vcst').textContent=errMsg(e)}};
  box.querySelector('.vcl')&&(box.querySelector('.vcl').onclick=async e=>{const t=e.target.closest('[data-at]');if(t){vJump(+t.dataset.at);return}
    const a=e.target.closest('[data-ca]');if(!a)return;const li=a.closest('[data-cid]'),id=+li.dataset.cid,c=VP.com.find(x=>x.id===id);
    if(a.dataset.ca==='del'){if(!a.dataset.ok){a.dataset.ok=1;a.textContent='Säker?';return}try{await rpc('video_comment_delete',{p_id:id});VP.com=VP.com.filter(x=>x.id!==id);VP.v.comments=VP.com.length;vComRender('Kommentaren är borttagen.');vMarks()}catch(er){$('#vcst').textContent=errMsg(er)}return}
    if(a.dataset.ca==='rep'){ugcReport(a,$('#vcst'),'vc',id);return}
    if(a.dataset.ca==='blk'){const nm=c.first_name||'Personen';ugcBlock(a,$('#vcst'),{id:c.user_id,first_name:c.first_name},async()=>{await vComments()});return}
    if(a.dataset.ca==='edit'){const p=li.querySelector('.vct');p.outerHTML=`<div class="vced"><textarea rows="2" maxlength="1000" aria-label="Ändra kommentar">${esc(c.body)}</textarea><div class="lrow"><button class="btn sm pri" data-ca="save">Spara</button><button class="btn sm" data-ca="cancel">Avbryt</button></div></div>`;li.querySelector('.vca').hidden=true;li.querySelector('textarea').focus();return}
    if(a.dataset.ca==='cancel'){vComRender();return}
    if(a.dataset.ca==='save'){const b=li.querySelector('textarea').value.trim();try{await rpc('video_comment_edit',{p_id:id,p_body:b});c.body=b;c.edited=true;vComRender('Ändrad.');vMarks()}catch(er){$('#vcst').textContent=errMsg(er)}}});
}
/* delning i klubben */
async function vShareUI(v){const f=$('#vform'),b=$('#vshare');if(b.getAttribute('aria-expanded')==='true'){b.setAttribute('aria-expanded','false');f.innerHTML='';return}
  b.setAttribute('aria-expanded','true');f.innerHTML='<p class="muted">Laddar lag…</p>';
  let I;try{I=await rpc('video_share_info',{p_video:v.id})}catch(e){f.innerHTML='';$('#vmst').textContent=errMsg(e);return}
  f.innerHTML=I.teams.length?`<div class="pubbox">${I.teams.map(t=>`<label class="chk${t.ok?'':' dis'}"><input type="checkbox" data-pt="${esc(t.id)}"${t.on?' checked':''}${t.ok||t.on?'':' disabled'}>${esc(t.name)}</label>`).join('')}<p class="fine">Videon delas, den kopieras inte och räknas bara mot ${esc(CUR.name)}s lagring. Kommentarer och statistik hålls per lag. ${I.is_admin?'Som klubbadmin kan du dela i alla lag.':'Du kan dela i lag där du också är tränare.'}</p></div>`:'<p class="muted">Klubben har inga andra lag.</p>';
  f.onchange=async e=>{const c=e.target.closest('input[data-pt]');if(!c)return;const on=c.checked,nm=c.parentElement.textContent.trim();c.disabled=true;$('#vmst').textContent='Sparar…';
    try{await rpc('video_publish',{p_video:v.id,p_team:c.dataset.pt,p_on:on});$('#vmst').textContent=on?`Delad i ${nm}.`:`Borttagen från ${nm}.`}catch(er){c.checked=!on;$('#vmst').textContent=errMsg(er)}c.disabled=false}}
/* mejl till laget */
async function vNotify(id,msg){const r=await fetch(NOTIFY_URL,{method:'POST',headers:{'Content-Type':'application/json',apikey:SB_KEY,Authorization:'Bearer '+await token()},body:JSON.stringify({video:id,message:msg||''})});
  const j=await r.json().catch(()=>({}));if(!r.ok)throw Object.assign(new Error(j.error||'mail_failed'),{code:j.error==='not_coach'||j.error==='already_sent'||j.error==='no_mail_key'?j.error:'mail_failed'});return j.sent||0}
const sentTxt=n=>n?`Mejl skickat till ${n} ${n===1?'person':'personer'} i laget.`:'Ingen annan i laget har en bekräftad e-postadress, så inget mejl skickades.';
function vMailForm(v){const f=$('#vform');f.onchange=null;f.innerHTML=`<label class="f" for="vmtx">Mejla laget att videon finns (valfri egen text)</label><textarea id="vmtx" rows="3" maxlength="1000" placeholder="t.ex. Titta på andra halvlek före torsdagens träning."></textarea><div class="lrow" style="margin-top:10px"><button class="btn sm pri" id="vmsend">Skicka mejl</button><button class="btn sm" id="vmx">Avbryt</button></div><p class="fine">Går till alla aktiva i ${esc(CUR.name)} utom dig. Det går bara att mejla en gång per video.</p>`;
  $('#vmx').onclick=()=>{f.innerHTML=''};
  $('#vmsend').onclick=async()=>{const b=$('#vmsend');b.disabled=true;$('#vmst').textContent='Skickar…';
    try{const n=await vNotify(v.id,$('#vmtx').value.trim());v.notified=n>0;f.innerHTML='';$('#vmst').textContent=sentTxt(n);if(n){const m=$('#vmail');if(m)m.remove()}}catch(e){b.disabled=false;$('#vmst').textContent=errMsg(e)}}}
function vSeek(d){const el=$('#vv');if(!el)return;el.currentTime=Math.max(0,Math.min((el.duration||1e9)-0.05,el.currentTime+d))}
function vFrame(d){const el=$('#vv');if(!el)return;el.pause();el.currentTime=Math.max(0,el.currentTime+d/(VP&&VP.fps||30))}
function vABshow(){const t=$('#vABt'),x=$('#vAB');if(!t)return;
  t.textContent=VP.A!=null&&VP.B!=null?`Loopar ${fmtDur(VP.A)}–${fmtDur(VP.B)}`:VP.A!=null?`A = ${fmtDur(VP.A)} – sätt B`:'Loopa ett avsnitt: sätt A och B';x.hidden=VP.A==null}
async function vStartView(){if(!VP)return;const P=VP;P.view=null;P.max=0;P.lastMax=0;
  try{P.view=await rpc('video_view_start',{p_video:P.v.id,p_team:CUR.id});P.v.views++;P.v.seen_at=new Date().toISOString();if(!P.v.seen){P.v.seen=true;DATA.vnew=Math.max(0,(DATA.vnew||0)-1);vBadge()}const s=$('#vviews');if(s&&VP===P)s.textContent=`👁 ${P.v.views} ${P.v.views===1?'visning':'visningar'}`;if(isMgr())setTimeout(vStats,500)}catch(e){}}
function vSendPos(force){const P=VP;if(!P||!P.view)return;if(!force&&P.max-P.lastMax<1)return;if(P.max<=P.lastMax)return;
  P.lastMax=P.max;P.sent=Date.now();rpc('video_view_pos',{p_view:P.view,p_pos:P.max}).catch(()=>{})}
document.addEventListener('visibilitychange',()=>{if(document.hidden)vSendPos(true)});
document.addEventListener('keydown',e=>{if(!VP||!$('#vv')||/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName))return;
  if(VP.drawing){if(e.key==='Escape')vdStop();else if((e.ctrlKey||e.metaKey)&&e.key==='z'){e.preventDefault();vdUndo()}return}
  if(e.key==='ArrowLeft'){e.preventDefault();vSeek(-5)}else if(e.key==='ArrowRight'){e.preventDefault();vSeek(5)}
  else if(e.key===','){vFrame(-1)}else if(e.key==='.'){vFrame(1)}
  else if(e.key===' '&&e.target.tagName!=='VIDEO'&&e.target.tagName!=='BUTTON'){e.preventDefault();const el=$('#vv');el.paused?el.play():el.pause()}});
async function vStats(){const box=$('#vstats');if(!box||!VP)return;const v=VP.v;
  try{const S=await rpc('video_stats',{p_video:v.id,p_team:CUR.id});if(!$('#vstats'))return;
    const n=S.viewers.length;
    box.innerHTML=`<h3>Vem har tittat</h3><p class="fine">${n} av ${S.members} i laget har tittat${S.likers.length?' · gillas av '+S.likers.map(p=>esc(fullName(p))).join(', '):''}.</p>
    ${n?`<div class="vwl">${S.viewers.map(p=>`<div class="vw">${avHTML(p,'sm')}<div class="mt"><b>${esc(fullName(p))}</b><div class="fine">${p.views} ${p.views===1?'visning':'visningar'} · senast ${fmtDay(p.last_at)}</div></div><div class="vpct" title="Hur långt in i videon"><div class="vqb"><i style="width:${p.pct||0}%"></i></div><span>${p.pct||0} %</span></div></div>`).join('')}</div>`:'<p class="muted">Ingen har tittat än.</p>'}`;
    fillAv()}catch(e){box.innerHTML='<h3>Vem har tittat</h3><p class="muted">Kunde inte läsa statistiken.</p>'}}
function vEditForm(v){const f=$('#vform');f.innerHTML=vFields(v)+`<div class="lrow" style="margin-top:12px"><button class="btn sm pri" id="vsave">Spara</button><button class="btn sm" id="vcancel">Avbryt</button></div>`;vFieldsBind();
  $('#vcancel').onclick=()=>{f.innerHTML=''};
  $('#vsave').onclick=async()=>{const m=vFieldsRead();if(!m.title){$('#vmst').textContent='Titel behövs.';return}$('#vmst').textContent='Sparar…';
    try{await rpc('video_update',{p_id:v.id,p_meta:m});const{people:pp,...rest}=m;Object.assign(v,rest);if(pp){v.people=PPL.list.filter(p=>pp.includes(p.id));mNotifyP(v.id)}videoPlay(v.id)}catch(e){$('#vmst').textContent=errMsg(e)}}}
function vFields(v,s=''){v=v||{};return `<div class="fgrid vfg"><div><label class="f" for="vt${s}">Titel</label><input type="text" id="vt${s}" maxlength="120" value="${esc(v.title||'')}"></div>
  <div><label class="f" for="vk${s}">Typ</label><select id="vk${s}">${Object.entries(VKIND).map(([k,l])=>`<option value="${k}"${(v.kind||'match')===k?' selected':''}>${l}</option>`).join('')}</select></div>
  <div><label class="f" for="vd${s}">Datum</label><input type="date" id="vd${s}" value="${esc(v.played_on||'')}"></div>
  <div id="vow${s}"><label class="f" for="vo${s}">Motståndare</label><input type="text" id="vo${s}" maxlength="80" value="${esc(v.opponent||'')}" placeholder="t.ex. Redbergslid"></div></div>
  <label class="f" for="vdesc${s}">Beskrivning (valfri) – skriv @ för att tagga spelare som är med</label><div class="mwrap"><textarea id="vdesc${s}" maxlength="2000" rows="3" placeholder="t.ex. Snabb kontring @Anna …">${esc(v.description||'')}</textarea></div>`}
function vFieldsBind(s=''){const k=$('#vk'+s),o=$('#vow'+s),f=()=>{o.hidden=k.value!=='match'};k.onchange=f;f();mAttach($('#vdesc'+s));pplLoad().catch(()=>{})}
function vFieldsRead(s=''){const k=$('#vk'+s).value;return{title:$('#vt'+s).value.trim(),kind:k,played_on:$('#vd'+s).value||'',opponent:k==='match'?$('#vo'+s).value.trim():'',description:$('#vdesc'+s).value.trim(),...(()=>{const p=pCollect($('#vdesc'+s).value);return p?{people:p}:{}})()}}

/* ---------- uppladdning: flera filer, kö som laddar upp en i taget ---------- */
let UFROM=null,UPICK=null,UQ=[],URUN=false,UK=0,UMAIL={on:false,msg:''},UTERMS=false,VTERMS=false,YTF=null,UPUB=false;
const uqEdit=()=>UQ.filter(x=>x.st==='edit');
async function uploadPage(){
  if(!ME||!ROLE){location.hash='#videor';return}
  const fromF=UFROM&&/^#(feed|vf|c-)/.test(UFROM)?UFROM:null;
  /* samma mörka helskärm som flödet, utan sidhuvud: bara ✕ tillbaka dit man kom ifrån */
  document.documentElement.classList.add('vupon');
  root.innerHTML=`<div class="vfeed vupl" id="vupl" role="region" aria-label="Lägg till video eller bild"><div class="vftop"><a class="vfx" href="${fromF?esc(fromF):'#videor'}" aria-label="${fromF?(fromF.startsWith('#c-')?'Stäng och gå tillbaka till chatten':'Stäng och gå tillbaka till flödet'):'Stäng och gå tillbaka till Media'}">✕</a><h1 class="vfh">Lägg till video eller bild</h1><span class="vupsp" aria-hidden="true"></span></div><div class="vupw"><div id="vu"><p class="muted">Laddar…</p></div></div></div>`;
  if(!VD||VD.team!==CUR.id){try{VD=await rpc('videos_list',{p_team:CUR.id});VD.team=CUR.id}catch(e){$('#vu').textContent=errMsg(e);return}}
  if(location.hash!=='#videor-ny')return;
  if(VD.can_upload===false){UPICK=null;$('#vu').innerHTML='<p class="note">I ungdomslag (U13 och yngre) laddar tränarna upp bilder och videor.</p>';return}
  if(!UP&&!URUN)vOpfsClean();
  if(UPICK){const p=UPICK;UPICK=null;return vPick(p.files,p.extra)}
  renderUpload();
}
function vFree(){const D=VD;if(!D)return'';const free=Math.max(0,D.quota_gb*1073741824-D.used_bytes);return`Ledigt utrymme: ${fmtBytes(free)} av ${D.quota_gb} GB.`}
function uqInfo(x){if(x.img)return fmtBytes(x.file.size)+(x.bad?' · <b class="err">Går inte att läsa som bild – spara den som JPEG och försök igen</b>':x.iw?` · bild ${x.iw}×${x.ih}`:' · läser bilden…');return fmtBytes(x.file.size)+(x.bad?' · <b class="err">Går inte att läsa som video – ta bort den</b>':x.dur?' · '+fmtDur(x.dur)+((x.s0>0.5||x.s1<x.dur-0.5)?' · klippt till '+fmtDur(x.s1-x.s0):''):' · läser videon…')}
function uqHero(x){const by=ME&&ME.profile?[ME.profile.first_name,ME.profile.last_name].filter(Boolean).join(' '):'';
  return`<div class="uqhero"><img src="${esc(x.url)}" alt="Förhandsvisning av ${esc(x.file.name)}"><div class="uqcap" aria-hidden="true"><p class="vfby">${esc(by)}</p><h2>${esc(x.title||'')}</h2><p class="vfdesc">${esc(x.description||'')}</p></div><span class="uqtag">Så syns den i flödet</span></div>`}
function uqCard(x){const s='-'+x.k;return`<section class="panel vitem${x.img&&!x.bad?' hasimg':''}" data-k="${x.k}">${x.img&&!x.bad?uqHero(x):''}<div class="vih"><div class="mt"><b>${esc(x.file.name)}</b><div class="fine" id="vi${s}">${uqInfo(x)}</div></div>
  ${x.bad||x.img?'':`<button class="btn sm" data-act="trim"${x.dur?'':' disabled'} aria-expanded="${x.open?'true':'false'}">Klipp</button>`}<button class="btn sm" data-act="rm" aria-label="Ta bort ${esc(x.file.name)}">Ta bort</button></div>
  ${x.bad?'':vFields(x,s)}<div id="vtrim${s}"></div></section>`}
function uqSync(){for(const x of uqEdit()){if(x.bad)continue;const s='-'+x.k;if($('#vt'+s))Object.assign(x,vFieldsRead(s))}
  if(YTF&&$('#vt-yt'))Object.assign(YTF,vFieldsRead('-yt'));const yu=$('#yturl');if(yu&&YTF)YTF.url=yu.value;
  const m=$('#vmail0');if(m){UMAIL.on=m.checked;UMAIL.msg=$('#vmtx0').value}const t=$('#vterms');if(t)UTERMS=t.checked}
function renderUpload(msg){
  const box=$('#vu');if(!box)return;uqSync();
  const D=VD||{},E=uqEdit(),n=E.length;
  box.innerHTML=`<div id="vqueue"></div>${D.terms_ok||VTERMS?'':`<section class="panel vterms"><h3>Innan du laddar upp</h3><p>Ladda bara upp film där spelarna – och för barn och ungdomar deras vårdnadshavare – vet att laget filmar. Videorna syns bara för inloggade i laget, aldrig via lagkoden, och spelare kan inte ladda ner dem.</p><label class="chk"><input type="checkbox" id="vterms"${UTERMS?' checked':''}> Jag har läst och förstått</label></section>`}
  <div id="vitems">${E.map(uqCard).join('')}</div>
  <section class="panel vdropp${n?' sm':''}"><label class="vdrop" id="vdrop"><input type="file" id="vfile" accept="video/*,image/*" multiple><i class="vdpl" aria-hidden="true">+</i><span>${n?'Lägg till fler filer':'Välj videor eller bilder'}</span><small>eller dra och släpp dem här</small></label>
  <p class="fine"><span id="vfree">${vFree()}</span> Videorna komprimeras till 720p i din webbläsare innan de laddas upp (ca 0,5 GB per timme). Max 2 timmar per video. Bilder förminskas till högst 2048 pixlar. Du kan välja flera filer på en gång – de laddas upp en i taget.</p></section>
  <section class="panel" id="vmeta"${n?'':' hidden'}>
  ${isMgr()?`<label class="chk"><input type="checkbox" id="vpub0"${UPUB?' checked':''}> Publikt – ${n>1?'filerna':'filen'} syns även för lagets anhöriga</label>`:''}
  ${D.can_notify===false?'':`<label class="chk"><input type="checkbox" id="vmail0"${UMAIL.on?' checked':''}> Mejla laget när ${n>1?'allt är klart (ett mejl per fil)':E[0]&&E[0].img?'bilden är uppladdad':'videon är klar'}</label><textarea id="vmtx0" rows="2" maxlength="1000"${UMAIL.on?'':' hidden'} aria-label="Egen text i mejlet (valfri)" placeholder="Egen text i mejlet (valfri), t.ex. Titta på andra halvlek före torsdag.">${esc(UMAIL.msg)}</textarea>`}
  <div class="lrow" style="margin-top:16px"><button class="btn pri" id="vgo">${URUN?(n>1?`Lägg till ${n} i kön`:'Lägg till i kön'):n>1?`Ladda upp alla ${n}`:'Ladda upp'}</button></div><div class="status" id="vust" role="status">${esc(msg||'')}</div></section>
  <section class="panel" id="ytp"><h3>Länka en YouTube-video</h3><p class="fine">Klistra in länken – videon spelas från YouTube och tar ingen lagring. Den måste vara offentlig eller olistad och tillåta inbäddning.</p>
  <div class="lrow ytrow"><input type="url" id="yturl" placeholder="https://www.youtube.com/watch?v=…" aria-label="YouTube-länk" value="${esc(YTF?YTF.url:'')}"><button class="btn" id="ytok">Hämta</button></div><div class="status" id="ytst0" role="status"></div><div id="ytbox"></div></section>`;
  renderQueue();
  for(const x of E){if(x.bad)continue;vFieldsBind('-'+x.k);if(x.open&&x.dur)vTrimUI(x);
    const cap=document.querySelector(`.vitem[data-k="${x.k}"] .uqcap`);if(cap){const t=$('#vt-'+x.k),d=$('#vdesc-'+x.k);
      t.addEventListener('input',()=>{cap.querySelector('h2').textContent=t.value});d.addEventListener('input',()=>{cap.querySelector('.vfdesc').textContent=d.value})}}
  const fi=$('#vfile'),dz=$('#vdrop');fi.onchange=()=>{const f=[...fi.files];fi.value='';if(f.length)vPick(f)};
  dz.ondragover=e=>{e.preventDefault();dz.classList.add('on')};dz.ondragleave=()=>dz.classList.remove('on');
  dz.ondrop=e=>{e.preventDefault();dz.classList.remove('on');const f=[...e.dataTransfer.files];if(f.length)vPick(f)};
  $('#vitems').onclick=e=>{const b=e.target.closest('[data-act]');if(!b)return;const c=b.closest('.vitem'),x=UQ.find(y=>String(y.k)===c.dataset.k);if(!x)return;
    if(b.dataset.act==='rm'){uqSync();UQ.splice(UQ.indexOf(x),1);URL.revokeObjectURL(x.url);renderUpload()}
    else if(b.dataset.act==='trim'){x.open=!x.open;b.setAttribute('aria-expanded',String(x.open));if(x.open)vTrimUI(x);else $('#vtrim-'+x.k).innerHTML=''}};
  $('#vgo').onclick=vGo;
  const yu=$('#yturl');$('#ytok').onclick=ytFetch;yu.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();ytFetch()}};yu.onpaste=()=>setTimeout(()=>{if(ytParse(yu.value)&&(!YTF||ytParse(yu.value)!==YTF.id))ytFetch()},0);
  if(YTF)ytRender();
  const m0=$('#vmail0');if(m0)m0.onchange=()=>{$('#vmtx0').hidden=!m0.checked};
  const p0=$('#vpub0');if(p0)p0.onchange=()=>{UPUB=p0.checked};
}
/* ---------- YouTube-länk ---------- */
function ytFetch(){const yu=$('#yturl'),st=$('#ytst0');uqSync();const id=ytParse(yu.value);
  if(!id){st.textContent=yu.value.trim()?'Det ser inte ut som en YouTube-länk.':'Klistra in en länk till en YouTube-video.';return}
  st.textContent='';if(YTF&&YTF.id===id)return;
  const d=new Date(),iso=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
  YTF={id,url:yu.value,title:'',kind:'match',played_on:iso,opponent:'',description:'',dur:0,ok:false};ytRender()}
function ytRender(){const box=$('#ytbox');if(!box||!YTF)return;const F=YTF;
  box.innerHTML=`<div class="vplayer ytprev"><div id="ytv0" class="ytv"></div></div><p class="fine" id="ytinfo">Hämtar videon från YouTube…</p>
  <div id="ytform"${F.ok?'':' hidden'}>${vFields(F,'-yt')}${isMgr()?`<label class="chk"><input type="checkbox" id="ytpub"${UPUB?' checked':''}> Publikt – syns även för lagets anhöriga</label>`:''}<div class="lrow" style="margin-top:14px"><button class="btn pri" id="ytadd">Lägg till video</button><button class="btn" id="ytx">Avbryt</button></div></div><div class="status" id="ytst" role="status"></div>`;
  vFieldsBind('-yt');
  $('#ytx').onclick=()=>{YTF=null;box.innerHTML='';$('#yturl').value=''};
  $('#ytadd').onclick=ytAdd;
  const el=ytShim($('#ytv0'));
  const fail=c=>{if(YTF!==F)return;F.ok=false;$('#ytinfo').innerHTML=`<b class="err">${esc(ytErrText(c))}</b>`;$('#ytform').hidden=true};
  el.addEventListener('error',()=>fail(el.ytErr));
  el.ytMount(F.id).then(async()=>{if(YTF!==F)return;const P=el.ytP;
    if(!F.title){let t='';try{t=(P.getVideoData()||{}).title||''}catch(e){}if(t){F.title=t.slice(0,120);const ti=$('#vt-yt');if(ti&&!ti.value)ti.value=F.title}}
    for(let i=0;i<20&&!(P.getDuration()>0);i++)await new Promise(r=>setTimeout(r,150));
    if(YTF!==F)return;F.dur=P.getDuration()||F.dur||0;
    if(el.ytErr!=null)return fail(el.ytErr);
    F.ok=true;$('#ytinfo').textContent=F.dur?'Längd '+fmtDur(F.dur)+' · kontrollera titel och uppgifter och tryck “Lägg till video”.':'Kontrollera titel och uppgifter och tryck “Lägg till video”.';$('#ytform').hidden=false})
    .catch(e=>fail(e.yt))}
async function ytAdd(){const F=YTF,st=$('#ytst');if(!F)return;uqSync();
  if(!F.title){st.textContent='Skriv en titel.';$('#vt-yt').focus();return}
  if(F.dur>43200){st.textContent='Videon är för lång – max 12 timmar.';return}
  const el=$('#ytv0');if(el&&el.ytP&&!F.dur)F.dur=el.ytP.getDuration()||0;
  st.textContent='Lägger till…';$('#ytadd').disabled=true;
  try{const id=await rpc('video_add_youtube',{p_team:CUR.id,p_meta:{title:F.title,kind:F.kind,played_on:F.played_on||'',opponent:F.kind==='match'?F.opponent:'',description:F.description,...(isMgr()&&$('#ytpub')&&$('#ytpub').checked?{public:true}:{}),...(F.people?{people:F.people}:{})},p_yt:F.id,p_duration:F.dur||1});
    if(F.people&&F.people.length)mNotifyP(id);YTF=null;VD=null;location.hash='#v-'+id}
  catch(e){st.textContent=errMsg(e);$('#ytadd').disabled=false}}
async function vDur(x){let dur=0;
  try{const M=await mb(),inp=new M.Input({source:new M.BlobSource(x.file),formats:M.ALL_FORMATS});dur=await inp.computeDuration();inp.dispose&&inp.dispose()}catch(e){}
  if(!dur){dur=await new Promise(r=>{const v=document.createElement('video');v.preload='metadata';v.onloadedmetadata=()=>r(v.duration||0);v.onerror=()=>r(0);v.src=x.url})}
  return dur&&isFinite(dur)?dur:0}
async function vPick(files,extra){
  uqSync();const one=!uqEdit().length&&files.length===1;
  const xs=files.map(file=>{const d=new Date(file.lastModified||Date.now()),iso=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
    return{k:++UK,st:'edit',file,img:isImgFile(file),url:URL.createObjectURL(file),title:file.name.replace(/\.[^.]+$/,'').replace(/[_]+/g,' ').slice(0,120),kind:'match',played_on:iso,opponent:'',description:'',dur:0,s0:0,s1:0,open:one,...(extra||{})}});
  UQ.push(...xs);renderUpload();
  for(const x of xs){if(x.img){const d=await imgDims(x.url);if(!UQ.includes(x)||x.st!=='edit')continue;if(!d){x.bad=true;renderUpload();continue}x.iw=d[0];x.ih=d[1];const i=$('#vi-'+x.k);if(i)i.innerHTML=uqInfo(x);continue}
    const dur=await vDur(x);if(!UQ.includes(x)||x.st!=='edit')continue;
    if(!dur){x.bad=true;renderUpload();continue}
    x.dur=dur;x.s0=0;x.s1=dur;const i=$('#vi-'+x.k);if(i)i.innerHTML=uqInfo(x);
    const c=document.querySelector(`.vitem[data-k="${x.k}"] [data-act=trim]`);if(c)c.disabled=false;if(x.open)vTrimUI(x)}
}
function vTrimUI(x){const s='-'+x.k,t=$('#vtrim'+s);if(!t||!x.dur)return;const D=x.dur;
  t.innerHTML=`<div class="vprev"><video id="vprev${s}" src="${esc(x.url)}" controls playsinline preload="metadata" muted></video></div>
  <h3 style="margin-top:14px">Klipp (valfritt)</h3><p class="fine">Hoppa över uppvärmning och pauser. Spela fram till rätt ställe och tryck “Start här” / “Slut här”, eller dra i reglagen.</p>
  <div class="vtr"><label class="f" for="vs0${s}">Start <b id="vs0t${s}">${fmtDur(x.s0)}</b></label><input type="range" id="vs0${s}" min="0" max="${D}" step="1" value="${x.s0}"><button class="btn sm" id="vs0b${s}">Start här</button></div>
  <div class="vtr"><label class="f" for="vs1${s}">Slut <b id="vs1t${s}">${fmtDur(x.s1)}</b></label><input type="range" id="vs1${s}" min="0" max="${D}" step="1" value="${x.s1}"><button class="btn sm" id="vs1b${s}">Slut här</button></div>
  <p class="vlen" id="vlen${s}"></p>`;
  const pv=$('#vprev'+s),a=$('#vs0'+s),b=$('#vs1'+s);
  const upd=()=>{x.s0=Math.min(+a.value,x.s1-1);x.s1=Math.max(+b.value,x.s0+1);a.value=x.s0;b.value=x.s1;$('#vs0t'+s).textContent=fmtDur(x.s0);$('#vs1t'+s).textContent=fmtDur(x.s1);
    const L=x.s1-x.s0,est=(V_VBR+V_ABR)/8*L;$('#vlen'+s).innerHTML=`Längd ${fmtDur(L)} · ca ${fmtBytes(est)} efter komprimering${L>V_MAXDUR+30?' · <b class="err">för lång – max 2 timmar</b>':''}`;
    const i=$('#vi'+s);if(i)i.innerHTML=uqInfo(x)};
  a.oninput=()=>{upd();pv.currentTime=x.s0};b.oninput=()=>{upd();pv.currentTime=x.s1};
  $('#vs0b'+s).onclick=()=>{a.value=Math.floor(pv.currentTime);upd()};$('#vs1b'+s).onclick=()=>{b.value=Math.ceil(pv.currentTime);upd()};
  upd()}
async function vGo(){
  const st=$('#vust');uqSync();const E=uqEdit();
  if(!E.length){st.textContent='Välj minst en video eller bild först.';return}
  const bad=E.find(x=>x.bad);if(bad){st.textContent=`”${bad.file.name}” går inte att läsa – ta bort den.`;return}
  if(E.some(x=>x.img?!x.iw:!x.dur)){st.textContent='Vänta lite – filerna läses fortfarande in.';return}
  for(const x of E){if(!x.title){st.textContent=E.length>1?'Varje fil behöver en titel.':'Skriv en titel.';$('#vt-'+x.k).focus();return}
    if(!x.img&&x.s1-x.s0>V_MAXDUR+30){st.textContent=`”${x.title}” är för lång – klipp den till max 2 timmar.`;if(!x.open){x.open=true;renderUpload(st.textContent)}return}}
  const tc=$('#vterms');if(tc&&!tc.checked){st.textContent='Bocka i att du har läst texten om samtycke.';tc.focus();return}
  try{if(tc){await rpc('video_terms_accept');VTERMS=true;if(VD)VD.terms_ok=true}}catch(e){st.textContent=errMsg(e);return}
  if(!URUN)UQ=UQ.filter(x=>x.st==='edit');
  const N={on:UMAIL.on&&isMgr(),msg:(UMAIL.msg||'').trim()},team=CUR.id;
  for(const x of E){x.st='wait';x.team=team;x.N=N;x.meta={title:x.title,kind:x.kind,played_on:x.played_on||'',opponent:x.kind==='match'?x.opponent:'',description:x.description,...(isMgr()&&UPUB?{public:true}:{}),...(x.img?{media:'image'}:{}),...(x.people?{people:x.people}:{})}}
  UMAIL={on:false,msg:''};UPUB=false;
  renderUpload();uqRun();
}
function renderQueue(){const box=$('#vqueue');if(!box)return;const Q=UQ.filter(x=>x.st!=='edit');
  if(!Q.length){box.innerHTML='';return}
  const left=Q.filter(x=>x.st==='wait'||x.st==='run').length;
  box.innerHTML=`<section class="panel"><h3>${left?`Laddar upp – ${left} kvar`:'Uppladdningar'}</h3><ul class="vql">${Q.map(x=>{const t=esc(x.meta.title);
    if(x.st==='run')return`<li class="run"><b>${t}</b><div class="vprog"><div class="vqb"><i id="upbar2" style="width:${UP?Math.round(UP.pct*100):0}%"></i></div><p id="uptxt">${esc(upText())}</p></div><button class="btn sm danger" data-q="cancel">Avbryt</button></li>`;
    if(x.st==='wait')return`<li><b>${t}</b><span class="muted">Väntar på tur</span><button class="btn sm" data-q="rm" data-k="${x.k}">Ta bort</button></li>`;
    if(x.st==='done')return`<li class="ok"><b><a href="#v-${esc(x.id)}">${t}</a></b><span>✓ Klar${x.msg?' – '+esc(x.msg):''}</span></li>`;
    return`<li class="err"><b>${t}</b><span>${esc(x.msg)}</span></li>`}).join('')}</ul>
    ${left?'<p class="fine">Håll sidan öppen tills alla är klara. Du kan gå till andra sidor i appen under tiden – förloppet syns längst ner.</p>':''}
    <div class="lrow">${left>1?'<button class="btn sm danger" data-q="all">Avbryt alla</button>':''}${left?'':'<a class="btn sm pri" href="#videor">Till videorna</a><button class="btn sm" data-q="clear">Rensa listan</button>'}</div></section>`;
  box.onclick=e=>{const b=e.target.closest('[data-q]');if(!b)return;const a=b.dataset.q;
    if(a==='cancel')upCancel();
    else if(a==='all'){UQ.forEach(x=>{if(x.st==='wait'){x.st='cancel';x.msg='Avbröts.'}});upCancel();renderQueue();upRender()}
    else if(a==='rm'){const x=UQ.find(y=>String(y.k)===b.dataset.k);if(x&&x.st==='wait'){UQ.splice(UQ.indexOf(x),1);URL.revokeObjectURL(x.url);renderQueue();upRender()}}
    else if(a==='clear'){UQ=UQ.filter(x=>x.st==='edit');renderQueue()}}}
async function uqRun(){if(URUN)return;URUN=true;const batch=[];
  try{let x;while((x=UQ.find(y=>y.st==='wait'))){
    x.st='run';batch.push(x);renderQueue();
    try{const r=await vUpload(x,x.meta,x.N);x.st='done';x.id=r.id;x.msg=r.note||'';URL.revokeObjectURL(x.url)}
    catch(e){x.st=e.canceled?'cancel':'err';x.msg=e.canceled?'Avbröts.':e.code==='orig_big'?'Webbläsaren kan inte komprimera videon och filen är större än 2 GB. Använd en dator med Chrome, Edge eller Safari.':'Misslyckades: '+errMsg(e.err)}
    if(CUR){try{VD=await rpc('videos_list',{p_team:CUR.id});VD.team=CUR.id}catch(e){}}
    renderQueue();const f=$('#vfree');if(f)f.textContent=vFree()}
  }finally{URUN=false}
  const on=location.hash==='#videor-ny';
  if(batch.length===1&&batch[0].st==='done'){const x=batch[0];UQ.splice(UQ.indexOf(x),1);VNOTE=x.msg;location.hash='#v-'+x.id;return}
  if(on){renderUpload();return}
  const ok=batch.filter(x=>x.st==='done').length,fail=batch.filter(x=>x.st==='err').length;
  if(!batch.length)return;
  NOTE=batch.length===1?(batch[0].st==='cancel'?'Uppladdningen avbröts.':batch[0].msg):`${ok} av ${batch.length} filer är uppladdade.${fail?' '+fail+' misslyckades – se Lägg till video eller bild.':''}`;
  if(location.hash==='#videor'&&typeof videoPage==='function')videoPage();
}
function upText(){if(!UP)return'';const p=Math.round(UP.pct*100);
  if(UP.cancel)return'Avbryter…';
  if(UP.phase==='prep')return'Förbereder…';
  if(UP.phase==='comp'){const el=(Date.now()-UP.t0)/1000,left=UP.pct>0.03?el/UP.pct-el:0;return`Komprimerar ${p} %${left?(left<60?' · under en minut kvar':' · ca '+Math.round(left/60)+' min kvar'):''}`}
  if(UP.phase==='up')return`${UP.retry?'Nätet tappades – försöker igen… ':''}Laddar upp ${p} % · ${fmtBytes(UP.done||0)} av ${fmtBytes(UP.size||0)}`;
  if(UP.phase==='fin')return'Gör klart…';return''}
function upRender(){let bar=document.getElementById('upbar');
  if(!UP){if(bar)bar.remove();return}
  if(!bar){bar=document.createElement('a');bar.id='upbar';bar.href='#videor-ny';document.body.appendChild(bar)}
  const w=UQ.filter(x=>x.st==='wait').length;
  bar.hidden=location.hash==='#videor-ny';bar.innerHTML=`<b>${esc(UP.title)}</b><span>${esc(upText())}${w?` · ${w} till i kön`:''}</span><i style="width:${Math.round(UP.pct*100)}%"></i>`;
  const t=$('#uptxt');if(t){t.textContent=upText();$('#upbar2').style.width=Math.round(UP.pct*100)+'%'}}
addEventListener('hashchange',()=>{const b=document.getElementById('upbar');if(b)b.hidden=location.hash==='#videor-ny'});
addEventListener('beforeunload',e=>{if(UP||URUN){e.preventDefault();e.returnValue=''}});
// Under själva uppladdningen avbryts inte en pågående bit: servern kan annars göra klart filen efter att vi städat. Loopen stannar före nästa bit.
async function upCancel(){if(!UP)return;const U=UP;U.cancel=true;upRender();try{if(U.conv)await U.conv.cancel()}catch(e){}if(U.abort&&U.phase!=='up')U.abort.abort()}
async function vOpfsClean(){try{const r=await navigator.storage.getDirectory();for await(const [n] of r.entries())if(n.startsWith('kv-up-'))await r.removeEntry(n).catch(()=>{})}catch(e){}}
async function vOpfsTarget(M,name){try{if(!navigator.storage||!navigator.storage.getDirectory)return null;const r=await navigator.storage.getDirectory();const fh=await r.getFileHandle(name,{create:true});if(!fh.createWritable)return null;
  const w=await fh.createWritable();const ws=new WritableStream({write(c){return w.write({type:'write',position:c.position,data:c.data})},close(){return w.close()},abort(){return w.abort()}});
  return{target:new M.StreamTarget(ws,{chunked:true,chunkSize:8*1048576}),file:()=>fh.getFile(),rm:()=>r.removeEntry(name).catch(()=>{})}}catch(e){return null}}
const even=x=>Math.max(2,Math.round(x/2)*2);
async function vUpload(F,meta,N){
  if(F.img)return imgUpload(F,meta,N);
  const file=F.file,trimmed=F.s0>0.5||F.s1<F.dur-0.5;
  UP={title:meta.title,phase:'prep',pct:0,t0:Date.now(),cancel:false,id:null};renderQueue();upRender();
  let wake=null;try{wake=await navigator.wakeLock.request('screen')}catch(e){}
  let row=null,opfs=null,input=null,note='';
  try{
    const M=await mb();
    input=new M.Input({source:new M.BlobSource(file),formats:M.ALL_FORMATS});
    let vt=null,W=0,H=0;try{vt=await input.getPrimaryVideoTrack();if(vt){W=vt.displayWidth;H=vt.displayHeight}}catch(e){}
    const s=W&&H?Math.min(1,1280/Math.max(W,H),720/Math.min(W,H)):1,tw=even(W*s),th=even(H*s);
    let fps=30;try{const ps=await vt.computePacketStats(120);if(ps.averagePacketRate>0)fps=ps.averagePacketRate}catch(e){}
    let can=false;try{can=!!vt&&typeof VideoEncoder!=='undefined'&&await vt.canDecode()&&await M.canEncodeVideo('avc',{width:tw,height:th,quality:new M.Quality({bitrate:V_VBR})})}catch(e){}
    if(!can&&file.size>V_MAXORIG)throw Object.assign(new Error('orig_big'),{code:'orig_big'});
    const L=can?F.s1-F.s0:F.dur;
    let thumb=null;
    try{if(vt){const cs=new M.CanvasSink(vt,{width:Math.min(640,tw||640)});const wc=await cs.getCanvas(F.s0+Math.min(8,L/3));if(wc)thumb=await new Promise(r=>wc.canvas.toBlob?wc.canvas.toBlob(r,'image/jpeg',0.78):wc.canvas.convertToBlob({type:'image/jpeg',quality:0.78}).then(r))}}catch(e){}
    if(UP.cancel)throw new Error('canceled');
    row=await rpc('video_create',{p_team:F.team||CUR.id,p_meta:meta,p_size:can?Math.ceil((V_VBR+V_ABR)/8*L*1.1)+1048576:file.size,p_duration:Math.min(L,7260),p_width:can?tw:W||null,p_height:can?th:H||null});
    UP.id=row.id;VD=null;
    let blob=null,dur=L;
    if(can){
      UP.phase='comp';UP.t0=Date.now();upRender();
      try{
        opfs=await vOpfsTarget(M,'kv-up-'+row.id+'.mp4');
        const buf=opfs?null:new M.BufferTarget();
        const output=new M.Output({format:new M.Mp4OutputFormat({fastStart:opfs?false:'in-memory'}),target:opfs?opfs.target:buf});
        let ac=null;try{ac=await M.canEncodeAudio('aac',{numberOfChannels:2,sampleRate:48000,quality:new M.Quality({bitrate:V_ABR})})?'aac':(await M.canEncodeAudio('opus')?'opus':null)}catch(e){}
        const conv=await M.Conversion.init({input,output,tracks:'primary',showWarnings:false,trim:{start:F.s0,end:F.s1},
          video:{width:tw,height:th,fit:'fill',codec:'avc',quality:new M.Quality({bitrate:V_VBR}),keyFrameInterval:2,...(fps>31?{frameRate:30}:{})},
          audio:ac?{codec:ac,quality:new M.Quality({bitrate:V_ABR}),numberOfChannels:2,sampleRate:48000}:{discard:true}});
        if(!conv.isValid)throw new Error('conv_invalid');
        UP.conv=conv;conv.onProgress=p=>{UP.pct=p;upRender()};
        await conv.execute();UP.conv=null;
        blob=opfs?await opfs.file():new Blob([buf.buffer],{type:'video/mp4'});
      }catch(e){
        if(UP.cancel)throw e;
        console.warn('Komprimering misslyckades',e);
        if(opfs){await opfs.rm();opfs=null}
        if(file.size>V_MAXORIG)throw Object.assign(new Error('orig_big'),{code:'orig_big'});
        blob=null;dur=F.dur;note='Videon kunde inte komprimeras i den här webbläsaren, så originalfilen laddades upp'+(trimmed?' (utan klippning)':'')+'.';
      }
    }
    if(!blob){blob=file;dur=F.dur}
    try{input.dispose&&input.dispose()}catch(e){}input=null;
    if(thumb){try{await SB.storage.from('videos').upload(row.thumb_path,thumb,{contentType:'image/jpeg'})}catch(e){}}
    UP.phase='up';UP.pct=0;UP.size=blob.size;UP.done=0;upRender();
    await tusUpload(blob,row.path,blob.type&&/^video\//.test(blob.type)?blob.type:'video/mp4');
    if(UP.cancel)throw new Error('canceled');
    UP.phase='fin';upRender();
    await rpc('video_ready',{p_id:row.id,p_duration:Math.min(dur,7260)});pushSend('media',row.id);
    if(meta&&meta.people&&meta.people.length)mNotifyP(row.id);
    if(N&&N.on){try{note=(note?note+' ':'')+sentTxt(await vNotify(row.id,N.msg))}catch(e){note=(note?note+' ':'')+'Mejlet till laget skickades inte: '+errMsg(e)}}
    if(opfs)await opfs.rm();
    UP=null;upRender();VD=null;
    return{id:row.id,note};
  }catch(e){
    console.warn(e);
    const canceled=UP&&UP.cancel;
    try{if(input&&input.dispose)input.dispose()}catch(x){}
    if(opfs)await opfs.rm();
    if(row){try{await SB.storage.from('videos').remove([row.thumb_path,row.path])}catch(x){}try{await rpc('video_delete',{p_id:row.id})}catch(x){}}
    UP=null;upRender();VD=null;
    throw{canceled,code:e&&e.code,err:e};
  }finally{try{wake&&wake.release()}catch(e){}}
}
async function tusUpload(blob,path,type){
  const EP=SB_BASE.replace('.supabase.co','.storage.supabase.co')+'/storage/v1/upload/resumable',CH=6*1048576;
  const b64=s=>btoa(unescape(encodeURIComponent(s)));
  const hdr=async()=>({apikey:SB_KEY,Authorization:'Bearer '+await token(),'Tus-Resumable':'1.0.0'});
  const ac=new AbortController();UP.abort=ac;
  const meta=[['bucketName','videos'],['objectName',path],['contentType',type],['cacheControl','3600']].map(([k,v])=>k+' '+b64(v)).join(',');
  let r=await fetch(EP,{method:'POST',signal:ac.signal,headers:{...await hdr(),'Upload-Length':String(blob.size),'Upload-Metadata':meta}});
  if(r.status!==201){const t=await r.text().catch(()=>'');throw new Error(r.status===413?'Filen är för stor.':'upload '+r.status+' '+t.slice(0,120))}
  const loc=r.headers.get('Location');let off=0,fails=0;
  while(off<blob.size){
    if(UP.cancel)throw new Error('canceled');
    try{r=await fetch(loc,{method:'PATCH',signal:ac.signal,headers:{...await hdr(),'Upload-Offset':String(off),'Content-Type':'application/offset+octet-stream'},body:blob.slice(off,off+CH)});
      if(r.status===204){off=+r.headers.get('Upload-Offset');fails=0;UP.retry=false;UP.done=off;UP.pct=off/blob.size;upRender();continue}
      if(r.status>=400&&r.status<500&&![409,423,429].includes(r.status)){const t=await r.text().catch(()=>'');throw Object.assign(new Error('upload '+r.status+' '+t.slice(0,120)),{fatal:1})}
    }catch(e){if(e.fatal||UP.cancel)throw e}
    fails++;UP.retry=true;upRender();if(fails>40)throw new Error('Nätet tappades för länge.');
    await new Promise(s=>setTimeout(s,Math.min(30000,1000*2**Math.min(fails,5))));
    try{const h=await fetch(loc,{method:'HEAD',signal:ac.signal,headers:await hdr()});if(h.ok)off=+h.headers.get('Upload-Offset')}catch(e){}
  }
}

/* ---------- klubbadmin: videokvot per lag ---------- */
async function clubVideoUsage(){try{const u=await rpc('club_video_usage',{p_club:CK});return Object.fromEntries(u.map(x=>[x.team_id,x]))}catch(e){return{}}}

/* ---------- kombinationsvyn: videor där vi kör den här ---------- */
async function tVideos(t0){if(!ME||!ROLE||ROLE==='view'||!CUR||t0.from_lib)return;
  {const P0=VW;frvView('t',t0.id,tEmpty(t0),'.tv .stage',()=>VW===P0)}
  const box=$('#tvid');if(!box)return;const P=VW;
  let L;try{L=await rpc('tactic_videos',{p_team:CUR.id,p_tteam:t0.src_team||CUR.id,p_tid:t0.src_id||t0.id})}catch(e){return}
  if(VW!==P||!L.length||!box.isConnected)return;
  box.hidden=false;
  box.innerHTML=`<h3>Videor där vi kör den här</h3><div class="tvl">${L.map(v=>`<div class="tvv"><a class="tvth" href="#v-${esc(v.id)}"${thAttr(v)} aria-label="Öppna ${esc(v.title)}"><span class="vbig" aria-hidden="true">▶</span></a><div><a class="tvt" href="#v-${esc(v.id)}">${esc(v.title)}</a><div class="vmeta">${esc(vMeta(v))}</div>${v.at&&v.at.length?`<div class="tvat">${v.at.map(a=>`<a class="vts" href="#v-${esc(v.id)}@${Math.floor(a)}">${fmtDur(a)}</a>`).join('')}</div>`:''}</div></div>`).join('')}</div>`;
  vThumbs()}

/* ---------- övningsvyn: videor där vi kör den här ---------- */
async function xVideos(e){if(!ME||!ROLE||ROLE==='view'||!CUR)return;
  {const P0=XV;frvView('x',e.id,xEmpty(e),'.tv .stage',()=>XV===P0)}
  const box=$('#xvid');if(!box)return;const P=XV;
  let L;try{L=await rpc('exercise_videos',{p_team:CUR.id,p_ex:e.id})}catch(er){return}
  if(XV!==P||!L.length||!box.isConnected)return;
  box.hidden=false;
  box.innerHTML=`<h3>Videor där vi kör den här</h3><div class="tvl">${L.map(v=>`<div class="tvv"><a class="tvth" href="#v-${esc(v.id)}"${thAttr(v)} aria-label="Öppna ${esc(v.title)}"><span class="vbig" aria-hidden="true">▶</span></a><div><a class="tvt" href="#v-${esc(v.id)}">${esc(v.title)}</a><div class="vmeta">${esc(vMeta(v))}</div>${v.at&&v.at.length?`<div class="tvat">${v.at.map(a=>`<a class="vts" href="#v-${esc(v.id)}@${Math.floor(a)}">${fmtDur(a)}</a>`).join('')}</div>`:''}</div></div>`).join('')}</div>`;
  vThumbs()}

/* ---------- ritningar (steg 3): tränare ritar på en tidpunkt, videon pausar där ---------- */
const DCOL={r:'#ff3b30',y:'#ffd60a',w:'#ffffff'},DCOLN={r:'Röd',y:'Gul',w:'Vit'};
const DTOOL=[['a','Pil','↗'],['l','Linje','／'],['c','Cirkel','◯'],['f','Frihand','〰'],['r','Spelarring','⬭']];
const r4=x=>Math.round(Math.max(0,Math.min(1,x))*1e4)/1e4;
async function vDrawings(){const P=VP;try{P.dr=await rpc('video_drawings',{p_video:P.v.id,p_team:CUR.id})}catch(e){P.dr=[]}
  if(VP!==P)return;const w=$('#vdpw');if(w)w.hidden=!P.dr.length;vMarks();vdCheck()}
/* lägg SVG:n exakt över videobilden (svarta kanter räknas bort) */
function vdRect(){const el=$('#vv'),svg=$('#vdraw');if(!el||!svg||!VP)return;const vw=el.videoWidth,vh=el.videoHeight;if(!vw||!vh){svg.style.display='none';return}
  const cw=el.clientWidth,ch=el.clientHeight,s=Math.min(cw/vw,ch/vh),w=vw*s,h=vh*s,l=el.offsetLeft+(cw-w)/2,t=el.offsetTop+(ch-h)/2;
  if(!w||!h){svg.style.display='none';return}
  VP.H=1000*h/w;Object.assign(svg.style,{display:'block',left:l+'px',top:t+'px',width:w+'px',height:h+'px'});svg.setAttribute('viewBox',`0 0 1000 ${VP.H.toFixed(1)}`);
  const n=$('#vdnote');if(n){n.style.left=(l+10)+'px';n.style.top=(t+10)+'px';n.style.maxWidth=Math.max(200,w-20)+'px'}
  vdRender()}
function vdShape(s,H){const P=[];for(let i=0;i<s.p.length;i+=2)P.push([s.p[i]*1000,s.p[i+1]*H]);if(!P.length)return'';
  const col=DCOL[s.c]||DCOL.r,sw=7,f=n=>n.toFixed(1);let d='',extra='';
  const [a,b]=[P[0],P[P.length-1]];
  if(s.k==='l'||s.k==='a'){let e=b;if(s.k==='a'){const ang=Math.atan2(b[1]-a[1],b[0]-a[0]),L=Math.hypot(b[0]-a[0],b[1]-a[1]),hl=Math.min(36,L*.6),hw=hl*.75;
      e=[b[0]-Math.cos(ang)*hl*.7,b[1]-Math.sin(ang)*hl*.7];
      const p1=[b[0]-Math.cos(ang)*hl+Math.sin(ang)*hw/2,b[1]-Math.sin(ang)*hl-Math.cos(ang)*hw/2],p2=[b[0]-Math.cos(ang)*hl-Math.sin(ang)*hw/2,b[1]-Math.sin(ang)*hl+Math.cos(ang)*hw/2];
      extra=`<polygon points="${f(b[0])},${f(b[1])} ${f(p1[0])},${f(p1[1])} ${f(p2[0])},${f(p2[1])}" fill="${col}" stroke="rgba(0,0,0,.55)" stroke-width="3" stroke-linejoin="round" paint-order="stroke"/>`}
    d=`M${f(a[0])} ${f(a[1])}L${f(e[0])} ${f(e[1])}`}
  else if(s.k==='f')d='M'+P.map(q=>f(q[0])+' '+f(q[1])).join('L');
  else if(s.k==='c'){const r=Math.max(8,Math.hypot(b[0]-a[0],b[1]-a[1]));return `<circle cx="${f(a[0])}" cy="${f(a[1])}" r="${f(r)}" fill="none" stroke="rgba(0,0,0,.55)" stroke-width="${sw+5}"/><circle cx="${f(a[0])}" cy="${f(a[1])}" r="${f(r)}" fill="none" stroke="${col}" stroke-width="${sw}"/>`}
  else if(s.k==='r'){const rx=Math.max(14,Math.hypot(b[0]-a[0],b[1]-a[1])),ry=rx*.38;return `<ellipse cx="${f(a[0])}" cy="${f(a[1])}" rx="${f(rx)}" ry="${f(ry)}" fill="${col}" fill-opacity=".18" stroke="rgba(0,0,0,.55)" stroke-width="${sw+5}"/><ellipse cx="${f(a[0])}" cy="${f(a[1])}" rx="${f(rx)}" ry="${f(ry)}" fill="none" stroke="${col}" stroke-width="${sw}"/>`}
  return `<path d="${d}" fill="none" stroke="rgba(0,0,0,.55)" stroke-width="${sw+5}" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="${col}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"/>${extra}`}
function vdRender(){const svg=$('#vdraw');if(!svg||!VP)return;const D=VP.drawing||VP.shown;svg.innerHTML=D?D.shapes.map(s=>vdShape(s,VP.H)).join(''):''}
function vdShow(d){if(!VP||VP.shown===d)return;VP.shown=d;vdRender();const n=$('#vdnote');if(!n)return;
  if(!d||VP.drawing){n.hidden=true;n.innerHTML='';return}
  n.hidden=false;n.innerHTML=`${d.note?`<p>${esc(d.note)}</p>`:''}<div class="vdn"><span>✎ ${esc(d.by||'Tränare')} · ${fmtDur(d.at)}</span><button type="button" class="btn sm pri" data-dn="go">Fortsätt ▶</button>${d.can_edit?'<button type="button" class="btn sm" data-dn="edit">Ändra</button><button type="button" class="btn sm" data-dn="del">Ta bort</button>':''}</div>`;
  n.onclick=async e=>{const b=e.target.closest('[data-dn]');if(!b)return;const el=$('#vv');
    if(b.dataset.dn==='go'){el.play();return}
    if(b.dataset.dn==='edit'){vdStart(d);return}
    if(b.dataset.dn==='del'){if(!b.dataset.ok){b.dataset.ok=1;b.textContent='Säker?';return}
      try{await rpc('video_drawing_delete',{p_id:d.id});VP.dr=VP.dr.filter(x=>x.id!==d.id);VP.shown=null;vdShow(null);vDrawings()}catch(er){b.textContent=errMsg(er)}}}}
/* vilken ritning syns nu? (pausad på dess tidpunkt) */
function vdCheck(){if(!VP||VP.drawing)return;const el=$('#vv');if(!el)return;
  if(!el.paused){vdShow(null);return}const t=el.currentTime;vdShow(VP.dr.find(d=>Math.abs(d.at-t)<0.12)||null)}
function vdCross(){if(!VP)return;const el=$('#vv');if(!el||el.paused||VP.drawing)return;const t=el.currentTime,pz=$('#vdpause');
  if((!pz||pz.checked)&&VP.dr.length&&t>VP.lastT&&t-VP.lastT<1.5){const d=VP.dr.find(x=>x.at>VP.lastT+0.001&&x.at<=t+0.001);
    if(d){el.pause();el.currentTime=d.at;VP.lastT=d.at;vdShow(d);return}}
  VP.lastT=t;if(VP.shown)vdShow(null)}
/* rAF ger exakt stopp; timeupdate tar över om fliken ligger i bakgrunden */
function vdTick(){if(!VP)return;vdCross();VP.raf=requestAnimationFrame(vdTick)}
/* ritläge */
function vdStart(d){const el=$('#vv');if(!el||!VP)return;el.pause();if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});
  if(d)el.currentTime=d.at;
  VP.drawing={id:d?d.id:null,at:d?d.at:el.currentTime,shapes:d?JSON.parse(JSON.stringify(d.shapes)):[],note:d?d.note:'',tool:ls.get('kv-dtool')||'a',color:ls.get('kv-dcol')||'r'};
  VP.shown=null;$('#vdnote').hidden=true;el.controls=false;$('#vdraw').classList.add('on');
  const b=$('#vdrawb');if(b){b.textContent='Avsluta ritläge';b.setAttribute('aria-pressed','true')}
  vdBar();vdRender();$('#vdbar').scrollIntoView({block:'nearest',behavior:'smooth'})}
function vdStop(){if(!VP)return;VP.drawing=null;const el=$('#vv');if(el)el.controls=true;$('#vdraw').classList.remove('on');const bar=$('#vdbar');bar.hidden=true;bar.innerHTML='';
  const b=$('#vdrawb');if(b){b.textContent='✎ Rita';b.setAttribute('aria-pressed','false')}VP.shown=null;vdRender();vdCheck()}
function vdUndo(){if(VP&&VP.drawing){VP.drawing.shapes.pop();vdRender();vdBarState()}}
function vdBar(){const D=VP.drawing,bar=$('#vdbar');bar.hidden=false;
  bar.innerHTML=`<div class="vdrow"><div class="chips" role="group" aria-label="Verktyg">${DTOOL.map(([k,l,i])=>`<button type="button" class="chip" data-tool="${k}" aria-pressed="${D.tool===k}"><span aria-hidden="true">${i}</span> ${l}</button>`).join('')}</div>
  <div class="vdcols" role="group" aria-label="Färg">${Object.keys(DCOL).map(c=>`<button type="button" class="vdc" data-col="${c}" style="--c:${DCOL[c]}" aria-pressed="${D.color===c}" aria-label="${DCOLN[c]}" title="${DCOLN[c]}"></button>`).join('')}</div>
  <div class="vbtns"><button type="button" class="btn sm" id="vdundo">↶ Ångra</button><button type="button" class="btn sm" id="vdclr">Rensa</button></div></div>
  <div class="vdrow"><input type="text" id="vdtxt" maxlength="500" placeholder="Text till ritningen (valfri), t.ex. Här ska V2 kliva ut" value="${esc(D.note)}" aria-label="Text till ritningen"><button type="button" class="btn sm pri" id="vdsave">Spara ritning</button><button type="button" class="btn sm" id="vdcancel">Avbryt</button></div>
  <p class="fine" id="vdinfo">Rita direkt på bilden. Ritningen sparas vid <b>${fmtDur(D.at)}</b> – videon pausar där när laget spelar upp den.</p><div class="status" id="vdst" role="status"></div>`;
  bar.onclick=e=>{const t=e.target.closest('[data-tool]');if(t){D.tool=t.dataset.tool;ls.set('kv-dtool',D.tool);bar.querySelectorAll('[data-tool]').forEach(x=>x.setAttribute('aria-pressed',x===t));return}
    const c=e.target.closest('[data-col]');if(c){D.color=c.dataset.col;ls.set('kv-dcol',D.color);bar.querySelectorAll('[data-col]').forEach(x=>x.setAttribute('aria-pressed',x===c));return}};
  $('#vdundo').onclick=vdUndo;$('#vdclr').onclick=()=>{D.shapes=[];vdRender();vdBarState()};
  $('#vdtxt').oninput=e=>{D.note=e.target.value};
  $('#vdcancel').onclick=vdStop;
  $('#vdsave').onclick=async()=>{if(!D.shapes.length){$('#vdst').textContent='Rita något först.';return}$('#vdst').textContent='Sparar…';
    try{await rpc('video_drawing_save',{p_video:VP.v.id,p_team:CUR.id,p_id:D.id,p_at:D.at,p_shapes:D.shapes,p_note:D.note.trim()});
      const at=D.at;vdStop();await vDrawings();const el=$('#vv');if(el){el.pause();el.currentTime=at}}catch(er){$('#vdst').textContent=errMsg(er)}};
  vdBarState()}
function vdBarState(){const D=VP&&VP.drawing;if(!D)return;const u=$('#vdundo'),c=$('#vdclr');if(u)u.disabled=!D.shapes.length;if(c)c.disabled=!D.shapes.length}
function vdBind(){const svg=$('#vdraw');if(!svg)return;let cur=null;
  const pt=e=>{const r=svg.getBoundingClientRect();return[r4((e.clientX-r.left)/r.width),r4((e.clientY-r.top)/r.height)]};
  svg.onpointerdown=e=>{const D=VP&&VP.drawing;if(!D||e.button>0)return;e.preventDefault();svg.setPointerCapture(e.pointerId);
    const [x,y]=pt(e);cur={k:D.tool,c:D.color,p:D.tool==='f'?[x,y]:[x,y,x,y]};D.shapes.push(cur);vdRender()};
  svg.onpointermove=e=>{if(!cur)return;const [x,y]=pt(e),p=cur.p;
    if(cur.k==='f'){const lx=p[p.length-2],ly=p[p.length-1];if(Math.hypot(x-lx,(y-ly)*VP.H/1000)>0.004){p.push(x,y)}}else{p[2]=x;p[3]=y}vdRender()};
  const end=()=>{if(!cur)return;const D=VP.drawing,p=cur.p,len=p.length>=4?Math.hypot(p[p.length-2]-p[0],(p[p.length-1]-p[1])*VP.H/1000):0;
    if(cur.k==='r'&&len<0.01){p[2]=r4(p[0]+0.035);p[3]=p[1]}
    else if(cur.k==='f'){if(p.length<4)D.shapes.pop();else if(p.length>800){const q=[],st=Math.ceil(p.length/2/400);for(let i=0;i<p.length;i+=2*st)q.push(p[i],p[i+1]);q.push(p[p.length-2],p[p.length-1]);cur.p=q}}
    else if(len<0.012)D.shapes.pop();
    if(D.shapes.length>80)D.shapes.length=80;
    cur=null;vdRender();vdBarState()};
  svg.onpointerup=end;svg.onpointercancel=end}

addEventListener('hashchange',()=>{if(location.hash!=='#videor-ny'&&!/^#(feed|vf)/.test(location.hash))UFROM=null;if(location.hash!=='#videor-ny')UPICK=null});
/* ta bort någon från "Med i videon" */
document.addEventListener('click',async e=>{const b=e.target.closest('[data-unpp]');if(!b||!VP||!b.closest('#vppl'))return;
  if(!b.dataset.ok){b.dataset.ok=1;b.textContent='Ta bort?';return}
  b.disabled=true;try{VP.v.people=await rpc('video_people_remove',{p_video:VP.v.id,p_user:b.dataset.unpp})||[];const pp=$('#vppl');if(pp){pp.innerHTML=vPplInner(VP.v);fillAv()}}
  catch(x){b.disabled=false;const s=$('#vcst');if(s)s.textContent=errMsg(x)}});
/* ---------- bilder ---------- */
function imgDims(url){return new Promise(r=>{const i=new Image();i.onload=()=>r(i.naturalWidth&&i.naturalHeight?[i.naturalWidth,i.naturalHeight]:null);i.onerror=()=>r(null);i.src=url})}
/* förminska till högst 2048 px och spara som JPEG (tar också bort platsdata och annan metadata ur originalet) */
async function imgCompress(file){const url=URL.createObjectURL(file);
  try{const im=await new Promise((r,j)=>{const i=new Image();i.onload=()=>r(i);i.onerror=()=>j(new Error('img_bad'));i.src=url});
    const W=im.naturalWidth,H=im.naturalHeight,s=Math.min(1,2048/Math.max(W,H)),w=Math.max(1,Math.round(W*s)),h=Math.max(1,Math.round(H*s));
    const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,w,h);g.drawImage(im,0,0,w,h);
    const b=await new Promise(r=>c.toBlob(r,'image/jpeg',0.85));if(!b)throw new Error('img_bad');return{blob:b,w,h}}
  finally{URL.revokeObjectURL(url)}}
async function imgUpload(F,meta,N){
  UP={title:meta.title,phase:'prep',pct:0,t0:Date.now(),cancel:false,id:null};renderQueue();upRender();
  let row=null,note='';
  try{
    const{blob,w,h}=await imgCompress(F.file);if(UP.cancel)throw new Error('canceled');
    row=await rpc('video_create',{p_team:F.team||CUR.id,p_meta:{...meta,media:'image'},p_size:blob.size,p_duration:0,p_width:w,p_height:h});
    UP.id=row.id;VD=null;UP.phase='up';UP.pct=0;UP.size=blob.size;UP.done=0;upRender();
    const{error}=await SB.storage.from('videos').upload(row.path,blob,{contentType:'image/jpeg'});if(error)throw error;
    if(UP.cancel)throw new Error('canceled');
    UP.pct=1;UP.done=blob.size;UP.phase='fin';upRender();
    await rpc('video_ready',{p_id:row.id});pushSend('media',row.id);
    if(meta.people&&meta.people.length)mNotifyP(row.id);
    if(N&&N.on){try{note=sentTxt(await vNotify(row.id,N.msg))}catch(e){note='Mejlet till laget skickades inte: '+errMsg(e)}}
    UP=null;upRender();VD=null;return{id:row.id,note};
  }catch(e){
    console.warn(e);const canceled=UP&&UP.cancel;
    if(row){try{await SB.storage.from('videos').remove([row.path])}catch(x){}try{await rpc('video_delete',{p_id:row.id})}catch(x){}}
    UP=null;upRender();VD=null;throw{canceled,code:e&&e.code,err:e};
  }}

/* ---------- framvideo: saknar kombinationen/övningen ritad plan men har en kopplad video, så är det videon som visas ---------- */
let FRV=null,FRVP=null;
const tEmpty=t=>!!t&&!(t.clips||[]).length&&!(t.branch&&(t.branch.alts||[]).some(a=>(a.clips||[]).length));
const xEmpty=e=>!!e&&!(e.anim&&(e.anim.pcs||[]).length);
async function frvLoad(force){if(!ME||!CUR||!ROLE||ROLE==='view')return null;
  if(!force&&FRV&&FRV.team===CUR.id&&Date.now()-FRV.at<60e3)return FRV;
  if(FRVP)return FRVP;const team=CUR.id;
  FRVP=rpc('front_videos',{p_team:team}).then(d=>{FRV={team,at:Date.now(),t:(d&&d.t)||{},x:(d&&d.x)||{}};return FRV}).catch(()=>FRV).finally(()=>{FRVP=null});
  return FRVP}
const frvGet=(k,id)=>FRV&&FRV.team===CUR.id&&FRV[k][id]||null;
const frvImgPath=v=>v.media==='image'?v.path:v.thumb?thumbPath(v):null;
function frvThumb(v){const p=frvImgPath(v);return `<div class="frvth"${v.yt?` data-yt="${esc(v.yt)}"`:p?` data-thumb="${esc(p)}"`:''}>${v.media==='image'?'':'<span class="vbig" aria-hidden="true">▶</span>'}<span class="vtags"><span class="tag vyt">${v.media==='image'?'Bild':'Video'}</span></span></div>`}
/* korten i listorna: tom plan med en play-knapp i mitten */
const frvPlay=v=>`<span class="frvpl" aria-hidden="true"><span class="vbig">▶</span></span><span class="frvtag"><span class="tag vyt">${v.media==='image'?'Bild':'Video'}</span></span>`;
function frvCards(){if(!FRV||FRV.team!==CUR.id)return;let n=0;
  root.querySelectorAll('.card[data-tid]:not([data-frv])').forEach(a=>{a.dataset.frv='';const t=DATA.tactics.find(x=>x.id===a.dataset.tid),v=frvGet('t',a.dataset.tid);
    if(!v||!tEmpty(t))return;const c=a.querySelector('.cimg');if(!c)return;c.classList.add('frvc');const sv=c.querySelector('svg');if(sv)sv.innerHTML=MINICOURT;const pr=c.querySelector('.cprog');if(pr)pr.remove();c.insertAdjacentHTML('beforeend',frvPlay(v));n++;
    const m=a.querySelector('.cmeta');if(m)m.textContent='Video · ingen plan ritad än'});
  root.querySelectorAll('a.xcard:not([data-frv])').forEach(a=>{a.dataset.frv='';const id=(a.getAttribute('href')||'').replace('#o-',''),v=frvGet('x',id);
    const e=XB&&XB.exercises&&XB.exercises.find(x=>x.id===id);if(!v||!e||!xEmpty(e))return;const c=a.querySelector('.cimg');if(!c)return;c.classList.add('frvc');c.insertAdjacentHTML('beforeend',frvPlay(v));n++});
  }
let FRVT=0;
new MutationObserver(ms=>{if(FRVT||!ME||!CUR)return;if(!ms.some(m=>[...m.addedNodes].some(n=>n.nodeType===1&&!(n instanceof SVGElement))))return;FRVT=setTimeout(async()=>{FRVT=0;
  if(!root.querySelector('.card[data-tid]:not([data-frv]),a.xcard:not([data-frv])'))return;
  const ts=[...root.querySelectorAll('.card[data-tid]')].some(a=>tEmpty(DATA.tactics.find(x=>x.id===a.dataset.tid)));
  const xs=XB&&[...root.querySelectorAll('a.xcard')].some(a=>xEmpty(XB.exercises.find(x=>'#o-'+x.id===a.getAttribute('href'))));
  if(!ts&&!xs){root.querySelectorAll('.card[data-tid],a.xcard').forEach(a=>a.dataset.frv='');return}
  await frvLoad();frvCards()},120)}).observe(root,{childList:true,subtree:true});
/* vyn: videon tar planens plats */
async function frvView(k,id,isEmpty,wrapSel,isCur){if(!isEmpty)return;const F=await frvLoad();if(!F||!isCur())return;const v=frvGet(k,id);if(!v)return;
  const st=document.querySelector(wrapSel);if(!st||st.querySelector('.frv'))return;
  const at=v.at!=null?Math.floor(v.at):0,img=v.media==='image';
  st.classList.add('frvon');const mn=st.closest('main');if(mn)mn.classList.add('frvmain');
  st.insertAdjacentHTML('afterbegin',`<div class="frv">${v.yt?`<iframe src="${esc(ytWrapUrl()?ytWrapSrc(ytWrapUrl(),v.yt,at):`https://www.youtube-nocookie.com/embed/${encodeURIComponent(v.yt)}?rel=0&playsinline=1&modestbranding=1${at?'&start='+at:''}`)}" title="${esc(v.title)}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>`:img?'<img class="frvm" alt="">':'<video class="frvm" controls playsinline preload="metadata"></video>'}</div>
  <p class="frvcap"><span>${img?'Bild':'Video'}: <a href="#v-${esc(v.id)}${at?'@'+at:''}">${esc(v.title)}</a></span><span class="muted">Ingen plan ritad än – ${img?'bilden':'videon'} visas i stället.</span></p>`);
  if(v.yt)return;const p=frvImgPath(v),u=await signed([v.path].concat(p&&p!==v.path?[p]:[]));const m=st.querySelector('.frvm');if(!m||!u[v.path])return;
  if(img){m.alt=v.title;m.src=u[v.path]}else{if(p&&u[p])m.poster=u[p];m.src=u[v.path]+(at?'#t='+at:'')}}
