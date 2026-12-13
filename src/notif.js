/* ---------- notiscenter (#notiser, nås från kontomenyn) ---------- */
let NF=null,NFF='all',NFT=null;
const NFK={chat:['chatt','Chattar'],pass:['traning','Pass'],ex:['ovningar','Övningar'],tac:['home','Kombinationer'],media:['videor','Media'],tag:['start','Taggningar']};
/* hämta listan; DATA.nnew = sådant som är nytt sedan man senast öppnade notiscentret */
async function nfLoad(){if(!ME||!CUR)return;const team=CUR.id;
  try{const d=await rpc('notif_list',{p_team:team});if(!CUR||CUR.id!==team)return;NF={team,at:Date.now(),seen_at:d.seen_at,items:nfMerge(d)};
    const s=d.seen_at?Date.parse(d.seen_at):0;DATA.nnew=NF.items.filter(x=>x.new&&Date.parse(x.at)>s).length;nfBadge()}catch(e){}}
function nfMerge(d){const L=(d.items||[]).map(x=>({...x}));
  for(const m of d.mentions||[])L.push({k:'mention',id:m.id,src:m.src,kind:m.kind,item_id:m.item_id,at:m.created_at,by:m.by,title:m.title,body:m.body,new:!m.seen,_m:m});
  /* många bilder/videor från samma person samma dag blir en rad */
  const out=[],grp={};
  for(const x of L.sort((a,b)=>Date.parse(b.at)-Date.parse(a.at))){
    if(x.k==='media'){const by=x.by?pName(x.by):'',key=by+'|'+new Date(x.at).toDateString(),g=grp[key];
      if(g){g.n++;if(x.new){g.new=true;if(!g.firstNew)g.firstNew=x.id}if(x.media!=='image')g.vids++;continue}
      grp[key]=x;x.n=1;x.vids=x.media==='image'?0:1;if(x.new)x.firstNew=x.id}
    out.push(x)}
  return out.slice(0,120)}
function nfBadge(){const n=DATA.nnew||0;
  const m=document.querySelector('#nfm');if(m){let b=m.querySelector('.bdg');if(!n){if(b)b.remove()}else{if(!b){b=document.createElement('span');b.className='bdg';m.appendChild(b)}b.textContent=n;b.setAttribute('aria-label',n+(n===1?' ny notis':' nya notiser'))}}
  const s=document.querySelector('.am.acc>summary');if(!s)return;const pend=+(s.dataset.pend||0),t=pend+n;let b=s.querySelector('.acb');
  if(!t){if(b)b.remove()}else{if(!b){b=document.createElement('span');b.className='bdg acb';b.setAttribute('aria-hidden','true');s.appendChild(b)}b.textContent=t}
  s.setAttribute('aria-label','Kontomeny'+(n?`, ${n} ${n===1?'ny notis':'nya notiser'}`:'')+(pend?`, ${pend} väntar på godkännande`:''))}
/* hålls färsk när man rör sig i appen (högst var 30:e sekund) */
function nfMaybe(){if(ME&&CUR&&location.hash!=='#notiser'&&(!NF||NF.team!==CUR.id||Date.now()-NF.at>30e3)){if(NF)NF.at=Date.now();clearTimeout(NFT);NFT=setTimeout(nfLoad,600)}}
window.addEventListener('hashchange',nfMaybe);
function nfGroup(x){return x.k==='mention'||x.k==='com'?'tag':x.k}
function nfHref(x){switch(x.k){
  case 'chat':return '#c-'+x.id;case 'pass':return '#p-'+x.id;
  case 'media':return '#feed-v-'+(x.firstNew||x.id);case 'ex':return '#feed-x-'+x.id;case 'tac':return '#feed-t-'+x.id;
  case 'com':return '#feedc-'+x.kind+'-'+x.item_id;
  case 'mention':return '#'+(x.src==='p'?'feed':'feedc')+'-'+x.kind+'-'+x.item_id}return '#'}
function nfAgo(t){const d=(Date.now()-Date.parse(t))/1000;if(d<60)return 'nu';if(d<3600)return Math.floor(d/60)+' min';if(d<86400)return Math.floor(d/3600)+' tim';
  const days=Math.floor(d/86400);if(days<7)return days===1?'1 dag':days+' dagar';return new Date(t).toLocaleDateString('sv-SE',{day:'numeric',month:'short'})}
