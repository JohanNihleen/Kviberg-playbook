/* ---------- startsida: det senaste i laget ---------- */
const stOn=()=>!ED&&!decodeURIComponent(location.hash.slice(1));
const stN=(m=2)=>MOB?m:4;
function stSec(id,title,href,all,body,empty){
  return `<section class="stsec" id="${id}"><div class="sthd"><h2>${esc(title)}</h2>${href?`<a class="stall" href="${href}">${esc(all)} <span aria-hidden="true">→</span></a>`:''}</div>${body||`<p class="stempty">${esc(empty)}</p>`}</section>`;
}
const stWait=t=>`<p class="stempty">${esc(t)}</p>`;
/* väntande spelare (tränare/klubbadmin): släpp in eller avvisa direkt från startsidan */
let STP=null;
const stPendOn=()=>!!(ME&&CUR&&canManage());
async function stPendLoad(){if(!stPendOn()||!DATA.pending){STP=null;return}
  try{const A=await rpc('team_admin',{p_team:CUR.id});STP={team:CUR.id,list:A.members.filter(m=>m.status==='pending')};DATA.pending=STP.list.length}catch(e){STP=null}}
function stPendHTML(){
  if(!stPendOn()||!DATA.pending)return '';
  const L=STP&&STP.team===CUR.id?STP.list:null;
  const body=L?L.map(m=>`<div class="mrow" data-u="${esc(m.user_id)}">${avHTML(m,'sm')}<div class="mt"><b>${esc(fullName(m))}</b> <span class="muted">${m.role==='relative'?'vill bli anhörig'+(m.kids&&m.kids.length?' till '+esc(kidsTxt(m.kids)):''):'vill gå med som '+(m.role==='coach'?'tränare':'spelare')} · ${esc(fmtDate(m.created_at))}</span></div>${m.role==='relative'&&!(m.kids&&m.kids.length)?'<a class="btn sm" href="#laget">Välj spelare</a>':'<button type="button" class="btn sm pri" data-pa="ok">Släpp in</button>'}<button type="button" class="btn sm" data-pa="no">Avvisa</button></div>`).join(''):stWait('Laddar…');
  return `<section class="stsec stpend" id="st-pend"><div class="sthd"><h2>Väntar på att bli insläppta (${DATA.pending})</h2><a class="stall" href="#laget">Laget <span aria-hidden="true">→</span></a></div><div class="panel hi">${body}<p class="status" id="stpst" role="status"></p></div></section>`;
}
function stPendBind(){const sec=$('#st-pend');if(!sec)return;
  sec.onclick=async e=>{const b=e.target.closest('[data-pa]');if(!b||!STP)return;const u=b.closest('[data-u]').dataset.u,ok=b.dataset.pa==='ok',st=$('#stpst');
    sec.querySelectorAll('[data-pa]').forEach(x=>x.disabled=true);if(st)st.textContent=ok?'Släpper in…':'Avvisar…';
    try{let ml=false;if(ok)ml=await memberApprove(CUR.id,u);else await rpc('member_remove',{p_team:CUR.id,p_user:u});
      const m=STP.list.find(x=>x.user_id===u);STP.list=STP.list.filter(x=>x.user_id!==u);DATA.pending=STP.list.length;
      NOTE=ok?`${fullName(m)} är insläppt i laget${m.role==='relative'?' som anhörig.':' och ser nu lagets kombinationer.'}`+mailTxt(ml):`Ansökan från ${fullName(m)} är avvisad.`;stRender();
    }catch(x){sec.querySelectorAll('[data-pa]').forEach(y=>y.disabled=false);if(st)st.textContent=errMsg(x)}};
}
function stRender(){
  if(!stOn())return;
  const P=ME&&ME.profile,first=P&&P.first_name;
  const tN=ME?DATA.tnew||0:0,vN=ME?DATA.vnew||0:0;
  const chips=[tN?`<a class="stchip" href="#traning"><b>${tN}</b> ${tN===1?'nytt pass':'nya pass'}</a>`:'',vN?`<a class="stchip" href="#videor"><b>${vN}</b> nytt i Media</a>`:'',canManage()&&DATA.pending?`<a class="stchip" href="#laget"><b>${DATA.pending}</b> väntar på godkännande</a>`:''].join('');
  const hero=`<section class="sthero"><div class="sthi">${crest({logo:TEAM.logo,name:TEAM.name},'stcr')}<div><p class="stk">${esc([CUR&&CUR.name,CUR&&CUR.club_name].filter(Boolean).join(' · ')||TEAM.name||'')}</p><h1>${first?'Hej '+esc(first)+'!':'Välkommen!'}</h1><p class="sts">${chips?'Det här är nytt sedan sist.':'Här är det senaste i laget.'}</p>${chips?`<div class="stchips">${chips}</div>`:''}</div></div></section>`;

  /* träning: kommande pass först, annars de senaste */
  let trB;
  if(!trReady())trB=stWait('Laddar träningar…');
  else{const today=trToday(),L=TR.sessions.filter(s=>!s.template&&s.day);
    const up=L.filter(s=>s.day>=today).sort((a,b)=>(a.day+(a.start||'')).localeCompare(b.day+(b.start||''))).slice(0,stN(3));
    const list=up.length?up:L.slice(0,2);
    trB=list.length?`${up.length?'':'<p class="stnote">Inga kommande pass inlagda – här är de senaste.</p>'}<div class="cards trcards stcards">${list.map(trCard).join('')}</div>`:''}
  const trS=stSec('st-tr','Kommande träningar','#traning','Alla pass',trB,trMgr()?'Inga pass än – lägg upp ett under Träning.':'Inga pass inlagda än.');

  /* videor: senast uppladdade */
  let vS='';
  if(ME){let vB;
    if(!VD||VD.team!==CUR.id)vB=stWait('Laddar videor…');
    else{const L=VD.videos.filter(v=>v.status==='ready').sort((a,b)=>String(b.created_at).localeCompare(String(a.created_at))).slice(0,stN(3));vB=L.length?`<div class="cards stcards">${L.map(vCard).join('')}</div>`:''}
    vS=stSec('st-v','Nytt i Media','#videor','Allt i Media',vB,'Inga videor eller bilder än.')}

  /* kombinationer: senast skapade/ändrade (lagets egna först) */
  const own=DATA.tactics.filter(t=>!t.src_team),shared=DATA.tactics.filter(t=>t.src_team);
  const tl=[...own.slice().reverse(),...shared.slice().reverse()].slice(0,stN());
  const kS=stSec('st-k','Nya kombinationer','#kombinationer','Alla kombinationer',tl.length?`<div class="cards stcards">${tl.map(tCard).join('')}</div>`:'',canEdit()?'Inga kombinationer än – skapa en under Kombinationer.':'Inga kombinationer än.');

  /* övningar: senast ändrade i övningsbanken (tränare) */
  let xS='';
  if(ME&&xCanBank()){let xB;
    if(!XB||XB.team!==CUR.id)xB=stWait('Laddar övningar…');
    else{const L=XB.exercises.slice().sort((a,b)=>String(b.updated_at).localeCompare(String(a.updated_at))).slice(0,stN());xB=L.length?`<div class="cards stcards">${L.map(xCard).join('')}</div>`:''}
    xS=stSec('st-x','Nya övningar','#ovningar','Övningsbanken',xB,'Övningsbanken är tom än.')}

  /* notiser: de fem senaste (samma som i notiscentret) */
  let nS='';
  if(ME){let nB;
    if(!NF||NF.team!==CUR.id)nB=stWait('Laddar notiser…');
    else{const L=NF.items.slice(0,5);nB=L.length?`<div class="panel nfl0 stnf">${L.map((x,i)=>nfRow(x,i)).join('')}</div>`:''}
    nS=stSec('st-nf','Senaste notiser','#notiser','Alla notiser',nB,'Inget nytt de senaste 14 dagarna.')}

  const nt=NOTE;NOTE='';
  root.innerHTML=header()+`<main class="g st"><div class="wrap">${nt?`<div class="note">${esc(nt)}</div>`:''}${hero}${stPendHTML()}${mnHTML()}${nS}${trS}${vS}${kS}${xS}</div></main>`;
  bindHeader();bindTCards();stPendBind();mnBind();if(MN||NF)fillAv();{const nf=$('#st-nf .stnf');if(nf)nf.onclick=nfOpen}if(STP&&DATA.pending)fillAv();
  if(ME&&VD)vThumbs();
  if(TOUR)tourPos();else tourMaybe();
}
let ST_LOAD=0;
async function startPage(){
  stRender();
  const n=++ST_LOAD,jobs=[trLoad().catch(()=>{})];
  if(ME)jobs.push(vLoad().catch(()=>{}));
  if(ME&&xCanBank())jobs.push(xLoad().catch(()=>{}));
  if(stPendOn()&&DATA.pending)jobs.push(stPendLoad());
  if(ME)jobs.push(mnLoad());
  if(ME&&(!NF||NF.team!==CUR.id||Date.now()-NF.at>30e3))jobs.push(nfLoad());
  await Promise.all(jobs);
  if(n===ST_LOAD&&stOn())stRender();
  if(n===ST_LOAD)trAiFill();
}
