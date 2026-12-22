// Cardiac conduction viewer, CC BY-SA 4.0. See model credits in ECG Lab.
const $=id=>document.getElementById(id),lab=window.MedicRhythm,lead=$('tracelead'),strip=$('wave'),overlay=$('paths'),ctx=overlay.getContext('2d');
for(const l of MedicECG.labels)lead.add(new Option(l,l));
lead.value='II';
const dpi=Math.min(devicePixelRatio,2);
let width,height,dirty=true,angle=0,tilt=.06,cache='',trace,render,visible=true;
const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(n,b));
function resize(c){
 const w=c.clientWidth,h=c.clientHeight;
 c.width=w*dpi;c.height=h*dpi;
 c.getContext('2d').setTransform(dpi,0,0,dpi,0,0);
}
new ResizeObserver(()=>{
 resize(strip);resize(overlay);width=overlay.clientWidth;height=overlay.clientHeight;
 cache='';dirty=true;
}).observe($('monitor'));
new IntersectionObserver(([e])=>{visible=e.isIntersecting;dirty=true}).observe($('monitor'));
lead.onchange=$('heart-labels').onchange=()=>dirty=true;
$('front').onclick=()=>{angle=0;tilt=.06;dirty=true};
let drag;
overlay.onpointerdown=e=>{drag=e;overlay.setPointerCapture(e.pointerId)};
overlay.onpointermove=e=>{
 if(!drag)return;
 angle+=(drag.clientX-e.clientX)*.012;tilt=clamp(tilt+(e.clientY-drag.clientY)*.007,-.85,.85);drag=e;dirty=true;
};
overlay.onpointerup=overlay.onpointercancel=()=>drag=null;
overlay.onkeydown=e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){angle+=e.key==='ArrowRight'?.25:-.25;dirty=true;e.preventDefault()}};
const phases={sa:'SA node',atria:'Atrial activation',av:'AV node',his:'His bundle',bundles:'Bundle branches',ventricles:'Ventricular activation',plateau:'ST segment',recovery:'Recovery',blocked:'Impulse blocked',rest:'Rest',diastole:'Rest',fibrillation:'Ventricular fibrillation',accessory:'Pre-excitation','ventricular-origin':'Ventricular focus'};
function waveform(r){
 const w=strip.clientWidth,h=strip.clientHeight,span=w<530?3:6,start=Math.floor(r.seconds/span)*span;
 const c=strip.getContext('2d'),key=[start,r.mode,lead.value,w,h].join('/');
 if(key!==cache){
  cache=key;trace=document.createElement('canvas');trace.width=strip.width;trace.height=strip.height;
  const g=trace.getContext('2d');g.scale(dpi,dpi);
  const unit=w/span/25;
  for(let i=0;i<=span*25;i++){g.fillStyle=i%5?'#152a30':'#203b42';g.fillRect(i*unit,0,1,h)}
  for(let i=-Math.ceil(h/unit);i<h/unit;i++){g.fillStyle=i%5?'#152a30':'#203b42';g.fillRect(0,h*.59+i*unit,w,1)}
  g.fillStyle='#9ab9bf';g.font='10px system-ui';
  for(let i=0;i<span;i++)g.fillText((start+i)+' s',w*i/span+4,13);
  const points=span*300,bpm=MedicLabAPI.getBpm(),values=Array.from({length:points+1},(_,i)=>lab.sample(start+i/300,bpm,r.mode)[lead.value]);
  const gain=h*.37/Math.max(.65,...values.map(Math.abs));
  g.beginPath();values.forEach((v,i)=>g.lineTo(w*i/points,h*.59-v*gain));g.strokeStyle='#b2f6e8';g.lineWidth=1.75;g.lineJoin='round';g.stroke();
  $('windowtime').textContent=span+' s strip';
 }
 c.clearRect(0,0,w,h);c.drawImage(trace,0,0,w,h);
 const x=(r.seconds-start)*w/span;
 c.fillStyle='#081a223d';c.fillRect(x,0,w-x,h);
 c.fillStyle='#ffce68';c.fillRect(x,0,2,h);
 c.beginPath();c.moveTo(x-5,0);c.lineTo(x+6,0);c.lineTo(x+1,7);c.fill();
 const title=r.mode==='avnrt'&&r.stage==='av'?'AV nodal reentry':phases[r.stage]||'';
 if($('livephase').textContent!==title)$('livephase').textContent=title;
}
async function setup(){
 const T=await import('./three.min.js');
 const res=await fetch('/cardiac/heart.bin');if(!res.ok)throw Error('Heart download failed');
 const buf=await res.arrayBuffer(),v=new DataView(buf);
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,1,1000);
 const renderer=new T.WebGLRenderer({canvas:$('organ'),alpha:true,antialias:true});
 renderer.setPixelRatio(dpi);
 const chambers=[];
 for(let off=0;off<buf.byteLength;){
  const n=new TextDecoder().decode(new Uint8Array(buf,off,60)).split('\0')[0],count=v.getUint32(off+60,true),len=v.getUint32(off+64,true);off+=68;
  const pos=new Int16Array(buf,off,count*3);off+=count*6;
  const index=new Uint16Array(buf,off,len);off+=len*2;
  if(/papillary|leaflet/.test(n))continue;
  const xyz=new Float32Array(pos.length);
  for(let i=0;i<pos.length;i+=3){xyz[i]=pos[i]/10-22;xyz[i+1]=pos[i+2]/10-1306;xyz[i+2]=-pos[i+1]/10-22}
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(xyz,3));geo.setIndex(new T.BufferAttribute(index,1));geo.computeVertexNormals();
  const atrial=n.endsWith('atrium'),chamber=atrial||n.endsWith('ventricle');
  const color=chamber?(atrial?0xb64444:0xbf4039):/vena cava|pulmonary artery|[Pp]ulmonary trunk/.test(n)?0x69a8ae:/aorta|Aortic|pulmonary vein/.test(n)?0xe66852:0xf39872;
  const mat=new T.MeshStandardMaterial({color,roughness:.57,side:T.DoubleSide});
  if(chamber){
   const u={activity:{value:0},kind:{value:0},clock:{value:0},atrium:{value:atrial?1:0}};
   chambers.push({u,atrial,right:n.startsWith('Right')});
   mat.onBeforeCompile=s=>{
    Object.assign(s.uniforms,u);
    s.vertexShader='varying vec3 localPt;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nlocalPt=position;');
    s.fragmentShader='varying vec3 localPt; uniform float activity,kind,clock,atrium;\n'+s.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
     float dist=atrium>0.5?length(localPt-vec3(-44.,32.,1.))/108.:length(localPt-vec3(18.,-57.,30.))/100.;
     float strength=1.-smoothstep(activity-.15,activity+.12,dist);
     vec3 glow=atrium>0.5?vec3(1.,.49,.04):vec3(1.,.12,.54);
     if(kind==2.){strength=1.-smoothstep(activity-.2,activity+.2,1.-dist);glow=vec3(.14,.61,1.);}
     if(kind==3.)strength=.45+.32*sin(localPt.x*.22+clock*24.)+.22*cos(localPt.y*.3-clock*16.);
     if(kind==4.)strength=.4+.4*cos(atan(localPt.y+9.,localPt.x+37.)-clock*31.416);
     if(kind>0.){diffuseColor.rgb=mix(diffuseColor.rgb,glow,strength*.72);totalEmissiveRadiance+=glow*strength*.46;}`);
   };
  }
  scene.add(new T.Mesh(geo,mat));
 }
 scene.add(new T.HemisphereLight(0xfff3ea,0xd2adb7,1.15));
 for(const [x,y,z,k,col] of [[-4,5,4,2.3,0xffeee5],[4,2,-4,2.7,0xb6e9ff],[4,-2,2,.8,0xffc3b6]]){
  const l=new T.DirectionalLight(col,k);l.position.set(x,y,z);scene.add(l);
 }
 const vector=new T.Vector3(),project=a=>{vector.set(...a).project(camera);return [(vector.x+1)*width/2,(1-vector.y)*height/2]};
 let dims='';
 render=r=>{
  const {mode:m,stage:s,progress:p,seconds:t}=r;
  const flutter=m.startsWith('flutter'),vt=['vt','pvt','av3'].includes(m);
  if(dims!==width+'/'+height){
   dims=width+'/'+height;renderer.setSize(width,height,false);
   camera.top= Math.max(113*height/(height-52),114*height/width);camera.bottom=-camera.top;
   camera.right=camera.top*width/height;camera.left=-camera.right;camera.updateProjectionMatrix();
  }
  camera.position.setFromSphericalCoords(450,Math.PI/2-tilt,angle);camera.lookAt(0,0,0);camera.updateMatrixWorld();
  for(const {u,atrial,right} of chambers){
   const delayed=r.blockedBranch===(right?'right':'left');
   let kind=0,a=0;
   if(atrial){
    if(m==='afib')kind=3;
    else if(flutter)kind=4;
    else if(r.atrialActive){kind=1;a=m==='avnrt'?1:s==='sa'?.12:(r.atrialProgress??p)*1.28}
   }else if(m==='vf')kind=3;
   else if(s==='ventricles'||s==='plateau'){kind=1;a=s==='plateau'?1.3:clamp(delayed?(p-.44)*1.8:p*(r.blockedBranch?1.8:1))*1.23}
   else if(s==='recovery'){kind=2;a=1.28*Math.sin(p*Math.PI)}
   else if(s==='accessory'&&!right){kind=1;a=p*.32}
   u.kind.value=kind;u.activity.value=a;u.clock.value=t;
  }
  renderer.render(scene,camera);ctx.clearRect(0,0,width,height);
  drawSystem(r,project,flutter,vt);
 };
 dirty=true;
}
function drawSystem(r,project,flutter,vt){
 const {mode:m,stage:s,progress:p,seconds:t}=r;
 const gold='#ffce66',pink='#ff93cf',white='#fff7dd',dim='#f9ead977';
 const sa=[-46,32,8],av=[-15,-9,4],his=[-5,-20,11],rb=[2,-52,33],lb=[28,-57,24];
 const dot=([x,y],rad,col)=>{
  ctx.save();ctx.fillStyle=col;ctx.shadowColor=col;ctx.shadowBlur=10;ctx.beginPath();ctx.arc(x,y,rad,0,2*Math.PI);ctx.fill();ctx.restore();
 };
 function path(points,amt,color,weight=1.5){
  const xy=points.map(project),n=xy.length-1;
  function stroke(f,c,w){
   ctx.beginPath();ctx.moveTo(...xy[0]);let x,y;
   for(let i=0;i<n;i++){
    const k=clamp(f*n-i);x=xy[i][0]*(1-k)+xy[i+1][0]*k;y=xy[i][1]*(1-k)+xy[i+1][1]*k;
    ctx.lineTo(x,y);if(k<1)break;
   }
   ctx.lineWidth=w;ctx.strokeStyle=c;ctx.stroke();return [x,y];
  }
  stroke(1,dim,weight);
  if(amt>0){const pt=stroke(amt,color,weight+1);if(amt<1&&weight>=1.5)dot(pt,2.7,white)}
 }
 ctx.lineCap='round';ctx.lineJoin='round';
 const active=r.atrialActive&&!flutter&&m!=='avnrt',normal=!vt&&m!=='vf';
 const at=active?(s==='sa'?0:r.atrialProgress??p):0;
 if(flutter){
  const ring=Array.from({length:41},(_,i)=>[-38+15*Math.cos(i*Math.PI/20),-8+25*Math.sin(i*Math.PI/20),12]);
  path(ring,(t*5)%1,gold,2);
 }else if(m==='afib'){
  for(let i=0;i<12;i++)dot(project([i<6?-41+9*Math.sin(i*4):16+18*Math.sin(i*4),-8+23*Math.cos(i*8),6]),1.7+1.5*Math.sin(t*24+i*9),gold);
 }else if(m==='avnrt'){
  path(Array.from({length:31},(_,i)=>[-15+8*Math.sin(i*Math.PI/15),-9+10*Math.cos(i*Math.PI/15),6]),r.phase,gold,2);
 }else if(!['vf','vt','pvt'].includes(m)){
  path([sa,[-46,15,21],[-32,-1,26],av],at,gold);
  path([sa,[-26,23,4],[6,22,-19],[27,8,-32]],at,gold);
 }
 if(m==='wpw')path([[27,8,-32],[39,-13,-23],[46,-35,-10]],s==='accessory'?p:0,gold,2);
 if(m==="vf")return;
 const conducting=normal&&['bundles','ventricles'].includes(s);
 path([av,his],normal&&s==='his'?p:conducting?1:0,gold);
 for(const [side,end,mid] of [['right',rb,[-8,-36,27]],['left',lb,[14,-41,23]]]){
  const blocked=r.blockedBranch===side;
  path([his,mid,end],!blocked&&conducting?(s==='bundles'?p:1):0,pink,1.9);
  for(let i=0;i<5;i++){
   const right=side==='right',x=right?-29+8*i:21+8*i,y=right?-17-6*i:-35+4*i;
   path([end,[(end[0]+x)/2,-48+i*2,32-i*4],[x,y,30-i*6]],!blocked&&normal&&s==='ventricles'?p:0,pink,1);
  }
  if(blocked&&conducting)dot(project(mid),4,'#ff524b');
 }
 if(vt&&s==='ventricles')dot(project(lb),5,pink);
 const nodes=[[sa,active,'SA node'],[av,s==='av'||m==='avnrt','AV node'],[his,s==='his','His bundle'],[rb,s==='bundles','Bundle branches'],[lb,s==='ventricles'&&normal,'Purkinje fibers']];
 nodes.forEach(([a,on],i)=>{if(i<2||on)dot(project(a),on?5:3,on?white:i<2?gold:pink)});
 if($('heart-labels').value==='hide')return;
 const compact=width<470;
 ctx.font='600 '+(compact?10:12)+'px system-ui';ctx.textBaseline='middle';
 nodes.forEach(([a,on,label],i)=>{
  const [x,y]=project(a),left=i===0||i===1||i===3;
  const w=ctx.measureText(label).width+13;
  const offset=Math.min(width*.48-2,247);
  const bx=width/2+(left?-offset:offset-w),by=height*[.32,.51,.43,.71,.77][i];
  ctx.strokeStyle=on?gold:'#dce6e8ac';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(left?bx+w:bx,by);ctx.stroke();
  ctx.fillStyle=on?gold:'#0b2029ef';ctx.beginPath();ctx.roundRect(bx,by-11,w,22,5);ctx.fill();
  ctx.fillStyle=on?'#20180b':'white';ctx.fillText(label,bx+6,by);
 });
}
let last='',prev=0;
function tick(now){
 requestAnimationFrame(tick);
 if(!visible||!width)return;
 const r=MedicLabState.rhythm,key=r.mode+':'+r.seconds;
 if(!dirty&&(key===last||now-prev<30))return;
 last=key;prev=now;dirty=false;
 waveform(r);render?.(r);
}
requestAnimationFrame(tick);
function fallback(){
 $('anatomy').hidden=true;$('heart-view').classList.add('flat');
 const script=document.createElement('script');script.src='/ecg-lab-3d.js?v=38';document.body.append(script);
}
setup().catch(fallback);
