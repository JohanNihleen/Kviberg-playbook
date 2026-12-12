/* ---------- träning: träningspass + mallar ---------- */
let TR=null,TS={tab:'pass',when:'up'},PE=null,XBACK=null;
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
  return `<table class="trrot"><thead><tr><th></th>${[...Array(n)].map((_,r)=>`<th>${!m?'Varv '+(r+1):t0!=null?`${trClk(t0+r*m)}–${trClk(t0+(r+1)*m)}`:`${r*m}–${(r+1)*m} min`}</th>`).join('')}</tr></thead><tbody>${[...Array(n)].map((_,gi)=>`<tr data-g="${gi}"><th>${trGrpName(gi)}</th>${trRotSeq(n,gi).map(k=>`<td><b>${k+1}</b> ${esc(trBlk(g[k]).name)}</td>`).join('')}</tr>`).join('')}</tbody></table>`}
function trStHead(g){const m=Math.max(0,...g.map(b=>+b.min||0)),n=g.length;return trRot(g)?`Stationer · ${n} grupper byter · ${n} × ${m} min`:`${n} grupper samtidigt · ${m} min`}
/* etikett för ett block i en del med flera grupper */
const trLab=(g,k)=>g.length<2?'':trRot(g)?'Station '+(k+1):(g[k].gn||trGrpName(k));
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
  if(!n){if(b)b.remove();return navMore()}if(!b){b=document.createElement('span');b.className='bdg';a.appendChild(b)}b.textContent=n;b.setAttribute('aria-label',n+' nya pass');navMore()}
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
/* kortbeskrivning: tränarens anteckning, annars kort AI-beskrivning (pass-ai) */
function trDesc(s){return String(s.note||'').trim()||s.ai_desc||''}
const TRAI=new Set();
async function trAi(id){if(!ME||TRAI.has(id))return;TRAI.add(id);
  try{const tk=await token();if(!tk)return;const r=await fetch(SB_BASE+'/functions/v1/pass-ai',{method:'POST',headers:{apikey:SB_KEY,'Content-Type':'application/json',Authorization:'Bearer '+tk},body:JSON.stringify({id})});
    const j=await r.json().catch(()=>({}));if(!r.ok||!j.desc)return;
    const x=TR&&(TR.sessions.find(q=>q.id===id)||TR.templates.find(q=>q.id===id));
    if(x&&x.ai_desc!==j.desc){x.ai_desc=j.desc;if(location.hash==='#traning'&&$('#trp'))trRender()}}catch(e){}}
/* fyll i saknade beskrivningar (bara tränare som får redigera, några i taget) */
async function trAiFill(){if(!ME||!trMgr()||!TR)return;
  const L=[...TR.sessions,...TR.templates].filter(s=>s.can_edit&&!trDesc(s)&&(s.blocks||[]).length&&!TRAI.has(s.id)).slice(0,6);
  for(const s of L)await trAi(s.id)}
/* miniatyr av passet: delarna uppifrån och ned med bild och en stapel för tiden */
function trMini(s){const G=trGroups(s.blocks);if(!G.length)return'';const mx=Math.max(1,...G.map(trGMin)),N=4;
  const row=g=>{const b=g[0],r=trBlk(b),m=trGMin(g);
    const pic=r.e?xThumb(r.e.anim):r.t?tacThumb(r.t):r.vid?'<span class="tmv" aria-hidden="true">▶</span>':'<span class="tmx" aria-hidden="true"></span>';
    return `<span class="tmr${g.length>1?' par':''}"><span class="tmp">${pic}</span><span class="tml"><i style="width:${m?Math.max(18,Math.round(m/mx*100)):40}%"></i><i></i></span></span>`};
  return `<span class="trmini" aria-hidden="true">${G.slice(0,N).map(row).join('')}${G.length>N?`<span class="tmm">+${G.length-N} till</span>`:''}</span>`}
