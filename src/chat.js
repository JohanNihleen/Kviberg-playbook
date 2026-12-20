/* ---------- Chatt: lagchatt, anhörigchatt, grupper och privata chattar ----------
   Servern avgör allt om behörighet (chat_list/chat_send m.fl.). Klienten visar bara det den får.
   Nya meddelanden kommer via Supabase Realtime (RLS på chat_messages) och en långsam omläsning som reserv. */
let CH=null,CHV=null,CHSUB=null,CHURL={},CHG=null;
const CHE=['👍','❤️','😂','😮','😢','🔥','👏'];
const chMgr=()=>ROLE==='coach'||ROLE==='clubadmin';
const chGen=n=>/[sxz]$/i.test(n)?n:n+'s';
const chKids=k=>{k=(k||[]).filter(Boolean);if(!k.length)return'';const g=k.map(chGen);return(g.length>1?g.slice(0,-1).join(', ')+' och '+g[g.length-1]:g[0])+' förälder'};
/* "Lisa Berg (Annas förälder)" */
function chWho(p,short){if(!p)return'Borttagen användare';const n=short?(p.first_name||fullName(p)):fullName(p);return p.role==='relative'&&p.kids&&p.kids.length?`${n} (${chKids(p.kids)})`:n}
const chRoleTag=p=>p&&p.role==='coach'?'<span class="chrt">Tränare</span>':'';
function chTitle(c){if(!c)return'Chatt';if(c.kind==='team')return'Lagchatt';if(c.kind==='rel')return'Anhörigchatt';if(c.kind==='group')return c.name||'Grupp';
  const me=ME.profile.id,o=(c.members||[]).find(m=>m.id!==me);return o?chWho(o):'Privat chatt'}
function chSub(c){if(c.kind==='team')return'Tränare och spelare';if(c.kind==='rel')return'Tränare och anhöriga';if(c.kind==='group'){const M=c.members||[],q=M.filter(m=>m.quiet).length;return(M.length-q)+' medlemmar'+(q?` · ${q} utan notiser`:'')}return'Privat – bara ni två'}
function chIcon(c){if(c.kind==='dm'){const me=ME.profile.id,o=(c.members||[]).find(m=>m.id!==me);return o?avHTML(o,'chav'):'<span class="av chav">?</span>'}
  return `<span class="chic k${c.kind}" aria-hidden="true">${chSvg(c.kind)}</span>`}
const CHI={team:'<circle cx="9" cy="8" r="3.2"/><path d="M3.5 19.5c.6-3.3 2.8-5 5.5-5s4.9 1.7 5.5 5"/><circle cx="17" cy="9" r="2.6"/><path d="M15.6 14.3c2.4-.4 4.4 1 4.9 4.2"/>',
  rel:'<path d="M12 20s-7.5-4.4-7.5-10A4.2 4.2 0 0 1 12 7.6 4.2 4.2 0 0 1 19.5 10c0 5.6-7.5 10-7.5 10z"/>',
  group:'<circle cx="12" cy="8.5" r="3.3"/><path d="M5.5 19.5c.7-3.4 3.2-5.2 6.5-5.2s5.8 1.8 6.5 5.2"/>',
  back:'<path d="M15 5l-7 7 7 7"/>',send:'<path d="M12 19V6M6.5 11.5L12 6l5.5 5.5"/>',
  cam:'<path d="M4 8.5A1.5 1.5 0 0 1 5.5 7h2.2l1.4-2h5.8l1.4 2h2.2A1.5 1.5 0 0 1 20 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5z"/><circle cx="12" cy="12.8" r="3.3"/>',
  more:'<circle cx="5.5" cy="12" r="1.6" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none"/><circle cx="18.5" cy="12" r="1.6" fill="currentColor" stroke="none"/>',
  dm:'<path d="M20 12a7.5 7.5 0 0 1-10.9 6.7L4.5 20l1.2-4.3A7.5 7.5 0 1 1 20 12z"/>',grp:'<circle cx="9" cy="8.5" r="3"/><path d="M3.5 19c.6-3 2.6-4.6 5.5-4.6s4.9 1.6 5.5 4.6"/><path d="M17 8v6M14 11h6"/>'};
const chSvg=(k,w=22)=>`<svg viewBox="0 0 24 24" width="${w}" height="${w}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${CHI[k]||''}</svg>`;
function chWhen(s){if(!s)return'';const d=new Date(s),n=new Date(),a=new Date(d),b=new Date(n);a.setHours(0,0,0,0);b.setHours(0,0,0,0);const days=Math.round((b-a)/864e5);
  if(days===0)return d.toLocaleTimeString('sv-SE',{hour:'2-digit',minute:'2-digit'});if(days===1)return'Igår';if(days<7)return d.toLocaleDateString('sv-SE',{weekday:'short'});return d.getDate()+' '+MON[d.getMonth()]}
function chPrev(l){if(!l)return'<i>Inga meddelanden än</i>';if(l.deleted)return'<i>Meddelandet togs bort</i>';
  const who=l.mine?'Du':l.by||'';if(l.sys)return esc((who||'Någon')+' '+l.body);
  const t=l.body?esc(l.body):l.img?'📷 Bild':l.card?'🔗 Delat innehåll':'';return(who?`<b>${esc(who)}:</b> `:'')+t}
async function chLoad(){CH=await rpc('chat_list',{p_team:CUR.id});CH.team=CUR.id;DATA.cnew=CH.convs.reduce((n,c)=>n+(c.unread|0),0);chBadge();chOrphans();return CH}
function chBadge(){const a=document.querySelector('.tnav a[data-nav=chatt]');if(!a)return;let b=a.querySelector('.bdg');const n=DATA.cnew||0;
  if(!n){if(b)b.remove();return navMore()}if(!b){b=document.createElement('span');b.className='bdg';a.appendChild(b)}b.textContent=n>99?'99+':n;b.setAttribute('aria-label',n+' olästa meddelanden');navMore()}
/* bilder från borttagna meddelanden städas bort av en tränare (lagring får bara tas bort av rätt person) */
async function chOrphans(){if(!CH||!chMgr()||!CH.orphans||!CH.orphans.length||chOrphans.run)return;chOrphans.run=1;const P=CH.orphans.slice();CH.orphans=[];
  try{await SB.storage.from('chat').remove(P);await rpc('chat_orphans_done',{p_paths:P})}catch(e){}finally{chOrphans.run=0}}
async function chSigned(paths){const now=Date.now(),need=[...new Set(paths)].filter(p=>p&&(!CHURL[p]||now-CHURL[p].at>50*60e3));
  if(need.length){try{const{data}=await SB.storage.from('chat').createSignedUrls(need,3600);(data||[]).forEach(d=>{if(d.signedUrl)CHURL[d.path]={u:d.signedUrl,at:now}})}catch(e){}}
  return Object.fromEntries(paths.map(p=>[p,CHURL[p]&&CHURL[p].u]))}

