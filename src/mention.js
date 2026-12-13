/* ---------- @-taggning i kommentarer ---------- */
let PPL=null,FOPENC=null,MN=null,FMNFIRST=false;
const pName=p=>[p&&p.first_name,p&&p.last_name].filter(Boolean).join(' ').trim();
const reEsc=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
async function pplLoad(){if(PPL&&PPL.team===CUR.id)return PPL.list;const L=await rpc('team_people',{p_team:CUR.id});PPL={team:CUR.id,list:L||[]};return PPL.list}
/* kommentarstext med taggade namn markerade */
function mBody(body,ms,tr='@'){const h=esc(body||'');const names=[...new Set((ms||[]).flatMap(p=>[pName(p),p&&p.first_name]).filter(Boolean))].sort((a,b)=>b.length-a.length);
  if(!names.length)return h;
  return h.replace(new RegExp(reEsc(tr)+'('+names.map(n=>reEsc(esc(n))).join('|')+')(?![\\p{L}\\p{N}])','giu'),'<span class="mtag">'+tr+'$1</span>')}
const pBody=(d,people)=>mBody(d,people,'@');
/* vilka i laget som är @-taggade i en beskrivning (namnen måste matcha någon i laget) */
function pCollect(text){if(!PPL||PPL.team!==CUR.id)return null;const t=String(text||'');
  return PPL.list.filter(p=>{const n=pName(p);return n&&new RegExp('@'+reEsc(n)+'(?![\\p{L}\\p{N}])','u').test(t)}).map(p=>p.id)}
/* bara @namn i kommentarsfältet (ingen annan text) = tagga dem som är med i videon i stället för att kommentera */
function mOnlyTags(inp){const ids=mCollect(inp);if(!ids.length)return null;let t=inp.value;
  for(const n of [...inp._m.sel.keys()].sort((a,b)=>b.length-a.length))t=t.split('@'+n).join('');
  return t.replace(/(^|\s)(och|and)(?=\s|$)/gi,' ').replace(/[\s,.;&+]/g,'')?null:ids}
async function vTagPeople(v,ids){const P=await rpc('video_people_add',{p_video:v.id,p_team:CUR.id,p_users:ids});v.people=P||[];mNotifyP(v.id);
  const n=(PPL&&PPL.list||[]).filter(p=>ids.includes(p.id)).map(pName);return n.length?n.join(', ')+(n.length>1?' är taggade':' är taggad')+' i videon.':'Taggad i videon.'}
function vPplInner(v){const me=ME&&ME.profile&&ME.profile.id,L=v.people||[];if(!L.length)return '';
  return `<span class="fine">Med i videon:</span>${L.map(p=>`<span class="vpp">${avHTML(p,'sm')}${esc(pName(p))}${v.can_manage||p.id===me?`<button type="button" class="vppx" data-unpp="${esc(p.id)}" aria-label="Ta bort ${esc(pName(p))} från videon">✕</button>`:''}</span>`).join('')}`}