function nfSec(t){const a=new Date(t),n=new Date(),day=x=>new Date(x.getFullYear(),x.getMonth(),x.getDate()).getTime(),df=Math.round((day(n)-day(a))/864e5);
  return df<=0?'Idag':df===1?'Igår':df<7?'Den här veckan':'Tidigare'}
const NFW={v:'videon',t:'kombinationen',x:'övningen'};
function nfText(x){const by=x.by?esc(pName(x.by)||'Någon'):'',q=s=>s?`<span class="nfq">${esc(s)}</span>`:'';
  switch(x.k){
    case 'chat':return {t:`<b>${by||'Någon'}</b> nämnde dig i <b>${esc(x.ckind==='dm'?'er privata chatt':x.title||'chatten')}</b>`,s:q(x.body),m:x.n>1?x.n+' omnämnanden':''};
    case 'pass':{const d=x.day?new Date(x.day+'T12:00').toLocaleDateString('sv-SE',{weekday:'short',day:'numeric',month:'short'}):'';
      return {t:`${by?`<b>${by}</b> lade ut ett pass: `:'Nytt pass: '}<b>${esc(x.title)}</b>`,s:esc([d,x.time,x.place].filter(Boolean).join(' · '))}}
    case 'media':{const n=x.n||1,img=n-(x.vids||0);
      const what=n===1?(x.media==='image'?'en bild':'en video'):!x.vids?n+' bilder':img?n+' bilder och videor':n+' videor';
      return {t:`<b>${by||'Någon'}</b> lade upp ${what}${n===1&&x.title?': '+esc(x.title):''}`}}
    case 'ex':return {t:`${by?`<b>${by}</b> lade till övningen `:'Ny övning: '}<b>${esc(x.title)}</b>`};
    case 'tac':return {t:`Kombination: <b>${esc(x.title)}</b>`,s:'Ny eller uppdaterad'};
    case 'com':return {t:`<b>${by||'Någon'}</b> kommenterade ${x.kind==='v'?'din video':'din övning'} <b>${esc(x.title||'')}</b>`,s:q(x.body)};
    case 'mention':return {t:`<b>${by||'Någon'}</b> ${x.src==='p'?'taggade dig i':'nämnde dig i'} ${NFW[x.kind]||''} <b>${esc(x.title||'')}</b>`,s:q(x.body)}}
  return {t:''}}
function nfRow(x,i){const g=nfGroup(x),T=nfText(x);
  const av=x.by?avHTML(x.by,'sm'):`<span class="nfic">${navIc(NFK[g][0])}</span>`;
  return `<a class="nfr${x.new?' new':''}" href="${esc(nfHref(x))}" data-nf="${i}"><span class="nfav">${av}${x.by?`<span class="nfk k${g}">${navIc(NFK[g][0])}</span>`:''}</span>
    <span class="nft"><span class="nfl">${T.t}</span>${T.s?`<span class="nfs">${T.s}</span>`:''}<span class="nfm">${esc(nfAgo(x.at))}${T.m?' · '+esc(T.m):''}</span></span>${x.new?'<i class="nfdot" aria-label="Ny"></i>':''}</a>`}
async function notifPage(){
  root.innerHTML=header()+`<main class="g"><div class="wrap nfw"><div class="nftop"><h1>Notiser</h1><button type="button" class="btn sm" id="nfset">Inställningar</button></div><div id="nfpush"></div><div id="nfbody"><p class="muted">Hämtar…</p></div></div></main>`;bindHeader();
  $('#nfset').onclick=()=>pushSettings();pushCard();
  if(!NF||NF.team!==CUR.id||Date.now()-NF.at>5e3)await nfLoad();
  if(location.hash!=='#notiser')return;
  nfRender();
  /* öppnat: pluppen på avataren nollställs (raderna behåller sin markering tills man öppnar dem) */
  if(DATA.nnew){DATA.nnew=0;nfBadge()}rpc('notif_seen',{p_team:CUR.id}).then(t=>{if(NF)NF.seen_at=t}).catch(()=>{})}