/* ---------- realtid: märket på Chatt-fliken och öppen konversation ---------- */
function chRtStart(){if(!SB||!ME||!CUR||CHG&&CHG.team===CUR.id)return;chRtStop();
  const team=CUR.id,ch=SB.channel('chat-'+team+'-'+Math.random().toString(36).slice(2,8));
  ch.on('postgres_changes',{event:'*',schema:'public',table:'chat_messages'},p=>chRtEvent(p)).subscribe();CHG={team,ch,t:0}}
function chRtStop(){if(CHG){try{SB.removeChannel(CHG.ch)}catch(e){}CHG=null}}
function chRtEvent(p){const row=p.new||{};
  if(CHV&&row.conv_id===CHV.id){clearTimeout(CHV.rt);CHV.rt=setTimeout(()=>chFetchNew(p.eventType!=='INSERT'),120);return}
  if(p.eventType!=='INSERT'||row.user_id===(ME&&ME.profile.id))return;
  clearTimeout(CHG.t);CHG.t=setTimeout(async()=>{if(!CUR)return;try{DATA.cnew=await rpc('chat_unread',{p_team:CUR.id});chBadge();if(location.hash==='#chatt'&&!$('.chsheet'))chatPage(true)}catch(e){}},400)}

/* ---------- listan ---------- */
async function chatPage(quiet){
  if(!quiet){root.innerHTML=header()+`<main class="g"><div class="wrap narrow"><h1>Chatt</h1><div id="chl"><p class="muted">Laddar…</p></div></div></main>`;bindHeader()}
  try{await chLoad()}catch(e){const p=$('#chl');if(p)p.textContent='Kunde inte läsa chatten. '+errMsg(e);return}
  if(location.hash!=='#chatt')return;chRtStart();chList()}
function chCanGroup(){return CH&&['coach','player','relative'].includes(CH.role)&&!(CH.youth&&CH.role==='player')}
function chList(msg){const C=CH,me=ME.profile.id,nt=NOTE;NOTE='';
  const fixed=C.convs.filter(c=>c.kind==='team'||c.kind==='rel').sort((a,b)=>a.kind==='team'?-1:1);
  const mine=C.convs.filter(c=>(c.kind==='group'||c.kind==='dm')&&c.member);
  const other=C.convs.filter(c=>c.kind==='group'&&!c.member);
  const row=c=>`<a class="chrow${c.unread?' unr':''}" href="#c-${esc(c.id)}">${chIcon(c)}<div class="chrm"><div class="chrt1"><b>${esc(chTitle(c))}</b>${c.quiet?'<small class="chqm">utan notiser</small>':''}<span class="chtm">${esc(chWhen(c.last&&c.last.at))}</span></div><div class="chrt2"><span class="chpv">${chPrev(c.last)}</span>${c.mention?'<span class="chat" aria-label="Du är nämnd">@</span>':''}${c.unread?`<span class="bdg" aria-label="${c.unread} olästa">${c.unread>99?'99+':c.unread}</span>`:''}</div></div></a>`;
  const dmOk=C.people.some(p=>p.dm_ok),lock=C.youth&&C.role==='player'&&!C.has_coach;
  $('#chl').innerHTML=`${nt?`<div class="note">${esc(nt)}</div>`:''}<p class="muted chlead">${C.role==='relative'?'Prata med lagets tränare och andra anhöriga.':C.youth&&C.role==='player'?'Lagchatten med dina tränare och lagkamrater.':'Lagets chattar, grupper och privata samtal.'}</p>
  ${dmOk||chCanGroup()?`<div class="chnew">${dmOk?`<button class="chnb" id="chdm">${chSvg('dm',18)}Ny chatt</button>`:''}${chCanGroup()?`<button class="chnb" id="chgr">${chSvg('grp',18)}Ny grupp</button>`:''}</div>`:''}
  ${lock?'<div class="panel chlock"><b>Lagchatten är stängd just nu</b><p class="fine">Den öppnar när laget har minst en tränare.</p></div>':''}
  <div class="chls">${fixed.map(row).join('')}</div>
  ${mine.length?`<h2 class="chh">Grupper och privata chattar</h2><div class="chls">${mine.sort((a,b)=>String(b.last_at).localeCompare(String(a.last_at))).map(row).join('')}</div>`:''}
  ${other.length?`<h2 class="chh">Andra grupper i laget</h2><p class="fine">Du ser dem för att du är tränare – du kan läsa, ta bort meddelanden och stänga grupper.</p><div class="chls">${other.map(row).join('')}</div>`:''}
  ${!fixed.length&&!mine.length&&!other.length&&!lock?'<div class="empty">Inga chattar här än.</div>':''}
  <p class="fine chkeep">Meddelanden sparas i 12 månader.</p><div class="status" id="chst" role="status">${esc(msg||'')}</div>`;
  fillAv();
  const d=$('#chdm');if(d)d.onclick=()=>chPeopleSheet('dm');
  const g=$('#chgr');if(g)g.onclick=()=>chPeopleSheet('group');
}

/* ---------- ark: välj personer (ny privat chatt, ny grupp, lägg till i grupp) ---------- */
function chSheet(title,body,onClose){chSheetClose();const w=document.createElement('div');w.className='chsheet';
  w.innerHTML=`<div class="chsbg" data-x></div><div class="chsp" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="chshd"><b>${esc(title)}</b><button type="button" class="chsx" data-x aria-label="Stäng">✕</button></div><div class="chsb">${body}</div></div>`;
  document.body.appendChild(w);w.addEventListener('click',e=>{if(e.target.closest('[data-x]')){chSheetClose();if(onClose)onClose()}});
  w._key=e=>{if(e.key==='Escape')chSheetClose()};document.addEventListener('keydown',w._key);
  const f=w.querySelector('input,button:not([data-x])');if(f&&!MOB)setTimeout(()=>f.focus(),30);fillAv();return w}
