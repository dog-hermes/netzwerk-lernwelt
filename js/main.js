(function(){
'use strict';
if(!window.THREE){document.body.insertAdjacentHTML('beforeend','<div id="err">Die 3D-Bibliothek konnte nicht geladen werden. Bitte Seite neu laden.</div>');return;}
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const C = {privat:0x2bff88, oeff:0x3aa0ff, res:0x8b93a7, dns:0xff9a2e, multi:0xc77dff, loop:0x2ee6e6, fw:0xff4d6d, dmz:0xffd23f, ink:0x9fb4ff, pkt:0xf4f7ff};
const CSSV = {privat:'var(--privat)', oeff:'var(--oeff)', res:'var(--res)', dns:'var(--dns)', multi:'var(--multi)', loop:'var(--loop)', fw:'var(--fw)', dmz:'var(--dmz)', ink:'var(--accent)'};
const CATN = {privat:'Privat', oeff:'Öffentlich', res:'Reserviert', dns:'DNS', multi:'Multicast', loop:'Loopback / Link-Local', fw:'Sicherheit', dmz:'DMZ', ink:'Infrastruktur'};
const V = (x,y,z)=>new THREE.Vector3(x,y,z);
const fmt = n => Number(n).toLocaleString('de-CH');

/* ---------- Renderer ---------- */
let renderer;
try{ renderer = new THREE.WebGLRenderer({antialias:true}); }
catch(e){ document.body.insertAdjacentHTML('beforeend','<div id="err">Dein Browser unterstützt kein WebGL. Die 3D-Welt kann hier nicht angezeigt werden.</div>'); return; }
renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
renderer.setSize(innerWidth, innerHeight);
renderer.setClearColor(0x04060c,1);
document.getElementById('app').appendChild(renderer.domElement);
const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x04060c, 0.0027);
const camera = new THREE.PerspectiveCamera(55, innerWidth/innerHeight, 0.1, 2500);
scene.add(new THREE.AmbientLight(0x8899ff,0.4));
const dl = new THREE.DirectionalLight(0xffffff,0.55); dl.position.set(60,140,90); scene.add(dl);
scene.add(new THREE.HemisphereLight(0x4466ff,0x080810,0.35));

let composer=null, bloom=null;
try{
  if(THREE.EffectComposer && THREE.RenderPass && THREE.UnrealBloomPass){
    composer = new THREE.EffectComposer(renderer);
    composer.addPass(new THREE.RenderPass(scene,camera));
    bloom = new THREE.UnrealBloomPass(new THREE.Vector2(innerWidth,innerHeight), 0.9, 0.45, 0.16);
    composer.addPass(bloom);
  }
}catch(e){ composer=null; }

/* ---------- Bausteine ---------- */
function fillMat(color,k=.22,op=.92){
  return new THREE.MeshStandardMaterial({color:new THREE.Color(color).multiplyScalar(.3), emissive:color, emissiveIntensity:k, roughness:.45, metalness:.15, transparent:op<1, opacity:op});
}
function lineMat(color,op=1){ return new THREE.LineBasicMaterial({color, transparent:op<1, opacity:op}); }
function neon(geo,color,k=.25,op=.92){
  const g=new THREE.Group();
  const m=new THREE.Mesh(geo, fillMat(color,k,op));
  const e=new THREE.LineSegments(new THREE.EdgesGeometry(geo,20), lineMat(color));
  g.add(m,e); g.userData.mesh=m; return g;
}
function box(w,h,d,color,k,op){ return neon(new THREE.BoxGeometry(w,h,d),color,k,op); }
function dotMesh(r,color){ return new THREE.Mesh(new THREE.SphereGeometry(r,10,10), new THREE.MeshBasicMaterial({color})); }

const pickables=[], keyMeshes={};
function pick(obj,key,tip){
  obj.traverse(o=>{ if(o.isMesh){
    o.userData.key=key; o.userData.tip=tip||null; pickables.push(o);
    (keyMeshes[key]=keyMeshes[key]||[]).push(o);
    if(o.material && o.material.emissiveIntensity!==undefined) o.userData.baseK=o.material.emissiveIntensity;
  }});
  return obj;
}

/* Labels (HTML über 3D) */
const labelsEl=document.getElementById('labels'), labels=[];
function label(obj,text,o={}){
  const el=document.createElement(o.key?'button':'div');
  el.className='lbl '+(o.cls||'');
  if(o.html) el.innerHTML=text; else el.textContent=text;
  if(o.key){ el.type='button'; el.dataset.key=o.key; }
  if(o.color) el.style.setProperty('--c',o.color);
  labelsEl.appendChild(el);
  const L={el,obj,off:V(o.x||0,o.y||0,o.z||0),max:o.max||75,vis:true,hidden:!!o.hidden};
  labels.push(L); return L;
}

/* Stationen */
const R=84, stations=[];
function makeStation(i,id,title,color,cssColor){
  const a=i/7*Math.PI*2;
  const g=new THREE.Group(); g.position.set(Math.sin(a)*R,0,Math.cos(a)*R); g.rotation.y=a+Math.PI; scene.add(g);
  const ring=new THREE.Mesh(new THREE.RingGeometry(23,23.35,128), new THREE.MeshBasicMaterial({color,transparent:true,opacity:.6,side:THREE.DoubleSide}));
  ring.rotation.x=-Math.PI/2; ring.position.y=.03; g.add(ring);
  const disc=new THREE.Mesh(new THREE.CircleGeometry(23,96), new THREE.MeshBasicMaterial({color,transparent:true,opacity:.035,side:THREE.DoubleSide}));
  disc.rotation.x=-Math.PI/2; disc.position.y=.02; g.add(disc);
  const st={i,id,title,color,css:cssColor,group:g,nodes:{},cam:V(0,24,38),look:V(0,3,0)};
  stations.push(st);
  label(g,`<span class="n">${i+1}</span>${title}`,{y:19,z:-17,cls:'st',max:430,key:'fly:'+i,html:true,color:cssColor});
  return st;
}
function node(st,name,x,y,z){ st.nodes[name]=V(x,y,z); }
function link(st,a,b,color,op=.5){ const l=new THREE.Line(new THREE.BufferGeometry().setFromPoints([a,b]), lineMat(color,op)); st.group.add(l); return l; }
function put(st,obj,x,y,z){ obj.position.set(x,y,z); st.group.add(obj); return obj; }

/* Modelle */
function laptop(color){ const g=new THREE.Group(); const b=box(3,.18,2.1,color,.3); b.position.y=.09; const s=box(3,1.9,.1,color,.5); s.position.set(0,1.02,-1.02); s.rotation.x=-.22; g.add(b,s); return g; }
function phone(color){ const g=new THREE.Group(); const p=box(.95,1.8,.14,color,.5); p.position.y=.9; p.rotation.y=.3; g.add(p); return g; }
function tv(color){ const g=new THREE.Group(); const s=box(3.4,2,.15,color,.45); s.position.y=1.8; const f=box(.3,.8,.3,color,.2); f.position.y=.4; g.add(s,f); return g; }
function router(color){ const g=new THREE.Group(); const b=box(3.2,.8,2,color,.3); b.position.y=.4; g.add(b);
  for(const x of [-1.1,1.1]){ const an=box(.12,1.6,.12,color,.6); an.position.set(x,1.5,-.8); g.add(an); }
  for(let k=0;k<5;k++){ const l=dotMesh(.08,0xffffff); l.position.set(-.8+k*.4,.5,1.01); g.add(l); } return g; }
function server(color,h=3.2){ const g=new THREE.Group(); const b=box(1.7,h,1.7,color,.25); b.position.y=h/2; g.add(b);
  for(let k=0;k<Math.floor(h/.6);k++){ const s=new THREE.Mesh(new THREE.BoxGeometry(1.2,.06,.02), new THREE.MeshBasicMaterial({color})); s.position.set(0,.4+k*.6,.86); g.add(s); } return g; }
function cloud(color){ const g=new THREE.Group();
  for(const [x,y,z,r] of [[0,0,0,2.4],[2,.3,.4,1.8],[-2,.2,-.3,1.9],[.8,1.4,0,1.7],[-.9,1.2,.5,1.5],[0,-.3,1.6,1.4]]){ const n=neon(new THREE.IcosahedronGeometry(r,1),color,.16,.5); n.position.set(x,y,z); g.add(n); }
  return g; }
function firewall(color){ const g=new THREE.Group();
  for(let r=0;r<5;r++){ const n=r%2?3:4; for(let c=0;c<n;c++){ const b=box(.8,.86,1.8,color,.32); b.position.set(0,.45+r*.92,(c-(n-1)/2)*1.9); g.add(b); } } return g; }
function sw(color){ const g=new THREE.Group(); const b=box(3.4,.5,1.4,color,.3); b.position.y=.25; g.add(b);
  for(let k=0;k<8;k++){ const p=new THREE.Mesh(new THREE.BoxGeometry(.22,.14,.04), new THREE.MeshBasicMaterial({color:k%3?color:0xffffff})); p.position.set(-1.3+k*.37,.3,.71); g.add(p); } return g; }
function dnsSrv(color,n=3){ const g=new THREE.Group(); for(let k=0;k<n;k++){ const c=neon(new THREE.CylinderGeometry(1.2,1.2,.7,24),color,.32); c.position.y=.4+k*.85; g.add(c); } return g; }
function proxy(color){ const g=neon(new THREE.CylinderGeometry(1.3,1.3,2.6,8),color,.3); g.position.y=1.3; const w=new THREE.Group(); w.add(g); return w; }
function hexNode(color,r=1.6,h=1.2){ const g=neon(new THREE.CylinderGeometry(r,r,h,6),color,.3); g.position.y=h/2; const w=new THREE.Group(); w.add(g); return w; }
function plate(w,d,color){ return box(w,.12,d,color,.14,.22); }
function pillar(h,color){ const p=neon(new THREE.CylinderGeometry(.45,.6,h,12),color,.12,.6); p.position.y=h/2; return p; }

/* ---------- Umgebung ---------- */
const grid=new THREE.GridHelper(700,140,0x1d2c5c,0x0c1430); grid.material.transparent=true; grid.material.opacity=.55; scene.add(grid);
(function stars(){ const n=1600, p=new Float32Array(n*3); for(let i=0;i<n;i++){ const r=380+Math.random()*420, t=Math.random()*Math.PI*2, ph=Math.acos(Math.random()*1.6-.6); p[i*3]=r*Math.sin(ph)*Math.cos(t); p[i*3+1]=Math.abs(r*Math.cos(ph))+20; p[i*3+2]=r*Math.sin(ph)*Math.sin(t); }
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.BufferAttribute(p,3));
  const s=new THREE.Points(g,new THREE.PointsMaterial({color:0x8fa6ff,size:1.4,sizeAttenuation:true,transparent:true,opacity:.7,fog:false})); scene.add(s); })();

/* Zentrum: das Internet */
const globe=new THREE.Group(); globe.position.set(0,9,0); scene.add(globe);
const gGeo=new THREE.IcosahedronGeometry(7,2);
const gMesh=new THREE.Mesh(gGeo, fillMat(C.oeff,.12,.35)); globe.add(gMesh);
globe.add(new THREE.LineSegments(new THREE.EdgesGeometry(gGeo,1), lineMat(C.oeff,.55)));
pick(gMesh,'internet','Da Internetz, yo');
label(globe,'Da Internetz, yo',{y:9.5,cls:'big',max:300,key:'internet'});

/* ---------- Station 1: IPv4 ---------- */
const S1=makeStation(0,'ipv4','IPv4-Adressraum',C.oeff,'var(--oeff)'); S1.cam.set(0,30,35); S1.look.set(0,0,-2);
function blockCat(i){ if(i===0) return 'res'; if(i===10) return 'privat'; if(i===127) return 'loop'; if(i>=224&&i<=239) return 'multi'; if(i>=240) return 'res'; return 'oeff'; }
const PARTIAL={100:['res','100.64.0.0/10 · Carrier-Grade-NAT'],169:['loop','169.254.0.0/16 · Link-Local'],172:['privat','172.16.0.0/12 · privat'],192:['privat','192.168.0.0/16 · privat'],198:['res','198.18.0.0/15 · 198.51.100.0/24'],203:['res','203.0.113.0/24 · Dokumentation']};
const blocks=[];
for(let i=0;i<256;i++){
  const cat=blockCat(i), h=cat==='oeff'?1:1.35;
  const cx=(i%16-7.5)*1.9, cz=(Math.floor(i/16)-7.5)*1.9;
  const b=box(1.55,h,1.55,C[cat],cat==='oeff'?.2:.5); b.position.set(cx,h/2,cz); S1.group.add(b);
  const tip=`${i}.0.0.0/8 · ${CATN[cat]}${PARTIAL[i]?' (teilweise speziell)':''}`;
  pick(b,'v4:'+i,tip);
  if(PARTIAL[i]){ const cap=box(1.55,.4,1.55,C[PARTIAL[i][0]],.7); cap.position.set(cx,h+.2,cz); S1.group.add(cap); pick(cap,'v4:'+i,tip); }
  blocks.push(b);
}
for(const i of [0,10,100,127,169,172,192,224,240]){ label(S1.group,i+'/8',{x:(i%16-7.5)*1.9,y:2.6,z:(Math.floor(i/16)-7.5)*1.9,cls:'sm',max:62,key:'v4:'+i}); }
/* Adress-Anatomie */
const oct=['192','168','1','23'];
oct.forEach((o,k)=>{ const net=k<3; const b=box(3.1,1.6,1.2,net?C.privat:0xf0f3ff,net?.45:.35); put(S1,b,-5.4+k*3.6,7,-19.5); pick(b,'anatomy','Aufbau einer Adresse');
  label(S1.group,o,{x:-5.4+k*3.6,y:7,z:-18.8,cls:'big',max:70,key:'anatomy'}); });
