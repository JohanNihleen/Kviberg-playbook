/* ---------- konton, lag och inloggning ---------- */
const SB_JS='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/+esm';
let SB=null,ME=null,CUR=null,ROLE=null,CODE=(()=>{try{const c=JSON.parse(ss.get('kv-code')||'null');return c&&c.n&&c.p?c:null}catch(e){return null}})(),NOTE='';
const GS={m:'in',msg:'',ok:'',email:'',join:null};
let RELPICK=null;
const canEdit=()=>ROLE==='coach';
const canManage=()=>ROLE==='coach'||ROLE==='clubadmin';
const isAdminAny=()=>!!(ME&&ME.admin_clubs&&ME.admin_clubs.length);
const POS=['LW','LB','CB','RB','RW','LP','GK'];
const ROLEN={coach:'Tränare',player:'Spelare',clubadmin:'Klubbadmin',view:'Läsläge',relative:'Anhörig'};
const HERE=()=>NATIVE?WEB_URL:location.origin+location.pathname;
/* släpp in en väntande spelare och mejla hen om det (member-notify, en gång per medlemskap) */
async function memberApprove(team,user){
  await rpc('member_set',{p_team:team,p_user:user,p_status:'active'});
  try{const r=await fetch(SB_BASE+'/functions/v1/member-notify',{method:'POST',headers:{'Content-Type':'application/json',apikey:SB_KEY,Authorization:'Bearer '+await token()},body:JSON.stringify({team,user})});return r.ok}catch(e){return false}
}
const mailTxt=ok=>ok?' Ett mejl om det har skickats till personen.':'';
const kidsTxt=k=>(k||[]).map(x=>fullName(x)).join(', ');
/* inbjudningskoden: sparad i webbläsaren, annars direkt ur adressen (?join=) */
const joinTok=()=>ls.get('kv-join')||new URLSearchParams(location.search).get('join')||null;
const joinDone=()=>{ls.del('kv-join');GS.join=null;if(/[?&]join=/.test(location.search))history.replaceState(null,'',location.pathname+location.hash)};
const fullName=p=>((p.first_name||'')+' '+(p.last_name||'')).trim()||'Namnlös';
const fmtDate=s=>{try{return new Date(s).toLocaleDateString('sv-SE',{day:'numeric',month:'short'})}catch(e){return''}};
async function token(){if(!SB)return null;try{const{data}=await SB.auth.getSession();return data.session?data.session.access_token:null}catch(e){return null}}

/* föreningens färg och logga styr hela appens färgsättning */
let TEAM={name:'e-Playbook',team:'',logo:'',c:'#c8102e'};
function applyTeam(t){
  const c=(t&&/^#[0-9a-f]{6}$/i.test(t.color||'')?t.color:'#c8102e');
  TEAM={name:t?t.club_name:'e-Playbook',team:t?t.name:'',logo:(t&&t.logo_url)||'',c};
  const r=document.documentElement.style,n=parseInt(c.slice(1),16),L=[n>>16,n>>8&255,n&255].map(v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4}),Y=.2126*L[0]+.7152*L[1]+.0722*L[2];
  r.setProperty('--red',c);r.setProperty('--on',Y>.4?'#141414':'#fff');
  {let m=document.querySelector('meta[name=theme-color]');if(!m){m=document.createElement('meta');m.name='theme-color';document.head.appendChild(m)}m.content=document.documentElement.dataset.design==='match'?(isDark()?'#0e0e0e':'#f4f2ee'):c}
  if(c.toLowerCase()==='#c8102e')r.removeProperty('--redt');else r.setProperty('--redt',`light-dark(color-mix(in srgb,${c} ${Y>.4?45:80}%,#000),color-mix(in srgb,${c} 65%,#fff))`);
  const fi=document.querySelector('link[rel=icon]');if(fi)fi.href=TEAM.logo||'logo.png';
  document.title=(t?t.club_name+' · '+t.name+' – ':'')+'e-Playbook';
}
applyTeam(null);
/* ljust/mörkt läge: 'light', 'dark' eller auto (följer telefonen). Sparas per enhet. */
function isDark(){const t=document.documentElement.dataset.theme;return t?t==='dark':matchMedia('(prefers-color-scheme: dark)').matches}
const THEME=()=>document.documentElement.dataset.theme||'auto';
function setTheme(t){const r=document.documentElement;if(t==='light'||t==='dark')r.dataset.theme=t;else delete r.dataset.theme;try{localStorage.setItem('kv-theme',t==='light'||t==='dark'?t:'auto')}catch(e){}applyTeam(CUR&&CUR.club_name?CUR:null)}
try{matchMedia('(prefers-color-scheme: dark)').addEventListener('change',()=>{if(THEME()==='auto')applyTeam(CUR&&CUR.club_name?CUR:null)})}catch(e){}
/* design: Klassisk eller Matchdag (sparas per enhet, väljs under Min profil). Planen ritas alltid likadant. */
const DESIGN=()=>document.documentElement.dataset.design==='match'?'match':'classic';
function setDesign(d){const r=document.documentElement;if(d==='match')r.dataset.design='match';else delete r.dataset.design;try{localStorage.setItem('kv-design',d==='match'?'match':'classic')}catch(e){}applyTeam(CUR&&CUR.club_name?CUR:null)}
function designPick(){const o=(v,t,s)=>`<label class="dsgo"><input type="radio" name="dsg" value="${v}"${DESIGN()===v?' checked':''}><span class="dsgp ${v}" aria-hidden="true"><i></i><i></i><i></i></span><b>${t}</b><small>${s}</small></label>`;
  return `<section class="panel"><h3>Utseende</h3><p class="fine">Välj hur appen ser ut på den här enheten. Planen i kombinationer och övningar ser alltid likadan ut.</p><div class="dsg" role="radiogroup" aria-label="Design">${o('classic','Klassisk','Röd topp och klassiska rubriker')}${o('match','Matchdag','Ljus grund, sportrubriker och svävande meny')}</div><h4 class="thh" id="thh">Ljust eller mörkt</h4><div class="thseg" role="radiogroup" aria-labelledby="thh">${[['light','Ljust','<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4L6 18M18 6l1.4-1.4"/>'],['dark','Mörkt','<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>'],['auto','Auto','<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>']].map(([v,t,ic])=>`<label><input type="radio" name="thm" value="${v}"${THEME()===v?' checked':''}><svg viewBox="0 0 24 24" aria-hidden="true">${ic}</svg>${t}</label>`).join('')}</div><p class="fine">Auto följer inställningen i telefonen eller datorn.</p><div class="status" id="dsgst"></div></section>`}

/* profilbilder: privat bucket, signerade länkar cachas en stund */
const AV={};
function avHTML(p,cls=''){const ini=esc(((p.first_name||'?')[0]+((p.last_name||'')[0]||'')).toUpperCase());const a=p.avatar_path,u=a&&AV[a]&&AV[a].u;
  return `<span class="av ${cls}"${a?` data-av="${esc(a)}"`:''} aria-hidden="true">${u?`<img src="${esc(u)}" alt="">`:ini}</span>`}
async function fillAv(){const els=[...document.querySelectorAll('[data-av]')];if(!els.length||!SB)return;
  const now=Date.now(),need=[...new Set(els.map(e=>e.dataset.av).filter(p=>!AV[p]||now-AV[p].at>50*60e3))];
  if(need.length){try{const{data}=await SB.storage.from('avatars').createSignedUrls(need,3600);(data||[]).forEach(d=>{if(d.signedUrl)AV[d.path]={u:d.signedUrl,at:now}})}catch(e){}}
  els.forEach(e=>{const a=AV[e.dataset.av];if(a&&!e.querySelector('img'))e.innerHTML=`<img src="${esc(a.u)}" alt="">`})}
async function squareJpeg(file,S=256){const img=await createImageBitmap(file).catch(()=>null);if(!img)throw new Error('Bilden gick inte att läsa – prova en JPG eller PNG.');
  const c=document.createElement('canvas');c.width=c.height=S;const s=Math.min(img.width,img.height);
  c.getContext('2d').drawImage(img,(img.width-s)/2,(img.height-s)/2,s,s,0,0,S,S);
  return await new Promise((ok,no)=>c.toBlob(b=>b?ok(b):no(new Error('Bilden gick inte att spara.')),'image/jpeg',.85))}

/* ---------- sidhuvud ---------- */
function navItems(){
  if(!ME)return ROLE?[['start','#','Nyheter'],['traning','#traning','Träning'],['home','#kombinationer','Kombinationer']]:[];const it=[];
  if(ROLE==='relative')return[['chatt','#chatt','Chatt',DATA.cnew||0,'olästa meddelanden'],['feed','#feed','Feed',DATA.vnew||0,'nytt i flödet'],['videor','#videor','Media']];
  if(ROLE)it.push(['start','#','Nyheter',DATA.mnew||0,'nya taggningar'],['chatt','#chatt','Chatt',DATA.cnew||0,'olästa meddelanden'],['feed','#feed','Feed',DATA.vnew||0,'nytt i flödet'],['traning','#traning','Träning',DATA.tnew||0,'nya pass'],['home','#kombinationer','Kombinationer']);
  if(canManage())it.push(['ovningar','#ovningar','Övningsbank']);
  if(ROLE)it.push(['videor','#videor','Media',DATA.vnew||0,'nytt i Media']);
  return it}
/* ikoner för menyn (syns i bottenmenyn på mobil) */
const NAVI={start:'<path d="M4 5h13v14H6a2 2 0 0 1-2-2z"/><path d="M17 9h3v8a2 2 0 0 1-2 2"/><path d="M8 9h5M8 13h5M8 17h3"/>',
  chatt:'<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/>',
  feed:'<circle cx="12" cy="12" r="9.5"/><path d="M10 8.3v7.4l6-3.7z" fill="currentColor"/>',
  traning:'<circle cx="12" cy="14" r="7"/><path d="M12 10.5V14l2.2 2.2M10 3h4M12 3v4"/>',
  videor:'<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M10 9.3v5.4l4.6-2.7z" fill="currentColor"/>',
  home:'<circle cx="6" cy="18" r="2.2"/><path d="M8 16l8-8M12 8h4v4M15 16.5l3.5 3.5M18.5 16.5L15 20"/>',
  ovningar:'<path d="M5 4.5A1.5 1.5 0 0 1 6.5 3H19v15H6.5A1.5 1.5 0 0 0 5 19.5z"/><path d="M5 19.5A1.5 1.5 0 0 0 6.5 21H19M9 7.5h6"/>',
  mer:'<path d="M4 6.5h16M4 12h16M4 17.5h16"/>'};
const navIc=k=>`<svg class="nic" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${NAVI[k]||''}</svg>`;
/* huvudmenyn: överst på dator; på mobil en bottenmeny (ikon + text) med Feed i mitten. Träning, Kombinationer och
   Övningsbank samlas på mobil under Träning (undermeny: Pass, Kombinationer, Övningsbank) */