function chSheetClose(){document.querySelectorAll('.chsheet').forEach(w=>{document.removeEventListener('keydown',w._key);w.remove()})}
function chPeopleSheet(mode,conv){
  const C=CH,inG=new Set(conv?(conv.members||[]).map(m=>m.id):[]);
  const L=C.people.filter(p=>(mode==='dm'?p.dm_ok:p.group_ok)&&!inG.has(p.id));
  const title=mode==='dm'?'Ny privat chatt':mode==='group'?'Ny grupp':'Lägg till i gruppen';
  const roleTxt=p=>p.role==='coach'?'Tränare':p.role==='relative'?'Anhörig':p.role==='player'?'Spelare':'';
  const qSel=p=>mode==='dm'?'':`<select class="chqs" aria-label="${esc(chWho(p))}: medlem eller utan notiser" hidden><option value="m">Medlem</option><option value="q">Utan notiser</option></select>`;
  const w=chSheet(title,`${mode==='group'?'<label class="f" for="chgn">Gruppens namn</label><input type="text" id="chgn" maxlength="60" placeholder="t.ex. Cupresan, Målvakter">':''}${mode==='dm'?'':'<p class="fine chqh">Medlemmar får notiser. Välj <b>Utan notiser</b> för den som ska kunna läsa och skriva men inte vara med i gruppen.</p>'}
    <input type="search" id="chpq" class="chpq" placeholder="Sök namn" aria-label="Sök namn" autocomplete="off">
    <div class="chpl" id="chpl">${L.map(p=>`<label class="chp" data-n="${esc(chWho(p).toLowerCase())}">${mode==='dm'?'':`<input type="checkbox" value="${esc(p.id)}">`}${avHTML(p,'sm')}<span><b>${esc(chWho(p))}</b><small>${roleTxt(p)}</small></span>${qSel(p)}${mode==='dm'?`<button type="button" class="btn sm" data-dm="${esc(p.id)}">Skriv</button>`:''}</label>`).join('')||'<p class="muted">Det finns ingen här som du kan lägga till.</p>'}</div>
    ${mode==='dm'?'':`<div class="lrow chsfoot"><button class="btn pri" id="chsok">${mode==='group'?'Skapa gruppen':'Lägg till'}</button></div>`}<p class="status" id="chsst" role="status"></p>`);
  const q=w.querySelector('#chpq');q.oninput=()=>{const v=q.value.trim().toLowerCase();w.querySelectorAll('.chp').forEach(r=>{r.hidden=!!v&&!r.dataset.n.includes(v)})};
  const st=w.querySelector('#chsst');
  w.querySelector('#chpl').addEventListener('change',e=>{const i=e.target.closest('.chp input[type=checkbox]');if(!i)return;const s=i.closest('.chp').querySelector('.chqs');if(s)s.hidden=!i.checked});
  w.querySelector('#chpl').addEventListener('click',async e=>{const b=e.target.closest('[data-dm]');if(!b)return;e.preventDefault();b.disabled=true;st.textContent='Öppnar…';
    try{const id=await rpc('chat_dm_open',{p_team:CUR.id,p_user:b.dataset.dm});chSheetClose();location.hash='#c-'+id}catch(x){b.disabled=false;st.textContent=errMsg(x)}});
  const ok=w.querySelector('#chsok');if(ok)ok.onclick=async()=>{const pick=[...w.querySelectorAll('.chp input:checked')].map(i=>({id:i.value,q:(i.closest('.chp').querySelector('.chqs')||{}).value==='q'}));
    const ids=pick.filter(x=>!x.q).map(x=>x.id),qs=pick.filter(x=>x.q).map(x=>x.id);
    if(!pick.length){st.textContent='Välj minst en person.';return}
    ok.disabled=true;st.textContent='Sparar…';
    try{if(mode==='group'){const n=w.querySelector('#chgn').value.trim();if(!n){ok.disabled=false;st.textContent='Ge gruppen ett namn.';w.querySelector('#chgn').focus();return}
        const id=await rpc('chat_group_create',{p_team:CUR.id,p_name:n,p_users:ids,p_quiet:qs});chSheetClose();location.hash='#c-'+id}
      else{await rpc('chat_group_update',{p_conv:conv.id,p_add:ids,p_add_quiet:qs});chSheetClose();await chReloadConv()}}
    catch(x){ok.disabled=false;st.textContent=errMsg(x)}};
}

/* ---------- en konversation ---------- */
function chLeave(){if(CHV){clearInterval(CHV.poll);clearTimeout(CHV.rt);CHV=null}chSheetClose();document.documentElement.classList.remove('chon');removeEventListener('resize',chFit)}
async function chatConv(id){
  if(!CH||CH.team!==CUR.id||!CH.convs.some(c=>c.id===id)){root.innerHTML=header()+`<main class="g"><div class="wrap narrow"><p class="muted">Laddar…</p></div></main>`;bindHeader();
    try{await chLoad()}catch(e){NOTE='Kunde inte öppna chatten. '+errMsg(e);location.hash='#chatt';return}}
  if(location.hash!=='#c-'+id)return;
  const c=CH.convs.find(x=>x.id===id);if(!c){NOTE='Chatten finns inte längre, eller så har du inte tillgång till den.';location.hash='#chatt';return}
  chLeave();CHV={id,c,msgs:[],reply:null,edit:null,first:null,last:0,more:true};
  document.documentElement.classList.add('chon');
  const canImg=c.can_post&&chMgr();
  root.innerHTML=header()+`<main class="g chmain"><div class="chwrap">
    <div class="chtop"><a class="chback" href="#chatt" aria-label="Tillbaka till Chatt">${chSvg('back',24)}</a>${chIcon(c)}<div class="chtt"><b>${esc(chTitle(c))}</b><small>${esc(chSub(c))}</small></div>${c.kind==='group'?`<button type="button" class="chib" id="chinfo" aria-label="Om gruppen">${chSvg('more')}</button>`:''}</div>
    <div class="chmsgs" id="chmsgs" role="log" aria-live="polite" aria-label="Meddelanden"><p class="muted chload">Laddar…</p></div>
    ${c.can_post?`<div class="chcomp"><div class="chctx" id="chctx" hidden></div><div class="chcardp" id="chcardp" hidden></div><form class="chf" id="chf">${canImg?`<label class="chimgb" title="Skicka bild" aria-label="Skicka bild"><input type="file" id="chimg" accept="image/*" hidden>${chSvg('cam')}</label>`:''}<div class="mwrap chtw"><textarea id="chin" rows="1" maxlength="4000" placeholder="Skriv… # lägger in pass, övning m.m." aria-label="Skriv ett meddelande. Skriv # för att lägga in en övning, ett pass, en kombination eller en video."></textarea></div><button type="submit" class="chsend" aria-label="Skicka">${chSvg('send',22)}</button></form></div>`
      :`<p class="chro fine">${c.kind==='team'&&ROLE==='clubadmin'?'Du kan läsa lagchatten som klubbadmin men inte skriva i den.':c.kind==='group'&&!c.member?'Du är inte med i gruppen – du kan läsa och ta bort meddelanden som tränare.':'Du kan inte skriva här.'}</p>`}
  </div></main>`;
  bindHeader();chFit();addEventListener('resize',chFit);
  const box=$('#chmsgs');
  box.addEventListener('click',chMsgClick);
  box.addEventListener('scroll',()=>{if(box.scrollTop<60&&CHV&&CHV.more&&!CHV.loading)chOlder()},{passive:true});
  const inp=$('#chin');
  if(inp){mAttach(inp,'@',async()=>chMentionable(CHV&&CHV.c));hAttach(inp);
    const sendOn=()=>$('#chf').classList.toggle('has',!!inp.value.trim()||!!(CHV&&CHV.card));
    inp.addEventListener('input',()=>{chGrow(inp);sendOn()});CHV.sendOn=sendOn;
    inp.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&!MOB&&!e.isComposing){if([...inp.parentElement.querySelectorAll('.mpick')].some(pk=>!pk.hidden&&pk.querySelector('[data-k]')))return;e.preventDefault();chSend()}
      if(e.key==='Escape'&&CHV&&(CHV.reply||CHV.edit)){CHV.reply=null;if(CHV.edit){CHV.edit=null;inp.value=''}chCtx()}});
    $('#chf').onsubmit=e=>{e.preventDefault();chSend()};
    const fi=$('#chimg');if(fi)fi.onchange=()=>{const f=fi.files[0];fi.value='';if(f)chImage(f)}}
  const ib=$('#chinfo');if(ib)ib.onclick=()=>chGroupSheet();
  chRtStart();
  await chFetch();
  if(CHV&&CHV.id===id)CHV.poll=setInterval(()=>{if(document.visibilityState==='visible')chFetchNew(true)},20000);
}
/* chatten fyller skärmen under sidhuvudet; tangentbordet på mobilen krymper visualViewport */
function chFit(){const m=$('.chmain');if(!m)return;const h=document.querySelector('header.top'),top=h?h.getBoundingClientRect().bottom:0,vh=window.visualViewport?visualViewport.height:innerHeight;m.style.height=Math.max(320,vh-Math.max(0,top))+'px'}
if(window.visualViewport)visualViewport.addEventListener('resize',()=>{if(CHV){chFit();const b=$('#chmsgs');if(b&&CHV.atEnd)b.scrollTop=b.scrollHeight}});
function chGrow(t){t.style.height='auto';t.style.height=Math.min(160,t.scrollHeight)+'px'}
/* vem man kan @-nämna: de som läser konversationen */
function chMentionable(c){if(!c||!CH)return[];const P=CH.people;
  if(c.kind==='team')return P.filter(p=>p.role==='coach'||p.role==='player');
  if(c.kind==='rel')return P.filter(p=>p.role==='coach'||p.role==='relative');
  const ids=new Set((c.members||[]).map(m=>m.id));return P.filter(p=>ids.has(p.id))}
