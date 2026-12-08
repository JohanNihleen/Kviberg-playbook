
/* ================= VIDEOR (steg 1): lista, spelare, uppladdning ================= */
const MB_JS='https://cdn.jsdelivr.net/npm/mediabunny@1.66.5/dist/bundles/mediabunny.min.mjs';
const VKIND={match:'Match',training:'Träning',other:'Övrigt'};
const V_VBR=1200000,V_ABR=96000,V_MAXDUR=7200,V_MAXORIG=2147483648;
let VD=null,VS={kind:'',q:''},VP=null,UP=null,UF=null,VURL={},VNOTE='';
const mb=()=>(mb.p=mb.p||import(MB_JS));
const fmtDur=s=>{s=Math.max(0,Math.round(s||0));const h=Math.floor(s/3600),m=Math.floor(s%3600/60),x=s%60;return(h?h+':'+String(m).padStart(2,'0'):m)+':'+String(x).padStart(2,'0')};
const fmtBytes=b=>!b?'0 MB':b>=1073741824?(b/1073741824).toFixed(1).replace('.',',')+' GB':Math.max(1,Math.round(b/1048576))+' MB';
const MON=['jan','feb','mar','apr','maj','jun','jul','aug','sep','okt','nov','dec'];
const fmtDay=d=>{if(!d)return'';const x=new Date(String(d).length===10?d+'T12:00:00':d);return x.getDate()+' '+MON[x.getMonth()]+' '+x.getFullYear()};
const thumbPath=v=>v.team_id+'/'+v.id+'.jpg';
const isMgr=()=>ROLE==='coach'||ROLE==='clubadmin';
async function signed(paths){const now=Date.now(),need=paths.filter(p=>!VURL[p]||now-VURL[p].at>2.5*3600e3);
  if(need.length&&SB){try{const{data}=await SB.storage.from('videos').createSignedUrls(need,3*3600);(data||[]).forEach(d=>{if(d.signedUrl)VURL[d.path]={u:d.signedUrl,at:now}})}catch(e){}}
  return Object.fromEntries(paths.map(p=>[p,VURL[p]&&VURL[p].u]))}
function vMeta(v){return[VKIND[v.kind],fmtDay(v.played_on),v.kind==='match'&&v.opponent?'mot '+v.opponent:''].filter(Boolean).join(' · ')}

/* ---------- lista ---------- */
async function videoPage(){
  root.innerHTML=header()+`<main class="g"><div class="wrap"><div id="vp"><p class="muted">Laddar videor…</p></div></div></main>`;bindHeader();
  try{VD=await rpc('videos_list',{p_team:CUR.id});VD.team=CUR.id}catch(e){const p=$('#vp');if(p)p.textContent='Kunde inte läsa videorna. '+errMsg(e);return}
  if(location.hash==='#videor')renderVideos();
}
function vCard(v){
  if(v.status!=='ready'){const old=Date.now()-new Date(v.created_at).getTime()>3*3600e3;
    return `<div class="card vcard vfail" data-vid="${esc(v.id)}"><div class="vth"><span class="vbig">${old?'⚠︎':'⏳'}</span></div><div class="cbody"><h3>${esc(v.title)}</h3><p class="muted">${old?'Uppladdningen avbröts.':(UP&&UP.id===v.id?'Laddas upp just nu…':'Uppladdning pågår eller avbröts.')}</p>${v.can_manage&&!(UP&&UP.id===v.id)?'<button class="btn sm danger" data-act="vdel">Ta bort</button>':''}</div></div>`}
  return `<a class="card vcard" href="#v-${esc(v.id)}" data-vid="${esc(v.id)}"><div class="vth"${v.thumb?` data-thumb="${esc(thumbPath(v))}"`:''}><span class="vbig" aria-hidden="true">▶</span>${!v.seen?'<span class="tag vnew">Ny</span>':''}<span class="vdur">${fmtDur(v.duration_s)}</span></div>
  <div class="cbody"><h3>${esc(v.title)}</h3><div class="vmeta">${esc(vMeta(v))}</div>${v.description?`<p>${esc(v.description)}</p>`:''}<div class="cmeta"><span aria-label="${v.views} visningar">👁 ${v.views}</span> · <span aria-label="${v.likes} gillar">♥ ${v.likes}</span></div></div></a>`}
