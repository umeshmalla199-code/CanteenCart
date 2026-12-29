// Canteen Cart immersive shop. Uses the bundled Three.js; no external assets.
const colors=[0xeca72b,0xdf4436,0x168b78,0x4c68ce,0x8951a8,0xe58b42,0x3c9960,0x69503c];
const hash=s=>[...String(s)].reduce((h,c)=>(h*31+c.charCodeAt(0))>>>0,0);
const colorFor=p=>colors[hash(p.name)%colors.length];
const classify=p=>p.category==='Cold drinks'?'drink':p.category==='Ice creams'?'ice':p.category==='Fresh snacks'?'fresh':p.category==='Stationery'?'stationery':/cup noodles/i.test(p.name)?'cup':/chocolate|wafer|biscuit/i.test(p.name)?'bar':'bag';
const hex=n=>'#'+n.toString(16).padStart(6,'0');
const cache=new Map();
function labelCanvas(p){
 const c=document.createElement('canvas');c.width=256;c.height=320;const g=c.getContext('2d');const kind=classify(p),base=hex(colorFor(p));let bg=g.createLinearGradient(0,0,256,320);bg.addColorStop(0,'#fff9e3');bg.addColorStop(.16,base);bg.addColorStop(.83,base);bg.addColorStop(1,'#202f36');g.fillStyle=bg;g.fillRect(0,0,256,320);
 g.fillStyle='#ffffff32';for(let x=-140;x<350;x+=60){g.beginPath();g.moveTo(x,320);g.lineTo(x+145,0);g.lineTo(x+165,0);g.lineTo(x+20,320);g.fill()}
 g.fillStyle='#fff';g.fillRect(16,10,224,12);g.fillRect(16,298,224,12);g.fillStyle='#102d24';g.fillRect(14,35,228,28);g.font='bold 15px system-ui';g.fillStyle='#fff';g.textAlign='center';g.fillText(kind==='drink'?'CHILLED • REFRESH':kind==='ice'?'FROZEN TREATS':kind==='stationery'?'CAMPUS ESSENTIALS':'CAMPUS MARKET',128,55);
 let words=p.name.split(' '),lines=[],line='';g.font='900 27px system-ui';for(const word of words){if(line&&g.measureText(line+' '+word).width>223){lines.push(line);line=word}else line+=(line?' ':'')+word}if(line)lines.push(line);g.shadowColor='#0005';g.shadowBlur=5;g.fillStyle='#fff';lines.slice(0,4).forEach((l,i)=>g.fillText(l,128,94+i*30,222));g.shadowBlur=0;
 g.fillStyle='#fff6cf';g.beginPath();g.ellipse(128,228,67,43,0,0,Math.PI*2);g.fill();g.fillStyle=base;g.font='bold 34px system-ui';g.fillText(kind==='drink'?'ICE':kind==='ice'?'COLD':kind==='stationery'?'KIT':kind==='cup'?'HOT':'FRESH',128,240);g.fillStyle='#fff';g.font='bold 18px system-ui';g.fillText('₹'+p.price,128,286);return c;
}
export function productArt(p){if(p.station)return null;const key=p.id+'|'+p.name+'|'+p.price;if(cache.has(key))return cache.get(key);const label=labelCanvas(p),c=document.createElement('canvas');c.width=480;c.height=340;const ctx=c.getContext('2d');let bg=ctx.createRadialGradient(240,160,10,240,170,295);bg.addColorStop(0,'#f9fff5');bg.addColorStop(1,'#dce7df');ctx.fillStyle=bg;ctx.fillRect(0,0,480,340);ctx.fillStyle='#19312622';ctx.beginPath();ctx.ellipse(242,292,108,15,0,0,Math.PI*2);ctx.fill();ctx.save();ctx.translate(242,164);ctx.rotate(-.07);const k=classify(p),w=k==='drink'?100:k==='bar'?176:150,h=k==='bar'?110:250;ctx.shadowColor='#1a322955';ctx.shadowBlur=22;ctx.shadowOffsetX=12;ctx.shadowOffsetY=12;ctx.fillStyle=hex(colorFor(p));ctx.beginPath();ctx.roundRect(-w/2,-h/2,w,h,10);ctx.fill();ctx.shadowBlur=0;ctx.shadowOffsetX=0;ctx.shadowOffsetY=0;ctx.drawImage(label,-w/2+5,-h/2+5,w-10,h-10);if(k==='drink'){ctx.fillStyle='#eff4ec';ctx.fillRect(-w*.24,-h/2-11,w*.48,13)}ctx.restore();const data=c.toDataURL('image/png');cache.set(key,data);return data}
export async function mountStore(host, api){
 let T;try{T=await import('/assets/vendor/three.module.min.js')}catch(e){throw new Error('3D engine could not load')};if(!host.isConnected)return ()=>{};
 const scene=new T.Scene();scene.background=new T.Color(0x253b41);scene.fog=new T.Fog(0x52656a,14,44);
 const camera=new T.PerspectiveCamera(69,1,.08,65);let renderer;try{renderer=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:'low-power'})}catch(e){throw new Error('WebGL unavailable')};renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.25;
 const mat=(c,metal=0,rough=.58)=>new T.MeshStandardMaterial({color:c,metalness:metal,roughness:rough});const steel=mat(0x677b80,.65,.32),dark=mat(0x263a3e,.35),white=mat(0xe2ece5),green=mat(0x18aa85,.2),wood=mat(0x98704b),floor=mat(0xb4c4bd,.05,.7),trim=mat(0x243d37),light=new T.MeshBasicMaterial({color:0xecfff8});
 const geom=new T.BoxGeometry(1,1,1);function box(parent,w,h,d,x,y,z,m){const o=new T.Mesh(geom,m);o.scale.set(w,h,d);o.position.set(x,y,z);parent.add(o);return o}function group(parent,x=0,y=0,z=0){const g=new T.Group();g.position.set(x,y,z);parent.add(g);return g}
 scene.add(new T.HemisphereLight(0xf1fff9,0x77968d,2.3));const sun=new T.DirectionalLight(0xfff1d7,2.25);sun.position.set(2,8,8);scene.add(sun);const backLight=new T.DirectionalLight(0x98e9ff,1.1);backLight.position.set(-4,4,-8);scene.add(backLight);
 box(scene,12,.16,35,0,-.1,-3,floor);box(scene,12,.15,35,0,4.9,-3,dark);box(scene,.2,5,35,-6,2.45,-3,white);box(scene,.2,5,35,6,2.45,-3,white);box(scene,12,5,.2,0,2.45,-20,white);
 for(let z=-19;z<=13;z+=2){box(scene,11.8,.012,.022,0,.002,z,steel);if(z%4===1||z%4===-3){box(scene,8.6,.07,.14,0,4.72,z,light);box(scene,.12,.08,2.75,0,4.7,z,light)}}for(let x=-5;x<=5;x++)box(scene,.015,.013,34,x,.003,-3,steel);
 function sign(parent,txt,x,y,z,w,h,bg='#153f35',fg='#e8fff5'){let c=document.createElement('canvas');c.width=768;c.height=128;let ctx=c.getContext('2d');ctx.fillStyle=bg;ctx.fillRect(0,0,768,128);ctx.fillStyle=fg;ctx.font='800 54px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(txt,384,64,728);const texture=new T.CanvasTexture(c);texture.colorSpace=T.SRGBColorSpace;const o=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:texture,side:T.DoubleSide}));o.position.set(x,y,z);parent.add(o);return o}
 const items=api.products().filter(p=>!p.station);const packages=new Map(),selectable=[],doors=[];const cylinder=new T.CylinderGeometry(1,1,1,14);const sphere=new T.SphereGeometry(1,12,8);const cartonGeo=new T.BoxGeometry(1,1,1);function model(p,parent,x,y,z,scale=1,clickable=true,pickList=selectable){let k=classify(p),cached=packages.get(p.id);if(!cached){const tx=new T.CanvasTexture(labelCanvas(p));tx.colorSpace=T.SRGBColorSpace;const m=mat(colorFor(p)),face=new T.MeshStandardMaterial({map:tx,roughness:.42,metalness:.06});cached={m,face,fresh:mat(0xd7a14b),boxm:[m,m,m,m,face,m]};packages.set(p.id,cached)}const g=group(parent,x,y,z);g.scale.setScalar(scale);let o,w=.40,h=.56,d=.23;
 if(k==='drink'||k==='cup'){w=.30;h=k==='drink'?.59:.43;d=.30;const body=new T.Mesh(cylinder,cached.face);body.scale.set(w/2,h,d/2);g.add(body);const cap=new T.Mesh(cylinder,k==='cup'?white:green);cap.scale.set(w*.39,.055,d*.39);cap.position.y=h*.5+.027;g.add(cap);o=body}else if(k==='fresh'){w=.47;h=.34;d=.36;o=new T.Mesh(sphere,cached.fresh);o.scale.set(w/2,h/2,d/2);g.add(o);const tray=box(g,.51,.04,.42,0,-.18,0,white);const tag=box(g,.36,.15,.028,0,-.06,.19,cached.boxm);if(clickable){tag.userData={id:p.id,model:g};pickList.push(tag)}}else{if(k==='bar'){w=.48;h=.25;d=.18}if(k==='ice'){w=.37;h=.47;d=.32}if(k==='stationery'){w=.30;h=.54;d=.12}o=new T.Mesh(cartonGeo,cached.boxm);o.scale.set(w,h,d);g.add(o)}if(clickable){o.userData={id:p.id,model:g};pickList.push(o)}return g}
 const bays=[{side:-1,z:8,name:'CHIPS & CRUNCH',cats:['Packaged snacks'],part:0},{side:-1,z:2,name:'SWEET & SAVOURY',cats:['Packaged snacks'],part:1},{side:-1,z:-4,name:'FRESH BAKERY',cats:['Fresh snacks']},{side:-1,z:-10,name:'STATIONERY',cats:['Stationery']},{side:1,z:8,name:'COLD DRINKS',cats:['Cold drinks'],cold:true},{side:1,z:2,name:'JUICES & FROOTI',cats:['Cold drinks'],part:1,cold:true},{side:1,z:-4,name:'ICE CREAMS',cats:['Ice creams'],cold:true},{side:1,z:-10,name:'QUICK BITES',cats:['Fresh snacks','Packaged snacks']}];
 for(const b of bays){let shelf=group(scene,b.side*4.38,0,b.z);shelf.rotation.y=b.side===-1?Math.PI/2:-Math.PI/2;const width=5.75,depth=1.3,rows=5,body=b.cold?white:dark;
 box(shelf,width,3.9,.12,0,2,-.66,body);box(shelf,.105,4.05,depth,-width/2,2,0,steel);box(shelf,.105,4.05,depth,width/2,2,0,steel);box(shelf,width,.25,depth,0,.12,0,trim);box(shelf,width,.20,depth,0,4.05,0,trim);sign(shelf,b.name,0,4.12,.7,5.48,.36);
 let products=items.filter(p=>b.cats.includes(p.category));if(b.cats.length===1&&products.length>10){const half=Math.ceil(products.length/2);if(b.part!==undefined)products=products.slice(b.part*half,b.part*half+half);else if(b.cold&&b.name==='COLD DRINKS')products=products.slice(0,half)}
 if(!products.length){sign(shelf,'Stock coming soon',0,2,.15,3.4,.45);continue}
 for(let r=0;r<rows;r++){let y=.36+r*.73;box(shelf,width,.08,depth,0,y,0,steel);box(shelf,width,.06,.06,0,y+.01,.69,b.cold?green:trim);if(b.cold)box(shelf,width,.028,.06,0,y+.67,.57,light);for(let col=0;col<9;col++){const p=products[(r*9+col)%products.length];if(!p.stock)continue;const x=-2.53+col*.63;const g=model(p,shelf,x,y+.34,.34,.98,true);g.rotation.y=(col%3-1)*.045; if(col%2===0)model(p,shelf,x,y+.34,-.13,.93,false);if(col%2===0)sign(shelf,'₹'+p.price,x,y-.055,.72,.48,.105,'#e6eee9','#133629')}}
 if(b.cold){const glass=new T.MeshPhysicalMaterial({color:0xbdeeff,transparent:true,opacity:.105,roughness:.16,metalness:.1,depthWrite:false});for(let j=0;j<3;j++){const hinge=group(shelf,-2.84+j*1.9,0,.75),door=group(hinge,.93,0,0);box(door,1.86,3.78,.045,0,2.05,0,glass);box(door,.045,3.83,.08,-.92,2.05,0,steel);box(door,.045,3.83,.08,.92,2.05,0,steel);box(door,1.86,.06,.085,0,.18,0,steel);box(door,1.86,.06,.085,0,3.95,0,steel);const handle=box(door,.088,.55,.13,.76,1.78,.085,green);handle.userData={door:hinge};selectable.push(handle);doors.push({hinge,target:0,z:b.z})}}
 }
 // Checkout counter and end-wall signage.
 box(scene,8,1.1,1.35,0,.55,-17,trim);box(scene,8.2,.09,1.5,0,1.14,-17,white);box(scene,8,.035,.03,0,.77,-16.3,light);sign(scene,'CANTEEN CART  •  EXPRESS CHECKOUT',0,3.55,-19.85,9.8,.66);sign(scene,'SCAN  •  COLLECT  •  GO',0,2.75,-19.85,5.8,.34);box(scene,.7,.55,.12,1.5,1.48,-17,steel);sign(scene,'READY',1.5,1.49,-16.92,.65,.4,'#123f37','#b5ffdf');
 // Cart stays in front of the moving camera; basket and wheels are true 3D geometry.
 scene.add(camera);const cart=group(camera,0,-1.48,-2.55);const basket=group(cart,0,.45,-.10);const chrome=mat(0xbbd2d5,.8,.28),rubber=mat(0x172b2c,.08),basketItems=group(basket,0,.07,0);
 box(basket,1.02,.055,.77,0,0,0,chrome);for(let i=0;i<11;i++){let x=-.5+i*.1;box(basket,.018,.52,.02,x,.27,.39,chrome);box(basket,.018,.52,.02,x,.27,-.39,chrome)}for(let j=0;j<8;j++){let z=-.39+j*.111;box(basket,.018,.52,.018,-.52,.27,z,chrome);box(basket,.018,.52,.018,.52,.27,z,chrome)}for(let y=.09;y<.55;y+=.12){box(basket,1.06,.022,.025,0,y,.40,chrome);box(basket,1.06,.022,.025,0,y,-.4,chrome);box(basket,.025,.022,.82,-.53,y,0,chrome);box(basket,.025,.022,.82,.53,y,0,chrome)}box(basket,1.10,.065,.07,0,.55,.40,green);box(basket,1.10,.065,.07,0,.55,-.40,green);box(cart,1.25,.08,.12,0,1.02,.69,green);for(const x of [-.48,.48]){box(cart,.055,.92,.055,x,.47,.63,chrome);box(cart,.055,.52,.055,x,.26,-.39,chrome);box(cart,.08,.06,1.12,x,.12,.12,chrome);for(const z of [-.43,.64]){let wheel=new T.Mesh(cylinder,rubber);wheel.scale.set(.13,.105,.13);wheel.rotation.z=Math.PI/2;wheel.position.set(x,.075,z);cart.add(wheel)}}
 // Every pick creates a physical mesh that travels from the selected shelf
 // to the moving cart. Pending picks are excluded from the basket rebuild until landing.
 const flights=[], pickedSources=new Map(), cartPickables=[];
 const pendingCount=id=>flights.reduce((n,f)=>n+(f.id===id?1:0),0);
 const pendingTotal=()=>flights.length;
 let basketSignature='';
 function basketSlot(i){return new T.Vector3((i%3-1)*.28,.15+Math.floor(i/9)*.18,-.25+(Math.floor(i/3)%3)*.25)}
 function syncCart(){
   const list=api.cart();
   for(const [id,sources] of pickedSources){
     const keep=Math.max(0,list[id]||0);while(sources.length>keep){const src=sources.pop();src.visible=true}if(!sources.length)pickedSources.delete(id)
   }
   const signature=JSON.stringify(list)+'|'+flights.map(f=>f.id).join(',');
   if(signature===basketSignature)return;basketSignature=signature;
   basketItems.clear();cartPickables.length=0;
   let i=0;for(const [id,n] of Object.entries(list)){
     const p=api.product(id);if(!p)continue;
     for(let q=0;q<Math.max(0,n-pendingCount(id))&&i<18;q++,i++){
       const pos=basketSlot(i),before=cartPickables.length,g=model(p,basketItems,pos.x,pos.y,pos.z,.58,true,cartPickables);
       g.rotation.z=(i%3-1)*.14;g.rotation.y=(i%2)*.25;
       for(let j=before;j<cartPickables.length;j++)cartPickables[j].userData.inCart=true;
     }
   }
   api.hud(api.count());
 }
 function takeProduct(o,p){
   const src=o.userData.model;if(!src||!src.visible)return;
   // Read the exact selected shelf transform before hiding it.
   scene.updateMatrixWorld(true);const from=src.getWorldPosition(new T.Vector3()), orientation=src.getWorldQuaternion(new T.Quaternion()), worldScale=src.getWorldScale(new T.Vector3());
   if(!api.add(p.id))return;
   const i=Math.min(17,Math.max(0,api.count()-1)), slot=basketSlot(i);
   src.visible=false;const sources=pickedSources.get(p.id)||[];sources.push(src);pickedSources.set(p.id,sources);
   if(reduced){basketSignature='';syncCart();api.feedback(p.id,'added');return}
   const mesh=model(p,scene,from.x,from.y,from.z,1,false);mesh.quaternion.copy(orientation);mesh.scale.copy(worldScale);
   flights.push({id:p.id,source:src,mesh,from,orientation,worldScale,slot,start:performance.now(),duration:760});
   basketSignature='';syncCart();api.feedback(p.id,'added');
 }
 function updateFlights(now){
   for(let i=flights.length-1;i>=0;i--){
     const f=flights[i],t=Math.min(1,(now-f.start)/f.duration),e=t*t*(3-2*t);
     const end=basketItems.localToWorld(f.slot.clone()),endQ=basketItems.getWorldQuaternion(new T.Quaternion());
     // Arc is evaluated in world space; its end follows the trolley even while it moves.
     const middle=f.from.clone().lerp(end,.46).add(new T.Vector3(0,.95,.1));
     f.mesh.position.copy(f.from).multiplyScalar((1-e)*(1-e)).addScaledVector(middle,2*(1-e)*e).addScaledVector(end,e*e);
     f.mesh.quaternion.copy(f.orientation).slerp(endQ,e);f.mesh.rotateY(Math.sin(t*Math.PI)*1.7);
     f.mesh.scale.copy(f.worldScale).lerp(new T.Vector3(.58,.58,.58),e);
     if(t>=1||!(api.cart()[f.id]>0)){scene.remove(f.mesh);flights.splice(i,1);basketSignature=''}
   }
 }
 let targetZ=13,currentZ=13,targetYaw=0,yaw=0,down=null,hover=null,frame,disposed=false;const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;const ray=new T.Raycaster(),pointer=new T.Vector2();function hit(e){const r=renderer.domElement.getBoundingClientRect();pointer.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);ray.setFromCamera(pointer,camera);return ray.intersectObjects([...selectable.filter(o=>!o.userData.model||o.userData.model.visible),...cartPickables],false)[0]?.object||null}const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 function moveBy(delta){targetZ=clamp(targetZ+delta,-14.5,13)}function turnBy(delta){targetYaw=clamp(targetYaw+delta,-1.22,1.22)}
 function select(e){let o=hit(e);if(!o)return;if(o.userData.door){let d=doors.find(d=>d.hinge===o.userData.door);d.target=d.target?0:-1.05;return}let p=api.product(o.userData.id);if(p){if(o.userData.inCart){if(api.remove(p.id)){basketSignature='';syncCart();api.feedback(p.id,'removed')}}else takeProduct(o,p)}}
 const el=renderer.domElement;el.tabIndex=0;el.setAttribute('aria-label','Interactive 3D supermarket. Scroll to move, drag to turn. Tap shelf items to add directly, tap trolley items to remove. Use arrow keys to navigate. Product list below.');function wheel(e){e.preventDefault();moveBy(-Math.sign(e.deltaY)*Math.min(1.7,Math.abs(e.deltaY)*.018))}function pointerDown(e){down={x:e.clientX,y:e.clientY,lastX:e.clientX,lastY:e.clientY,moved:false};el.setPointerCapture(e.pointerId)}function pointerMove(e){if(down){let dx=e.clientX-down.lastX,dy=e.clientY-down.lastY;if(Math.hypot(e.clientX-down.x,e.clientY-down.y)>6)down.moved=true;if(down.moved){turnBy(-dx*.007);if(e.pointerType==='touch')moveBy(dy*.025)}down.lastX=e.clientX;down.lastY=e.clientY;el.style.cursor='grabbing'}else{hover=hit(e);el.style.cursor=hover?'pointer':'grab';api.hover(hover?.userData.id||null,!!hover?.userData.inCart)}}function pointerUp(e){if(down&&!down.moved)select(e);down=null;el.style.cursor='grab'}function key(e){if(!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','w','a','s','d'].includes(e.key))return;e.preventDefault();if(['ArrowUp','w'].includes(e.key))moveBy(-1.25);if(['ArrowDown','s'].includes(e.key))moveBy(1.25);if(['ArrowLeft','a'].includes(e.key))turnBy(.25);if(['ArrowRight','d'].includes(e.key))turnBy(-.25)}
 function jump(zone){const dest={entry:[13,0],snacks:[8,1.08],drinks:[8,-1.08],sweets:[2,1.08],juice:[2,-1.08],ice:[-4,-1.08],bakery:[-4,1.08],stationery:[-10,1.08],checkout:[-14.5,0]}[zone];if(dest){[targetZ,targetYaw]=dest;if(['drinks','juice','ice'].includes(zone)){for(const d of doors)d.target=Math.abs(d.z-targetZ)<1?-1.05:0}}}
 function controls(e){let b=e.target.closest('[data-shop-control]');if(!b)return;let v=b.dataset.shopControl;if(v==='forward')moveBy(-2);else if(v==='back')moveBy(2);else if(v==='left')turnBy(.40);else if(v==='right')turnBy(-.40);else jump(v)}const panel=host.closest('.immersive');panel.addEventListener('click',controls);el.addEventListener('wheel',wheel,{passive:false});el.addEventListener('pointerdown',pointerDown);el.addEventListener('pointermove',pointerMove);el.addEventListener('pointerup',pointerUp);el.addEventListener('pointercancel',()=>{down=null});el.addEventListener('keydown',key);function resize(){const w=host.clientWidth,h=Math.max(330,host.clientHeight);renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix()}host.replaceChildren(el);host.classList.add('webgl-ready');panel.classList.add('is-3d');const ro=new ResizeObserver(resize);ro.observe(host);resize();
 function animate(now=performance.now()){if(disposed)return;const smooth=reduced?1:.10;currentZ+=(targetZ-currentZ)*smooth;yaw+=(targetYaw-yaw)*smooth;camera.position.set(0,2.0,currentZ);camera.rotation.set(-.12,yaw,0,'YXZ');cart.position.y=-1.48+(reduced?0:Math.sin(currentZ*5)*.012);for(const d of doors)d.hinge.rotation.y+=(d.target-d.hinge.rotation.y)*smooth;scene.updateMatrixWorld(true);updateFlights(now);syncCart();api.position(Math.round((13-currentZ)/27.5*100));renderer.render(scene,camera);frame=requestAnimationFrame(animate)}animate();
 return ()=>{disposed=true;cancelAnimationFrame(frame);ro.disconnect();panel.removeEventListener('click',controls);const geos=new Set(),mats=new Set(),textures=new Set();scene.traverse(o=>{if(o.geometry)geos.add(o.geometry);if(o.material)(Array.isArray(o.material)?o.material:[o.material]).forEach(m=>{mats.add(m);if(m.map)textures.add(m.map)})});geos.forEach(g=>g.dispose());mats.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());renderer.dispose();renderer.forceContextLoss()};
}