async function chFetch(){const V=CHV;if(!V)return;
  try{const L=await rpc('chat_messages_list',{p_conv:V.id});if(CHV!==V)return;V.msgs=L;V.more=L.length>=60;V.atEnd=true;chRender(true);chMarkRead()}
  catch(e){const b=$('#chmsgs');if(b)b.innerHTML=`<p class="empty">Kunde inte läsa meddelandena. ${esc(errMsg(e))}</p>`}}
async function chOlder(){const V=CHV;if(!V||!V.msgs.length)return;V.loading=true;const box=$('#chmsgs'),h0=box.scrollHeight;
  try{const L=await rpc('chat_messages_list',{p_conv:V.id,p_before:V.msgs[0].id});if(CHV!==V)return;V.more=L.length>=60;V.msgs=L.concat(V.msgs);chRender(false);box.scrollTop=box.scrollHeight-h0+box.scrollTop}
  catch(e){}finally{V.loading=false}}
/* nya meddelanden (och, vid ändringar, om-läsning av det som syns) */
async function chFetchNew(all){const V=CHV;if(!V)return;const box=$('#chmsgs');if(!box)return;
  const atEnd=box.scrollHeight-box.scrollTop-box.clientHeight<80;
  const after=all&&V.msgs.length?V.msgs[0].id-1:(V.msgs.length?V.msgs[V.msgs.length-1].id:null);
  try{const L=await rpc('chat_messages_list',after==null?{p_conv:V.id}:{p_conv:V.id,p_after:after});if(CHV!==V)return;
    const by=new Map(V.msgs.map(m=>[m.id,m]));let changed=false;
    for(const m of L){const o=by.get(m.id);if(!o||o.touched!==m.touched||o.body!==m.body||o.deleted!==m.deleted){by.set(m.id,m);changed=true}}
    if(all){const ids=new Set(L.map(m=>m.id));for(const m of V.msgs)if(m.id>after&&!ids.has(m.id)){by.delete(m.id);changed=true}}
    if(!changed)return;V.msgs=[...by.values()].sort((a,b)=>a.id-b.id);V.atEnd=atEnd;chRender(atEnd);if(atEnd)chMarkRead()}catch(e){}}
async function chMarkRead(){const V=CHV;if(!V)return;try{await rpc('chat_read',{p_conv:V.id});const c=CH&&CH.convs.find(x=>x.id===V.id);if(c){c.unread=0;c.mention=false}
  DATA.cnew=CH?CH.convs.reduce((n,x)=>n+(x.unread|0),0):0;chBadge()}catch(e){}}
async function chReloadConv(){const id=CHV&&CHV.id;if(!id)return;try{await chLoad();const c=CH.convs.find(x=>x.id===id);if(!c){NOTE='Du är inte längre med i gruppen.';location.hash='#chatt';return}CHV.c=c;const t=$('.chtt');if(t)t.innerHTML=`<b>${esc(chTitle(c))}</b><small>${esc(chSub(c))}</small>`;chFetchNew(true)}catch(e){}}

/* ---------- visa meddelanden ---------- */
const chDay=s=>{const d=new Date(s),n=new Date(),a=new Date(d),b=new Date(n);a.setHours(0,0,0,0);b.setHours(0,0,0,0);const x=Math.round((b-a)/864e5);return x===0?'Idag':x===1?'Igår':d.getDate()+' '+MON[d.getMonth()]+(d.getFullYear()!==n.getFullYear()?' '+d.getFullYear():'')};
const chTime=s=>new Date(s).toLocaleTimeString('sv-SE',{hour:'2-digit',minute:'2-digit'});
/* text: @-namn markerade och klickbara länkar (bara http/https) */
function chText(body,ms){let h=mBody(body,ms||[],'@');
  h=h.replace(/(^|[\s(>])(https?:\/\/[^\s<]+)/g,(m,pre,url)=>{let tail='';while(/[.,!?;:)\]]$/.test(url)&&url.length>8){tail=url.slice(-1)+tail;url=url.slice(0,-1)}return`${pre}<a href="${url}" target="_blank" rel="noopener nofollow ugc">${url}</a>${tail}`});
  return h.replace(/\n/g,'<br>')}
