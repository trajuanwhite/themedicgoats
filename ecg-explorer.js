// Adapted 3D viewer under CC BY-SA 4.0. See credits below.
(()=>{
'use strict';
const $=id=>document.getElementById(id), ref=window.MedicECGReference;
if(!ref)return;
const host=$('reference-ecg'), study=document.createElement('section');
study.id='lead-study';
study.hidden=true;
study.setAttribute('aria-label','Lead explorer');
study.innerHTML=`
<div class="study-grid">
 <div class="study-heart">
  <div class="study-bar"><strong>3D lead view</strong><button id="study-reset" type="button">Reset view</button></div>
  <canvas id="study-model" tabindex="0" aria-label="Rotate heart by dragging or using arrow keys"></canvas>
  <div><small id="study-plane"></small><h3 id="study-wall"></h3><p id="study-related"></p>
  <p id="study-guide">Gold shows the side facing the lead. Drag to rotate.</p></div>
 </div>
 <div class="study-tools">
  <div class="study-bar"><strong><select id="study-lead" aria-label="Magnified lead"></select></strong>
   <button type="button" data-mag="1" aria-pressed="true">1×</button>
   <button type="button" data-mag="2" aria-pressed="false">2×</button>
   <button type="button" data-mag="4" aria-pressed="false">4×</button>
  </div>
  <div class="study-paper"><canvas id="study-wave" tabindex="0" aria-label="Magnified ECG. Place two calipers with taps or Enter. Use arrows to move and space to switch markers."></canvas></div>
  <label class="study-time"><span id="study-window"></span><input id="study-pan" type="range" min="0" value="0" aria-label="Start of tracing window"></label>
  <div class="study-bar study-read"><strong>Calipers</strong><output id="study-value" aria-live="polite"></output><button type="button" id="study-clear">Clear</button></div>
  <p>Tap two points on the trace, then drag either marker. ΔV is B minus A. Zoom stretches time only. Grid spacing is 40 ms horizontally and 0.1 mV vertically.</p>
 </div>
</div>
<details><summary>How to read this view &amp; model credits</summary>
<p>The shading illustrates an approximate viewing direction on a generic heart. It cannot locate an injury or identify a blocked artery. V1 and V2 are traditionally grouped as septal views. The internal septum is hidden from this surface view. <a href="https://www.ncbi.nlm.nih.gov/books/NBK594493/">Lead groups</a></p>
<p>Calipers snap to recorded samples. For a voltage difference, place A on your reference baseline and B on the point of interest. Use Enter to place a marker, Space to switch and arrow keys to adjust. <span id="study-resolution"></span></p>
<p>BodyParts3D / The Database Center for Life Science, Z-Anatomy by Kousaku Okubo and Gauthier Kervyn. Adapted <a href="/cardiac/heart.bin">heart</a> and <a href="/ecg-explorer.js">viewer</a> under <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a> · <a href="/cardiac/three-license.txt">Three.js</a></p></details>`;
$('clinical-twelve-lead').insertBefore(study,document.querySelector('#clinical-twelve-lead .rhythm-section'));
// Positive axes in patient-left, superior, anterior coordinates.
const axes={I:[1,0,0],II:[.5,-.866,0],III:[-.5,-.866,0],aVR:[-.866,.5,0],aVL:[.866,.5,0],aVF:[0,-1,0],
 V1:[-.45,0,1],V2:[.05,0,1],V3:[.4,0,1],V4:[.75,0,1],V5:[1,0,.55],V6:[1,0,.08]};
const groups={'Inferior':['II','III','aVF'],'Lateral':['I','aVL','V5','V6'],'Septal':['V1','V2'],'Anterior':['V3','V4'],'Right shoulder':['aVR']};
const select=$('study-lead'),wave=$('study-wave'),pan=$('study-pan'),ctx=wave.getContext('2d');
const buttons=[...$('reference-leads').querySelectorAll('button')];
for(const l of Object.keys(axes))select.add(new Option('Lead '+l,l));
select.onchange=()=>buttons.find(b=>b.querySelector('strong').textContent==='Lead '+select.value)?.click();
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
let rec,lead,arr,peak,mag=1,start=0,span,marks=[],active=0,drag=null,w,h,scale,model,loading=false;
function refresh(){
 rec=ref.getRecording();if(!rec)return;
 study.hidden=false;lead=ref.getRhythmLead();select.value=lead;arr=rec.waveforms[lead];peak=arr.reduce((m,v)=>Math.max(m,Math.abs(v)),0);
 marks=[];active=0;drag=null;
 const [name,group]=Object.entries(groups).find(([,ls])=>ls.includes(lead));
 $('study-plane').textContent=lead+' · '+(lead.startsWith('V')?'Horizontal':'Frontal')+' plane';
 $('study-wall').textContent=name+' view';
 $('study-related').textContent=group.length===1?'Looks from the right shoulder.':'Compare with '+group.filter(l=>l!==lead).join(', ')+'.';
 $('study-resolution').textContent='Sample spacing: '+Number((1000/rec.hz).toFixed(2))+' ms.';
 draw();model?.reset();if(!loading){loading=true;initHeart().catch(()=>{
 $('study-model').hidden=true;$('study-model').style.display='none';$('study-reset').hidden=true;
 $('study-guide').textContent='3D unavailable. Lead groups and calipers remain available.';
 });}
}
host.addEventListener('ecg-recording-selected',e=>{start=0;if(!e.detail.monitor)refresh();else study.hidden=true});
host.addEventListener('ecg-rhythm-lead-change',refresh);
if(ref.getRecording()&&!$('clinical-twelve-lead').hidden)refresh();
function draw(){
 if(!arr||study.hidden)return;
 w=wave.parentElement.clientWidth;if(!w)return;
 span=Math.min(arr.length,Math.round(rec.hz*2/mag));
 start=clamp(Math.round(start),0,arr.length-span);
 pan.max=arr.length-span;pan.value=start;pan.disabled=pan.max==0;
 const time=n=>(n/rec.hz).toFixed(2);
 $('study-window').textContent=time(start)+' – '+time(start+span)+' s';
 pan.setAttribute('aria-valuetext',time(start)+' seconds');
 // Zoom time independently. Fit voltage to the full lead for consistent gain while panning.
 const dx=w/span,box=Math.min(12,w/50,15/Math.max(1,peak));
 scale=box*10;

 h=Math.ceil(Math.max(210,2*peak*scale+42));
 wave.parentElement.style.maxHeight='380px';
 const d=Math.min(devicePixelRatio,2);
 wave.width=w*d;wave.height=h*d;wave.style.width=w+'px';wave.style.height=h+'px';
 ctx.setTransform(d,0,0,d,0,0);
 const X=i=>(i-start)*dx, Y=i=>h/2-arr[i]*scale;
 for(let axis=0;axis<2;axis++){
  const step=axis?box:dx*rec.hz*.04,origin=axis?h/2:-start*dx;
  for(let j=Math.ceil(-origin/step);j*step+origin<=(axis?h:w);j++){
   const p=j*step+origin;ctx.strokeStyle=j%5?'#f3dada':'#dfa7a7';ctx.lineWidth=j%5?.6:1;
   ctx.beginPath();ctx.moveTo(axis?0:p,axis?p:0);ctx.lineTo(axis?w:p,axis?p:h);ctx.stroke();
  }
 }
 ctx.strokeStyle='#512d2a';ctx.lineWidth=1.65;ctx.lineJoin='round';ctx.beginPath();
 for(let i=start;i<start+span;i++)ctx.lineTo(X(i),Y(i));ctx.stroke();
 marks.forEach((i,k)=>{
  if(i<start||i>=start+span)return;
  const x=X(i),y=Y(i);ctx.strokeStyle=ctx.fillStyle=k?'#a45212':'#006d70';
  ctx.lineWidth=active===k?2:1;ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,h);ctx.stroke();
  ctx.beginPath();ctx.arc(x,y,5,0,Math.PI*2);ctx.fill();
  const left=clamp(x-11,0,w-22),top=k?h-23:0;
  ctx.fillRect(left,top,22,23);ctx.fillStyle='white';ctx.font='bold 13px sans-serif';ctx.fillText('AB'[k],left+6,top+16);
 });
 const [a,b]=marks;
 const outside=marks.map((i,k)=>i<start?'← '+'AB'[k]:i>=start+span?'AB'[k]+' →':'').filter(Boolean);
 $('study-value').textContent=b!==undefined?Number((Math.abs(b-a)*1000/rec.hz).toFixed(2))+' ms · ΔV '+(arr[b]-arr[a]).toFixed(3)+' mV':a!==undefined?'Place B':'Place A';
 if(outside.length)$('study-value').textContent+=' · '+outside.join(' ');
}
new ResizeObserver(draw).observe(wave.parentElement);
pan.oninput=()=>{start=Number(pan.value);draw()};
study.querySelectorAll('[data-mag]').forEach(btn=>btn.onclick=()=>{
 const center=marks[active]??(start+span/2);
 mag=Number(btn.dataset.mag);start=center-rec.hz/mag;
 study.querySelectorAll('[data-mag]').forEach(b=>b.setAttribute('aria-pressed',String(b===btn)));draw();
});
$('study-clear').onclick=()=>{marks=[];active=0;draw()};
const sample=e=>start+clamp(Math.round((e.clientX-wave.getBoundingClientRect().left)*span/w),0,span-1);
wave.onpointerdown=e=>{
 if(!e.isPrimary)return;
 const i=sample(e);active=marks.length<2?marks.length:Number(Math.abs(i-marks[1])<Math.abs(i-marks[0]));
 drag=e.pointerId;wave.setPointerCapture(drag);marks[active]=i;draw();
};
wave.onpointermove=e=>{if(drag===e.pointerId){marks[active]=sample(e);draw()}};
wave.onlostpointercapture=wave.onpointercancel=()=>drag=null;
wave.onkeydown=e=>{
 if(!['Enter',' ','ArrowLeft','ArrowRight'].includes(e.key))return;
 e.preventDefault();
 if(e.key==='Enter'&&marks.length<2){active=marks.length;marks.push(start+Math.floor(span*(active?.65:.35)))}
 if(e.key===' '&&marks.length===2)active=1-active;
 if(e.key.startsWith('Arrow')&&marks.length)marks[active]=clamp(marks[active]+(e.key==='ArrowRight'?1:-1),start,start+span-1);
 draw();
};
async function initHeart(){
 const canvas=$('study-model'),T=await import('/cardiac/three.min.js');
 const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true});
 renderer.setPixelRatio(Math.min(devicePixelRatio,2));
 const res=await fetch('/cardiac/heart.bin');if(!res.ok)throw Error('Model unavailable');
 const buf=await res.arrayBuffer(),v=new DataView(buf),scene=new T.Scene();
 const camera=new T.OrthographicCamera(-110,110,110,-110,1,1000),areas=[];
 for(let off=0;off<buf.byteLength;){
  const n=new TextDecoder().decode(new Uint8Array(buf,off,60)).split('\0')[0],count=v.getUint32(off+60,true),len=v.getUint32(off+64,true);off+=68;
  const pos=new Int16Array(buf,off,count*3);off+=count*6;
  const index=new Uint16Array(buf,off,len);off+=len*2;
  if(/papillary|leaflet/.test(n))continue;
  const xyz=new Float32Array(pos.length);
  for(let i=0;i<pos.length;i+=3){xyz[i]=pos[i]/10-22;xyz[i+1]=pos[i+2]/10-1306;xyz[i+2]=-pos[i+1]/10-22}
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(xyz,3));geo.setIndex(new T.BufferAttribute(index,1));geo.computeVertexNormals();
  const wall=/ventricle|atrium/.test(n);
  const color=wall?0xffffff:/vena cava|pulmonary artery|[Pp]ulmonary trunk/.test(n)?0x69a8ae:0xe88065;
  if(wall){
   const colors=new T.BufferAttribute(new Float32Array(xyz.length),3);
   geo.setAttribute('color',colors);areas.push({xyz,colors});
  }
  scene.add(new T.Mesh(geo,new T.MeshStandardMaterial({color,vertexColors:wall,roughness:.6,side:T.DoubleSide})));
 }
 scene.add(new T.HemisphereLight(0xfff3ea,0xd2adb7,1.3));
 for(const [x,y,z,k] of [[-4,5,4,2.3],[4,2,-4,2],[4,-2,2,1]]){
  const light=new T.DirectionalLight(0xffeee5,k);light.position.set(x,y,z);scene.add(light);
 }
 let angle=0,tilt=0,grab;
 function paint(){
  const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
  renderer.setSize(w,h,false);
  camera.top=Math.max(103,105*h/w);camera.bottom=-camera.top;
  camera.right=camera.top*w/h;camera.left=-camera.right;camera.updateProjectionMatrix();
  camera.position.setFromSphericalCoords(450,Math.PI/2-tilt,angle);camera.lookAt(0,0,0);renderer.render(scene,camera);
 }
 function reset(){
  const axis=new T.Vector3(...axes[lead]).normalize();
  angle=Math.atan2(axis.x,axis.z||.001)*.68;tilt=Math.asin(axis.y)*.65;
  const gold=new T.Color(0xffc147),base=new T.Color(0xb93c37),paintColor=new T.Color();
  for(const {xyz,colors} of areas){
   for(let i=0;i<xyz.length;i+=3){
    const x=xyz[i],y=xyz[i+1]+14,z=xyz[i+2];
    const facing=(axis.x*x+axis.y*y+axis.z*z)/Math.max(1,Math.hypot(x,y,z));
    paintColor.copy(base).lerp(gold,T.MathUtils.smoothstep(facing,.53,.89));
    colors.setXYZ(i/3,paintColor.r,paintColor.g,paintColor.b);
   }
   colors.needsUpdate=true;
  }
  paint();
 }
 model={reset};$('study-reset').onclick=reset;
 canvas.onpointerdown=e=>{grab=e;canvas.setPointerCapture(e.pointerId)};
 canvas.onpointermove=e=>{
  if(!grab)return;
  angle+=(grab.clientX-e.clientX)*.015;tilt=clamp(tilt+(e.clientY-grab.clientY)*.012,-1.45,1.45);grab=e;paint();
 };
 canvas.onlostpointercapture=canvas.onpointercancel=()=>grab=null;
 canvas.onkeydown=e=>{
  if(!e.key.startsWith('Arrow'))return;
  e.preventDefault();angle+=e.key==='ArrowRight'?.25:e.key==='ArrowLeft'?-.25:0;
  tilt=clamp(tilt+(e.key==='ArrowUp'?.2:e.key==='ArrowDown'?-.2:0),-1.45,1.45);paint();
 };
 new ResizeObserver(paint).observe(canvas);reset();
}
})();