async function mNotifyP(video){if(!video)return;pushSend('people',video);try{await fetch(SB_BASE+'/functions/v1/mention-notify',{method:'POST',headers:{'Content-Type':'application/json',apikey:SB_KEY,Authorization:'Bearer '+await token()},body:JSON.stringify({src:'p',video})})}catch(e){}}
/* @-väljare på ett textfält */
function mAttach(inp,tr='@',src=null){if(!inp||inp._m)return;inp._m={sel:new Map(),list:[],i:0,at:-1,tr,src,all:null,ap:-1};
  Promise.resolve().then(()=>src?src():pplLoad()).then(L=>{if(inp._m&&!inp._m.all)inp._m.all=L||[]}).catch(()=>{});
  const host=inp.parentElement;host.classList.add('mhost');
  const box=document.createElement('div');box.className='mpick';box.hidden=true;box.setAttribute('role','listbox');box.setAttribute('aria-label','Tagga någon i laget');host.appendChild(box);
  inp.setAttribute('aria-autocomplete','list');
  const close=()=>{box.hidden=true;inp._m.list=[];inp._m.at=-1;inp.removeAttribute('aria-activedescendant')};
  const draw=()=>{const M=inp._m;box.innerHTML=M.list.map((p,k)=>`<button type="button" role="option" id="mp-${k}" data-k="${k}" aria-selected="${k===M.i}"${k===M.i?' class="on"':''} tabindex="-1">${avHTML(p,'sm')}<span>${esc(pName(p))}${p.number!=null?` <i>#${esc(p.number)}</i>`:''}</span></button>`).join('');
    box.hidden=!M.list.length;if(M.list.length){inp.setAttribute('aria-activedescendant','mp-'+M.i);fillAv()}};
  const pick=k=>{const M=inp._m,p=M.list[k];if(!p)return;const v=inp.value,c=inp.selectionStart,nm=pName(p);
    inp.value=v.slice(0,M.at)+tr+nm+' '+v.slice(c);const pos=M.at+nm.length+2;inp.setSelectionRange(pos,pos);M.sel.set(nm,p.id);M.ap=pos;close();inp.focus()};
  /* "@Namn ?" → "@Namn?" när man skriver skiljetecken direkt efter ett valt namn */
  const tidy=()=>{const M=inp._m,c=inp.selectionStart,v=inp.value;if(M.ap<0)return;const ap=M.ap;M.ap=-1;
    if(c===ap+1&&v[ap-1]===' '&&/[?!.,:;)]/.test(v[ap])){inp.value=v.slice(0,ap-1)+v.slice(ap);inp.setSelectionRange(ap,ap)}};
  const upd=async()=>{const v=inp.value,c=inp.selectionStart||0,b=v.slice(0,c),a=b.lastIndexOf(tr);
    if(a<0||(a>0&&!/\s/.test(b[a-1]))){close();return}
    const q=b.slice(a+1);if(q.length>30||/\n/.test(q)||/\s\s/.test(q)||(q.match(/ /g)||[]).length>1){close();return}
    let L;try{L=await (inp._m.src?inp._m.src():pplLoad())}catch(e){close();return}inp._m.all=L;
    if(inp.value!==v)return;
    const ql=q.toLowerCase(),me=ME&&ME.profile&&ME.profile.id;
    const hits=L.filter(p=>(!ql||pName(p).toLowerCase().startsWith(ql)||pName(p).toLowerCase().split(' ').some(w=>w.startsWith(ql)))).sort((a,b)=>(a.id===me)-(b.id===me)).slice(0,6);
    const M=inp._m;M.list=hits;M.at=a;M.i=0;draw()};
  const loadAll=()=>{const M=inp._m;Promise.resolve().then(()=>M.src?M.src():pplLoad()).then(L=>{M.all=L||[]}).catch(()=>{})};
  inp.addEventListener('focus',loadAll);
  inp.addEventListener('input',()=>{tidy();if(!(inp._m.all&&inp._m.all.length)&&inp.value.includes(tr))loadAll();upd()});inp.addEventListener('click',()=>{inp._m.ap=-1;upd()});
  inp.addEventListener('keydown',e=>{const M=inp._m;if(box.hidden||!M.list.length)return;
    if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();M.i=(M.i+(e.key==='ArrowDown'?1:-1)+M.list.length)%M.list.length;draw()}
    else if(e.key==='Enter'||e.key==='Tab'){e.preventDefault();e.stopPropagation();pick(M.i)}
    else if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close()}});
  inp.addEventListener('blur',()=>setTimeout(()=>{if(document.activeElement!==inp)close()},150));
  box.addEventListener('mousedown',e=>e.preventDefault());
  box.addEventListener('click',e=>{const b=e.target.closest('[data-k]');if(b)pick(+b.dataset.k)})}
/* vilka som är taggade i texten (namnet måste finnas kvar) */
function mCollect(inp){if(!inp||!inp._m)return [];const v=inp.value,ids=[],tr=inp._m.tr||'@',has=n=>new RegExp('(^|[^\\p{L}\\p{N}])'+reEsc(tr+n)+'(?![\\p{L}\\p{N}])','iu').test(v),add=id=>{if(id&&!ids.includes(id))ids.push(id)};
  for(const[n,id]of inp._m.sel)if(has(n))add(id);
  /* namn man skrivit själv utan att välja i listan: helt namn, eller förnamn om bara en i laget heter så */
  const L=inp._m.all||[];if(v.includes(tr))for(const p of L){const n=pName(p),fn=(p.first_name||'').trim();
    if(n&&has(n))add(p.id);else if(fn&&L.filter(q=>(q.first_name||'').trim().toLowerCase()===fn.toLowerCase()).length===1&&has(fn))add(p.id)}
  return ids}
function mReset(inp){if(inp&&inp._m)inp._m.sel.clear()}
/* mejla de taggade (tyst, i bakgrunden) */
async function mNotify(src,id,ids){if(!ids||!ids.length||!id)return;
  try{await fetch(SB_BASE+'/functions/v1/mention-notify',{method:'POST',headers:{'Content-Type':'application/json',apikey:SB_KEY,Authorization:'Bearer '+await token()},body:JSON.stringify({src,comment:id})})}catch(e){}}
