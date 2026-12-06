/* Kviberg Playbook – 3D-uppspelning.
   Läser samma uppspelning (sim) som 2D-planen och ritar den i en hall med three.js.
   Spelarmodell + animationer: Quaternius "Universal Animation Library" (CC0), se LICENSE-Quaternius.txt.
   Koordinater: planens (x,y) i meter → X = x-10, Z = y. Målet står på Z = 0 (stolparna vid X = ±1,5). */
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {clone as skClone} from 'three/addons/utils/SkeletonUtils.js';

const BASE=new URL('.',import.meta.url).href;
const DT=1/30;
const COL={ours:0xc8102e,oursJ:0xf4f4f4,theirs:0x1d2d3b,theirsJ:0x9fb3c8,gk:0xe2b007,gkJ:0x3a3a3a};
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const sstep=(a,b,v)=>{const u=clamp((v-a)/(b-a));return u*u*(3-2*u)};
const lerpA=(a,b,u)=>{let d=b-a;while(d>Math.PI)d-=2*Math.PI;while(d<-Math.PI)d+=2*Math.PI;return a+d*u};
const V=(x,y,z)=>new THREE.Vector3(x,y,z);
const W=(p,h=0)=>V(p[0]-10,h,p[1]);
const hash=s=>{let h=7;for(const c of String(s))h=(h*31+c.charCodeAt(0))>>>0;return h/4294967296};

/* kameravinklar */
const CAMS={
  coach:{p:V(0,12.5,21.5),t:V(0,0,8.2),fov:46},
  gk:{p:V(0,1.75,-.55),t:V(0,1.1,10),fov:68},
  stand:{p:V(-19,8.5,9.5),t:V(0,0,7),fov:45},
};

let S=null; /* singleton: renderer + scen + modeller lever kvar mellan visningar */

function canvasTex(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),c);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t}

/* golvet: planen 20×40 m + 3 m marginal, ritat i en canvas */
function floorTex(logo){
  const k=40,MX=13,MZ=3,w=26*k,h=46*k;
  return canvasTex(w,h,(g)=>{
    const U=x=>(x+MX)*k,Vv=z=>(z+MZ)*k;
    g.fillStyle='#24658f';g.fillRect(0,0,w,h);
    g.fillStyle='#3383b4';g.fillRect(U(-10),Vv(0),20*k,40*k);
    const end=(z0,s)=>{ /* s=+1 målet vid z0 och planen mot +Z, s=-1 tvärtom */
      const Z=z=>Vv(z0+s*z);
      const area=r=>{g.beginPath();g.moveTo(U(-1.5-r),Z(0));
        for(let i=0;i<=24;i++){const a=Math.PI-i/24*Math.PI/2;g.lineTo(U(-1.5+r*Math.cos(a)),Z(r*Math.sin(a)))}
        for(let i=0;i<=24;i++){const a=Math.PI/2-i/24*Math.PI/2;g.lineTo(U(1.5+r*Math.cos(a)),Z(r*Math.sin(a)))}};
      area(6);g.closePath();g.fillStyle='#da9a48';g.fill();g.strokeStyle='#fff';g.lineWidth=.08*k;g.stroke();
      g.save();g.beginPath();g.rect(U(-10),Vv(0),20*k,40*k);g.clip();area(9);g.setLineDash([.45*k,.35*k]);g.lineWidth=.08*k;g.stroke();g.restore();
      g.fillStyle='#fff';g.fillRect(U(-.5),Z(7)-.04*k,1*k,.08*k);g.fillRect(U(-.075),Z(4)-.04*k,.15*k,.08*k);
    };
    end(0,1);end(40,-1);
    g.strokeStyle='#fff';g.lineWidth=.1*k;g.setLineDash([]);g.strokeRect(U(-10),Vv(0),20*k,40*k);
    g.beginPath();g.moveTo(U(-10),Vv(20));g.lineTo(U(10),Vv(20));g.stroke();
    if(logo){const s=5.2*k,r=logo.width/logo.height;g.globalAlpha=.9;g.drawImage(logo,U(0)-s*r/2,Vv(20)-s/2,s*r,s);g.globalAlpha=1}
  });
}

