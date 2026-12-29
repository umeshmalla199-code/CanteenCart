// Scroll-driven original photography, simulated volumetric smoke and layered depth.
const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));
const smooth=(a,b,x)=>{const n=clamp((x-a)/(b-a));return n*n*(3-2*n)};
const on=()=>document.documentElement.classList.contains('cc-motion-on');
let journey, scene, progress=0, target=0, mouseX=0, mouseY=0, raf=0;
export function setupJourney(page){
  const h=document.querySelector('.cinema-hero');
  if(!h){journey=null;scene=null;return}
  if(h.closest('.cc-journey'))return;
  const food=page==='food';
  const w=document.createElement('div');w.className='cc-journey';h.before(w);w.append(h);journey=w;scene=h;
  h.classList.add('cc-film-stage');
  h.insertAdjacentHTML('afterbegin','<div class="cc-shot cc-shot-a"><div class="cc-light"></div></div><div class="cc-shot cc-shot-b"><div class="cc-light"></div></div><div class="cc-film-vignette"></div><div class="cc-frame"><i></i><i></i><i></i><i></i></div>');
  h.querySelector('.cinema-copy').insertAdjacentHTML('afterend','<div class="cc-chapter" aria-hidden="true"><p class="cc-chapter-kicker">'+(food?'FRESHLY PREPARED':'THE FREEZER')+'</p><h2>'+(food?'Made when<br><em>you order.</em>':'A colder kind<br><em>of break.</em>')+'</h2><p class="cc-chapter-desc">'+(food?'Real food. Live preparation times. Arrive when it is ready.':'Cold drinks, ice creams and chilled favourites, waiting for pickup.')+'</p></div>');
  h.insertAdjacentHTML('beforeend','<div class="cc-film-controls"><div class="cc-film-track"><span></span></div><span class="cc-chapter-count">01 / 02</span><button type="button" class="cc-skip" data-act="'+(food?'scroll-menu':'scroll-products')+'">Skip to menu <span>↘</span></button></div>');
  h.querySelector('.cc-shot-a').style.backgroundImage='url(/scenes/feast.webp)';
  h.querySelector('.cc-shot-b').style.backgroundImage='url(/scenes/'+(food?'frost':'frost')+'.webp)';
  if(food){h.querySelector('.cc-shot-b').style.backgroundImage='url(/scenes/feast.webp)';h.querySelector('.cc-shot-b').classList.add('cc-warm-close')}
  target=progress=0;update();if(!raf)raf=requestAnimationFrame(frame);
}
function update(){
  if(!journey||!scene)return;
  const r=journey.getBoundingClientRect(),h=scene.offsetHeight,top=parseFloat(getComputedStyle(scene).top)||0;
  target=on()?clamp((top-r.top)/Math.max(1,r.height-h)):0;
}
addEventListener('scroll',update,{passive:true});addEventListener('resize',update,{passive:true});
document.addEventListener('pointermove',e=>{if(e.pointerType!=='touch'){mouseX=(e.clientX/innerWidth-.5);mouseY=(e.clientY/innerHeight-.5)}},{passive:true});
function frame(){
  raf=0;if(!scene?.isConnected){scene=null;journey=null;return}
  progress+=(target-progress)*.13;
  const p=on()?progress:0,k=smooth(.25,.78,p),out=smooth(.12,.45,p),incoming=smooth(.53,.89,p);
  scene.style.setProperty('--film-a',String(1-k));scene.style.setProperty('--film-b',String(smooth(.20,.43,p)));scene.style.setProperty('--film-iris',(smooth(.23,.83,p)*155)+'%');scene.style.setProperty('--film-sweep',(-120+k*240)+'%');
  scene.style.setProperty('--film-out',String(1-out));scene.style.setProperty('--film-in',String(incoming));
  scene.style.setProperty('--film-zoom',String(1.03+p*.62));scene.style.setProperty('--film-close',String(1.45-k*.39));
  scene.style.setProperty('--film-x',(mouseX*18+p*-35)+'px');scene.style.setProperty('--film-y',(mouseY*14-p*40)+'px');
  scene.style.setProperty('--film-lift',(-p*90)+'px');
  const ctr=scene.querySelector('.cc-film-track span');if(ctr)ctr.style.transform='scaleX('+(.05+p*.95)+')';
  const counter=scene.querySelector('.cc-chapter-count');if(counter)counter.textContent=k>.5?'02 / 02':'01 / 02';
  const copy=scene.querySelector('.cinema-copy');if(copy){copy.style.pointerEvents=out>.9?'none':'';copy.querySelectorAll('button').forEach(b=>b.tabIndex=out>.9?-1:0)}
  raf=requestAnimationFrame(frame)
}