label(S1.group,'Netzanteil · 24 Bit',{x:-1.8,y:9,z:-19.5,cls:'sm hl',max:70,color:'var(--privat)'});
label(S1.group,'Host · 8 Bit',{x:5.4,y:9,z:-19.5,cls:'sm',max:70});
label(S1.group,'192.168.1.23/24  ·  Maske 255.255.255.0',{x:0,y:4.9,z:-19.5,cls:'sm',max:70,key:'anatomy'});

/* ---------- Station 2: IPv6 ---------- */
const S2=makeStation(1,'ipv6','IPv6',C.oeff,'var(--oeff)'); S2.cam.set(0,15,34); S2.look.set(0,6,0);
const big=new THREE.Group(); big.position.set(-3,10,-8); S2.group.add(big);
const bigGeo=new THREE.IcosahedronGeometry(8,3); const bigM=new THREE.Mesh(bigGeo,fillMat(C.oeff,.1,.16)); big.add(bigM);
big.add(new THREE.LineSegments(new THREE.EdgesGeometry(bigGeo,1),lineMat(C.oeff,.45)));
pick(bigM,'v6sphere','IPv6: 2¹²⁸ Adressen');
label(S2.group,'IPv6 · 2¹²⁸ ≈ 3,4 × 10³⁸ Adressen',{x:-3,y:19.5,z:-8,cls:'big',max:90,key:'v6sphere'});
const v4dot=dotMesh(.18,0xffffff); v4dot.position.set(9,6,-6); S2.group.add(v4dot); pick(v4dot,'v4dot','IPv4: 2³² Adressen');
const v4halo=new THREE.Mesh(new THREE.SphereGeometry(.7,16,16),new THREE.MeshBasicMaterial({color:C.oeff,transparent:true,opacity:.18})); v4halo.position.copy(v4dot.position); S2.group.add(v4halo); pick(v4halo,'v4dot','IPv4: 2³² Adressen');
label(S2.group,'IPv4 · 2³² ≈ 4,3 Mrd.',{x:9,y:7.4,z:-6,cls:'sm',max:80,key:'v4dot'});
const HX=['2001','0db8','85a3','0000','0000','8a2e','0370','7334'];
HX.forEach((h,k)=>{ const part=k<3?'pre':k===3?'sub':'iid'; const col=part==='pre'?C.oeff:part==='sub'?C.loop:0xf0f3ff;
  const b=box(3,1.5,1.2,col,.45); put(S2,b,-12.25+k*3.5,1.4,9); pick(b,'hx:'+part,'Gruppe '+(k+1)+': '+h);
  label(S2.group,h,{x:-12.25+k*3.5,y:1.4,z:9.7,cls:'big',max:70,key:'hx:'+part}); });
label(S2.group,'Routing-Präfix · 48 Bit',{x:-8.75,y:3.3,z:9,cls:'sm hl',max:70,color:'var(--oeff)',key:'hx:pre'});
label(S2.group,'Subnetz · 16',{x:-1.75,y:3.3,z:9,cls:'sm hl',max:70,color:'var(--loop)',key:'hx:sub'});
label(S2.group,'Interface-ID · 64 Bit',{x:7,y:3.3,z:9,cls:'sm',max:70,key:'hx:iid'});
label(S2.group,'kurz:  2001:db8:85a3::8a2e:370:7334',{x:0,y:-.4,z:11,cls:'big',max:70,key:'ipv6'});

/* ---------- Station 3: Vergabe ---------- */
const S3=makeStation(2,'vergabe','Vergabe der Adressen',C.ink,'var(--accent)'); S3.cam.set(0,15,35); S3.look.set(0,6,0);
const iana=neon(new THREE.OctahedronGeometry(2.4,0),C.ink,.4); put(S3,iana,0,13,-7); pick(iana,'iana','IANA');
label(S3.group,'IANA',{y:16.2,z:-7,cls:'big',max:90,key:'iana'});
const RIRS=[['arin','ARIN',-14],['lacnic','LACNIC',-7],['ripe','RIPE NCC',0],['afrinic','AFRINIC',7],['apnic','APNIC',14]];
for(const [id,nm,x] of RIRS){ const col=id==='ripe'?C.oeff:C.ink; const r=neon(new THREE.CylinderGeometry(1.5,1.5,1.1,6),col,.32); put(S3,r,x,7.5,-2); pick(r,'rir:'+id,nm);
  label(S3.group,nm,{x,y:9.1,z:-2,max:90,key:'rir:'+id}); link(S3,V(0,13,-7),V(x,7.5,-2),C.ink,.45); }
const ispR=router(C.oeff); ispR.scale.setScalar(1.25); put(S3,ispR,0,2.6,5); pick(ispR,'isp','Provider / LIR');
label(S3.group,'Provider (LIR) · z.B. Swisscom',{y:6,z:5,max:80,key:'isp'}); link(S3,V(0,7.5,-2),V(0,3.6,5),C.oeff,.6);
const house=new THREE.Group(); const hb=box(3,2,3,C.privat,.25); hb.position.y=1; const roof=neon(new THREE.ConeGeometry(2.5,1.6,4),C.privat,.3); roof.position.y=2.8; roof.rotation.y=Math.PI/4; house.add(hb,roof);
put(S3,house,0,0,12); pick(house,'kunde','Endkunde'); label(S3.group,'Endkunde · 1 IPv4 + IPv6 /56',{y:4.6,z:12,max:80,key:'kunde'}); link(S3,V(0,2.6,5),V(0,2.4,12),C.oeff,.6);
label(S3.group,'/8-Blöcke',{x:-3.5,y:10.8,z:-4.6,cls:'sm',max:60});
label(S3.group,'Teilblöcke',{x:1.8,y:5.4,z:1.5,cls:'sm',max:60});
label(S3.group,'einzelne Adressen',{x:2.8,y:2,z:8.6,cls:'sm',max:60});

/* ---------- Station 4: Heimnetz ---------- */
const S4=makeStation(3,'home','Heimnetz',C.privat,'var(--privat)'); S4.cam.set(0,19,31); S4.look.set(-1,1,0);
const hp=plate(16,18,C.privat); put(S4,hp,-8,.06,0); pick(hp,'home','Heimnetz');
label(S4.group,'Heimnetz 192.168.1.0/24',{x:-8,y:.6,z:8.4,cls:'hl',color:'var(--privat)',max:80,key:'home'});
const hl=laptop(C.privat); put(S4,hl,-12,.12,4); pick(hl,'h_laptop','Laptop'); node(S4,'laptop',-12,2.2,4);
const lapL=label(S4.group,'Laptop · 192.168.1.23',{x:-12,y:3.2,z:4,max:70,key:'h_laptop'});
const hph=phone(C.privat); put(S4,hph,-12,.12,-4); pick(hph,'h_phone','Handy'); node(S4,'phone',-12,2.2,-4);
label(S4.group,'Handy · 192.168.1.24',{x:-12,y:3,z:-4,max:70,key:'h_phone'});
const htv=tv(C.privat); put(S4,htv,-5,.12,-6.5); pick(htv,'h_tv','Smart-TV');
label(S4.group,'TV · 192.168.1.40',{x:-5,y:3.6,z:-6.5,max:70,key:'h_tv'});
const hr=router(0xf0f3ff); put(S4,hr,0,.12,0); pick(hr,'h_router','Router'); node(S4,'router',0,2,0);
label(S4.group,'Router · LAN 192.168.1.1 · WAN 203.0.113.45',{y:3,max:70,key:'h_router'});
const hc=cloud(C.oeff); put(S4,hc,13,4,0); pick(hc,'h_cloud','Internet'); node(S4,'cloud',13,4.6,0);
label(S4.group,'Internet',{x:13,y:8,max:80,cls:'big',key:'h_cloud'});
link(S4,V(-12,.3,4),V(0,.3,0),C.privat,.5); link(S4,V(-12,.3,-4),V(0,.3,0),C.privat,.5); link(S4,V(-5,.3,-6.5),V(0,.3,0),C.privat,.5); link(S4,V(0,.6,0),V(13,3,0),C.oeff,.6);
const natL=label(S4.group,'',{x:3.5,y:6.2,z:0,cls:'tbl',max:90,hidden:true});

/* ---------- Station 5: Unternehmensnetz ---------- */
const S5=makeStation(4,'firma','Unternehmensnetz',C.ink,'var(--accent)'); S5.cam.set(0,30,32); S5.look.set(0,0,-1);
const v10=plate(13,9,C.privat); put(S5,v10,-13,.06,7.5); pick(v10,'f_vlan10','VLAN 10 · Clients');
label(S5.group,'VLAN 10 · Clients · 10.10.0.0/16',{x:-13,y:.6,z:12.4,cls:'hl',color:'var(--privat)',max:80,key:'f_vlan10'});
[[-17,9],[-13,6],[-9.5,9.5]].forEach(([x,z],k)=>{ const p=laptop(C.privat); put(S5,p,x,.12,z); pick(p,'f_pc','Client-PC'); link(S5,V(x,.3,z),V(-4,.3,0),C.privat,.35); });
node(S5,'pc1',-17,2.2,9);
label(S5.group,'PC · 10.10.4.17',{x:-17,y:3.2,z:9,max:60,key:'f_pc'});
const v20=plate(14,10,C.privat); put(S5,v20,-13,.06,-8); pick(v20,'f_vlan20','VLAN 20 · Server');
label(S5.group,'VLAN 20 · Server · 10.20.0.0/16',{x:-13,y:.6,z:-13.4,cls:'hl',color:'var(--privat)',max:80,key:'f_vlan20'});
const fp=proxy(C.privat); put(S5,fp,-17,.12,-5.5); pick(fp,'f_fwd','Forward-Proxy'); node(S5,'fwd',-17,3.2,-5.5);
label(S5.group,'Forward-Proxy · 10.20.0.8',{x:-17,y:3.6,z:-5.5,max:70,key:'f_fwd'});
const idn=dnsSrv(C.dns); put(S5,idn,-9.5,.12,-5.5); pick(idn,'f_idns','Interner DNS');
label(S5.group,'Interner DNS · 10.20.0.53',{x:-9.5,y:3.6,z:-5.5,max:70,key:'f_idns'});
[[-16,-10.5],[-12,-10.5]].forEach(([x,z],k)=>{ const s=server(C.privat,2.6); put(S5,s,x,.12,z); pick(s,'f_app','App-Server'); });
node(S5,'app1',-14,3.2,-10.5);
label(S5.group,'App-Server · 10.20.0.31/.32',{x:-14,y:3.4,z:-10.5,max:70,key:'f_app'});
const core=sw(0xf0f3ff); put(S5,core,-4,.12,0); pick(core,'f_core','Core-Switch'); node(S5,'core',-4,1.4,0);
label(S5.group,'Core-Switch (Layer 3)',{x:-4,y:1.6,z:1.6,max:70,key:'f_core'});
link(S5,V(-4,.3,0),V(-13,.3,-3),C.privat,.45); link(S5,V(-4,.3,0),V(4,.3,0),0xf0f3ff,.5);
const fw=firewall(C.fw); put(S5,fw,4,.06,0); pick(fw,'f_fw','Firewall'); node(S5,'fw',4,5.6,0);
label(S5.group,'Firewall',{x:4,y:6,cls:'hl',color:'var(--fw)',max:80,key:'f_fw'});
const dmz=plate(10,7,C.dmz); put(S5,dmz,11,.06,-11); pick(dmz,'f_dmz','DMZ');
label(S5.group,'DMZ · 172.16.1.0/24',{x:11,y:.6,z:-7.2,cls:'hl',color:'var(--dmz)',max:80,key:'f_dmz'});
const rp=hexNode(C.dmz); put(S5,rp,11,.12,-11); pick(rp,'f_rp','Reverse-Proxy / Load Balancer'); node(S5,'rp',11,2.2,-11);
label(S5.group,'Reverse-Proxy / LB · 172.16.1.10',{x:11,y:2.8,z:-11,max:70,key:'f_rp'});
link(S5,V(4,.3,0),V(11,.3,-11),C.dmz,.5);
const fc=cloud(C.oeff); put(S5,fc,16,4,6); pick(fc,'f_cloud','Internet'); node(S5,'inet',16,4.6,6);
label(S5.group,'Internet · Firma: 203.0.113.10/.20',{x:16,y:8,z:6,max:80,key:'f_cloud'}); link(S5,V(4,.6,0),V(16,3,6),C.oeff,.6);