function goal(){
  const G=new THREE.Group();
  const stripes=canvasTex(8,64,g=>{for(let i=0;i<8;i++){g.fillStyle=i%2?'#ffffff':'#c8102e';g.fillRect(0,i*8,8,8)}});
  stripes.wrapS=stripes.wrapT=THREE.RepeatWrapping;
  const pm=new THREE.MeshStandardMaterial({map:stripes,roughness:.5});
  const post=(x)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(.08,2.08,.08),pm);m.position.set(x,1.04,-.04);G.add(m)};
  post(-1.54);post(1.54);
  const bar=new THREE.Mesh(new THREE.BoxGeometry(3.16,.08,.08),pm.clone());bar.material.map=stripes.clone();bar.material.map.rotation=Math.PI/2;bar.material.map.repeat.set(1,1);bar.position.set(0,2.04,-.04);G.add(bar);
  const net=canvasTex(64,64,g=>{g.clearRect(0,0,64,64);g.strokeStyle='rgba(255,255,255,.85)';g.lineWidth=3;for(let i=0;i<=64;i+=16){g.beginPath();g.moveTo(i,0);g.lineTo(i,64);g.stroke();g.beginPath();g.moveTo(0,i);g.lineTo(64,i);g.stroke()}});
  net.wrapS=net.wrapT=THREE.RepeatWrapping;
  const nm=(rx,ry)=>{const t=net.clone();t.repeat.set(rx,ry);t.needsUpdate=true;return new THREE.MeshBasicMaterial({map:t,transparent:true,side:THREE.DoubleSide,depthWrite:false})};
  const back=new THREE.Mesh(new THREE.PlaneGeometry(3,2),nm(15,10));back.position.set(0,1,-.9);G.add(back);
  const top=new THREE.Mesh(new THREE.PlaneGeometry(3,.9),nm(15,4.5));top.rotation.x=Math.PI/2;top.position.set(0,2,-.45);G.add(top);
  for(const s of[-1,1]){const sd=new THREE.Mesh(new THREE.PlaneGeometry(.9,2),nm(4.5,10));sd.rotation.y=Math.PI/2;sd.position.set(1.5*s,1,-.45);G.add(sd)}
  G.userData.back=back;
  return G;
}