function chCard(k){if(!k)return'';
  if(!k.ok)return'<div class="chcard off">🔒 Delat innehåll som du inte kan se</div>';
  const href=k.k==='v'?'#v-'+k.id:k.k==='t'?'#t-'+encodeURIComponent(k.id):k.k==='x'?(xCanBank()?'#o-':'#to-')+k.id:'#p-'+k.id;
  const lab=k.k==='v'?(k.media==='image'?'Bild':'Video'):k.k==='t'?'Kombination':k.k==='x'?'Övning':'Träningspass';
  const sub=k.k==='x'?(k.cats||[]).slice(0,3).join(', '):k.k==='v'?[k.played_on?fmtDay(k.played_on):'',k.media==='image'?'':fmtDur(k.duration_s)].filter(Boolean).join(' · '):k.k==='t'?(k.call?'“'+k.call+'”':(k.type==='off'?'Anfall':'Försvar')):[k.day?fmtDay(k.day):'',k.start||'',k.place||''].filter(Boolean).join(' · ');
  const th=k.k==='v'?(k.yt?`<span class="chcth" data-yt="${esc(k.yt)}"></span>`:k.thumb?`<span class="chcth" data-thumb="${esc(k.thumb)}"></span>`:`<span class="chcth ico">${navIc('videor')}</span>`):`<span class="chcth ico">${navIc(k.k==='t'?'home':k.k==='x'?'ovningar':'traning')}</span>`;
  /* kombination som finns i laget: visa animationen (spelar av sig själv när den syns) */
  const tt=k.k==='t'&&(DATA.tactics||[]).find(x=>x.id===k.id);
  if(tt)return `<a class="chcard tac" href="${href}"><span class="chcth anim">${tacThumb(tt)}</span><span class="chct"><small>${lab}</small><b>${esc(k.title||tt.name||'')}</b>${sub?`<small>${esc(sub)}</small>`:''}</span></a>`;
  return `<a class="chcard" href="${href}">${th}<span class="chct"><small>${lab}</small><b>${esc(k.title||'')}</b>${sub?`<small>${esc(sub)}</small>`:''}</span></a>`}
function chMsgHTML(m,prev){const me=m.mine,d=m.deleted;
  if(m.sys)return `<div class="chsys" data-id="${m.id}">${esc(m.by?chWho(m.by,true):'Någon')} ${esc(m.body)}</div>`;
  const grp=prev&&!prev.sys&&prev.by&&m.by&&prev.by.id===m.by.id&&new Date(m.at)-new Date(prev.at)<5*60e3&&chDay(prev.at)===chDay(m.at);
  const who=m.by?chWho(m.by):'Borttagen användare';
  const rp=m.reply?`<button type="button" class="chq" data-goto="${m.reply.id}"><b>${esc(m.reply.by||'Borttagen användare')}</b><span>${m.reply.deleted?'<i>Meddelandet togs bort</i>':m.reply.body?esc(m.reply.body):m.reply.img?'📷 Bild':m.reply.card?'🔗 Delat innehåll':''}</span></button>`:'';
  const ti=`<span class="chti">${chTime(m.at)}${m.edited&&!d?' · ändrad':''}</span>`;
  const body=d?`<p class="chdel">${d==='coach'?'Borttaget av tränare':'Meddelandet togs bort'}${ti}</p>`
    :`${rp}${m.img?`<button type="button" class="chimgw" data-img="${esc(m.img)}" aria-label="Visa bilden större"${m.w&&m.h?` style="aspect-ratio:${m.w}/${m.h}"`:''}><img alt="Bild från ${esc(who)}" data-cimg="${esc(m.img)}"></button>`:''}${chCard(m.card)}${m.body?`<p class="chtx">${chText(m.body,m.mentions)}${ti}</p>`:`<div class="chti blk">${chTime(m.at)}</div>`}`;
  const rx=!d&&m.reactions&&m.reactions.length?`<div class="chrx">${m.reactions.map(r=>`<button type="button" class="chr" data-rx="${esc(r.e)}" aria-pressed="${!!r.mine}" aria-label="${esc(r.e)} ${r.n}">${esc(r.e)}${r.n>1?` <b>${r.n}</b>`:''}</button>`).join('')}</div>`:'';
  return `<div class="chm${me?' me':''}${grp?' grp':''}${d?' gone':''}${rx?' hasrx':''}" data-id="${m.id}" data-by="${esc(m.by&&m.by.id||'')}">${me?'':`<span class="chavs">${m.by?avHTML(m.by,'sm'):'<span class="av sm">?</span>'}</span>`}
    <div class="chb">${me||grp?'':`<div class="chn">${esc(who)}${chRoleTag(m.by)}</div>`}<div class="chrow2"><div class="chbub"${d?'':' data-bub'}>${body}</div>${d?'':`<button type="button" class="chmore" data-act aria-label="Fler val för meddelandet">${chSvg('more',18)}</button>`}</div>${rx}</div></div>`}
function chRender(toEnd){const V=CHV,box=$('#chmsgs');if(!V||!box)return;
  if(!V.msgs.length){box.innerHTML=`<div class="chempty"><p>${V.c.kind==='dm'?'Skriv något för att starta samtalet.':'Inga meddelanden än – säg hej!'}</p><p class="fine">Meddelanden sparas i 12 månader.</p></div>`;return}
  let h=V.more?'<p class="fine chtopn">Scrolla upp för äldre meddelanden</p>':'<p class="fine chtopn">Meddelanden sparas i 12 månader.</p>',day='';
  V.msgs.forEach((m,i)=>{const d=chDay(m.at);if(d!==day){day=d;h+=`<div class="chday"><span>${esc(d)}</span></div>`}h+=chMsgHTML(m,i?V.msgs[i-1]:null)});
  box.innerHTML=h;if(toEnd)box.scrollTop=box.scrollHeight;fillAv();vThumbs();chImgs()}
async function chImgs(){const els=[...document.querySelectorAll('[data-cimg]')];if(!els.length)return;const u=await chSigned(els.map(e=>e.dataset.cimg));
  const box=$('#chmsgs'),atEnd=box&&box.scrollHeight-box.scrollTop-box.clientHeight<80;
  els.forEach(e=>{const s=u[e.dataset.cimg];if(s&&!e.src){e.src=s;e.onload=()=>{if(atEnd&&box)box.scrollTop=box.scrollHeight}}})}

/* ---------- klick i meddelandelistan ---------- */
function chMsgClick(e){const V=CHV;if(!V)return;
  const q=e.target.closest('[data-goto]');if(q){const t=document.querySelector(`.chm[data-id="${q.dataset.goto}"]`);if(t){t.scrollIntoView({block:'center',behavior:'smooth'});t.classList.add('flash');setTimeout(()=>t.classList.remove('flash'),1400)}return}
  const im=e.target.closest('[data-img]');if(im){const s=CHURL[im.dataset.img];if(s)chLightbox(s.u);return}
  const r=e.target.closest('[data-rx]');if(r){const m=chMsgOf(r);if(m&&V.c.can_post)chReact(m,r.dataset.rx,r.getAttribute('aria-pressed')!=='true');return}
  const a=e.target.closest('[data-act]');if(a){const m=chMsgOf(a);if(m)chActions(m,a);return}
  const bb=e.target.closest('[data-bub]');if(bb&&!e.target.closest('a,button')&&!(getSelection&&String(getSelection()).length)){const m=chMsgOf(bb);if(m)chActions(m,bb)}}
const chMsgOf=el=>{const w=el.closest('.chm');return w&&CHV?CHV.msgs.find(x=>x.id===+w.dataset.id):null};
function chLightbox(u){const w=document.createElement('div');w.className='chlb';w.innerHTML=`<img src="${esc(u)}" alt=""><button type="button" class="chsx" aria-label="Stäng">✕</button>`;
  w.onclick=()=>w.remove();document.body.appendChild(w)}
