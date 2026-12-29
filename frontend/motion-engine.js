import {setupJourney} from './cinematic-journey.js';
// Original real-time effects: no external library, heavy 3D engine, or video loading.
const mq=matchMedia('(prefers-reduced-motion: reduce)'), fine=matchMedia('(pointer:fine)');
let override;try{override=localStorage.getItem('cc-motion')}catch{}
let enabled=override===null||override===undefined?!mq.matches:override==='on';
let activeHero=null,heroFrame=0,cardObserver=null,lastPage=null,visibleHero=true,heroObserver=null;
const seen=new Set();let canvasWidth=0,canvasHeight=0;
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
function applyPreference(){document.documentElement.classList.toggle('cc-motion-on',enabled);document.documentElement.classList.toggle('cc-motion-off',!enabled);document.querySelectorAll('[data-motion-toggle]').forEach(b=>{b.textContent=enabled?'Motion on':'Motion off';b.setAttribute('aria-pressed',String(enabled));b.setAttribute('aria-label',enabled?'Turn animations off':'Turn animations on')})}
applyPreference();
const tapLayer=document.createElement('div');tapLayer.className='touch-effect-layer';tapLayer.setAttribute('aria-hidden','true');document.body.append(tapLayer);
document.addEventListener('pointerdown',e=>{if(!enabled||!e.target.closest('button,.cinema-hero,.card-media,.freezer-photo'))return;const ripple=document.createElement('div');ripple.className='motion-tap';ripple.style.left=e.clientX+'px';ripple.style.top=e.clientY+'px';ripple.innerHTML='<span></span>'+Array.from({length:7},(_,i)=>'<i style="--a:'+i*51.4+'deg"></i>').join('');tapLayer.append(ripple);setTimeout(()=>ripple.remove(),320);},{passive:true});
document.addEventListener('click',e=>{const b=e.target.closest('[data-motion-toggle]');if(!b)return;enabled=!enabled;try{localStorage.setItem('cc-motion',enabled?'on':'off')}catch{}applyPreference();window.dispatchEvent(new Event('resize'));if(enabled&&activeHero&&!heroFrame)startHero(activeHero);else if(!enabled){cancelAnimationFrame(heroFrame);heroFrame=0;activeHero?.querySelector('canvas.motion-canvas')?.getContext('2d')?.clearRect(0,0,canvasWidth,canvasHeight)}});
const bar=document.createElement('div');bar.className='cinema-progress';bar.setAttribute('aria-hidden','true');document.body.append(bar);let scrollQueued=false;
// Falling ornaments use the real content edges, including browser zoom.
const sides=document.createElement('div');sides.className='cc-side-motion';sides.setAttribute('aria-hidden','true');
for(const side of ['left','right']){
 const rail=document.createElement('div');rail.className='cc-side-rail '+side;
 for(let i=0;i<18;i++){
  const grain=document.createElement('i');grain.className=i%5===0?'cc-fall-leaf':i%3===0?'cc-fall-spark':'cc-fall-rice';
  grain.style.cssText='--x:'+((i*37+9)%78+7)+'%;--s:'+(14+i%5*3)+'px;--duration:'+(4.8+i%5*.77)+'s;--delay:-'+(i*.52+(side==='right'?1.7:0))+'s;--drift:'+((i%3-1)*22)+'px;--turn:'+(i%2?220:-220)+'deg';
  rail.append(grain);
 }
 sides.append(rail);
}document.body.append(sides);
function measureSideMotion(){
 const target=document.querySelector('#products-grid')||document.querySelector('main.wrap');
 if(!target){sides.style.setProperty('--left-gutter','0px');sides.style.setProperty('--right-gutter','0px');return}
 const r=target.getBoundingClientRect(),p=target.matches('main.wrap')?parseFloat(getComputedStyle(target).paddingLeft)||0:0;
 const vw=document.documentElement.clientWidth;
 sides.style.setProperty('--left-gutter',Math.max(0,r.left+p-8)+'px');
 sides.style.setProperty('--right-gutter',Math.max(0,vw-r.right+p-8)+'px');
 const header=document.querySelector('.header');sides.style.setProperty('--side-top',Math.max(68,header?header.getBoundingClientRect().bottom+4:76)+'px')
}
window.addEventListener('resize',measureSideMotion,{passive:true});
// Scroll-linked, reversible parallax on every menu row, not just the first
// entry into the viewport. Existing page scrolling and controls stay native.
let menuCards=[], menuRoot=null;
function updateMenuMotion(){
 const root=document.querySelector('#products-grid');if(!root)return;
 if(menuRoot!==root||!menuCards.length||!menuCards[0].isConnected){menuRoot=root;menuCards=[...root.querySelectorAll('.card')];}
 const h=innerHeight, mobile=innerWidth<760;
 for(const el of menuCards){
  if(!enabled){el.classList.remove('cc-scroll-card');el.style.removeProperty('--cc-card-travel');delete el.dataset.scrollTravel;continue}
  const r=el.getBoundingClientRect();if(r.bottom<-100||r.top>h+130)continue;
  const baseline=r.top-(Number(el.dataset.scrollTravel)||0),enter=clamp((h-baseline)/(h*.33),0,1),p=1-Math.pow(1-enter,2);
  const shift=(1-p)*(mobile?20:46), depth=clamp((baseline+r.height*.5-h*.5)/(h*.75),-1,1);
  el.classList.add('cc-scroll-card');el.dataset.scrollTravel=String(shift);
  el.style.setProperty('--cc-card-travel',shift.toFixed(2)+'px');
  el.style.setProperty('--cc-card-alpha',String(.76+.24*p));
  el.style.setProperty('--cc-photo-travel',(depth*7).toFixed(2)+'px');
  el.style.setProperty('--cc-photo-scale',String(1.11+Math.abs(depth)*.04));
  el.style.setProperty('--cc-card-shine',String(Math.sin(Math.PI*enter)*.46));
  el.style.setProperty('--cc-shine-x',(-90+p*180)+'%');
 }
}
window.addEventListener('resize',()=>requestAnimationFrame(updateMenuMotion),{passive:true});
function updateScroll(){scrollQueued=false;measureSideMotion();updateMenuMotion();const doc=document.documentElement,total=Math.max(1,doc.scrollHeight-innerHeight),p=clamp(scrollY/total,0,1);bar.style.transform='scaleX('+p+')';const h=activeHero;if(h){const r=h.getBoundingClientRect();h.style.setProperty('--scroll-shift',clamp(-r.top*.15,-12,55)+'px')}}
window.addEventListener('scroll',()=>{if(!scrollQueued){scrollQueued=true;requestAnimationFrame(updateScroll)}},{passive:true});
function startHero(hero){cancelAnimationFrame(heroFrame);heroFrame=0;const c=hero.querySelector('canvas.motion-canvas');if(!c||!enabled)return;const ctx=c.getContext('2d');if(!ctx)return;let last=0,epoch=performance.now();let particles=Array.from({length:48},(_,i)=>({a:(i*73.71%100)/100,b:(i*41.09%100)/100,d:1+(i%6)*.18,r:1+(i%4)*.65}));function resize(){const rect=hero.getBoundingClientRect(),scale=Math.min(devicePixelRatio||1,1.5),w=Math.round(rect.width*scale),h=Math.round(rect.height*scale);if(c.width!==w||c.height!==h){c.width=w;c.height=h}canvasWidth=w;canvasHeight=h}resize();
function draw(t){heroFrame=0;if(!enabled||!hero.isConnected)return;if(!visibleHero||document.hidden){heroFrame=requestAnimationFrame(draw);return}if(t-last<30){heroFrame=requestAnimationFrame(draw);return}last=t;resize();const w=c.width,h=c.height,seconds=(t-epoch)/1000,mobile=w/h<1.05;ctx.clearRect(0,0,w,h);const hx=mobile?w*.67:w*.72,hy=mobile?h*.73:h*.57;ctx.globalCompositeOperation='screen';
 // Warm atmospheric wisps rise from the bowl, with animated light diffusion.
 for(let j=0;j<8;j++){const f=(seconds*.145+j/8)%1,xx=hx+Math.sin(seconds*.9+j*1.3+f*3)*w*.055+(j-3.5)*w*.014,yy=hy-f*h*(mobile?.28:.49),rad=(.035+f*.08)*Math.min(w,h);let g=ctx.createRadialGradient(xx,yy,0,xx,yy,rad);g.addColorStop(0,'rgba(230,225,198,'+(.13*Math.sin(Math.PI*f))+')');g.addColorStop(.55,'rgba(220,214,179,'+(.065*Math.sin(Math.PI*f))+')');g.addColorStop(1,'rgba(230,221,193,0)');ctx.fillStyle=g;ctx.fillRect(xx-rad,yy-rad,rad*2,rad*2)}
 for(const p of particles){const f=(seconds*.14*p.d+p.a)%1,xx=hx+(p.b-.5)*w*.55+Math.sin(seconds*.8+p.a*9)*w*.035,yy=hy+h*.15-f*h*.64,r=p.r*(mobile?.95:1.15);ctx.globalAlpha=Math.sin(Math.PI*f)*.88;ctx.shadowColor='#ffca6b';ctx.shadowBlur=8;ctx.fillStyle='#ffd994';ctx.beginPath();ctx.arc(xx,yy,r,0,Math.PI*2);ctx.fill()}ctx.shadowBlur=0;ctx.globalAlpha=1;
 // Gold moving light accent; clearly visible, restrained to the food side.
 let progress=(seconds*.18)%1;let lx=w*(.32+progress*.83),glow=ctx.createLinearGradient(lx-w*.11,0,lx+w*.11,h);glow.addColorStop(0,'rgba(255,210,120,0)');glow.addColorStop(.5,'rgba(255,207,113,.07)');glow.addColorStop(1,'rgba(255,210,120,0)');ctx.fillStyle=glow;ctx.fillRect(lx-w*.16,0,w*.32,h);
 ctx.globalCompositeOperation='source-over';heroFrame=requestAnimationFrame(draw)}heroFrame=requestAnimationFrame(draw)}