function nfRender(){const b=$('#nfbody');if(!b)return;
  if(!NF){b.innerHTML='<div class="empty">Kunde inte hämta notiserna just nu.</div>';return}
  const L=NF.items,have=new Set(L.map(nfGroup));if(NFF!=='all'&&!have.has(NFF))NFF='all';
  const chips=Object.keys(NFK).filter(k=>have.has(k));
  const V=L.map((x,i)=>[x,i]).filter(([x])=>NFF==='all'||nfGroup(x)===NFF);
  let html=chips.length>1?`<div class="nfch" role="tablist">${['all',...chips].map(k=>`<button type="button" role="tab" data-nff="${k}" aria-selected="${k===NFF}">${k==='all'?'Alla':NFK[k][1]}</button>`).join('')}</div>`:'';
  if(!V.length)html+=`<div class="empty nfe">${navIc('start')}<p>Inget nytt de senaste 14 dagarna.</p></div>`;
  else{let sec='';html+='<div class="panel nfl0">';
    for(const [x,i] of V){const s=nfSec(x.at);if(s!==sec){html+=`<h2 class="nfh">${s}</h2>`;sec=s}html+=nfRow(x,i)}
    html+='</div><p class="muted nfft">Visar de senaste 14 dagarna.</p>'}
  b.innerHTML=html;fillAv();
  b.onclick=e=>{const c=e.target.closest('[data-nff]');if(c){NFF=c.dataset.nff;nfRender();return}
    nfOpen(e)}}
/* en rad öppnas: taggningen räknas som läst och raden tappar sin markering */
function nfOpen(e){const r=e.target.closest('[data-nf]');if(!r||!NF)return;const x=NF.items[+r.dataset.nf];if(!x)return;
  if(x.k==='mention'&&x.new&&x._m){x._m.seen=true;DATA.mnew=Math.max(0,(DATA.mnew||0)-1);if(MN)MN.list.forEach(m=>{if(String(m.id)===String(x.id))m.seen=true});mnBadge();mnSeenRpc([x._m])}
  x.new=false;NF.at=0}
/* ---------- pushnotiser ---------- */
const PUSH_URL=SB_BASE+'/functions/v1/push';
const pushOk=()=>NATIVE?!!NPN:'serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window&&isSecureContext;
const pushIOS=()=>/iP(hone|ad|od)/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const pushStandalone=()=>NATIVE||matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
let PUSHREG=null;
/* ---------- push i iOS-/Android-appen (@capacitor/push-notifications) ---------- */
const NPN=NATIVE?((window.Capacitor.Plugins||{}).PushNotifications||(window.Capacitor.registerPlugin?window.Capacitor.registerPlugin('PushNotifications'):null)):null;
const NPLAT=NATIVE&&window.Capacitor.getPlatform?window.Capacitor.getPlatform():'';
let NPWAIT=null;
async function npSave(tok){for(let i=0;i<60&&!ME;i++)await new Promise(r=>setTimeout(r,1000));if(!ME||!tok)return;
  try{await rpc('push_native_save',{p_token:tok,p_platform:NPLAT==='ios'?'ios':'android',p_sandbox:false});ls.set('kv-ntok',tok)}catch(e){}}
if(NPN){
  NPN.addListener('registration',t=>{const tok=t&&t.value;if(NPWAIT){NPWAIT.ok(tok);NPWAIT=null;return}npSave(tok)});
  NPN.addListener('registrationError',e=>{if(NPWAIT){NPWAIT.no(new Error('Kunde inte aktivera push på enheten.'));NPWAIT=null}});
  NPN.addListener('pushNotificationActionPerformed',a=>{const n=a&&a.notification,d=(n&&n.data)||{},h=d.url||(d.aps&&d.url);if(typeof h==='string'&&h.startsWith('#')&&location.hash!==h)location.hash=h});
  if(NPLAT==='android'&&NPN.createChannel)NPN.createChannel({id:'default',name:'Notiser',importance:4,visibility:1}).catch(()=>{});
  /* tokens kan bytas: registrera om vid start om push redan är på */
  NPN.checkPermissions().then(p=>{if(p.receive==='granted'&&ls.get('kv-ntok'))NPN.register().catch(()=>{})}).catch(()=>{});
}
async function npPerm(){try{return (await NPN.checkPermissions()).receive}catch(e){return 'denied'}}
async function npEnable(){
  let p=await npPerm();if(p==='prompt'||p==='prompt-with-rationale')p=(await NPN.requestPermissions()).receive;
  if(p!=='granted')throw new Error(p==='denied'?'Notiser är avstängda för e-Playbook. Slå på dem i telefonens Inställningar.':'Du behöver tillåta notiser för att få push.');
  const tok=await new Promise((ok,no)=>{NPWAIT={ok,no};NPN.register().catch(no);setTimeout(()=>{if(NPWAIT){NPWAIT=null;no(new Error('Telefonen svarade inte. Försök igen.'))}},15000)});
  await rpc('push_native_save',{p_token:tok,p_platform:NPLAT==='ios'?'ios':'android',p_sandbox:false});ls.set('kv-ntok',tok);return tok}