function chActions(m,anchor){const V=CHV,c=V.c,canR=c.can_post,canRep=!m.mine&&!m.sys,canBlk=canRep&&m.by&&m.by.id;
  const w=chSheet('Meddelande',`${canR?`<div class="chemo">${CHE.map(x=>`<button type="button" data-e="${x}" aria-label="Reagera med ${x}">${x}</button>`).join('')}</div>`:''}
    <div class="chact">${canR?'<button type="button" data-a="reply">↩︎ Svara</button>':''}${chFeedOk(m)?'<button type="button" data-a="feed">＋ Lägg i flödet</button>':''}${m.body?'<button type="button" data-a="copy">⧉ Kopiera text</button>':''}${m.can_edit?'<button type="button" data-a="edit">✎ Redigera</button>':''}${m.can_delete?`<button type="button" data-a="del" class="dng">🗑 ${m.mine?'Ta bort':'Ta bort (som tränare)'}</button>`:''}${canRep?'<button type="button" data-a="rep" class="dng">⚑ Anmäl till tränarna</button>':''}${canBlk?`<button type="button" data-a="blk" class="dng">⊘ Blockera ${esc(m.by.first_name||'personen')}</button>`:''}</div><p class="status" id="chast" role="status"></p>`);
  w.querySelector('.chsp').classList.add('small');
  w.addEventListener('click',async e=>{const st=w.querySelector('#chast');
    const em=e.target.closest('[data-e]');if(em){chSheetClose();const mine=(m.reactions||[]).find(r=>r.e===em.dataset.e&&r.mine);chReact(m,em.dataset.e,!mine);return}
    const b=e.target.closest('[data-a]');if(!b)return;const a=b.dataset.a;
    if(a==='feed'){st.textContent='Hämtar bilden…';try{await chToFeed(m)}catch(x){st.textContent='Kunde inte hämta bilden – försök igen.'}return}
    if(a==='reply'){chSheetClose();V.edit=null;V.reply=m;chCtx();$('#chin').focus();return}
    if(a==='copy'){try{await navigator.clipboard.writeText(m.body);st.textContent='Kopierat.'}catch(x){st.textContent='Kunde inte kopiera.'}return}
    if(a==='edit'){chSheetClose();V.reply=null;V.edit=m;const i=$('#chin');i.value=m.body;chGrow(i);chCtx();i.focus();return}
    if(a==='del'){if(!b.dataset.c){b.dataset.c=1;b.textContent='Säker? Klicka igen';return}st.textContent='Tar bort…';
      try{const p=await rpc('chat_delete',{p_id:m.id});if(p)try{await SB.storage.from('chat').remove([p]);await rpc('chat_orphans_done',{p_paths:[p]})}catch(x){}chSheetClose();chFetchNew(true)}catch(x){st.textContent=errMsg(x)}return}
    if(a==='blk'){ugcBlock(b,st,m.by,()=>chFetch());return}
    if(a==='rep'){if(!b.dataset.c){b.dataset.c=1;b.textContent='Skicka anmälan till lagets tränare?';return}st.textContent='Skickar…';
      try{await rpc('chat_report',{p_id:m.id});st.textContent='Tack – tränarna har fått meddelandet och tittar på det.';b.remove()}catch(x){st.textContent=errMsg(x)}}});
}
async function chReact(m,e,on){try{await rpc('chat_react',{p_id:m.id,p_emoji:e,p_on:on});chFetchNew(true)}catch(x){const s=$('#chst');if(s)s.textContent=errMsg(x)}}
function chCtx(){const V=CHV,x=$('#chctx');if(V&&V.sendOn)V.sendOn();if(!x||!V)return;const r=V.reply,ed=V.edit;
  if(!r&&!ed){x.hidden=true;x.innerHTML='';return}x.hidden=false;
  x.innerHTML=`<div><b>${ed?'Redigerar meddelandet':'Svarar '+esc(r.by?chWho(r.by,true):'')}</b><span>${esc(((ed||r).body||((ed||r).img?'📷 Bild':'🔗 Delat innehåll')).slice(0,120))}</span></div><button type="button" aria-label="Avbryt">✕</button>`;
  x.querySelector('button').onclick=()=>{if(V.edit)$('#chin').value='';V.reply=null;V.edit=null;chCtx()}}

/* ---------- # i chattfältet: lägg in en övning, ett pass, en kombination eller en video som kort ---------- */
const CHK={t:['Kombination','home'],x:['Övning','ovningar'],p:['Pass','traning'],v:['Video','videor']};
async function chHashItems(c){
  const rel=ROLE==='relative'||!!c&&(c.kind==='rel'||(c.members||[]).some(m=>m.role==='relative'));const jobs=[];
  if(!VD||VD.team!==CUR.id)jobs.push(vLoad().catch(()=>{}));
  if(!rel){if(!trReady())jobs.push(trLoad().catch(()=>{}));if(xCanBank()&&(!XB||XB.team!==CUR.id))jobs.push(xLoad().catch(()=>{}))}
  await Promise.all(jobs);const out=[];
  if(!rel){
    DATA.tactics.filter(t=>!t.draft).forEach(t=>out.push({k:'t',id:t.id,title:t.name,sub:t.call?'“'+t.call+'”':t.type==='off'?'Anfall':'Försvar'}));
    if(xCanBank()&&XB&&XB.team===CUR.id)XB.exercises.filter(e=>!e.draft).forEach(e=>out.push({k:'x',id:e.id,title:e.name,sub:((e.data&&e.data.cats)||[]).slice(0,2).join(', ')}));
    if(trReady())TR.sessions.filter(s=>!s.template&&s.day&&(s.published||trMgr())).sort((a,b)=>String(b.day).localeCompare(String(a.day))).forEach(s=>out.push({k:'p',id:s.id,title:s.title||'Träningspass',sub:[fmtDay(s.day),s.start||''].filter(Boolean).join(' · ')}))}
  if(VD&&VD.team===CUR.id)VD.videos.filter(v=>v.status==='ready'&&(!rel||v.public)).forEach(v=>out.push({k:'v',id:v.id,title:v.title,sub:vMeta(v),img:isImg(v)}));
  return out}
function chCardSet(x){const V=CHV;if(!V)return;V.card=x||null;const el=$('#chcardp');if(!el)return;
  el.hidden=!x;el.innerHTML=x?`<span class="hpic">${navIc(CHK[x.k][1])}</span><span class="hpt"><small>Läggs in i meddelandet · ${esc(x.img?'Bild':CHK[x.k][0])}</small><b>${esc(x.title)}</b></span><button type="button" class="chib" aria-label="Ta bort ${esc(x.title)} från meddelandet">✕</button>`:'';
  if(x)el.querySelector('button').onclick=()=>{chCardSet(null);const i=$('#chin');if(i)i.focus()};
  if(V.sendOn)V.sendOn()}