/* hallen: golv runt planen, läktare längs långsidorna, väggar och tak */
function hall(scene,logo){
  const fl=new THREE.Mesh(new THREE.PlaneGeometry(26,46),new THREE.MeshStandardMaterial({map:floorTex(logo),roughness:.62,metalness:0}));
  fl.material.map.anisotropy=8;fl.rotation.x=-Math.PI/2;fl.position.set(0,0,20);scene.add(fl);
  const out=new THREE.Mesh(new THREE.PlaneGeometry(120,140),new THREE.MeshStandardMaterial({color:0x22262d,roughness:.9}));out.rotation.x=-Math.PI/2;out.position.set(0,-.01,20);scene.add(out);
  const g1=goal();scene.add(g1);const g2=goal();g2.rotation.y=Math.PI;g2.position.z=40;scene.add(g2);
  /* läktare: trappsteg med stolsrader */
  const tierM=new THREE.MeshStandardMaterial({color:0x30343b,roughness:.9}),seatM=new THREE.MeshStandardMaterial({color:0x9c0c24,roughness:.7});
  const seat=new THREE.BoxGeometry(.45,.45,.45),N=9,per=60;
  const inst=new THREE.InstancedMesh(seat,seatM,N*per*2);let n=0;const m4=new THREE.Matrix4();
  for(const s of[-1,1])for(let i=0;i<N;i++){
    const x=s*(15+i*.85),y=.45*i;
    const st=new THREE.Mesh(new THREE.BoxGeometry(.85,y+.45,42),tierM);st.position.set(x,(y+.45)/2,20);scene.add(st);
    for(let j=0;j<per;j++){m4.makeTranslation(x+s*.12,y+.67,-.5+j*.7);inst.setMatrixAt(n++,m4)}
  }
  scene.add(inst);
  const wallM=new THREE.MeshStandardMaterial({color:0x1a2230,roughness:1,side:THREE.BackSide});
  const room=new THREE.Mesh(new THREE.BoxGeometry(56,16,80),wallM);room.position.set(0,7.99,20);scene.add(room);
  /* banderoll bakom målet */
  const ban=canvasTex(1024,128,g=>{g.fillStyle='#c8102e';g.fillRect(0,0,1024,128);g.fillStyle='#fff';g.font='800 84px "Barlow Condensed",Arial,sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText('KVIBERGS HANDBOLLSKLUBB',512,68)});
  const bm=new THREE.Mesh(new THREE.PlaneGeometry(16,2),new THREE.MeshBasicMaterial({map:ban}));bm.position.set(0,3.2,-19.9);scene.add(bm);
  const ad=canvasTex(1024,64,g=>{g.fillStyle='#111';g.fillRect(0,0,1024,64);g.fillStyle='#fff';g.font='700 40px "Barlow Condensed",Arial,sans-serif';g.textBaseline='middle';for(let i=0;i<4;i++)g.fillText('KVIBERG  •  HEJA KVIBERG  •',i*256-30,34)});
  ad.wrapS=THREE.RepeatWrapping;
  const sideAd=(x)=>{const t=ad.clone();t.repeat.set(4,1);t.needsUpdate=true;const m=new THREE.Mesh(new THREE.PlaneGeometry(40,.9),new THREE.MeshBasicMaterial({map:t}));m.position.set(x,.45,20);m.rotation.y=x<0?Math.PI/2:-Math.PI/2;scene.add(m)};
  sideAd(-12.5);sideAd(12.5);
  const behind=new THREE.Mesh(new THREE.PlaneGeometry(26,.9),new THREE.MeshBasicMaterial({map:(()=>{const t=ad.clone();t.repeat.set(2.6,1);t.needsUpdate=true;return t})()}));behind.position.set(0,.45,-3.5);scene.add(behind);
  /* taklampor */
  const lm=new THREE.MeshBasicMaterial({color:0xfff6dc});
  for(let i=0;i<5;i++)for(const x of[-6,6]){const l=new THREE.Mesh(new THREE.BoxGeometry(2.4,.12,.7),lm);l.position.set(x,15.8,2+i*9);scene.add(l)}
}

function blobTex(){return canvasTex(64,64,g=>{const r=g.createRadialGradient(32,32,2,32,32,31);r.addColorStop(0,'rgba(0,0,0,.55)');r.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=r;g.fillRect(0,0,64,64)})}

function labelTex(txt,bg,fg){return canvasTex(128,64,g=>{g.fillStyle=bg;g.beginPath();g.roundRect(4,8,120,48,24);g.fill();g.fillStyle=fg;g.font='800 34px "Barlow Condensed",Arial,sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(txt,64,33)})}

function init(){
  const r=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
  r.setPixelRatio(Math.min(devicePixelRatio||1,matchMedia('(max-width:899px)').matches?1.75:2));
  r.outputColorSpace=THREE.SRGBColorSpace;r.toneMapping=THREE.ACESFilmicToneMapping;r.toneMappingExposure=1.05;
  const scene=new THREE.Scene();scene.background=new THREE.Color(0x121821);scene.fog=new THREE.Fog(0x121821,45,95);
  scene.add(new THREE.HemisphereLight(0xffffff,0x3a4250,1.6));
  const sun=new THREE.DirectionalLight(0xfff4e0,2.2);sun.position.set(6,20,12);scene.add(sun);
  const cam=new THREE.PerspectiveCamera(45,16/9,.1,200);cam.position.copy(CAMS.coach.p);
  const ctl=new OrbitControls(cam,r.domElement);ctl.target.copy(CAMS.coach.t);ctl.enableDamping=true;ctl.dampingFactor=.12;
  ctl.maxPolarAngle=Math.PI/2-.04;ctl.minDistance=1.5;ctl.maxDistance=60;ctl.screenSpacePanning=true;
  S={r,scene,cam,ctl,mode:'coach',fly:null,players:{},ball:null,glb:null,ctx:null,el:null,raf:0,ro:null,simKey:null,tracks:null,paths:null,pathKey:'',blob:blobTex()};
  if(location.hostname==='localhost')window.__kv3d={S,CAMS,THREE};
  ctl.addEventListener('start',()=>{if(S.fly)S.fly=null;if(S.mode!=='free'){S.mode='free';S.onMode&&S.onMode('free')}});
  const img=new Image();img.onload=()=>hall(scene,img);img.onerror=()=>hall(scene,null);img.src=new URL('../logo.png',BASE).href;
  const bm=new THREE.Mesh(new THREE.SphereGeometry(.105,20,14),new THREE.MeshStandardMaterial({color:0xffd21f,emissive:0x5a4300,roughness:.5}));
  const bs=new THREE.Mesh(new THREE.CircleGeometry(.22,20),new THREE.MeshBasicMaterial({map:S.blob,transparent:true,depthWrite:false}));bs.rotation.x=-Math.PI/2;
  scene.add(bm,bs);S.ball=bm;S.ballSh=bs;
  S.ring=new THREE.Mesh(new THREE.RingGeometry(.55,.72,40),new THREE.MeshBasicMaterial({color:0xffd21f,transparent:true,opacity:.9,depthWrite:false}));S.ring.rotation.x=-Math.PI/2;S.ring.visible=false;scene.add(S.ring);
}

/* ---------- spelarna ---------- */
const UPPER=/^(spine_02|spine_03|neck_01|Head|clavicle_[lr]|upperarm_[lr]|lowerarm_[lr]|hand_[lr])\./;
function makePlayer(id,kind){
  const g=S.glb,m=skClone(g.scene);
  const c=kind==='gk'?[COL.gk,COL.gkJ]:kind==='ours'?[COL.ours,COL.oursJ]:[COL.theirs,COL.theirsJ];
  m.traverse(o=>{if(o.isMesh){o.frustumCulled=false;const mats=(Array.isArray(o.material)?o.material:[o.material]).map(x=>{const n=x.clone();n.color=new THREE.Color(/joint/i.test(x.name)?c[1]:c[0]);n.roughness=.6;n.metalness=0;return n});o.material=Array.isArray(o.material)?mats:mats[0]}});
  const box=new THREE.Box3().setFromObject(m),h=box.max.y-box.min.y||1.8;m.scale.setScalar(1.88/h);
  const root=new THREE.Group();root.add(m);
  const mx=new THREE.AnimationMixer(m),A={};
  const clip=n=>g.animations.find(a=>a.name===n);
  const act=(n,c)=>{const a=mx.clipAction(c||clip(n));a.play();a.setEffectiveWeight(0);return a};
  if(kind==='ours')A.idle=act('Idle_Loop');
  A.ready=act('Sword_Idle');A.walk=act('Walk_Loop');A.jog=act('Jog_Fwd_Loop');A.sprint=act('Sprint_Loop');A.air=act('Jump_Loop');
  const pc=clip('Punch_Cross').clone();pc.name='throw_upper';pc.tracks=pc.tracks.filter(t=>UPPER.test(t.name));A.throw=act(null,pc);
  const B={};m.traverse(o=>{if(o.isBone)B[o.name]=o});const hand=B.hand_r,fing=B.middle_01_r;
  const sh=new THREE.Mesh(new THREE.CircleGeometry(.5,24),new THREE.MeshBasicMaterial({map:S.blob,transparent:true,depthWrite:false}));sh.rotation.x=-Math.PI/2;sh.position.y=.012;
  const lab=new THREE.Sprite(new THREE.SpriteMaterial({map:labelTex(id,kind==='ours'?'#c8102e':kind==='gk'?'#e2b007':'#1d2d3b','#fff'),depthTest:false,transparent:true,sizeAttenuation:false}));
  lab.scale.set(.05,.025,1);lab.position.y=2.2;lab.renderOrder=10;
  root.add(lab);
  S.scene.add(root,sh);
  return{id,kind,root,model:m,mx,A,B,hand,fing,sh,lab,labKind:kind};
}

/* spår per spelare: position, fart, sträcka och riktning var 1/30 s – räknas en gång per uppspelning */
function buildTracks(sim,fn){
  const T=sim.T+.5,n=Math.ceil(T/DT)+2,tr={};
  const ballXY=[],hold=[];for(let i=0;i<n;i++){const b=fn.ball(sim,i*DT);ballXY.push(b&&b.xy?b.xy:null);hold.push(b&&b.h||null)}
  const shots=sim.bt.filter(e=>e.t==='shot'),passes=sim.bt;
  for(const id in sim.home){
    const P=[],sp=[],D=[0],Y=[];
    for(let i=0;i<n;i++)P.push(fn.pos(sim,id,Math.min(i*DT,sim.T))||sim.home[id]);
    for(let i=0;i<n;i++){const a=P[Math.max(0,i-2)],b=P[Math.min(n-1,i+2)],k=(Math.min(n-1,i+2)-Math.max(0,i-2))*DT;sp.push(Math.hypot(b[0]-a[0],b[1]-a[1])/k);if(i)D.push(D[i-1]+Math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1]))}
    const att=fn.sideOf(id)==='A';
    let y=null;
    for(let i=0;i<n;i++){
      let tg;const p=P[i];
      const mvThr=att?.7:2.2;
      if(sp[i]>mvThr){const a=P[Math.max(0,i-2)],b=P[Math.min(n-1,i+2)];tg=Math.atan2(b[0]-a[0],b[1]-a[1])}
      else{let L=null;if(hold[i]===id)L=[10,0];else L=ballXY[i]||[10,0];if(id==='GK')L=ballXY[i]||[10,8];tg=Math.atan2(L[0]-p[0],L[1]-p[1]);if(Math.hypot(L[0]-p[0],L[1]-p[1])<.3)tg=y==null?Math.PI:y}
      if(y==null)y=tg;else y=lerpA(y,tg,1-Math.exp(-DT*9));
      Y.push(y);
    }
    tr[id]={P,sp,D,Y,throws:passes.filter(e=>e.p===id),shots:shots.filter(e=>e.p===id),screens:(sim.mv[id]||[]).filter(c=>c.t==='screen')};
  }
  return{n,tr};
}
const at=(arr,tm)=>{const k=clamp(tm/DT,0,arr.length-1),i=Math.floor(k),u=k-i;const a=arr[i],b=arr[Math.min(arr.length-1,i+1)];return typeof a==='number'?a+(b-a)*u:[a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u]};
const atA=(arr,tm)=>{const k=clamp(tm/DT,0,arr.length-1),i=Math.floor(k);return lerpA(arr[i],arr[Math.min(arr.length-1,i+1)],k-i)};

const STRIDE={walk:1.35,jog:3.3,sprint:4.6};
/* ---- handbollsposer i kod, ovanpå animationsklippen ----
   aim(): vrid ett ben så att det pekar åt en given riktning (i världen). Oberoende av riggens axlar. */
const _a=new THREE.Vector3(),_b=new THREE.Vector3(),_q=new THREE.Quaternion(),_qw=new THREE.Quaternion(),_qp=new THREE.Quaternion(),_I=new THREE.Quaternion(),_q2=new THREE.Quaternion(),UP=new THREE.Vector3(0,1,0);
function applyDelta(b,q,w){if(w<1){_q2.copy(q);q.copy(_I).slerp(_q2,w)}b.getWorldQuaternion(_qw).premultiply(q);b.parent.getWorldQuaternion(_qp).invert();b.quaternion.copy(_qp.multiply(_qw));b.updateWorldMatrix(false,true)}
function aim(b,c,dir,w){if(!b||!c||w<=.001)return;b.getWorldPosition(_a);c.getWorldPosition(_b);_b.sub(_a).normalize();_q.setFromUnitVectors(_b,dir);applyDelta(b,_q,w)}
function twist(b,ang,w){if(!b||w<=.001)return;_q.setFromAxisAngle(UP,ang);applyDelta(b,_q,w)}
const vmix=(a,b,u)=>a.clone().lerp(b,u).normalize();
/* riktningar uttryckta i spelarens ram: f = framåt, u = upp, r = höger (sida s=+1 höger arm, -1 vänster) */
const L=(F,R,f,u,r)=>F.clone().multiplyScalar(f).addScaledVector(UP,u).addScaledVector(R,r).normalize();
/* kast över axeln: uppsving bakåt/uppåt → släpp framför och ovanför huvudet → genomföring ned mot motsatt höft */
function throwPose(pl,x,k,F,R){
  const B=pl.B,w=sstep(-.62*k,-.38*k,x)*(1-sstep(.32*k,.7*k,x));if(w<=.001)return;
  const key=(a,b,c)=>x<=-.16*k?a:x<=0?vmix(a,b,sstep(-.16*k,0,x)):vmix(b,c,sstep(0,.24*k,x));
  const tw=x<=-.16*k?-.6:x<=0?-.6+.95*sstep(-.16*k,0,x):.35+.15*sstep(0,.24*k,x);
  twist(B.spine_02,tw*.5,w);twist(B.spine_03,tw*.5,w);
  aim(B.upperarm_r,B.lowerarm_r,key(L(F,R,-.45,.22,.9),L(F,R,.55,.75,.35),L(F,R,.85,-.25,-.2)),w);
  aim(B.lowerarm_r,B.hand_r,key(L(F,R,-.5,.88,-.05),L(F,R,.8,.6,0),L(F,R,.55,-.6,-.45)),w);
  /* vänsterarmen pekar mot målet i uppsvinget och dras in vid släppet */
  aim(B.upperarm_l,B.lowerarm_l,key(L(F,R,.75,.2,-.45),L(F,R,.3,-.3,-.6),L(F,R,.1,-.8,-.4)),w*.8);
  aim(B.lowerarm_l,B.hand_l,key(L(F,R,.9,.25,-.1),L(F,R,.6,.1,.3),L(F,R,.4,-.3,.4)),w*.8);
}
/* försvar: armarna uppe framför (hjälpa / blockera); målvakt: armarna ut och upp; spärr: armarna in mot kroppen */
function armsPose(pl,kind,w,F,R){
  const B=pl.B;if(w<=.001)return;
  for(const s of[1,-1]){const ua=s>0?B.upperarm_r:B.upperarm_l,la=s>0?B.lowerarm_r:B.lowerarm_l,h=s>0?B.hand_r:B.hand_l;
    if(kind==='def'){aim(ua,la,L(F,R,.55,.3,.55*s),w);aim(la,h,L(F,R,.5,.85,-.05*s),w)}
    else if(kind==='gk'){aim(ua,la,L(F,R,.25,.3,.9*s),w);aim(la,h,L(F,R,.2,.9,.3*s),w)}
    else if(kind==='scr'){aim(ua,la,L(F,R,.1,-.95,.3*s),w);aim(la,h,L(F,R,.55,-.45,.15*s),w)}}
}
function liftOf(tk,tm){let lift=0;for(const e of tk.shots){const u=(tm-(e.s-.32))/.75;if(u>0&&u<1)lift=Math.max(lift,Math.sin(Math.PI*u)*.55)}return lift}
function poseP(pl,tk,tm,yaw,side){
  const A=pl.A,sp=at(tk.sp,tm),d=at(tk.D,tm);
  /* fart → vikter mellan stå / gå / jogga / sprinta */
  let w={idle:0,walk:0,jog:0,sprint:0};
  if(sp<.35)w.idle=1;else if(sp<1.8){const u=sstep(.35,1.8,sp);w.idle=1-u;w.walk=u}else if(sp<3.6){const u=sstep(1.8,3.6,sp);w.walk=1-u;w.jog=u}else{const u=sstep(3.6,6.2,sp);w.jog=1-u;w.sprint=u}
  const scr=tk.screens.some(c=>tm>=c.s+c.d*.6&&tm<=c.s+c.d+1.2);
  const cyc=(a,len)=>{const D=a.getClip().duration;a.time=((d/len)%1+1)%1*D};
  cyc(A.walk,STRIDE.walk);cyc(A.jog,STRIDE.jog);cyc(A.sprint,STRIDE.sprint);
  if(A.idle)A.idle.time=tm%A.idle.getClip().duration;A.ready.time=tm%A.ready.getClip().duration;
  /* skott: hoppet (benen från Jump_Loop) */
  let air=0;for(const e of tk.shots){const u=(tm-(e.s-.32))/.75;if(u>-.1&&u<1.15)air=Math.max(air,sstep(-.1,.08,u)*(1-sstep(.9,1.15,u)))}
  const loco=1-air,att=side==='A';
  /* anfallare står upprätt (Idle_Loop), försvarare/målvakt i bred benställning (Sword_Idle – armarna läggs om nedan) */
  if(A.idle){A.idle.setEffectiveWeight(w.idle*loco);A.ready.setEffectiveWeight(0)}
  else A.ready.setEffectiveWeight(w.idle*loco);
  A.walk.setEffectiveWeight(w.walk*loco);A.jog.setEffectiveWeight(w.jog*loco);A.sprint.setEffectiveWeight(w.sprint*loco);
  A.air.setEffectiveWeight(air);A.air.time=.4;
  A.throw.setEffectiveWeight(0);
  pl.mx.update(0);
  const F=new THREE.Vector3(Math.sin(yaw),0,Math.cos(yaw)),R=F.clone().cross(UP);
  const still=(w.idle+w.walk*.6)*loco;
  if(pl.kind==='gk')armsPose(pl,'gk',still,F,R);
  else if(!att)armsPose(pl,'def',still,F,R);
  else if(scr)armsPose(pl,'scr',still,F,R);
  let best=null,bx=0;
  for(const e of tk.throws){const k=e.t==='shot'?1:.75,x=tm-e.s;if(x>-.7*k&&x<.75*k&&(!best||Math.abs(x)<Math.abs(bx))){best=e;bx=x}}
  if(best)throwPose(pl,bx,best.t==='shot'?1:.75,F,R);
}

/* banor för rörelsen som pågår: platta band på golvet med pilspets */
function pathMesh(pts,col,dash){
  const pos=[],idx=[],w=.07;let L=0;
  const add=(a,b,c)=>idx.push(a,b,c);
  const P=pts.map(p=>[p[0]-10,p[1]]);
  for(let i=0;i<P.length;i++){
    const a=P[Math.max(0,i-1)],b=P[Math.min(P.length-1,i+1)];let dx=b[0]-a[0],dz=b[1]-a[1];const l=Math.hypot(dx,dz)||1;dx/=l;dz/=l;
    pos.push(P[i][0]-dz*w,.02,P[i][1]+dx*w,P[i][0]+dz*w,.02,P[i][1]-dx*w);
    if(i){L+=Math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1]);if(!dash||Math.floor(L/.45)%2===0)add(2*i-2,2*i-1,2*i),add(2*i-1,2*i+1,2*i)}
  }
  const n=P.length,e=P[n-1],f=P[Math.max(0,n-3)];let dx=e[0]-f[0],dz=e[1]-f[1];const l=Math.hypot(dx,dz)||1;dx/=l;dz/=l;
  const b=pos.length/3;pos.push(e[0]+dx*.35,.021,e[1]+dz*.35,e[0]-dz*.26,.021,e[1]+dx*.26,e[0]+dz*.26,.021,e[1]-dx*.26);add(b,b+1,b+2);
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);
  return new THREE.Mesh(g,new THREE.MeshBasicMaterial({color:col,side:THREE.DoubleSide,transparent:true,opacity:.85,depthWrite:false}));
}
function updPaths(st,fn){
  const key=st.k+'|'+st.simKey+'|'+(st.vis.path?1:0)+'|'+st.role;
  if(key===S.pathKey)return;S.pathKey=key;
  if(S.paths){S.scene.remove(S.paths);S.paths.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material)o.material.dispose()})}
  S.paths=new THREE.Group();S.scene.add(S.paths);
  if(!st.vis.path)return;
  for(const c of st.clips){
    if(!st.sim.home[c.p]||fn.sideOf(c.p)==='D')continue;
    const ours=fn.isOurs(st.sim.t,c.p),col=ours?0x7d0619:0x0f1e2b;
    let pts;
    if(c.t==='pass'||c.t==='shot'){if(!st.sim.bt.includes(c))continue;const A=fn.pos(st.sim,c.p,c.s),B=c.t==='pass'?fn.pos(st.sim,c.to,c.s+(c.fly||.4)):[10.6,0];pts=[A,B]}
    else pts=fn.clipPts(st.sim,c);
    if(!pts||pts.length<2||pts.some(p=>!p))continue;
    const m=pathMesh(pts,c.t==='pass'||c.t==='shot'?0xffd21f:col,c.t==='pass'||c.t==='shot');
    if(st.role&&c.p!==st.role&&!(c.t==='pass'&&c.to===st.role))m.material.opacity=.3;
    S.paths.add(m);
  }
}