function renderVideos(msg){
  const D=VD,q=VS.q.toLowerCase();
  const list=D.videos.filter(v=>(!VS.kind||v.kind===VS.kind)&&(!q||(v.title+' '+(v.opponent||'')+' '+v.description).toLowerCase().includes(q)));
  const quota=D.quota_gb*1073741824,pct=quota?Math.min(100,Math.round(100*D.used_bytes/quota)):100;
  const nt=NOTE;NOTE='';
  $('#vp').innerHTML=`${nt?`<div class="note">${esc(nt)}</div>`:''}<div class="homehead"><div><h1>Videor</h1><p class="muted" style="margin:6px 0 0">Matcher och träningar för ${esc(CUR.name)}.</p></div>
  ${D.can_upload?`<div class="vup"><a class="btn pri" href="#videor-ny">+ Ladda upp video</a><div class="vq"><div class="vqb${pct>=90?' full':''}"><i style="width:${pct}%"></i></div><span>Lagring: ${fmtBytes(D.used_bytes)} av ${D.quota_gb} GB</span></div></div>`:''}</div>
  <div class="filters"><input type="text" id="vq" placeholder="Sök på titel eller motståndare" value="${esc(VS.q)}" aria-label="Sök video"><div class="chips">${[['','Alla'],['match','Match'],['training','Träning'],['other','Övrigt']].map(([k,l])=>`<button class="chip" data-k="${k}" aria-pressed="${VS.kind===k}">${l}</button>`).join('')}</div></div>
  <div class="cards">${list.map(vCard).join('')||`<div class="empty">${D.videos.length?'Inga videor matchar.':'Inga videor än'+(D.can_upload?' – ladda upp lagets första med “+ Ladda upp video”.':'.')}</div>`}</div><div class="status" id="vst" role="status">${esc(msg||'')}</div>`;
  const vp=$('#vp');
  vp.querySelectorAll('[data-k]').forEach(b=>b.onclick=()=>{VS.kind=b.dataset.k;renderVideos()});
  const qi=$('#vq');qi.oninput=()=>{VS.q=qi.value;const p=qi.selectionStart;renderVideos();const n=$('#vq');n.focus();n.setSelectionRange(p,p)};
  vp.onclick=async e=>{const b=e.target.closest('button[data-act=vdel]');if(!b)return;const id=b.closest('[data-vid]').dataset.vid,v=VD.videos.find(x=>x.id===id);
    if(!b.dataset.c){b.dataset.c=1;b.textContent='Säker?';return}
    try{await vRemove(v);VD.videos=VD.videos.filter(x=>x.id!==id);renderVideos('Borttagen.')}catch(er){$('#vst').textContent=errMsg(er)}};
  vThumbs();
}
async function vThumbs(){const els=[...document.querySelectorAll('[data-thumb]')];if(!els.length)return;
  const u=await signed([...new Set(els.map(e=>e.dataset.thumb))]);
  els.forEach(e=>{const s=u[e.dataset.thumb];if(s&&!e.querySelector('img')){const i=document.createElement('img');i.alt='';i.loading='lazy';i.src=s;e.prepend(i)}})}
async function vRemove(v){try{await SB.storage.from('videos').remove([v.path,thumbPath(v)])}catch(e){}await rpc('video_delete',{p_id:v.id})}

