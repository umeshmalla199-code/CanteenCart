// Scroll-driven original photography, simulated volumetric smoke and layered depth.
const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));
const smooth=(a,b,x)=>{const n=clamp((x-a)/(b-a));return n*n*(3-2*n)};
const on=()=>document.documentElement.classList.contains('cc-motion-on');
let journey, scene, progress=0, target=0, mouseX=0, mouseY=0, raf=0, grainFX;
export function setupJourney(page){
  const h=document.querySelector('.cinema-hero');
  if(!h){journey=null;scene=null;return}
  if(h.closest('.cc-journey'))return;
  const food=page==='food';
  const w=document.createElement('div');w.className='cc-journey'+(food?'':' cc-market-journey');h.before(w);w.append(h);journey=w;scene=h;
  h.classList.add('cc-film-stage');
  if(!food){
    // One market photograph; no second layer, crossfade, or mobile zoom swap.
    h.classList.add('cc-market-stage');
    h.insertAdjacentHTML('afterbegin','<div class="cc-shot cc-shot-a"></div><div class="cc-film-vignette"></div><div class="cc-frame"><i></i><i></i><i></i><i></i></div>');
    h.querySelector('.cc-shot-a').style.backgroundImage='url(/scenes/market.webp)';
    grainFX=null;target=progress=0;return;
  }
  h.insertAdjacentHTML('afterbegin','<div class="cc-shot cc-shot-a"><div class="cc-light"></div></div><div class="cc-shot cc-shot-b"><div class="cc-light"></div></div><div class="cc-color-atmosphere"></div><div class="cc-film-vignette"></div><div class="cc-frame"><i></i><i></i><i></i><i></i></div>');
  h.querySelector('.cinema-copy').insertAdjacentHTML('afterend','<div class="cc-chapter" aria-hidden="true"><p class="cc-chapter-kicker">'+(food?'FRESHLY PREPARED':'THE FREEZER')+'</p><h2>'+(food?'Made when<br><em>you order.</em>':'A colder kind<br><em>of break.</em>')+'</h2><p class="cc-chapter-desc">'+(food?'Real food. Live preparation times. Arrive when it is ready.':'Cold drinks, ice creams and chilled favourites, waiting for pickup.')+'</p></div>');
  h.insertAdjacentHTML('beforeend','<div class="cc-film-controls"><div class="cc-film-track"><span></span></div><span class="cc-chapter-count">01 / 02</span><button type="button" class="cc-skip" data-act="'+(food?'scroll-menu':'scroll-products')+'">Skip to menu <span>↘</span></button></div>');
  h.querySelector('.cc-shot-a').style.backgroundImage='url(/scenes/feast.webp)';
  h.querySelector('.cc-shot-b').style.backgroundImage='url(/scenes/'+(food?'frost':'frost')+'.webp)';
  if(food){h.querySelector('.cc-shot-b').style.backgroundImage='url(/scenes/feast.webp)';h.querySelector('.cc-shot-b').classList.add('cc-warm-close')}
  grainFX=makeGrainField(h,food);target=progress=0;update();if(!raf)raf=requestAnimationFrame(frame);
}
function update(){
  if(!journey||!scene||scene.classList.contains('cc-market-stage'))return;
  const r=scene.getBoundingClientRect(),header=document.querySelector('.header')?.getBoundingClientRect().height||0;
  target=on()?clamp((header-r.top)/Math.max(1,r.height*.82)):0;
}
addEventListener('scroll',update,{passive:true});addEventListener('resize',update,{passive:true});
document.addEventListener('pointermove',e=>{if(e.pointerType!=='touch'){mouseX=(e.clientX/innerWidth-.5);mouseY=(e.clientY/innerHeight-.5)}},{passive:true});
function frame(t){
  raf=0;if(!scene?.isConnected){scene=null;journey=null;return}
  progress+=(target-progress)*.13;
  const p=on()?progress:0,k=smooth(.36,.90,p),out=smooth(.18,.54,p),incoming=smooth(.50,.90,p);
  scene.style.setProperty('--color-shift',String(p));
  scene.style.setProperty('--grain-travel',String(smooth(.02,.58,p)));
  if(grainFX)grainFX(t,p,k);
  scene.style.setProperty('--film-a',String(1-k));scene.style.setProperty('--film-b',String(smooth(.32,.56,p)));scene.style.setProperty('--film-iris',(smooth(.35,.94,p)*155)+'%');scene.style.setProperty('--film-sweep',(-120+k*240)+'%');
  scene.style.setProperty('--film-out',String(1-out));scene.style.setProperty('--film-in',String(incoming));
  scene.style.setProperty('--film-zoom',String(1.03+p*.62));scene.style.setProperty('--film-close',String(1.45-k*.39));
  scene.style.setProperty('--film-x',(mouseX*18+p*-35)+'px');scene.style.setProperty('--film-y',(mouseY*14-p*40)+'px');
  scene.style.setProperty('--film-lift',(-p*90)+'px');
  const ctr=scene.querySelector('.cc-film-track span');if(ctr)ctr.style.transform='scaleX('+(.05+p*.95)+')';
  const counter=scene.querySelector('.cc-chapter-count');if(counter)counter.textContent=k>.5?'02 / 02':'01 / 02';
  const copy=scene.querySelector('.cinema-copy');if(copy){copy.style.pointerEvents='';copy.querySelectorAll('button').forEach(b=>b.tabIndex=0)}
  raf=requestAnimationFrame(frame)
}