/* ---------- Station 6: DNS ---------- */
const S6=makeStation(5,'dns','DNS-Auflösung',C.dns,'var(--dns)'); S6.cam.set(0,19,35); S6.look.set(0,3,-1);
const db=laptop(C.privat); put(S6,db,-15,.12,7); pick(db,'d_browser','Browser'); node(S6,'browser',-15,2.2,7);
label(S6.group,'Browser · www.beispiel.ch ?',{x:-15,y:3.2,z:7,max:70,key:'d_browser'});
const dr=dnsSrv(C.dns); put(S6,dr,-6,.12,2); pick(dr,'d_resolver','Rekursiver Resolver'); node(S6,'resolver',-6,3,2);
label(S6.group,'Resolver',{x:-6,y:3.6,z:2,max:70,key:'d_resolver'});
S6.group.add((()=>{const p=pillar(6.2,C.dns);p.position.set(0,0,-10);return p;})());
const droot=dnsSrv(C.dns,2); put(S6,droot,0,6.2,-10); pick(droot,'d_root','Root-Server'); node(S6,'root',0,8.4,-10);
label(S6.group,'Root-Server  „ . “',{x:0,y:9.2,z:-10,max:80,key:'d_root'});
S6.group.add((()=>{const p=pillar(3.6,C.dns);p.position.set(9,0,-5);return p;})());
const dtld=dnsSrv(C.dns,2); put(S6,dtld,9,3.6,-5); pick(dtld,'d_tld','TLD-Server .ch'); node(S6,'tld',9,5.8,-5);
label(S6.group,'TLD-Server  .ch',{x:9,y:6.6,z:-5,max:80,key:'d_tld'});
S6.group.add((()=>{const p=pillar(1.2,C.dns);p.position.set(14,0,4);return p;})());
const dauth=dnsSrv(C.dns,2); put(S6,dauth,14,1.2,4); pick(dauth,'d_auth','Autoritativer Nameserver'); node(S6,'auth',14,3.4,4);
label(S6.group,'Autoritativ · beispiel.ch',{x:14,y:4.2,z:4,max:80,key:'d_auth'});
link(S6,V(-15,.3,7),V(-6,.3,2),C.dns,.35); link(S6,V(-6,2.6,2),V(0,7,-10),C.dns,.3); link(S6,V(-6,2.6,2),V(9,4.4,-5),C.dns,.3); link(S6,V(-6,2.6,2),V(14,2,4),C.dns,.3);
const board=box(10,6,.2,C.dns,.12,.35); board.position.set(15,4.5,-10); board.rotation.y=-.45; S6.group.add(board); pick(board,'d_records','DNS-Records');
label(S6.group,'<b>Zone beispiel.ch</b>\nwww   A      198.51.100.80\nwww   AAAA   2001:db8::80\nshop  CNAME  www.beispiel.ch.\n@     MX 10  mail.beispiel.ch.\n@     NS     ns1.hoster.ch.',{x:15,y:4.5,z:-9.6,cls:'board',html:true,max:70,key:'d_records'});

/* ---------- Station 7: Paketreise ---------- */
const S7=makeStation(6,'reise','Paketreise',0xf0f3ff,'#f4f7ff'); S7.cam.set(0,21,36); S7.look.set(0,1,0);
const rp1=plate(25,13,C.privat); put(S7,rp1,-10.5,.06,2); label(S7.group,'Firmennetz (privat)',{x:-16,y:.6,z:8.2,cls:'hl',color:'var(--privat)',max:80,key:'reise'});
const rp2=plate(20,13,C.oeff); put(S7,rp2,12.5,.06,1); label(S7.group,'Internet (öffentlich)',{x:14,y:.6,z:7.2,cls:'hl',color:'var(--oeff)',max:80,key:'reise'});
const RN=[
  ['laptop',-20,4,()=>laptop(C.privat),'Laptop · 10.10.4.17',2.2],
  ['switch',-14,-1,()=>sw(C.privat),'Switch / Gateway',1.4],
  ['proxy',-8,4,()=>proxy(C.privat),'Forward-Proxy · 10.20.0.8',3.2],
  ['fw',-2,-1,()=>firewall(C.fw),'Firewall · NAT',5.6],
  ['edge',4,3,()=>router(0xf0f3ff),'Firmen-Router · 203.0.113.1',2],
  ['isp',9.5,-2,()=>router(C.oeff),'Provider-Router',2],
  ['ix',15,4,()=>hexNode(C.oeff,1.9,1.4),'Internet-Knoten (IXP)',2.2],
  ['web',20.5,-3,()=>server(C.oeff,3.6),'Webserver · 198.51.100.80',4.2]
];
let prev=null;
RN.forEach(([n,x,z,mk,txt,hy])=>{ const o=mk(); put(S7,o,x,.12,z); pick(o,'r_'+n,txt); node(S7,n,x,hy,z);
  label(S7.group,txt,{x,y:hy+1,z,max:70,key:'r_'+n}); if(prev) link(S7,V(prev[0],.35,prev[1]),V(x,.35,z),n==='edge'||n==='isp'||n==='ix'||n==='web'?C.oeff:C.privat,.55); prev=[x,z]; });

/* Verbindungslinien Zentrum → Stationen + Hintergrundverkehr */
const traffic=[];
stations.forEach((st,i)=>{ const a=i/7*Math.PI*2; const end=V(Math.sin(a)*(R-23.5),.3,Math.cos(a)*(R-23.5)); const start=V(Math.sin(a)*6,4,Math.cos(a)*6);
  scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([start,end]),lineMat(C.oeff,.22)));
  for(let k=0;k<2;k++){ const d=dotMesh(.3,0xbfd4ff); scene.add(d); traffic.push({d,start,end,t:Math.random(),sp:.12+Math.random()*.1,rev:k===1}); } });

