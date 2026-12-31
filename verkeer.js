// Everyday traffic for free roaming: cars, a city bus that calls at the real stops, and cyclists.
// Everyone follows a closed route from world.json (centre of the real lanes, one point per metre). Traffic keeps right, goes
// round the roundabouts counter-clockwise, gives way to whoever is on them and to cyclists, queues, and brakes for you.
// All vehicles are own designs, without brands or operator names.
import*as T from'three';
import*as VT from'./voertuigen.js';
const{PI,sin,cos,abs,min,max,hypot,atan2,sqrt,floor,round,random}=Math;
const clamp=(v,a,b)=>v<a?a:v>b?b:v,lerp=(a,b,t)=>a+(b-a)*t,draai=a=>a-round(a/2/PI)*2*PI;
const RING=[[-308.5,-410.7],[-492.6,-203],[177.5,429.5]]; // centres of the roundabouts
const VERF=[0xd9dbdc,0xd9dbdc,0x8d9296,0x8d9296,0x4c5257,0x15171a,0x15171a,0x1d3f73,0x7f1716,0x2c4a3c,0xb9a98b,0x35607f],JAS=[0x23415f,0x7a2a2a,0x2f3b34,0x3a3a42,0xb8862b,0x51606b,0x6a3f5c];
const AUTO={a0:1.6,b:2.2,T:1.25,s0:2.3},FIETS={a0:.9,b:1.8,T:.8,s0:1.1};

