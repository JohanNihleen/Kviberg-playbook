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
    case 'chat':return {t:`<b>${esc(x.title||'Chatt')}</b>`,s:(x.by&&x.ckind!=='dm'?esc(x.by.first_name||'')+': ':'')+esc(x.body||''),m:x.n>1?x.n+' olästa':'1 oläst'};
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
  root.innerHTML=header()+`<main class="g"><div class="wrap nfw"><h1>Notiser</h1><div id="nfbody"><p class="muted">Hämtar…</p></div></div></main>`;bindHeader();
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
  if(!V.length)html+=`<div class="empty nfe">${navIc('start')}<p>Inget nytt de senaste 30 dagarna.</p></div>`;
  else{let sec='';html+='<div class="panel nfl0">';
    for(const [x,i] of V){const s=nfSec(x.at);if(s!==sec){html+=`<h2 class="nfh">${s}</h2>`;sec=s}html+=nfRow(x,i)}
    html+='</div><p class="muted nfft">Visar de senaste 30 dagarna.</p>'}
  b.innerHTML=html;fillAv();
  b.onclick=e=>{const c=e.target.closest('[data-nff]');if(c){NFF=c.dataset.nff;nfRender();return}
    const r=e.target.closest('[data-nf]');if(!r)return;const x=NF.items[+r.dataset.nf];if(!x)return;
    if(x.k==='mention'&&x.new&&x._m){x._m.seen=true;DATA.mnew=Math.max(0,(DATA.mnew||0)-1);if(MN)MN.list.forEach(m=>{if(String(m.id)===String(x.id))m.seen=true});mnBadge();mnSeenRpc([x._m])}
    x.new=false;if(NF)NF.at=0}}