function hAttach(inp){if(!inp||inp._h)return;const H=inp._h={list:[],i:0,at:-1,q:''};const host=inp.parentElement;
  const box=document.createElement('div');box.className='mpick hpick';box.hidden=true;box.setAttribute('role','listbox');box.setAttribute('aria-label','Lägg in en övning, ett pass, en kombination eller en video');host.appendChild(box);
  const close=()=>{box.hidden=true;H.list=[];H.at=-1};
  const draw=()=>{box.innerHTML=H.list.length?H.list.map((x,k)=>`<button type="button" role="option" data-k="${k}" aria-selected="${k===H.i}"${k===H.i?' class="on"':''} tabindex="-1"><span class="hpic">${navIc(CHK[x.k][1])}</span><span class="hpt"><b>${esc(x.title)}</b><small>${esc(x.img?'Bild':CHK[x.k][0])}${x.sub?' · '+esc(x.sub):''}</small></span></button>`).join('')
      :`<p class="hpe">${H.q?'Inget som matchar “'+esc(H.q)+'”.':'Sök på namnet – övningar, pass, kombinationer och media.'}</p>`;box.hidden=false};
  const pick=k=>{const x=H.list[k];if(!x)return;const v=inp.value,c=inp.selectionStart||H.at;inp.value=v.slice(0,H.at)+v.slice(c).replace(/^ /,'');inp.setSelectionRange(H.at,H.at);close();chCardSet(x);inp.dispatchEvent(new Event('input'));inp.focus()};
  const upd=async()=>{const v=inp.value,c=inp.selectionStart||0,b=v.slice(0,c),a=b.lastIndexOf('#');
    if(a<0||(a>0&&!/\s/.test(b[a-1]))){close();return}const q=b.slice(a+1);if(q.length>40||/\n/.test(q)){close();return}
    let L;try{L=await chHashItems(CHV&&CHV.c)}catch(e){close();return}if(inp.value!==v||!document.body.contains(inp))return;
    const ql=q.toLowerCase().trim(),sc=x=>{const t=String(x.title||'').toLowerCase();return!ql?1:t.startsWith(ql)?4:t.split(/\s+/).some(w=>w.startsWith(ql))?3:t.includes(ql)?2:String(x.sub||'').toLowerCase().includes(ql)?1:0};
    H.list=L.map(x=>[x,sc(x)]).filter(z=>z[1]>0).sort((p,r)=>r[1]-p[1]).slice(0,8).map(z=>z[0]);H.at=a;H.q=q.trim();H.i=0;draw()};
  inp.addEventListener('input',upd);inp.addEventListener('click',upd);
  inp.addEventListener('keydown',e=>{if(box.hidden)return;if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close();return}if(!H.list.length)return;
    if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();H.i=(H.i+(e.key==='ArrowDown'?1:-1)+H.list.length)%H.list.length;draw()}
    else if(e.key==='Enter'||e.key==='Tab'){e.preventDefault();e.stopPropagation();pick(H.i)}});
  inp.addEventListener('blur',()=>setTimeout(()=>{if(document.activeElement!==inp)close()},150));
  box.addEventListener('mousedown',e=>e.preventDefault());box.addEventListener('click',e=>{const b=e.target.closest('[data-k]');if(b)pick(+b.dataset.k)})}

/* ---------- skicka ---------- */
async function chSend(extra){const V=CHV,inp=$('#chin');if(!V||!inp||V.sending)return;const body=inp.value.trim();
  if(!body&&!extra&&!(V.card&&!V.edit))return;V.sending=true;const btn=$('.chsend');if(btn)btn.disabled=true;
  try{
    if(V.edit){await rpc('chat_edit',{p_id:V.edit.id,p_body:body});V.edit=null}
    else{const ms=mCollect(inp);const mid=await rpc('chat_send',{p_conv:V.id,p_body:body,p_reply:V.reply?V.reply.id:null,p_mentions:ms.length?ms:null,...(V.card&&!extra?{p_card:{k:V.card.k,id:V.card.id}}:{}),...(extra||{})});V.reply=null;if(!extra)chCardSet(null);pushSend('chat',mid)}
    inp.value='';mReset(inp);chGrow(inp);chCtx();await chFetchNew(false);const b=$('#chmsgs');if(b)b.scrollTop=b.scrollHeight;return true}
  catch(x){chToast(errMsg(x));return false}finally{V.sending=false;if(btn)btn.disabled=false}}
/* egen bild i chatten -> uppladdningssidan för flödet, med bilden redan vald (och texten som beskrivning) */
const chFeedOk=m=>!!(m&&m.mine&&m.img&&ROLE&&ROLE!=='relative'&&!(VD&&CUR&&VD.team===CUR.id&&VD.can_upload===false));
async function chToFeed(m){const u=(await chSigned([m.img]))[m.img];if(!u)throw new Error('no_url');
  const r=await fetch(u);if(!r.ok)throw new Error('fetch');const b=await r.blob();
  const f=new File([b],'Bild från chatten.jpg',{type:b.type||'image/jpeg',lastModified:m.at?new Date(m.at).getTime():Date.now()});
  chSheetClose();UPICK={files:[f],extra:m.body?{description:m.body.slice(0,2000)}:{}};UFROM=location.hash;location.hash='#videor-ny'}
function chToastFeed(m){const c=$('.chcomp');if(!c||!chFeedOk(m))return;chToast('Bilden är skickad.');const s=c.querySelector('.chtoast');if(!s)return;
  s.classList.add('ok');const b=document.createElement('button');b.type='button';b.className='btn sm';b.textContent='Lägg även i flödet';
  b.onclick=async()=>{b.disabled=true;b.textContent='Hämtar…';try{await chToFeed(m)}catch(x){b.disabled=false;b.textContent='Lägg även i flödet';chToast('Kunde inte hämta bilden – försök igen.')}};
  s.append(' ',b);clearTimeout(chToast.t);chToast.t=setTimeout(()=>s.remove(),10000)}
function chToast(t){const c=$('.chcomp')||$('#chl');if(!c)return;let s=c.querySelector('.chtoast');if(!s){s=document.createElement('p');s.className='chtoast';s.setAttribute('role','alert');c.prepend(s)}s.textContent=t;clearTimeout(chToast.t);chToast.t=setTimeout(()=>s.remove(),5000)}
async function chImage(file){const V=CHV;if(!V)return;if(!isImgFile(file)){chToast('Välj en bild (JPG, PNG eller HEIC).');return}
  const lab=$('.chimgb');if(lab)lab.classList.add('busy');chToast('Laddar upp bilden…');
  try{const{blob,w,h}=await imgCompress(file);
    const rnd=Array.from(crypto.getRandomValues(new Uint8Array(9)),b=>b.toString(36).padStart(2,'0')).join('').slice(0,16);
    const path=`${CUR.id}/${V.id}/${ME.profile.id}/${rnd}.jpg`;
    const{error}=await SB.storage.from('chat').upload(path,blob,{contentType:'image/jpeg'});if(error)throw error;
    const ok=await chSend({p_image:path,p_w:w,p_h:h});const t=$('.chtoast');if(t)t.remove();if(ok)chToastFeed({img:path,mine:true,at:new Date().toISOString(),body:''})}
  catch(x){chToast(x&&x.code?errMsg(x):'Bilden kunde inte skickas – försök igen.')}finally{if(lab)lab.classList.remove('busy')}}