const NAVG=['traning','home','ovningar'];
function navHTML(it,cur){
  const A=([k,h,l,b,bl],cls='')=>`<a href="${h}" data-nav="${k}"${cls?` class="${cls}"`:''}${k===cur?' aria-current="page"':''}>${navIc(k)}<span class="nl">${esc(l)}</span>${b?`<span class="bdg" aria-label="${b} ${bl}">${b}</span>`:''}</a>`;
  const grp=it.filter(x=>NAVG.includes(x[0]));const U=[];
  for(const x of it){
    if(!NAVG.includes(x[0])||grp.length<2){U.push({k:x[0],h:A(x,x[0]==='feed'?'tfeed':'')});continue}
    if(x!==grp[0])continue;
    const on=grp.some(g=>g[0]===cur);
    U.push({k:'grp',h:grp.map(g=>A(g,'nx')).join('')+`<details class="am tmore"><summary${on?' aria-current="page"':''} aria-label="Träning: ${esc(grp.map(g=>g[0]==='traning'?'Pass':g[2]).join(', '))}">${navIc('traning')}<span class="nl">Träning</span></summary><div class="amenu tmm">${grp.map(([k,h,l])=>`<a href="${h}" data-navm="${k}"${k===cur?' aria-current="page"':''}>${navIc(k)}<span>${esc(k==='traning'?'Pass':l)}</span></a>`).join('')}</div></details>`})}
  const fi=U.findIndex(u=>u.k==='feed');
  if(fi<0)return `<nav class="tnav" aria-label="Huvudmeny"><div class="wrap">${U.map(u=>u.h).join('')}</div></nav>`;
  const L=U.slice(0,fi),R=U.slice(fi+1);
  return `<nav class="tnav hasfeed" aria-label="Huvudmeny"><div class="wrap"><span class="tg" style="--n:${L.length}">${L.map(u=>u.h).join('')}</span>${U[fi].h}<span class="tg" style="--n:${R.length}">${R.map(u=>u.h).join('')}</span></div></nav>`}
/* undermenyns knapp visar summan av det nya i det som ligger under den, och menyn visar varje siffra */
function navMore(){const s=document.querySelector('.tnav .tmore summary');if(!s)return;let n=0;
  document.querySelectorAll('.tnav a.nx').forEach(a=>{const b=a.querySelector('.bdg'),m=document.querySelector(`.tmm a[data-navm="${a.dataset.nav}"]`);let mb=m&&m.querySelector('.bdg');
    if(b){n+=parseInt(b.textContent)||0;if(m){if(!mb){mb=document.createElement('span');mb.className='bdg';m.appendChild(mb)}mb.textContent=b.textContent}}else if(mb)mb.remove()});
  let sb=s.querySelector('.bdg');if(!n){if(sb)sb.remove();return}
  if(!sb){sb=document.createElement('span');sb.className='bdg';sb.setAttribute('aria-hidden','true');s.appendChild(sb)}sb.textContent=n>99?'99+':n}
/* administration ligger i kontomenyn */
/* användargenererat innehåll (Apple 1.2 / Google UGC): anmäl och blockera, bekräfta med andra klicket */
const TERMS=false; /* slå på när användarvillkoren är granskade och publicerade på /villkor */
async function ugcBlock(b,st,p,done){if(!p||!p.id)return;if(!b.dataset.c){b.dataset.c=1;b.textContent=`Blockera ${p.first_name||'personen'}? Klicka igen`;return}
  st.textContent='Blockerar…';try{await rpc('user_block',{p_user:p.id});b.remove();if(done)await done();st.textContent=`${p.first_name||'Personen'} är blockerad. Du ser inte längre deras meddelanden och kommentarer, och ni kan inte skriva privat till varandra. Ångra under Min profil.`}catch(x){st.textContent=errMsg(x)}}
async function ugcReport(b,st,kind,id){if(!b.dataset.c){b.dataset.c=1;b.textContent='Skicka anmälan till lagets tränare?';return}
  st.textContent='Skickar…';try{await rpc('content_report',{p_kind:kind,p_id:String(id)});b.remove();st.textContent='Tack – tränarna har fått anmälan och tittar på det.'}catch(x){st.textContent=errMsg(x)}}
function acctItems(){const it=[];
  if(ME&&ROLE&&canManage())it.push(['laget','#laget','Laget',(DATA.pending||0)+(DATA.reports||0),'väntar på dig']);
  if(ME&&libClubs().length)it.push(['klubbkomb','#klubbkomb','Klubbens kombinationer']);
  if(ME&&isAdminAny())it.push(['klubben','#klubben','Klubben']);
  return it}
function navCur(){const h=decodeURIComponent(location.hash.slice(1));return !h?'start':h.startsWith('feed')?'feed':h==='kombinationer'||h.startsWith('t-')?'home':h.startsWith('v-')||h==='videor-ny'?'videor':h.startsWith('o-')||h==='ovning-edit'?'ovningar':h.startsWith('p-')||h.startsWith('to-')||h==='pass-edit'?'traning':h.startsWith('c-')?'chatt':h}
function header(){
  const act=ME?ME.teams.filter(t=>t.status==='active'):[];
  const RN=t=>ROLEN[t.role]||'';
  let tp='';
  if(ME&&CUR&&ROLE){
    if(act.length>1){const clubs=[...new Set(act.map(t=>t.club_name))];
      tp=`<details class="am tp"><summary aria-label="Byt lag, nu ${esc(CUR.name)}"><span class="tpn">${esc(CUR.name)}</span><span class="tpr">${esc(ROLEN[ROLE]||'')}</span><b aria-hidden="true">▾</b></summary><div class="amenu tpm">${clubs.map(c=>`<div class="amh">${esc(c)}</div>${act.filter(t=>t.club_name===c).map(t=>`<button type="button" data-team="${esc(t.id)}"${t.id===CUR.id?' aria-current="true"':''}><span>${esc(t.name)}</span><small>${esc(RN(t))}</small></button>`).join('')}`).join('')}</div></details>`}
    else tp=`<span class="tp one"><span class="tpn">${esc(CUR.name)}</span><span class="tpr">${esc(ROLEN[ROLE]||'')}</span></span>`}
  const P=ME&&ME.profile,nm=P?fullName(P):'',ai=ED||XE||PE?[]:acctItems(),cur=navCur(),pend=ai.reduce((n,x)=>n+(x[3]||0),0);const nn=ROLE&&CUR&&!ED?DATA.nnew||0:0;
  const who=ME?`<details class="am acc"><summary data-pend="${pend}" aria-label="Kontomeny${nn?`, ${nn} ${nn===1?'ny notis':'nya notiser'}`:''}${pend?', '+pend+' väntar på godkännande':''}">${avHTML(P,'sm')}<span class="nm">${esc(P.first_name||'Konto')}</span>${pend+nn?`<span class="bdg acb" aria-hidden="true">${pend+nn}</span>`:''}</summary><div class="amenu"><div class="ahd">${avHTML(P)}<div><b>${esc(nm||'Mitt konto')}</b><span>${esc(P.email||'')}</span>${ME.platform_admin?'<span class="rb">Plattformsadmin</span>':''}</div></div><a href="#profil"${cur==='profil'?' aria-current="page"':''}>Min profil</a>${ROLE&&CUR&&!ED?`<a href="#notiser" id="nfm"${location.hash==='#notiser'?' aria-current="page"':''}>Notiser${nn?`<span class="bdg" aria-label="${nn} ${nn===1?'ny notis':'nya notiser'}">${nn}</span>`:''}</a>`:''}${ai.map(([k,h,l,b,bl])=>`<a href="${h}"${k===cur?' aria-current="page"':''}>${esc(l)}${b?`<span class="bdg" aria-label="${b} ${bl}">${b}</span>`:''}</a>`).join('')}${ROLE&&CUR&&canManage()&&!ED?'<button type="button" id="qrinv">Visa QR-kod för laginbjudan</button>':''}${ROLE&&ROLE!=='relative'?'<button type="button" id="tourbtn">Visa guiden</button>':''}<button type="button" id="lock">Logga ut</button></div></details>`
    :`<span class="vtag">Läsläge</span><button id="lock">Lämna</button>`;
  const it=ED||XE||PE?[]:navItems();
  const nav=it.length>1?navHTML(it,cur):'';
  return `<header class="top g${nav?' hasnav':''}"><div class="wrap"><div class="tl"><a class="brand" href="#">${crest({logo:TEAM.logo,name:TEAM.name})}<span class="bn">${esc(TEAM.name)}</span>${!ME&&TEAM.team?` <span>${esc(TEAM.team)}</span>`:''}</a>${tp}</div><div class="who">${who}</div></div>${nav}</header>`;
}
function bindHeader(){
  $('#lock').onclick=logout;
  const qb=$('#qrinv');if(qb)qb.onclick=()=>{qb.closest('details').open=false;invQR()};
  const tb=$('#tourbtn');if(tb)tb.onclick=()=>{tb.closest('details').open=false;tourStart()};
  root.querySelectorAll('.tpm [data-team]').forEach(b=>b.onclick=()=>{b.closest('details').open=false;if(b.dataset.team!==CUR.id)switchTeam(b.dataset.team)});
  root.querySelectorAll('.amenu a').forEach(a=>a.onclick=()=>{const d=a.closest('details');if(d)d.open=false});
  navMore();
  const na=root.querySelector('.tnav a[aria-current]');if(na){const n=na.parentElement;n.scrollLeft=na.offsetLeft-(n.clientWidth-na.offsetWidth)/2}
  fillAv();
}
document.addEventListener('click',e=>document.querySelectorAll('.am[open]').forEach(d=>{if(!d.contains(e.target))d.open=false}));
document.addEventListener('keydown',e=>{if(e.key==='Escape')document.querySelectorAll('.am[open]').forEach(d=>{d.open=false;d.querySelector('summary').focus()})});

/* ---------- inloggning ---------- */
function authErr(x){const m=String((x&&(x.code||x.message))||'');
  if(/invalid_credentials|invalid login/i.test(m))return'Fel e-post eller lösenord.';
  if(/email_not_confirmed|not confirmed/i.test(m))return'Du behöver bekräfta din e-post först – klicka på länken i mejlet vi skickade (kolla skräpposten).';
  if(/weak_password|at least/i.test(m))return'Lösenordet är för svagt – välj ett längre.';
  if(/same_password|different from the old/i.test(m))return'Välj ett annat lösenord än det gamla.';
  if(/user_already_exists|already registered/i.test(m))return'Det finns redan ett konto med den e-posten – logga in i stället.';
  if(/rate|too many/i.test(m))return'För många försök just nu – vänta en stund och försök igen.';
  if(/fetch|network|load failed/i.test(m))return'Kunde inte nå servern – kontrollera nätet.';
  return'Något gick fel ('+m+'). Försök igen.'}