// GPU dye advection: feedback texture, turbulent curl-like flow, continuous injection
// along pointer segment. Alpha is preserved for compositing over the real storefront.
function smoke(){
  const canvas=document.createElement('canvas');canvas.className='cc-smoke';canvas.setAttribute('aria-hidden','true');document.body.append(canvas);
  let gl;try{gl=canvas.getContext('webgl',{alpha:true,premultipliedAlpha:false,antialias:false,depth:false,stencil:false})}catch{}
  if(!gl){canvas.remove();return}
  const vs='attribute vec2 p; varying vec2 uv; void main(){uv=p*.5+.5;gl_Position=vec4(p,0.,1.);}';
  const fs=`precision mediump float;varying vec2 uv;uniform sampler2D prev;uniform vec2 res,fromPt,toPt;uniform float time,inject,strength;
  float hash(vec2 x){return fract(sin(dot(x,vec2(127.1,311.7)))*43758.5453);}
  float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
  float fb(vec2 p){return noise(p)*.55+noise(p*2.1+13.)*.29+noise(p*4.3+27.)*.16;}
  void main(){vec2 aspect=vec2(res.x/res.y,1.);vec2 q=uv*aspect;float n=fb(q*7.+vec2(time*.25,-time*.18));float nx=fb(q*7.+vec2(.15+time*.25,-time*.18));float ny=fb(q*7.+vec2(time*.25,.15-time*.18));
  vec2 flow=vec2((ny-n)*.016,(n-nx)*.016+.0011)/aspect;
  vec2 pos=uv-flow;vec4 d=texture2D(prev,pos);
  d=mix(d,(texture2D(prev,pos+vec2(1./res.x,0))+texture2D(prev,pos-vec2(1./res.x,0))+texture2D(prev,pos+vec2(0,1./res.y))+texture2D(prev,pos-vec2(0,1./res.y)))*.25,.22);
  d*=.968;vec2 a=fromPt*aspect,b=toPt*aspect,ab=b-a;float f=clamp(dot(q-a,ab)/(dot(ab,ab)+.000001),0.,1.);float dist=length(q-a-ab*f);float radius=mix(.025,.065,strength);float dye=exp(-pow(dist/radius,2.)*2.2)*inject*(.43+.57*fb(q*36.+time*1.2));vec3 color=mix(vec3(.02,.66,.55),vec3(1.,.49,.16),.5+.5*sin(time*1.7+n*5.));d.rgb=mix(d.rgb,color*dye,clamp(dye*.86,0.,1.));d.a=max(d.a,dye*.87);gl_FragColor=d;}`;
  const display='precision mediump float;varying vec2 uv;uniform sampler2D prev;void main(){vec4 d=texture2D(prev,uv);gl_FragColor=vec4(d.rgb/max(d.a,.05),min(.75,d.a));}';
  function shader(kind,src){const s=gl.createShader(kind);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s}
  function program(src){const p=gl.createProgram();gl.attachShader(p,shader(gl.VERTEX_SHADER,vs));gl.attachShader(p,shader(gl.FRAGMENT_SHADER,src));gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));return p}
  let adv,show;try{adv=program(fs);show=program(display)}catch{canvas.remove();return}
  const buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
  let targets=[],idx=0,W=0,H=0,last=null,current=null,energy=0,active=0,lastTick=0;
  function resize(){const scale=Math.min(1,420/innerHeight,640/innerWidth);let w=Math.max(1,Math.round(innerWidth*scale)),h=Math.max(1,Math.round(innerHeight*scale));if(w===W&&h===H)return;W=w;H=h;canvas.width=w;canvas.height=h;targets.forEach(x=>{gl.deleteTexture(x.t);gl.deleteFramebuffer(x.f)});targets=[0,1].map(()=>{const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);const f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);return{t,f}});idx=0;gl.bindFramebuffer(gl.FRAMEBUFFER,null)}
  function point(e,big){if(!on())return;const p=[e.clientX/innerWidth,1-e.clientY/innerHeight];if(!current||Math.hypot(p[0]-current[0],p[1]-current[1])>.35)last=p;current=p;energy=big?1:.55;active=120;if(!last)last=p;if(!lastTick)lastTick=requestAnimationFrame(tick)}
  document.addEventListener('pointermove',e=>point(e,false),{passive:true});document.addEventListener('pointerdown',e=>point(e,true),{passive:true});
  document.addEventListener('pointerleave',()=>{current=null;last=null;energy=0});
  function use(p){gl.useProgram(p);let a=gl.getAttribLocation(p,'p');gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,2,gl.FLOAT,false,0,0);gl.uniform1i(gl.getUniformLocation(p,'prev'),0)}
  function tick(t){lastTick=0;if(!on()||document.hidden){canvas.style.opacity='0';active=0;return}resize();canvas.style.opacity='1';let a=last||[.5,.5],b=current||a;
    gl.viewport(0,0,W,H);use(adv);gl.bindFramebuffer(gl.FRAMEBUFFER,targets[1-idx].f);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,targets[idx].t);
    gl.uniform2f(gl.getUniformLocation(adv,'res'),W,H);gl.uniform2fv(gl.getUniformLocation(adv,'fromPt'),a);gl.uniform2fv(gl.getUniformLocation(adv,'toPt'),b);gl.uniform1f(gl.getUniformLocation(adv,'time'),t*.001);gl.uniform1f(gl.getUniformLocation(adv,'inject'),energy);gl.uniform1f(gl.getUniformLocation(adv,'strength'),energy);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);idx=1-idx;
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);use(show);gl.bindTexture(gl.TEXTURE_2D,targets[idx].t);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);last=current||last;energy=0;active--;if(active>0)lastTick=requestAnimationFrame(tick);else canvas.style.opacity='0';
  }
}
smoke();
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
// Visible cross-device smoke fallback. Soft turbulent puffs are composited
// locally, rather than loading animated images or relying on WebGL support.
function visibleSmoke(){
 const canvas=document.createElement('canvas');canvas.className='cc-smoke-soft';canvas.setAttribute('aria-hidden','true');document.body.append(canvas);
 const ctx=canvas.getContext('2d',{alpha:true});if(!ctx)return;
 let particles=[],prev=null,raf=0,last=0,w=0,h=0,stamp=0;const sprites=[];
 for(let hue of [164,187,264,36]){
  const s=document.createElement('canvas');s.width=s.height=128;const g=s.getContext('2d');
  for(let i=0;i<18;i++){let angle=i*2.39996,rad=12+31*((i*37%19)/19),x=64+Math.cos(angle)*rad,y=64+Math.sin(angle)*rad,r=17+(i%6)*4;const grad=g.createRadialGradient(x,y,0,x,y,r);grad.addColorStop(0,'hsla('+hue+',95%,56%,.27)');grad.addColorStop(.38,'hsla('+hue+',96%,53%,.12)');grad.addColorStop(1,'hsla('+hue+',95%,50%,0)');g.fillStyle=grad;g.fillRect(x-r,y-r,r*2,r*2)}
  sprites.push(s)
 }
 function resize(){const d=Math.min(devicePixelRatio||1,1.5);w=innerWidth;h=innerHeight;canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);ctx.setTransform(d,0,0,d,0,0)}
 resize();addEventListener('resize',resize,{passive:true});
 function emit(x,y,dx,dy,tap){if(!on())return;let n=tap?12:3;for(let i=0;i<n;i++){stamp++;let a=stamp*2.39996,speed=tap?2.4:1;particles.push({x:x+Math.sin(a)*6,y:y+Math.cos(a)*6,vx:-dx*.06+Math.cos(a)*speed,vy:-dy*.05+Math.sin(a)*speed-.42,age:0,life:1.0+(stamp%5)*.16,size:tap?38:25+(stamp%4)*5,rot:a,spin:Math.sin(a)*.035,sprite:sprites[Math.floor(stamp/5)%4]})}if(particles.length>240)particles.splice(0,particles.length-240);if(!raf){last=performance.now();raf=requestAnimationFrame(draw)}}
 function draw(t){raf=0;if(!on()||document.hidden){ctx.clearRect(0,0,w,h);particles=[];return}const dt=Math.min(.05,(t-last)/1000);last=t;ctx.clearRect(0,0,w,h);particles=particles.filter(p=>p.age<p.life);for(const p of particles){p.age+=dt;const f=p.age/p.life;p.x+=(p.vx+Math.sin(p.age*3+p.rot)*.7)*dt*60;p.y+=(p.vy+Math.cos(p.age*3+p.rot)*.4)*dt*60;p.rot+=p.spin*dt*60;const s=p.size*(1+f*2.6);ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.rot);ctx.globalAlpha=(1-f)**1.7*.80;ctx.drawImage(p.sprite,-s,-s,2*s,2*s);ctx.restore()}if(particles.length)raf=requestAnimationFrame(draw)}
 document.addEventListener('pointermove',e=>{if(!on())return;let q={x:e.clientX,y:e.clientY};if(!prev||Math.hypot(q.x-prev.x,q.y-prev.y)>200)prev=q;let dx=q.x-prev.x,dy=q.y-prev.y,L=Math.hypot(dx,dy),steps=Math.max(1,Math.min(10,Math.ceil(L/12)));for(let i=1;i<=steps;i++)emit(prev.x+dx*i/steps,prev.y+dy*i/steps,dx/steps,dy/steps,false);prev=q},{passive:true});
 document.addEventListener('pointerdown',e=>{prev={x:e.clientX,y:e.clientY};emit(e.clientX,e.clientY,0,0,true)},{passive:true});
 document.addEventListener('pointerleave',()=>{prev=null},{passive:true});
}
visibleSmoke();