/* mina taggningar: märke på Start och lista på startsidan */
async function mnLoad(){if(!ME||!CUR)return;const team=CUR.id;try{const L=await rpc('mentions_list',{p_team:team});if(!CUR||CUR.id!==team)return;MN={team,list:L||[]};DATA.mnew=MN.list.filter(m=>!m.seen).length;mnBadge()}catch(e){}}
function mnBadge(){const a=document.querySelector('.tnav a[data-nav=start]');if(!a)return;let b=a.querySelector('.bdg');const n=DATA.mnew||0;
  if(!n){if(b)b.remove();return navMore()}if(!b){b=document.createElement('span');b.className='bdg';a.appendChild(b)}b.textContent=n;b.setAttribute('aria-label',n+(n===1?' ny taggning':' nya taggningar'));navMore()}
const MNW={v:'videon',t:'kombinationen',x:'övningen'};
function mnHTML(){if(!ME||!MN||MN.team!==CUR.id)return '';const L=MN.list.filter(m=>!m.seen).slice(0,8);if(!L.length)return '';
  return `<section class="stsec stmn" id="st-mn"><div class="sthd"><h2>Du har blivit taggad (${L.length})</h2><button type="button" class="stall lnk" id="mnall">Markera som lästa</button></div><div class="panel hi">${L.map(m=>`<a class="mnrow" href="#${m.src==='p'?'feed':'feedc'}-${esc(m.kind)}-${esc(m.item_id)}" data-mn="${esc(m.id)}">${avHTML(m.by||{},'sm')}<div class="mt"><b>${esc(pName(m.by)||'Någon')}</b> <span class="muted">taggade dig ${m.src==='p'?'i':'på'} ${MNW[m.kind]||'inlägget'}${m.title?` <b>${esc(m.title)}</b>`:''} · ${esc(fmtDay(m.created_at))}</span>${m.body?`<p>${esc(String(m.body).slice(0,160))}</p>`:''}</div></a>`).join('')}</div></section>`}
function mnBind(){const s=$('#st-mn');if(!s)return;
  s.onclick=async e=>{const all=e.target.closest('#mnall'),r=e.target.closest('[data-mn]');
    if(all){MN.list.forEach(m=>m.seen=true);DATA.mnew=0;mnBadge();s.remove();try{await rpc('mentions_seen',{p_team:CUR.id})}catch(x){}return}
    if(r){const m=MN.list.find(x=>String(x.id)===r.dataset.mn);if(m&&!m.seen){m.seen=true;DATA.mnew=Math.max(0,(DATA.mnew||0)-1);mnSeenRpc([m])}}}}
function mnSeenRpc(L){const ids=L.filter(m=>m.src!=='p').map(m=>+m.id),vids=L.filter(m=>m.src==='p').map(m=>m.item_id);
  rpc('mentions_seen',{p_team:CUR.id,p_ids:ids.length?ids:[0],p_videos:vids.length?vids:null}).catch(()=>{})}
/* taggning som overlay på inlägget i flödet */
function mnOver(it,i){const m=it.mn[0],n=it.mn.length;
  return `<div class="vfmn" data-i="${i}" role="note" aria-label="${esc((pName(m.by)||'Någon')+' taggade dig')}">
    <button type="button" class="vfmnx" data-mnx aria-label="Stäng">✕</button>
    <div class="vfmnh">${avHTML(m.by||{},'sm')}<div><b>${esc(pName(m.by)||'Någon')}</b><span>${m.src==='p'?'taggade dig i videon':'taggade dig'}${n>1?` · +${n-1} till`:''}</span></div></div>
    ${m.body?`<p>${mBody(m.body,[{first_name:ME&&ME.profile&&ME.profile.first_name,last_name:ME&&ME.profile&&ME.profile.last_name}],'@')}</p>`:''}
    <div class="vfmnb"><button type="button" data-mnr>${m.src==='p'?'Kommentera':'Svara'}</button>${it.k==='v'&&m.at!=null&&!isImg(it.o)?`<button type="button" data-mnat="${m.at}">▶ ${fmtDur(m.at)}</button>`:''}</div></div>`}
function mnOverClick(e,mo){e.stopPropagation();const i=+mo.dataset.i;
  if(e.target.closest('[data-mnx]')){mo.classList.add('gone');setTimeout(()=>mo.remove(),220);return}
  if(e.target.closest('[data-mnr]')){mo.remove();vfComOpen(i);return}
  const a=e.target.closest('[data-mnat]');if(a&&FV&&FV.i===i){vfComJump(+a.dataset.mnat)}}
function mnSeenItem(it){const L=it.mn.filter(m=>!m.seen);if(!L.length||!CUR)return;const ids=L.map(m=>String(m.id));
  it.mn.forEach(m=>m.seen=true);if(MN)MN.list.forEach(m=>{if(ids.includes(String(m.id)))m.seen=true});
  DATA.mnew=Math.max(0,(DATA.mnew||0)-L.length);mnBadge();mnSeenRpc(L)}