function gate(msg){
  if(msg)GS.msg=msg;
  const m=GS.m,J=GS.join,ev=esc(GS.email||'');
  const jb=J&&['in','up'].includes(m)?`<div class="jb">${J.logo_url?`<img src="${esc(J.logo_url)}" alt="">`:''}<div>${J.kind==='clubadmin'?`Du är inbjuden som <b>klubbadmin</b> i ${esc(J.club_name)}.`:J.kind==='relative'?`Du är inbjuden som <b>anhörig</b> till en spelare i <b>${esc(J.name)}</b> (${esc(J.club_name)}). Du ser lagets publika bilder och videor och kan prata med tränarna i anhörigchatten.`:`Du är inbjuden till <b>${esc(J.name)}</b> i ${esc(J.club_name)} som ${J.kind==='coach'?'tränare':'spelare'}.`} ${m==='in'?'Logga in':'Skapa ett konto'} för att gå med.</div></div>`:'';
  const tabs=['in','up','code'].includes(m)?`<div class="ltabs" role="tablist">${[['in','Logga in'],['up','Skapa konto'],['code','Lagkod']].map(([k,l])=>`<button type="button" role="tab" data-m="${k}" aria-selected="${m===k}">${l}</button>`).join('')}</div>`:'';
  const F={
    in:`<label class="lbl" for="em">E-post</label><input id="em" type="email" autocomplete="email" value="${ev}"><label class="lbl" for="pw">Lösenord</label><input id="pw" type="password" autocomplete="current-password"><button class="go wide">Logga in</button><button type="button" class="lnk" data-m="forgot">Glömt lösenordet?</button>`,
    up:`<div class="r2"><div><label class="lbl" for="fn">Förnamn</label><input id="fn" autocomplete="given-name" maxlength="60"></div><div><label class="lbl" for="ln">Efternamn</label><input id="ln" autocomplete="family-name" maxlength="60"></div></div><label class="lbl" for="em">E-post</label><input id="em" type="email" autocomplete="email" value="${ev}"><label class="lbl" for="pw">Lösenord (minst 8 tecken)</label><input id="pw" type="password" autocomplete="new-password" minlength="8">${TERMS?'<label class="chk"><input type="checkbox" id="terms">Jag godkänner <a href="villkor/" target="_blank" rel="noopener">användarvillkoren</a></label>':''}<button class="go wide">Skapa konto</button><p class="fine">Vi sparar ditt namn och din e-post, inget mer. Du kan radera kontot när du vill under Min profil. <a href="integritet/" target="_blank" rel="noopener">Integritetspolicy</a></p>`,
    code:`<label class="lbl" for="cname">Lagnamn</label><input id="cname" type="text" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" maxlength="40" placeholder="t.ex. kvibergs-p12" value="${esc(GS.cname||'')}"><label class="lbl" for="pin">PIN</label><div class="prow"><input id="pin" class="code" inputmode="numeric" pattern="[0-9]*" autocomplete="off" maxlength="4" placeholder="••••"><button class="go" type="submit">Öppna</button></div><p class="fine">För ungdomsspelare (U13 och yngre) utan konto. Lagnamn och PIN får du av din tränare – de visar lagets kombinationer i läsläge.</p>`,
    forgot:`<h2 class="lh">Glömt lösenordet</h2><p class="fine">Ange din e-post så skickar vi en länk där du väljer ett nytt lösenord.</p><label class="lbl" for="em">E-post</label><input id="em" type="email" autocomplete="email" value="${ev}"><button class="go wide">Skicka länk</button><button type="button" class="lnk" data-m="in">Tillbaka till inloggning</button>`,
    newpw:`<h2 class="lh">Välj nytt lösenord</h2><label class="lbl" for="pw">Nytt lösenord (minst 8 tecken)</label><input id="pw" type="password" autocomplete="new-password" minlength="8"><button class="go wide">Spara lösenord</button>`,
    sent:`<div class="okbox" role="status">${esc(GS.ok)}</div><button type="button" class="lnk" data-m="in">Till inloggningen</button>`};
  root.innerHTML=`<div class="login"><div class="lphoto" role="img" aria-label="Handbollsspelare i hoppskott"><span class="credit">Foto: Miguel Puig / Unsplash</span></div>
  <div class="lmain"><div class="lbox"><h1>e-Playbook</h1><p class="lsub">Er plan för anfall och försvar, animerat rörelse för rörelse.</p>${jb}${tabs}
  <form id="af" class="af" novalidate>${F[m]||F.in}<div class="err" id="err" role="alert">${esc(GS.msg||'')}</div></form></div></div></div>`;
  GS.msg='';
  root.querySelectorAll('[data-m]').forEach(b=>b.onclick=()=>{const e=$('#em');if(e)GS.email=e.value.trim();GS.m=b.dataset.m;gate()});
  const first=$('#af input');if(first&&!MOB)first.focus();
  $('#af').onsubmit=async e=>{e.preventDefault();
    const er=$('#err'),btn=$('#af .go'),v=id=>{const x=$('#'+id);return x?x.value:''};
    const email=v('em').trim(),pw=v('pw');if($('#em'))GS.email=email;
    const busy=t=>{er.textContent=t;if(btn)btn.disabled=true};
    try{
      if(m==='code'){const n=v('cname').trim(),c=v('pin').trim();GS.cname=n;if(!n){er.textContent='Skriv lagnamnet.';$('#cname').focus();return}if(!/^\d{4}$/.test(c)){er.textContent='PIN är fyra siffror.';$('#pin').focus();return}
        busy('Kontrollerar…');const d=await rpc('code_playbook',{p_name:n,p_pin:c});if(btn)btn.disabled=false;
        if(d.error){er.textContent=d.error==='rate_limited'?'För många försök – vänta en stund och försök igen.':'Fel lagnamn eller PIN, försök igen.';$('#pin').value='';$('#pin').focus();return}
        CODE={n,p:c};ss.set('kv-code',JSON.stringify(CODE));ME=null;CUR=null;load(d);route();return}
      if(m!=='newpw'&&!/^\S+@\S+\.\S+$/.test(email)){er.textContent='Ange en giltig e-postadress.';return}
      if((m==='up'||m==='newpw')&&pw.length<8){er.textContent='Lösenordet måste vara minst 8 tecken.';return}
      if(!SB)throw new Error('network');
      if(m==='in'){if(!pw){er.textContent='Ange ditt lösenord.';return}busy('Loggar in…');const{error}=await SB.auth.signInWithPassword({email,password:pw});if(error)throw error;await afterLogin();return}
      if(m==='up'){const fn=v('fn').trim(),ln=v('ln').trim();if(!fn||!ln){er.textContent='Fyll i för- och efternamn.';return}
        if(TERMS&&!($('#terms')||{}).checked){er.textContent='Du behöver godkänna användarvillkoren.';return}
        busy('Skapar konto…');const J2=joinTok();
        const{data,error}=await SB.auth.signUp({email,password:pw,options:{data:Object.assign({first_name:fn,last_name:ln},J2?{join:J2}:{}),emailRedirectTo:HERE()+(J2?'?join='+encodeURIComponent(J2):'')}});
        if(error)throw error;if(data.session){await afterLogin();return}
        GS.ok=`Nästan klart! Vi har skickat ett mejl till ${email}. Klicka på länken i mejlet för att bekräfta kontot – kolla skräpposten om det dröjer.`;GS.m='sent';gate();return}
      if(m==='forgot'){busy('Skickar…');const{error}=await SB.auth.resetPasswordForEmail(email,{redirectTo:HERE()});if(error)throw error;
        GS.ok=`Om det finns ett konto för ${email} har vi skickat en länk dit. Öppna den för att välja ett nytt lösenord.`;GS.m='sent';gate();return}
      if(m==='newpw'){busy('Sparar…');const{error}=await SB.auth.updateUser({password:pw});if(error)throw error;GS.m='in';NOTE='Lösenordet är bytt.';await afterLogin();return}
    }catch(x){if(btn)btn.disabled=false;er.textContent=authErr(x)}};
}

/* ---------- efter inloggning ---------- */
async function afterLogin(){
  /* inbjudan: från länken i den här webbläsaren, annars den som sparades på kontot vid registreringen
     (bekräftelsemejlet öppnas ofta i mejlappens egen webbläsare där länken inte finns) */
  let J=joinTok(),UJ=null;
  try{const{data}=await SB.auth.getUser();UJ=data&&data.user&&data.user.user_metadata&&data.user.user_metadata.join||null}catch(e){}
  if(!J&&UJ)J=UJ;
  if(J){
    try{const r=await rpc('join_team',{p_token:J});
      /* rensa inbjudan först när servern svarat – vid nätfel finns den kvar till nästa försök */
      joinDone();if(UJ)SB.auth.updateUser({data:{join:null}}).catch(()=>{});
      if(r.error)NOTE='Inbjudningslänken gäller inte längre – be tränaren om en ny.';
      else if(r.kind==='clubadmin')NOTE=`Välkommen som klubbadmin i ${r.club_name}! Under Klubben i kontomenyn hanterar du lag och behörigheter.`;
      else if(r.kind==='relative'&&r.role==='relative'&&r.status==='pending'){ls.set('kv-cur',r.id);NOTE=`Du har ansökt om att bli anhörig i ${r.name} (${r.club_name}).`;if(r.need_kids)RELPICK=r.id}
      else{ls.set('kv-cur',r.id);NOTE=r.status==='pending'?`Du har ansökt om att gå med i ${r.name} (${r.club_name}). Vi mejlar dig när en tränare har släppt in dig.`:`Välkommen till ${r.name} som ${(ROLEN[r.role]||'spelare').toLowerCase()}!`}}
    catch(e){NOTE='Kunde inte gå med i laget – öppna länken igen.'}}
  ME=await rpc('me');CODE=null;ss.del('kv-code');
  if(RELPICK){const id=RELPICK;RELPICK=null;ROLE=null;CUR=null;applyTeam(null);history.replaceState(null,'','#anhorig-'+id);return route()}
  const act=ME.teams.filter(t=>t.status==='active');
  const pick=act.find(t=>t.id===ls.get('kv-cur'))||act.find(t=>t.member)||act[0];
  if(!pick){ROLE=null;CUR=null;applyTeam(null);return route()}
  await openTeam(pick.id);
}
async function openTeam(id){
  const d=await rpc('team_playbook',{p_team:id});
  CUR={...(ME.teams.find(t=>t.id===id)||{})};ls.set('kv-cur',id);load(d);DATA.mnew=0;MN=null;PPL=null;CH=null;chRtStop();route();if(ROLE!=='relative')mnLoad();chRtStart();
}
async function switchTeam(id){stopView();stopEd();ED=null;HS.tag=null;HS.q='';LANDED=false;if(location.hash)history.replaceState(null,'',location.pathname+location.search);
  try{await openTeam(id)}catch(e){NOTE='Kunde inte byta lag – '+errMsg(e);route()}}
async function logout(){
  stopView();stopEd();ED=null;
  if(NATIVE&&ME&&typeof npDisable==='function'&&ls.get('kv-ntok')){try{await npDisable()}catch(e){}}
  if(SB&&ME){try{await SB.auth.signOut()}catch(e){}}
  if(TOUR)tourEnd(false);TOURCHK=false;LANDED=false;ME=null;CUR=null;ROLE=null;CODE=null;ss.del('kv-code');DATA.tactics=[];DATA.glossary='';DATA.pending=0;DATA.vnew=0;DATA.tnew=0;DATA.mnew=0;DATA.cnew=0;DATA.nnew=0;NF=null;DATA.reports=0;MN=null;PPL=null;CH=null;chLeave();chRtStop();DATA.training=null;TR=null;PE=null;applyTeam(null);
  GS.m='in';GS.msg='';if(location.hash)history.replaceState(null,'',location.pathname);route();
}