// Magnetic hero controls and a wipe on client-side page navigation.
let mag=null;
document.addEventListener('pointermove',e=>{
  if(e.pointerType==='touch'||!on())return;
  const b=e.target.closest('.cc-film-stage button');
  if(mag&&mag!==b){mag.style.removeProperty('--cc-mag-x');mag.style.removeProperty('--cc-mag-y')}
  mag=b;if(!b)return;const r=b.getBoundingClientRect();b.style.setProperty('--cc-mag-x',clamp((e.clientX-r.x-r.width/2)*.12,-9,9)+'px');b.style.setProperty('--cc-mag-y',clamp((e.clientY-r.y-r.height/2)*.15,-7,7)+'px')
},{passive:true});
const wipe=document.createElement('div');wipe.className='cc-route-wipe';wipe.setAttribute('aria-hidden','true');document.body.append(wipe);
document.addEventListener('click',e=>{const b=e.target.closest('[data-act="view"]');if(!b||!on()||b.classList.contains('selected'))return;wipe.classList.remove('run');void wipe.offsetWidth;wipe.classList.add('run')},true);

// Real-time projected grains. Each grain is a shaded, tapered 3D-looking
// ellipsoid, with its own orbit, depth, spin, and ballistic scroll trajectory.
function makeGrainField(hero,food){
 const canvas=document.createElement('canvas');canvas.className='cc-grain-field';canvas.setAttribute('aria-hidden','true');hero.append(canvas);
 const ctx=canvas.getContext('2d',{alpha:true});if(!ctx)return ()=>{};
 const seed=(i,n)=>{const a=Math.sin(i*127.1+n*311.7)*43758.5453;return a-Math.floor(a)};
 const grains=Array.from({length:116},(_,i)=>({angle:seed(i,1)*Math.PI*2,az:seed(i,2),v:seed(i,3),offset:seed(i,4),size:seed(i,5),spin:seed(i,6),color:Math.floor(seed(i,7)*4),depth:seed(i,8)}));
 const palette=[['#fff7d9','#e3cf96','#9f7846'],['#fff1b0','#de9e3a','#8a4a16'],['#fffdeb','#e3dbc2','#a18c5c'],['#f9b35e','#c46822','#803412']];
 let w=0,h=0,d=1,last=0;
 function resize(){const r=hero.getBoundingClientRect(),nw=Math.round(r.width),nh=Math.round(r.height);if(nw===w&&nh===h)return;w=nw;h=nh;d=Math.min(devicePixelRatio||1,1.5);canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);ctx.setTransform(d,0,0,d,0,0)}
 function rice(x,y,l,width,angle,alpha,c,flip){
   ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.globalAlpha=alpha;
   const g=ctx.createLinearGradient(0,-width*.7,0,width*.8);g.addColorStop(0,c[0]);g.addColorStop(.43,c[1]);g.addColorStop(1,c[2]);ctx.fillStyle=g;
   ctx.beginPath();ctx.moveTo(-l*.54,0);ctx.bezierCurveTo(-l*.36,-width*.65,l*.35,-width*.54,l*.55,0);ctx.bezierCurveTo(l*.32,width*.63,-l*.38,width*.45,-l*.54,0);ctx.fill();
   ctx.strokeStyle='rgba(255,252,221,.43)';ctx.lineWidth=.5;ctx.beginPath();ctx.moveTo(-l*.31,-width*.18);ctx.quadraticCurveTo(0,-width*.35,l*.31,-width*.07);ctx.stroke();ctx.restore();
 }
 return (t,p,k)=>{
  if(!on()||document.hidden){if(w)ctx.clearRect(0,0,w,h);return}
  if(t-last<22)return;last=t;resize();if(!w||!h)return;ctx.clearRect(0,0,w,h);
  const rect=hero.getBoundingClientRect();if(rect.bottom<0||rect.top>innerHeight)return;
  const mobile=w<700||w/h<1.0,unit=Math.min(w,h),sx=mobile?w*.69:w*.73,sy=mobile?h*.63:h*.41;
  const seconds=t*.001,burst=smooth(.015,.58,p),settle=smooth(.69,1,p),fade=food?1:1-smooth(.56,.92,p);
  // Floating rice is seeded at the mouth of the bowl; scrolling accelerates
  // particles towards the viewer and through the color-changing scene.
  const samples=[];
  for(const g of grains){
   let phase=(seconds*(.12+g.v*.11)+g.offset)%1,spread=.08+phase*.34+burst*.42,
       z=(g.depth-.5)*.58+burst*(.4+g.az*.45),perspective=1/Math.max(.45,1-z*.5);
   let x=sx+Math.cos(g.angle+phase*.7)*unit*spread*perspective,
       y=sy-unit*(.035+phase*.29+burst*.30)+Math.sin(g.angle+phase*.75)*unit*(.08+burst*.22)*perspective;
   x+=mouseX*(8+z*22);y+=mouseY*(6+z*16);
   const amp=(.25+.75*Math.sin(Math.PI*phase))*fade*(1-settle*.62);
   const l=(4.8+g.size*11.2)*(mobile?.72:1)*perspective*(1+burst*.65),width=Math.max(.85,l*(.20+.06*Math.abs(Math.cos(seconds*(1.3+g.spin)+g.angle))));
   if(x<5||x>w-5||y<5||y>h-5)continue;
   samples.push({x,y,l,width,angle:g.angle+seconds*(.4+g.spin*1.7)+burst*5,alpha:amp*(.55+g.depth*.45),c:palette[g.color],z});
  }
  samples.sort((a,b)=>a.z-b.z);
  for(const a of samples)rice(a.x,a.y,a.l,a.width,a.angle,a.alpha,a.c);
 };
}