/* ---------- spelare ---------- */
function vLeave(){if(VP){vSendPos(true);VP=null}}
async function videoPlay(id){
  if(!VD||VD.team!==CUR.id||!VD.videos.some(v=>v.id===id)){try{VD=await rpc('videos_list',{p_team:CUR.id});VD.team=CUR.id}catch(e){NOTE='Kunde inte öppna videon. '+errMsg(e);location.hash='#videor';return}}
  const v=VD.videos.find(x=>x.id===id&&x.status==='ready');if(!v){location.hash='#videor';return}
  const mgr=isMgr();
  VP={v,view:null,max:0,lastMax:0,sent:0,A:null,B:null,ended:false,fps:30};
  root.innerHTML=header()+`<main class="g"><div class="wrap"><a class="back" href="#videor">← Videor</a>
  <div class="vplayer"><video id="vv" controls playsinline preload="metadata"></video></div>
  <div class="vtools" role="toolbar" aria-label="Analysverktyg">
    <div class="chips" id="vspd">${[0.25,0.5,1].map(s=>`<button class="chip" data-spd="${s}" aria-pressed="${s===1}">${String(s).replace('.',',')}×</button>`).join('')}</div>
    <div class="vbtns"><button class="btn sm" data-t="-5" aria-label="Bakåt 5 sekunder">−5 s</button><button class="btn sm" data-f="-1" aria-label="En bild bakåt">‹ bild</button><button class="btn sm" data-f="1" aria-label="En bild framåt">bild ›</button><button class="btn sm" data-t="5" aria-label="Framåt 5 sekunder">+5 s</button></div>
    <div class="vbtns vab"><button class="btn sm" id="vA">A</button><button class="btn sm" id="vB">B</button><button class="btn sm" id="vAB" hidden>Stoppa loop</button><span class="fine" id="vABt">Loopa ett avsnitt: sätt A och B</span></div>
  </div>
  <div class="vinfo"><div class="vtxt"><h1>${esc(v.title)}</h1><div class="vmeta">${esc(vMeta(v))}</div>${v.description?`<p>${esc(v.description)}</p>`:''}<p class="fine">${v.by?'Uppladdad av '+esc(v.by)+' · ':''}${fmtDay(v.created_at)} · ${fmtDur(v.duration_s)}</p></div>
    <div class="vact"><button class="vlike" id="vlike" aria-pressed="${v.liked}" aria-label="Gilla">♥ <span>${v.likes}</span></button><span class="muted" id="vviews">👁 ${v.views} ${v.views===1?'visning':'visningar'}</span></div></div>
  ${VNOTE?`<p class="note">${esc(VNOTE)}</p>`:''}
  ${mgr?`<section class="panel" id="vstats"><h3>Vem har tittat</h3><p class="muted">Laddar…</p></section>`:''}
  ${v.can_manage||mgr?`<section class="panel" id="vman"><h3>Hantera</h3><div class="lrow">${v.can_manage?'<button class="btn sm" id="vedit">Redigera</button>':''}${mgr?'<button class="btn sm" id="vdl">Ladda ner</button>':''}${v.can_manage?'<button class="btn sm danger" id="vdel">Ta bort</button>':''}</div><div id="vform"></div><div class="status" id="vmst" role="status"></div></section>`:''}
  </div></main>`;
  bindHeader();VNOTE='';
  const el=$('#vv');
  const u=await signed([v.path].concat(v.thumb?[thumbPath(v)]:[]));
  if(!VP||VP.v!==v)return;
  if(v.thumb&&u[thumbPath(v)])el.poster=u[thumbPath(v)];
  if(!u[v.path]){$('.vplayer').innerHTML='<p class="empty">Kunde inte ladda videon. Ladda om sidan och försök igen.</p>';return}
  el.src=u[v.path];
  el.addEventListener('play',()=>{if(el.currentTime<0.5||VP.ended){VP.ended=false;vStartView()}});
  el.addEventListener('ended',()=>{VP.ended=true;vSendPos(true)});
  el.addEventListener('pause',()=>vSendPos(true));
  el.addEventListener('timeupdate',()=>{if(!VP)return;VP.max=Math.max(VP.max,el.currentTime);
    if(VP.A!=null&&VP.B!=null&&el.currentTime>=VP.B){el.currentTime=VP.A}
    if(Date.now()-VP.sent>10000)vSendPos()});
  $('#vspd').onclick=e=>{const b=e.target.closest('[data-spd]');if(!b)return;el.playbackRate=+b.dataset.spd;$('#vspd').querySelectorAll('[data-spd]').forEach(x=>x.setAttribute('aria-pressed',x===b))};
  document.querySelector('.vtools').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
    if(b.dataset.t)vSeek(+b.dataset.t);if(b.dataset.f)vFrame(+b.dataset.f)});
  $('#vA').onclick=()=>{VP.A=el.currentTime;if(VP.B!=null&&VP.B<=VP.A)VP.B=null;vABshow()};
  $('#vB').onclick=()=>{if(VP.A==null||el.currentTime<=VP.A+0.2){$('#vABt').textContent='Sätt A först, sedan B längre fram.';return}VP.B=el.currentTime;el.currentTime=VP.A;el.play();vABshow()};
  $('#vAB').onclick=()=>{VP.A=VP.B=null;vABshow()};
  $('#vlike').onclick=async()=>{const b=$('#vlike'),on=b.getAttribute('aria-pressed')!=='true';b.setAttribute('aria-pressed',on);
    try{const n=await rpc('video_like',{p_video:v.id,p_team:CUR.id,p_on:on});v.liked=on;v.likes=n;b.querySelector('span').textContent=n;if(mgr)vStats()}catch(e){b.setAttribute('aria-pressed',!on)}};
  if(mgr)vStats();
  const ed=$('#vedit');if(ed)ed.onclick=()=>vEditForm(v);
  const dl=$('#vdl');if(dl)dl.onclick=async()=>{try{const{data,error}=await SB.storage.from('videos').createSignedUrl(v.path,600,{download:(v.title.replace(/[^\wåäöÅÄÖ\- ]+/g,'').trim()||'video')+'.mp4'});if(error)throw error;const a=document.createElement('a');a.href=data.signedUrl;document.body.appendChild(a);a.click();a.remove()}catch(e){$('#vmst').textContent='Kunde inte ladda ner. '+errMsg(e)}};
  const dd=$('#vdel');if(dd)dd.onclick=async()=>{if(!dd.dataset.c){dd.dataset.c=1;dd.textContent='Säker? Videon tas bort för alla';return}
    $('#vmst').textContent='Tar bort…';try{VP=null;await vRemove(v);VD.videos=VD.videos.filter(x=>x.id!==v.id);location.hash='#videor'}catch(e){$('#vmst').textContent=errMsg(e)}};
}
function vSeek(d){const el=$('#vv');if(!el)return;el.currentTime=Math.max(0,Math.min((el.duration||1e9)-0.05,el.currentTime+d))}
function vFrame(d){const el=$('#vv');if(!el)return;el.pause();el.currentTime=Math.max(0,el.currentTime+d/(VP&&VP.fps||30))}
function vABshow(){const t=$('#vABt'),x=$('#vAB');if(!t)return;
  t.textContent=VP.A!=null&&VP.B!=null?`Loopar ${fmtDur(VP.A)}–${fmtDur(VP.B)}`:VP.A!=null?`A = ${fmtDur(VP.A)} – sätt B`:'Loopa ett avsnitt: sätt A och B';x.hidden=VP.A==null}