function trCard(s){
  return `<a class="card trcard${(s.blocks||[]).length?' hasmini':''}" href="#p-${esc(s.id)}"><div class="cbody"><div class="trd">${esc(s.template?'Mall':trDay(s.day))}${s.start?' · '+esc(s.start):''}</div><h3>${esc(s.title||(s.template?'Mall utan namn':'Träning'))}</h3>${trDesc(s)?`<p class="trcd">${esc(trDesc(s))}</p>`:''}
  <div>${!s.template&&!s.published?'<span class="tag draft">Utkast – syns bara för tränare</span>':''}${ME&&s.published&&!s.seen?'<span class="tag vnew">Ny</span>':''}${s.template&&s.src_team_name?`<span class="tag">Från ${esc(s.src_team_name)}</span>`:''}</div>
  <div class="cmeta">${esc([s.place,trTotal(s)?trTotal(s)+' min':'',trGroups(s.blocks).length+(trGroups(s.blocks).length===1?' del':' delar')].filter(Boolean).join(' · '))}</div></div>${trMini(s)}</a>`;
}
function trRender(){
  const m=trMgr(),today=trToday(),nt=NOTE;NOTE='';
  if(TS.tab!=='mall'||!m)TS.tab='pass';
  const up=TR.sessions.filter(s=>s.day>=today).sort((a,b)=>(a.day+(a.start||'')).localeCompare(b.day+(b.start||''))),old=TR.sessions.filter(s=>!(s.day>=today)).sort((a,b)=>(b.day+(b.start||'')).localeCompare(a.day+(a.start||'')));
  const past=TS.when==='old';
  let body='';
  if(TS.tab==='pass')body=`<div class="chips trwhen" role="group" aria-label="Visa pass"><button class="chip" data-trw="up" aria-pressed="${!past}">Kommande (${up.length})</button><button class="chip" data-trw="old" aria-pressed="${past}">Tidigare (${old.length})</button></div>
    <div class="cards trcards">${(past?old:up).map(trCard).join('')||`<div class="empty">${past?'Inga tidigare pass.':`Inga kommande pass${m?' – skapa ett med “+ Nytt pass”.':'.'}`}</div>`}</div>`;
  else body=`<p class="muted">Mallar är pass utan datum som alla tränare i ${esc(CUR.club_name||'klubben')} kan använda. Spara ett pass som mall från passets sida.</p><div class="cards trcards">${TR.templates.map(trCard).join('')||'<div class="empty">Klubben har inga mallar än.</div>'}</div>`;
  $('#trp').innerHTML=`${nt?`<div class="note">${esc(nt)}</div>`:''}<div class="homehead"><div><h1>Träning</h1><p class="muted" style="margin:6px 0 0">Lagets träningspass.</p></div>${m?'<button class="btn pri" id="trnew">+ Nytt pass</button>':''}</div>
  ${m?`<div class="tabs" role="tablist"><button role="tab" aria-selected="${TS.tab==='pass'}" data-trt="pass">Pass</button><button role="tab" aria-selected="${TS.tab==='mall'}" data-trt="mall">Mallar</button></div>`:''}${body}`;
  root.querySelectorAll('[data-trt]').forEach(b=>b.onclick=()=>{TS.tab=b.dataset.trt;trRender()});
  const nw=$('#trnew');if(nw)nw.onclick=()=>peOpen({id:null,template:false,published:false,day:today,start:'',place:'',title:'',note:'',blocks:[]});
  root.querySelectorAll('[data-trw]').forEach(b=>b.onclick=()=>{TS.when=b.dataset.trw;trRender()});
  trAiFill();
}
/* lista ur banken (tränare) */
async function trPicker(el,o){
  if(!el)return;el.innerHTML='<p class="muted">Laddar övningsbanken…</p>';
  try{if(!XB||XB.team!==CUR.id)await xLoad()}catch(x){el.textContent=errMsg(x);return}
  let q='';
  el.innerHTML=`<div class="panel trpick"><div class="lrow"><b style="flex:1">${esc(o.title)}</b><button class="btn sm" type="button" data-close>Klar</button></div><input type="text" class="trpq" placeholder="Sök på namn, kategori eller tagg" aria-label="Sök övning"><div class="trpl"></div></div>`;
  const draw=()=>{const L=XB.exercises.filter(e=>!q||(e.name+' '+(e.data.tags||[]).join(' ')+' '+(e.data.cats||[]).join(' ')).toLowerCase().includes(q))
      .sort((a,b)=>a.name.localeCompare(b.name,'sv'));
    el.querySelector('.trpl').innerHTML=L.map(e=>`<button type="button" class="trpi" data-x="${esc(e.id)}" aria-pressed="${!!o.picked(e.id)}"><span class="trpimg">${xThumb(e.anim)}</span><span class="trpt"><b>${esc(e.name)}</b><small>${esc([(e.data.cats||[]).join(', '),xMeta(e)].filter(Boolean).join(' · '))}</small></span></button>`).join('')||'<p class="muted">Inga övningar hittades.</p>';
    el.querySelectorAll('[data-x]').forEach(b=>b.onclick=()=>o.onPick(XB.exercises.find(e=>e.id===b.dataset.x),b))};
  el.querySelector('[data-close]').onclick=()=>{el.innerHTML='';if(o.onClose)o.onClose()};
  const qi=el.querySelector('.trpq');qi.oninput=()=>{q=qi.value.toLowerCase();draw()};draw();qi.focus();
}