/* ---------- en bildruta ---------- */
const tmpV=new THREE.Vector3();
function frame(){
  S.raf=requestAnimationFrame(frame);
  const st=S.ctx&&S.ctx.state();if(!st||!S.glb)return;
  const fn=S.ctx.fn,sim=st.sim,tm=st.tm;
  if(S.simKey!==sim){S.simKey=sim;S.tracks=buildTracks(sim,fn);S.pathKey=''}
  st.simKey=S.tracks.n;
  /* skapa / visa / göm spelare */
  for(const id in S.players)S.players[id].root.visible=S.players[id].sh.visible=false;
  const hands={};
  for(const id in sim.home){
    const kind=id==='GK'?'gk':fn.isOurs(sim.t,id)?'ours':'theirs';
    let pl=S.players[id];if(pl&&pl.kind!==kind){S.scene.remove(pl.root,pl.sh);pl=null}
    if(!pl)pl=S.players[id]=makePlayer(id,kind);
    const side=fn.sideOf(id);if(side==='A'&&!st.vis.att||side==='D'&&!st.vis.def)continue;
    const tk=S.tracks.tr[id];const p=at(tk.P,tm),yaw=atA(tk.Y,tm);
    const lift=liftOf(tk,tm);
    pl.root.visible=pl.sh.visible=true;
    pl.root.position.set(p[0]-10,lift,p[1]);pl.root.rotation.y=yaw;pl.root.updateMatrixWorld(true);
    poseP(pl,tk,tm,yaw,fn.sideOf(id));
    pl.sh.position.set(p[0]-10,.012,p[1]);pl.sh.scale.setScalar(1-lift*.6);
    const dim=st.role&&id!==st.role&&kind==='ours';
    pl.lab.material.opacity=dim?.55:1;
    pl.root.updateMatrixWorld(true);
    if(pl.hand){const h=pl.hand.getWorldPosition(new THREE.Vector3());if(pl.fing){const f=pl.fing.getWorldPosition(tmpV);h.lerp(f,1.25)}hands[id]=h}
  }
  /* min markering */
  const me=st.role&&S.players[st.role];
  S.ring.visible=!!(me&&me.root.visible);if(S.ring.visible){S.ring.position.set(me.root.position.x,.015,me.root.position.z)}
  /* bollen */
  const b=fn.ball(sim,tm);let bp=null;
  const handOf=id=>hands[id]?hands[id].clone().add(V(0,-.02,0)):(sim.home[id]?W(fn.pos(sim,id,tm),1.2):null);
  if(b&&b.h){bp=handOf(b.h);
    const d=(sim.mv[b.h]||[]).find(c=>c.t==='dribble'&&tm>c.s&&tm<c.s+c.d);
    if(d&&bp){const ph=Math.abs(Math.cos((tm-d.s)*Math.PI*2.2));bp.y=.1+(bp.y-.1)*ph}}
  else{
    let ev=null;for(const e of sim.bt){if(tm<e.s)break;ev=e}
    if(ev){const fl=ev.t==='pass'?(ev.fly||.4):.35,u=clamp((tm-ev.s)/fl);
      const A=W(fn.pos(sim,ev.p,ev.s),1.75);
      if(ev.t==='pass'){const B=W(fn.pos(sim,ev.to,ev.s+fl),1.35);const L=A.distanceTo(B);bp=A.clone().lerp(B,u);bp.y+=Math.sin(Math.PI*u)*Math.min(.6,L*.05);
        const h1=hands[ev.p],h2=hands[ev.to];if(h1)bp.lerp(h1,1-sstep(0,.25,u));if(h2&&u>.7)bp.lerp(h2,sstep(.7,1,u))}
      else{const r=hash(ev.id),tg=V(.6+(r-.5)*1.6,.5+r*1.2,-.35);
        if(u<1){bp=A.clone().lerp(tg,u);const h1=hands[ev.p];if(h1)bp.lerp(h1,1-sstep(0,.2,u))}
        else{const g=tm-ev.s-fl;bp=tg.clone();bp.z=-.35-Math.min(.45,g*1.5);bp.y=Math.max(.095,tg.y-g*g*4.9)}}}
  }
  S.ball.visible=S.ballSh.visible=!!bp;
  if(bp){S.ball.position.copy(bp);S.ballSh.position.set(bp.x,.013,bp.z);S.ballSh.scale.setScalar(clamp(1-bp.y/3,.3,1))}
  updPaths(st,fn);
  /* kamera */
  const follow=(camP,camT,fov)=>{if(S.fly)flyStep(camP,camT,fov);else{S.cam.position.lerp(camP,.18);S.ctl.target.lerp(camT,.18);S.cam.fov+=(effFov(fov)-S.cam.fov)*.2;S.cam.updateProjectionMatrix()}};
  const gk=S.players.GK&&sim.home.GK?S.players.GK:null;
  if(gk)gk.root.visible=gk.root.visible&&S.mode!=='gk';
  if(S.mode==='me'&&me&&me.root.visible){
    const P=me.root.position,ours=st.sim.t.type==='off';
    const dir=ours?V(-P.x,0,-P.z):V(P.x,0,P.z);if(dir.lengthSq()<1e-4)dir.set(0,0,-1);dir.normalize();
    follow(P.clone().addScaledVector(dir,-2.6).add(V(0,2.15,0)),P.clone().addScaledVector(dir,6).add(V(0,1.1,0)),62);
  }else if(S.mode==='gk'&&gk){
    const P=gk.sh.position;let L=bp&&bp.z>P.z+2.5?bp.clone():V(P.x*.3,1,9);L.y=clamp(L.y,.8,1.5);
    follow(V(P.x,1.72,P.z-.05),L,70);
  }else if(S.fly){const c=camOf(S.mode);flyStep(c.p,c.t,c.fov,c.raw)}
  S.ctl.update();
  S.r.render(S.scene,S.cam);
}
/* smal ruta (mobil på höjden): bredda synfältet så att lika mycket av planen syns i sidled */
const effFov=f=>{const a=S.cam.aspect;if(a>=1.27)return f;const r=Math.PI/180;return Math.min(88,2*Math.atan(Math.tan(f*r/2)*1.27/a)/r)};
const camOf=m=>m==='coach'&&S.cam.aspect<.95?{p:V(0,17,16),t:V(0,0,7.4),fov:80,raw:1}:CAMS[m]||CAMS.coach;
function flyStep(p,t,fov,raw){if(!raw)fov=effFov(fov);
  const f=S.fly,u=sstep(0,1,(performance.now()-f.t0)/700);
  S.cam.position.lerpVectors(f.p,p,u);S.ctl.target.lerpVectors(f.t,t,u);S.cam.fov=f.fov+(fov-f.fov)*u;S.cam.updateProjectionMatrix();
  if(u>=1)S.fly=null;
}
function fit(){if(!S||!S.el)return;const w=S.el.clientWidth,h=S.el.clientHeight;if(!w||!h)return;S.r.setSize(w,h,false);S.cam.aspect=w/h;S.cam.updateProjectionMatrix();if(CAMS[S.mode])setCam(S.mode)}