/* ---------- Info-Texte ---------- */
const chipHTML=(cat,txt)=>`<span class="chip" style="--c:${CSSV[cat]}">${txt}</span>`;
const STDESC=['32-Bit-Adressen, private Bereiche, Subnetz-Rechner','128 Bit und die Kurzschreibweise','Wer verteilt die Adressen?','DHCP und NAT im eigenen WLAN','VLANs, Firewall, DMZ, Proxys','Wie aus einem Namen eine IP wird','Ein Paket vom Firmenlaptop zum Webserver'];
const INFO={
ov:{t:'Willkommen in der Netzwerk-Lernwelt',c:'ink',h:()=>`<p>Sieben Stationen zeigen, wie Adressen im Internet funktionieren, von der einzelnen IPv4-Adresse bis zur Reise eines Pakets zum Webserver. Alles Leuchtende lässt sich anklicken.</p>
<h3>Steuerung</h3><ul><li><kbd>Ziehen</kbd> Ansicht drehen</li><li><kbd>Scrollen</kbd> oder zwei Finger: zoomen</li><li><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> fliegen, <kbd>Q</kbd><kbd>E</kbd> runter/hoch, <kbd>Shift</kbd> schneller</li><li><kbd>1</kbd>–<kbd>7</kbd> Station anfliegen, <kbd>0</kbd> Übersicht</li></ul>
<p>Oben wechselst du zwischen <b>Umkreisen</b> (Drehen um einen Punkt) und <b>Fliegen</b> (freier Blick wie in einem Spiel).</p>
<h3>Stationen</h3><div class="stlist">${stations.map(s=>`<button type="button" data-fly="${s.i}" style="--c:${s.css}"><b>${s.i+1}</b><div>${s.title}<span>${STDESC[s.i]}</span></div></button>`).join('')}</div>
<p class="hint" style="margin-top:12px">Alle öffentlichen Beispieladressen stammen aus den Bereichen, die für Dokumentation reserviert sind (z.B. 203.0.113.0/24).</p>`},
internet:{t:'Das Internet',c:'oeff',h:`<p>Das Internet ist kein einzelnes Netz, sondern ein Verbund von über 70’000 eigenständigen Netzen, den <b>autonomen Systemen</b> (AS): Provider, Hochschulen, Firmen, Cloud-Anbieter.</p>
<p>Sie verbinden sich direkt oder an Internet-Knoten (IXP) und teilen sich über das Protokoll <b>BGP</b> mit, welche Adressbereiche sie erreichen. So weiss jeder Router, in welche Richtung er ein Paket schicken muss.</p>
<p>Damit das funktioniert, braucht jedes erreichbare Gerät eine eindeutige Adresse: die <b>IP-Adresse</b>. Die Linien zeigen den ständigen Verkehr zu den sieben Stationen.</p>`},
ipv4:{t:'IPv4-Adressraum',c:'oeff',calc:['192.168.1.23',24],h:`<p>Eine IPv4-Adresse ist eine 32-Bit-Zahl. Damit Menschen sie lesen können, schreibt man sie als vier Zahlen von 0 bis 255, die <b>Oktette</b>: <code>192.168.1.23</code>.</p>
<p>Insgesamt gibt es 2³² = <b>4’294’967’296</b> Adressen. Jeder der 256 Blöcke hier ist ein <code>/8</code>-Netz mit 16’777’216 Adressen, also alle Adressen mit derselben ersten Zahl.</p>
<div class="inl">${chipHTML('privat','Privat')}${chipHTML('oeff','Öffentlich')}${chipHTML('res','Reserviert')}${chipHTML('loop','Loopback / Link-Local')}${chipHTML('multi','Multicast')}</div>
<p>Blöcke mit farbigem Deckel sind nur zum Teil speziell. In <code>172.x</code> ist zum Beispiel nur <code>172.16.0.0/12</code> privat, der Rest ist öffentlich.</p>
<p>Die Adressen sind praktisch aufgebraucht: Die IANA hat 2011 ihre letzten freien Blöcke verteilt, RIPE in Europa 2019. Heute werden IPv4-Adressen gehandelt, und NAT sorgt dafür, dass sich viele Geräte eine Adresse teilen.</p>
<p class="hint">Klick auf einen Block für Details oder probier den Rechner. Die passende Säule leuchtet auf.</p>`},
anatomy:{t:'Aufbau einer Adresse',c:'privat',calc:['192.168.1.23',24],h:`<p>Jede IP-Adresse besteht aus zwei Teilen:</p><ul><li><b>Netzanteil</b>: In welchem Netz steht das Gerät? Alle Geräte im selben Netz haben denselben Netzanteil.</li><li><b>Hostanteil</b>: Welches Gerät in diesem Netz ist gemeint?</li></ul>
<p>Wo die Grenze liegt, sagt die <b>Subnetzmaske</b> oder kürzer die <b>CIDR-Notation</b>. <code>/24</code> heisst: Die ersten 24 Bit sind Netz, die restlichen 8 Bit Host. Als Maske geschrieben: <code>255.255.255.0</code>.</p>
<div class="tw"><table class="t"><tr><th>CIDR</th><th>Maske</th><th>Adressen</th><th>typisch für</th></tr>
<tr><td>/8</td><td>255.0.0.0</td><td>16’777’216</td><td>10.0.0.0/8 in grossen Firmen</td></tr>
<tr><td>/16</td><td>255.255.0.0</td><td>65’536</td><td>ein Standort</td></tr>
<tr><td>/24</td><td>255.255.255.0</td><td>256</td><td>Heimnetz, ein VLAN</td></tr>
<tr><td>/30</td><td>255.255.255.252</td><td>4</td><td>Verbindung zweier Router</td></tr></table></div>
<p>Pro Netz sind zwei Adressen reserviert: die erste ist die <b>Netzadresse</b>, die letzte die <b>Broadcast-Adresse</b>. Ein /24 hat deshalb 254 nutzbare Adressen.</p>
<p>Wozu das Ganze? Ein Gerät vergleicht den Netzanteil seiner Adresse mit dem des Ziels. Gleich: direkt zustellen. Verschieden: ans <b>Gateway</b>, also den Router, schicken.</p>`},
ipv6:{t:'IPv6',c:'oeff',h:`<p>IPv6 wurde entwickelt, weil IPv4 zu klein ist. Eine IPv6-Adresse hat <b>128 Bit</b> statt 32.</p>
<p>Das ergibt 2¹²⁸ ≈ <b>3,4 × 10³⁸</b> Adressen. Auf jede einzelne IPv4-Adresse kommen rund 7,9 × 10²⁸ IPv6-Adressen. Die Kugeln sind deshalb nicht massstabsgetreu: Im echten Verhältnis wäre der IPv4-Punkt unsichtbar klein.</p>
<h3>Schreibweise</h3><p>8 Gruppen à 4 Hexadezimalziffern (0–9, a–f), getrennt durch Doppelpunkte:</p><p class="addr">2001:0db8:85a3:0000:0000:8a2e:0370:7334</p>
<p>Zwei Regeln zum Kürzen:</p><ol><li>Führende Nullen jeder Gruppe weglassen: <code>0db8</code> wird <code>db8</code>, <code>0000</code> wird <code>0</code>.</li><li>Eine zusammenhängende Folge von Null-Gruppen durch <code>::</code> ersetzen, aber nur einmal pro Adresse.</li></ol><p class="addr">2001:db8:85a3::8a2e:370:7334</p>
<p>Gäbe es zwei <code>::</code>, wüsste man nicht, wie viele Nullgruppen an welcher Stelle fehlen.</p>
<h3>Wichtige Bereiche</h3><div class="tw"><table class="t"><tr><td>2000::/3</td><td>Globale Adressen (öffentlich)</td></tr><tr><td>fe80::/10</td><td>Link-Local, jedes Interface hat eine</td></tr><tr><td>fc00::/7</td><td>Unique Local, vergleichbar mit privat</td></tr><tr><td>::1</td><td>Loopback</td></tr><tr><td>ff00::/8</td><td>Multicast (Broadcast gibt es nicht mehr)</td></tr><tr><td>2001:db8::/32</td><td>Nur für Dokumentation</td></tr></table></div>
<p>Provider geben Kunden typischerweise ein <code>/48</code> oder <code>/56</code>, jedes einzelne Subnetz ist ein <code>/64</code>. NAT braucht es mit IPv6 meist nicht mehr; den Schutz übernimmt die Firewall.</p>`},
v6sphere:{t:'IPv6-Adressraum',c:'oeff',h:`<p>2¹²⁸ = 340’282’366’920’938’463’463’374’607’431’768’211’456 Adressen.</p><p>Zur Einordnung: Man könnte jedem Sandkorn der Erde Milliarden eigener Adressen geben. Knappheit spielt keine Rolle mehr, deshalb bekommt schon ein einzelnes Subnetz 2⁶⁴ Adressen.</p>`},
v4dot:{t:'IPv4 im Vergleich',c:'oeff',h:`<p>2³² = 4’294’967’296 Adressen, weniger als es Menschen auf der Erde gibt. Dazu kommen Server, Router, Handys und IoT-Geräte.</p><p>Der kleine Punkt ist im Bild stark vergrössert. Massstabsgetreu wäre er neben der IPv6-Kugel nicht zu sehen.</p>`},
'hx:pre':{t:'Globales Routing-Präfix',c:'oeff',h:`<p class="addr">2001:0db8:85a3 · 48 Bit</p><p>Die ersten drei Gruppen bekommt man vom Provider zugeteilt. Über dieses Präfix wird im Internet geroutet: Alle Router der Welt müssen nur wissen, in welche Richtung <code>2001:db8:85a3::/48</code> liegt.</p><p><code>2001:db8::/32</code> ist übrigens für Beispiele in Dokumentationen reserviert.</p>`},
'hx:sub':{t:'Subnetz-ID',c:'loop',h:`<p class="addr">0000 · 16 Bit</p><p>Die vierte Gruppe gehört dem Kunden. Mit 16 Bit kann er sein /48 in 65’536 Subnetze à /64 aufteilen, z.B. eines pro Stockwerk, VLAN oder Gästenetz.</p>`},
'hx:iid':{t:'Interface-ID',c:'ink',h:`<p class="addr">0000:8a2e:0370:7334 · 64 Bit</p><p>Die letzten vier Gruppen bezeichnen das Gerät im Subnetz. Geräte bilden sie oft selbst (<b>SLAAC</b>), meist zufällig und regelmässig wechselnd, damit man sie nicht über Netze hinweg verfolgen kann (Privacy Extensions).</p><p>In der Kurzschreibweise verschwinden die beiden Null-Gruppen 4 und 5 im <code>::</code>.</p>`},
vergabe:{t:'Wer verteilt die Adressen?',c:'ink',h:`<p>IP-Adressen werden hierarchisch vergeben, von oben nach unten:</p><ol><li><b>IANA</b> verwaltet den gesamten Adressraum.</li><li>Fünf <b>regionale Registries (RIR)</b> bekommen grosse Blöcke für ihre Weltregion.</li><li><b>Provider (LIR)</b> erhalten bei ihrer RIR kleinere Blöcke.</li><li><b>Kunden</b> bekommen vom Provider einzelne Adressen oder kleine Netze.</li></ol>
<p>Gleich läuft es mit den <b>AS-Nummern</b>, die ein Netz im Internet-Routing identifizieren.</p>`},
iana:{t:'IANA',c:'ink',h:`<p>Die <b>Internet Assigned Numbers Authority</b> gehört zur ICANN. Sie verwaltet den gesamten IPv4- und IPv6-Adressraum, die AS-Nummern, die Root-Zone des DNS und die Liste der Portnummern (z.B. 443 für HTTPS).</p>
<p>Sie gibt grosse Blöcke an die fünf regionalen Registries. Im Februar 2011 hat sie die letzten fünf freien IPv4-/8-Blöcke verteilt, einen an jede Registry.</p>`},
'rir:arin':{t:'ARIN',c:'ink',h:`<p><b>American Registry for Internet Numbers</b>, zuständig für die USA, Kanada und Teile der Karibik. Viele alte /8-Blöcke von US-Firmen und Behörden stammen noch aus der Zeit vor den Registries.</p>`},
'rir:lacnic':{t:'LACNIC',c:'ink',h:`<p><b>Latin America and Caribbean Network Information Centre</b>, zuständig für Lateinamerika und Teile der Karibik. Sitz in Montevideo.</p>`},
'rir:ripe':{t:'RIPE NCC',c:'oeff',h:`<p>Zuständig für <b>Europa</b>, den Nahen Osten und Teile Zentralasiens, also auch für die Schweiz. Sitz in Amsterdam.</p><p>Schweizer Provider, Hochschulen und grosse Firmen sind dort Mitglied. Im November 2019 hat RIPE den letzten freien IPv4-Block vergeben. Seither gibt es nur noch kleine Blöcke aus zurückgegebenen Adressen, über eine Warteliste.</p>`},
'rir:afrinic':{t:'AFRINIC',c:'ink',h:`<p><b>African Network Information Centre</b>, zuständig für Afrika. Sitz auf Mauritius. AFRINIC hatte als letzte Registry noch nennenswerte IPv4-Reserven.</p>`},
'rir:apnic':{t:'APNIC',c:'ink',h:`<p><b>Asia-Pacific Network Information Centre</b>, zuständig für Asien und Ozeanien. Sitz in Brisbane. In dieser Region gingen die IPv4-Adressen 2011 zuerst aus.</p>`},
isp:{t:'Provider (LIR)',c:'oeff',h:`<p>Provider wie Swisscom, Sunrise, Salt oder Init7 sind Mitglied bei RIPE und heissen dort <b>Local Internet Registry</b>. Sie erhalten Adressblöcke und eine AS-Nummer.</p><p>Über BGP kündigen sie im Internet an: „Die Netze X und Y erreicht man über mich.“ Dann verteilen sie die Adressen an ihre Kunden weiter.</p>`},
kunde:{t:'Endkunde',c:'privat',h:`<p>Ein Privatkunde bekommt meist <b>eine</b> öffentliche IPv4-Adresse für den Router, oft dynamisch, sie kann also wechseln. Dazu ein IPv6-Präfix, z.B. ein <code>/56</code>.</p><p>Firmen mieten feste Adressen oder ganze Blöcke. Manche Provider geben gar keine eigene IPv4 mehr heraus und teilen eine Adresse per <b>Carrier-Grade-NAT</b> auf viele Kunden auf.</p>`},
home:{t:'Heimnetz',c:'privat',play:[['dhcp','DHCP abspielen'],['nat','NAT abspielen']],h:`<p>Zu Hause hängen Laptop, Handy und TV in einem privaten Netz, meist <code>192.168.1.0/24</code>. Diese Adressen gibt es in Millionen Haushalten gleichzeitig, im Internet werden sie nicht geroutet.</p>
<p>Der <b>Router</b> verbindet das private Netz mit dem Internet. Er hat zwei Adressen: innen <code>192.168.1.1</code>, aussen die öffentliche Adresse vom Provider.</p>
<ul><li><b>DHCP</b>: Der Router verteilt automatisch Adressen an neue Geräte.</li><li><b>NAT</b>: Er übersetzt ausgehende Pakete auf seine öffentliche Adresse und merkt sich, welche Antwort zu welchem Gerät gehört.</li></ul>`},
h_laptop:{t:'Laptop',c:'privat',play:[['dhcp','DHCP abspielen'],['nat','NAT abspielen']],h:`<p class="addr">IP 192.168.1.23/24 · Gateway 192.168.1.1</p><p>Die Adresse hat der Laptop per DHCP vom Router bekommen, zusammen mit Subnetzmaske, Gateway und DNS-Server.</p><p>Will er <code>192.168.1.40</code> (den TV) erreichen, liegt das im selben Netz: direkte Zustellung. Für <code>198.51.100.80</code> geht das Paket ans Gateway.</p>`},
h_phone:{t:'Handy',c:'privat',h:`<p class="addr">IP 192.168.1.24/24</p><p>Gleiches Netz, eigene Adresse. Unterwegs im Mobilnetz hat dasselbe Handy eine ganz andere IP, oft eine IPv6-Adresse und eine per Carrier-Grade-NAT geteilte IPv4.</p>`},
h_tv:{t:'Smart-TV',c:'privat',h:`<p class="addr">IP 192.168.1.40/24</p><p>Auch der TV ist nur intern adressierbar. Von aussen kann ihn niemand direkt ansprechen, weil der Router ohne passenden NAT-Eintrag nicht weiss, wohin er ein unaufgefordertes Paket schicken soll. Das wirkt als einfacher Schutz.</p>`},
h_router:{t:'Router',c:'ink',play:[['dhcp','DHCP abspielen'],['nat','NAT abspielen']],h:`<p class="addr">LAN 192.168.1.1 · WAN 203.0.113.45</p><p>Der Heimrouter ist eigentlich mehrere Geräte in einem:</p><ul><li><b>Router</b> zwischen Heimnetz und Provider</li><li><b>DHCP-Server</b> für die Adressvergabe</li><li><b>NAT</b> für das Teilen der öffentlichen Adresse</li><li><b>Firewall</b>, die unaufgeforderte Verbindungen von aussen blockt</li><li><b>DNS-Weiterleitung</b> und meist noch WLAN-Access-Point und Switch</li></ul>`},
h_cloud:{t:'Internet',c:'oeff',h:`<p>Von aussen sieht man das ganze Heimnetz nur als <b>eine</b> Adresse: <code>203.0.113.45</code>. Ein Webserver weiss nicht, ob die Anfrage vom Laptop oder vom Handy kam.</p>`},
firma:{t:'Unternehmensnetz',c:'ink',play:[['out','Ausgehend: Forward-Proxy'],['in','Eingehend: Reverse-Proxy']],h:`<p>Firmen teilen ihr privates Netz (oft aus <code>10.0.0.0/8</code>) in <b>VLANs</b> auf: getrennte Netze für Clients, Server, Drucker, Gäste. Ein Core-Switch routet dazwischen, nach festen Regeln.</p>
<ul><li><b>Firewall</b>: entscheidet, welcher Verkehr zwischen den Zonen und ins Internet darf</li><li><b>Forward-Proxy</b>: Clients surfen nicht direkt, sondern über den Proxy (Filter, Malware-Prüfung, Protokoll)</li><li><b>DMZ</b>: eine Zwischenzone für alles, was von aussen erreichbar sein muss</li><li><b>Reverse-Proxy / Load Balancer</b>: nimmt Anfragen aus dem Internet entgegen und verteilt sie auf interne Server</li><li><b>Interner DNS</b>: löst interne Namen wie <code>intranet.firma.local</code> auf</li></ul>`},
f_vlan10:{t:'VLAN 10 · Clients',c:'privat',play:[['out','Ausgehend abspielen']],h:`<p class="addr">10.10.0.0/16 · 65’534 Adressen</p><p>Ein <b>VLAN</b> ist ein logisch getrenntes Netz auf derselben Hardware. Alle Arbeitsplätze landen hier und bekommen ihre Adresse per DHCP.</p><p>Vorteil der Trennung: Ein infizierter PC kann nicht einfach direkt die Server angreifen. Der Weg führt immer über Router und Regeln.</p>`},
f_vlan20:{t:'VLAN 20 · Server',c:'privat',h:`<p class="addr">10.20.0.0/16</p><p>Server haben feste Adressen statt DHCP, damit andere sie verlässlich finden. Hier stehen Forward-Proxy, interner DNS und die App-Server.</p>`},
f_pc:{t:'Client-PC',c:'privat',play:[['out','Ausgehend abspielen']],h:`<p class="addr">10.10.4.17/16 · Gateway 10.10.0.1</p><p>Der Browser ist so konfiguriert (oft automatisch per PAC-Datei), dass er Webseiten über den Forward-Proxy abruft.</p>`},
f_fwd:{t:'Forward-Proxy',c:'privat',play:[['out','Ausgehend abspielen']],h:`<p class="addr">10.20.0.8 · Port 8080</p><p>Ein <b>Forward-Proxy</b> steht vor den Clients und holt Webseiten in ihrem Auftrag. Er kann</p><ul><li>Kategorien sperren (z.B. Glücksspiel)</li><li>Downloads auf Malware prüfen</li><li>protokollieren, wer was aufgerufen hat</li><li>häufige Inhalte zwischenspeichern</li></ul><p>Die Firewall lässt Web-Verkehr nach aussen nur vom Proxy zu. Ein PC, der direkt ins Internet will, wird geblockt.</p>`},
f_idns:{t:'Interner DNS',c:'dns',h:`<p class="addr">10.20.0.53</p><p>Löst interne Namen auf, die im Internet nicht existieren, z.B. <code>sap.firma.intern</code>. Bei Windows-Netzen ist das oft Teil des Active Directory.</p><p>Externe Namen leitet er an einen Resolver im Internet weiter. Die Antworten sieht man in der Station <b>DNS</b>.</p>`},
f_app:{t:'Interne App-Server',c:'privat',play:[['in','Eingehend abspielen']],h:`<p class="addr">10.20.0.31 · 10.20.0.32</p><p>Hier läuft die eigentliche Anwendung, etwa ein Kundenportal. Sie sind aus dem Internet nicht direkt erreichbar, nur über den Reverse-Proxy in der DMZ.</p><p>Zwei Server statt einem: Fällt einer aus oder wird gewartet, übernimmt der andere.</p>`},
f_core:{t:'Core-Switch (Layer 3)',c:'ink',h:`<p>Das Herz des Firmennetzes. Ein Layer-3-Switch kann nicht nur Frames innerhalb eines VLANs weiterleiten, sondern auch zwischen VLANs routen. Mit Access-Listen legt er fest, welches VLAN mit welchem reden darf.</p>`},
f_fw:{t:'Firewall',c:'fw',play:[['out','Ausgehend abspielen'],['in','Eingehend abspielen']],h:`<p>Die Firewall hat hier drei Seiten: <b>intern</b>, <b>DMZ</b> und <b>Internet</b>. Für jede Richtung gibt es Regeln wie:</p><div class="tw"><table class="t"><tr><th>von</th><th>nach</th><th>erlaubt</th></tr><tr><td>Proxy</td><td>Internet</td><td>Port 80, 443</td></tr><tr><td>Internet</td><td>DMZ</td><td>Port 443</td></tr><tr><td>DMZ</td><td>App-Server</td><td>Port 8443</td></tr><tr><td>Internet</td><td>intern</td><td>nichts</td></tr></table></div><p>Sie arbeitet <b>stateful</b>: Antworten auf erlaubte Verbindungen lässt sie automatisch zurück. Ausserdem macht sie NAT auf die öffentlichen Firmenadressen.</p>`},
f_dmz:{t:'DMZ',c:'dmz',play:[['in','Eingehend abspielen']],h:`<p class="addr">172.16.1.0/24</p><p>Die <b>demilitarisierte Zone</b> ist ein Puffer zwischen Internet und internem Netz. Was von aussen erreichbar sein muss, steht hier und nicht im internen Netz.</p><p>Wird ein System in der DMZ gehackt, ist der Angreifer noch nicht drin: Die Firewall erlaubt von der DMZ nach innen nur ganz wenige, genau definierte Verbindungen.</p>`},
f_rp:{t:'Reverse-Proxy / Load Balancer',c:'dmz',play:[['in','Eingehend abspielen']],h:`<p class="addr">172.16.1.10 · öffentlich 203.0.113.20</p><p>Ein <b>Reverse-Proxy</b> steht vor den Servern, also umgekehrt zum Forward-Proxy. Er</p><ul><li>nimmt HTTPS-Anfragen aus dem Internet an und entschlüsselt sie (TLS-Terminierung)</li><li>prüft sie, oft mit einer Web Application Firewall</li><li>verteilt sie als <b>Load Balancer</b> auf mehrere App-Server</li><li>versteckt die interne Struktur: Kunden sehen nur ihn</li></ul>`},
f_cloud:{t:'Internet',c:'oeff',h:`<p>Die Firma hat von ihrem Provider einen kleinen öffentlichen Block, hier aus <code>203.0.113.0/24</code>. <code>.10</code> nutzt die Firewall als NAT-Adresse für ausgehenden Verkehr, <code>.20</code> ist das Kundenportal.</p>`},
dns:{t:'DNS-Auflösung',c:'dns',play:[['dns','Auflösung abspielen']],h:`<p>Menschen merken sich Namen, Computer brauchen IP-Adressen. Das <b>Domain Name System</b> übersetzt <code>www.beispiel.ch</code> in <code>198.51.100.80</code>.</p>
<p>DNS ist hierarchisch und von rechts nach links aufgebaut: <code>.</code> (Root) → <code>ch</code> → <code>beispiel</code> → <code>www</code>. Kein Server kennt alles, jeder verweist auf den nächsten.</p>
<p>Der Trick heisst <b>Caching</b>: Jede Antwort hat eine TTL (Gültigkeitsdauer). Solange die läuft, fragt niemand erneut. Deshalb geht die Kette in der Praxis selten ganz bis zum Root.</p>`},
d_browser:{t:'Browser & Betriebssystem',c:'dns',play:[['dns','Auflösung abspielen']],h:`<p>Bevor überhaupt gefragt wird, schauen Browser und Betriebssystem in ihren eigenen Cache und in die Datei <code>hosts</code>.</p><p>Steht nichts drin, fragt der <b>Stub-Resolver</b> des Betriebssystems den konfigurierten DNS-Server. Den hat der Laptop per DHCP bekommen.</p>`},
d_resolver:{t:'Rekursiver Resolver',c:'dns',play:[['dns','Auflösung abspielen']],h:`<p>Der Resolver erledigt die ganze Arbeit: Er fragt sich durch die Hierarchie, bis er die Antwort hat, und speichert sie im Cache.</p><p>Meist betreibt ihn der Provider. Es gibt auch öffentliche Resolver wie <code>1.1.1.1</code> (Cloudflare), <code>8.8.8.8</code> (Google) oder <code>9.9.9.9</code> (Quad9, mit Sitz in Zürich). In Firmen ist es der interne DNS.</p>`},
d_root:{t:'Root-Server',c:'dns',play:[['dns','Auflösung abspielen']],h:`<p>Die Spitze der Hierarchie. Es gibt 13 Root-Server-Namen, <code>a.root-servers.net</code> bis <code>m.root-servers.net</code>, betrieben von 12 Organisationen.</p><p>Hinter jedem Namen stehen dank <b>Anycast</b> viele Server weltweit mit derselben IP, insgesamt weit über tausend Instanzen. Sie kennen nur die Nameserver der Top-Level-Domains wie <code>.ch</code>, <code>.com</code> oder <code>.de</code>.</p>`},
d_tld:{t:'TLD-Server .ch',c:'dns',play:[['dns','Auflösung abspielen']],h:`<p>Die Nameserver für <code>.ch</code> betreibt die Stiftung <b>SWITCH</b> als Registry. Sie wissen für jede .ch-Domain, welche Nameserver zuständig sind, kennen aber die einzelnen Einträge wie <code>www</code> nicht.</p><p>Diese Zuständigkeit legt der Domaininhaber beim Registrar fest, wenn er die Domain registriert.</p>`},
d_auth:{t:'Autoritativer Nameserver',c:'dns',play:[['dns','Auflösung abspielen']],h:`<p>Er hat die <b>Zonendatei</b> von <code>beispiel.ch</code> und gibt verbindliche („autoritative“) Antworten. Meist betreibt ihn der Hoster oder ein DNS-Dienst.</p><p>Ändert man hier einen Eintrag, merken das andere erst, wenn ihre Cache-Kopie abgelaufen ist, also nach der TTL.</p>`},
d_records:{t:'DNS-Record-Typen',c:'dns',h:`<div class="tw"><table class="t"><tr><th>Typ</th><th>Bedeutung</th></tr>
<tr><td>A</td><td>Name → IPv4-Adresse. <code>www → 198.51.100.80</code></td></tr>
<tr><td>AAAA</td><td>Name → IPv6-Adresse. <code>www → 2001:db8::80</code></td></tr>
<tr><td>CNAME</td><td>Alias: „frag stattdessen nach diesem Namen“. <code>shop → www.beispiel.ch</code></td></tr>
<tr><td>MX</td><td>Mailserver der Domain, mit Priorität (kleinere Zahl zuerst)</td></tr>
<tr><td>NS</td><td>Welche Nameserver für die Zone zuständig sind</td></tr>
<tr><td>TXT</td><td>Freier Text, z.B. SPF gegen gefälschte Absender oder Nachweise für Cloud-Dienste</td></tr></table></div>
<p>Jeder Eintrag hat eine <b>TTL</b> in Sekunden. 3600 heisst: eine Stunde lang darf die Antwort aus dem Cache kommen.</p>`},
reise:{t:'Paketreise',c:'ink',play:[['reise','Reise abspielen']],h:`<p>Hier läuft alles zusammen. Ein Mitarbeiter öffnet <code>https://www.beispiel.ch</code>. Das Paket startet im privaten Firmennetz und muss bis zu einem Server bei einem Hoster.</p>
<p>Unterwegs ändern sich Absenderadresse (NAT), TTL und Weg, die Zieladresse bleibt gleich. Jeder Router entscheidet nur über den <b>nächsten Schritt</b>, niemand kennt die ganze Route.</p>
<p class="hint">Klick auf „Reise abspielen“ und verfolge das Paket Station für Station.</p>`},
r_laptop:{t:'Laptop',c:'privat',play:[['reise','Reise abspielen']],h:`<p class="addr">10.10.4.17/16</p><p>Der Laptop prüft mit der Subnetzmaske, ob das Ziel im eigenen Netz liegt. Nein, also geht das Paket ans Gateway. Dessen Hardware-Adresse (MAC) findet er per <b>ARP</b>.</p>`},
r_switch:{t:'Switch / Gateway',c:'privat',h:`<p>Der Switch leitet innerhalb des VLANs anhand von MAC-Adressen weiter (Layer 2). Als Layer-3-Switch ist er zugleich das Gateway und routet ins Server-VLAN zum Proxy.</p>`},
r_proxy:{t:'Forward-Proxy',c:'privat',h:`<p>Prüft die URL gegen die Firmenrichtlinien, löst den Namen per DNS auf und baut die Verbindung zum Webserver im eigenen Namen auf. Für den Webserver ist der Proxy der Absender.</p>`},
r_fw:{t:'Firewall',c:'fw',h:`<p>Regel geprüft: „Proxy darf nach aussen auf Port 443.“ Dann <b>NAT</b>: Die private Absenderadresse <code>10.20.0.8</code> wird durch die öffentliche <code>203.0.113.10</code> ersetzt.</p>`},
r_edge:{t:'Firmen-Router',c:'ink',h:`<p class="addr">203.0.113.1</p><p>Übergabepunkt zum Provider. Sein einziger Eintrag für das Internet lautet oft: „Alles, was nicht intern ist, geht zum Provider“, die <b>Default-Route</b> <code>0.0.0.0/0</code>.</p>`},
r_isp:{t:'Provider-Router',c:'oeff',h:`<p>Jeder Router verringert die <b>TTL</b> (Time to Live) im Paket um 1. Erreicht sie 0, wird das Paket verworfen. So kreisen fehlgeleitete Pakete nicht ewig.</p><p>Der Befehl <code>traceroute</code> nutzt genau das, um den Weg sichtbar zu machen.</p>`},
r_ix:{t:'Internet-Knoten (IXP)',c:'oeff',h:`<p>An einem Internet Exchange Point verbinden viele Netze ihre Router direkt, in der Schweiz z.B. an der SwissIX. Statt über teure Umwege tauschen sie Verkehr dort direkt aus.</p><p>Welcher Weg gewählt wird, entscheidet <b>BGP</b>, und dabei gewinnt immer der <b>längste passende Präfix</b>: Ein Eintrag für <code>198.51.100.0/24</code> schlägt einen für <code>198.51.0.0/16</code>.</p>`},
r_web:{t:'Webserver',c:'oeff',h:`<p class="addr">198.51.100.80 · Port 443</p><p>Der Server antwortet an <code>203.0.113.10</code>, die öffentliche Adresse der Firma. Die Firewall übersetzt zurück, der Proxy reicht die Seite an den Laptop weiter.</p><p>Hin- und Rückweg müssen im Internet nicht gleich sein.</p>`}
};