async function npDisable(){const t=ls.get('kv-ntok');ls.del('kv-ntok');if(t){try{await rpc('push_native_del',{p_token:t})}catch(e){}}try{await NPN.unregister()}catch(e){}}
async function npHas(){return !!ls.get('kv-ntok')&&(await npPerm())==='granted'}
if(!NATIVE&&'serviceWorker' in navigator&&isSecureContext){
  navigator.serviceWorker.register('sw.js').then(r=>{PUSHREG=r}).catch(()=>{});
  navigator.serviceWorker.addEventListener('message',e=>{const h=e.data&&e.data.kvNav;if(typeof h==='string'&&h.startsWith('#')&&location.hash!==h)location.hash=h})}
async function pushCall(o){const r=await fetch(PUSH_URL,{method:'POST',headers:{'Content-Type':'application/json',apikey:SB_KEY,Authorization:'Bearer '+(await token()||SB_KEY)},body:JSON.stringify(o)});
  const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||'push_failed');return d}
/* berätta för servern att något hänt; den räknar själv ut vilka som ska få push (tyst, i bakgrunden) */
function pushSend(kind,ref){if(!ME||ref==null||ref==='')return;pushCall({a:'send',kind,ref:String(ref)}).catch(()=>{})}
async function pushSub(){if(NATIVE)return (await npHas())?{native:1}:null;if(!pushOk())return null;const r=PUSHREG||await navigator.serviceWorker.ready;return r.pushManager.getSubscription()}
const b64u=s=>{const p='='.repeat((4-s.length%4)%4),b=atob((s+p).replace(/-/g,'+').replace(/_/g,'/'));return Uint8Array.from(b,c=>c.charCodeAt(0))};
async function pushEnable(){
  if(NATIVE){if(!NPN)throw new Error('Push stöds inte i den här versionen av appen.');return npEnable()}
  if(!pushOk())throw new Error('Den här webbläsaren stöder inte pushnotiser.');
  const perm=Notification.permission==='granted'?'granted':await Notification.requestPermission();
  if(perm!=='granted')throw new Error(perm==='denied'?'Notiser är blockerade. Tillåt notiser för e-Playbook i telefonens eller webbläsarens inställningar.':'Du behöver tillåta notiser för att få push.');
  const reg=PUSHREG||await navigator.serviceWorker.register('sw.js');await navigator.serviceWorker.ready;
  const{key}=await pushCall({a:'key'});
  let sub=await reg.pushManager.getSubscription();
  if(sub){const k=sub.options&&sub.options.applicationServerKey;if(k&&btoa(String.fromCharCode(...new Uint8Array(k))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')!==key){await sub.unsubscribe();sub=null}}
  if(!sub)sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:b64u(key)});
  const j=sub.toJSON();await rpc('push_sub_save',{p_endpoint:j.endpoint,p_p256dh:j.keys.p256dh,p_auth:j.keys.auth,p_ua:navigator.userAgent.slice(0,300)});
  return sub}
async function pushDisable(){if(NATIVE)return npDisable();const s=await pushSub();if(!s)return;try{await rpc('push_sub_del',{p_endpoint:s.endpoint})}catch(e){}try{await s.unsubscribe()}catch(e){}}
/* kort överst i notiscentret */
async function pushCard(){const el=$('#nfpush');if(!el)return;
  if(!pushOk()){
    el.innerHTML=pushIOS()&&!pushStandalone()?`<div class="nfpc"><b>Få notiser i mobilen</b><p>På iPhone fungerar push när appen ligger på hemskärmen: tryck på <b>Dela</b> <span aria-hidden="true">⬆︎</span> i Safari, välj <b>Lägg till på hemskärmen</b> och öppna e-Playbook därifrån. Aktivera sedan här.</p></div>`:'';return}
  const s=await pushSub().catch(()=>null);
  if(NATIVE){if(s){el.innerHTML='';return}if((await npPerm())==='denied'){el.innerHTML='<div class="nfpc"><b>Notiser är avstängda</b><p>Slå på notiser för e-Playbook i telefonens Inställningar för att få push.</p></div>';return}}
  else if(s&&Notification.permission==='granted'){el.innerHTML='';rpc('push_sub_save',(j=>({p_endpoint:j.endpoint,p_p256dh:j.keys.p256dh,p_auth:j.keys.auth,p_ua:navigator.userAgent.slice(0,300)}))(s.toJSON())).catch(()=>{});return}
  if(!NATIVE&&Notification.permission==='denied'){el.innerHTML='<div class="nfpc"><b>Notiser är blockerade</b><p>Tillåt notiser för e-Playbook i telefonens eller webbläsarens inställningar för att få push.</p></div>';return}
  el.innerHTML=`<div class="nfpc"><div><b>Få notiser i mobilen</b><p>Chattmeddelanden, nya pass, media och taggningar – direkt i telefonen.</p></div><button type="button" class="btn pri" id="nfpon">Aktivera</button><p class="nfpst" id="nfpst" role="status"></p></div>`;
  $('#nfpon').onclick=async e=>{const b=e.currentTarget;b.disabled=true;$('#nfpst').textContent='Aktiverar…';
    try{await pushEnable();el.innerHTML='<div class="nfpc ok"><b>Push är på för den här enheten</b><p>Ändra vad du får notiser om under Inställningar.</p></div>'}catch(x){b.disabled=false;$('#nfpst').textContent=x.message||errMsg(x)}}}
/* inställningar (blad) */
async function pushSettings(){
  const has=pushOk()&&!!(await pushSub().catch(()=>null))&&(NATIVE||Notification.permission==='granted');
  let P={chat:true,pass:true,media:true,tag:true,devices:0};try{P=await rpc('push_prefs_get')}catch(e){}
  const rel=ROLE==='relative';
  const T=[['chat','Chatt','Nya meddelanden i dina chattar'],...(rel?[]:[['pass','Pass','När tränarna lägger ut ett pass'],['media','Media','Nya videor och bilder i laget'],['tag','Taggningar och kommentarer','När någon taggar dig eller kommenterar det du lagt upp']])];
  const body=`<div class="nfps">
    <div class="nfpdev"><div><b>Den här enheten</b><span>${has?'Push är på':pushOk()?'Push är av':pushIOS()&&!pushStandalone()?'Lägg appen på hemskärmen först':NATIVE?'Push i appen kommer snart':'Stöds inte i den här webbläsaren'}</span></div>${pushOk()?`<button type="button" class="btn sm${has?'':' pri'}" id="psdev">${has?'Stäng av':'Aktivera'}</button>`:''}</div>
    <h3>Skicka push om</h3>${T.map(([k,l,d])=>`<label class="nfpt"><span><b>${l}</b><small>${d}</small></span><input type="checkbox" data-pk="${k}"${P[k]?' checked':''}></label>`).join('')}
    ${has?'<button type="button" class="btn sm" id="pstest">Skicka en testnotis</button>':''}<p class="nfpst" id="psst" role="status"></p></div>`;
  chSheet('Notisinställningar',body);
  const w=$('.chsheet'),st=t=>{const p=w.querySelector('#psst');if(p)p.textContent=t};
  w.querySelectorAll('[data-pk]').forEach(c=>c.onchange=async()=>{const o={};w.querySelectorAll('[data-pk]').forEach(x=>o[x.dataset.pk]=x.checked);
    try{await rpc('push_prefs_set',{p:o});st('Sparat.')}catch(e){st(errMsg(e))}});
  const dv=w.querySelector('#psdev');if(dv)dv.onclick=async()=>{dv.disabled=true;st(has?'Stänger av…':'Aktiverar…');
    try{if(has)await pushDisable();else await pushEnable();chSheetClose();pushSettings();pushCard()}catch(x){dv.disabled=false;st(x.message||errMsg(x))}};
  const ts=w.querySelector('#pstest');if(ts)ts.onclick=async()=>{ts.disabled=true;st('Skickar…');
    try{const d=await pushCall({a:'test'});st(d.sent?'Skickat – notisen ska komma inom några sekunder.':'Ingen enhet tog emot notisen. Prova att stänga av och aktivera igen.')}catch(x){st(x.message||errMsg(x))}finally{ts.disabled=false}}}