async function vStartView(){if(!VP)return;const P=VP;P.view=null;P.max=0;P.lastMax=0;
  try{P.view=await rpc('video_view_start',{p_video:P.v.id,p_team:CUR.id});P.v.views++;P.v.seen=true;const s=$('#vviews');if(s&&VP===P)s.textContent=`👁 ${P.v.views} ${P.v.views===1?'visning':'visningar'}`;if(isMgr())setTimeout(vStats,500)}catch(e){}}
function vSendPos(force){const P=VP;if(!P||!P.view)return;if(!force&&P.max-P.lastMax<1)return;if(P.max<=P.lastMax)return;
  P.lastMax=P.max;P.sent=Date.now();rpc('video_view_pos',{p_view:P.view,p_pos:P.max}).catch(()=>{})}
document.addEventListener('visibilitychange',()=>{if(document.hidden)vSendPos(true)});
document.addEventListener('keydown',e=>{if(!VP||!$('#vv')||/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName))return;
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
    try{await rpc('video_update',{p_id:v.id,p_meta:m});Object.assign(v,m);videoPlay(v.id)}catch(e){$('#vmst').textContent=errMsg(e)}}}
function vFields(v){v=v||{};return `<div class="fgrid vfg"><div><label class="f" for="vt">Titel</label><input type="text" id="vt" maxlength="120" value="${esc(v.title||'')}"></div>
  <div><label class="f" for="vk">Typ</label><select id="vk">${Object.entries(VKIND).map(([k,l])=>`<option value="${k}"${(v.kind||'match')===k?' selected':''}>${l}</option>`).join('')}</select></div>
  <div><label class="f" for="vd">Datum</label><input type="date" id="vd" value="${esc(v.played_on||'')}"></div>
  <div id="vow"><label class="f" for="vo">Motståndare</label><input type="text" id="vo" maxlength="80" value="${esc(v.opponent||'')}" placeholder="t.ex. Redbergslid"></div></div>
  <label class="f" for="vdesc">Beskrivning (valfri)</label><textarea id="vdesc" maxlength="2000" rows="3">${esc(v.description||'')}</textarea>`}