const SPECIAL=[['0.0.0.0',8,'res','„Dieses Netz“, reserviert'],['10.0.0.0',8,'privat','Privat (RFC 1918)'],['100.64.0.0',10,'res','Carrier-Grade-NAT (RFC 6598)'],['127.0.0.0',8,'loop','Loopback'],['169.254.0.0',16,'loop','Link-Local'],['172.16.0.0',12,'privat','Privat (RFC 1918)'],['192.0.2.0',24,'res','Dokumentation (TEST-NET-1)'],['192.168.0.0',16,'privat','Privat (RFC 1918)'],['198.18.0.0',15,'res','Benchmark-Tests'],['198.51.100.0',24,'res','Dokumentation (TEST-NET-2)'],['203.0.113.0',24,'res','Dokumentation (TEST-NET-3)'],['224.0.0.0',4,'multi','Multicast'],['255.255.255.255',32,'res','Broadcast an alle im lokalen Netz'],['240.0.0.0',4,'res','Reserviert (Class E)']];
function ipToInt(s){ const p=String(s).trim().split('.'); if(p.length!==4) return null; let n=0; for(const x of p){ if(!/^\d{1,3}$/.test(x)) return null; const v=+x; if(v>255) return null; n=n*256+v; } return n; }
function intToIp(n){ return [n>>>24,(n>>>16)&255,(n>>>8)&255,n&255].join('.'); }
function maskOf(p){ return p===0?0:(0xFFFFFFFF<<(32-p))>>>0; }
function classify(ip){ for(const [b,p,cat,txt] of SPECIAL){ const m=maskOf(p); if(((ip&m)>>>0)===((ipToInt(b)&m)>>>0)) return [cat,txt]; } return ['oeff','Öffentlich, im Internet erreichbar']; }