/* ---------- ett pass ---------- */
function trBlockHTML(b,lab,nomin){
  const r=trBlk(b),min=b.min&&!nomin?`<span class="trmin">${esc(b.min)} min</span>`:'';
  let img='',sub='';
  if(r.e){img=`<a class="trimg" href="#to-${esc(r.e.id)}" aria-label="Öppna övningen ${esc(r.e.name)}">${xThumb(r.e.anim)}</a>`;const d=r.e.data;sub=(d.org?`<h4>Organisation</h4><p>${esc(d.org)}</p>`:'')+(d.coach?`<h4>Coachningspunkter</h4><p>${esc(d.coach)}</p>`:'')}
  else if(r.t){img=`<a class="trimg" href="#t-${esc(r.t.id)}" aria-label="Öppna kombinationen ${esc(r.t.name)}">${tacThumb(r.t)}</a>`;sub=r.t.call?`<p class="cs">“${esc(r.t.call)}”</p>`:''}
  const vOk=r.vid&&!!ME;
  if(r.vid){img=vOk?`<a class="trimg trvid" href="${esc(trVHref(b))}"${trVThumb(b)} aria-label="Spela videon ${esc(r.name)}"><span class="vbig" aria-hidden="true">▶</span></a>`:'';
    sub=(trVSub(b)?`<p class="fine">${esc(trVSub(b))}</p>`:'')+(ME?'':'<p class="fine">Videon kan bara ses av den som är inloggad i laget.</p>')}
  const kind=b.k==='ex'?'Övning':b.k==='tac'?'Kombination':b.k==='vid'?'Video':'';
  return `<article class="trb${r.gone?' gone':''}">${img}<div class="trbt"><div class="trbh">${lab?`<span class="trstn">${esc(lab)}</span>`:''}${min}${kind?`<span class="trk">${kind}</span>`:''}</div><h3>${r.e?`<a href="#to-${esc(r.e.id)}">${esc(r.name)}</a>`:r.t?`<a href="#t-${esc(r.t.id)}">${esc(r.name)}</a>`:vOk?`<a href="${esc(trVHref(b))}">${esc(r.name)}</a>`:esc(r.name)}</h3>${b.note?`<p class="trnote">${esc(b.note)}</p>`:''}${sub}</div></article>`;
}
function trT0s(s){const G=trGroups(s.blocks);if(!s.start)return G.map(()=>null);const[h,mm]=s.start.split(':').map(Number);let t=h*60+mm;return G.map(g=>{const a=t;t+=trGMin(g);return a})}
/* passvyn: schema överst, varje del med klockslag, "Vilken grupp är du i?" vid stationer */
function trPartWhen(g,t0){const d=trGMin(g);return t0!=null&&d?trClk(t0)+'–'+trClk(t0+d):d?d+' min':''}
function trPartWhat(g){const n=g.length,m=Math.max(0,...g.map(b=>+b.min||0));return n<2?'Hela laget':trRot(g)?`Stationer · ${n} grupper byter${m?' var '+m+':e minut':''}`:`${n} grupper samtidigt`}
function trPartSum(g){const nm=b=>trBlk(b).name;return g.length<2?nm(g[0]):trRot(g)?g.map(nm).join(' → '):g.map((b,k)=>trLab(g,k)+': '+nm(b)).join(' · ')}
function trNowPart(s){if(s.template||s.day!==trToday()||!s.start)return -1;const T=trT0s(s),d=new Date(),n=d.getHours()*60+d.getMinutes();return trGroups(s.blocks).findIndex((g,i)=>n>=T[i]&&n<T[i]+trGMin(g))}
function trBlocksHTML(s){const G=trGroups(s.blocks),T=trT0s(s),now=trNowPart(s);
  if(!G.length)return '<div class="empty">Passet har inget innehåll än.</div>';
  const tot=trTotal(s);
  const sch=G.length>1?`<nav class="trsch" aria-label="Passet i korthet"><div class="trschh"><h2>Passet i korthet</h2><span>${G.length} delar${tot?' · '+tot+' min':''}</span></div><p class="trschi">Tryck på en del för att se hur den går till.</p><ol>${G.map((g,i)=>{const w=trPartWhen(g,T[i]).split('–'),k=trPartWhat(g);return `<li${i===now?' class="now"':''}><button type="button" data-go="${i}"><span class="trsi" aria-hidden="true">${i+1}</span><span class="trscht">${esc(w[0])}${w[1]?`<span class="trsche">–${esc(w[1])}</span>`:''}</span><span class="trschw"><b>${esc(trPartSum(g))}</b>${g.length>1||i===now?`<small>${esc([g.length>1?k:'',i===now?'pågår nu':''].filter(Boolean).join(' · '))}</small>`:''}</span><span class="trschg" aria-hidden="true">↓</span></button></li>`}).join('')}</ol></nav>`:'';
  return sch+G.map((g,i)=>{const multi=g.length>1,n=g.length;
    return `<section class="trpart${multi?' multi':''}${i===now?' now':''}" id="trdel${i}"><header class="trparth"><span class="trpn" aria-hidden="true">${i+1}</span><span class="trpw">${esc(trPartWhen(g,T[i]))}</span><span class="trpk">${esc(trPartWhat(g))}</span>${i===now?'<span class="tag vnew">Pågår nu</span>':''}</header>
    ${trRot(g)?`<div class="trme" role="group" aria-label="Vilken grupp är du i?"><span>Vilken grupp är du i?</span>${[...Array(n)].map((_,k)=>`<button type="button" class="btn sm" data-me="${i}:${k}" aria-pressed="false">${trGrpName(k)}</button>`).join('')}</div><p class="trpath" id="trpath${i}" hidden></p><div class="trrotw">${trRotTable(g,T[i])}</div>`:''}
    ${multi?`<div class="trstg">${g.map((b,k)=>trBlockHTML(b,trLab(g,k),1)).join('')}</div>`:trBlockHTML(g[0],'',1)}</section>`}).join('')}
