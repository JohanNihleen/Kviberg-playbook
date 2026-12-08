/* ---------- träning: Lagets övningar + träningspass ---------- */
let TR=null,TS={tab:'pass',old:false},PE=null,XBACK=null;
const trMgr=()=>ROLE==='coach'||ROLE==='clubadmin';
const WDN=['sön','mån','tis','ons','tors','fre','lör'];
const trToday=()=>new Date().toLocaleDateString('sv-SE');
function trDay(d){if(!d)return'';const x=new Date(d+'T12:00:00');return WDN[x.getDay()]+' '+x.getDate()+' '+MON[x.getMonth()]+(x.getFullYear()!==new Date().getFullYear()?' '+x.getFullYear():'')}
function trGroups(bl){const g=[];(bl||[]).forEach((b,i)=>{if(b.par&&g.length)g[g.length-1].push(b);else g.push([b])});return g}
/* stationer där grupperna roterar: grupp g kör station (g+varv)%n i varv nr varv */
function trRot(g){return g.length>1&&!!g[0].rot}
function trGMin(g){const m=Math.max(0,...g.map(b=>+b.min||0));return trRot(g)?m*g.length:m}
function trGrpName(i){return 'Grupp '+('ABCDEFGHIJKL'[i]||i+1)}
function trRotSeq(n,gi){return [...Array(n)].map((_,r)=>(gi+r)%n)}
function trClk(t){t=((t%1440)+1440)%1440;return String(Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0')}
/* t0 = passets klockslag i minuter när stationerna börjar (null utan starttid) */
function trRotTable(g,t0){const n=g.length,m=Math.max(0,...g.map(b=>+b.min||0));
  return `<table class="trrot"><thead><tr><th></th>${[...Array(n)].map((_,r)=>`<th>${!m?'Varv '+(r+1):t0!=null?`${trClk(t0+r*m)}–${trClk(t0+(r+1)*m)}`:`${r*m}–${(r+1)*m} min`}</th>`).join('')}</tr></thead><tbody>${[...Array(n)].map((_,gi)=>`<tr><th>${trGrpName(gi)}</th>${trRotSeq(n,gi).map(k=>`<td><b>${k+1}</b> ${esc(trBlk(g[k]).name)}</td>`).join('')}</tr>`).join('')}</tbody></table>`}
function trStHead(g){const m=Math.max(0,...g.map(b=>+b.min||0));return trRot(g)?`Stationer · grupperna roterar · ${g.length} × ${m} min`:`Stationer samtidigt · ${m} min`}
function trTotal(s){return trGroups(s.blocks).reduce((n,g)=>n+trGMin(g),0)}
function trEnd(s){if(!s.start)return'';const[h,m]=s.start.split(':').map(Number),t=h*60+m+trTotal(s);return String(Math.floor(t/60)%24).padStart(2,'0')+':'+String(t%60).padStart(2,'0')}
function trWhen(s){const n=trTotal(s);return[s.template?'Mall':trDay(s.day),s.start?s.start+(n?'–'+trEnd(s):''):'',s.place,n?n+' min':''].filter(Boolean).join(' · ')}
async function trLoad(){
  let d;
  if(ME)d=await rpc('tr_list',{p_team:CUR.id});else d=DATA.training||{};
  TR={team:CUR.id,sessions:d.sessions||[],templates:d.templates||[],team_ex:d.team_ex||[],ex:new Map()};
  for(const e of d.exercises||[]){e.anim=xNorm(e.anim);e.data=e.data||{};TR.ex.set(e.id,e)}
  if(ME){DATA.tnew=d.tnew||0;trBadge()}
}
const trReady=()=>TR&&CUR&&TR.team===CUR.id;
async function trEnsure(){if(!trReady())await trLoad()}
function trBadge(){const a=document.querySelector('.tnav a[data-nav=traning]');if(!a)return;let b=a.querySelector('.bdg');const n=ME?DATA.tnew||0:0;
  if(!n){if(b)b.remove();return}if(!b){b=document.createElement('span');b.className='bdg';a.appendChild(b)}b.textContent=n;b.setAttribute('aria-label',n+' nya pass')}
function trLoading(t){root.innerHTML=header()+`<main class="g"><div class="wrap"><div id="trp"><p class="muted">${esc(t)}</p></div></div></main>`;bindHeader()}
function trBlk(b){
  if(b.k==='ex'){const e=TR&&TR.ex.get(b.ref);return e?{e,name:e.name}:{name:'Borttagen övning',gone:1}}
  if(b.k==='tac'){const t=DATA.tactics.find(x=>x.id===b.ref);return t?{t,name:t.name}:{name:(b.name||'Kombination')+' (finns inte i lagets playbook)',gone:1}}
  if(b.k==='vid')return{vid:1,name:b.name||'Video'};
  return{name:b.name||''}
}
/* videoblock: {k:'vid', ref:video-id, name, yt (youtube-id), th (har tumnagel), tm (videons lag), at (start i sekunder)} */
const trVHref=b=>'#v-'+b.ref+(b.at?'@'+Math.floor(b.at):'');
const trVThumb=b=>b.yt?` data-yt="${esc(b.yt)}"`:b.th&&b.tm?` data-thumb="${esc(b.tm+'/'+b.ref+'.jpg')}"`:'';
const trVSub=b=>[b.at?'Från '+fmtDur(b.at):'',b.yt?'YouTube':''].filter(Boolean).join(' · ');
function trAtParse(v){v=String(v||'').trim();if(!v)return null;const p=v.split(':').map(x=>+x);if(p.some(x=>!isFinite(x)||x<0))return NaN;return p.reduce((a,x)=>a*60+x,0)}

/* ---------- översikt ---------- */
async function trPage(){
  trLoading('Laddar träning…');
  try{await trEnsure()}catch(e){const p=$('#trp');if(p)p.textContent='Kunde inte läsa träningen. '+errMsg(e);return}
  if(location.hash==='#traning')trRender();
}
function trCard(s){
  return `<a class="card trcard" href="#p-${esc(s.id)}"><div class="cbody"><div class="trd">${esc(s.template?'Mall':trDay(s.day))}${s.start?' · '+esc(s.start):''}</div><h3>${esc(s.title||(s.template?'Mall utan namn':'Träning'))}</h3>
  <div>${!s.template&&!s.published?'<span class="tag draft">Utkast – syns bara för tränare</span>':''}${ME&&s.published&&!s.seen?'<span class="tag vnew">Ny</span>':''}${s.template&&s.src_team_name?`<span class="tag">Från ${esc(s.src_team_name)}</span>`:''}</div>
  <div class="cmeta">${esc([s.place,trTotal(s)?trTotal(s)+' min':'',(s.blocks||[]).length+((s.blocks||[]).length===1?' block':' block')].filter(Boolean).join(' · '))}</div></div></a>`;
}
function trExCard(e){const d=e.data;return `<a class="card xcard" href="#to-${esc(e.id)}"><div class="cimg xcimg">${xStill(e.anim,-1)}</div><div class="cbody"><h3>${esc(e.name)}</h3><div>${(d.cats||[]).map(c=>`<span class="tag">${esc(c)}</span>`).join('')}</div>${d.desc?`<p>${esc(d.desc)}</p>`:''}<div class="cmeta">${esc(xMeta(e))}</div></div></a>`}
function trRender(){
  const m=trMgr(),today=trToday(),nt=NOTE;NOTE='';
  if(!m&&TS.tab==='mall')TS.tab='pass';
  const up=TR.sessions.filter(s=>s.day>=today).sort((a,b)=>(a.day+(a.start||'')).localeCompare(b.day+(b.start||''))),old=TR.sessions.filter(s=>!(s.day>=today));
  const tex=TR.team_ex.map(id=>TR.ex.get(id)).filter(Boolean);
  let body='';
  if(TS.tab==='pass')body=`<h2 class="trh">Kommande pass</h2><div class="cards trcards">${up.map(trCard).join('')||`<div class="empty">Inga kommande pass${m?' – skapa ett med “+ Nytt pass”.':'.'}</div>`}</div>
    ${old.length?`<h2 class="trh">Tidigare pass</h2><div class="cards trcards">${(TS.old?old:old.slice(0,6)).map(trCard).join('')}</div>${old.length>6&&!TS.old?'<button class="btn" id="trold">Visa alla tidigare pass</button>':''}`:''}`;
  else if(TS.tab==='ex')body=`${m?'<div class="lrow trtop"><button class="btn" id="trexadd">+ Lägg till ur Övningsbanken</button></div><div id="trexpick"></div>':''}<div class="cards">${tex.map(trExCard).join('')||`<div class="empty">Inga övningar utvalda än${m?' – lägg till ur Övningsbanken.':'.'}</div>`}</div>`;
  else body=`<p class="muted">Mallar är pass utan datum som alla tränare i ${esc(CUR.club_name||'klubben')} kan använda. Spara ett pass som mall från passets sida.</p><div class="cards trcards">${TR.templates.map(trCard).join('')||'<div class="empty">Klubben har inga mallar än.</div>'}</div>`;
  $('#trp').innerHTML=`${nt?`<div class="note">${esc(nt)}</div>`:''}<div class="homehead"><div><h1>Träning</h1><p class="muted" style="margin:6px 0 0">Lagets träningspass och övningar.</p></div>${m?'<button class="btn pri" id="trnew">+ Nytt pass</button>':''}</div>
  <div class="tabs" role="tablist"><button role="tab" aria-selected="${TS.tab==='pass'}" data-trt="pass">Pass</button><button role="tab" aria-selected="${TS.tab==='ex'}" data-trt="ex">Lagets övningar</button>${m?`<button role="tab" aria-selected="${TS.tab==='mall'}" data-trt="mall">Mallar</button>`:''}</div>${body}`;
  root.querySelectorAll('[data-trt]').forEach(b=>b.onclick=()=>{TS.tab=b.dataset.trt;trRender()});
  const nw=$('#trnew');if(nw)nw.onclick=()=>peOpen({id:null,template:false,published:false,day:today,start:'',place:'',title:'',note:'',blocks:[]});
  const ol=$('#trold');if(ol)ol.onclick=()=>{TS.old=true;trRender()};
  const xa=$('#trexadd');if(xa)xa.onclick=()=>trPicker($('#trexpick'),{title:'Välj övningar till laget',picked:id=>TR.team_ex.includes(id),
    onPick:async(e,b)=>{const on=!TR.team_ex.includes(e.id);b.disabled=true;try{await rpc('tr_team_ex',{p_team:CUR.id,p_ex:e.id,p_on:on});if(on){TR.team_ex.push(e.id);TR.ex.set(e.id,e)}else TR.team_ex=TR.team_ex.filter(x=>x!==e.id);b.setAttribute('aria-pressed',on)}catch(x){alert(errMsg(x))}b.disabled=false},
    onClose:()=>trRender()});
}
/* lista ur banken (tränare) */
async function trPicker(el,o){
  if(!el)return;el.innerHTML='<p class="muted">Laddar övningsbanken…</p>';
  try{if(!XB||XB.team!==CUR.id)await xLoad()}catch(x){el.textContent=errMsg(x);return}
  let q='';
  el.innerHTML=`<div class="panel trpick"><div class="lrow"><b style="flex:1">${esc(o.title)}</b><button class="btn sm" type="button" data-close>Klar</button></div><input type="text" class="trpq" placeholder="Sök på namn, kategori eller tagg" aria-label="Sök övning"><div class="trpl"></div></div>`;
  const draw=()=>{const L=XB.exercises.filter(e=>!q||(e.name+' '+(e.data.tags||[]).join(' ')+' '+(e.data.cats||[]).join(' ')).toLowerCase().includes(q))
      .sort((a,b)=>(TR.team_ex.includes(b.id)-TR.team_ex.includes(a.id))||a.name.localeCompare(b.name,'sv'));
    el.querySelector('.trpl').innerHTML=L.map(e=>`<button type="button" class="trpi" data-x="${esc(e.id)}" aria-pressed="${!!o.picked(e.id)}"><span class="trpimg">${xStill(e.anim,-1)}</span><span class="trpt"><b>${esc(e.name)}</b><small>${esc([TR.team_ex.includes(e.id)?'Lagets övning':'',(e.data.cats||[]).join(', '),xMeta(e)].filter(Boolean).join(' · '))}</small></span></button>`).join('')||'<p class="muted">Inga övningar hittades.</p>';
    el.querySelectorAll('[data-x]').forEach(b=>b.onclick=()=>o.onPick(XB.exercises.find(e=>e.id===b.dataset.x),b))};
  el.querySelector('[data-close]').onclick=()=>{el.innerHTML='';if(o.onClose)o.onClose()};
  const qi=el.querySelector('.trpq');qi.oninput=()=>{q=qi.value.toLowerCase();draw()};draw();qi.focus();
}

/* ---------- ett pass ---------- */
function trBlockHTML(b,stn){
  const r=trBlk(b),min=b.min?`<span class="trmin">${esc(b.min)} min</span>`:'';
  let img='',sub='';
  if(r.e){img=`<a class="trimg" href="#to-${esc(r.e.id)}" aria-label="Öppna övningen ${esc(r.e.name)}">${xStill(r.e.anim,-1)}</a>`;const d=r.e.data;sub=(d.org?`<h4>Organisation</h4><p>${esc(d.org)}</p>`:'')+(d.coach?`<h4>Coachningspunkter</h4><p>${esc(d.coach)}</p>`:'')}
  else if(r.t){img=`<a class="trimg" href="#t-${esc(r.t.id)}" aria-label="Öppna kombinationen ${esc(r.t.name)}">${miniSVG(r.t)}</a>`;sub=r.t.call?`<p class="cs">“${esc(r.t.call)}”</p>`:''}
  const vOk=r.vid&&!!ME;
  if(r.vid){img=vOk?`<a class="trimg trvid" href="${esc(trVHref(b))}"${trVThumb(b)} aria-label="Spela videon ${esc(r.name)}"><span class="vbig" aria-hidden="true">▶</span></a>`:'';
    sub=(trVSub(b)?`<p class="fine">${esc(trVSub(b))}</p>`:'')+(ME?'':'<p class="fine">Videon kan bara ses av den som är inloggad i laget.</p>')}
  const kind=b.k==='ex'?'Övning':b.k==='tac'?'Kombination':b.k==='vid'?'Video':'';
  return `<article class="trb${r.gone?' gone':''}">${img}<div class="trbt"><div class="trbh">${stn?`<span class="trstn">Station ${stn}</span>`:''}${min}${kind?`<span class="trk">${kind}</span>`:''}</div><h3>${r.e?`<a href="#to-${esc(r.e.id)}">${esc(r.name)}</a>`:r.t?`<a href="#t-${esc(r.t.id)}">${esc(r.name)}</a>`:vOk?`<a href="${esc(trVHref(b))}">${esc(r.name)}</a>`:esc(r.name)}</h3>${b.note?`<p class="trnote">${esc(b.note)}</p>`:''}${sub}</div></article>`;
}
function trT0s(s){const G=trGroups(s.blocks);if(!s.start)return G.map(()=>null);const[h,mm]=s.start.split(':').map(Number);let t=h*60+mm;return G.map(g=>{const a=t;t+=trGMin(g);return a})}
function trBlocksHTML(s){const T=trT0s(s);return trGroups(s.blocks).map((g,gi)=>g.length>1?`<section class="trst"><div class="trsth">${trStHead(g)}</div>${trRot(g)?`<div class="trrotw">${trRotTable(g,T[gi])}</div>`:''}<div class="trstg">${g.map((b,k)=>trBlockHTML(b,trRot(g)?k+1:0)).join('')}</div></section>`:trBlockHTML(g[0])).join('')||'<div class="empty">Passet har inga block än.</div>'}
async function trSessionPage(id){
  if(!trReady()){trLoading('Laddar passet…');try{await trLoad()}catch(e){const p=$('#trp');if(p)p.textContent='Kunde inte läsa passet. '+errMsg(e);return}}
  if(location.hash!=='#p-'+id)return;
  const s=TR.sessions.find(x=>x.id===id)||TR.templates.find(x=>x.id===id);
  if(!s){NOTE='Passet finns inte längre.';location.hash='#traning';return}
  const m=trMgr()&&s.can_edit,nt=NOTE;NOTE='';
  const others=ME&&trMgr()&&!s.template?ME.teams.filter(t=>t.status==='active'&&t.id!==CUR.id&&(t.role==='coach'||t.role==='clubadmin')):[];
  root.innerHTML=header()+`<main class="g"><div class="wrap">${nt?`<div class="note">${esc(nt)}</div>`:''}
  <a class="back" href="#traning">← Träning</a><div class="trhead"><div><h1>${esc(s.title||(s.template?'Mall utan namn':'Träning'))}</h1>
  <p class="trwhen">${esc(trWhen(s))}</p><div>${!s.template&&!s.published?'<span class="tag draft">Utkast – syns bara för tränare</span>':''}${s.template?`<span class="tag">Mall${s.src_team_name?' från '+esc(s.src_team_name):''}</span>`:''}</div>
  ${s.note?`<p class="trsnote">${esc(s.note)}</p>`:''}</div>
  <div class="xbtns trbtns">${s.template&&trMgr()?'<button class="btn pri" id="truse">Använd mallen</button>':''}${m?'<button class="btn" id="tred">Redigera</button>':''}${m&&!s.template?`<button class="btn${s.published?'':' pri'}" id="trpub">${s.published?'Gör till utkast':'Publicera för laget'}</button>`:''}
  ${trMgr()&&!s.template?'<button class="btn" id="trcp">Kopiera pass</button><button class="btn" id="trtpl">Spara som mall</button>':''}${others.length?`<details class="am trto"><summary class="btn">Kopiera till annat lag</summary><div class="amenu">${others.map(t=>`<button type="button" data-to="${esc(t.id)}">${esc(t.name)}<small>${esc(t.club_name||'')}</small></button>`).join('')}</div></details>`:''}
  <button class="btn" id="trpr">Skriv ut</button><button class="btn" id="trprc">Skriv ut kompakt</button>${m?'<button class="btn danger" id="trdel">Ta bort</button>':''}</div></div>
  <div class="status" id="trst" role="status"></div>
  <div class="trblocks">${trBlocksHTML(s)}</div></div></main>`;
  bindHeader();if(ME&&(s.blocks||[]).some(b=>b.k==='vid'))vThumbs();
  const st=t=>{const e=$('#trst');if(e)e.textContent=t};
  const body=x=>({template:!!x.template,published:!!x.published,day:x.day||null,start:x.start||null,place:x.place||'',title:x.title||'',note:x.note||'',blocks:x.blocks||[]});
  const u=$('#truse');if(u)u.onclick=()=>peOpen({...clone(s),id:null,template:false,published:false,day:trToday()});
  const ed=$('#tred');if(ed)ed.onclick=()=>peOpen(clone(s));
  const pb=$('#trpub');if(pb)pb.onclick=async()=>{pb.disabled=true;st('Sparar…');try{await rpc('tr_save',{p_team:CUR.id,p_id:s.id,p_body:body({...s,published:!s.published})});s.published=!s.published;NOTE=s.published?'Passet är publicerat – laget ser det nu.':'Passet är ett utkast igen.';trSessionPage(s.id)}catch(e){pb.disabled=false;st(errMsg(e))}};
  const cp=$('#trcp');if(cp)cp.onclick=()=>peOpen({...clone(s),id:null,published:false,day:'',title:s.title});
  const tp=$('#trtpl');if(tp)tp.onclick=async()=>{tp.disabled=true;st('Sparar mallen…');try{await rpc('tr_save',{p_team:CUR.id,p_id:null,p_body:body({...s,template:true,published:false,day:null})});TR=null;NOTE='Passet är sparat som mall i klubben.';TS.tab='mall';location.hash='#traning'}catch(e){tp.disabled=false;st(errMsg(e))}};
  root.querySelectorAll('[data-to]').forEach(b=>b.onclick=async()=>{b.closest('details').open=false;const t=others.find(x=>x.id===b.dataset.to);st('Kopierar…');
    try{await rpc('tr_save',{p_team:t.id,p_id:null,p_body:body({...s,published:false})});st(`Kopierat till ${t.name} som utkast.`)}catch(e){st(errMsg(e))}});
  $('#trpr').onclick=()=>trPrint(s,false);$('#trprc').onclick=()=>trPrint(s,true);
  const dl=$('#trdel');if(dl)dl.onclick=async()=>{if(!dl.dataset.c){dl.dataset.c=1;dl.textContent='Säker? Ta bort';return}
    try{await rpc('tr_delete',{p_team:CUR.id,p_id:s.id});TR.sessions=TR.sessions.filter(x=>x.id!==s.id);TR.templates=TR.templates.filter(x=>x.id!==s.id);NOTE=s.template?'Mallen är borttagen.':'Passet är borttaget.';location.hash='#traning'}catch(e){dl.textContent='Ta bort';delete dl.dataset.c;st(errMsg(e))}};
  if(ME&&s.published&&!s.seen){s.seen=true;const cnt=s.day>=trToday();rpc('tr_seen',{p_team:CUR.id,p_id:s.id}).then(()=>{if(cnt){DATA.tnew=Math.max(0,(DATA.tnew||0)-1);trBadge()}}).catch(()=>{})}
}
/* övning öppnad från Träning (alla roller, även lagkod) */
async function trExPage(id){
  if(!trReady()){trLoading('Laddar övningen…');try{await trLoad()}catch(e){const p=$('#trp');if(p)p.textContent='Kunde inte läsa övningen. '+errMsg(e);return}}
  if(location.hash!=='#to-'+id)return;
  let e=TR.ex.get(id);
  if(!e&&ME){try{e=await rpc('tr_ex_get',{p_team:CUR.id,p_id:id});e.anim=xNorm(e.anim);e.data=e.data||{};TR.ex.set(e.id,e)}catch(er){e=null}if(location.hash!=='#to-'+id)return}
  if(!e){NOTE='Övningen finns inte längre.';location.hash='#traning';return}
  XBACK=['#traning','← Träning'];try{xView(e)}finally{XBACK=null}
}
/* knapp i övningsvyn: lägg till/ta bort i Lagets övningar */
async function trExToggle(e){
  const b=$('#xtm');if(!b)return;try{await trEnsure()}catch(x){return}if(!b.isConnected)return;
  const set=()=>{const on=TR.team_ex.includes(e.id);b.textContent=on?'✓ I Lagets övningar':'+ Lagets övningar';b.setAttribute('aria-pressed',on);b.hidden=false};set();
  b.onclick=async()=>{const on=!TR.team_ex.includes(e.id);b.disabled=true;try{await rpc('tr_team_ex',{p_team:CUR.id,p_ex:e.id,p_on:on});if(on){TR.team_ex.push(e.id);TR.ex.set(e.id,e)}else TR.team_ex=TR.team_ex.filter(x=>x!==e.id);set()}catch(x){alert(errMsg(x))}b.disabled=false};
}

/* ---------- utskrift ---------- */
function trPB(b,compact,stn){
  const r=trBlk(b),min=(stn?'St. '+stn+(b.min?' · ':''):'')+(b.min?b.min+' min':'');
  if(compact)return `<div class="trpc"><b>${esc(min)}</b><span>${r.vid?'Video: ':''}${esc(r.name)}${r.vid&&b.at?' (från '+fmtDur(b.at)+')':''}${b.note?' – '+esc(b.note):''}</span></div>`;
  let x='';
  if(r.e){const d=r.e.data;x=`<div class="trpimg">${xStill(r.e.anim,-1)}</div>${d.org?`<h4>Organisation</h4><p>${esc(d.org)}</p>`:''}${d.coach?`<h4>Coachningspunkter</h4><p>${esc(d.coach)}</p>`:''}`}
  else if(r.t)x=`<div class="trpimg">${miniSVG(r.t)}</div>${r.t.call?`<p>Call-sign: “${esc(r.t.call)}”</p>`:''}`;
  else if(r.vid)x=`<p>Video i appen${trVSub(b)?' · '+esc(trVSub(b)):''}</p>`;
  return `<section class="trpb"><h3>${min?`<span>${esc(min)}</span> `:''}${esc(r.name)}</h3>${b.note?`<p class="trpn">${esc(b.note)}</p>`:''}${x}</section>`;
}
function trPrint(s,compact){
  const head=`<header class="trph"><h1>${esc(s.title||'Träning')}</h1><p>${esc([CUR.name,trWhen(s)].filter(Boolean).join(' · '))}</p>${s.note?`<p>${esc(s.note)}</p>`:''}</header>`;
  const T=trT0s(s),body=trGroups(s.blocks).map((g,gi)=>g.length>1?`<div class="trpst${compact?' c':''}"><div class="trpsth">${trStHead(g)}</div>${trRot(g)?`<div class="trprot">${trRotTable(g,T[gi])}</div>`:''}${g.map((b,k)=>trPB(b,compact,trRot(g)?k+1:0)).join('')}</div>`:trPB(g[0],compact)).join('');
  xPrint([`<div class="trpr${compact?' compact':''}">${head}${body}</div>`]);
}

/* ---------- passeditor ---------- */
function peOpen(s){s=clone(s);s.blocks=(s.blocks||[]).map(b=>({...b}));PE={s,pick:null};location.hash==='#pass-edit'?peRender():(location.hash='#pass-edit')}
function peRender(){
  if(!PE)return;const s=PE.s,tpl=s.template,n=trTotal(s);
  root.innerHTML=header()+`<main class="g"><div class="wrap narrow2">
  <div class="edtop"><div class="names"><span class="muted">${tpl?(s.id?'Redigerar mall':'Ny mall'):s.id?'Redigerar pass':'Nytt pass'}</span><input class="ename" id="petitle" value="${esc(s.title||'')}" maxlength="80" placeholder="Rubrik eller tema (valfritt)" aria-label="Rubrik eller tema"></div>
  <div class="act2"><button class="btn" id="pecancel">Avbryt</button>${tpl?'<button class="btn pri" id="pesave">Spara mallen</button>':`<button class="btn" id="pedraft">${s.published?'Gör till utkast och spara':'Spara utkast'}</button><button class="btn pri" id="pepub">${s.published?'Spara':'Publicera för laget'}</button>`}</div></div>
  <div class="status" id="pest" role="status"></div>
  <div class="panel"><div class="row3">${tpl?'':`<div><label class="f" for="peday">Datum</label><input type="date" id="peday" value="${esc(s.day||'')}"></div>`}<div><label class="f" for="pestart">Starttid</label><input type="time" id="pestart" value="${esc(s.start||'')}"></div><div><label class="f" for="peplace">Plats (valfritt)</label><input type="text" id="peplace" maxlength="80" value="${esc(s.place||'')}"></div></div>
  <label class="f" for="penote">Anteckning till laget (valfritt)</label><textarea id="penote" rows="2" maxlength="2000">${esc(s.note||'')}</textarea></div>
  <h2 class="trh">Block <span class="muted" id="petot">${n?'Totalt '+n+' min'+(s.start?' · '+s.start+'–'+trEnd(s):''):''}</span></h2>
  <ol class="peblocks">${s.blocks.map((b,i)=>{const r=trBlk(b),gs=!(b.par&&i)&&s.blocks[i+1]&&s.blocks[i+1].par,G=gs?trGroups(s.blocks.slice(i))[0]:null;return `<li class="pe${b.par&&i?' par':''}${gs?' pest':''}" data-i="${i}">
    <div class="pehd"><span class="trk">${b.k==='ex'?'Övning':b.k==='tac'?'Kombination':b.k==='vid'?'Video':'Fritext'}</span>${b.k==='txt'?`<input type="text" data-f="name" maxlength="120" value="${esc(b.name||'')}" placeholder="Rubrik, t.ex. Uppvärmning – jogg och rörlighet" aria-label="Rubrik">`:`<b class="${r.gone?'gone':''}">${esc(r.name)}</b>`}
    <span class="pebt"><button class="ib" data-a="up" aria-label="Flytta upp"${i?'':' disabled'}>↑</button><button class="ib" data-a="dn" aria-label="Flytta ner"${i<s.blocks.length-1?'':' disabled'}>↓</button><button class="ib" data-a="rm" aria-label="Ta bort blocket">✕</button></span></div>
    <div class="perow"><label>Minuter <input type="number" data-f="min" min="0" max="300" value="${esc(b.min||'')}"></label>${b.k==='vid'?`<label>Start i videon <input type="text" class="peat" data-f="at" inputmode="numeric" maxlength="8" value="${b.at?fmtDur(b.at):''}" placeholder="t.ex. 12:30" aria-label="Starttid i videon, minuter och sekunder"></label>`:''}<input type="text" data-f="note" maxlength="1000" value="${esc(b.note||'')}" placeholder="Anteckning (valfritt)" aria-label="Anteckning">
    ${i?`<label class="pepar"><input type="checkbox" data-f="par"${b.par?' checked':''}> Samtidigt som blocket ovan (station)</label>`:''}</div>
    ${gs?`<div class="perot"><label class="pepar"><input type="checkbox" data-f="rot"${b.rot?' checked':''}> Dela in i grupper som byter station</label><span class="muted">${b.rot?esc(G.map((_,gi)=>trGrpName(gi)+': '+trRotSeq(G.length,gi).map(k=>trBlk(G[k]).name).join(' → ')).join(' · ')):`Grupp A börjar här, Grupp B på nästa station – alla byter samtidigt (${G.length} × stationstiden).`}</span></div>`:''}</li>`}).join('')}</ol>
  ${s.blocks.length?'':'<div class="empty">Lägg till övningar, kombinationer, videor eller fritext.</div>'}
  <div class="lrow peadd"><button class="btn" id="peaex">+ Övning</button><button class="btn" id="peatac">+ Kombination</button>${ME?'<button class="btn" id="peavid">+ Video</button>':''}<button class="btn" id="peatxt">+ Fritext</button></div>
  <div id="pepick"></div></div></main>`;
  bindHeader();
  const st=t=>{const e=$('#pest');if(e)e.textContent=t};
  const tot=()=>{const n=trTotal(s),e=$('#petot');if(e)e.textContent=n?'Totalt '+n+' min'+(s.start?' · '+s.start+'–'+trEnd(s):''):''};
  $('#petitle').oninput=e=>{s.title=e.target.value};
  const dy=$('#peday');if(dy)dy.onchange=e=>{s.day=e.target.value};
  $('#pestart').onchange=e=>{s.start=e.target.value;tot()};
  $('#peplace').oninput=e=>{s.place=e.target.value};$('#penote').oninput=e=>{s.note=e.target.value};
  root.querySelectorAll('li.pe').forEach(li=>{const i=+li.dataset.i,b=s.blocks[i];
    li.querySelectorAll('[data-f]').forEach(inp=>{const f=inp.dataset.f;inp.oninput=inp.onchange=()=>{if(f==='par'||f==='rot'){b[f]=inp.checked;peRender();return}else if(f==='at'){const a=trAtParse(inp.value);b.at=a;inp.setCustomValidity(Number.isNaN(a)?'Skriv minuter:sekunder, t.ex. 12:30':'')}else if(f==='min')b.min=Math.max(0,Math.min(300,parseInt(inp.value)||0));else b[f]=inp.value;tot()}});
    li.querySelectorAll('[data-a]').forEach(bt=>bt.onclick=()=>{const a=bt.dataset.a;if(a==='rm')s.blocks.splice(i,1);else{const j=a==='up'?i-1:i+1;[s.blocks[i],s.blocks[j]]=[s.blocks[j],s.blocks[i]]}if(s.blocks[0])s.blocks[0].par=false;peRender()})});
  const add=b=>{s.blocks.push(b);peRender();const l=root.querySelectorAll('li.pe');const x=l[l.length-1];if(x)x.scrollIntoView({block:'center'})};
  $('#peatxt').onclick=()=>{add({k:'txt',name:'',min:10,note:''});const l=root.querySelectorAll('li.pe [data-f=name]');if(l.length)l[l.length-1].focus()};
  $('#peaex').onclick=()=>trEnsure().then(()=>trPicker($('#pepick'),{title:'Välj övning – Lagets övningar visas först',picked:()=>false,onPick:e=>{TR.ex.set(e.id,e);add({k:'ex',ref:e.id,name:e.name,min:e.data.min||10,note:''})}})).catch(x=>st(errMsg(x)));
  $('#peatac').onclick=()=>{const el=$('#pepick'),L=DATA.tactics;
    el.innerHTML=`<div class="panel trpick"><div class="lrow"><b style="flex:1">Välj kombination ur lagets playbook</b><button class="btn sm" type="button" data-close>Stäng</button></div><div class="trpl">${L.map(t=>`<button type="button" class="trpi" data-t="${esc(t.id)}"><span class="trpimg">${miniSVG(t)}</span><span class="trpt"><b>${esc(t.name)}</b><small>${esc([t.type==='def'?'Försvar':'Anfall',t.call?'“'+t.call+'”':''].filter(Boolean).join(' · '))}</small></span></button>`).join('')||'<p class="muted">Laget har inga kombinationer än.</p>'}</div></div>`;
    el.querySelector('[data-close]').onclick=()=>{el.innerHTML=''};
    el.querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>{const t=L.find(x=>x.id===b.dataset.t);add({k:'tac',ref:t.id,name:t.name,min:10,note:''})})};
  const pv=$('#peavid');if(pv)pv.onclick=async()=>{const el=$('#pepick');el.innerHTML='<div class="panel trpick"><p class="muted">Laddar lagets videor…</p></div>';
    try{if(!VD||VD.team!==CUR.id)await vLoad()}catch(e){el.innerHTML='';st('Kunde inte läsa videorna. '+errMsg(e));return}
    const L=VD.videos.filter(v=>v.status==='ready');
    const draw=q=>{q=(q||'').toLowerCase();const M=L.filter(v=>!q||(v.title+' '+(v.opponent||'')).toLowerCase().includes(q));
      el.querySelector('.trpl').innerHTML=M.map(v=>`<button type="button" class="trpi" data-v="${esc(v.id)}"><span class="trpimg trpv"${thAttr(v)}><span class="vbig" aria-hidden="true">▶</span></span><span class="trpt"><b>${esc(v.title)}</b><small>${esc([vMeta(v),fmtDur(v.duration_s),v.yt?'YouTube':''].filter(Boolean).join(' · '))}</small></span></button>`).join('')||`<p class="muted">${L.length?'Inga videor matchar.':'Laget har inga videor än – lägg till under Videor.'}</p>`;
      el.querySelectorAll('[data-v]').forEach(bt=>bt.onclick=()=>{const v=L.find(x=>x.id===bt.dataset.v);const o={k:'vid',ref:v.id,name:v.title,tm:v.team_id,min:10,note:''};if(v.yt)o.yt=v.yt;if(v.thumb)o.th=1;add(o)});vThumbs()};
    el.innerHTML=`<div class="panel trpick"><div class="lrow"><b style="flex:1">Välj video</b><button class="btn sm" type="button" data-close>Stäng</button></div>${L.length>6?'<input type="text" class="trpq" id="pevq" placeholder="Sök på titel eller motståndare" aria-label="Sök video">':''}<div class="trpl"></div></div>`;
    el.querySelector('[data-close]').onclick=()=>{el.innerHTML=''};const q=$('#pevq');if(q)q.oninput=()=>draw(q.value);draw('')};
  $('#pecancel').onclick=()=>{const id=s.id;PE=null;location.hash=id?'#p-'+id:'#traning'};
  const save=async pub=>{
    if(!s.template&&!s.day){st('Välj ett datum för passet.');return}
    if(s.blocks.some(b=>b.k==='txt'&&!(b.name||'').trim())){st('Fritextblocken behöver en rubrik.');return}
    if(s.blocks.some(b=>b.k==='vid'&&Number.isNaN(b.at))){st('Starttiden i videon skrivs som minuter:sekunder, t.ex. 12:30.');return}
    root.querySelectorAll('.act2 button').forEach(b=>b.disabled=true);st('Sparar…');
    const blocks=s.blocks.map((b,i)=>{const o={k:b.k,name:String(b.name||'').slice(0,120),min:Math.max(0,Math.min(300,+b.min||0)),note:String(b.note||'').slice(0,1000),par:!!(b.par&&i)};if(b.rot&&!o.par&&s.blocks[i+1]&&s.blocks[i+1].par)o.rot=true;if(b.ref)o.ref=b.ref;if(b.k==='vid'){if(b.yt)o.yt=b.yt;if(b.th)o.th=1;if(b.tm)o.tm=b.tm;if(b.at>0)o.at=Math.min(43200,Math.floor(b.at))}return o});
    try{const id=await rpc('tr_save',{p_team:CUR.id,p_id:s.id||null,p_body:{template:!!s.template,published:!!pub,day:s.day||null,start:s.start||null,place:s.place||'',title:s.title||'',note:s.note||'',blocks}});
      PE=null;TR=null;NOTE=s.template?'Mallen är sparad.':pub?'Passet är publicerat – laget ser det nu.':'Passet är sparat som utkast – bara tränare ser det.';location.hash='#p-'+id}
    catch(e){root.querySelectorAll('.act2 button').forEach(b=>b.disabled=false);st(errMsg(e))}};
  const sv=$('#pesave');if(sv)sv.onclick=()=>save(false);
  const dr=$('#pedraft');if(dr)dr.onclick=()=>save(false);
  const pu=$('#pepub');if(pu)pu.onclick=()=>save(true);
}
