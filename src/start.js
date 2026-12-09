/* ---------- startsida: det senaste i laget ---------- */
const stOn=()=>!ED&&!decodeURIComponent(location.hash.slice(1));
const stN=(m=2)=>MOB?m:4;
function stSec(id,title,href,all,body,empty){
  return `<section class="stsec" id="${id}"><div class="sthd"><h2>${esc(title)}</h2>${href?`<a class="stall" href="${href}">${esc(all)} <span aria-hidden="true">→</span></a>`:''}</div>${body||`<p class="stempty">${esc(empty)}</p>`}</section>`;
}
const stWait=t=>`<p class="stempty">${esc(t)}</p>`;
function stRender(){
  if(!stOn())return;
  const P=ME&&ME.profile,first=P&&P.first_name;
  const tN=ME?DATA.tnew||0:0,vN=ME?DATA.vnew||0:0;
  const chips=[tN?`<a class="stchip" href="#traning"><b>${tN}</b> ${tN===1?'nytt pass':'nya pass'}</a>`:'',vN?`<a class="stchip" href="#videor"><b>${vN}</b> ${vN===1?'ny video':'nya videor'}</a>`:'',canManage()&&DATA.pending?`<a class="stchip" href="#laget"><b>${DATA.pending}</b> väntar på godkännande</a>`:''].join('');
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
    vS=stSec('st-v','Nya videor','#videor','Alla videor',vB,'Inga videor uppladdade än.')}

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

  const nt=NOTE;NOTE='';
  root.innerHTML=header()+`<main class="g st"><div class="wrap">${nt?`<div class="note">${esc(nt)}</div>`:''}${hero}${trS}${vS}${kS}${xS}</div></main>`;
  bindHeader();bindTCards();
  if(ME&&VD)vThumbs();
  if(TOUR)tourPos();else tourMaybe();
}
let ST_LOAD=0;
async function startPage(){
  stRender();
  const n=++ST_LOAD,jobs=[trLoad().catch(()=>{})];
  if(ME)jobs.push(vLoad().catch(()=>{}));
  if(ME&&xCanBank())jobs.push(xLoad().catch(()=>{}));
  await Promise.all(jobs);
  if(n===ST_LOAD&&stOn())stRender();
  if(n===ST_LOAD)trAiFill();
}