export function verkeer(K){const{scene,noRefl,W,P,hoogte,D,loft,bodyMat,wheelGeo,under,mirrors,merge,M4,WM,DK,MOB,cam}=K;
 const{rbox}=VT,box=(w,h,d)=>new T.BoxGeometry(w,h,d),grp=new T.Group;scene.add(grp);
 // ------------------------------------------------------------ routes
 const PAD=W.verkeer.map((q,k)=>{const a=q.p,n=a.length/2,x=new Float32Array(n),z=new Float32Array(n),v=new Float32Array(n),kr=new Float32Array(n),yw=new Float32Array(n);for(let i=0;i<n;i++){x[i]=a[i*2];z[i]=-a[i*2+1]}
  for(let i=0;i<n;i++){const j=(i+1)%n,h=(i+n-1)%n;yw[i]=atan2(x[j]-x[h],z[j]-z[h])}for(let i=0;i<n;i++)kr[i]=draai(yw[(i+3)%n]-yw[(i+n-3)%n])/6;
  const fiets=k>2,buurt=i=>k<2&&(k?i>q.u[2]||i<q.i[0]:i>q.u[2]||i<q.i[0]);
  for(let i=0;i<n;i++){const m=fiets?5.4:buurt(i)?8.3:k===2?10.5:11.6;v[i]=min(m,sqrt((fiets?1.7:k===2?1.5:2.3)/max(abs(kr[i]),1e-3)));if(!fiets&&buurt(i)&&K.drempel(x[i],z[i])>.03)v[i]=min(v[i],5.6)}
  for(let i=2*n;i>=0;i--){const g=i%n,h=(g+1)%n;v[g]=min(v[g],sqrt(v[h]*v[h]+2*(fiets?.9:1.25)))}
  return{k,n,x,z,v,kr,yw,fiets,buurt,in:q.i,uit:q.u,halt:q.h,kruis:[]}});
 // places where a cycle route crosses a car lane: next to a roundabout cyclists go first, at the end of the street they wait before turning
 for(const c of PAD.slice(0,3))for(const f of PAD.slice(3)){let l=-99;for(let i=0;i<c.n;i++){if(i-l<6)continue;for(let j=0;j<f.n;j++){const dx=c.x[i]-f.x[j],dz=c.z[i]-f.z[j];if(dx*dx+dz*dz<.5&&abs(draai(c.yw[i]-f.yw[j]))>.45){l=i;if(f.k===4)(f.over??=[]).push({s:j,p:c.k,o:i});(f.k===4?c:f).kruis.push(f.k===4?{s:i,p:f.k,o:j}:{s:j,p:c.k,o:i});break}}}}
 // where to wait: walk back until there is room for whoever crosses
 const terug=(p,i,pts,m)=>{for(let k=0;k<26;k++){const j=(i-k+p.n)%p.n;if(!pts.some(([x,z])=>(x-p.x[j])**2+(z-p.z[j])**2<m*m))return i-k}return i-26},stuk=(p,a,b)=>{const l=[];for(let i=a;i<=b;i++){const j=((i%p.n)+p.n)%p.n;l.push([p.x[j],p.z[j]])}return l};
 for(const p of PAD){for(const c of[...p.kruis,...p.over||[]])if(p.k!==3)c.lijn=terug(p,c.s,stuk(PAD[c.p],c.o-14,c.o+14),1.62);
  p.lijn=p.in.map(i=>{const pts=[];for(const b of PAD)if(b!==p)b.in.forEach((e,k)=>{if(hypot(b.x[e]-p.x[i],b.z[e]-p.z[i])<90)pts.push(...stuk(b,e,b.uit[k]))});return min(i-4,terug(p,i,pts,2.35))})}
 const F=PAD[3];F.stop=[];for(const c of F.kruis.sort((a,b)=>a.s-b.s)){const l=F.stop.at(-1);if(l&&c.s-l.s<16)l.k.push(c);else F.stop.push({s:c.s,k:[c]})}
 const mod=(s,n)=>((s%n)+n)%n,rel=(d,n)=>d-round(d/n)*n;
 function punt(p,s,o,q){s=mod(s,p.n);const i=floor(s)%p.n,j=(i+1)%p.n,f=s-floor(s);let tx=sin(p.yw[i]),tz=cos(p.yw[i]);tx=lerp(tx,sin(p.yw[j]),f);tz=lerp(tz,cos(p.yw[j]),f);q.x=lerp(p.x[i],p.x[j],f)-tz*o;q.z=lerp(p.z[i],p.z[j],f)+tx*o;q.tx=tx;q.tz=tz;return q}

 // ------------------------------------------------------------ vehicles
 const ASP={hatch:[1.22,-1.22],estate:[1.34,-1.30],van:[1.42,-1.42],bus:[2.75,-3.1]},LEN={hatch:4,estate:4.55,van:4.7,bus:12};
 const SRT={hatch:{w:.88,co:[1.15,0,-1.15]},estate:{w:.91,co:[1.4,.1,-1.35]},van:{w:.96,co:[1.4,0,-1.4]},bus:{w:1.28,co:[4.75,2.85,.95,-.95,-2.85,-4.75]},fiets:{w:.32,co:[.5,-.35]}};
 let L=[],aan=false,klaar=false,fietsen=[],tel=0,wachtF=null;
 const nieuw=(soort,pad,id)=>({soort,pad,id,...SRT[soort],fl:soort==='fiets'?.92:LEN[soort]/2,kin:soort==='fiets',g:soort==='fiets'?FIETS:soort==='bus'?{a0:1.05,b:1.7,T:1.5,s0:2.6}:AUTO,s:0,v:0,o:0,to:0,kick:0,acc:0,x:0,z:0,y:0,yaw:0,pitch:0,roll:0,st:0,wheel:random()*6,sch:0,wacht:0,toet:0,halte:-1,sta:0,pas:0,rem:0,ri:0,gas:.4,eig:.93+random()*.14});
 const q={},q2={},ik={speler:true,co:[0],w:1,fl:2.4,v:0};
 function zet(a,dt){const p=a.pad,[f,r]=a.kin?[.55,-.51]:ASP[a.soort];const o=a.o+a.kick;punt(p,a.s+f,o,q);punt(p,a.s+r,o,q2);const dx=q.x-q2.x,dz=q.z-q2.z,m=-r/(f-r),yaw=atan2(dx,dz)+a.sch,w=draai(yaw-a.yaw)/max(dt,1e-3);
  a.x=lerp(q2.x,q.x,m);a.z=lerp(q2.z,q.z,m);a.yaw=yaw;a.fx=sin(yaw);a.fz=cos(yaw);a.ax=[q.x,q.z,q2.x,q2.z];const r_=dt?clamp(-w,-1.5,1.5):0;a.r=lerp(a.r||0,r_,min(1,dt*6));a.st=lerp(a.st,atan2((f-r)*a.r,max(a.v,1.5)),min(1,dt*7))}

 // what lies ahead in my lane, and how far
 function vrij(a,o,ver,tegen){let g=1e9,wie=null;const p=a.pad,van=a.fl*.55;const kijk=b=>{const d=hypot(b.x-a.x,b.z-a.z);if(d>ver+b.fl+a.fl+2)return;const mee=a.fx*b.fx+a.fz*b.fz;if(tegen&&mee>-.2)return;const R=(a.w+b.w+(a.kin||b.kin?.16:.24))**2;
   for(const c of b.co){const X=b.x+b.fx*c,Z=b.z+b.fz*c;for(let e=van;e<ver+a.fl;e+=1.1){const i=mod(round(a.s+e),p.n),tx=sin(p.yw[i]),tz=cos(p.yw[i]),x=p.x[i]-tz*o-X,z=p.z[i]+tx*o-Z,h=x*x+z*z;if(h<R){const u=max(.05,e-a.fl+(a.kin?.2:.5));if(u<g){g=u;wie=b}break}if(h>3600)e+=4}}};
  for(const b of L)if(b!==a&&b!==a.neg)kijk(b);if(!(P.gh>2.2))kijk(ik);return{g,wie}}
 const ver=(f,c,t0,t1,wie)=>{for(const b of L)if(b.pad===f&&(!wie||wie(b))){const d=rel(c-b.s,f.n),t=d/max(b.v,1.4);if(d>-b.fl-1&&(t<t1&&t>t0||abs(d)<b.fl+1))return true}return false};
 function beslis(a,dt){const p=a.pad,n=p.n,G=a.g;let v0=p.v[floor(mod(a.s,n))]*a.eig;const kijk=9+a.v*1.6+a.v*a.v/3;let{g,wie}=vrij(a,a.pas?a.to:a.o,min(62,kijk)),lv=0,s0=G.s0;
  if(wie){const m=a.fx*wie.fx+a.fz*wie.fz;lv=max(0,wie.v*m);if(wie.kin)s0=min(s0,1.6);else if(wie===ik&&ik.v<1&&!a.kin)s0=4.4}
  const stop=(d,naam)=>{if(d>-.6&&d-.0<g){g=max(.02,d);lv=0;s0=.25;wie=naam}};
  a.ri=0;
  // roundabouts: give way to who is already there, signal when leaving
  for(let k=0;k<p.in.length;k++){const d=rel(p.lijn[k]-a.s,n)-a.fl,e=rel(p.uit[k]-a.s,n);if(e>-6&&e<17)a.ri=1;if(d>-.8&&d<kijk){const i=p.in[k],x=p.x[i],z=p.z[i],R=RING.reduce((u,c)=>hypot(c[0]-x,c[1]-z)<hypot(u[0]-x,u[1]-z)?c:u),h0=atan2(-(z-R[1]),x-R[0]),r0=hypot(x-R[0],z-R[1]);
    let druk=false;for(const b of[...L,ik]){if(b===a||b.kin&&!b.speler)continue;const X=b.x-R[0],Z=b.z-R[1],r=hypot(X,Z);if(r>r0+(r0>20?6.5:4.2)||r<r0-9)continue;const u=draai(h0-atan2(-Z,X))*r0;if(u<-3||u>8+max(b.v,2)*2.4)continue;
     if(b.speler){if(P.gh>0||b.v<.8&&u>5)continue}else{const j=b.pad.uit.find(s=>{const t=rel(s-b.s,b.pad.n);return t>-3&&t<u+2});if(j!==undefined&&hypot(b.pad.x[j]-x,b.pad.z[j]-z)>4.5&&u>6)continue;if(b.v<.3&&b.wacht>6&&a.wacht>3)continue}druk=true;break}
    if(druk)stop(d,'rotonde')}}
  // cyclists on the crossing go first
  if(!a.kin)for(const c of p.kruis){const d=rel(c.lijn-a.s,n)-a.fl;if(d>-1.2&&d<kijk&&ver(PAD[c.p],c.o,-.4,1.2+min(3.2,max(0,d)/max(a.v,2)+1)))stop(d,'fietser')}
  if(p===F){a.to=.2;for(const c of p.stop){const d=rel(c.s-1.6-a.s,n)-a.fl;if(d>-.5&&d<14)a.to=.5;if(d>-.5&&d<12&&(c.k.some(k=>ver(PAD[k.p],k.o,-1,5.2,b=>b.v>.6||!(b.wie&&b.wie.kin))||hypot(ik.x-PAD[k.p].x[k.o],ik.z-PAD[k.p].z[k.o])<5+ik.v*2.6)))stop(d,'keren')}}
  else if(a.kin)for(const c of p.over||[]){const d=rel(c.lijn-a.s,n)-a.fl;if(d>-.4&&d<12&&L.some(b=>b.pad.k===c.p&&abs(rel(c.o-b.s,b.pad.n))<b.fl+1.2))stop(d,'auto')}
  // the bus calls at every stop
  if(a.soort==='bus'){if(a.sta>0){a.sta-=dt;stop(.02,'halte');a.ri=0;if(a.sta<=0)a.halte=a.doel}else for(const h of p.halt)if(h!==a.halte){const d=rel(h+1.2-a.s,n)-a.fl;if(d>-3&&d<kijk){stop(max(d,.02),'halte');if(d<26)a.ri=1;if(a.v<.25&&d<1.4){a.sta=6+random()*4;a.doel=h}}}}
  // overtaking a cyclist, or you when you stand still, with nobody coming the other way
  const kan=!a.kin&&a.soort!=='bus'&&p.buurt(floor(mod(a.s,n)));
  const zicht=o=>L.some(b=>b!==a&&b.pas&&a.fx*b.fx+a.fz*b.fz<-.5&&hypot(b.x-a.x,b.z-a.z)<70);
  if(a.pas){a.pas-=dt;let langs=false;for(const b of[...L,ik])if(b!==a){const X=b.x-a.x,Z=b.z-a.z,f=X*a.fx+Z*a.fz,h=X*-a.fz+Z*a.fx;if(abs(f)<a.fl+b.fl+1&&h>.2&&h<3.4&&a.fx*b.fx+a.fz*b.fz>.3)langs=true}
   const t=vrij(a,0,9);if(!langs&&(t.g>8||a.pas<0||zicht()||wie&&a.fx*wie.fx+a.fz*wie.fz<-.3&&g<30)){a.to=0;a.pas=0}else if(a.pas<=0)a.pas=.5}
  else if(kan&&wie&&wie.co&&g<20&&rel(p.in[0]-a.s,n)>45&&a.fx*wie.fx+a.fz*wie.fz>.7){const mij=wie.speler;if(mij?wie.v<1.6&&a.wacht>2.5:wie.kin&&!zicht()){const o=mij?a.o+(P.x-a.x)*-a.fz+(P.z-a.z)*a.fx-a.w-ik.w-.34:-.55;if(o>-2.8&&vrij(a,o,mij?34:45,true).g>(mij?28:40)&&vrij(a,o,g+12).g>g+8){a.pas=8;a.to=o}}}
  // make room for the siren
  if(kan&&!a.pas){const X=a.x-P.x,Z=a.z-P.z,d=hypot(X,Z);if(K.sirene()&&d<55&&(X*sin(P.yaw)+Z*cos(P.yaw))>-4){a.to=.75;v0=min(v0,d<34?.01:4);a.ri=1}else if(a.to>0)a.to=0}
  if(v0<.02)v0=.02;const wens=s0+max(0,a.v*G.T+a.v*(a.v-lv)/(2*sqrt(G.a0*G.b)));let c=a.v>v0?-min(2.6,(a.v-v0)*1.6):G.a0*(1-(a.v/v0)**4);if(g<1e8)c=min(c,G.a0*(1-(a.v/max(v0,.1))**4-(wens/g)**2),a.v>v0?c:9);if(g<s0*.6&&a.v<.6)c=-3;if(a.schrik>0){a.schrik-=dt;c=-6}a.acc=clamp(c,-7.5,G.a0);a.g_=g;a.wie=wie;
  a.wacht=a.v<.35?a.wacht+dt:0;a.gas=a.acc>.1?.7:a.acc>-.3?.35:0;
  // two that wait for each other: the first one goes
  if(a.neg&&(a.nt-=dt)<=0)a.neg=null;if(wie&&wie.co&&!wie.speler&&!a.neg&&a.wacht>2.5){let b=wie,m=a.id;for(let i=0;i<6&&b&&b.co&&!b.speler&&b!==a;i++){m=min(m,b.id);b=b.wie}if(b===a&&m===a.id){a.neg=wie;a.nt=3.5}}
  if(wie===ik&&a.v<1.2&&g<9){a.toet+=dt;if(a.toet>2.6){a.toet=-5-random()*6;const d=hypot(a.x-P.x,a.z-P.z);if(d<25)K.toeter(a.soort,1-d/32)}}else a.toet+=a.toet<0?dt:-min(dt,a.toet)}
 // you against them: solid, but nobody gets hurt
 function raak(a,h){const V=K.V(),R=a.w+V.cr*.5,dx=P.x-a.x,dz=P.z-a.z,m=a.fl+V.fl;if(P.gh>0||dx*dx+dz*dz>m*m)return;let kl=false;for(const oa of a.co)for(const op of V.co){const cx=a.x+a.fx*oa,cz=a.z+a.fz*oa;let nx=P.x+sin(P.yaw)*op-cx,nz=P.z+cos(P.yaw)*op-cz;const d=hypot(nx,nz);if(d>=R||d<.01)continue;nx/=d;nz/=d;kl=true;const lng=a.fx*nx+a.fz*nz,zij=-a.fz*nx+a.fx*nz,licht=a.kin?.75:a.soort==='bus'?.02:.22,vn=K.resolve(P,op,nx,nz,(R-d)*(1-licht*.6),a.kin?.02:.2,lng*a.v);
   a.kick=clamp(a.kick-zij*(R-d)*(a.kin?1.2:a.soort==='bus'?0:.7),-1.1,1.1);if(vn<0)a.v=clamp(a.v+vn*lng*(a.kin?.9:a.soort==='bus'?.05:.45),0,12);if(vn<-1.5&&!a.kin){a.schrik=1.6+random();a.acc=-6}if(vn<-1.2&&a.kin&&!(a.bel>0)){a.bel=3;K.bel(.8)}}
  if(kl&&abs(P.u)<1.4){if((P.jm=(P.jm||0)+h)>1.6){P.gh=3;P.jm=0}}}
 function tick(h){if(!aan)return;tel++;P.gh=max(0,(P.gh||0)-h);if(abs(P.u)>3)P.jm=0;const V=K.V();Object.assign(ik,{x:P.x,z:P.z,v:abs(P.u),fx:sin(P.yaw)*(P.u<-.2?-1:1),fz:cos(P.yaw)*(P.u<-.2?-1:1),co:P.u<-.2?V.co.map(c=>-c):V.co,w:V.cr*.5,fl:V.fl*.5,kin:V.kin});
  for(const a of L){if((tel+a.id)%12===0)beslis(a,h*12);a.v=max(0,a.v+a.acc*h);const m=min(1.15,a.v*(a.to<-1||a.o<-1?.62:.3))*h,dO=clamp(a.to-a.o,-m,m);a.o+=dO;a.sch+=((a.v>.2?-atan2(dO/h,max(a.v,.6)):a.sch)*.8-a.sch)*min(1,h*7);a.kick*=1-h*.9*min(1,a.v/2+.1);a.s+=a.v*h;if(a.s>=a.pad.n)a.s-=a.pad.n;a.wheel+=a.v*h/a.rad;if(a.bel>0)a.bel-=h;
   const d=(a.x-P.x)**2+(a.z-P.z)**2;if(d<400||(tel+a.id)%4===0){zet(a,d<400?h:h*4);if(d<400)raak(a,h)}}}

 // ------------------------------------------------------------ models
 const N={hatch:18,estate:14,van:9},ST={};
 const inst=(g,m,n,sch=true)=>{const i=new T.InstancedMesh(g,m,n);i.frustumCulled=false;i.castShadow=sch;i.receiveShadow=true;i.count=0;grp.add(i);return i};
 for(const s of['hatch','estate','van']){const d=D[s],n=N[s],g=loft(d,MOB?44:84,MOB?26:44),li=new T.InstancedBufferAttribute(new Float32Array(n*3),3);li.setUsage(T.DynamicDrawUsage);g.setAttribute('aB',li);const b=inst(g,bodyMat(d,{van:s==='van'?1:0,lo:1,vk:1}),n);b.setColorAt(0,new T.Color(1,1,1));const sp=inst(mirrors(d),new T.MeshStandardMaterial({vertexColors:true,roughness:.3,metalness:.12}),n,false);sp.setColorAt(0,new T.Color(1,1,1));ST[s]={d,b,sp,li,un:inst(under(d),DK,n,false),n:0};if(MOB)noRefl.push(sp)}
 const wl=inst(wheelGeo(.32,MOB),WM,41*4),sm=(()=>{const m=VT.schaduw(.88,2.05,-2.05,.62,.42,[[.80,1.36,.24],[-.80,1.36,.24],[.80,-1.34,.24],[-.80,-1.34,.24]]);m.material.vertexShader=m.material.vertexShader.replace('modelViewMatrix*vec4','modelViewMatrix*instanceMatrix*vec4');const i=inst(m.geometry,m.material,41,false);i.receiveShadow=false;i.renderOrder=1;noRefl.push(i);return i})();
 // an electric city bus of twelve metres; the right-hand side (doors) is -x
 let BUS=null;function busMaak(){if(BUS)return BUS;const wit=0xdfe2e0,gr=0x0e5a55,dk=0x0c0e10,B=[],Gl=[],zw=0x101214;const H=3.05,y0=.32;
  const kast=(z0,z1,y,h,w,c,r=.05)=>B.push([rbox(w,h,z1-z0,r),M4(0,y+h/2,(z0+z1)/2),c]);
  // side panels leave the wheel arches open
  const wv=2.75,wa=-3.1,wr=.56,zijkant=[[-5.9,wa-wr],[wa+wr,wv-wr],[wv+wr,5.72]];for(const[a,b]of zijkant)kast(a,b,y0,.72,2.55,gr,.03);
  for(const z of[wv,wa]){B.push([box(2.0,.75,1.2),M4(0,.68,z),zw]);for(const s of[1,-1]){const n=9;for(let i=0;i<n;i++){const t0=PI*i/n,t1=PI*(i+1)/n,t=(t0+t1)/2;B.push([box(.05,.05,wr*PI/n*1.15),M4(s*1.255,.49+sin(t)*wr*.99,z+cos(t)*wr*.99,-(t-PI/2),0,0),dk])}
    const sh=new T.Shape();sh.moveTo(-wr,0);for(let i=0;i<=16;i++){const t=PI-PI*i/16;sh.lineTo(cos(t)*wr,max(0,.49-y0+sin(t)*wr-.0))}sh.lineTo(wr,.80);sh.lineTo(-wr,.80);sh.closePath();const g=new T.ExtrudeGeometry(sh,{depth:.05,bevelEnabled:false,curveSegments:4});B.push([g,M4(s>0?1.225:-1.275,y0,z,0,-PI/2*-1,0),gr])}}
  kast(-5.92,5.80,1.04,.16,2.55,wit,.03);kast(-5.92,5.78,2.52,.50,2.55,wit,.10);
  // pillars and doors
  for(const s of[1,-1])for(const z of[-5.86,-4.4,-2.95,-1.5,-.05,1.4,2.85,4.3])B.push([box(.05,1.40,.09),M4(s*1.235,1.86,z),dk]);
  B.push([box(2.50,1.42,.05),M4(0,1.85,-5.86),dk]);
  for(const z of[5.02,.55]){B.push([box(.03,2.12,1.30),M4(-1.268,1.42,z),dk]);for(const e of[-.32,.32])Gl.push([box(.02,1.92,.56),M4(-1.280,1.42,z+e)])}
  // seats and a driver seen through the windows
  for(let z=-5.2;z<2;z+=.82)for(const x of[-.85,-.42,.42,.85])if(!(x<0&&abs(z-.55)<1)){B.push([rbox(.40,.62,.10,.04),M4(x,1.52,z),0x1f4f63]);}
  B.push([box(2.4,.08,11.2),M4(0,1.02,0),0x25282b],[rbox(.46,.75,.14,.05),M4(.62,1.60,4.3),0x23262a],[rbox(.42,.52,.24,.10),M4(.62,1.72,4.52),0x27405c],[new T.SphereGeometry(.115,12,10),M4(.62,2.12,4.55),0xa9795c],[new T.SphereGeometry(.12,12,8),M4(.62,2.155,4.525),0x2a2018]);
  // front and rear
  B.push([rbox(2.55,.86,.34,.10),M4(0,y0+.43,5.77),gr],[rbox(2.50,.30,.26,.08),M4(0,2.86,5.79),dk],[box(2.44,.10,.10),M4(0,1.20,5.84),dk],[rbox(2.55,.86,.20,.07),M4(0,y0+.43,-5.88),gr],[rbox(2.52,.50,.18,.07),M4(0,2.77,-5.87),wit]);
  for(const s of[1,-1]){B.push([box(.07,1.56,.10),M4(s*1.215,2.0,5.83),dk],[rbox(.10,.34,.22,.04),M4(s*1.42,2.12,6.02),dk],[box(.26,.05,.05),M4(s*1.34,2.58,5.94),dk],[box(.04,.45,.04),M4(s*1.43,2.38,5.98),dk])}
  // roof: battery boxes and air conditioning
  B.push([rbox(1.9,.26,2.6,.08),M4(0,3.13,-3.3),0xc9cdcb],[rbox(1.9,.26,2.6,.08),M4(0,3.13,2.6),0xc9cdcb],[rbox(1.7,.22,1.8,.08),M4(0,3.11,-.3),0xb4b9b7]);for(const e of[-.45,.45])B.push([new T.CylinderGeometry(.27,.27,.03,18),M4(e,3.235,-.3),0x33373a]);
  B.push([box(.50,.11,.02),M4(0,.60,5.945),0xe0a21a],[box(.50,.11,.02),M4(0,.60,-5.99),0xe0a21a]);
  Gl.push([box(2.42,1.40,.03),M4(0,1.93,5.86)]);for(const s of[1,-1])Gl.push([box(.02,1.30,11.6),M4(s*1.262,1.87,-.06)]);Gl.push([box(2.3,1.1,.02),M4(0,1.95,-5.90)]);
  const lamp=(c,e)=>new T.MeshStandardMaterial({color:c,emissive:c,emissiveIntensity:e,roughness:.4});
  const c=document.createElement('canvas');c.width=256;c.height=32;const x=c.getContext('2d');x.fillStyle='#050505';x.fillRect(0,0,256,32);x.fillStyle='#ffb52e';x.font='700 24px Overpass, Arial, sans-serif';x.textBaseline='middle';x.fillText('Zuilen',58,17);x.fillText('3',18,17);const tx=new T.CanvasTexture(c);tx.colorSpace=T.SRGBColorSpace;
  const std=new T.MeshStandardMaterial({vertexColors:true,roughness:.38,metalness:.05}),gm=new T.MeshStandardMaterial({color:0x0b1012,roughness:.04,metalness:.1,transparent:true,opacity:.62,depthWrite:false});
  BUS={kast:merge(B),glas:merge(Gl),std,gm,wiel:wheelGeo(.48,MOB),kop:merge([.88,-.88].map(e=>[rbox(.34,.11,.05,.03),M4(e,.86,5.945)])),achter:merge([1.1,-1.1].flatMap(e=>[[rbox(.12,.46,.04,.02),M4(e,.95,-5.985)]])),zij:e=>merge([[rbox(.10,.10,.05,.02),M4(e*1.14,.86,5.945)],[rbox(.12,.12,.04,.02),M4(e*1.1,1.28,-5.985)],[box(.02,.06,.12),M4(e*1.285,1.12,4.1)]]),lamp,tx};BUS.l=BUS.zij(1);BUS.r=BUS.zij(-1);return BUS}
 function bus(){const B=busMaak(),g=new T.Group,b=new T.Group,add=(q,m,sch)=>{const e=new T.Mesh(q,m);e.castShadow=!!sch;e.receiveShadow=true;b.add(e);return e};add(B.kast,B.std,true);add(B.glas,B.gm);add(B.kop,B.lamp(0xfff4dc,1.7));const rem=add(B.achter,B.lamp(0xa00c08,.5)).material,li=add(B.l,B.lamp(0xff8a10,0)).material,re=add(B.r,B.lamp(0xff8a10,0)).material;const bord=new T.MeshBasicMaterial({map:B.tx});for(const[z,r,s]of[[5.925,0,1.9],[-5.965,PI,.9]]){const e=add(new T.PlaneGeometry(s,.24),bord);e.position.set(0,2.86,z);e.rotation.y=r}g.add(b);const wh=[];for(const[z,x]of[[2.75,1],[2.75,-1],[-3.1,1],[-3.1,-1]]){const w=new T.Group,e=new T.Mesh(B.wiel,WM);e.castShadow=true;w.add(e);w.position.set(x*1.12,.48,z);g.add(w);wh.push(w)}
  const sd=VT.schaduw(1.24,5.8,-5.8,.66,.55,[]);g.add(sd);noRefl.push(sd);g.userData={b,wh,rem,li,re};grp.add(g);return g}
 const bussen=[];

 // ------------------------------------------------------------ switching on, filling the streets
 const COL=new T.Color;
 function start(druk){stop();if(!druk)return;aan=true;grp.visible=true;const f=druk*(MOB?.62:1),id0=1;let id=id0;L=[];const zaai=(pad,soorten,n)=>{const st=random()*pad.n;for(let i=0;i<n;i++){const a=nieuw(soorten[floor(random()*soorten.length)],pad,id++);a.rad=a.kin?.34:a.soort==='bus'?.48:.32;for(let t=0;t<30;t++){a.s=mod(st+(i+(random()-.5)*.55)*pad.n/n+t*7,pad.n);zet(a,0);if(hypot(a.x-P.x,a.z-P.z)>34+a.fl&&!L.some(b=>hypot(b.x-a.x,b.z-a.z)<a.fl+b.fl+5)){a.v=pad.v[floor(a.s)]*.9;COL.set(a.kin?JAS[id%JAS.length]:VERF[floor(random()*VERF.length)]);a.kl=COL.clone();L.push(a);break}}}};
  const w=['hatch','hatch','hatch','estate','estate','van'];zaai(PAD[2],['bus'],max(1,round(f*1.6)));zaai(PAD[0],w,round(f*9));zaai(PAD[1],w,round(f*9));zaai(PAD[2],w,round(f*2));
  for(const a of L)if(a.soort==='bus'){let b=1e9;for(const h of PAD[2].halt){const d=mod(a.s-h,PAD[2].n);if(d<b){b=d;if(d<14)a.halte=h}}}
  const nf=round(f*7);const mee=()=>{if(!aan)return;zaai(F,['fiets'],nf);zaai(PAD[4],['fiets'],max(2,round(nf*.8)));koppel()};koppel();if(klaar)mee();else(wachtF??=K.haalFiets().then(()=>{klaar=true}).catch(e=>console.error(e))).then(()=>{if(klaar&&!L.some(a=>a.kin))mee()})}
 function koppel(){let i=0,j=0;const n={hatch:0,estate:0,van:0};for(const a of L){if(a.kin){let g=fietsen[i];if(!g){g=fietsen[i]=VT.maak(K.VK,'fiets',i,'lo');noRefl.push(...g.userData.los);grp.add(g)}g.userData.verf(a.kl);a.m=g;i++}else if(a.soort==='bus'){a.m=bussen[j]??=bus();j++}else if(n[a.soort]++>=N[a.soort])a.soort='hatch',Object.assign(a,SRT.hatch,{fl:2})}fietsen.forEach((g,k)=>g.visible=k<i);bussen.forEach((g,k)=>g.visible=k<j)}
 function stop(){aan=false;L=[];grp.visible=false;for(const s in ST)ST[s].b.count=0}

 // ------------------------------------------------------------ drawing
 const M=new T.Matrix4,Q=new T.Matrix4,E=new T.Euler(0,0,0,'YXZ'),MW=new T.Matrix4,ey=new T.Euler(0,0,0,'YXZ');let kl=0;const FAR=MOB?190:330;
 function beeld(dt){if(!aan)return;kl+=dt;const knip=kl%.74<.40?1:0;for(const s in ST)ST[s].n=0;let w=0,ns=0;
  for(const a of L){const d=hypot(a.x-cam.position.x,a.z-cam.position.z),t=d<FAR;if(a.m)a.m.visible=t&&(!a.kin||d<(MOB?100:170));if(!t)continue;const[f,z,r,u]=a.ax,hf=hoogte(f,z),hr=hoogte(r,u),as=a.kin?[.55,-.51]:ASP[a.soort],l=as[0]-as[1],m=-as[1]/l,y=lerp(hr,hf,m);a.y=!dt||abs(a.y-y)>1?y:lerp(a.y,y,min(1,dt*14));const duik=a.kin?0:clamp(-a.acc,-1.6,4)*.0062*(a.v>.15?1:0);a.pitch=lerp(a.pitch,-atan2(hf-hr,l)+duik,dt?min(1,dt*7):1);a.remt=a.acc<-.75||a.v<.3&&a.acc<=.05?1:0;const re=a.ri>0?knip:0,li=a.pas>7?knip:0;
   if(a.kin){a.roll=lerp(a.roll,atan2(a.v*(a.r||0),9.81),min(1,dt*6));if(!a.m?.visible)continue;a.m.position.set(a.x,a.y,a.z);a.m.rotation.set(0,a.yaw,0);a.m.userData.pose({u:a.v,thr:a.gas,pitch:a.pitch,roll:a.roll,wheel:a.wheel,r:a.r},a.st,dt,d);continue}
   a.roll=lerp(a.roll,clamp(a.v*(a.r||0),-4,4)*-.009,min(1,dt*5));
   if(a.soort==='bus'){const g=a.m,q=g.userData;g.position.set(a.x,a.y,a.z);g.rotation.set(0,a.yaw,0);q.b.rotation.set(a.pitch,0,a.roll-(a.kn=lerp(a.kn||0,a.sta>.8?.022:0,min(1,dt*1.6))));q.wh.forEach((e,i)=>{e.rotation.y=i<2?-a.st:0;e.children[0].rotation.x=a.wheel});q.rem.emissiveIntensity=a.remt?3.2:.5;q.re.emissiveIntensity=re*3.2;q.li.emissiveIntensity=(a.sta>0&&a.sta<1.8?knip:0)*3.2;continue}
   const s=ST[a.soort],i=s.n++,D_=s.d;M.makeRotationFromEuler(E.set(0,a.yaw,0)).setPosition(a.x,a.y,a.z);sm.setMatrixAt(ns++,M);
   for(let k=0;k<4;k++){const v=k<2,x=k%2?-1:1,sc=D_.r/.32;MW.makeRotationFromEuler(ey.set(a.wheel*.32/D_.r,v?-a.st:0,0));MW.scale(_s.set(1,sc,sc));MW.setPosition(x*(D_.w-.125),D_.r,D_.ax[v?0:1]);wl.setMatrixAt(w++,MW.premultiply(M))}
   Q.makeRotationFromEuler(E.set(a.pitch,0,a.roll));Q.premultiply(M);s.b.setMatrixAt(i,Q);s.sp.setMatrixAt(i,Q);s.un.setMatrixAt(i,Q);s.b.setColorAt(i,a.kl);s.sp.setColorAt(i,a.kl);s.li.setXYZ(i,a.remt,li,re)}
  for(const k in ST){const s=ST[k];s.b.count=s.sp.count=s.un.count=s.n;for(const m of[s.b,s.sp,s.un]){m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true}s.li.needsUpdate=true}wl.count=w;sm.count=ns;wl.instanceMatrix.needsUpdate=sm.instanceMatrix.needsUpdate=true}
 const _s=new T.Vector3;

 // ------------------------------------------------------------ for the driver: the lane you are in, and who is in front of you
 let pr=null;function profiel(lat,bd,vm){for(const p of PAD.slice(0,3)){const v=p.eigen??=new Float32Array(p.n);for(let i=0;i<p.n;i++)v[i]=min(vm,sqrt(lat/max(abs(p.kr[i]),1e-4)));for(let i=2*p.n;i>=0;i--){const g=i%p.n,h=(g+1)%p.n;v[g]=min(v[g],sqrt(v[h]*v[h]+2*bd))}}}
 function strook(p,max_=6){let b=max_*max_,r=null;const dx=sin(p.yaw),dz=cos(p.yaw);for(const q of PAD.slice(0,3)){for(let i=0;i<q.n;i++){const X=q.x[i]-p.x,Z=q.z[i]-p.z,d=X*X+Z*Z+(pr===q?-1:0);if(d<b&&sin(q.yw[i])*dx+cos(q.yw[i])*dz>.45){b=d;r={p:q,i}}}}pr=r?.p;if(r){r.punt=(m,o=0)=>{const j=(r.i+round(m))%r.p.n;return[r.p.x[j]-cos(r.p.yw[j])*o,r.p.z[j]+sin(r.p.yw[j])*o]};r.v=m=>r.p.eigen[(r.i+round(m))%r.p.n];const i=r.i;r.off=(p.x-r.p.x[i])*-cos(r.p.yw[i])+(p.z-r.p.z[i])*sin(r.p.yw[i]);r.yaw=r.p.yw[i]}return r}
 function voor(fl,w){let vr=99;if(!aan||P.gh>0)return vr;const fx=sin(P.yaw),fz=cos(P.yaw);for(const a of L){const X=a.x-P.x,Z=a.z-P.z;if(abs(X)>40||abs(Z)>40)continue;const m=a.fx*fx+a.fz*fz;for(const c of a.co){const x=X+a.fx*c,z=Z+a.fz*c,f=x*fx+z*fz,s=x*-fz+z*fx;const g=f-fl-a.w;if(f>0&&g<P.u*1.1+3&&abs(s)<w+a.w+.12&&(m>.3||g<P.u*.55+1.5))vr=min(vr,max(0,a.v*max(0,m)+(g-1.6)*.75))}}return vr}
 function warm(){if(!bussen.length)bussen.push(bus());bussen[0].visible=false;grp.visible=aan}
 return{warm,start,stop,tick,beeld,strook,voor,profiel,aan:()=>aan,lijst:()=>L,PAD,grp}}