const FAMOUS={1:'Von APNIC verwaltet. Darin liegt 1.1.1.1, der öffentliche DNS-Resolver von Cloudflare.',3:'Ursprünglich an General Electric vergeben, 2017 an Amazon verkauft.',6:'Gehört dem US-Verteidigungsministerium.',8:'Historisch Level 3. Darin liegt 8.8.8.8, Googles öffentlicher DNS-Resolver.',9:'Ursprünglich an IBM vergeben.',17:'Gehört Apple, eines der wenigen /8-Netze in der Hand einer einzelnen Firma.',19:'Ursprünglich an die Ford Motor Company vergeben.',44:'AMPRNet für Amateurfunk. Ein Teil wurde 2019 an Amazon verkauft.',56:'Gehört dem US Postal Service.'};
const BLOCKTXT={
 0:'<p><code>0.0.0.0/8</code> bedeutet „dieses Netz“. <code>0.0.0.0</code> nutzt ein Gerät als Absender, solange es noch keine Adresse hat, z.B. während DHCP. Bei Servern heisst „lauscht auf 0.0.0.0“: auf allen Netzwerkkarten.</p>',
 10:'<p>Privater Bereich nach <b>RFC 1918</b>, der grösste der drei. Wird im Internet nicht geroutet. Jede Firma darf ihn intern frei nutzen, deshalb haben tausende Firmen gleichzeitig ein <code>10.x</code>-Netz.</p>',
 127:'<p><b>Loopback</b>: Diese Adressen meinen immer das eigene Gerät. <code>127.0.0.1</code> ist <code>localhost</code>. Pakete dorthin verlassen den Rechner nie. Praktisch beim Entwickeln: ein lokaler Webserver auf <code>127.0.0.1:3000</code>.</p>',
 100:'<p><code>100.64.0.0/10</code> ist der Shared Address Space für <b>Carrier-Grade-NAT</b>: Provider nutzen ihn zwischen ihrem grossen NAT und den Kundenroutern, wenn sie nicht jedem Kunden eine eigene öffentliche Adresse geben.</p>',
 169:'<p><code>169.254.0.0/16</code> ist <b>Link-Local</b> (APIPA). Findet ein Gerät keinen DHCP-Server, gibt es sich selbst eine Adresse daraus. Zeigt dein PC eine 169.254-Adresse, hat DHCP nicht geklappt.</p>',
 172:'<p><code>172.16.0.0/12</code>, also <code>172.16.0.0</code> bis <code>172.31.255.255</code>, ist privat nach RFC 1918. Der Rest von 172.x ist öffentlich. Docker nutzt standardmässig <code>172.17.0.0/16</code>.</p>',
 192:'<p><code>192.168.0.0/16</code> ist privat nach RFC 1918, das typische Heimnetz mit <code>192.168.0.x</code> oder <code>192.168.1.x</code>. Ausserdem ist <code>192.0.2.0/24</code> für Dokumentation reserviert.</p>',
 198:'<p><code>198.18.0.0/15</code> ist für Benchmark-Tests reserviert, <code>198.51.100.0/24</code> für Dokumentation. Der Webserver dieser Lernwelt hat deshalb <code>198.51.100.80</code>.</p>',
 203:'<p><code>203.0.113.0/24</code> ist für Dokumentation reserviert. Die öffentlichen Router-Adressen dieser Lernwelt stammen daraus.</p>'};
const CALCSAMPLE={0:['0.0.0.0',8],10:['10.10.4.17',16],100:['100.64.3.9',10],127:['127.0.0.1',8],169:['169.254.12.7',16],172:['172.16.5.4',12],192:['192.168.1.23',24],198:['198.51.100.80',24],203:['203.0.113.45',24]};
function v4Info(i){
  const cat=blockCat(i);
  let h=`<p class="addr">${i}.0.0.0 – ${i}.255.255.255</p><p>Ein <code>/8</code>-Block mit 16’777’216 Adressen, Subnetzmaske <code>255.0.0.0</code>.</p>`;
  if(BLOCKTXT[i]) h+=BLOCKTXT[i];
  else if(cat==='multi') h+='<p><b>Multicast</b> (<code>224.0.0.0/4</code>, Blöcke 224 bis 239): Ein Paket geht an eine Gruppe von Empfängern statt an ein einzelnes Gerät. Genutzt z.B. für IPTV, Routing-Protokolle (OSPF: <code>224.0.0.5</code>) oder die Geräteerkennung im lokalen Netz (mDNS: <code>224.0.0.251</code>).</p>';
  else if(cat==='res') h+='<p><b>Reserviert</b> (<code>240.0.0.0/4</code>, früher „Class E“): für spätere Nutzung freigehalten und in der Praxis nicht verwendet. <code>255.255.255.255</code> ist die Broadcast-Adresse für „alle im lokalen Netz“.</p>';
  if(cat==='oeff' && !BLOCKTXT[i]) h+='<p><b>Öffentlicher Bereich.</b> Die IANA hat den Block an eine regionale Registry gegeben (bei sehr alten Blöcken direkt an eine Organisation). Adressen daraus sind weltweit eindeutig und im Internet erreichbar.</p>';
  if(FAMOUS[i]) h+=`<p>${FAMOUS[i]}</p>`;
  const c=PARTIAL[i]?PARTIAL[i][0]:cat;
  return {t:`Block ${i}.0.0.0/8`,c,h,calc:CALCSAMPLE[i]||[`${i}.20.30.40`,i>=224?4:16]};
}
function getInfo(k){ return k.startsWith('v4:')?v4Info(+k.slice(3)):INFO[k]; }

/* ---------- Panel ---------- */
const panel=document.getElementById('panel'), pBody=document.getElementById('pBody'), pTitle=document.getElementById('pTitle'), pChip=document.getElementById('pChip');
let curKey=null;
function openInfo(key){
  const I=getInfo(key); if(!I) return; curKey=key;
  pChip.style.setProperty('--c',CSSV[I.c]||CSSV.ink); pChip.textContent=CATN[I.c]||'';
  pTitle.textContent=I.t;
  let h=typeof I.h==='function'?I.h():I.h;
  if(I.play) h+=`<div class="plays">${I.play.map(([n,t])=>`<button type="button" class="playbtn" data-play="${n}" style="--c:${CSSV[stations[SEQ[n].st].id==='dns'?'dns':(SEQ[n].c||'ink')]}">${t}</button>`).join('')}</div>`;
  if(I.calc) h+=calcHTML(I.calc);
  pBody.innerHTML=h; pBody.scrollTop=0;
  panel.hidden=false; document.body.classList.add('panel-open');
  if(I.calc) bindCalc(); else setHL(null);
}
function closeInfo(){ panel.hidden=true; document.body.classList.remove('panel-open'); curKey=null; setHL(null); }
document.getElementById('pClose').addEventListener('click',closeInfo);

/* Subnetz-Rechner */
function calcHTML([ip,p]){ return `<section class="calc"><h3>Subnetz-Rechner</h3>
<div class="calc-in"><label for="cip">IP-Adresse</label><label for="cpre">Präfix</label>
<input id="cip" type="text" value="${ip}" inputmode="decimal" autocomplete="off" spellcheck="false"><div class="pre">/<input id="cpre" type="number" min="0" max="32" value="${p}"></div></div>
<input id="cslider" type="range" min="0" max="32" value="${p}" aria-label="Präfixlänge">
<div id="cout"></div></section>`; }
function bindCalc(){
  const ip=document.getElementById('cip'), pre=document.getElementById('cpre'), sl=document.getElementById('cslider');
  ip.addEventListener('input',calc); pre.addEventListener('input',()=>{sl.value=pre.value;calc();}); sl.addEventListener('input',()=>{pre.value=sl.value;calc();});
  calc();
}
function calc(){
  const out=document.getElementById('cout'); if(!out) return;
  const ip=ipToInt(document.getElementById('cip').value); let p=parseInt(document.getElementById('cpre').value,10);
  if(ip===null){ out.innerHTML='<p class="err">Bitte eine gültige IPv4-Adresse eingeben, vier Zahlen von 0 bis 255 mit Punkten, z.B. 10.1.2.3.</p>'; setHL(null); return; }
  if(isNaN(p)||p<0||p>32){ out.innerHTML='<p class="err">Das Präfix muss zwischen /0 und /32 liegen.</p>'; return; }
  const m=maskOf(p), net=(ip&m)>>>0, bc=(net|(~m>>>0))>>>0, size=Math.pow(2,32-p);
  let bits=''; for(let b=0;b<32;b++){ if(b&&b%8===0) bits+='<span class="dot">.</span>'; bits+=`<span class="${b<p?'n':'h'}">${(ip>>>(31-b))&1}</span>`; }
  let usable, first, last;
  if(p===32){ usable='1 (einzelne Adresse)'; first=last=intToIp(ip); }
  else if(p===31){ usable='2 (Punkt-zu-Punkt, RFC 3021)'; first=intToIp(net); last=intToIp(bc); }
  else { usable=fmt(size-2); first=intToIp(net+1); last=intToIp(bc-1); }
  const [cat,txt]=classify(ip);
  out.innerHTML=`<div class="bitkey"><span style="--c:var(--privat)">Netz · ${p} Bit</span><span style="--c:#f0f3ff">Host · ${32-p} Bit</span></div>
<div class="bits">${bits}</div>
<div class="tw"><table class="t">
<tr><td>Netzadresse</td><td>${intToIp(net)}/${p}</td></tr>
<tr><td>Subnetzmaske</td><td>${intToIp(m)}</td></tr>
<tr><td>Broadcast</td><td>${p>=31?'–':intToIp(bc)}</td></tr>
<tr><td>Hosts von</td><td>${first}</td></tr>
<tr><td>Hosts bis</td><td>${last}</td></tr>
<tr><td>Adressen</td><td>${fmt(size)} · nutzbar ${usable}</td></tr>
<tr><td>Art</td><td>${chipHTML(cat,CATN[cat])}<br>${txt}</td></tr></table></div>`;
  setHL(ip>>>24);
}

