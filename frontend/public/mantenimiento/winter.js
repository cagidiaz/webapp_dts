'use strict';
const byId = id => document.getElementById(id);
const globe = byId('globe');
const pause = byId('pause');
const tau = Math.PI * 2;
const {sin, cos, random, PI} = Math;
const motion = matchMedia('(prefers-reduced-motion: reduce)');
let paused = motion.matches;
let width, height, time = 0, storm = 0, angle = 0, drag = null;

function surface(canvas, w, h, scale = 1) {
  canvas.width = w * scale;
  canvas.height = h * scale;
  const ctx = canvas.getContext('2d');
  ctx.scale(scale, scale);
  return ctx;
}
function gradient(g, colors) {
  colors.forEach((v,i) => g.addColorStop(i/(colors.length-1),v));
  return g;
}
function oval(c,x,y,r,h,fill) {
  c.fillStyle = fill;
  c.beginPath();
  c.ellipse(x,y,r,h,0,0,tau);
  c.fill();
}
function glow(c,x,y,r,color) {
  oval(c,x,y,r,r,gradient(c.createRadialGradient(x,y,0,x,y,r),[color,color.slice(0,7)+'00']));
}
function poly(c,color,...points) {
  c.fillStyle = color;
  c.beginPath();
  for(let i=0;i<points.length;i+=2) c.lineTo(points[i],points[i+1]);
  c.closePath();
  c.fill();
}
function star(c,x,y,r,color) {
  c.save();
  c.translate(x,y);
  c.beginPath();
  for(let i=0;i<10;i++){
    const d = i%2 ? r*.46 : r;
    c.lineTo(d*sin(i*PI/5),-d*cos(i*PI/5));
  }
  c.fillStyle=color;
  c.fill();
  c.restore();
}

// Paint the static mountain ranges once per viewport.
function landscape() {
  const c = surface(byId('land'),width,height);
  for(let i=0;i<width*.8;i++){
    const x=random()*width, y=random()*height*.78;
    oval(c,x,y,random()+.25,.8,'#daffff85');
    if(i%35===0) glow(c,x,y,6,'#acffff88');
  }
  for(let layer=0;layer<4;layer++){
    const color=['#244472','#142d55','#0c2042','#06142e'][layer];
    let noise=0;
    for(let x=0;x<width;x+=2){
      noise=noise*.97+random()*3-1.5;
      const u=x/width;
      const y=height*(.84+layer*.05-.15*Math.abs(2*u-1)+.055*sin(u*13+layer*2)+.022*cos(u*34+layer))+noise;
      c.fillStyle=color;
      c.fillRect(x,y,2,height);
      if(layer>0 && random()<.48){
        const h=(.01+random()**3*.038)*height*layer;
        for(let j=0;j<4;j++){
          const r=h*(.06+j*.028);
          poly(c,color,x,y-h+j*h*.18,x-r,y-h*.51+j*h*.2,x+r,y-h*.51+j*h*.2);
        }
      }
    }
  }
  c.fillStyle=gradient(c.createLinearGradient(0,0,width*.65,0),['#04102a99','#04102a00']);
  c.fillRect(0,0,width,height);
}
function curtains(){
  const c=byId('aurora').getContext('2d');
  c.clearRect(0,0,720,400);
  c.globalCompositeOperation='lighter';
  for(let j=0;j<3;j++){
    for(let x=-80;x<720;x++){
      const u=x/720, t=time*.19+j*.86;
      const y=110+62*sin(u*6+t)+28*sin(12*u-t)+9*sin(u*23+t)+j*35;
      const hue=['#24ffb4','#29ccff','#966aff'][j];
      c.globalAlpha=(.15+.85*u)*(.75+.12*cos(x*.5)+.1*sin(x*.13));
      c.fillStyle=gradient(c.createLinearGradient(0,y-185,0,y+25),
        [hue+'00',hue+'12',hue+'39',hue+'79',hue+'00']);
      c.fillRect(x,y-185,1,210);
    }
  }
}

