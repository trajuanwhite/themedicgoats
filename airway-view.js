(()=>{
'use strict';
const el=id=>document.getElementById('av-'+id),panel=document.getElementById('airway3d');
const parts=[
 ['Trachea','Cartilage rings support the central airway as air travels between the larynx and the chest.','Which ring-supported tube carries air toward the two main bronchi?'],
 ['Carina','This ridge marks where the trachea divides into the two main bronchi.','What landmark sits at the split between the two main bronchi?'],
 ['Right bronchus','The right main bronchus is usually shorter, wider and more vertical than the left. An overly deep tube can enter this branch.','Which main bronchus usually has a more vertical path?'],
 ['Left bronchus','The left main bronchus runs more horizontally beneath the aortic arch before entering the left lung.','Which main bronchus passes beneath the aortic arch?'],
 ['Bronchioles','Small airways lack cartilage. Smooth muscle contraction can narrow them and slow exhalation.','Which small airways lack cartilage and can narrow during bronchospasm?'],
 ['Alveoli','At these microscopic air sacs, oxygen and carbon dioxide diffuse between air and capillary blood. The clusters here are enlarged.','Where does most gas exchange with pulmonary capillaries take place?']
];
const steps=[...panel.querySelectorAll('.av-steps button')];
let tight=false,p=.12,playing=!matchMedia('(prefers-reduced-motion: reduce)').matches,selected=0,quiz=false,q=0,score=0,answered=false;
const controls=parts.map(([name],i)=>{
 const b=document.createElement('button');b.textContent=name;b.onclick=()=>choose(i);el('parts').append(b);return b;
});
const order=[1,2,4,5,0,3];
function choose(i){
 if(quiz){
  if(answered)return;
  answered=true;selected=order[q];const ok=i===selected;score+=Number(ok);
  el('desc').textContent=(ok?'Correct. ':'Review '+parts[selected][0]+'. ')+parts[selected][1]+' Score '+score+' / '+(q+1);
  el('test').textContent=q===5?'Finish':'Next question';
 }else{
  selected=i;el('desc').textContent=parts[i][1];
 }
 controls.forEach((b,j)=>{b.setAttribute('aria-pressed',String(j===selected));b.disabled=quiz&&answered});
 paintModel();
}
el('desc').setAttribute('role','status');
el('test').onclick=()=>{
 if(quiz&&(!answered||q===5)){
  quiz=false;el('test').textContent='Test yourself';choose(selected<0?0:selected);
  if(answered)el('desc').textContent='Final score '+score+' / 6. '+el('desc').textContent;
  return;
 }
 if(!quiz){quiz=true;q=score=0}else q++;
 answered=false;selected=-1;el('test').textContent='Exit quiz';
 controls.forEach(b=>{b.disabled=false;b.setAttribute('aria-pressed','false')});
 el('desc').textContent=(q+1)+' / 6 · '+parts[order[q]][2];paintModel();
};
let edges,period,values,phase=-1;
function value(x){
 const [a,b,c]=edges;
 if(x<.045)return 1-x/.045;
 if(x<b)return 0;
 const rise=tight?.68:.86;
 if(x<c)return rise*Math.pow((x-b)/(c-b),tight?.82:1);
 return rise+(1-rise)*(x-c)/(1-c);
}
function pattern(k){
 tight=k;phase=-1;edges=k?[.26,.34,.81]:[.38,.48,.56];period=k?2.5:5;
 el('normal').setAttribute('aria-pressed',String(!k));el('tight').setAttribute('aria-pressed',String(k));
 el('co2').textContent=k?48:38;el('rr').textContent=k?24:12;
 el('tip').textContent=k?'Compare the slower CO₂ rise and slanted plateau. This shark-fin shape can suggest airflow limitation.':'Switch to obstruction and compare how long it takes exhaled CO₂ to rise. Both examples use the same vertical scale.';
 values=Array.from({length:361},(_,x)=>[x,116-value(x/360)*(k?48:38)*2]);
 el('rest').setAttribute('d','M'+values.join('L'));update();
}
function update(){
 const [a,b,c]=edges,n=p<a?0:p<b?1:p<c?2:3;
 if(n!==phase){
  phase=n;
  const notes=[
   ['Inhalation','Fresh gas enters. The sampled CO₂ falls toward baseline as the lungs expand.'],
   ['Phase I · Early exhalation','The first gas out comes from the conducting airways. It contains little CO₂, so the trace stays near baseline.'],
   ['Phase II · Expiratory rise',tight?'Uneven emptying through narrowed airways stretches the rise. Compare the slope with the normal example.':'Gas from the alveoli mixes with gas from the conducting airways. The measured CO₂ rises rapidly.'],
   ['Phase III · Alveolar plateau',tight?'Different regions empty at different rates. The plateau slopes upward and may be hard to distinguish from the rise.':'Mostly alveolar gas reaches the sensor. Read end-tidal CO₂ just before the next inspiration.']
  ][n];
  el('title').textContent=notes[0];el('note').textContent=notes[1];
  el('phase').textContent=n?'Exhalation':'Inhalation';el('phase').style.color=n?'#ffcc89':'#8df0ec';
  steps.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===n)));
 }
 const x=Math.round(p*360);
 el('live').setAttribute('d','M'+values.slice(0,x+1).join('L'));
 el('dot').setAttribute('cx',x);el('dot').setAttribute('cy',values[x][1]);
 el('line').setAttribute('d','M'+x+' 0V130');
 el('seek').value=Math.round(p*1000);el('time').textContent=(p*period).toFixed(2)+' / '+period.toFixed(2)+' s';
 el('pause').textContent=playing?'Pause':'Play';paintModel();
}
el('normal').onclick=()=>pattern(false);el('tight').onclick=()=>pattern(true);
steps.forEach((b,i)=>b.onclick=()=>{playing=false;p=([0,...edges][i]+[...edges,1][i])/2;update()});
el('pause').onclick=()=>{playing=!playing;update()};
el('seek').oninput=()=>{p=+el('seek').value/1000;playing=false;update()};
el('more').onclick=()=>{
 const input=document.getElementById('pattern');input.value=tight?'obstruction':'normal';input.dispatchEvent(new Event('change'));
 const tab=document.querySelector('[data-tab="cap"]');tab.click();tab.focus();tab.scrollIntoView({block:'nearest',inline:'nearest'});
};
let draw,angle=0,tilt=0,grab,visible=false;
const canvas=el('lung'),clamp=(v,l,h)=>Math.min(h,Math.max(l,v));
function paintModel(){
 if(!draw||panel.hidden)return;
 const a=edges[0],inhale=p<a,u=inhale?p/a:(p-a)/(1-a);
 const volume=inhale?.5-.5*Math.cos(Math.PI*u):Math.pow(1-u,tight?.65:1.55);
 draw(volume,inhale,u);
 el('side').textContent=Math.cos(angle)>.5?'Patient’s right':Math.cos(angle)<-.5?'Patient’s left':'';
 el('left').textContent=Math.cos(angle)>.5?'Patient’s left':Math.cos(angle)<-.5?'Patient’s right':'';
}
el('home').onclick=()=>{angle=tilt=0;paintModel()};
canvas.onpointerdown=e=>{grab=e;canvas.setPointerCapture(e.pointerId)};
canvas.onpointermove=e=>{
 if(!grab)return;
 angle+=(grab.clientX-e.clientX)*.012;tilt=clamp(tilt+(e.clientY-grab.clientY)*.009,-1,1);grab=e;paintModel();
};
canvas.onlostpointercapture=canvas.onpointercancel=()=>grab=null;
canvas.onkeydown=e=>{
 if(!e.key.startsWith('Arrow'))return;e.preventDefault();
 angle+=e.key==='ArrowLeft'?.2:e.key==='ArrowRight'?-.2:0;
 tilt=clamp(tilt+(e.key==='ArrowUp'?.15:e.key==='ArrowDown'?-.15:0),-1,1);paintModel();
};
choose(0);pattern(false);
let prev=0;
function tick(now){
 if(!visible)return;
 if(playing&&now-prev>=33){p=(p+Math.min(now-prev,100)*.001*Number(el('speed').value)/period)%1;prev=now;update()}
 if(!playing)prev=now;
 requestAnimationFrame(tick);
}
new IntersectionObserver(([entry])=>{
 if(visible===entry.isIntersecting)return;
 visible=entry.isIntersecting;
 if(visible){prev=performance.now();requestAnimationFrame(tick)}
}).observe(panel);
new ResizeObserver(paintModel).observe(canvas);
async function build(){
 const T=await import('/cardiac/three.min.js');
 const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true});
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.7));
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-5,5,5,-5,.1,100);
 const body=new T.Group();scene.add(body);
 const point=(...v)=>new T.Vector3(...v),sphere=new T.SphereGeometry(1,12,9);
 scene.add(new T.HemisphereLight(0xfff9ef,0xb8c3d5,1.6));
 for(const [x,y,z,intensity] of [[-4,6,5,2],[3,2,-4,2.3],[4,-3,3,.55]]){
  const lamp=new T.DirectionalLight(0xfff1e9,intensity);lamp.position.set(x,y,z);scene.add(lamp);
 }
 // Cross sections grow toward the bases. A medial indentation leaves space for the heart.
 for(const side of [-1,1]){
  const xyz=[],idx=[],rows=42,cols=48;
  for(let j=0;j<=rows;j++){
   const t=j/rows,rad=Math.pow(Math.max(0,1-Math.pow((t-.6)/.6,2)),.48)*(1-Math.pow(t,26));
   for(let i=0;i<cols;i++){
    const a=i/cols*2*Math.PI,f=Math.cos(a),z=Math.sin(a);
    let x=1.87+.48*t+1.94*rad*f;
    if(side===1)x+=.69*Math.exp(-Math.pow((t-.72)*6,2))*Math.max(0,-f)*(.7+.3*z);
    xyz.push(side*x,3.47-7.08*t+.31*rad*(1-f)*t*t+.22*(side<0?1:0)*t,1.64*rad*z-.25);
    if(j){const k=j*cols+i,l=j*cols+(i+1)%cols;idx.push(k,l,k-cols,l,l-cols,k-cols)}
   }
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));geo.setIndex(idx);geo.computeVertexNormals();
  const skin=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,
   vertexShader:'varying vec3 n; varying float y; void main(){n=normalize(normalMatrix*normal);y=position.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:'varying vec3 n; varying float y; void main(){float edge=pow(1.-abs(normalize(n).z),2.);gl_FragColor=vec4(mix(vec3(.89,.43,.37),vec3(1.,.78,.68),edge),.075+.34*edge+.022*(y+3.));}'});
  body.add(new T.Mesh(geo,skin));
 }
 const materials=parts.map(()=>new T.MeshStandardMaterial({roughness:.5}));
 const matrix=new T.Object3D(),up=point(0,1,0);
 function ball(at,r,id){
  const m=new T.Mesh(sphere,materials[id]);m.position.copy(at);m.scale.setScalar(r);body.add(m);
 }
 const fine=[],sacs=[],paths=[];
 function tube(a,b,r,id){
  if(id===4){fine.push([a,b,r]);return}
  const m=new T.Mesh(new T.CylinderGeometry(r*.94,r,a.distanceTo(b),20),materials[id]);
  m.position.lerpVectors(a,b,.5);m.quaternion.setFromUnitVectors(up,b.clone().sub(a).normalize());body.add(m);
 }
 const top=point(0,4.3,0),fork=point(0,1.28,0);
 tube(top,fork,.31,0);ball(fork,.35,1);
 const cartilage=new T.MeshStandardMaterial({color:0xe4bba0});
 for(let i=0;i<15;i++){
  const ring=new T.Mesh(new T.TorusGeometry(.305,.03,6,28),cartilage);
  ring.rotation.x=Math.PI/2;ring.position.y=4.23-i*.193;body.add(ring);
 }
 for(const side of [-1,1]){
  const root=point(side*(side<0?.81:1.4),side<0?.17:.33,-.12);
  tube(fork,root,side<0?.26:.225,side<0?2:3);
  const targets=[[1.88,2.68,-.1],[2.82,1.92,-.4],[3.38,.56,.15],[3.38,-.59,-.4],[3.25,-2.45,.25],[2.26,-2.77,-.3],[1.32,-2.1,-.6],[2.45,-.92,1.02],[2.31,.65,-1.45]];
  const upper=point(side*1.74,.85,-.16),lower=point(side*1.79,-.63,-.23);
  for(const node of [upper,lower])tube(root,node,.154,4);
  targets.forEach(([x,y,z],j)=>{
   const start=j<3||j===8?upper:lower,end=point(side*x,y,z),mid=start.clone().lerp(end,.57);
   mid.z+=.16*Math.sin(j);tube(start,mid,.098,4);tube(mid,end,.067,4);
   for(let k=0;k<3;k++){
    const tip=end.clone().add(point(side*(k-1)*.34,j<2?.32:j===2?.09:-.34,.31*Math.cos(k*2+j)));
    tube(end,tip,.039,4);
    for(let t=0;t<5;t++)sacs.push(tip.clone().add(point(.1*Math.cos(t*2.4),.1*Math.sin(t*2.4),.08*Math.cos(t*4))));
    if(k===1)paths.push(new T.CatmullRomCurve3([top,fork,root,start,mid,end,tip],false,'catmullrom',.2));
   }
  });
 }
 const branches=new T.InstancedMesh(new T.CylinderGeometry(.68,1,1,8),materials[4],fine.length);
 const clusters=new T.InstancedMesh(sphere,materials[5],sacs.length);
 body.add(branches,clusters);
 sacs.forEach((v,i)=>{matrix.position.copy(v);matrix.scale.setScalar(.093);matrix.updateMatrix();clusters.setMatrixAt(i,matrix.matrix)});
 const moving=new T.InstancedMesh(sphere,new T.MeshBasicMaterial({transparent:true,depthTest:false,depthWrite:false}),paths.length*2);
 moving.renderOrder=5;body.add(moving);moving.frustumCulled=false;
 let old,width,height;
 draw=(vol,inhale,u)=>{
  const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
  if(w!==width||h!==height){
   width=w;height=h;renderer.setSize(w,h,false);
   camera.top=Math.max(4.65,4.65*h/w);camera.bottom=-camera.top;
   camera.right=camera.top*w/h;camera.left=-camera.right;camera.updateProjectionMatrix();
  }
  if(old!==tight){
   old=tight;
   fine.forEach(([a,b,r],i)=>{
    const radius=r*(tight?.52:1);
    matrix.position.lerpVectors(a,b,.5);matrix.quaternion.setFromUnitVectors(up,b.clone().sub(a).normalize());
    matrix.scale.set(radius,a.distanceTo(b)+.04,radius);matrix.updateMatrix();branches.setMatrixAt(i,matrix.matrix);
   });
   branches.instanceMatrix.needsUpdate=true;
  }
  const colors=[0xe1a98a,0xd78570,0xe6ae93,0xe6ae93,tight?0xe86848:0xd7ab99,0xcd7772];
  materials.forEach((m,i)=>{m.color.set(i===selected?0xffc046:colors[i]);m.emissive.set(i===selected?0xa65505:0x130907)});
  body.scale.set(.958+vol*.058,.947+vol*.053,.93+vol*.08);body.position.y=(1-body.scale.y)*4.3-.27;
  camera.position.setFromSphericalCoords(18,Math.PI/2-tilt,angle);camera.lookAt(0,0,0);
  moving.material.color.set(inhale?0x77fff4:0xffca78);
  matrix.quaternion.identity();
  paths.forEach((path,i)=>{
   for(let j=0;j<2;j++){
    const travel=(u*1.65+j*.5+i*.171)%1;
    matrix.position.copy(path.getPointAt(inhale?travel:1-travel));
    matrix.scale.setScalar(.062*Math.min(1,travel*13,(1-travel)*13));
    matrix.updateMatrix();moving.setMatrixAt(i*2+j,matrix.matrix);
   }
  });
  moving.instanceMatrix.needsUpdate=true;renderer.render(scene,camera);
 };
 el('loading').hidden=true;paintModel();
}
build().catch(()=>{
 canvas.hidden=true;el('loading').textContent='3D rendering is unavailable here. Use the anatomy buttons and waveform to keep practicing.';
 el('drag').hidden=el('side').hidden=el('left').hidden=el('home').hidden=true;
 canvas.parentElement.style.minHeight='180px';
});
})();