/* ---------- Sequenzen ---------- */
const SEQ={
 dhcp:{st:3,c:'privat',title:'DHCP: Adresse beziehen',start(){ lapL.el.textContent='Laptop · noch keine IP'; },cleanup(){ lapL.el.textContent='Laptop · 192.168.1.23'; },steps:[
  {f:'laptop',t:'router',lab:'DHCP DISCOVER → 255.255.255.255',c:'privat',cap:'Der Laptop verbindet sich mit dem WLAN und hat noch keine IP-Adresse. Er ruft per Broadcast ins ganze Netz: Gibt es hier einen DHCP-Server?'},
  {f:'router',t:'laptop',lab:'DHCP OFFER · 192.168.1.23',c:'privat',cap:'Der DHCP-Server im Router bietet eine freie Adresse aus seinem Pool an. Dazu gibt er Subnetzmaske 255.255.255.0, Gateway 192.168.1.1 und den DNS-Server mit.'},
  {f:'laptop',t:'router',lab:'DHCP REQUEST · 192.168.1.23',c:'privat',cap:'Der Laptop nimmt das Angebot an. Er schickt die Anfrage wieder als Broadcast, damit auch andere DHCP-Server wissen, dass er sich entschieden hat.'},
  {f:'router',t:'laptop',lab:'DHCP ACK · Lease 24 h',c:'privat',cap:'Der Router bestätigt. Die Adresse gehört dem Laptop jetzt für die Lease-Dauer, danach wird sie erneuert. Der Laptop ist bereit fürs Netz.',on(){ lapL.el.textContent='Laptop · 192.168.1.23'; }}
 ]},
 nat:{st:3,c:'privat',title:'NAT: eine öffentliche Adresse für alle',start(){ natL.hidden=true; },cleanup(){ natL.hidden=true; },steps:[
  {f:'laptop',t:'router',lab:'SRC 192.168.1.23:52344 → DST 198.51.100.80:443',c:'privat',cap:'Der Laptop schickt eine Anfrage an den Webserver 198.51.100.80. Absender ist seine private Adresse 192.168.1.23 mit dem zufällig gewählten Quellport 52344.'},
  {f:'router',t:'cloud',lab:'SRC 203.0.113.45:40001 → DST 198.51.100.80:443',c:'oeff',cap:'Der Router ersetzt die private Absenderadresse durch seine öffentliche 203.0.113.45 und wählt einen eigenen Port, 40001. Die Zuordnung trägt er in die NAT-Tabelle ein.',on(){ natL.hidden=false; natL.el.innerHTML='<b>NAT-Tabelle</b><table><tr><th>intern</th><th>extern</th></tr><tr><td>192.168.1.23:52344</td><td>:40001</td></tr></table>'; }},
  {f:'cloud',t:'router',lab:'SRC 198.51.100.80:443 → DST 203.0.113.45:40001',c:'oeff',cap:'Die Antwort des Webservers kommt an die öffentliche Adresse, Port 40001. Der Server hat die private Adresse des Laptops nie gesehen.'},
  {f:'router',t:'laptop',lab:'SRC 198.51.100.80:443 → DST 192.168.1.23:52344',c:'privat',cap:'Der Router schlägt Port 40001 in der NAT-Tabelle nach und leitet das Paket an 192.168.1.23:52344 weiter. So teilen sich alle Geräte im Heimnetz eine öffentliche Adresse.'}
 ]},
 out:{st:4,c:'privat',title:'Ausgehend über den Forward-Proxy',steps:[
  {f:'pc1',t:'core',lab:'10.10.4.17 → Proxy 10.20.0.8:8080',c:'privat',cap:'Ein PC im Client-VLAN will www.beispiel.ch öffnen. Sein Browser geht nicht direkt ins Internet, sondern fragt den Forward-Proxy.'},
  {f:'core',t:'fwd',lab:'CONNECT www.beispiel.ch:443',c:'privat',cap:'Der Core-Switch routet vom Client-VLAN 10 ins Server-VLAN 20. Eine Access-Liste erlaubt Clients genau diesen Weg zum Proxy.'},
  {f:'fwd',t:'fw',lab:'SRC 10.20.0.8 → 198.51.100.80:443',c:'privat',cap:'Der Proxy prüft: Ist die Seite erlaubt? Er protokolliert den Aufruf und baut die Verbindung zum Webserver selbst auf, in eigenem Namen.'},
  {f:'fw',t:'inet',lab:'SRC 203.0.113.10 → 198.51.100.80:443',c:'oeff',cap:'Die Firewall lässt Web-Verkehr nach aussen nur vom Proxy zu. Sie ersetzt die private Absenderadresse per NAT durch die öffentliche Firmenadresse 203.0.113.10.'},
  {f:'inet',t:'fw',lab:'Antwort → 203.0.113.10',c:'oeff',cap:'Die Antwort kommt zurück. Die Firewall erkennt sie als Teil einer bestehenden, erlaubten Verbindung (stateful) und lässt sie herein.'},
  {f:'fw',t:'fwd',lab:'Antwort → 10.20.0.8',c:'privat',cap:'NAT rückwärts: Die Firewall leitet die Antwort an den Proxy. Der prüft den Inhalt, etwa auf Malware.'},
  {f:'fwd',t:'pc1',lab:'Webseite → 10.10.4.17',c:'privat',cap:'Der Proxy reicht die Webseite an den PC weiter. Fertig: Der PC war nie direkt mit dem Internet verbunden.'}
 ]},
 in:{st:4,c:'dmz',title:'Eingehend über den Reverse-Proxy',steps:[
  {f:'inet',t:'fw',lab:'SRC 198.51.100.7 → 203.0.113.20:443',c:'oeff',cap:'Ein Kunde im Internet ruft das Kundenportal der Firma auf. Die öffentliche Adresse 203.0.113.20 gehört zum Reverse-Proxy in der DMZ.'},
  {f:'fw',t:'rp',lab:'→ 172.16.1.10:443',c:'dmz',cap:'Die Firewall übersetzt auf die DMZ-Adresse 172.16.1.10. Von aussen lässt sie nur Port 443 in die DMZ, ins interne Netz kommt niemand direkt.'},
  {f:'rp',t:'fw',lab:'→ 10.20.0.31:8443',c:'dmz',cap:'Der Reverse-Proxy entschlüsselt die HTTPS-Anfrage, prüft sie und wählt als Load Balancer einen der App-Server. Auch dieser Weg führt durch die Firewall.'},
  {f:'fw',t:'app1',lab:'→ 10.20.0.31:8443',c:'privat',cap:'Die Firewall erlaubt von der DMZ nach innen nur diese eine Verbindung: Reverse-Proxy zu App-Server auf Port 8443.'},
  {f:'app1',t:'rp',lab:'Antwort → 172.16.1.10',c:'privat',cap:'Der App-Server antwortet dem Reverse-Proxy. Er weiss nichts vom Kunden im Internet.'},
  {f:'rp',t:'inet',lab:'Antwort → 198.51.100.7',c:'oeff',cap:'Der Reverse-Proxy verschlüsselt die Antwort und schickt sie über die Firewall zurück an den Kunden. Der Kunde sieht nur die öffentliche Adresse 203.0.113.20.'}
 ]},
 dns:{st:5,c:'dns',title:'DNS: www.beispiel.ch auflösen',steps:[
  {f:'browser',t:'browser',lab:'Cache: www.beispiel.ch ? – kein Eintrag',c:'dns',cap:'Du tippst www.beispiel.ch. Browser und Betriebssystem suchen zuerst im eigenen Cache und in der hosts-Datei. Nichts gefunden.'},
  {f:'browser',t:'resolver',lab:'? www.beispiel.ch  A',c:'dns',cap:'Der Laptop fragt den rekursiven Resolver, meist vom Provider, in Firmen der interne DNS. Der Resolver übernimmt jetzt die ganze Suche.'},
  {f:'resolver',t:'root',lab:'? www.beispiel.ch',c:'dns',cap:'Der Resolver hat nichts im Cache und beginnt ganz oben bei einem Root-Server. Dessen Adressen sind fest im Resolver hinterlegt.'},
  {f:'root',t:'resolver',lab:'→ frag die .ch-Server',c:'dns',cap:'Der Root-Server kennt www.beispiel.ch nicht. Er weiss aber, wer für .ch zuständig ist, und nennt die Nameserver der .ch-Registry.'},
  {f:'resolver',t:'tld',lab:'? www.beispiel.ch',c:'dns',cap:'Der Resolver fragt einen .ch-Server.'},
  {f:'tld',t:'resolver',lab:'→ NS ns1.hoster.ch',c:'dns',cap:'Der .ch-Server verweist auf die Nameserver von beispiel.ch. Diese Angabe hat der Domaininhaber bei der Registrierung hinterlegt.'},
  {f:'resolver',t:'auth',lab:'? www.beispiel.ch  A',c:'dns',cap:'Jetzt fragt der Resolver den autoritativen Nameserver von beispiel.ch.'},
  {f:'auth',t:'resolver',lab:'A 198.51.100.80 · TTL 3600',c:'dns',cap:'Der autoritative Server hat die Zonendatei und liefert die echte Antwort: 198.51.100.80, gültig für 3600 Sekunden.'},
  {f:'resolver',t:'browser',lab:'www.beispiel.ch = 198.51.100.80',c:'dns',cap:'Der Resolver gibt die Antwort an den Laptop und speichert sie eine Stunde lang. Erst jetzt baut der Browser die eigentliche Verbindung zu 198.51.100.80 auf.'}
 ]},
 reise:{st:6,c:'ink',title:'Vom Firmenlaptop zum Webserver',steps:[
  {f:'laptop',t:'switch',lab:'SRC 10.10.4.17 → Gateway',c:'privat',cap:'Der Laptop erkennt per Subnetzmaske, dass das Ziel nicht im eigenen Netz liegt. Er schickt das Paket zum Gateway; dessen MAC-Adresse hat er per ARP ermittelt.'},
  {f:'switch',t:'proxy',lab:'→ Proxy 10.20.0.8:8080',c:'privat',cap:'Der Layer-3-Switch schaut in seine Routing-Tabelle und leitet vom Client-VLAN ins Server-VLAN zum Forward-Proxy.'},
  {f:'proxy',t:'fw',lab:'SRC 10.20.0.8 → 198.51.100.80:443',c:'privat',cap:'Der Proxy prüft die URL gegen die Richtlinien, löst den Namen per DNS auf und baut die Verbindung zum Webserver auf.'},
  {f:'fw',t:'edge',lab:'SRC 203.0.113.10 (NAT) · TTL 64',c:'oeff',cap:'Die Firewall prüft ihre Regel „Proxy darf auf 443 nach aussen“ und ersetzt die private Absenderadresse durch die öffentliche 203.0.113.10. Ab hier ist das Paket im öffentlichen Internet.'},
  {f:'edge',t:'isp',lab:'TTL 63 · Default-Route',c:'oeff',cap:'Der Firmen-Router kennt nur einen Weg nach draussen: die Default-Route zum Provider. Jeder Router zieht 1 von der TTL ab.'},
  {f:'isp',t:'ix',lab:'TTL 62 · Route 198.51.100.0/24',c:'oeff',cap:'Der Provider-Router hat per BGP gelernt, über welches Nachbarnetz 198.51.100.0/24 erreichbar ist, und wählt den längsten passenden Präfix.'},
  {f:'ix',t:'web',lab:'TTL 61 · DST 198.51.100.80:443',c:'oeff',cap:'Am Internet-Knoten wechselt das Paket ins Netz des Hosters und erreicht den Webserver.'},
  {f:'web',t:'laptop',lab:'Antwort → 203.0.113.10 → … → 10.10.4.17',c:'pkt',cap:'Der Webserver antwortet an 203.0.113.10. Die Firewall übersetzt zurück, der Proxy reicht die Seite an den Laptop. Hin und zurück dauert das typischerweise wenige bis gut hundert Millisekunden.'}
 ]}
};

const pkt=new THREE.Mesh(new THREE.SphereGeometry(.55,20,20),new THREE.MeshBasicMaterial({color:0xffffff}));
const halo=new THREE.Mesh(new THREE.SphereGeometry(1.15,20,20),new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.22,depthWrite:false}));
pkt.add(halo); pkt.visible=false; scene.add(pkt);
const pktL=label(pkt,'',{y:1.9,cls:'pkt',max:220,hidden:true});
const capEl=document.getElementById('cap'), capStep=document.getElementById('capStep'), capTitle=document.getElementById('capTitle'), capText=document.getElementById('capText'), capBar=document.getElementById('capBar'), capNext=document.getElementById('capNext'), capPause=document.getElementById('capPause');
let run=null;
const white=new THREE.Color(0xffffff);
function wpos(st,n){ st.group.updateMatrixWorld(true); return st.group.localToWorld(st.nodes[n].clone()); }
function play(name){
  const S=SEQ[name]; if(!S) return;
  if(run) stopRun();
  if(curSt!==S.st) flyStation(S.st,false);
  if(S.start) S.start();
  run={name,S,st:stations[S.st],i:0,paused:false};
  capEl.style.setProperty('--c',CSSV[S.c]||CSSV.ink); capTitle.textContent=S.title; capEl.hidden=false;
  startStep();
}
function startStep(){
  const s=run.S.steps[run.i];
  run.a=wpos(run.st,s.f); run.b=wpos(run.st,s.t); run.t=0; run.h=0; run.phase='move';
  const d=run.a.distanceTo(run.b); run.dur=RM?.05:(d<.01?1.6:Math.max(1.3,d/9)); run.hold=Math.min(8,Math.max(3,s.cap.length*.045));
  run.arc=d<.01?0:Math.min(6,1.5+d*.18);
  const col=new THREE.Color(C[s.c]||C.pkt); pkt.material.color.copy(col).lerp(white,.55); halo.material.color.copy(col);
  pkt.visible=true; pkt.position.copy(run.a); pktL.hidden=false; pktL.el.textContent=s.lab;
  capStep.textContent=`Schritt ${run.i+1}/${run.S.steps.length}`; capText.textContent=s.cap;
  capNext.textContent=run.i===run.S.steps.length-1?'Abschliessen ▶':'Weiter ▶'; capPause.textContent='Pause'; run.paused=false;
  if(s.on) s.on();
}
function nextStep(){ if(!run) return; if(run.phase==='done'){ play(run.name); return; } if(run.i<run.S.steps.length-1){ run.i++; startStep(); } else finish(); }
function prevStep(){ if(!run) return; if(run.phase==='done') run.i=run.S.steps.length-1; else run.i=Math.max(0,run.i-1); if(run.i===0&&run.S.start) run.S.start(); startStep(); }
function finish(){ run.phase='done'; capStep.textContent='Fertig'; capText.textContent=run.S.steps[run.S.steps.length-1].cap; capNext.textContent='Nochmals ↻'; capBar.style.width='100%'; }
function stopRun(){ if(!run) return; if(run.S.cleanup) run.S.cleanup(); run=null; pkt.visible=false; pktL.hidden=true; capEl.hidden=true; }
capNext.addEventListener('click',nextStep);
document.getElementById('capPrev').addEventListener('click',prevStep);
capPause.addEventListener('click',()=>{ if(!run||run.phase==='done') return; run.paused=!run.paused; capPause.textContent=run.paused?'Fortsetzen':'Pause'; });
document.getElementById('capClose').addEventListener('click',stopRun);
function updRun(dt,time){
  if(!run) return;
  const n=run.S.steps.length;
  if(run.phase==='move'){
    if(!run.paused) run.t+=dt/run.dur;
    const k=Math.min(1,run.t), e=k<.5?2*k*k:1-Math.pow(-2*k+2,2)/2;
    pkt.position.lerpVectors(run.a,run.b,e); pkt.position.y+=Math.sin(Math.PI*e)*run.arc;
    if(run.a.distanceTo(run.b)<.01) pkt.position.y+=Math.sin(time*6)*.35;
    if(k>=1){ run.phase='hold'; }
    capBar.style.width=((run.i+k*.5)/n*100)+'%';
  } else if(run.phase==='hold'){
    if(!run.paused) run.h+=dt;
    capBar.style.width=((run.i+.5+.5*Math.min(1,run.h/run.hold))/n*100)+'%';
    if(run.a.distanceTo(run.b)<.01) pkt.position.y=run.a.y+Math.sin(time*6)*.35;
    if(run.h>=run.hold) nextStep();
  }
  halo.scale.setScalar(1+Math.sin(time*5)*.12);
}