/* ---------- gruppinfo: namn, medlemmar, lämna/stäng ---------- */
function chGroupSheet(){const V=CHV,c=V.c,me=ME.profile.id,mgr=chMgr(),boss=mgr||(c.created_by===me&&c.member);
  const All=c.members||[],M=All.filter(p=>!p.quiet),Q=All.filter(p=>p.quiet);
  const pRow=p=>`<div class="chp">${avHTML(p,'sm')}<span><b>${esc(chWho(p))}</b><small>${p.id===c.created_by?'Skapade gruppen':''}</small></span>${boss&&p.id!==me?`<button type="button" class="btn sm" data-qt="${esc(p.id)}" data-q="${p.quiet?'':'1'}">${p.quiet?'Gör till medlem':'Utan notiser'}</button><button type="button" class="btn sm" data-rm="${esc(p.id)}">Ta bort</button>`:''}</div>`;
  const w=chSheet('Om gruppen',`${boss?`<label class="f" for="chrn">Namn</label><div class="lrow"><input type="text" id="chrn" maxlength="60" value="${esc(c.name||'')}"><button class="btn sm" id="chrns">Spara</button></div>`:`<p><b>${esc(c.name||'')}</b></p>`}
    ${c.quiet?'<p class="fine chqh">Du kan läsa och skriva här, men du är inte medlem och får inga notiser från gruppen.</p>':''}<h3 class="chh">Medlemmar (${M.length})</h3><div class="chpl">${M.map(pRow).join('')}</div>${Q.length?`<h3 class="chh">Läser och skriver utan notiser (${Q.length})</h3><div class="chpl">${Q.map(pRow).join('')}</div>`:''}
    <div class="lrow chsfoot">${boss&&c.can_post?'<button class="btn sm" id="chadd">+ Lägg till</button>':''}${c.member?`<button class="btn sm" id="chlv">${c.quiet?'Lämna chatten':'Lämna gruppen'}</button>`:''}${mgr||c.created_by===me?'<button class="btn sm danger" id="chcl">Stäng gruppen</button>':''}</div><p class="status" id="chgst" role="status"></p>`);
  const st=w.querySelector('#chgst');
  const go=async(f,done)=>{st.textContent='Sparar…';try{await f();if(done)done();else{chSheetClose();await chReloadConv()}}catch(x){st.textContent=errMsg(x)}};
  const rs=w.querySelector('#chrns');if(rs)rs.onclick=()=>go(()=>rpc('chat_group_update',{p_conv:c.id,p_name:w.querySelector('#chrn').value}));
  w.querySelectorAll('[data-rm]').forEach(b=>b.onclick=()=>{if(!b.dataset.c){b.dataset.c=1;b.textContent='Säker?';return}go(()=>rpc('chat_group_update',{p_conv:c.id,p_remove:[b.dataset.rm]}))});
  w.querySelectorAll('[data-qt]').forEach(b=>b.onclick=()=>go(()=>rpc('chat_group_update',b.dataset.q?{p_conv:c.id,p_add_quiet:[b.dataset.qt]}:{p_conv:c.id,p_add:[b.dataset.qt]})));
  const ad=w.querySelector('#chadd');if(ad)ad.onclick=()=>{chSheetClose();chPeopleSheet('add',c)};
  const lv=w.querySelector('#chlv');if(lv)lv.onclick=()=>{if(!lv.dataset.c){lv.dataset.c=1;lv.textContent='Säker? Klicka igen';return}
    go(()=>rpc('chat_group_update',{p_conv:c.id,p_remove:[me]}),()=>{chSheetClose();CH=null;NOTE='Du har lämnat gruppen.';location.hash='#chatt'})};
  const cl=w.querySelector('#chcl');if(cl)cl.onclick=()=>{if(!cl.dataset.c){cl.dataset.c=1;cl.textContent='Säker? Alla meddelanden försvinner';return}
    go(()=>rpc('chat_group_close',{p_conv:c.id}),()=>{chSheetClose();CH=null;NOTE='Gruppen är stängd.';location.hash='#chatt'})};
}

/* ---------- dela video/kombination/pass i en chatt ---------- */
document.addEventListener('click',e=>{const b=e.target.closest('[data-share]');if(!b)return;e.preventDefault();const[k,...r]=b.dataset.share.split(':');chShare(k,r.join(':'),b.dataset.pub==='1')});
async function chShare(k,id,pub){if(!ME||!CUR)return;
  const w=chSheet('Dela i chatt','<p class="muted">Laddar chattar…</p>');
  try{await chLoad()}catch(x){w.querySelector('.chsb').textContent='Kunde inte läsa chattarna. '+errMsg(x);return}
  const L=CH.convs.filter(c=>c.can_post&&(c.kind!=='group'&&c.kind!=='dm'||c.member));
  const relOk=c=>c.kind==='rel'||(c.members||[]).some(m=>m.role==='relative');
  const okFor=c=>!relOk(c)||(k==='v'&&pub);
  w.querySelector('.chsb').innerHTML=`<label class="f" for="chsht">Meddelande (valfritt)</label><input type="text" id="chsht" maxlength="500" placeholder="t.ex. Kolla på det här före träningen">
    <div class="chpl">${L.map(c=>`<div class="chp">${chIcon(c)}<span><b>${esc(chTitle(c))}</b><small>${okFor(c)?esc(chSub(c)):'Bara publika videor och bilder kan delas där anhöriga är med'}</small></span><button type="button" class="btn sm${okFor(c)?' pri':''}" data-to="${esc(c.id)}"${okFor(c)?'':' disabled'}>Dela</button></div>`).join('')||'<p class="muted">Du har ingen chatt att dela i.</p>'}</div><p class="status" id="chshst" role="status"></p>`;
  fillAv();
  w.querySelector('.chsb').addEventListener('click',async e=>{const b=e.target.closest('[data-to]');if(!b)return;const st=w.querySelector('#chshst');b.disabled=true;st.textContent='Delar…';
    try{const mid=await rpc('chat_send',{p_conv:b.dataset.to,p_body:w.querySelector('#chsht').value.trim(),p_card:{k,id}});pushSend('chat',mid);chSheetClose();location.hash='#c-'+b.dataset.to}
    catch(x){b.disabled=false;st.textContent=errMsg(x)}});
}
const chShareBtn=(k,id,pub,cls='btn')=>ME&&CUR&&['coach','clubadmin','player','relative'].includes(ROLE)?`<button type="button" class="${cls}" data-share="${k}:${esc(id)}"${pub?' data-pub="1"':''}>💬 Dela i chatt</button>`:'';