/* markera vägen för en grupp genom stationerna (k=null avmarkerar) */
function trMeShow(s,i,k){const sec=$('#trdel'+i),p=$('#trpath'+i);if(!sec||!p)return;
  sec.querySelectorAll('[data-me]').forEach(b=>b.setAttribute('aria-pressed',k!=null&&+b.dataset.me.split(':')[1]===k));
  sec.querySelectorAll('.trrot tbody tr').forEach(tr=>tr.classList.toggle('me',k!=null&&+tr.dataset.g===k));
  const cs=[...sec.querySelectorAll('.trstg>*')],sq=k!=null?trRotSeq(cs.length,k):null;
  cs.forEach((c,st)=>c.style.order=sq?sq.indexOf(st):'');
  if(k==null){p.hidden=true;p.innerHTML='';return}
  const g=trGroups(s.blocks)[i],t0=trT0s(s)[i],m=Math.max(0,...g.map(b=>+b.min||0));
  p.hidden=false;p.innerHTML=`<b>${trGrpName(k)} kör:</b> `+trRotSeq(g.length,k).map((st,r)=>`<span>${t0!=null&&m?`<span class="trpt0">${trClk(t0+r*m)}</span> `:''}<b class="trsn">${st+1}</b> ${esc(trBlk(g[st]).name)}</span>`).join(' <span aria-hidden="true">→</span> ')}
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
  ${!s.template&&s.published?chShareBtn('p',s.id,false):''}<button class="btn" id="trpr">Skriv ut</button><button class="btn" id="trprc">Skriv ut kompakt</button>${m?'<button class="btn danger" id="trdel">Ta bort</button>':''}</div></div>
  <div class="status" id="trst" role="status"></div>
  <div class="trblocks">${trBlocksHTML(s)}</div></div></main>`;
  bindHeader();if(ME&&(s.blocks||[]).some(b=>b.k==='vid'))vThumbs();
  root.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>{const e=$('#trdel'+b.dataset.go);if(e)e.scrollIntoView({behavior:'smooth',block:'start'})});
  TS.me=TS.me||{};for(const key in TS.me)if(key.startsWith(s.id+':'))trMeShow(s,+key.split(':')[1],TS.me[key]);
  root.querySelectorAll('[data-me]').forEach(b=>b.onclick=()=>{const[i,k]=b.dataset.me.split(':').map(Number),key=s.id+':'+i;TS.me[key]=TS.me[key]===k?null:k;trMeShow(s,i,TS.me[key])});
  const st=t=>{const e=$('#trst');if(e)e.textContent=t};
  const body=x=>({template:!!x.template,published:!!x.published,day:x.day||null,start:x.start||null,place:x.place||'',title:x.title||'',note:x.note||'',blocks:x.blocks||[]});
  const u=$('#truse');if(u)u.onclick=()=>peOpen({...clone(s),id:null,template:false,published:false,day:trToday()});
  const ed=$('#tred');if(ed)ed.onclick=()=>peOpen(clone(s));
  const pb=$('#trpub');if(pb)pb.onclick=async()=>{pb.disabled=true;st('Sparar…');try{await rpc('tr_save',{p_team:CUR.id,p_id:s.id,p_body:body({...s,published:!s.published})});s.published=!s.published;if(s.published)pushSend('pass',s.id);NOTE=s.published?'Passet är publicerat – laget ser det nu.':'Passet är ett utkast igen.';trSessionPage(s.id)}catch(e){pb.disabled=false;st(errMsg(e))}};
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
/* ---------- utskrift ---------- */
function trPB(b,compact,lab){
  const r=trBlk(b),min=(lab?lab+(b.min?' · ':''):'')+(b.min?b.min+' min':'');
  if(compact)return `<div class="trpc"><b>${esc(min)}</b><span>${r.vid?'Video: ':''}${esc(r.name)}${r.vid&&b.at?' (från '+fmtDur(b.at)+')':''}${b.note?' – '+esc(b.note):''}</span></div>`;
  let x='';
  if(r.e){const d=r.e.data;x=`<div class="trpimg">${xStill(r.e.anim,-1)}</div>${d.org?`<h4>Organisation</h4><p>${esc(d.org)}</p>`:''}${d.coach?`<h4>Coachningspunkter</h4><p>${esc(d.coach)}</p>`:''}`}
  else if(r.t)x=`<div class="trpimg">${miniSVG(r.t)}</div>${r.t.call?`<p>Call-sign: “${esc(r.t.call)}”</p>`:''}`;
  else if(r.vid)x=`<p>Video i appen${trVSub(b)?' · '+esc(trVSub(b)):''}</p>`;
  return `<section class="trpb"><h3>${min?`<span>${esc(min)}</span> `:''}${esc(r.name)}</h3>${b.note?`<p class="trpn">${esc(b.note)}</p>`:''}${x}</section>`;
}
/* vanlig utskrift: samma upplägg som passvyn (Passet i korthet, numrerade delar med klockslag, stationstabell, block med bild) */
function trPQ(b,lab,nomin){
  const r=trBlk(b),kind=b.k==='ex'?'Övning':b.k==='tac'?'Kombination':b.k==='vid'?'Video':'';
  let img='',sub='';
  if(r.e){const d=r.e.data;img=xStill(r.e.anim,0);sub=(d.org?`<h4>Organisation</h4><p>${esc(d.org)}</p>`:'')+(d.coach?`<h4>Coachningspunkter</h4><p>${esc(d.coach)}</p>`:'')}
  else if(r.t){img=miniSVG(r.t);sub=r.t.call?`<p class="tqcs">Call-sign: “${esc(r.t.call)}”</p>`:''}
  else if(r.vid)sub=`<p class="tqf">Video i appen${trVSub(b)?' · '+esc(trVSub(b)):''}</p>`;
  const tags=[lab?`<span class="tqst">${esc(lab)}</span>`:'',b.min&&!nomin?`<span class="tqmin">${esc(b.min)} min</span>`:'',kind?`<span class="tqk">${kind}</span>`:''].join('');
  return `<article class="tqb${img?'':' noimg'}">${img?`<div class="tqi">${img}</div>`:''}<div class="tqt">${tags.trim()?`<div class="tqbh">${tags}</div>`:''}<h3>${esc(r.name)}</h3>${b.note?`<p class="tqnote">${esc(b.note)}</p>`:''}${sub}</div></article>`;
}
function trPrint(s,compact){
  const head=`<header class="trph tqh"><h1>${esc(s.title||'Träning')}</h1><p>${esc([CUR.name,trWhen(s)].filter(Boolean).join(' · '))}</p>${s.note?`<p class="tqsn">${esc(s.note)}</p>`:''}</header>`;
  const G=trGroups(s.blocks),T=trT0s(s);
  if(compact){
    const body=G.map((g,gi)=>g.length>1?`<div class="trpst c"><div class="trpsth">${trStHead(g)}</div>${trRot(g)?`<div class="trprot">${trRotTable(g,T[gi])}</div>`:''}${g.map((b,k)=>trPB(b,true,trLab(g,k))).join('')}</div>`:trPB(g[0],true)).join('');
    xPrint([`<div class="trpr compact">${head}${body}</div>`]);return}
  const tot=trTotal(s);
  const sum=G.length>1?`<section class="tqsum"><h2>Passet i korthet <span>${G.length} delar${tot?' · '+tot+' min':''}</span></h2><table>${G.map((g,i)=>`<tr><td class="tqsn1"><span class="tqn s">${i+1}</span></td><td class="tqsw">${esc(trPartWhen(g,T[i]))}</td><td><b>${esc(trPartSum(g))}</b>${g.length>1?`<small>${esc(trPartWhat(g))}</small>`:''}</td></tr>`).join('')}</table></section>`:'';
  const parts=G.map((g,i)=>{const multi=g.length>1;
    return `<section class="tqp${multi?' multi':''}"><header class="tqph"><span class="tqn">${i+1}</span><span class="tqw">${esc(trPartWhen(g,T[i]))}</span><span class="tqpk">${esc(trPartWhat(g))}</span></header>
      ${trRot(g)?`<div class="trprot">${trRotTable(g,T[i])}</div>`:''}
      ${multi?`<div class="tqg">${g.map((b,k)=>trPQ(b,trLab(g,k),1)).join('')}</div>`:trPQ(g[0],'',1)}</section>`}).join('');
  xPrint([`<div class="tq">${head}${sum}${parts||'<p>Passet har inget innehåll än.</p>'}</div>`]);
}

/* ---------- passeditor ----------
   Editorn arbetar med delar: {mode:'one'|'par'|'rot', min, items:[block]}.
   one = hela laget gör samma sak, par = grupper kör var sin sak hela tiden, rot = stationer där grupperna byter.
   Sparas platt som förut: första blocket i en del har par=false, resten par=true; rot=true på det första = grupperna byter. */
const PEM={one:['En grupp','Hela laget gör samma sak.'],par:['Grupper samtidigt','Laget delas i grupper som kör var sin sak hela tiden, t.ex. målvakter för sig. Ingen byter.'],rot:['Grupper som byter','Stationer: lika många grupper som stationer. Alla byter samtidigt tills alla har kört alla stationer.']};
const trKind=k=>({ex:'Övning',tac:'Kombination',vid:'Video',txt:'Fritext'})[k]||'';
function peSlots(bl){return trGroups(bl).map(g=>({mode:g.length>1?(g[0].rot?'rot':'par'):'one',min:Math.max(0,...g.map(b=>+b.min||0)),items:g.map(b=>{const o={...b};delete o.par;delete o.rot;delete o.min;return o})}))}
const peRot=sl=>sl.mode==='rot'&&sl.items.length>1;
const peSMin=sl=>peRot(sl)?sl.min*sl.items.length:sl.min;
function peT0(si){const s=PE.s;if(!s.start)return null;const[h,m]=s.start.split(':').map(Number);let t=h*60+m;for(let i=0;i<si;i++)t+=peSMin(PE.slots[i]);return t}
function peTimeTxt(si){const sl=PE.slots[si],t=peT0(si),n=peSMin(sl);return[peRot(sl)&&sl.min?`${sl.items.length} stationer × ${sl.min} min = ${n} min`:'',t!=null&&n?trClk(t)+'–'+trClk(t+n):''].filter(Boolean).join(' · ')}
const peRotTbl=(sl,si)=>trRotTable(sl.items.map(b=>({...b,min:sl.min,name:b.k?b.name:'(inget valt än)'})),peT0(si));
function peTimes(){if(!PE)return;const n=PE.slots.reduce((a,sl)=>a+peSMin(sl),0),e=$('#petot');
  if(e)e.textContent=n?'Totalt '+n+' min'+(PE.s.start?' · '+PE.s.start+'–'+trClk(peT0(PE.slots.length)):''):'';
  root.querySelectorAll('[data-time]').forEach(x=>x.textContent=peTimeTxt(+x.dataset.time));
  root.querySelectorAll('.perotw[data-s]').forEach(x=>{const si=+x.dataset.s;x.innerHTML=peRotTbl(PE.slots[si],si)})}
function peOpen(s){s=clone(s);PE={s,slots:peSlots(s.blocks),pick:null};location.hash==='#pass-edit'?peRender():(location.hash='#pass-edit')}
function peItemHTML(sl,si,b,ii){
  const multi=sl.mode!=='one',pk=PE.pick&&PE.pick.si===si&&PE.pick.ii===ii,list=pk&&PE.pick.kind,r=b.k?trBlk(b):null;
  const lab=sl.mode==='par'?`<input type="text" class="pegn" data-f="gn" maxlength="40" value="${esc(b.gn||'')}" placeholder="${trGrpName(ii)}" aria-label="Gruppens namn, t.ex. Målvakter (valfritt)">`:sl.mode==='rot'?`<span class="pelab">Station ${ii+1}</span>`:'';
  const kinds=(!b.k&&!list)||(pk&&!list)?`<div class="pekind"><span class="muted">${b.k?'Byt till':multi?'Vad gör '+(sl.mode==='rot'?'stationen':'gruppen')+'?':'Vad gör laget?'}</span><button type="button" class="btn sm" data-k="ex">Övning</button><button type="button" class="btn sm" data-k="tac">Kombination</button>${ME?'<button type="button" class="btn sm" data-k="vid">Video</button>':''}<button type="button" class="btn sm" data-k="txt">Fritext</button>${b.k?'<button type="button" class="btn sm" data-k="">Avbryt</button>':''}</div>`:'';
  const main=!b.k?'':b.k==='txt'?`<input type="text" data-f="name" maxlength="120" value="${esc(b.name||'')}" placeholder="Rubrik, t.ex. Uppvärmning – jogg och rörlighet" aria-label="Rubrik">`:`<b class="${r.gone?'gone':''}">${esc(r.name)}</b>`;
  const rm=multi&&sl.items.length>1?`<button type="button" class="ib" data-ia="rm" aria-label="Ta bort ${sl.mode==='rot'?'stationen':'gruppen'}">✕</button>`:'';
  const hd=lab||b.k||rm?`<div class="peihd">${lab}${b.k?`<span class="trk">${trKind(b.k)}</span>${main}${pk?'':'<button type="button" class="btn sm" data-ia="swap">Byt</button>'}`:'<span class="pefill"></span>'}${rm}</div>`:'';
  const row=b.k?`<div class="perow">${b.k==='vid'?`<label>Start i videon <input type="text" class="peat" data-f="at" inputmode="numeric" maxlength="8" value="${b.at?fmtDur(b.at):''}" placeholder="t.ex. 12:30" aria-label="Starttid i videon, minuter och sekunder"></label>`:''}<input type="text" data-f="note" maxlength="1000" value="${esc(b.note||'')}" placeholder="Anteckning (valfritt)" aria-label="Anteckning"></div>`:'';
  return `<li class="pei${b.k?'':' empty'}" data-i="${ii}">${hd}${kinds}${row}${list?'<div class="pepick"></div>':''}</li>`;
}
function peSlotHTML(sl,si){
  const N=PE.slots.length,multi=sl.mode!=='one',w=sl.mode==='rot'?'Station':'Grupp';
  return `<li class="pes${multi?' multi':''}" data-s="${si}">
  <div class="peshd"><b class="pesn">Del ${si+1}</b><div class="pemode" role="radiogroup" aria-label="Hur laget delas upp i del ${si+1}">${Object.keys(PEM).map(m=>`<button type="button" role="radio" aria-checked="${sl.mode===m}" data-m="${m}">${PEM[m][0]}</button>`).join('')}</div>
  <span class="pebt"><button type="button" class="ib" data-sa="up" aria-label="Flytta upp"${si?'':' disabled'}>↑</button><button type="button" class="ib" data-sa="dn" aria-label="Flytta ner"${si<N-1?'':' disabled'}>↓</button><button type="button" class="ib" data-sa="rm" aria-label="Ta bort del ${si+1}">✕</button></span></div>
  <p class="pehelp">${PEM[sl.mode][1]}</p>
  <div class="perow"><label>${sl.mode==='rot'?'Minuter per station':'Minuter'} <input type="number" data-sf="min" min="0" max="300" value="${sl.min||''}"></label><span class="muted" data-time="${si}"></span></div>
  <ol class="peitems">${sl.items.map((b,ii)=>peItemHTML(sl,si,b,ii)).join('')}</ol>
  ${multi&&sl.items.length<12?`<button type="button" class="btn sm peaddi" data-sa="add">+ ${w}</button>`:''}
  ${peRot(sl)?`<div class="trrotw perotw" data-s="${si}"></div>`:''}</li>`;
}
function peMode(si,m){const sl=PE.slots[si];if(sl.mode===m)return;PE.pick=null;
  if(m==='one'){const it=sl.items.filter(b=>b.k);if(it.length>1){PE.slots.splice(si,1,...it.map(b=>({mode:'one',min:sl.min,items:[b]})));peRender();return}sl.items=it.length?it:[{k:''}]}
  else if(sl.items.length<2)sl.items.push({k:''});
  sl.mode=m;peRender()}
function peTacPick(el,onPick,onClose){const L=DATA.tactics;
  el.innerHTML=`<div class="panel trpick"><div class="lrow"><b style="flex:1">Välj kombination ur lagets playbook</b><button class="btn sm" type="button" data-close>Stäng</button></div><div class="trpl">${L.map(t=>`<button type="button" class="trpi" data-t="${esc(t.id)}"><span class="trpimg">${tacThumb(t)}</span><span class="trpt"><b>${esc(t.name)}</b><small>${esc([t.type==='def'?'Försvar':'Anfall',t.call?'“'+t.call+'”':''].filter(Boolean).join(' · '))}</small></span></button>`).join('')||'<p class="muted">Laget har inga kombinationer än.</p>'}</div></div>`;
  el.querySelector('[data-close]').onclick=onClose;
  el.querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>onPick(L.find(x=>x.id===b.dataset.t)))}
async function peVidPick(el,onPick,onClose,st){el.innerHTML='<div class="panel trpick"><p class="muted">Laddar lagets videor…</p></div>';
  try{if(!VD||VD.team!==CUR.id)await vLoad()}catch(e){onClose();st('Kunde inte läsa videorna. '+errMsg(e));return}
  if(!el.isConnected)return;
  const L=VD.videos.filter(v=>v.status==='ready');
  const draw=q=>{q=(q||'').toLowerCase();const M=L.filter(v=>!q||(v.title+' '+(v.opponent||'')).toLowerCase().includes(q));
    el.querySelector('.trpl').innerHTML=M.map(v=>`<button type="button" class="trpi" data-v="${esc(v.id)}"><span class="trpimg trpv"${thAttr(v)}><span class="vbig" aria-hidden="true">▶</span></span><span class="trpt"><b>${esc(v.title)}</b><small>${esc([vMeta(v),fmtDur(v.duration_s),v.yt?'YouTube':''].filter(Boolean).join(' · '))}</small></span></button>`).join('')||`<p class="muted">${L.length?'Inga videor matchar.':'Laget har inga videor än – lägg till under Videor.'}</p>`;
    el.querySelectorAll('[data-v]').forEach(bt=>bt.onclick=()=>onPick(L.find(x=>x.id===bt.dataset.v)));vThumbs()};
  el.innerHTML=`<div class="panel trpick"><div class="lrow"><b style="flex:1">Välj video</b><button class="btn sm" type="button" data-close>Stäng</button></div>${L.length>6?'<input type="text" class="trpq" placeholder="Sök på titel eller motståndare" aria-label="Sök video">':''}<div class="trpl"></div></div>`;
  el.querySelector('[data-close]').onclick=onClose;const q=el.querySelector('.trpq');if(q)q.oninput=()=>draw(q.value);draw('')}
function peRender(){
  if(!PE)return;const s=PE.s,tpl=s.template;
  root.innerHTML=header()+`<main class="g"><div class="wrap narrow2">
  <div class="edtop"><div class="names"><span class="muted">${tpl?(s.id?'Redigerar mall':'Ny mall'):s.id?'Redigerar pass':'Nytt pass'}</span><input class="ename" id="petitle" value="${esc(s.title||'')}" maxlength="80" placeholder="Rubrik eller tema (valfritt)" aria-label="Rubrik eller tema"></div>
  <div class="act2"><button class="btn" id="pecancel">Avbryt</button>${tpl?'<button class="btn pri" id="pesave">Spara mallen</button>':`<button class="btn" id="pedraft">${s.published?'Gör till utkast och spara':'Spara utkast'}</button><button class="btn pri" id="pepub">${s.published?'Spara':'Publicera för laget'}</button>`}</div></div>
  <div class="status" id="pest" role="status"></div>
  <div class="panel"><div class="row3">${tpl?'':`<div><label class="f" for="peday">Datum</label><input type="date" id="peday" value="${esc(s.day||'')}"></div>`}<div><label class="f" for="pestart">Starttid</label><input type="time" id="pestart" value="${esc(s.start||'')}"></div><div><label class="f" for="peplace">Plats (valfritt)</label><input type="text" id="peplace" maxlength="80" value="${esc(s.place||'')}"></div></div>
  <label class="f" for="penote">Anteckning till laget (valfritt)</label><textarea id="penote" rows="2" maxlength="2000">${esc(s.note||'')}</textarea></div>
  <h2 class="trh">Passets delar <span class="muted" id="petot"></span></h2>
  <ol class="peslots">${PE.slots.map(peSlotHTML).join('')}</ol>
  ${PE.slots.length?'':'<div class="empty">Passet är tomt. Lägg till första delen nedan, t.ex. uppvärmning för hela laget.</div>'}
  <div class="peadd"><span class="muted">Lägg till en del:</span><button type="button" class="btn" data-new="one">+ En grupp</button><button type="button" class="btn" data-new="par">+ Grupper samtidigt</button><button type="button" class="btn" data-new="rot">+ Grupper som byter</button></div>
  </div></main>`;
  bindHeader();peTimes();
  const st=t=>{const e=$('#pest');if(e)e.textContent=t};
  $('#petitle').oninput=e=>{s.title=e.target.value};
  const dy=$('#peday');if(dy)dy.onchange=e=>{s.day=e.target.value};
  $('#pestart').onchange=e=>{s.start=e.target.value;peTimes()};
  $('#peplace').oninput=e=>{s.place=e.target.value};$('#penote').oninput=e=>{s.note=e.target.value};
  root.querySelectorAll('li.pes').forEach(li=>{const si=+li.dataset.s,sl=PE.slots[si];
    li.querySelectorAll('[data-m]').forEach(b=>b.onclick=()=>peMode(si,b.dataset.m));
    li.querySelector('[data-sf=min]').oninput=e=>{sl.min=Math.max(0,Math.min(300,parseInt(e.target.value)||0));peTimes()};
    li.querySelectorAll('[data-sa]').forEach(b=>b.onclick=()=>{const a=b.dataset.sa;PE.pick=null;
      if(a==='rm')PE.slots.splice(si,1);else if(a==='add')sl.items.push({k:''});else{const j=a==='up'?si-1:si+1;[PE.slots[si],PE.slots[j]]=[PE.slots[j],PE.slots[si]]}peRender()});
    li.querySelectorAll('li.pei').forEach(ri=>{const ii=+ri.dataset.i,b=sl.items[ii];
      ri.querySelectorAll('[data-f]').forEach(inp=>{const f=inp.dataset.f;inp.oninput=()=>{if(f==='at'){const a=trAtParse(inp.value);b.at=a;inp.setCustomValidity(Number.isNaN(a)?'Skriv minuter:sekunder, t.ex. 12:30':'')}else b[f]=inp.value;if(f==='name'&&peRot(sl))peTimes()}});
      ri.querySelectorAll('[data-ia]').forEach(bt=>bt.onclick=()=>{if(bt.dataset.ia==='rm'){sl.items.splice(ii,1);PE.pick=null}else PE.pick={si,ii,kind:null};peRender()});
      ri.querySelectorAll('[data-k]').forEach(bt=>bt.onclick=()=>{const k=bt.dataset.k;
        if(!k){PE.pick=null;peRender();return}
        if(k==='txt'){sl.items[ii]={k:'txt',name:'',note:b.note||'',...(b.gn?{gn:b.gn}:{})};PE.pick=null;peRender();const n=root.querySelector(`li.pes[data-s="${si}"] li.pei[data-i="${ii}"] [data-f=name]`);if(n)n.focus();return}
        PE.pick={si,ii,kind:k};peRender()})})});
  root.querySelectorAll('[data-new]').forEach(b=>b.onclick=()=>{const m=b.dataset.new;PE.pick=null;PE.slots.push({mode:m,min:10,items:m==='one'?[{k:''}]:[{k:''},{k:''}]});peRender();const l=root.querySelectorAll('li.pes');const x=l[l.length-1];if(x)x.scrollIntoView({block:'center'})});
  if(PE.pick&&PE.pick.kind){const{si,ii,kind}=PE.pick,sl=PE.slots[si],el=root.querySelector(`li.pes[data-s="${si}"] li.pei[data-i="${ii}"] .pepick`);
    const done=()=>{PE.pick=null;peRender()};
    const set=o=>{const old=sl.items[ii];sl.items[ii]={...o,note:old.note||'',...(old.gn?{gn:old.gn}:{})};PE.pick=null;peRender()};
    if(el){el.scrollIntoView({block:'nearest'});
      if(kind==='ex')trEnsure().then(()=>trPicker(el,{title:'Välj övning',picked:()=>false,onClose:done,
        onPick:e=>{TR.ex.set(e.id,e);if(!sl.items[ii].k&&sl.mode==='one'&&e.data.min)sl.min=e.data.min;set({k:'ex',ref:e.id,name:e.name})}})).catch(x=>st(errMsg(x)));
      else if(kind==='tac')peTacPick(el,t=>set({k:'tac',ref:t.id,name:t.name}),done);
      else if(kind==='vid')peVidPick(el,v=>{const o={k:'vid',ref:v.id,name:v.title,tm:v.team_id};if(v.yt)o.yt=v.yt;if(v.thumb)o.th=1;set(o)},done,st)}}
  $('#pecancel').onclick=()=>{const id=s.id;PE=null;location.hash=id?'#p-'+id:'#traning'};
  const save=async pub=>{
    if(!s.template&&!s.day){st('Välj ett datum för passet.');return}
    for(const[si,sl]of PE.slots.entries()){const D='Del '+(si+1)+': ';
      if(sl.items.some(b=>!b.k)){st(D+(sl.mode==='one'?'välj vad laget gör, eller ta bort delen.':`välj innehåll för alla ${sl.mode==='rot'?'stationer':'grupper'}, eller ta bort den tomma raden.`));return}
      if(sl.items.some(b=>b.k==='txt'&&!(b.name||'').trim())){st(D+'fritexten behöver en rubrik.');return}
      if(sl.items.some(b=>b.k==='vid'&&Number.isNaN(b.at))){st(D+'starttiden i videon skrivs som minuter:sekunder, t.ex. 12:30.');return}}
    const blocks=[];
    PE.slots.forEach(sl=>sl.items.forEach((b,j)=>{const o={k:b.k,name:String(b.name||'').slice(0,120),min:Math.max(0,Math.min(300,+sl.min||0)),note:String(b.note||'').slice(0,1000),par:j>0};
      if(!j&&peRot(sl))o.rot=true;if(sl.mode==='par'&&sl.items.length>1&&(b.gn||'').trim())o.gn=b.gn.trim().slice(0,40);if(b.ref)o.ref=b.ref;
      if(b.k==='vid'){if(b.yt)o.yt=b.yt;if(b.th)o.th=1;if(b.tm)o.tm=b.tm;if(b.at>0)o.at=Math.min(43200,Math.floor(b.at))}blocks.push(o)}));
    if(blocks.length>60){st('Ett pass kan ha högst 60 övningar och grupper sammanlagt.');return}
    root.querySelectorAll('.act2 button').forEach(b=>b.disabled=true);st('Sparar…');
    try{const id=await rpc('tr_save',{p_team:CUR.id,p_id:s.id||null,p_body:{template:!!s.template,published:!!pub,day:s.day||null,start:s.start||null,place:s.place||'',title:s.title||'',note:s.note||'',blocks}});
      PE=null;TR=null;if(pub&&!s.template)pushSend('pass',id);if(!String(s.note||'').trim())TRAI.delete(id),trAi(id);NOTE=s.template?'Mallen är sparad.':pub?'Passet är publicerat – laget ser det nu.':'Passet är sparat som utkast – bara tränare ser det.';location.hash='#p-'+id}
    catch(e){root.querySelectorAll('.act2 button').forEach(b=>b.disabled=false);st(errMsg(e))}};
  const sv=$('#pesave');if(sv)sv.onclick=()=>save(false);
  const dr=$('#pedraft');if(dr)dr.onclick=()=>save(false);
  const pu=$('#pepub');if(pu)pu.onclick=()=>save(true);
}