function initHero(hero){if(activeHero===hero)return;cancelAnimationFrame(heroFrame);heroFrame=0;heroObserver?.disconnect();activeHero=hero;if(!hero)return;visibleHero=true;const canvas=document.createElement('canvas');canvas.className='motion-canvas';canvas.setAttribute('aria-hidden','true');hero.append(canvas);const film=document.createElement('div');film.className='cinema-film';film.setAttribute('aria-hidden','true');hero.append(film);if('IntersectionObserver'in window){heroObserver=new IntersectionObserver(entries=>{visibleHero=entries[0].isIntersecting},{threshold:0});heroObserver.observe(hero)}startHero(hero)}
export function setupMotion(page){applyPreference();document.body.classList.toggle("cc-premium",page!=="admin");document.body.classList.toggle("cc-auth-premium",page==="auth");setupJourney(page);const hero=document.querySelector('.cinema-hero:not(.cc-market-stage)');if(hero!==activeHero)initHero(hero);if(lastPage!==page&&page){lastPage=page;const main=document.querySelector('main.wrap');if(main){main.classList.add('motion-page-in');setTimeout(()=>main.classList.remove('motion-page-in'),700)}}if(!('IntersectionObserver'in window))return;
if(!cardObserver)cardObserver=new IntersectionObserver(entries=>{for(const e of entries){if(e.isIntersecting){e.target.classList.add('motion-in');cardObserver.unobserve(e.target);if(e.target.dataset.motionKey)seen.add(e.target.dataset.motionKey)}}},{threshold:.08});
document.querySelectorAll('.cinema-category,.freezer-showcase,.cinema-section-title,.break-strip,#products-grid .card').forEach((el,i)=>{if(el.matches('#products-grid .card'))return;if(el.classList.contains('motion-in')||el.classList.contains('motion-await'))return;const p=el.querySelector('[data-id]'),key=p?page+':'+p.dataset.id:null;if(key&&seen.has(key))return;if(key)el.dataset.motionKey=key;el.style.setProperty('--motion-delay',Math.min(i%5,4)*55+'ms');el.classList.add('motion-await');cardObserver.observe(el)});updateScroll()}