/* inloggad men inte (godkänd) i något lag */
function noTeam(){
  const pend=ME.teams.filter(t=>t.status==='pending'),nt=pend.length&&/^Du har ansökt/.test(NOTE||'')?'':NOTE,prel=pend.filter(t=>t.role==='relative'),pply=pend.filter(t=>t.role!=='relative');
  root.innerHTML=header()+`<main class="g"><div class="wrap narrow">${nt?`<div class="note">${esc(nt)}</div>`:''}${pend.length
    ?`<h1>Snart är du med!</h1>${pply.length?`<p>Du har ansökt om att gå med i ${pply.map(t=>`<b>${esc(t.name)}</b> (${esc(t.club_name)})`).join(', ')}. Nu väntar du på att en tränare släpper in dig i laget.</p>`:''}${prel.map(t=>`<div class="panel"><p>Du har ansökt om att bli <b>anhörig</b> i <b>${esc(t.name)}</b> (${esc(t.club_name)}). En tränare godkänner dig och vilka spelare du hör till.</p><a class="btn sm" href="#anhorig-${esc(t.id)}">Välj eller ändra spelare</a></div>`).join('')}<p><b>Du behöver inte göra något mer.</b> Vi skickar ett mejl till dig så fort du är insläppt${pply.length?' – då ser du lagets kombinationer, träningar och videor här':' – då ser du lagets publika bilder och videor och kan skriva i anhörigchatten'}.</p><button class="btn" id="rf">Kolla igen</button>`
    :isAdminAny()?`<h1>Klubben har inga lag ännu</h1><p>Du är klubbadmin. Skapa klubbens första lag under Klubben.</p><a class="btn pri" href="#klubben">Öppna Klubben</a>`:`<h1>Du är inte med i något lag ännu</h1><p>Be din tränare om lagets inbjudningslänk och öppna den – då hamnar du i rätt lag. Har du bara fått en lagkod: logga ut och välj Lagkod.</p><form id="jlf" class="panel"><label class="lbl" for="jl">Har du redan länken? Klistra in den här</label><div class="lrow"><input type="text" id="jl" placeholder="https://app.e-playbook.org/?join=…" autocapitalize="none" autocomplete="off" spellcheck="false"><button class="btn pri">Gå med</button></div><p class="status" id="jlst" role="status"></p></form>`}</div></main>`;
  NOTE='';bindHeader();const b=$('#rf');if(b)b.onclick=async()=>{b.disabled=true;try{await afterLogin()}catch(e){b.disabled=false}};
  const f=$('#jlf');if(f)f.onsubmit=async e=>{e.preventDefault();const v=$('#jl').value.trim(),m=/[?&]join=([^&#\s]+)/.exec(v),tok=m?decodeURIComponent(m[1]):/^[\w-]{8,}$/.test(v)?v:'',st=$('#jlst');
    if(!tok){st.textContent='Det ser inte ut som en inbjudningslänk – kopiera hela länken från tränaren.';return}
    const btn=f.querySelector('button');btn.disabled=true;st.textContent='Går med…';ls.set('kv-join',tok);
    try{await afterLogin()}catch(x){btn.disabled=false;st.textContent=errMsg(x)}};
}

/* ---------- Min profil ---------- */
async function profBlocks(){const l=$('#blkl');if(!l)return;let L;try{L=await rpc('my_blocks')}catch(e){l.innerHTML='<p class="muted">Kunde inte läsa listan.</p>';return}
  if(!$('#blkl'))return;l.innerHTML=L.length?L.map(p=>`<div class="mrow" data-bu="${esc(p.id)}">${avHTML(p,'sm')}<div class="mt"><b>${esc(fullName(p))}</b></div><button class="btn sm" data-unb>Sluta blockera</button></div>`).join(''):'<p class="muted">Du har inte blockerat någon.</p>';fillAv();
  l.onclick=async e=>{const b=e.target.closest('[data-unb]');if(!b)return;const id=b.closest('[data-bu]').dataset.bu;try{await rpc('user_unblock',{p_user:id});await profBlocks();$('#blkst').textContent='Blockeringen är borttagen.'}catch(x){$('#blkst').textContent=errMsg(x)}}}
function profilePage(){
  const p=ME.profile,mine=ME.teams.filter(t=>t.member);
  root.innerHTML=header()+`<main class="g"><div class="wrap narrow"><a class="back" href="#">← Tillbaka</a><h1>Min profil</h1>
  <section class="panel"><h3>Profilbild och namn</h3><div class="avrow">${avHTML(p,'lg')}<div><label class="btn sm" for="avf" tabindex="0">Ladda upp bild</label><input type="file" id="avf" accept="image/*" hidden> ${p.avatar_path?'<button class="btn sm" id="avdel">Ta bort bild</button>':''}<p class="fine">Bilden syns bara för dina lagkamrater, tränare och klubbadmin.</p></div></div>
  <div class="row2"><div><label class="f" for="pfn">Förnamn</label><input type="text" id="pfn" maxlength="60" value="${esc(p.first_name)}"></div><div><label class="f" for="pln">Efternamn</label><input type="text" id="pln" maxlength="60" value="${esc(p.last_name)}"></div></div>
  <label class="f">E-post</label><div class="muted">${esc(p.email||'')}</div>
  <button class="btn sm" id="psave" style="margin-top:12px">Spara namn</button><div class="status" id="pst"></div></section>
  ${designPick()}
  ${mine.length?`<section class="panel"><h3>Mina lag</h3><p class="fine">Tröjnummer och position. Din position väljs automatiskt i “Min vy”.</p>${mine.map(t=>`<div class="mrow" data-team="${esc(t.id)}"><div class="mt"><b>${esc(t.name)}</b> <span class="muted">${esc(t.club_name)} · ${t.status==='pending'?'väntar på godkännande':esc(ROLEN[t.role]||t.role)}</span></div><input type="number" min="0" max="999" class="num" aria-label="Tröjnummer i ${esc(t.name)}" value="${t.number??''}" placeholder="Nr"${t.role==='relative'?' hidden':''}><select class="pos" aria-label="Position i ${esc(t.name)}"${t.role==='relative'?' hidden':''}><option value="">Position</option>${POS.map(x=>`<option${t.position===x?' selected':''}>${x}</option>`).join('')}</select><button class="btn sm leave">Lämna laget</button></div>`).join('')}<div class="status" id="mst"></div></section>`:''}
  <section class="panel"><h3>Byt lösenord</h3><div class="lrow"><input type="password" id="npw" autocomplete="new-password" minlength="8" placeholder="Nytt lösenord (minst 8 tecken)"><button class="btn sm" id="pwsave">Byt lösenord</button></div><div class="status" id="pwst"></div></section>
  <section class="panel"><h3>Blockerade personer</h3><p class="fine">Du ser inte deras meddelanden och kommentarer, och ni kan inte skriva privat till varandra.</p><div id="blkl"><p class="muted">Laddar…</p></div><div class="status" id="blkst" role="status"></div></section>
  <section class="panel"><h3>Radera mitt konto</h3><p class="fine">Tar bort ditt konto, namn, bild och alla lagmedlemskap direkt. Det går inte att ångra. <a href="integritet/" target="_blank" rel="noopener">Integritetspolicy</a></p><button class="btn sm danger" id="del">Radera mitt konto</button><div class="status" id="dst"></div></section>
  <p class="fine">Frågor, problem eller något olämpligt i appen? <a href="mailto:johan.nihleen@gmail.com">Kontakta oss</a> · <a href="integritet/" target="_blank" rel="noopener">Integritetspolicy</a></p>
  </div></main>`;
  bindHeader();
  const st=$('#pst');
  root.querySelectorAll('input[name=thm]').forEach(i=>i.onchange=()=>{setTheme(i.value);$('#dsgst').textContent={light:'Ljust läge är valt.',dark:'Mörkt läge är valt.',auto:'Läget följer telefonen eller datorn.'}[i.value]});
  root.querySelectorAll('input[name=dsg]').forEach(i=>i.onchange=()=>{setDesign(i.value);$('#dsgst').textContent=i.value==='match'?'Designen Matchdag är vald.':'Klassisk design är vald.'});
  $('#psave').onclick=async()=>{const f=$('#pfn').value.trim(),l=$('#pln').value.trim();if(!f){st.textContent='Förnamn behövs.';return}
    st.textContent='Sparar…';try{await rpc('profile_save',{p_first:f,p_last:l});ME.profile.first_name=f;ME.profile.last_name=l;profilePage();$('#pst').textContent='Namnet är sparat.'}catch(e){st.textContent=errMsg(e)}};
  $('#avf').onchange=async e=>{const f=e.target.files[0];if(!f)return;st.textContent='Laddar upp…';
    try{const b=await squareJpeg(f),old=p.avatar_path,path=`${p.id}/${Date.now()}.jpg`;
      const{error}=await SB.storage.from('avatars').upload(path,b,{contentType:'image/jpeg'});if(error)throw error;
      await rpc('avatar_set',{p_path:path});if(old)await SB.storage.from('avatars').remove([old]).catch(()=>{});
      ME.profile.avatar_path=path;profilePage();$('#pst').textContent='Bilden är sparad.'}
    catch(x){st.textContent=x.message||'Kunde inte spara bilden.'}};
  const ad=$('#avdel');if(ad)ad.onclick=async()=>{st.textContent='Tar bort…';try{await SB.storage.from('avatars').remove([p.avatar_path]);await rpc('avatar_set',{p_path:null});ME.profile.avatar_path=null;profilePage();$('#pst').textContent='Bilden är borttagen.'}catch(e){st.textContent=errMsg(e)}};
  root.querySelectorAll('.mrow[data-team]').forEach(r=>{const id=r.dataset.team,ms=$('#mst');
    const save=async()=>{const n=r.querySelector('.num').value,ps=r.querySelector('.pos').value,num=n===''?null:Math.max(0,Math.min(999,parseInt(n,10)||0));
      ms.textContent='Sparar…';try{await rpc('my_membership_save',{p_team:id,p_number:num,p_position:ps||null});const t=ME.teams.find(x=>x.id===id);if(t){t.number=num;t.position=ps||null}if(CUR&&CUR.id===id){CUR.number=num;CUR.position=ps||null}ms.textContent='Sparat.'}catch(e){ms.textContent=errMsg(e)}};
    r.querySelector('.num').onchange=save;r.querySelector('.pos').onchange=save;
    r.querySelector('.leave').onclick=async e=>{const b=e.target;if(!b.dataset.c){b.dataset.c=1;b.textContent='Säker? Klicka igen';return}
      ms.textContent='Lämnar…';try{await rpc('team_leave',{p_team:id});if(CUR&&CUR.id===id)ls.del('kv-cur');await afterLogin();if(ROLE)location.hash='profil'}catch(x){ms.textContent=errMsg(x)}}});
  $('#pwsave').onclick=async()=>{const v=$('#npw').value,s=$('#pwst');if(v.length<8){s.textContent='Minst 8 tecken.';return}
    s.textContent='Sparar…';try{const{error}=await SB.auth.updateUser({password:v});if(error)throw error;$('#npw').value='';s.textContent='Lösenordet är bytt.'}catch(e){s.textContent=authErr(e)}};
  profBlocks();
  $('#del').onclick=async e=>{const b=e.target,s=$('#dst');if(!b.dataset.c){b.dataset.c=1;b.textContent='Säker? Allt raderas – klicka igen';return}
    s.textContent='Raderar…';try{if(p.avatar_path)await SB.storage.from('avatars').remove([p.avatar_path]).catch(()=>{});
      await rpc('account_delete');ls.del('kv-cur');await logout();GS.m='sent';GS.ok='Ditt konto och alla dina uppgifter är raderade.';gate()}
    catch(x){s.textContent=errMsg(x)}};
}

/* ---------- Laget (tränare + klubbadmin) ---------- */
let TA=null;
async function teamPage(){
  root.innerHTML=header()+`<main class="g"><div class="wrap narrow"><h1>Laget – ${esc(CUR.name)}</h1><div id="tp"><p class="muted">Laddar…</p></div></div></main>`;bindHeader();
  try{TA=await rpc('team_admin',{p_team:CUR.id})}catch(e){$('#tp').textContent='Kunde inte läsa laget. '+errMsg(e);return}
  if(location.hash==='#laget'&&$('#tp'))renderTeam();
}
async function reloadTeam(msg){try{TA=await rpc('team_admin',{p_team:CUR.id});DATA.pending=TA.members.filter(m=>m.status==='pending').length;DATA.reports=new Set((TA.reports||[]).map(r=>r.msg_id)).size;renderTeam();bindHeaderOnly();if(msg)$('#tst').textContent=msg}catch(e){$('#tst').textContent=errMsg(e)}}
function renderTeam(){
  const A=TA,isCA=A.role==='clubadmin',me=ME.profile.id;
  const pend=A.members.filter(m=>m.status==='pending'),all=A.members.filter(m=>m.status==='active'),act=all.filter(m=>m.role!=='relative'),rels=all.filter(m=>m.role==='relative'),reps=A.reports||[],creps=A.creports||[];
  const plink=HERE()+'?join='+A.player_token,clink=A.coach_token?HERE()+'?join='+A.coach_token:'',rlink=A.relative_token?HERE()+'?join='+A.relative_token:'';
  const kidsLine=m=>m.kids&&m.kids.length?'anhörig till '+esc(kidsTxt(m.kids)):'<b class="err">har inte valt spelare än</b>';
  const relRow=m=>`<div class="mrow" data-u="${esc(m.user_id)}">${avHTML(m,'sm')}<div class="mt"><b>${esc(fullName(m))}</b> <span class="rb relative">Anhörig</span><div class="fine">${kidsLine(m)}</div></div><button class="btn sm" data-act="kids">Ändra spelare</button><button class="btn sm danger" data-act="rm">Ta bort</button></div><div class="kidsed" id="kids-${esc(m.user_id)}" hidden></div>`;
  const CRK={fc:'Kommentar i flödet',vc:'Kommentar på en video',video:'Video eller bild'};
  const crepRow=r=>`<div class="mrow rep" data-crep="${esc(r.id)}"><div class="mt"><div class="fine">${esc(CRK[r.kind]||'Innehåll')} av ${esc(r.by?fullName(r.by):'Borttagen användare')} · anmält av ${esc(r.reporter?fullName(r.reporter):'okänd')}${r.n>1?` och ${r.n-1} till`:''}</div><p class="reptx">${r.deleted?'<i>Det är redan borttaget</i>':esc(r.body||'')}</p></div>${!r.deleted&&r.video_id?`<a class="btn sm" href="#v-${esc(r.video_id)}">Öppna</a>`:''}${r.deleted||r.kind==='video'?'':'<button class="btn sm danger" data-act="crepdel">Ta bort</button>'}<button class="btn sm" data-act="crepok">${r.deleted?'Klar':'Behåll'}</button></div>`;
  const repRow=r=>`<div class="mrow rep" data-rep="${esc(r.id)}"><div class="mt"><div class="fine">${esc(r.by?fullName(r.by):'Borttagen användare')} i ${esc(r.kind==='team'?'lagchatten':r.kind==='rel'?'anhörigchatten':r.kind==='group'?'gruppen '+(r.name||''):'en privat chatt')} · anmält av ${esc(r.reporter?fullName(r.reporter):'okänd')}</div><p class="reptx">${r.deleted?'<i>Meddelandet är redan borttaget</i>':r.body?esc(r.body):r.img?'📷 Bild':'🔗 Delat innehåll'}</p></div>${r.deleted?'':'<button class="btn sm danger" data-act="repdel">Ta bort meddelandet</button>'}<button class="btn sm" data-act="repok">${r.deleted?'Klar':'Behåll'}</button></div>`;
  const row=m=>`<div class="mrow" data-u="${esc(m.user_id)}">${avHTML(m,'sm')}<div class="mt"><b>${esc(fullName(m))}</b>${m.user_id===me?' <span class="muted">(du)</span>':''} <span class="rb ${m.role}">${m.role==='coach'?'Tränare':'Spelare'}</span></div>
    <input type="number" min="0" max="999" class="num" aria-label="Tröjnummer för ${esc(fullName(m))}" value="${m.number??''}" placeholder="Nr"><select class="pos" aria-label="Position för ${esc(fullName(m))}"><option value="">Position</option>${POS.map(x=>`<option${m.position===x?' selected':''}>${x}</option>`).join('')}</select>
    ${isCA&&m.user_id!==me?`<button class="btn sm" data-act="role">${m.role==='coach'?'Gör till spelare':'Gör till tränare'}</button>`:''}${(isCA||m.role!=='coach')&&m.user_id!==me?'<button class="btn sm danger" data-act="rm">Ta bort</button>':''}</div>`;
  $('#tp').innerHTML=`${reps.length?`<section class="panel hi" id="reps"><h3>Anmälda chattmeddelanden (${reps.length})</h3><p class="fine">Någon i laget har anmält meddelandena. Ta bort dem eller behåll dem.</p>${reps.map(repRow).join('')}</section>`:''}
  ${creps.length?`<section class="panel hi" id="creps"><h3>Anmälda kommentarer och media (${creps.length})</h3><p class="fine">Någon i laget har anmält det här. Ta bort det eller behåll det. En anmäld video tar du bort under Hantera på videons sida.</p>${creps.map(crepRow).join('')}</section>`:''}
  ${pend.length?`<section class="panel hi"><h3>Väntar på godkännande (${pend.length})</h3>${pend.map(m=>m.role==='relative'?`<div class="mrow" data-u="${esc(m.user_id)}">${avHTML(m,'sm')}<div class="mt"><b>${esc(fullName(m))}</b> <span class="muted">– vill bli anhörig${m.kids&&m.kids.length?' till '+esc(kidsTxt(m.kids)):''}</span>${m.kids&&m.kids.length?'':'<div class="fine err">Har inte valt spelare än – välj med “Ändra spelare”.</div>'}</div><button class="btn sm pri" data-act="ok">Godkänn</button><button class="btn sm" data-act="kids">Ändra spelare</button><button class="btn sm" data-act="no">Avvisa</button></div><div class="kidsed" id="kids-${esc(m.user_id)}" hidden></div>`
    :`<div class="mrow" data-u="${esc(m.user_id)}">${avHTML(m,'sm')}<div class="mt"><b>${esc(fullName(m))}</b> <span class="muted">vill gå med som ${m.role==='coach'?'tränare':'spelare'} · ansökte ${esc(fmtDate(m.created_at))}</span></div><button class="btn sm pri" data-act="ok">Godkänn</button><button class="btn sm" data-act="no">Avvisa</button></div>`).join('')}</section>`:''}
  <section class="panel"><h3>Spelare och tränare (${act.length})</h3>${act.map(row).join('')||'<p class="muted">Inga medlemmar ännu.</p>'}</section>
  ${rels.length?`<section class="panel"><h3>Anhöriga (${rels.length})</h3><p class="fine">Anhöriga ser bara bilder och videor som är markerade Publikt, och skriver i anhörigchatten. Tar alla deras spelare slut i laget försvinner de automatiskt.</p>${rels.map(relRow).join('')}</section>`:''}
  <section class="panel"><h3>Bjud in spelare</h3><p class="fine">Dela länken i lagchatten. Nya spelare skapar ett konto och hamnar under “Väntar på godkännande” tills du godkänner dem.</p><div class="lrow"><input type="text" readonly id="plink" value="${esc(plink)}" aria-label="Spelarlänk"><button class="btn sm" data-copy="plink">Kopiera</button></div><button class="btn sm" id="newpl" style="margin-top:8px">Skapa ny länk</button> <span class="fine">Den gamla länken slutar då att fungera.</span></section>
  <section class="panel"><h3>Bjud in anhöriga</h3><p class="fine">En egen länk för föräldrar och andra anhöriga. De väljer vilken spelare de hör till, och du godkänner dem här. Anhöriga ser bara media som är markerat Publikt och chattar i anhörigchatten.</p>${rlink?`<div class="lrow"><input type="text" readonly id="rlink" value="${esc(rlink)}" aria-label="Länk för anhöriga"><button class="btn sm" data-copy="rlink">Kopiera</button></div>
    <div class="lrow" style="margin-top:8px"><button class="btn sm" id="rqrb" aria-expanded="false">Visa QR-kod</button><button class="btn sm" id="newrl">Ny länk</button></div><div class="rqr" id="rqr" hidden></div>`:'<button class="btn sm" id="newrl">Skapa länk</button>'}</section>
  ${isCA?`<section class="panel"><h3>Bjud in tränare</h3><p class="fine">Den som öppnar tränarlänken blir tränare direkt – dela den bara med rätt person.</p>${clink?`<div class="lrow"><input type="text" readonly id="clink" value="${esc(clink)}" aria-label="Tränarlänk"><button class="btn sm" data-copy="clink">Kopiera</button></div><p class="fine">Gäller till ${esc(new Date(A.coach_token_expires).toLocaleString('sv-SE',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}))}.</p>`:''}<button class="btn sm" id="newcl">${clink?'Skapa ny tränarlänk':'Skapa tränarlänk (gäller 7 dagar)'}</button></section>`:''}
  <section class="panel"><h3>Lagkod för läsläge</h3><label class="chk"><input type="checkbox" id="youth" ${A.youth?'checked':''}>Ungdomslag (U13 eller yngre)</label>${A.youth?`<p class="fine">Spelare utan konto loggar in med lagnamn + PIN under fliken Lagkod. De ser lagets kombinationer – inget annat, och inga personuppgifter.</p>
    <label class="lbl" for="cnm">Lagnamn</label><div class="lrow"><input type="text" id="cnm" value="${esc(A.code_name||'')}" maxlength="40" autocapitalize="none" spellcheck="false" aria-label="Lagnamn för lagkod"><button class="btn sm" id="cnsave">Spara namn</button></div><p class="fine">Små bokstäver, siffror och bindestreck. Måste vara unikt.</p>
    ${A.team_code?`<label class="lbl">PIN</label><div class="bigcode">${esc(A.team_code)}</div><button class="btn sm" id="codenew">Ny PIN</button> <button class="btn sm danger" id="codeoff">Stäng av lagkoden</button>`:'<button class="btn sm" id="codeon">Slå på lagkod</button>'}`:'<p class="fine">Lagkod finns bara för ungdomslag (U13 eller yngre). Äldre spelare skapar ett eget konto via spelarlänken ovan.</p>'}</section>
  ${isCA?`<p class="fine"><a href="#klubben">Skapa, byt namn på eller ta bort lag – och se alla i klubben – under Klubben →</a></p>`:''}
  <div class="status" id="tst" role="status"></div>`;
  fillAv();
  const tp=$('#tp'),st=$('#tst');
  tp.onclick=async e=>{const b=e.target.closest('button');if(!b)return;
    if(b.dataset.copy){const i=$('#'+b.dataset.copy);try{await navigator.clipboard.writeText(i.value)}catch(x){i.select();document.execCommand('copy')}b.textContent='Kopierad!';setTimeout(()=>{b.textContent='Kopiera'},1600);return}
    const r=b.closest('.mrow[data-u],.kidsed[data-u]'),u=r&&r.dataset.u,a=b.dataset.act;
    try{
      if(a==='ok'){const m=A.members.find(x=>x.user_id===u);if(m&&m.role==='relative'&&!(m.kids&&m.kids.length)){st.textContent='Välj först vilka spelare personen hör till (Ändra spelare).';return relKids(u)}
        st.textContent='Godkänner…';const ml=await memberApprove(CUR.id,u);return reloadTeam((m&&m.role==='relative'?'Godkänd – personen ser nu lagets publika media och anhörigchatten.':'Godkänd – personen ser nu lagets kombinationer.')+mailTxt(ml))}
      if(a==='kids')return relKids(u);
      if(a==='kidsave'){const box=$('#kids-'+u),ids=[...box.querySelectorAll('input:checked')].map(i=>i.value);if(!ids.length){box.querySelector('.status').textContent='Välj minst en spelare.';return}
        await rpc('rel_links_set',{p_team:CUR.id,p_user:u,p_players:ids});return reloadTeam('Spelarna är sparade.')}
      if(a==='kidsx'){const box=$('#kids-'+u);box.hidden=true;box.innerHTML='';return}
      if(a==='crepdel'||a==='crepok'){const id=+b.closest('[data-crep]').dataset.crep;st.textContent='Sparar…';await rpc('content_report_handle',{p_report:id,p_delete:a==='crepdel'});
        DATA.reports=Math.max(0,(DATA.reports||0)-1);return reloadTeam(a==='crepdel'?'Det anmälda är borttaget.':'Anmälan är avklarad – innehållet ligger kvar.')}
      if(a==='repdel'||a==='repok'){const id=+b.closest('[data-rep]').dataset.rep;st.textContent='Sparar…';await rpc('chat_report_handle',{p_report:id,p_delete:a==='repdel'});
        if(a==='repdel'){try{const L=await rpc('chat_list',{p_team:CUR.id});if(L.orphans&&L.orphans.length){await SB.storage.from('chat').remove(L.orphans);await rpc('chat_orphans_done',{p_paths:L.orphans})}}catch(x){}}
        DATA.reports=Math.max(0,(DATA.reports||0)-1);return reloadTeam(a==='repdel'?'Meddelandet är borttaget.':'Anmälan är avklarad – meddelandet ligger kvar.')}
      if(b.id==='rqrb'){const q=$('#rqr'),on=q.hidden;q.hidden=!on;b.setAttribute('aria-expanded',on);b.textContent=on?'Dölj QR-kod':'Visa QR-kod';if(on&&!q.innerHTML)q.innerHTML=await qrSVG($('#rlink').value);return}
      if(b.id==='newrl'){if(A.relative_token&&!b.dataset.c){b.dataset.c=1;b.textContent='Säker? Gamla länken slutar fungera';return}await rpc('team_link_relative',{p_team:CUR.id});return reloadTeam('Ny länk för anhöriga skapad.')}
      if(a==='no'){st.textContent='Avvisar…';await rpc('member_remove',{p_team:CUR.id,p_user:u});return reloadTeam('Ansökan avvisad.')}
      if(a==='role'){const m=A.members.find(x=>x.user_id===u);await rpc('member_set',{p_team:CUR.id,p_user:u,p_role:m.role==='coach'?'player':'coach'});return reloadTeam('Rollen är ändrad.')}
      if(a==='rm'){if(!b.dataset.c){b.dataset.c=1;b.textContent='Säker?';return}await rpc('member_remove',{p_team:CUR.id,p_user:u});return reloadTeam('Borttagen ur laget.')}
      if(b.id==='newpl'){if(!b.dataset.c){b.dataset.c=1;b.textContent='Säker? Gamla länken slutar fungera';return}await rpc('team_link_player',{p_team:CUR.id});return reloadTeam('Ny spelarlänk skapad.')}
      if(b.id==='newcl'){await rpc('team_link_coach',{p_team:CUR.id});return reloadTeam('Tränarlänken är skapad.')}
      if(b.id==='cnsave'){st.textContent='Sparar…';const n=await rpc('team_code_name_set',{p_team:CUR.id,p_name:$('#cnm').value});return reloadTeam(`Lagnamnet är nu ${n}.`+(A.team_code?' Berätta det nya namnet för laget.':''))}
      if(b.id==='codeon'||b.id==='codenew'){if(b.id==='codenew'&&!b.dataset.c){b.dataset.c=1;b.textContent='Säker? Gamla PIN slutar fungera';return}await rpc('team_code_set',{p_team:CUR.id,p_on:true});return reloadTeam('Klart – berätta lagnamn och PIN för laget.')}
      if(b.id==='codeoff'){if(!b.dataset.c){b.dataset.c=1;b.textContent='Säker?';return}await rpc('team_code_set',{p_team:CUR.id,p_on:false});return reloadTeam('Lagkoden är avstängd.')}
    }catch(x){st.textContent=errMsg(x)}};
  tp.onchange=async e=>{if(e.target.id==='youth'){const on=e.target.checked;if(!on&&A.team_code&&!confirm('Lagkoden stängs av och slutar fungera direkt. Fortsätta?')){e.target.checked=true;return}
      st.textContent='Sparar…';try{await rpc('team_youth_set',{p_team:CUR.id,p_on:on});return reloadTeam(on?'Laget är markerat som ungdomslag – nu kan du slå på en lagkod.':'Laget är inte längre ungdomslag.'+(A.team_code?' Lagkoden är avstängd.':''))}catch(x){e.target.checked=!on;st.textContent=errMsg(x)}return}
    const r=e.target.closest('.mrow[data-u]');if(!r||!e.target.matches('.num,.pos'))return;
    const n=r.querySelector('.num').value,ps=r.querySelector('.pos').value,num=n===''?null:Math.max(0,Math.min(999,parseInt(n,10)||0));
    st.textContent='Sparar…';try{await rpc('member_set',{p_team:CUR.id,p_user:r.dataset.u,p_number:num,p_position:ps||null,p_set_numpos:true});
      const m=TA.members.find(x=>x.user_id===r.dataset.u);if(m){m.number=num;m.position=ps||null}
      if(r.dataset.u===me){const t=ME.teams.find(x=>x.id===CUR.id);if(t){t.number=num;t.position=ps||null}CUR.number=num;CUR.position=ps||null}
      st.textContent='Sparat.'}catch(x){st.textContent=errMsg(x)}};
}
/* QR-kod för länken till anhöriga – ritas i webbläsaren (ingen extern tjänst ser länken) */
async function qrSVG(text,note='Låt föräldrarna skanna koden med mobilkameran.'){try{const m=await import('https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/+esm');const qrcode=m.default||m;const q=qrcode(0,'M');q.addData(text);q.make();
  return `<div class="qrbox">${q.createSvgTag({cellSize:6,margin:3,scalable:true})}</div>${note?`<p class="fine">${esc(note)}</p>`:''}`}catch(e){return'<p class="fine">QR-koden kunde inte skapas – kopiera länken i stället.</p>'}}
/* kontomenyn: QR-kod för lagets aktuella inbjudningslänkar – spelare, anhöriga och (för klubbadmin) tränare */
async function invQR(kind='p'){
  chSheet('Laginbjudan','<p class="muted">Hämtar länken…</p>');const team=CUR&&CUR.id;let A;
  const body=()=>document.querySelector('.chsheet .chsb');
  const load=async()=>{A=await rpc('team_admin',{p_team:team})};
  try{await load()}catch(e){const b=body();if(b)b.innerHTML=`<p class="err">Kunde inte hämta länken. ${esc(errMsg(e))}</p>`;return}
  const isCA=A.role==='clubadmin';
  const url=k=>{const t=k==='p'?A.player_token:k==='r'?A.relative_token:(A.coach_token&&(!A.coach_token_expires||new Date(A.coach_token_expires)>new Date())?A.coach_token:'');return t?HERE()+'?join='+t:''};
  const TXT={p:'Den som skannar koden med mobilkameran skapar ett konto och väntar sedan på att en tränare släpper in hen.',r:'Anhöriga som skannar koden väljer vilken spelare de hör till, och en tränare godkänner dem.',c:'Den som skannar koden blir tränare i laget direkt – visa den bara för rätt person.'};
  const draw=async k=>{const b=body();if(!b||!CUR||CUR.id!==team)return;const u=url(k);
    const tabs=[['p','Spelare'],A.relative_token||k==='r'?['r','Anhöriga']:null,isCA?['c','Tränare']:null].filter(Boolean);
    const seg=tabs.length>1?`<div class="iqseg" role="group" aria-label="Vilken länk">${tabs.map(([x,l])=>`<button type="button" data-iqk="${x}" aria-pressed="${x===k}">${l}</button>`).join('')}</div>`:'';
    if(!u){b.innerHTML=seg+(k==='c'?`<p class="fine iqf">${TXT.c}</p><p style="text-align:center"><button type="button" class="btn" data-iqnew>Skapa tränarlänk (gäller 7 dagar)</button></p>`:'<p class="fine">Laget har ingen sådan inbjudningslänk än. Skapa en under Laget.</p>')}
    else b.innerHTML=`${seg}<div class="iqr">${await qrSVG(u,'')}</div><p class="iqt">${esc(CUR.name)}${CUR.club_name?' · '+esc(CUR.club_name):''}</p><p class="fine iqf">${TXT[k]}${k==='c'&&A.coach_token_expires?' Gäller till '+esc(new Date(A.coach_token_expires).toLocaleString('sv-SE',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}))+'.':''}</p><div class="lrow"><input type="text" readonly value="${esc(u)}" aria-label="Inbjudningslänk"><button type="button" class="btn sm" data-iqcopy>Kopiera</button>${navigator.share?'<button type="button" class="btn sm" data-iqshare>Dela</button>':''}</div>`;
    b.querySelectorAll('[data-iqk]').forEach(x=>x.onclick=()=>draw(x.dataset.iqk));
    const nw=b.querySelector('[data-iqnew]');if(nw)nw.onclick=async()=>{nw.disabled=true;nw.textContent='Skapar…';try{await rpc('team_link_coach',{p_team:team});await load();draw('c')}catch(e){nw.disabled=false;nw.textContent='Försök igen';b.insertAdjacentHTML('beforeend',`<p class="err">${esc(errMsg(e))}</p>`)}};
    const cp=b.querySelector('[data-iqcopy]');if(cp)cp.onclick=async()=>{try{await navigator.clipboard.writeText(u);cp.textContent='Kopierad!'}catch(e){b.querySelector('.lrow input').select()}};
    const sh=b.querySelector('[data-iqshare]');if(sh)sh.onclick=()=>navigator.share({title:'Gå med i '+CUR.name,url:u}).catch(()=>{})};
  draw(kind)}
/* tränaren väljer vilka spelare en anhörig hör till */
async function relKids(u){const box=$('#kids-'+u);if(!box)return;box.hidden=false;box.innerHTML='<p class="muted">Laddar spelare…</p>';
  try{const R=await rpc('rel_players',{p_team:CUR.id}),m=TA.members.find(x=>x.user_id===u),mine=new Set((m&&m.kids||[]).map(k=>k.id));
    box.innerHTML=`<p class="fine">Vilka spelare hör ${esc(m?fullName(m):'personen')} till?</p><div class="kidl">${R.players.map(p=>`<label class="chk"><input type="checkbox" value="${esc(p.id)}"${mine.has(p.id)?' checked':''}> ${esc(fullName(p))}${p.number!=null?` <span class="muted">#${esc(p.number)}</span>`:''}</label>`).join('')||'<p class="muted">Laget har inga spelare ännu.</p>'}</div><div class="lrow"><button class="btn sm pri" data-act="kidsave">Spara</button><button class="btn sm" data-act="kidsx">Avbryt</button></div><p class="status"></p>`;
    box.dataset.u=u}
  catch(e){box.textContent=errMsg(e)}}
/* den anhöriga väljer själv sina spelare medan hen väntar på godkännande */
async function relPickPage(team){
  root.innerHTML=header()+`<main class="g"><div class="wrap narrow"><h1>Vem hör du till?</h1><div id="rp"><p class="muted">Laddar…</p></div></div></main>`;bindHeader();
  let R;try{R=await rpc('rel_players',{p_team:team})}catch(e){$('#rp').textContent='Kunde inte läsa laget. '+errMsg(e);return}
  const mine=new Set(R.mine||[]),nt=NOTE;NOTE='';
  $('#rp').innerHTML=`${nt?`<div class="note">${esc(nt)}</div>`:''}<p>Välj den eller de spelare i <b>${esc(R.team.name)}</b> som du är anhörig till. Tränaren ser ditt val när hen godkänner dig, och i chatten visas du till exempel som “${esc((ME.profile.first_name||'Lisa'))} (Annas förälder)”.</p>
    <form id="rpf" class="panel"><div class="kidl">${R.players.map(p=>`<label class="chk"><input type="checkbox" value="${esc(p.id)}"${mine.has(p.id)?' checked':''}> ${esc(p.first_name)} ${esc(p.last_name||'')}${p.number!=null?` <span class="muted">#${esc(p.number)}</span>`:''}</label>`).join('')||'<p class="muted">Laget har inga spelare med konto ännu – fråga tränaren.</p>'}</div>
    <div class="lrow" style="margin-top:12px"><button class="btn pri">Spara</button><a class="btn" href="#">Hoppa över</a></div><p class="status" id="rpst" role="status"></p></form>`;
  $('#rpf').onsubmit=async e=>{e.preventDefault();const ids=[...document.querySelectorAll('#rpf input:checked')].map(i=>i.value),st=$('#rpst');if(!ids.length){st.textContent='Välj minst en spelare.';return}
    st.textContent='Sparar…';try{await rpc('rel_links_set',{p_team:team,p_user:ME.profile.id,p_players:ids});NOTE='Tack! Nu väntar du bara på att en tränare godkänner dig – vi mejlar när du är insläppt.';location.hash='';history.replaceState(null,'',location.pathname+location.search);route()}catch(x){st.textContent=errMsg(x)}};
}
function bindHeaderOnly(){const h=root.querySelector('header.top');if(!h)return;const t=document.createElement('div');t.innerHTML=header();h.replaceWith(t.firstElementChild);bindHeader()}

/* ---------- Klubben (klubbadmin): lag, klubbadmins, personer ---------- */
let CA=null,CK=null;
function clubId(){const ids=ME.admin_clubs.map(c=>c.id);return ids.includes(CK)?CK:CUR&&ids.includes(CUR.club_id)?CUR.club_id:ids[0]}
async function clubPage(){
  CK=clubId();const multi=ME.admin_clubs.length>1;
  root.innerHTML=header()+`<main class="g"><div class="wrap narrow"><h1>Klubben${multi?'':' – '+esc((ME.admin_clubs.find(c=>c.id===CK)||{}).name||'')}</h1>${multi?`<select id="csel" class="tsw" aria-label="Välj klubb">${ME.admin_clubs.map(c=>`<option value="${esc(c.id)}"${c.id===CK?' selected':''}>${esc(c.name)}</option>`).join('')}</select>`:''}<div id="cp"><p class="muted">Laddar…</p></div></div></main>`;
  bindHeader();const cs=$('#csel');if(cs)cs.onchange=()=>{CK=cs.value;clubPage()};
  await reloadClub();
}
async function reloadClub(msg){try{CA=await rpc('club_admin_info',{p_club:CK});CA.vu=await clubVideoUsage();if(location.hash!=='#klubben'||!$('#cp'))return;renderClub();if(msg)$('#cst').textContent=msg}catch(e){const c=$('#cp');if(c)c.textContent='Kunde inte läsa klubben. '+errMsg(e)}}
async function refreshMe(){ME=await rpc('me');
  if(CUR&&!ME.teams.some(t=>t.id===CUR.id)){CUR=null;ROLE=null;DATA.tactics=[];applyTeam(null);const n=ME.teams.find(t=>t.status==='active');if(n){try{const d=await rpc('team_playbook',{p_team:n.id});CUR={...n};ls.set('kv-cur',n.id);load(d)}catch(e){}}}
  else if(CUR){const t=ME.teams.find(x=>x.id===CUR.id);if(t){CUR={...CUR,name:t.name};applyTeam(CUR)}}
  bindHeaderOnly()}
function renderClub(){
  const A=CA,me=ME.profile.id,RL={player:'Spelare',coach:'Tränare'};
  const alink=A.admin_token?HERE()+'?join='+A.admin_token:'';
  const cnt=t=>[t.players+(t.players===1?' spelare':' spelare'),t.coaches+(t.coaches===1?' tränare':' tränare'),t.pending?t.pending+' väntar':'',t.tactics+(t.tactics===1?' kombination':' kombinationer')].filter(Boolean).join(' · ');
  const teamRow=t=>`<div class="mrow" data-t="${esc(t.id)}"><div class="mt"><b class="tn">${esc(t.name)}</b>${t.youth?' <span class="rb">U13</span>':''}<div class="fine">${esc(cnt(t))}</div>${A.vu&&A.vu[t.id]?`<div class="fine vqr">Videor: ${A.vu[t.id].videos} st · ${fmtBytes(A.vu[t.id].used_bytes)} av ${A.vu[t.id].quota_gb} GB <button class="lnk" data-act="vq">Ändra kvot</button></div>`:''}</div>
    <button class="btn sm" data-act="open">Öppna</button><button class="btn sm" data-act="ren">Byt namn</button><button class="btn sm danger" data-act="del">Ta bort</button></div>`;
  const opts=(sel)=>A.teams.map(t=>`<option value="${esc(t.id)}"${t.id===sel?' selected':''}>${esc(t.name)}</option>`).join('');
  const person=p=>`<div class="mrow pr" data-u="${esc(p.user_id)}">${avHTML(p,'sm')}<div class="mt"><b>${esc(fullName(p))}</b>${p.user_id===me?' <span class="muted">(du)</span>':''}
    <div class="pteams">${p.teams.map(m=>`<div class="pt" data-t="${esc(m.team_id)}"><span class="ptn">${esc(m.team)}</span>${m.status==='pending'?'<span class="rb">Väntar</span><button class="btn sm pri" data-act="ok">Godkänn</button>':m.role==='relative'?'<span class="rb">Anhörig</span>':`<select class="prole" aria-label="Roll i ${esc(m.team)}">${['player','coach'].map(r=>`<option value="${r}"${m.role===r?' selected':''}>${RL[r]}</option>`).join('')}</select>`}<button class="btn sm danger" data-act="prm" aria-label="Ta bort ${esc(fullName(p))} ur ${esc(m.team)}">Ta bort</button></div>`).join('')}</div>
    ${A.teams.length>p.teams.length?`<div class="padd"><select class="pat" aria-label="Lägg till ${esc(fullName(p))} i lag"><option value="">Lägg till i lag…</option>${A.teams.filter(t=>!p.teams.some(m=>m.team_id===t.id)).map(t=>`<option value="${esc(t.id)}">${esc(t.name)}</option>`).join('')}</select><select class="par" aria-label="Roll"><option value="player">Spelare</option><option value="coach">Tränare</option></select><button class="btn sm" data-act="padd">Lägg till</button></div>`:''}</div></div>`;
  $('#cp').innerHTML=`<section class="panel"><h3>Lag (${A.teams.length})</h3>${A.teams.map(teamRow).join('')||'<p class="muted">Inga lag ännu.</p>'}
    <div class="lrow" style="margin-top:12px"><input type="text" id="ntn" placeholder="Nytt lag, t.ex. P12" maxlength="60" aria-label="Det nya lagets namn"><button class="btn sm pri" id="ntc">Skapa lag</button></div><p class="fine">Bjud sedan in lagets tränare med en tränarlänk under Laget, eller lägg till någon som redan finns i klubben här nedanför.</p></section>
  <section class="panel"><h3>Klubbadmins (${A.admins.length})</h3><p class="fine">Klubbadmins kan se och hantera alla lag i klubben, skapa lag och utse tränare och andra klubbadmins. De kan inte ändra kombinationer om de inte också är tränare i laget.</p>
    ${A.admins.map(p=>`<div class="mrow" data-u="${esc(p.user_id)}">${avHTML(p,'sm')}<div class="mt"><b>${esc(fullName(p))}</b>${p.user_id===me?' <span class="muted">(du)</span>':''}</div>${A.admins.length>1?`<button class="btn sm danger" data-act="arm">${p.user_id===me?'Lämna klubbadmin':'Ta bort som klubbadmin'}</button>`:''}</div>`).join('')||'<p class="muted">Inga klubbadmins.</p>'}
    <h4 style="margin:14px 0 6px">Bjud in klubbadmin</h4><p class="fine">Den som öppnar länken blir klubbadmin direkt – dela den bara med rätt person.</p>${alink?`<div class="lrow"><input type="text" readonly id="alink" value="${esc(alink)}" aria-label="Länk för klubbadmin"><button class="btn sm" data-copy="alink">Kopiera</button></div><p class="fine">Gäller till ${esc(new Date(A.admin_token_expires).toLocaleString('sv-SE',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}))}.</p>`:''}<button class="btn sm" id="newal">${alink?'Skapa ny länk':'Skapa länk för klubbadmin (gäller 7 dagar)'}</button></section>
  <section class="panel"><h3>Personer i klubben (${A.people.length})</h3><p class="fine">Alla som är med i något av klubbens lag. Ändra roll per lag, ta bort ur ett lag eller lägg till personen i fler lag.</p>${A.people.map(person).join('')||'<p class="muted">Ingen är med i något lag ännu.</p>'}</section>
  <div class="status" id="cst" role="status"></div>`;
  fillAv();
  const cp=$('#cp'),st=$('#cst');
  cp.onclick=async e=>{const b=e.target.closest('button');if(!b)return;
    if(b.dataset.copy){const i=$('#'+b.dataset.copy);try{await navigator.clipboard.writeText(i.value)}catch(x){i.select();document.execCommand('copy')}b.textContent='Kopierad!';setTimeout(()=>{b.textContent='Kopiera'},1600);return}
    const a=b.dataset.act,tr=b.closest('[data-t]'),t=tr&&tr.dataset.t,ur=b.closest('[data-u]'),u=ur&&ur.dataset.u,T=t&&A.teams.find(x=>x.id===t);
    try{
      if(b.id==='ntc'){const n=$('#ntn').value.trim();if(!n){st.textContent='Skriv lagets namn.';$('#ntn').focus();return}st.textContent='Skapar…';await rpc('team_create',{p_club:CK,p_name:n});await refreshMe();return reloadClub(`Laget ${n} är skapat.`)}
      if(b.id==='newal'){await rpc('club_link_admin',{p_club:CK});return reloadClub('Länken är skapad – kopiera den och skicka till personen.')}
      if(a==='open'&&!ur){if(!ME.teams.some(x=>x.id===t))await refreshMe();await switchTeam(t);return}
      if(a==='ren'){const row=b.closest('.mrow'),tn=row.querySelector('.tn');row.querySelector('.mt').innerHTML=`<div class="lrow"><input type="text" class="rn" value="${esc(T.name)}" maxlength="60" aria-label="Nytt namn för ${esc(T.name)}"><button class="btn sm pri" data-act="rensave">Spara</button><button class="btn sm" data-act="rencancel">Avbryt</button></div>`;const i=row.querySelector('.rn');i.focus();i.select();i.onkeydown=ev=>{if(ev.key==='Enter')row.querySelector('[data-act=rensave]').click();if(ev.key==='Escape')renderClub()};return}
      if(a==='vq'){const q=b.closest('.vqr');q.innerHTML=`<span class="lrow"><label class="fine" for="vqn">Videokvot (GB)</label><input type="number" id="vqn" class="num" min="0" max="2000" value="${A.vu[t].quota_gb}"><button class="btn sm pri" data-act="vqsave">Spara</button><button class="btn sm" data-act="rencancel">Avbryt</button></span>`;$('#vqn').focus();return}
      if(a==='vqsave'){const g=parseInt($('#vqn').value,10);st.textContent='Sparar…';await rpc('team_video_quota_set',{p_team:t,p_gb:g});return reloadClub(`Videokvoten för ${T.name} är nu ${g} GB.`)}
      if(a==='rencancel')return renderClub();
      if(a==='rensave'){const n=b.closest('.mrow').querySelector('.rn').value.trim();if(!n)return;st.textContent='Sparar…';await rpc('team_rename',{p_team:t,p_name:n});await refreshMe();return reloadClub(`Laget heter nu ${n}.`)}
      if(a==='del'){if(!b.dataset.c){b.dataset.c=1;b.textContent=T.tactics?`Säker? ${T.tactics} kombinationer raderas också`:'Säker? Laget raderas';return}
        st.textContent='Tar bort…';try{const d=await rpc('videos_list',{p_team:t});const ps=d.videos.flatMap(v=>[v.path,thumbPath(v)]);if(ps.length)await SB.storage.from('videos').remove(ps)}catch(x){}
        await rpc('team_delete',{p_team:t});await refreshMe();return reloadClub(`Laget ${T.name} är borttaget.`)}
      if(a==='arm'){if(!b.dataset.c){b.dataset.c=1;b.textContent='Säker?';return}await rpc('club_admin_remove',{p_club:CK,p_user:u});await refreshMe();
        if(u===me&&!isAdminAny()){location.hash='';return}return reloadClub(u===me?'Du är inte längre klubbadmin.':'Borttagen som klubbadmin.')}
      if(a==='ok'){const ml=await memberApprove(t,u);return reloadClub('Godkänd.'+mailTxt(ml))}
      if(a==='prm'){if(!b.dataset.c){b.dataset.c=1;b.textContent='Säker?';return}await rpc('member_remove',{p_team:t,p_user:u});if(u===me)await refreshMe();return reloadClub('Borttagen ur laget.')}
      if(a==='padd'){const row=b.closest('.padd'),tt=row.querySelector('.pat').value,r=row.querySelector('.par').value;if(!tt){st.textContent='Välj ett lag.';return}
        await rpc('club_member_add',{p_team:tt,p_user:u,p_role:r});if(u===me)await refreshMe();return reloadClub(`Tillagd som ${RL[r].toLowerCase()} i ${A.teams.find(x=>x.id===tt).name}.`)}
    }catch(x){st.textContent=errMsg(x)}};
  cp.onchange=async e=>{if(!e.target.matches('.prole'))return;const t=e.target.closest('[data-t]').dataset.t,u=e.target.closest('[data-u]').dataset.u;
    st.textContent='Sparar…';try{await rpc('member_set',{p_team:t,p_user:u,p_role:e.target.value});if(u===me)await refreshMe();reloadClub('Rollen är ändrad.')}catch(x){st.textContent=errMsg(x)}};
}

/* ---------- Klubbens kombinationer (tränare + klubbadmin): alla lags kombinationer, publicera i fler lag ---------- */
function libClubs(){if(!ME)return[];const m=new Map();(ME.admin_clubs||[]).forEach(c=>m.set(c.id,c.name));
  ME.teams.filter(t=>t.member&&t.role==='coach'&&t.status==='active').forEach(t=>m.set(t.club_id,t.club_name));return[...m].map(([id,name])=>({id,name}))}
let LIB=null,LK=null,LS={tab:'off',team:'',q:'',open:''};
async function libPage(){
  stopView();
  const cl=libClubs();LK=cl.some(c=>c.id===LK)?LK:CUR&&cl.some(c=>c.id===CUR.club_id)?CUR.club_id:cl[0].id;
  root.innerHTML=header()+`<main class="g"><div class="wrap"><div class="homehead"><div><h1>Klubbens kombinationer</h1><p class="muted" style="margin:6px 0 0">Alla lags kombinationer i ${esc((cl.find(c=>c.id===LK)||{}).name||'klubben')}. Publicera en kombination i fler lag – den delas, så ändringar i ursprungslaget syns överallt.</p></div>${cl.length>1?`<select id="lsel" class="tsw" aria-label="Välj klubb">${cl.map(c=>`<option value="${esc(c.id)}"${c.id===LK?' selected':''}>${esc(c.name)}</option>`).join('')}</select>`:''}</div><div id="lp"><p class="muted">Laddar…</p></div></div></main>`;
  bindHeader();const s=$('#lsel');if(s)s.onchange=()=>{LK=s.value;LS.team='';libPage()};
  try{LIB=await rpc('club_tactics',{p_club:LK});LIB.tactics.forEach(x=>{x.t=norm(clone(x.data))})}catch(e){$('#lp').textContent='Kunde inte läsa klubbens kombinationer. '+errMsg(e);return}
  if(location.hash==='#klubbkomb')renderLib();
}
function renderLib(msg){
  const L=LIB,TN=Object.fromEntries(L.teams.map(t=>[t.id,t.name])),q=LS.q.toLowerCase();
  if(LS.team&&!TN[LS.team])LS.team='';
  const list=L.tactics.filter(x=>x.t.type===LS.tab&&(!LS.team||x.team_id===LS.team||x.shared_to.includes(LS.team))&&(!q||(x.t.name+' '+(x.t.call||'')+' '+(x.t.desc||'')+' '+x.team_name).toLowerCase().includes(q)));
  const key=x=>x.team_id+'/'+x.t.id;
  const card=x=>{const t=x.t,k=key(x),others=L.teams.filter(tm=>tm.id!==x.team_id),canAny=others.some(tm=>x.shared_to.includes(tm.id)?(L.is_admin||x.can_share||tm.coach):(L.is_admin||(x.can_share&&tm.coach)));
    return `<div class="card lib" data-k="${esc(k)}"><div class="cimg">${tacThumb(t)}</div><div class="cbody"><h3>${esc(t.name)}</h3>${t.call?`<div class="cs">“${esc(t.call)}”</div>`:''}
    <div><span class="tag own">Skapad av ${esc(x.team_name)}</span>${x.shared_to.map(id=>`<span class="tag src">Även i ${esc(TN[id]||'?')}</span>`).join('')}${t.draft?'<span class="tag draft">UTKAST</span>':''}</div><p>${esc(t.desc||'')}</p>
    <div class="cmeta">${nMoves(t)} · ${fmt(tLen(t))} s</div>
    <div class="lact"><button class="btn sm" data-act="view">Visa</button>${others.length&&canAny?`<button class="btn sm" data-act="pub" aria-expanded="${LS.open===k}">Publicera i lag</button>`:''}</div>
    ${LS.open===k?`<div class="pubbox">${others.map(tm=>{const on=x.shared_to.includes(tm.id),ok=on?(L.is_admin||x.can_share||tm.coach):(L.is_admin||(x.can_share&&tm.coach));return `<label class="chk${ok?'':' dis'}"><input type="checkbox" data-pt="${esc(tm.id)}"${on?' checked':''}${ok?'':' disabled'}>${esc(tm.name)}</label>`}).join('')}<p class="fine">${L.is_admin?'Som klubbadmin kan du publicera i alla lag.':'Du kan publicera ditt lags kombinationer i lag där du också är tränare.'}</p></div>`:''}</div></div>`};
  const counts=t=>L.tactics.filter(x=>x.t.type===LS.tab&&(x.team_id===t||x.shared_to.includes(t))).length;
  $('#lp').innerHTML=`<div class="tabs" role="tablist"><button role="tab" aria-selected="${LS.tab==='off'}" data-tab="off">Anfall</button><button role="tab" aria-selected="${LS.tab==='def'}" data-tab="def">Försvar</button></div>
  <div class="filters"><input type="text" id="lq" placeholder="Sök på namn, call-sign eller lag" value="${esc(LS.q)}"><div class="chips"><button class="chip" data-lt="" aria-pressed="${!LS.team}">Alla lag</button>${L.teams.map(t=>`<button class="chip" data-lt="${esc(t.id)}" aria-pressed="${LS.team===t.id}">${esc(t.name)} (${counts(t.id)})</button>`).join('')}</div></div>
  <div class="cards">${list.map(card).join('')||'<div class="empty">Inga kombinationer här.</div>'}</div><div class="status" id="lst" role="status">${esc(msg||'')}</div>`;
  const lp=$('#lp'),st=$('#lst');
  lp.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{LS.tab=b.dataset.tab;renderLib()});
  lp.querySelectorAll('[data-lt]').forEach(b=>b.onclick=()=>{LS.team=b.dataset.lt;renderLib()});
  const qi=$('#lq');qi.oninput=()=>{LS.q=qi.value;const p=qi.selectionStart;renderLib();const n=$('#lq');n.focus();n.setSelectionRange(p,p)};
  lp.onclick=async e=>{const b=e.target.closest('button[data-act]');if(!b)return;const k=b.closest('[data-k]').dataset.k,x=L.tactics.find(y=>key(y)===k);
    if(b.dataset.act==='pub'){LS.open=LS.open===k?'':k;return renderLib()}
    if(b.dataset.act==='view'){
      if(CUR&&x.team_id===CUR.id){location.hash='#t-'+x.t.id;return}
      const sh=CUR&&DATA.tactics.find(t=>t.src_team===x.team_id&&t.src_id===x.t.id);if(sh){location.hash='#t-'+sh.id;return}
      const v=clone(x.t);v.src_team=x.team_id;v.src_team_name=x.team_name;v.src_id=v.id;v.from_lib=1;openView(v);window.scrollTo(0,0)}};
  lp.onchange=async e=>{const c=e.target.closest('input[data-pt]');if(!c)return;const k=c.closest('[data-k]').dataset.k,x=L.tactics.find(y=>key(y)===k),tm=c.dataset.pt,on=c.checked;
    c.disabled=true;st.textContent='Sparar…';
    try{await rpc('tactic_publish',{p_src_team:x.team_id,p_id:x.t.id,p_team:tm,p_on:on});
      x.shared_to=on?[...x.shared_to,tm]:x.shared_to.filter(i=>i!==tm);
      if(CUR&&tm===CUR.id){try{load(await rpc('team_playbook',{p_team:CUR.id}))}catch(_){}}
      renderLib(`${x.t.name} är ${on?'publicerad i':'borttagen från'} ${TN[tm]}.`)}
    catch(er){c.checked=!on;c.disabled=false;st.textContent=errMsg(er)}};
}
