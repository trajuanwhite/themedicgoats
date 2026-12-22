// Standalone Cardiac Anatomy Lab, CC BY-SA 4.0. Credits in heart.html.
import * as T from './three.min.js';
const $=id=>document.getElementById(id), group=$('group'), form=document.querySelector('form'), input=form.querySelector('input');
const data=[
 [1,'Right atrium','RA','Receives systemic venous blood through the venae cavae and empties through the tricuspid valve.',-42,'904865'],
 [1,'Right ventricle','RV','Pumps blood through the pulmonary valve into the pulmonary trunk toward the lungs.',-14,'ac515d'],
 [1,'Left atrium','LA','Receives oxygenated blood from the pulmonary veins and empties through the mitral valve.',165,'b76669'],
 [1,'Left ventricle','LV','Pumps oxygenated blood through the aortic valve into the aorta for systemic circulation.',58,'c55d55'],
 [2,'Tricuspid valve','tricuspid|right AV valve|right atrioventricular valve|TV','Between the right atrium and right ventricle. It closes during ventricular contraction to limit backflow into the atrium.',-35,'f7dfbc'],
 [2,'Pulmonary valve','pulmonic|pulmonic valve|pulmonary semilunar valve|pulmonary|pulmonic semilunar valve','At the right ventricular outflow into the pulmonary trunk. It closes during ventricular relaxation.',15,'ffd69e'],
 [2,'Mitral valve','mitral|bicuspid|bicuspid valve|left AV valve|left atrioventricular valve|MV','Between the left atrium and left ventricle. It closes during ventricular contraction to limit backflow into the atrium.',130,'ffe2ca'],
 [2,'Aortic valve','aortic|aortic semilunar valve|AV','Between the left ventricle and ascending aorta. It closes during ventricular relaxation to prevent blood returning from the aorta.',-48,'fff1cd'],
 [3,'Left main coronary artery','LM|LMCA|LCA|left coronary artery|left main|left main coronary','This short vessel arises from the aorta and typically divides into the LAD and circumflex arteries.',80,'ffb375'],
 [3,'Left anterior descending artery','LAD|left anterior descending|anterior interventricular artery|LAD artery','Runs in the anterior interventricular groove. Its branches supply the anterior wall and much of the interventricular septum.',24,'ff9a62'],
 [3,'Left circumflex artery','LCx|Cx|circumflex|left circumflex|circumflex artery|LCx artery','Follows the left atrioventricular groove and supplies much of the lateral left ventricular wall.',108,'ff9462'],
 [3,'Right coronary artery','RCA|right coronary|RCA artery','Follows the right atrioventricular groove. It often gives rise to the posterior descending artery in a right-dominant heart.',-55,'ff955d'],
 [4,'Aorta','ascending aorta|aortic arch','The ascending aorta and arch carry oxygenated blood from the left ventricle toward the systemic circulation.',-32,'eb7667'],
 [4,'Superior vena cava','SVC','Returns blood from the head, neck, upper limbs and upper torso to the right atrium.',-65,'6f91bd'],
 [4,'Inferior vena cava','IVC','Returns venous blood from below the diaphragm to the right atrium.',-115,'658abb'],
 [4,'Pulmonary trunk','main pulmonary artery|MPA|pulmonary artery','Carries blood from the right ventricle and divides into the right and left pulmonary arteries.',26,'809fd0'],
 [4,'Right pulmonary artery','RPA','Runs behind the ascending aorta and superior vena cava toward the right lung.',-145,'7995c2'],
 [4,'Left pulmonary artery','LPA','Carries oxygen-poor blood from the pulmonary trunk toward the left lung.',123,'7995c2'],
 [4,'Pulmonary veins','pulmonary vein|PVs','These vessels return oxygenated blood from the lungs to the left atrium. Four openings are typical.',180,'e48475']
].map(([g,name,aliases,info,angle,color],i)=>({g,name,aliases,info,angle,color,i,box:new T.Box3()}));
const key=n=>{
 const match=data.find(d=>d.name===n);
 if(match)return match.i;
 if(n.includes('papillary'))return -1;
 if(n.includes('right atrioventricular'))return 4;
 if(n.includes('pulmonary valve'))return 5;
 if(n.includes('left atrioventricular'))return 6;
 if(n.includes('coronary leaflet'))return 7;
 if(n.includes('pulmonary vein'))return 18;
 if(n.startsWith('Inferior vena cava'))return 14;
 return {'Left coronary artery':8,'Anterior interventricular artery':9,'Circumflex artery of heart':10,'Ascending aorta':12,'Aortic arch':12,'Bifurcation of pulmonary trunk':15}[n];
};
const stage=$('stage'),scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,1,1300),parts=[];
let renderer,selected=null,playing=false,solo=false,xray=false,solved=false;
const view={a:0,b:.13,size:229,target:new T.Vector3(22,1301,20)};
let raf,anim;
function paint(){
 if(!renderer)return;
 const w=stage.clientWidth,h=stage.clientHeight,k=view.size/2;
 camera.left=-k*Math.max(1,w/h);camera.right=-camera.left;
 camera.top=k*Math.max(1,h/w);camera.bottom=-camera.top;
 camera.position.setFromSphericalCoords(600,Math.PI/2-view.b,view.a).add(view.target);
 camera.lookAt(view.target);camera.updateProjectionMatrix();renderer.render(scene,camera);
}
function frame(){
 cancelAnimationFrame(raf);
 const d=selected, start=performance.now(),from={...view,target:view.target.clone()};
 const to=d?d.box.getCenter(new T.Vector3()):new T.Vector3(22,1301,20);
 const size=d?Math.max(82,d.box.getSize(new T.Vector3()).length()*1.22, d.g===2?120:140):229;
 const delta=(d?d.angle*Math.PI/180:0)-view.a,angle=Math.atan2(Math.sin(delta),Math.cos(delta));
 const tilt=d?.g===2 ? .86 : d?.i===14 ? -.3 : .13;
 function tick(now){
  const t=matchMedia('(prefers-reduced-motion: reduce)').matches?1:Math.min(1,(now-start)/490),u=t*t*(3-2*t);
  view.a=from.a+angle*u;view.b=from.b+(tilt-from.b)*u;view.size=from.size+(size-from.size)*u;view.target.lerpVectors(from.target,to,u);paint();
  if(t<1)raf=requestAnimationFrame(tick);
 }
 tick(start);
}
function style(){
 const g=group.selectedIndex;
 for(const m of parts){
  const d=m.userData.d,hot=selected&&d===selected,other=selected?!hot:g&&d?.g!==g;
  m.visible=!solo||!!hot;
  const mat=m.material;
  mat.color.set(hot?(solved?'#52e69b':'#38bbff'):other&&selected?'#bea8a0':'#'+(d?.color||'aa6254'));
  mat.emissive.set(hot?(solved?0x00804b:0x0645a2):0);
  mat.opacity=hot?1:other?(xray ? .035 : selected?.g===2 ? .09 : .15):xray&&d?.g===1 ? .19 : 1;
  mat.transparent=mat.opacity<1;mat.depthWrite=!mat.transparent;
  mat.side=mat.transparent?T.FrontSide:T.DoubleSide;
  mat.needsUpdate=true;
 }
 $('solo').disabled=!selected;$('solo').setAttribute('aria-pressed',solo);$('xray').setAttribute('aria-pressed',xray);
 paint();
}
function choices(){return data.filter(d=>!group.selectedIndex||group.selectedIndex===d.g)}
function choose(d){
 selected=d;solved=false;if(!d)solo=false;
 style();frame();
 if(playing)return;
 $('tag').textContent=d?group.options[d.g].text:'Interactive atlas';
 $('name').textContent=d?.name||'Explore the heart';
 $('info').textContent=d?.info||'Tap the heart or choose a structure below. Use Transparent to see inside.';
 for(const b of $('list').querySelectorAll('button'))b.setAttribute('aria-pressed',+b.value===d?.i);
}
function showModel(){
 if(matchMedia('(max-width:790px)').matches&&stage.getBoundingClientRect().top<0)stage.scrollIntoView({block:'start'});
}
function study(){
 const list=$('list');list.replaceChildren();list.className=group.selectedIndex?'':'all';
 let g=0;
 for(const d of choices()){
  if(!group.selectedIndex&&g!==d.g){g=d.g;const title=document.createElement('strong');title.textContent=group.options[g].text;list.append(title)}
  const b=document.createElement('button');b.textContent=d.name;b.value=d.i;b.onclick=()=>{choose(d);showModel()};list.append(b);
 }
 choose(null);
}
function move(a=0,b=0,s=1){
 cancelAnimationFrame(raf);view.a+=a;view.b=T.MathUtils.clamp(view.b+b,-1.48,1.48);view.size=T.MathUtils.clamp(view.size*s,35,400);paint();
}
$('left').onclick=()=>move(-.45);$('right').onclick=()=>move(.45);$('plus').onclick=()=>move(0,0,.8);$('minus').onclick=()=>move(0,0,1.25);
$('reset').onclick=()=>{solo=xray=false;choose(playing?selected:null)};
$('xray').onclick=()=>{xray=!xray;solo=false;style()};
$('solo').onclick=()=>{solo=!solo;style()};
function gestures(c){
 const pointers=new Map(),distance=()=>{let [a,b]=pointers.values();return Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)};
 let tap;
 c.onpointerdown=e=>{c.setPointerCapture(e.pointerId);pointers.set(e.pointerId,e);tap=pointers.size===1?e:null};
 c.onpointermove=e=>{
  const p=pointers.get(e.pointerId);if(!p)return;
  if(tap&&Math.hypot(tap.clientX-e.clientX,tap.clientY-e.clientY)>5)tap=null;
  if(pointers.size===2){const before=distance();pointers.set(e.pointerId,e);move(0,0,(before||1)/(distance()||1))}
  else if(!tap){move((p.clientX-e.clientX)*.011,(e.clientY-p.clientY)*.009);pointers.set(e.pointerId,e)}
 };
 c.onpointercancel=e=>{tap=null;pointers.delete(e.pointerId)};
 c.onpointerup=e=>{
  pointers.delete(e.pointerId);if(!tap||playing)return;tap=null;
  const r=c.getBoundingClientRect(),ray=new T.Raycaster();
  ray.setFromCamera(new T.Vector2(2*(e.clientX-r.left)/r.width-1,1-2*(e.clientY-r.top)/r.height),camera);
  const hits=ray.intersectObjects(parts.filter(m=>m.visible&&m.userData.d&&(!group.selectedIndex||m.userData.d.g===group.selectedIndex)));
  const hit=(xray&&hits.find(h=>h.object.userData.d.g===2))||hits[0];
  choose(hit?.object.userData.d||null);
 };
 c.addEventListener('wheel',e=>{e.preventDefault();move(0,0,Math.exp(T.MathUtils.clamp(e.deltaY,-100,100)*.002))},{passive:false});
}
let deck,index,correct,streak,seconds,clock,answered,misses;
const norm=s=>s.toLowerCase().replace(/[^a-z0-9]/g,'');
function stats(){
 $('stats').textContent='Question '+(index+1)+' / '+deck.length+' · '+correct+' correct · '+streak+' streak · '+Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
}
function ask(){
 answered=false;solo=xray=false;choose(deck[index]);stats();showModel();
 $('feedback').replaceChildren();form.hidden=$('skip').hidden=false;$('next').hidden=true;
 $('prompt').textContent='What’s highlighted in blue?';input.value='';
 if(matchMedia('(pointer:fine)').matches)input.focus({preventScroll:true});
}
function begin(pool){
 deck=pool.slice();for(let i=deck.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[deck[i],deck[j]]=[deck[j],deck[i]]}
 index=correct=streak=seconds=0;misses=[];clearInterval(clock);
 const start=Date.now();clock=setInterval(()=>{seconds=Math.floor((Date.now()-start)/1000);stats()},1000);ask();
}
function answer(skip){
 if(answered||!selected)return;
 if(!skip&&!input.value.trim())return;
 answered=true;
 const ok=!skip&&[selected.name,...selected.aliases.split('|')].some(a=>norm(a)===norm(input.value));
 if(ok){solved=true;style();correct++;streak++}else{streak=0;misses.push(selected)}
 stats();form.hidden=$('skip').hidden=true;
 $('prompt').textContent=ok?'Correct!':skip?'Answer revealed':'Review this one';
 const title=document.createElement('b'),p=document.createElement('p');title.style.color=ok?'#97eac3':'#ffca9c';title.textContent=selected.name;p.textContent=selected.info;$('feedback').replaceChildren(title,p);
 const last=index===deck.length-1;if(last)clearInterval(clock);
 $('next').hidden=false;$('next').textContent=last?'See results':'Next →';$('next').onclick=()=>{if(!last){index++;ask();return}
  choose(null);$('stats').textContent=seconds+' seconds · '+Math.round(correct/deck.length*100)+'% accuracy';
  $('prompt').textContent=correct+' of '+deck.length+' correct';
  $('feedback').textContent=misses.length?'Review '+misses.map(d=>d.name).join(', ')+'.':'All structures identified.';
  $('next').textContent=misses.length?'Retry missed':'Play again';$('next').onclick=()=>begin(misses.length?misses:choices());
 };
 $('next').focus({preventScroll:true});
}
form.onsubmit=e=>{e.preventDefault();answer(false)};$('skip').onclick=()=>answer(true);
function mode(play){
 clearInterval(clock);playing=play;solo=xray=false;
 document.body.classList.toggle('play',play);
 $('explore').setAttribute('aria-pressed',!play);$('identify').setAttribute('aria-pressed',play);
 $('study').hidden=play;$('quiz').hidden=!play;
 if(play)begin(choices());else study();
}
$('identify').disabled=true;$('identify').onclick=()=>mode(true);$('explore').onclick=()=>mode(false);group.onchange=()=>mode(playing);
study();
async function init(){
 const response=await fetch('/cardiac/heart.bin');if(!response.ok)throw Error('Model unavailable');
 const buffer=await response.arrayBuffer(),v=new DataView(buffer);
 // Each mesh has a 60-byte name, two LE uint32 counts, XYZ in tenths of a mm and triangle indices.
 for(let offset=0;offset<buffer.byteLength;){
  const n=new TextDecoder().decode(new Uint8Array(buffer,offset,60)).split('\0')[0],d=data[key(n)];
  const count=v.getUint32(offset+60,true),len=v.getUint32(offset+64,true);offset+=68;
  const pos=new Int16Array(buffer,offset,count*3);offset+=count*6;
  const xyz=new Float32Array(pos.length);
  for(let j=0;j<pos.length;j+=3){xyz[j]=pos[j]/10;xyz[j+1]=pos[j+2]/10;xyz[j+2]=-pos[j+1]/10}
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(xyz,3));geo.setIndex(new T.BufferAttribute(new Uint16Array(buffer,offset,len),1));offset+=len*2;
  geo.computeVertexNormals();geo.computeBoundingBox();d?.box.union(geo.boundingBox);
  const mesh=new T.Mesh(geo,new T.MeshStandardMaterial({roughness:.53}));mesh.userData.d=d;parts.push(mesh);scene.add(mesh);
 }
 if(data.some(d=>d.box.isEmpty()))throw Error('Incomplete heart');
 renderer=new T.WebGLRenderer({alpha:true,antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,2));
 stage.prepend(renderer.domElement);gestures(renderer.domElement);
 scene.add(new T.HemisphereLight(0xfff5ed,0xe6c1bd,1.13));
 for(const [x,y,z,k,color] of [[-3,5,4,2.25,0xffedde],[2,3,-4,2.5,0xffd1a9],[5,-1,2,.85,0xb3dcff]]){
  const l=new T.DirectionalLight(color,k);l.position.set(x,y,z);scene.add(l)
 }
 new ResizeObserver(()=>{renderer.setSize(stage.clientWidth,stage.clientHeight,false);paint()}).observe(stage);
 $('loading').hidden=true;$('identify').disabled=false;style();frame();
}
init().catch(e=>{console.error(e);$('loading').textContent='3D unavailable. Reload in a browser with WebGL 2 enabled. The study notes are still available.'});