function vFieldsBind(){const k=$('#vk'),o=$('#vow'),f=()=>{o.hidden=k.value!=='match'};k.onchange=f;f()}
function vFieldsRead(){return{title:$('#vt').value.trim(),kind:$('#vk').value,played_on:$('#vd').value||'',opponent:$('#vk').value==='match'?$('#vo').value.trim():'',description:$('#vdesc').value.trim()}}

/* ---------- uppladdning ---------- */
async function uploadPage(){
  if(!isMgr()){location.hash='#videor';return}
  root.innerHTML=header()+`<main class="g"><div class="wrap narrow"><a class="back" href="#videor">← Videor</a><h1>Ladda upp video</h1><div id="vu"><p class="muted">Laddar…</p></div></div></main>`;bindHeader();
  if(!VD||VD.team!==CUR.id){try{VD=await rpc('videos_list',{p_team:CUR.id});VD.team=CUR.id}catch(e){$('#vu').textContent=errMsg(e);return}}
  if(location.hash!=='#videor-ny')return;
  if(!UP)vOpfsClean();
  renderUpload();
}
function renderUpload(msg){
  const box=$('#vu');if(!box)return;
  if(UP){box.innerHTML=`<section class="panel"><h3>${esc(UP.title)}</h3><div class="vprog"><div class="vqb"><i id="upbar2" style="width:${Math.round(UP.pct*100)}%"></i></div><p id="uptxt">${esc(upText())}</p></div><p class="fine">Håll sidan öppen tills den är klar. Du kan gå till andra sidor i appen under tiden – förloppet syns längst ner.</p><button class="btn sm danger" id="upcancel">Avbryt uppladdningen</button></section>`;
    $('#upcancel').onclick=upCancel;return}
  const D=VD,free=Math.max(0,D.quota_gb*1073741824-D.used_bytes);
  box.innerHTML=`${D.terms_ok?'':`<section class="panel vterms"><h3>Innan du laddar upp</h3><p>Ladda bara upp film där spelarna – och för barn och ungdomar deras vårdnadshavare – vet att laget filmar. Videorna syns bara för inloggade i laget, aldrig via lagkoden, och spelare kan inte ladda ner dem.</p><label class="chk"><input type="checkbox" id="vterms"> Jag har läst och förstått</label></section>`}
  <section class="panel"><p class="fine">Ledigt utrymme: ${fmtBytes(free)} av ${D.quota_gb} GB. Videon komprimeras till 720p i din webbläsare innan den laddas upp (ca 0,5 GB per timme). Max 2 timmar per video.</p>
  <label class="vdrop" id="vdrop"><input type="file" id="vfile" accept="video/*"><span>${UF?'Byt fil':'Välj videofil'}</span><small>${UF?esc(UF.file.name)+' · '+fmtBytes(UF.file.size):'eller dra och släpp den här'}</small></label>
  <div id="vtrim"></div></section>
  <section class="panel" id="vmeta"${UF?'':' hidden'}><h3>Om videon</h3>${vFields({title:UF?UF.title:'',kind:'match',played_on:UF?UF.date:''})}
  <div class="lrow" style="margin-top:16px"><button class="btn pri" id="vgo">Ladda upp</button></div><div class="status" id="vust" role="status">${esc(msg||'')}</div></section>`;
  vFieldsBind();
  const fi=$('#vfile'),dz=$('#vdrop');fi.onchange=()=>{if(fi.files[0])vPick(fi.files[0])};
  dz.ondragover=e=>{e.preventDefault();dz.classList.add('on')};dz.ondragleave=()=>dz.classList.remove('on');
  dz.ondrop=e=>{e.preventDefault();dz.classList.remove('on');const f=e.dataTransfer.files[0];if(f)vPick(f)};
  if(UF)vTrimUI();
  const go=$('#vgo');if(go)go.onclick=vGo;
}
async function vPick(file){
  if(UF&&UF.url)URL.revokeObjectURL(UF.url);
  const d=new Date(file.lastModified||Date.now()),iso=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
  UF={file,url:URL.createObjectURL(file),title:file.name.replace(/\.[^.]+$/,'').replace(/[_]+/g,' ').slice(0,120),date:iso,dur:0,s0:0,s1:0};
  renderUpload();$('#vtrim').innerHTML='<p class="muted">Läser videon…</p>';
  let dur=0;
  try{const M=await mb(),inp=new M.Input({source:new M.BlobSource(file),formats:M.ALL_FORMATS});dur=await inp.computeDuration();inp.dispose&&inp.dispose()}catch(e){}
  if(!dur){dur=await new Promise(r=>{const v=document.createElement('video');v.preload='metadata';v.onloadedmetadata=()=>r(v.duration||0);v.onerror=()=>r(0);v.src=UF.url})}
  if(!UF||UF.file!==file)return;
  if(!dur||!isFinite(dur)){$('#vtrim').innerHTML='<p class="status">Det går inte att läsa den här filen som video. Välj en annan fil.</p>';$('#vmeta').hidden=true;return}
  UF.dur=dur;UF.s0=0;UF.s1=dur;vTrimUI();
}
function vTrimUI(){const t=$('#vtrim');if(!t||!UF||!UF.dur)return;const D=UF.dur;
  t.innerHTML=`<div class="vprev"><video id="vprev" src="${esc(UF.url)}" controls playsinline preload="metadata" muted></video></div>
  <h3 style="margin-top:14px">Klipp (valfritt)</h3><p class="fine">Hoppa över uppvärmning och pauser. Spela fram till rätt ställe och tryck “Start här” / “Slut här”, eller dra i reglagen.</p>
  <div class="vtr"><label class="f" for="vs0">Start <b id="vs0t">${fmtDur(UF.s0)}</b></label><input type="range" id="vs0" min="0" max="${D}" step="1" value="${UF.s0}"><button class="btn sm" id="vs0b">Start här</button></div>
  <div class="vtr"><label class="f" for="vs1">Slut <b id="vs1t">${fmtDur(UF.s1)}</b></label><input type="range" id="vs1" min="0" max="${D}" step="1" value="${UF.s1}"><button class="btn sm" id="vs1b">Slut här</button></div>
  <p class="vlen" id="vlen"></p>`;
  const pv=$('#vprev'),a=$('#vs0'),b=$('#vs1');
  const upd=()=>{UF.s0=Math.min(+a.value,UF.s1-1);UF.s1=Math.max(+b.value,UF.s0+1);a.value=UF.s0;b.value=UF.s1;$('#vs0t').textContent=fmtDur(UF.s0);$('#vs1t').textContent=fmtDur(UF.s1);
    const L=UF.s1-UF.s0,est=(V_VBR+V_ABR)/8*L;$('#vlen').innerHTML=`Längd ${fmtDur(L)} · ca ${fmtBytes(est)} efter komprimering${L>V_MAXDUR+30?' · <b class="err">för lång – max 2 timmar</b>':''}`};
  a.oninput=()=>{upd();pv.currentTime=UF.s0};b.oninput=()=>{upd();pv.currentTime=UF.s1};
  $('#vs0b').onclick=()=>{a.value=Math.floor(pv.currentTime);upd()};$('#vs1b').onclick=()=>{b.value=Math.ceil(pv.currentTime);upd()};
  $('#vmeta').hidden=false;upd()}