// Gold and teal comet follows pointer movement and mouse-wheel scrolling.
// Canvas is cleared every frame and fully hidden shortly after input stops.
function fleetingCursor(){
 const c=document.createElement('canvas');c.className='cc-fleeting-cursor';c.setAttribute('aria-hidden','true');document.body.append(c);
 const ctx=c.getContext('2d');if(!ctx)return;
 let points=[],bursts=[],frame=0,timer=0,pos=null,w=0,h=0,d=1,lastWheel=0,lastY=scrollY;
 function clear(){clearTimeout(timer);timer=0;if(frame)cancelAnimationFrame(frame);frame=0;points=[];bursts=[];ctx.clearRect(0,0,w,h);c.style.visibility='hidden'}
 function resize(){clear();w=innerWidth;h=innerHeight;d=Math.min(devicePixelRatio||1,1.5);c.width=Math.round(w*d);c.height=Math.round(h*d);ctx.setTransform(d,0,0,d,0,0)}
 resize();addEventListener('resize',resize,{passive:true});addEventListener('blur',()=>{pos=null;clear()});document.addEventListener('visibilitychange',clear);document.addEventListener('pointerleave',()=>{pos=null;clear()});document.addEventListener('pointercancel',()=>{pos=null;clear()});
 function wake(){c.style.visibility='visible';clearTimeout(timer);timer=setTimeout(clear,570);if(!frame)frame=requestAnimationFrame(paint)}
 function paint(t){
  frame=0;ctx.clearRect(0,0,w,h);if(!on()||document.hidden){clear();return}
  points=points.filter(p=>t-p.t<380);bursts=bursts.filter(b=>t-b.t<490);
  for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i],f=1-(t-b.t)/380;if(f<=0||Math.hypot(b.x-a.x,b.y-a.y)>160)continue;
   ctx.beginPath();ctx.lineCap='round';ctx.lineJoin='round';ctx.strokeStyle='rgba(46,223,185,'+(.65*f)+')';ctx.lineWidth=8*f;ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();
   ctx.beginPath();ctx.strokeStyle='rgba(255,226,156,'+(.98*f)+')';ctx.lineWidth=2.7*f;ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();
  }
  for(const b of bursts){const p=(t-b.t)/490,f=1-p,dir=b.dir,dy=dir*(10+p*68),radius=7+p*23;
   ctx.save();ctx.translate(b.x,b.y);ctx.strokeStyle='rgba(255,224,145,'+(.9*f)+')';ctx.lineWidth=2.3*f;ctx.beginPath();ctx.arc(0,0,radius,-Math.PI*.8,Math.PI*.73);ctx.stroke();
   ctx.strokeStyle='rgba(81,241,210,'+(.85*f)+')';ctx.lineWidth=3*f;ctx.beginPath();ctx.moveTo(-10,dy*.3);ctx.quadraticCurveTo(0,dy*.1,2,dy);ctx.stroke();
   ctx.strokeStyle='rgba(255,219,140,'+(.95*f)+')';ctx.lineWidth=1.6;ctx.beginPath();ctx.moveTo(7,dy*.42);ctx.quadraticCurveTo(14,dy*.64,9,dy*.84);ctx.stroke();
   for(let i=0;i<5;i++){const a=i*1.37,xx=Math.sin(a)*(9+p*22),yy=dy*(.25+i*.14);ctx.fillStyle='rgba(255,233,162,'+(.9*f)+')';ctx.beginPath();ctx.arc(xx,yy,1.3+f,0,Math.PI*2);ctx.fill()}ctx.restore();
  }
  if(points.length||bursts.length)frame=requestAnimationFrame(paint);else clear();
 }
 function burst(dir){if(!pos||!on())return;const t=performance.now();if(t-lastWheel<65)return;lastWheel=t;bursts.push({x:pos.x,y:pos.y,dir:dir||1,t});if(bursts.length>8)bursts.shift();wake()}
 document.addEventListener('pointermove',e=>{
  if(!on()||e.pointerType==='touch'||e.target.closest('input,textarea,select')){pos=null;clear();return}
  const t=performance.now(),p={x:e.clientX,y:e.clientY,t};const prev=pos;pos=p;
  if(prev&&Math.hypot(p.x-prev.x,p.y-prev.y)<1.5)return;
  if(prev&&Math.hypot(p.x-prev.x,p.y-prev.y)>160)points=[];
  if(!points.length&&prev&&t-prev.t<380)points.push(prev);
  points.push(p);if(points.length>22)points.shift();wake()
 },{passive:true});
 addEventListener('wheel',e=>{if(!on()||e.ctrlKey||e.target.closest?.('input,select,textarea'))return;pos={x:e.clientX,y:e.clientY,t:performance.now()};burst(Math.sign(e.deltaY))},{passive:true});
 addEventListener('scroll',()=>{const y=scrollY,delta=y-lastY;lastY=y;if(Math.abs(delta)>1&&pos&&performance.now()-lastWheel>120)burst(Math.sign(delta))},{passive:true});
}
fleetingCursor();