/* ---------- publikt API ---------- */
export async function attach(el,ctx,onProgress){
  if(!S)init();
  if(!S.glb)S.glbP=S.glbP||new Promise((res,rej)=>new GLTFLoader().load(new URL('spelare.glb',BASE).href,res,e=>{if(onProgress&&e.total)onProgress(e.loaded/e.total)},rej));
  if(!S.glb)S.glb=await S.glbP;
  S.ctx=ctx;S.el=el;el.prepend(S.r.domElement);S.r.domElement.className='c3d';
  if(S.ro)S.ro.disconnect();S.ro=new ResizeObserver(fit);S.ro.observe(el);fit();
  S.onMode=ctx.onMode;
  cancelAnimationFrame(S.raf);S.raf=requestAnimationFrame(frame);
  return S.mode;
}
export function setCam(mode){
  if(!S)return;S.mode=mode;
  S.fly={t0:performance.now(),p:S.cam.position.clone(),t:S.ctl.target.clone(),fov:S.cam.fov};
}
export function getMode(){return S?S.mode:'coach'}
export function detach(){
  if(!S)return;cancelAnimationFrame(S.raf);S.raf=0;if(S.ro)S.ro.disconnect();S.ro=null;
  if(S.r.domElement.parentNode)S.r.domElement.remove();S.ctx=null;S.el=null;
}