async function vGo(){
  const st=$('#vust');const m=vFieldsRead();
  if(!UF||!UF.dur){st.textContent='Välj en videofil först.';return}
  if(!m.title){st.textContent='Skriv en titel.';$('#vt').focus();return}
  if(UF.s1-UF.s0>V_MAXDUR+30){st.textContent='Videon är för lång – klipp den till max 2 timmar.';return}
  const tc=$('#vterms');if(tc&&!tc.checked){st.textContent='Bocka i att du har läst texten om samtycke.';tc.focus();return}
  try{if(tc){await rpc('video_terms_accept');VD.terms_ok=true}}catch(e){st.textContent=errMsg(e);return}
  vUpload(UF,m);
}
function upText(){if(!UP)return'';const p=Math.round(UP.pct*100);
  if(UP.phase==='prep')return'Förbereder…';
  if(UP.phase==='comp'){const el=(Date.now()-UP.t0)/1000,left=UP.pct>0.03?el/UP.pct-el:0;return`Komprimerar ${p} %${left?(left<60?' · under en minut kvar':' · ca '+Math.round(left/60)+' min kvar'):''}`}
  if(UP.phase==='up')return`${UP.retry?'Nätet tappades – försöker igen… ':''}Laddar upp ${p} % · ${fmtBytes(UP.done||0)} av ${fmtBytes(UP.size||0)}`;
  if(UP.phase==='fin')return'Gör klart…';return''}