const village=document.createElement('canvas');
const glass=document.createElement('canvas');
const inside=surface(village,700,700,1.6);
const cover=surface(glass,700,700,1.6);
const scene=surface(globe,700,700,1.6);
function clipBall(c){
  c.beginPath();
  c.arc(350,316,291,0,tau);
  c.clip();
}
const trace=new Path2D('M222 595 Q250 600 292 600 l10 -6 9 6 h13 l7 10 10 -36 10 44 9 -18 h12 q9 -15 19 0 Q440 601 478 595');
function makeGlass(){
  const c=cover;
  c.save();
  clipBall(c);
  oval(c,350,316,291,291,gradient(c.createRadialGradient(350,316,210,350,316,292),
    ['#9bedff00','#a9ecff0a','#bdfaff25','#89dfff55','#ecffffcf']));
  for(const [a,b,r,w,color] of [[3.48,4.76,284,3,'#ffffffcd'],[3.77,4.31,265,14,'#ffffff48'],[3.6,3.7,265,10,'#ffffff36'],[4.95,5.79,280,2,'#eeffff92'],[-.35,.2,270,6,'#ffffff30']]){
    c.beginPath();
    c.arc(350,316,r,a,b);
    c.lineCap='round';
    c.lineWidth=w;
    c.strokeStyle=color;
    c.stroke();
  }
  glow(c,156,104,75,'#e1ffff6a');
  c.restore();
  // Turned pedestal with brass edges and an illuminated ECG inlay.
  oval(c,350,631,280,45,gradient(c.createRadialGradient(350,631,0,350,631,280),['#000818','#040b1e00']));
  function ring(y,r,h,colors){
    const fill=gradient(c.createLinearGradient(350-r,0,350+r,0),colors);
    c.fillStyle=fill;
    c.fillRect(350-r,y,r*2,h);
    oval(c,350,y+h,r,24,fill);
    oval(c,350,y,r,24,fill);
  }
  const brass=['#824823','#ffe496','#af602b','#ffce74','#fff4ba','#ac5e2a'];
  const wood=['#080f20','#284361','#152c47','#0a1a34','#20395b','#081325'];
  ring(611,222,16,wood);
  ring(611,221,6,brass);
  ring(556,206,51,wood);
  ring(551,214,9,brass);
  ring(544,214,8,wood);
  oval(c,350,544,204,21,'#c9e6ff');
  c.strokeStyle='#7dffea';
  c.lineWidth=2.8;
  c.lineJoin='round';
  c.shadowBlur=14;
  c.shadowColor='#36ffde';
  c.stroke(trace);
}
makeGlass();