/* ---------- Kamera & Steuerung ---------- */
const camPos=V(0,150,175); let yaw=Math.PI, pitch=-.7, dist=200;
function dir(){ return V(Math.cos(pitch)*Math.sin(yaw),Math.sin(pitch),Math.cos(pitch)*Math.cos(yaw)); }
function target(){ return camPos.clone().add(dir().multiplyScalar(dist)); }
function setLook(p,t){ camPos.copy(p); const d=t.clone().sub(p); dist=Math.max(.5,d.length()); d.normalize(); pitch=Math.asin(Math.max(-1,Math.min(1,d.y))); yaw=Math.atan2(d.x,d.z); }
setLook(V(0,150,175),V(0,0,0));
let mode='orbit', fly=null, curSt=-1;
const modeBtn=document.getElementById('modeBtn');
modeBtn.addEventListener('click',()=>{ mode=mode==='orbit'?'fly':'orbit'; modeBtn.innerHTML=`<span>Modus</span> ${mode==='orbit'?'Umkreisen':'Fliegen'}`; });
function flyTo(p,t,d=1.8){ fly={fp:camera.position.clone(),ft:target(),tp:p.clone(),tt:t.clone(),k:0,d:RM?.01:d}; }
function flyStation(i,open=true){
  const s=stations[i]; if(run && run.S.st!==i) stopRun();
  const asp=innerWidth/innerHeight, f=asp<1.1?Math.min(2.1,1.15/asp):1;
  const look=s.look.clone(), off=s.cam.clone().sub(look).multiplyScalar(f);
  s.group.updateMatrixWorld(true);
  flyTo(s.group.localToWorld(look.clone().add(off)), s.group.localToWorld(look.clone()));
  curSt=i; markNav(); if(open) openInfo(s.id);
}
function flyOverview(open=true){ stopRun(); const asp=innerWidth/innerHeight, f=asp<1.1?Math.min(1.9,1.1/asp):1; flyTo(V(0,150*f,175*f),V(0,0,0)); curSt=-1; markNav(); if(open) openInfo('ov'); }
function updFly(dt){
  if(!fly) return;
  fly.k+=dt/fly.d; const k=Math.min(1,fly.k), e=k<.5?4*k*k*k:1-Math.pow(-2*k+2,3)/2;
  const p=fly.fp.clone().lerp(fly.tp,e), t=fly.ft.clone().lerp(fly.tt,e);
  p.y+=Math.sin(Math.PI*e)*Math.min(35,fly.fp.distanceTo(fly.tp)*.22);
  setLook(p,t); if(k>=1) fly=null;
}
function applyCam(){ camera.position.copy(camPos); camera.lookAt(target()); }
function rotate(dx,dy){
  fly=null;
  if(mode==='orbit'){ const t=target(); yaw-=dx*.0055; pitch=Math.max(-1.45,Math.min(1.1,pitch-dy*.0055)); camPos.copy(t).sub(dir().multiplyScalar(dist)); }
  else { yaw+=dx*.0035; pitch=Math.max(-1.45,Math.min(1.45,pitch+dy*.0035)); }
}
function zoom(f){
  fly=null;
  if(mode==='orbit'){ const t=target(); dist=Math.max(4,Math.min(420,dist*f)); camPos.copy(t).sub(dir().multiplyScalar(dist)); }
  else camPos.add(dir().multiplyScalar((1-f)*60));
}
const cvs=renderer.domElement, ptrs=new Map(); let drag=null, pinch=0;
const mouse={x:0,y:0,dirty:false};
cvs.addEventListener('pointerdown',e=>{ cvs.setPointerCapture(e.pointerId); ptrs.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(ptrs.size===1) drag={x:e.clientX,y:e.clientY,moved:0}; else { drag&&(drag.moved=99); const [a,b]=[...ptrs.values()]; pinch=Math.hypot(a.x-b.x,a.y-b.y); } });
cvs.addEventListener('pointermove',e=>{
  mouse.x=e.clientX; mouse.y=e.clientY; if(e.pointerType==='mouse') mouse.dirty=true;
  if(!ptrs.has(e.pointerId)) return;
  ptrs.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(ptrs.size===2){ const [a,b]=[...ptrs.values()]; const d=Math.hypot(a.x-b.x,a.y-b.y); if(pinch>0) zoom(pinch/d); pinch=d; return; }
  if(drag){ const dx=e.clientX-drag.x, dy=e.clientY-drag.y; drag.moved+=Math.abs(dx)+Math.abs(dy); drag.x=e.clientX; drag.y=e.clientY; if(drag.moved>4) rotate(dx,dy); }
});
function endPtr(e){ const was=ptrs.size; ptrs.delete(e.pointerId); if(was===1 && drag && drag.moved<6 && e.type==='pointerup'){ const o=hit(e.clientX,e.clientY); if(o) onPick(o.userData.key); } if(ptrs.size===0){ drag=null; pinch=0; } }
cvs.addEventListener('pointerup',endPtr); cvs.addEventListener('pointercancel',endPtr);
cvs.addEventListener('pointerleave',()=>{ setHover(null); });
cvs.addEventListener('wheel',e=>{ e.preventDefault(); zoom(Math.exp(e.deltaY*.0011)); },{passive:false});
const keys=new Set();
addEventListener('keydown',e=>{
  if(e.target.closest && e.target.closest('input,textarea')){ if(e.key==='Escape') e.target.blur(); return; }
  const k=e.key.toLowerCase();
  if(k==='escape'){ if(!capEl.hidden) stopRun(); else closeInfo(); return; }
  if(/^[1-7]$/.test(k)){ flyStation(+k-1); return; }
  if(k==='0'){ flyOverview(); return; }
  if(['w','a','s','d','q','e','arrowup','arrowdown','arrowleft','arrowright','shift'].includes(k)){ keys.add(k); if(k.startsWith('arrow')) e.preventDefault(); }
});
addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));
addEventListener('blur',()=>keys.clear());
function updKeys(dt){
  if(!keys.size) return;
  const f=dir(); f.y=0; if(f.lengthSq()<1e-6) f.set(0,0,-1); f.normalize(); const r=V(-f.z,0,f.x);
  const m=V(0,0,0);
  if(keys.has('w')||keys.has('arrowup')) m.add(f); if(keys.has('s')||keys.has('arrowdown')) m.sub(f);
  if(keys.has('d')||keys.has('arrowright')) m.add(r); if(keys.has('a')||keys.has('arrowleft')) m.sub(r);
  if(keys.has('e')) m.y+=1; if(keys.has('q')) m.y-=1;
  if(m.lengthSq()>0){ fly=null; m.normalize().multiplyScalar(dt*(keys.has('shift')?70:24)); camPos.add(m); if(camPos.y<1) camPos.y=1; }
}

/* Auswahl & Hover */
const ray=new THREE.Raycaster(), ndc=new THREE.Vector2();
function hit(x,y){ ndc.set(x/innerWidth*2-1,-(y/innerHeight)*2+1); ray.setFromCamera(ndc,camera); const r=ray.intersectObjects(pickables,false); return r.length?r[0].object:null; }
let hoverKey=null; const tip=document.getElementById('tip');
function glow(key,on){ (keyMeshes[key]||[]).forEach(m=>{ if(m.userData.baseK!=null) m.material.emissiveIntensity=m.userData.baseK+(on?.75:0); }); }
function setHover(o){
  const key=o?o.userData.key:null;
  if(key!==hoverKey){ if(hoverKey) glow(hoverKey,false); hoverKey=key; if(key) glow(key,true); cvs.style.cursor=key?'pointer':''; }
  if(o){ const I=getInfo(key); tip.textContent=o.userData.tip||(I&&I.t)||''; tip.hidden=false; tip.style.transform=`translate(${mouse.x+14}px,${mouse.y+14}px)`; } else tip.hidden=true;
}
function onPick(key){ if(!key) return; if(key.startsWith('fly:')) flyStation(+key.slice(4)); else openInfo(key); }

/* IPv4-Hervorhebung durch den Rechner */
let hlIdx=null;
function setHL(i){ if(hlIdx!==null){ const m=blocks[hlIdx].userData.mesh; m.material.emissiveIntensity=m.userData.baseK; } hlIdx=(i===null||i===undefined)?null:i; }

/* Klicks auf Buttons & Labels */
document.addEventListener('click',e=>{
  const f=e.target.closest('[data-fly]'); if(f){ const v=f.dataset.fly; v==='ov'?flyOverview():flyStation(+v); return; }
  const p=e.target.closest('[data-play]'); if(p){ play(p.dataset.play); return; }
  const k=e.target.closest('[data-key]'); if(k){ onPick(k.dataset.key); }
});

/* Navigation */
const SHORT=['IPv4','IPv6','Vergabe','Heimnetz','Firmennetz','DNS','Paketreise'];
const navbtns=document.getElementById('navbtns');
navbtns.innerHTML=`<button type="button" data-fly="ov">Übersicht</button>`+stations.map(s=>`<button type="button" data-fly="${s.i}" style="--c:${s.css}"><b>${s.i+1}</b>${SHORT[s.i]}</button>`).join('');
function markNav(){ navbtns.querySelectorAll('button').forEach(b=>b.setAttribute('aria-current',String(b.dataset.fly===(curSt<0?'ov':String(curSt))))); }

/* Karte */
const map=document.getElementById('map'), mctx=map.getContext('2d');
function sizeMap(){ const r=Math.min(window.devicePixelRatio||1,2), w=map.clientWidth||150; map.width=w*r; map.height=w*r; mctx.setTransform(r,0,0,r,0,0); }
function drawMap(){
  const w=map.clientWidth||150, c=w/2, s=(w/2-10)/112;
  mctx.clearRect(0,0,w,w);
  mctx.strokeStyle='rgba(127,178,255,.25)'; mctx.lineWidth=1; mctx.beginPath(); mctx.arc(c,c,R*s,0,Math.PI*2); mctx.stroke();
  mctx.fillStyle='#3aa0ff'; mctx.beginPath(); mctx.arc(c,c,4,0,Math.PI*2); mctx.fill();
  stations.forEach(st=>{ const x=c+st.group.position.x*s, y=c+st.group.position.z*s;
    mctx.fillStyle=curSt===st.i?'#ffffff':'#'+new THREE.Color(st.color).getHexString();
    mctx.beginPath(); mctx.arc(x,y,curSt===st.i?8:7,0,Math.PI*2); mctx.fill();
    mctx.fillStyle='#04060c'; mctx.font='600 9px "Chakra Petch", sans-serif'; mctx.textAlign='center'; mctx.textBaseline='middle'; mctx.fillText(String(st.i+1),x,y+.5); });
  const px=c+camPos.x*s, py=c+camPos.z*s, d=dir();
  const cx=Math.max(4,Math.min(w-4,px)), cy=Math.max(4,Math.min(w-4,py)), a=Math.atan2(d.z,d.x);
  mctx.fillStyle='rgba(255,255,255,.16)'; mctx.beginPath(); mctx.moveTo(cx,cy); mctx.arc(cx,cy,26,a-.45,a+.45); mctx.closePath(); mctx.fill();
  mctx.fillStyle='#fff'; mctx.beginPath(); mctx.arc(cx,cy,3.2,0,Math.PI*2); mctx.fill();
}
map.addEventListener('click',e=>{ const r=map.getBoundingClientRect(), w=r.width, c=w/2, s=(w/2-10)/112, x=e.clientX-r.left, y=e.clientY-r.top;
  let best=-1,bd=16; stations.forEach(st=>{ const d=Math.hypot(c+st.group.position.x*s-x,c+st.group.position.z*s-y); if(d<bd){bd=d;best=st.i;} });
  if(best>=0) flyStation(best); else if(Math.hypot(x-c,y-c)<14) flyOverview(); });

/* Labels updaten */
const tv3=new THREE.Vector3();
function updLabels(){
  const w=innerWidth,h=innerHeight;
  for(const L of labels){
    if(L.hidden){ if(L.vis){L.el.style.display='none';L.vis=false;} continue; }
    tv3.copy(L.off); L.obj.localToWorld(tv3);
    const d=tv3.distanceTo(camera.position); tv3.project(camera);
    const on=tv3.z<1 && d<L.max && Math.abs(tv3.x)<1.15 && Math.abs(tv3.y)<1.15;
    if(!on){ if(L.vis){L.el.style.display='none';L.vis=false;} continue; }
    if(!L.vis){L.el.style.display='';L.vis=true;}
    L.el.style.transform=`translate(${((tv3.x*.5+.5)*w).toFixed(1)}px,${((-tv3.y*.5+.5)*h).toFixed(1)}px) translate(-50%,-50%)`;
    L.el.style.opacity=Math.min(1,(L.max-d)/(L.max*.25)).toFixed(2);
  }
}

/* Ansicht nach links schieben, wenn das Panel offen ist */
let viewOff=0;
function updOffset(){
  const want=(!panel.hidden && innerWidth>700)?205:0;
  if(Math.abs(want-viewOff)<.5){ if(viewOff!==want){ viewOff=want; } } else viewOff+= (want-viewOff)*.12;
  if(viewOff<.5){ if(camera.view && camera.view.enabled) camera.clearViewOffset(); }
  else camera.setViewOffset(innerWidth+2*viewOff,innerHeight,2*viewOff,0,innerWidth,innerHeight);
}

function onResize(){ renderer.setSize(innerWidth,innerHeight); camera.aspect=innerWidth/innerHeight; camera.updateProjectionMatrix(); if(composer) composer.setSize(innerWidth,innerHeight); sizeMap(); }
addEventListener('resize',onResize);

/* ---------- Loop ---------- */
const clock=new THREE.Clock();
function loop(){
  const dt=Math.min(.05,clock.getDelta()), time=clock.elapsedTime;
  updFly(dt); updKeys(dt); applyCam(); updOffset();
  globe.rotation.y+=dt*.08; iana.rotation.y+=dt*.6; big.rotation.y+=dt*.05;
  if(!RM) traffic.forEach(o=>{ o.t=(o.t+dt*o.sp)%1; const k=o.rev?1-o.t:o.t; o.d.position.lerpVectors(o.start,o.end,k); });
  if(hlIdx!==null){ const m=blocks[hlIdx].userData.mesh; m.material.emissiveIntensity=m.userData.baseK+.9+.6*Math.sin(time*5); }
  updRun(dt,time);
  if(mouse.dirty && !drag){ mouse.dirty=false; setHover(hit(mouse.x,mouse.y)); }
  scene.updateMatrixWorld();
  if(composer) composer.render(); else renderer.render(scene,camera);
  updLabels(); drawMap();
  requestAnimationFrame(loop);
}
if(innerWidth>700) document.getElementById('legend').open=true;
sizeMap(); markNav(); applyCam(); openInfo('ov');
loop();
})();
