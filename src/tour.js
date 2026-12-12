/* ---------- guidad visning: första inloggningen (sparas på profilen), kan visas igen från kontomenyn ---------- */
let TOUR=null,TOURCHK=false;
const tourKey=()=>'kv-tour-'+(ME&&ME.profile&&ME.profile.id||'');
function tourSteps(){
  const m=canManage(),coach=canEdit(),lag=(CUR&&CUR.name)||'laget',act=ME?ME.teams.filter(t=>t.status==='active'):[];
  const S=[];
  S.push({t:'Välkommen till e-Playbook!',logo:1,b:`<p>e-Playbook är <b>${esc(lag)}</b>${/s$/i.test(lag)?'':/[A-ZÅÄÖ0-9]$/.test(lag)?':s':'s'} egen playbook. Här samlas allt ni behöver för att utvecklas tillsammans: kombinationer, träningar och videor på ett ställe.</p><p>Syftet är enkelt: att alla ska veta sitt jobb och komma till träning och match förberedda. För din utveckling och kärlek till sporten.</p><p class="tmut">Guiden tar under en minut.</p>`});
  S.push({sel:'.tnav a[data-nav=start]',t:'Nyheter – det senaste i laget',b:`<p>Här ser du kommande träningar, nya videor, nya kombinationer${m?' och nya övningar':''}. Röda siffror visar vad som är nytt sedan sist.</p>`});
  if(ME)S.push({sel:'.tnav a[data-nav=feed]',t:'Feed – allt i ett flöde',b:'<p>Lagets videor, kombinationer och övningar en i taget, som på TikTok. Svep upp för nästa, tryck för paus och dubbeltryck för att gilla.</p><p>Sortera på senaste, mest visade, senast kommenterade eller flest gillar.</p>'});
  S.push({sel:'.tnav a[data-nav=home]',t:'Kombinationer',b:`<p>Lagets anfall och försvar, animerade rörelse för rörelse. Välj din position under <b>Jag är</b>, så ser du exakt vad du ska göra och när.</p><p>Spela upp i lugn fart eller stega fram en rörelse i taget.</p>${coach?'<p class="tco"><b>Som tränare</b> skapar du nya kombinationer. Beskriv dem i text, så bygger Playbook AI animationen åt dig.</p>':''}`});
  S.push({sel:'.tnav a[data-nav=traning]',t:'Träning',b:`<p>Lagets träningspass: när, var och vad ni ska göra. Öppna ett pass för att se upplägget och hur varje övning går till.</p>${m?'<p class="tco"><b>Som tränare</b> bygger du pass av övningar och kombinationer, delar in i stationer, sparar mallar och skriver ut.</p>':''}`});
  S.push({sel:'.tnav a[data-nav=videor]',t:'Media',b:`<p>Videor och bilder från matcher och träningar. Kommentera videor vid en viss tidpunkt, gilla och se vilka kombinationer som hör till. Alla i laget kan lägga till.</p>${m?'<p class="tco"><b>Som tränare</b> laddar du upp video eller länkar från YouTube, ritar i bilden och kopplar klipp till kombinationer.</p>':''}`});
  if(m)S.push({sel:'.tnav a[data-nav=ovningar]',t:'Övningsbank',b:`<p>Klubbens gemensamma bank med träningsövningar – animerade, med organisation och coachningspunkter. Alla tränare i ${esc((CUR&&CUR.club_name)||'klubben')} delar och bygger på den.</p>`});
  if(act.length>1)S.push({sel:'.top .tp',t:'Byt lag',b:'<p>Du är med i flera lag. Här byter du vilket lag du tittar på.</p>'});
  S.push({sel:'.top .acc summary',t:'Ditt konto',b:`<p>Här ändrar du din profil och bild${m?', och hittar <b>Laget</b>, där du bjuder in spelare och godkänner nya':''}${isAdminAny()?'. Som klubbadmin hittar du också <b>Klubben</b>, med lag och behörigheter':''}.</p><p>Här kan du också visa den här guiden igen.</p>`});
  S.push({t:'Klart – nu kör vi!',logo:1,b:`<p>Titta igenom kombinationerna inför träningen, se passet innan ni ses och följ videorna efter match. Ju fler som använder playbooken, desto bättre blir laget.</p>`,last:1});
  return S.filter(s=>!s.sel||document.querySelector(s.sel));
}
async function tourMaybe(){
  if(TOUR||TOURCHK||!ME||!ROLE||!ME.profile)return;
  TOURCHK=true;
  if(ls.get(tourKey()))return;
  let seen=true;try{seen=await rpc('tour_get')}catch(e){return}
  if(seen){ls.set(tourKey(),'1');return}
  const go=()=>{if(document.getElementById('splash'))return setTimeout(go,250);if(stOn())tourStart()};
  setTimeout(go,400);
}
function tourStart(){
  if(TOUR)tourEnd(false);
  if(!stOn()){location.hash='';setTimeout(tourStart,120);return}
  const steps=tourSteps();if(!steps.length)return;
  const el=document.createElement('div');el.id='tour';
  el.innerHTML='<div class="tspot" aria-hidden="true"></div><div class="tcard" role="dialog" aria-modal="true" aria-labelledby="tourh"></div>';
  document.body.appendChild(el);
  TOUR={el,steps,i:0,prev:document.activeElement,on:()=>tourPos(),key:e=>{if(e.key==='Escape'){e.preventDefault();tourEnd(true)}else if(e.key==='ArrowRight')tourGo(1);else if(e.key==='ArrowLeft')tourGo(-1)}};
  addEventListener('resize',TOUR.on);addEventListener('scroll',TOUR.on,true);document.addEventListener('keydown',TOUR.key);
  document.documentElement.classList.add('touring');
  tourShow();
}
function tourGo(d){if(!TOUR)return;const n=TOUR.i+d;if(n<0)return;if(n>=TOUR.steps.length)return tourEnd(true);TOUR.i=n;tourShow()}
function tourShow(){
  const T=TOUR,s=T.steps[T.i],n=T.steps.length,c=T.el.querySelector('.tcard');
  let tgt=s.sel&&document.querySelector(s.sel);
  if(tgt&&!tgt.getClientRects().length)tgt=document.querySelector('.tnav .tmore summary'); /* gömd under Mer i bottenmenyn */
  if(tgt)tgt.scrollIntoView({block:'nearest',inline:'center'});
  c.innerHTML=`${s.logo?`<img class="tlogo" src="${esc(TEAM.logo||'logo.png')}" alt="">`:''}<div class="tprog" aria-label="Steg ${T.i+1} av ${n}">${T.steps.map((_,k)=>`<i${k===T.i?' class="on"':k<T.i?' class="done"':''}></i>`).join('')}</div>
  <h2 id="tourh">${esc(s.t)}</h2><div class="tbody">${s.b}</div>
  <div class="tbtn">${s.last?'':'<button type="button" class="tskip" data-tour="skip">Hoppa över</button>'}<span></span>${T.i?'<button type="button" class="btn" data-tour="back">Tillbaka</button>':''}<button type="button" class="btn pri" data-tour="next">${s.last?'Sätt igång':T.i?'Nästa':'Visa mig'}</button></div>`;
  c.querySelectorAll('[data-tour]').forEach(b=>b.onclick=()=>{const a=b.dataset.tour;if(a==='skip')tourEnd(true);else tourGo(a==='back'?-1:1)});
  T.el.classList.toggle('free',!tgt);
  tourPos();
  c.querySelector('[data-tour=next]').focus({preventScroll:true});
}
function tourPos(){
  if(!TOUR)return;
  const T=TOUR,s=T.steps[T.i],sp=T.el.querySelector('.tspot'),c=T.el.querySelector('.tcard');
  let tgt=s.sel&&document.querySelector(s.sel);
  if(tgt&&!tgt.getClientRects().length)tgt=document.querySelector('.tnav .tmore summary'); /* gömd under Mer i bottenmenyn */
  c.style.left=c.style.top='';
  if(!tgt){T.el.classList.add('free');return}
  T.el.classList.remove('free');
  const r=tgt.getBoundingClientRect(),p=6;
  Object.assign(sp.style,{left:(r.left-p)+'px',top:(r.top-p)+'px',width:(r.width+2*p)+'px',height:(r.height+2*p)+'px'});
  if(MOB){T.el.classList.toggle('ttop',r.top>innerHeight*.55);return} /* mobil: kortet nedtill, eller upptill om målet sitter i bottenmenyn (css) */
  const cw=c.offsetWidth,ch=c.offsetHeight,W=innerWidth,H=innerHeight;
  let top=r.bottom+p+14;if(top+ch>H-12)top=Math.max(12,r.top-p-14-ch);
  const left=Math.min(Math.max(12,r.left+r.width/2-cw/2),W-cw-12);
  c.style.left=left+'px';c.style.top=top+'px';
}
function tourEnd(save){
  if(!TOUR)return;const T=TOUR;TOUR=null;
  removeEventListener('resize',T.on);removeEventListener('scroll',T.on,true);document.removeEventListener('keydown',T.key);
  document.documentElement.classList.remove('touring');
  T.el.classList.add('out');setTimeout(()=>T.el.remove(),250);
  if(save&&ME){ls.set(tourKey(),'1');rpc('tour_set',{p_done:true}).catch(()=>{})}
  if(T.prev&&T.prev.focus&&T.prev.isConnected)T.prev.focus({preventScroll:true});
}