// Orthographic projection. Positive depth faces the viewer.
function project(x,z){
  return [x*cos(angle)+z*sin(angle), z*cos(angle)-x*sin(angle)];
}
function cabin(c,size,paint){
  const corners=[[-48,-41],[48,-41],[48,41],[-48,41]].map(([x,z])=>project(x,z));
  c.save();
  c.scale(size,size);
  oval(c,6,0,74,14,'#5e83b88a');
  const top = ([x,z],h)=>[x,z*.24-h];
  const ridge=[project(0,-41),project(0,41)];
  for(let i=0;i<4;i++){
    const a=corners[i], b=corners[(i+1)%4];
    if(a[0]<b[0]) continue;
    const gable=i%2===0;
    const tip=[(a[0]+b[0])/2,(a[1]+b[1])/2];
    poly(c,gable?paint:'#592c32',...top(a,0),...top(b,0),...top(b,70),...top(tip,gable?116:70),...top(a,70));
    c.save();
    c.transform((a[0]-b[0])/96,(a[1]-b[1])*.24/96,0,1,tip[0],tip[1]*.24);
    for(let n=-66;n<0;n+=7){
      c.fillStyle='#280e192c';
      c.fillRect(-48,n,96,2);
    }
    if(gable){
      c.fillStyle='#351c25';
      c.fillRect(-11,-43,22,44);
      oval(c,0,-80,9,9,'#ffcb64');
      glow(c,0,-80,22,'#ff9800bb');
    }
    for(const x of [-30,30]){
      c.fillStyle='#482632';
      c.fillRect(x-11,-49,22,31);
      c.fillStyle='#ffea95';
      for(const dx of [-8,1]) for(const y of [-46,-33]) c.fillRect(x+dx,y,7,10);
      glow(c,x,-35,31,'#ffac29a8');
      c.fillStyle='white';
      c.fillRect(x-12,-19,24,4);
    }
    c.restore();
  }
  for(const [a,b] of [[corners[0],corners[3]],[corners[2],corners[1]]]){
    const edge=[a,b].sort((p,q)=>p[1]-q[1]);
    const peak=[...ridge].sort((p,q)=>p[1]-q[1]);
    if(edge[0][1]+edge[1][1]<-24) continue;
    poly(c,'#7596bb',...top(edge[0],65),...top(edge[1],65),...top(peak[1],114),...top(peak[0],114));
    poly(c,'#e4f6ff',...top(edge[0],72),...top(edge[1],72),...top(peak[1],122),...top(peak[0],122));
    for(let n=0;n<=10;n++){
      const x=a[0]+(b[0]-a[0])*n/10;
      const y=(a[1]+(b[1]-a[1])*n/10)*.24-65;
      oval(c,x,y,2,2,'#ffde72');
    }
  }
  const front=ridge[0][1]>0?0:2;
  for(const p of corners.slice(front,front+2)){
    const end=ridge[front/2];
    c.beginPath();
    c.moveTo(...top(p,70));
    c.lineTo(...top(end,119));
    c.strokeStyle='#f6ffff';
    c.lineWidth=8;
    c.stroke();
  }
  c.restore();
}
function pine(c,h,festive){
  c.save();
  c.scale(h/300,h/300);
  oval(c,0,0,97,13,'#6e98bf85');
  c.fillStyle='#52312b';
  c.fillRect(-10,-50,20,50);
  for(let i=0;i<6;i++){
    const w=104-i*13, y=-22-i*37;
    const apex=-300+(5-i)*35;
    const fill=gradient(c.createLinearGradient(-w,0,w,0),['#27767a','#064557','#052842']);
    poly(c,fill,-w,y,0,apex,w,y,0,y+14);
    for(let j=0;j<8;j++){
      const x=(j/4-1)*w;
      const b=y+12-Math.abs(x)*.13;
      const mid=x+w/8;
      const snow=festive?16:31;
      poly(c,festive?'#85cdd8':'#deefff',x,b-5,mid*.63,b-snow-8*cos(j*4),x+w/4,b-6,mid,b);
    }
    if(!festive) continue;
    for(let j=0;j<24;j++){
      const a=j*tau/24+angle;
      if(cos(a)<0) continue;
      const x=sin(a)*w*.94, v=y-4+cos(a)*9+sin(a)*9;
      const color=['#ffce4d','#ff5549','#fff495','#47ffe5'][j%4];
      glow(c,x,v,14,color+'cc');
      oval(c,x,v,3,3,color);
      if(j%4===0) oval(c,x*.76,v-13,6,6,j%8?'#ef3341':'#ffb630');
    }
  }
  if(festive){
    glow(c,0,-301,60,'#ffb227da');
    star(c,0,-301,25,'#ffcf53');
    star(c,0,-301,15,'#fff8c4');
  }
  c.restore();
}
const objects=[
  [0,-15,()=>pine(inside,310,true)],
  [-128,34,()=>cabin(inside,1.08,'#b64737')],
  [135,9,()=>cabin(inside,.97,'#974331')],
  [20,-154,()=>cabin(inside,.8,'#ba5143')],
];
for(const [x,z,h] of [[-196,-38,179],[190,-79,170],[-115,-142,185],[100,-166,204],[-195,79,99],[194,72,109],[-90,144,61],[112,149,75],[-162,-101,108],[168,-129,121]]){
  objects.push([x,z,()=>pine(inside,h,false)]);
}
function drawVillage(){
  const c=inside;
  c.clearRect(0,0,700,700);
  c.save();
  clipBall(c);
  c.fillStyle=gradient(c.createLinearGradient(0,25,0,460),['#071c4bd9','#2077abd9','#a8f4ffd9']);
  c.fillRect(0,0,700,700);
  glow(c,357,210,210,'#5effed99');
  for(let i=0;i<14;i++){
    const x=(i*173+angle*900/tau+7200)%900-100;
    const y=238+62*sin(i*35);
    poly(c,'#659ac866',x-115,421,x,y,x+115,421);
    poly(c,'#d7f4ff99',x-30,y+48,x,y,x+24,y+38,x+3,y+22,x-8,y+39);
  }
  oval(c,350,502,296,117,gradient(c.createLinearGradient(0,390,0,574),['#c4e7ff','#faffff','#86b4e1']));
  const sorted=objects.map(([x,z,draw])=>[...project(x,z),draw]).sort((a,b)=>a[1]-b[1]);
  for(const [x,z,draw] of sorted){
    c.save();
    c.translate(350+x,450+z*.24);
    draw();
    c.restore();
  }
  c.restore();
  globe.setAttribute('aria-valuenow',String(Math.floor(angle*360/tau)));
}