function upRender(){let bar=document.getElementById('upbar');
  if(!UP){if(bar)bar.remove();return}
  if(!bar){bar=document.createElement('a');bar.id='upbar';bar.href='#videor-ny';document.body.appendChild(bar)}
  bar.hidden=location.hash==='#videor-ny';bar.innerHTML=`<b>${esc(UP.title)}</b><span>${esc(upText())}</span><i style="width:${Math.round(UP.pct*100)}%"></i>`;
  const t=$('#uptxt');if(t){t.textContent=upText();$('#upbar2').style.width=Math.round(UP.pct*100)+'%'}}
addEventListener('hashchange',()=>{const b=document.getElementById('upbar');if(b)b.hidden=location.hash==='#videor-ny'});
addEventListener('beforeunload',e=>{if(UP){e.preventDefault();e.returnValue=''}});
async function upCancel(){if(!UP)return;const U=UP;U.cancel=true;try{if(U.conv)await U.conv.cancel()}catch(e){}if(U.abort)U.abort.abort()}
async function vOpfsClean(){try{const r=await navigator.storage.getDirectory();for await(const [n] of r.entries())if(n.startsWith('kv-up-'))await r.removeEntry(n).catch(()=>{})}catch(e){}}
async function vOpfsTarget(M,name){try{if(!navigator.storage||!navigator.storage.getDirectory)return null;const r=await navigator.storage.getDirectory();const fh=await r.getFileHandle(name,{create:true});if(!fh.createWritable)return null;
  const w=await fh.createWritable();const ws=new WritableStream({write(c){return w.write({type:'write',position:c.position,data:c.data})},close(){return w.close()},abort(){return w.abort()}});
  return{target:new M.StreamTarget(ws,{chunked:true,chunkSize:8*1048576}),file:()=>fh.getFile(),rm:()=>r.removeEntry(name).catch(()=>{})}}catch(e){return null}}
const even=x=>Math.max(2,Math.round(x/2)*2);
async function vUpload(F,meta){
  const file=F.file,trimmed=F.s0>0.5||F.s1<F.dur-0.5;
  UP={title:meta.title,phase:'prep',pct:0,t0:Date.now(),cancel:false,id:null};renderUpload();upRender();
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
    row=await rpc('video_create',{p_team:CUR.id,p_meta:meta,p_size:can?Math.ceil((V_VBR+V_ABR)/8*L*1.1)+1048576:file.size,p_duration:Math.min(L,7260),p_width:can?tw:W||null,p_height:can?th:H||null});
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
    UP.phase='fin';upRender();
    await rpc('video_ready',{p_id:row.id,p_duration:Math.min(dur,7260)});
    if(opfs)await opfs.rm();
    const id=row.id;UP=null;UF=null;upRender();VD=null;
    VNOTE=note;location.hash='#v-'+id;
  }catch(e){
    console.warn(e);
    const canceled=UP&&UP.cancel;
    try{if(input&&input.dispose)input.dispose()}catch(x){}
    if(opfs)await opfs.rm();
    if(row){try{await SB.storage.from('videos').remove([row.thumb_path])}catch(x){}try{await rpc('video_delete',{p_id:row.id})}catch(x){}}
    UP=null;upRender();VD=null;
    const msg=canceled?'Uppladdningen avbröts.':e.code==='orig_big'?'Den här webbläsaren kan inte komprimera videon och filen är större än 2 GB. Använd en dator med Chrome, Edge eller Safari.':'Uppladdningen misslyckades: '+errMsg(e);
    if(location.hash==='#videor-ny'){try{VD=await rpc('videos_list',{p_team:CUR.id});VD.team=CUR.id}catch(x){}renderUpload(msg)}else{NOTE=msg}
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