const sled=new Path2D('M-34 -12 Q-21 -10 -10 -4 L-3 -8 Q-3 3 -12 3 H-26 Z M-29 7 H-8 Q-1 7 0 2 M-25 3 V7 M-12 3 V7 M-4 -5 Q6 0 16 -8');
const deer=new Path2D('M6 -6 L13 -5 19 -12 23 -10 18 -9 14 -2 6 -2 Z M18 -12 L14 -17 M16 -14 V-18 M14 -3 L22 1 M8 -3 L1 2');
function sleigh(c){
  const progress=(time%26)/9;
  if(progress>1) return;
  c.save();
  c.translate(-60+progress*(width+120),height*(.18-.09*progress)+7*sin(time*2));
  c.rotate(-.1);
  c.lineWidth=1.6;
  c.strokeStyle=c.fillStyle='#d5fff9';
  c.shadowBlur=6;
  c.shadowColor='#65ffec';
  oval(c,-17,-10,5,6,c.fillStyle);
  c.fill(sled);
  c.stroke(sled);
  for(let i=0;i<2;i++){
    c.translate(i*26,sin(time*6+i)*2);
    c.fill(deer);
    c.stroke(deer);
  }
  glow(c,23,-10,6,'#ff5533');
  c.restore();
}
const flakes=Array.from({length:520},()=>({
  x:random(),y:random(),r:random()**3*2.7+.7,phase:random()*tau
}));
function render(dt){
  const outside=byId('snow').getContext('2d');
  outside.clearRect(0,0,width,height);
  sleigh(outside);
  scene.clearRect(0,0,700,700);
  scene.drawImage(village,0,0,700,700);
  scene.save();
  clipBall(scene);
  flakes.forEach((f,i)=>{
    const inner=i<370;
    const c=inner?scene:outside;
    const intensity=inner?storm:0;
    f.y=(1+f.y+dt*(.036*f.r-intensity*(.28+f.r*.12)))%1;
    f.x=(1+f.x+dt*(.018+intensity*.39)*sin(f.phase+time*1.6))%1;
    const x=f.x*(inner?700:width),y=f.y*(inner?600:height);
    oval(c,x,y,f.r,f.r,inner?'#ffffffcf':'#f3ffff88');
  });
  scene.restore();
  scene.drawImage(glass,0,0,700,700);
  scene.save();
  scene.setLineDash([35,480]);
  scene.lineDashOffset=-time*175;
  scene.strokeStyle='white';
  scene.lineWidth=3;
  scene.shadowBlur=15;
  scene.shadowColor='#65ffec';
  scene.stroke(trace);
  scene.restore();
}
function resize(){
  width=innerWidth;
  height=innerHeight;
  surface(byId('aurora'),720,400);
  surface(byId('snow'),width,height);
  landscape();
  curtains();
  render(0);
}
function rotate(delta){
  angle=((angle+delta)%tau+tau)%tau;
  drawVillage();
  render(0);
}
globe.onpointerdown=e=>{
  globe.setPointerCapture(e.pointerId);
  drag=e.clientX;
};
globe.onpointermove=e=>{
  if(drag===null || !globe.hasPointerCapture(e.pointerId)) return;
  rotate((e.clientX-drag)*5/globe.clientWidth);
  drag=e.clientX;
};
globe.onlostpointercapture=()=>{drag=null};
globe.onkeydown=e=>{
  if(['ArrowLeft','ArrowRight','Home','End'].includes(e.key)){
    e.preventDefault();
    rotate(({ArrowLeft:-PI/12,ArrowRight:PI/12,Home:-angle,End:359.5*tau/360-angle})[e.key]);
  }
};
byId('shake').onclick=()=>{
  if(paused){
    flakes.forEach(f=>{f.x=random();f.y=random()});
    rotate(PI/8);
    return;
  }
  storm=1;
  globe.animate([0,-3,3,-2,2,0].map(deg=>({transform:'rotate('+deg+'deg)'})),{duration:480});
};
let frame, last=0, lastSky=0;
function tick(now){
  if(now-last>=32){
    const dt=Math.min(.06,(now-last)/1000);
    time+=dt;
    last=now;
    storm=Math.max(0,storm-dt*.3);
    if(now-lastSky>95){
      curtains();
      lastSky=now;
    }
    render(dt);
  }
  frame=requestAnimationFrame(tick);
}
function playback(){
  cancelAnimationFrame(frame);
  pause.title=paused?'Reanudar animación':'Pausar animación';
  pause.setAttribute('aria-label',pause.title);
  pause.querySelector('path').setAttribute('d',paused?'M6 3l15 9L6 21z':'M6 4h4v16H6zm8 0h4v16h-4z');
  if(!paused && !document.hidden) frame=requestAnimationFrame(tick);
}
pause.onclick=()=>{paused=!paused;playback()};
motion.onchange=()=>{paused=motion.matches;playback()};
document.addEventListener('visibilitychange',playback);
window.addEventListener('resize',resize);
drawVillage();
resize();
playback();
