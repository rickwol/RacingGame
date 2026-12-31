import * as T from 'three';
import * as VT from './voertuigen.js';
import * as MK from './magie.js';
import {verkeer} from './verkeer.js';
const $=i=>document.getElementById(i),{PI,sin,cos,abs,min,max,hypot,atan2,sqrt,floor,round,random,sign,exp}=Math;
const clamp=(v,a,b)=>v<a?a:v>b?b:v,lerp=(a,b,t)=>a+(b-a)*t,sst=(a,b,x)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x)};
const TOUCH=matchMedia('(pointer:coarse)').matches||/touch=1/.test(location.search)||location.hash==='#touch',MOB=TOUCH,CALM=matchMedia('(prefers-reduced-motion:reduce)').matches;
const store={get(k,d){try{return JSON.parse(localStorage.getItem('zuilen-'+k))??d}catch{return d}},set(k,v){try{localStorage.setItem('zuilen-'+k,JSON.stringify(v))}catch{}}};
const opt=Object.assign({laps:1,steer:'duim',rij:'rust',nat:.36,auto:MOB,col:0,snd:true,veh:'auto',vk:1},store.get('opt',{}));
let seedv=7;const rnd=()=>{seedv=(seedv*16807)%2147483647;return seedv/2147483647};

// ---------------------------------------------------------------- loading
const prog={};function step(){let a=0,b=0;for(const k in prog){a+=prog[k][0];b+=prog[k][1]}$('bar').firstElementChild.style.width=(100*a/b)+'%'}
async function get(url,size){prog[url]=[0,size];const r=await fetch(url);if(!r.ok)throw Error(url);const rd=r.body.getReader(),p=[];for(;;){const{done,value}=await rd.read();if(done)break;p.push(value);prog[url][0]=min(size,prog[url][0]+value.length);step()}prog[url][0]=size;return new Blob(p)}
async function img(url,size){const b=await get(url,size);if(self.createImageBitmap)try{return await createImageBitmap(b,{colorSpaceConversion:'none',premultiplyAlpha:'none'})}catch{}
 const im=new Image;im.src=URL.createObjectURL(b);await im.decode();return im}
const FILES={w:['world.json',7.174e6],fa:['fac_a.jpg',0.941e6],fn:['fac_n.jpg',1.088e6],ga:['gnd_a.jpg',0.656e6],ma:['mat_a.jpg',0.194e6],mn:['mat_n.jpg',0.595e6],ia:['gi_a.jpg',0.468e6],ib:['gi_b.jpg',0.466e6],gn:['gnd_n.jpg',0.878e6],or:['ortho.jpg',3.718e6],sky:['sky.jpg',0.425e6],env:['env.jpg',0.062e6],gr:['gras.webp',0.117e6],leaf:['leaf.webp',0.158e6],bark:['bark.jpg',0.012e6]};

const canvas=$('c');
const ren=new T.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance'});
ren.toneMapping=T.NoToneMapping;ren.shadowMap.enabled=true;ren.shadowMap.type=T.PCFShadowMap;ren.shadowMap.autoUpdate=false;
let PR=min(devicePixelRatio||1,MOB?1.6:2);ren.setPixelRatio(PR);
const scene=new T.Scene(),cam=new T.PerspectiveCamera(62,1,.12,1500);
scene.fog=new T.Fog(0xffffff,1,2);
const SE=14.5/57.2958,SA=278/57.2958,SUN=new T.Vector3(cos(SE)*sin(SA),sin(SE),-cos(SE)*cos(SA));
const NZ=(()=>{const n=64,k=8,N=n*k,r=new Float32Array(n*n);let q=91;for(let i=0;i<n*n;i++){q=(q*16807)%2147483647;r[i]=q/2147483647}const d=new Uint8Array(N*N),S=t=>t*t*(3-2*t);for(let y=0;y<N;y++)for(let x=0;x<N;x++){const X=(x+.5)/k,Y=(y+.5)/k,i=floor(X),j=floor(Y),u=S(X-i),v=S(Y-j),a=(j%n)*n,b=((j+1)%n)*n,c=i%n,e=(i+1)%n;d[y*N+x]=255*((r[a+c]*(1-u)+r[a+e]*u)*(1-v)+(r[b+c]*(1-u)+r[b+e]*u)*v)}
 const t=new T.DataTexture(d,N,N,T.RedFormat);t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t})();
const GU={nzT:{value:NZ},sunD:{value:SUN},giA:{value:null},giB:{value:null},giH:{value:null},giR:{value:new T.Vector4},giK:{value:new T.Vector4}};
T.Material.prototype.onBeforeCompile=function(s){Object.assign(s.uniforms,GU)};
{const C=T.ShaderChunk;C.lights_pars_begin=`uniform vec3 sunD;uniform sampler2D giA,giB,giH;uniform vec4 giR,giK;
 vec3 wsP,wsN,skA,skB;float wsH,skV,skBn,skFar;
`+C.lights_pars_begin;
 C.lights_fragment_begin=`{wsP=cameraPosition+(vec4(-vViewPosition,0.)*viewMatrix).xyz;wsN=normalize((vec4(normal,0.)*viewMatrix).xyz);vec2 q=(wsP.xz+wsN.xz*.9-giR.xy)*giR.zw;skA=texture2D(giA,q).rgb;skB=texture2D(giB,q).rgb;wsH=wsP.y-texture2D(giH,vec2(wsP.x*giK.x+giK.y,wsP.z*giK.z+giK.w)).r;
 float k=smoothstep(0.,11.,wsH-1.2);float a0=mix(skA.r,1.,k*.9);vec2 a1=(skA.gb-.502)*1.25*(1.-k);float vw=clamp(a0+.785*dot(a1,wsN.xz),.02,1.),vu=pow(clamp(a0,.02,1.),.34);skV=mix(vw,vu,clamp(wsN.y,0.,1.))*(1.-.45*clamp(-wsN.y,0.,1.));skBn=skB.r*.4*(1.-smoothstep(5.,16.,wsH))*(1.-.6*clamp(wsN.y,0.,1.));
 float lit=smoothstep(-.6,.6,wsH-skB.g*25.5)*mix(skB.b,1.,smoothstep(1.,9.,wsH));skFar=1.;
 #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
 vec3 sc=vDirectionalShadowCoord[0].xyz/vDirectionalShadowCoord[0].w;float ed=max(abs(sc.x-.5),abs(sc.y-.5))*2.;skFar=mix(1.,lit,sc.z>1.?1.:smoothstep(.80,.96,ed));
 #else
 skFar=lit;
 #endif
 }
`+C.lights_fragment_begin.replaceAll('RE_Direct( directLight,','directLight.color*=skFar;RE_Direct( directLight,');
 C.lights_fragment_maps+=`
 #if defined( USE_ENVMAP ) && defined( STANDARD ) && defined( ENVMAP_TYPE_CUBE_UV )
 {float v=skV+.12*(1.-skV);iblIrradiance=iblIrradiance*v+vec3(1.,.60,.37)*skBn*5.2;
 #ifndef GI_WIN
  vec3 Rv=(vec4(reflect(-geometryViewDir,geometryNormal),0.)*viewMatrix).xyz;vec2 a1=(skA.gb-.502)*1.25;float ov=clamp(skA.r+dot(a1,normalize(Rv.xz+1e-4)),.02,1.);float hz=pow(1.-ov,1.5)*1.1*(1.-smoothstep(3.,14.,wsH));float w=.08+material.roughness*.9;float sk=mix(1.,smoothstep(hz-w,hz+w,asin(clamp(Rv.y,-1.,1.))+.02),1.-smoothstep(9.,18.,wsH));
  vec3 st=vec3(.075,.062,.052)+vec3(.62,.36,.21)*skB.r*.9;radiance=mix(st,radiance,sk);
  #ifdef USE_CLEARCOAT
  {vec3 Rc=(vec4(reflect(-geometryViewDir,geometryClearcoatNormal),0.)*viewMatrix).xyz;float o2=clamp(skA.r+dot(a1,normalize(Rc.xz+1e-4)),.02,1.);float h2=pow(1.-o2,1.5)*1.1*(1.-smoothstep(3.,14.,wsH));clearcoatRadiance=mix(st,clearcoatRadiance,smoothstep(h2-.07,h2+.07,asin(clamp(Rc.y,-1.,1.))+.02));}
  #endif
 #else
  radiance*=mix(.7,1.,skV);
 #endif
 }
 #endif
`}
{const g=v=>v.toFixed(4),C=T.ShaderChunk,sa=278/57.2958,se=14.5/57.2958;const sv=`vec3(${g(cos(se)*sin(sa))},${g(sin(se))},${g(-cos(se)*cos(sa))})`;
C.fog_pars_vertex='#ifdef USE_FOG\nvarying vec3 vFP;\n#endif';C.fog_vertex='#ifdef USE_FOG\nvFP=mvPosition.xyz;\n#endif';C.fog_pars_fragment='#ifdef USE_FOG\nvarying vec3 vFP;\n#endif';
C.fog_fragment=`#ifdef USE_FOG
 {float d=length(vFP),k=1.-exp(-pow(d*.00235,1.25));float c=max(dot(vFP/d,(viewMatrix*vec4(${sv},0.)).xyz),0.);vec3 h=mix(vec3(.40,.45,.52),vec3(.92,.66,.42),.25+.75*pow(c,2.5))+vec3(1.,.55,.2)*pow(c,14.)*.55;gl_FragColor.rgb=mix(gl_FragColor.rgb,h,min(k,.93));}
 #endif`}
const ANI=min(MOB?4:8,ren.capabilities.getMaxAnisotropy());

function arr(sheets,srgb,size=512){ // [[image,cols,rows],...]
 const cv=document.createElement('canvas');cv.width=cv.height=size;const x=cv.getContext('2d',{willReadFrequently:true}),n=sheets.reduce((a,[,c,r])=>a+c*r,0),d=new Uint8Array(size*size*4*n);let o=0;
 for(const[im,cols,rows]of sheets){const s=(im.width/cols)|0;for(let i=0;i<cols*rows;i++){x.drawImage(im,(i%cols)*s,floor(i/cols)*s,s,s,0,0,size,size);d.set(x.getImageData(0,0,size,size).data,o++*size*size*4)}}
 const t=new T.DataArrayTexture(d,size,size,n);t.format=T.RGBAFormat;t.wrapS=t.wrapT=T.RepeatWrapping;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.generateMipmaps=true;t.anisotropy=ANI;if(srgb)t.colorSpace=T.SRGBColorSpace;t.needsUpdate=true;return t}
function tex(im,srgb,maxs){let s=im;if(maxs&&im.width>maxs){s=document.createElement('canvas');s.width=maxs;s.height=round(im.height*maxs/im.width);s.getContext('2d').drawImage(im,0,0,s.width,s.height)}
 const t=new T.Texture(s);t.flipY=false;if(srgb)t.colorSpace=T.SRGBColorSpace;t.anisotropy=ANI;t.needsUpdate=true;return t}

// ---------------------------------------------------------------- world state
let W,B,H,S,LAP,RT,SEG,TREES,SHR,LN,cum,grid=new Map(),circ=[],nLap;
const uT={value:0},RU={rT:{value:null},rM:{value:new T.Matrix4},rOn:{value:0},uW:{value:.36}};
const f32=a=>new Float32Array(B.slice(W._b+a[0],W._b+a[0]+a[1]*4));
function hAt(x,z){ // world x,z -> smoothed terrain height
 const fx=clamp((x-H.x)/H.s,0,H.w-1.001),fy=clamp((-z-H.y)/H.s,0,H.h-1.001),i=fx|0,j=fy|0,u=fx-i,v=fy-j,k=j*H.w+i,d=H.d;
 return((d[k]*(1-u)+d[k+1]*u)*(1-v)+(d[k+H.w]*(1-u)+d[k+H.w+1]*u)*v)/500-10}
function surf(x,z){const i=((x-S.x)/S.s)|0,j=((-z-S.y)/S.s)|0;return i<0||j<0||i>=S.w||j>=S.h?9:S.d[j*S.w+i]}
function raised(x,z){const fx=(x-S.x)/S.s-.5,fy=(-z-S.y)/S.s-.5,i=floor(fx),j=floor(fy),u=fx-i,v=fy-j;if(i<0||j<0||i>S.w-2||j>S.h-2)return 1;const g=(a,b)=>S.d[b*S.w+a]&8?1:0;return(g(i,j)*(1-u)+g(i+1,j)*u)*(1-v)+(g(i,j+1)*(1-u)+g(i+1,j+1)*u)*v}
let RC;function humpAt(x,z){const n=RT.length/2;let b=1e9,k=0;const c=RC??0;for(let i=0;i<n;i+=1){const dx=RT[i*2]-x,dz=-RT[i*2+1]-z,d=dx*dx+dz*dz;if(d<b){b=d;k=i}}
 if(b>40)return 0;const ds=W.rl/(n-1);let i=min(max(k,1),n-2),tx=(RT[i*2+2]-RT[i*2-2]),tz=-(RT[i*2+3]-RT[i*2-1]),l=hypot(tx,tz);const s=k*ds+((x-RT[k*2])*tx+(z+RT[k*2+1])*tz)/l;
 for(const[a,e]of W.hump)if(s>a&&s<e){const r=min(1.1,(e-a)/2);return .10*clamp(min(s-a,e-s)/r,0,1)}return 0}
const gnd=(x,z,h)=>hAt(x,z)+raised(x,z)*.11+(h||0);

function unpackV(o,n,uv){const s=new Uint8Array(B,W._b+o,n*(uv?20:16));let p=0; // one compact array per attribute
 const w=k=>{const d=new Int16Array(n*k);for(let c=0;c<k;c++){let a=0;for(let i=0,j=c;i<n;i++,j+=k){const z=s[p+i]|s[p+n+i]<<8;a=(a+((z>>>1)^-(z&1)))|0;d[j]=a}p+=2*n}return d},b=A=>{const d=new A(n*4);for(let c=0;c<4;c++){let a=0;for(let i=0,j=c;i<n;i++,j+=4){a=(a+s[p+i])&255;d[j]=a}p+=n}return d};
 return[w(4),b(Int8Array),uv?w(2):null,b(Uint8Array)]}
function unpackI(o,n){const s=new Uint8Array(B,W._b+o,n*3),d=new Uint32Array(n);let h=0;for(let i=0;i<n;i++){const r=s[i]|s[n+i]<<8|s[2*n+i]<<16,v=h-r;d[i]=v;if(v===h)h++}return d}
function chunkGeo(c,bld){const g=new T.BufferGeometry(),[P,N,U,D]=unpackV(c.v[0],c.n,bld),drop=function(){this.array=null};
 g.setAttribute('position',new T.BufferAttribute(P,4));const nb=new T.InterleavedBuffer(N,4);g.setAttribute('normal',new T.InterleavedBufferAttribute(nb,3,0,true));
 if(bld){g.setAttribute('aU',new T.BufferAttribute(U,2));g.setAttribute('aH',new T.InterleavedBufferAttribute(nb,1,3,true))}g.setAttribute('aD',new T.BufferAttribute(D,4));
 g.setIndex(new T.BufferAttribute(c.n<65536?new Uint16Array(unpackI(c.i[0],c.i[1])):unpackI(c.i[0],c.i[1]),1));return g}

function patch(m,v0,v1,f0,fcol,frough,fnorm,extra){m.onBeforeCompile=s=>{Object.assign(s.uniforms,GU,extra||{});
 s.vertexShader=v0+'\n'+s.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\n'+v1);
 s.fragmentShader=f0+'\n'+s.fragmentShader.replace('#include <map_fragment>',fcol).replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n'+frough).replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\n'+(m.userData.metal||'')).replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n'+(fnorm||'')).replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n'+(m.userData.emis||''))};m.customProgramCacheKey=()=>m.uuid;return m}

let sun,det0=0;const chunks=[],worldU={};
async function build(){
 const L={},[wb,...ims]=await Promise.all(Object.entries(FILES).map(([k,[u,s]])=>k==='w'?get(u,s):img(u,s)));
 Object.keys(FILES).slice(1).forEach((k,i)=>L[k]=ims[i]);
 $('lt').textContent='Huizen, bomen en klinkers worden neergezet';await new Promise(r=>setTimeout(r,30));
 const bs=JSON.parse(await wb.text()).map(q=>atob(q)),u8=new Uint8Array(bs.reduce((a,q)=>a+q.length,0));{let o=0;for(const q of bs)for(let i=0;i<q.length;i++)u8[o++]=q.charCodeAt(i)}
 B=await new Response(new Blob([u8]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer();
 const jl=new Uint32Array(B,0,1)[0];W=JSON.parse(new TextDecoder().decode(new Uint8Array(B,4,jl)));W._b=4+jl;
 H={...W.H,d:new Uint16Array(B.slice(W._b+W.H.o[0],W._b+W.H.o[0]+W.H.o[1]*2))};S={...W.S,d:new Uint8Array(B.slice(W._b+W.S.o[0],W._b+W.S.o[0]+W.S.o[1]))};
 LAP=f32(W.lap);for(const q of W.verkeer)q.p=f32(q.p);RT=f32(W.route);SEG=f32(W.segs);TREES=f32(W.trees);SHR=f32(W.shrubs);
 W.rl=0;for(let i=1;i<RT.length/2;i++)W.rl+=hypot(RT[i*2]-RT[i*2-2],RT[i*2+1]-RT[i*2-1]);
 // sky + light
 {const E=L.env,c=document.createElement('canvas');c.width=E.width;c.height=E.height;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(E,0,0);const q=x.getImageData(0,0,c.width,c.height).data,w=c.width,h=c.height,o=new Uint16Array(w*h*4),lut=[...Array(256)].map((_,i)=>T.DataUtils.toHalfFloat((i/255)**2.2*1.6)),one=T.DataUtils.toHalfFloat(1);for(let j=0;j<h;j++)for(let i=0;i<w;i++){const k=(j*w+i)*4,m=((h-1-j)*w+i)*4;o[m]=lut[q[k]];o[m+1]=lut[q[k+1]];o[m+2]=lut[q[k+2]];o[m+3]=one}
 const et=new T.DataTexture(o,w,h,T.RGBAFormat,T.HalfFloatType);et.mapping=T.EquirectangularReflectionMapping;et.minFilter=et.magFilter=T.LinearFilter;et.wrapS=T.RepeatWrapping;et.needsUpdate=true;const pm=new T.PMREMGenerator(ren);scene.environment=pm.fromEquirectangular(et).texture;scene.environmentIntensity=1.25;pm.dispose()}
 const st=tex(L.sky,false);st.wrapS=T.RepeatWrapping;
 const skyM=new T.Mesh(new T.SphereGeometry(1200,48,24),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,fog:false,uniforms:{t:{value:st},sd:{value:SUN}},vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`varying vec3 d;uniform sampler2D t;uniform vec3 sd;
 void main(){vec3 n=normalize(d);vec2 uv=vec2(atan(n.x,-n.z)/6.2831853+.5,clamp((1.5707963-asin(clamp(n.y,-1.,1.)))/1.7180599,.001,.999));vec3 c=pow(textureGrad(t,uv,vec2(.0003,0.),vec2(0.,.0003)).rgb,vec3(2.2))*1.6;float s=max(dot(n,sd),0.);c+=vec3(1.,.74,.42)*(smoothstep(.99985,.99994,s)*26.+pow(s,900.)*3.+pow(s,90.)*.45);gl_FragColor=vec4(c,1.);}`}));skyM.renderOrder=-1;skyM.frustumCulled=false;scene.add(skyM);worldU.sky=skyM;
 sun=new T.DirectionalLight(0xffb877,6.4);sun.castShadow=true;const ss=MOB?1536:3072,sr=MOB?46:64;sun.shadow.mapSize.set(ss,ss);Object.assign(sun.shadow.camera,{left:-sr,right:sr,top:sr,bottom:-sr,near:1,far:330});sun.shadow.bias=-.0004;sun.shadow.normalBias=.05;sun.shadow.radius=1.6;sun.userData.r=sr;scene.add(sun,sun.target);
 const gA=arr([[L.ga,4,3]],true),gN=arr([[L.gn,4,3]],false),fA=arr([[L.fa,4,5]],true,MOB?256:512),fN=arr([[L.fn,4,5]],false,MOB?256:512),mA=arr([[L.ma,4,1]],true),mN=arr([[L.mn,4,1]],false),or=tex(L.or,true,MOB?2048:3840);
 {const f=i=>{const t=tex(i,false);t.generateMipmaps=false;t.minFilter=T.LinearFilter;t.anisotropy=1;return t};GU.giA.value=f(L.ia);GU.giB.value=f(L.ib);const q=W.bbox;GU.giR.value.set(q[0],-q[3],1/(q[2]-q[0]),1/(q[3]-q[1]));const d=new Uint16Array(H.w*H.h);for(let i=0;i<d.length;i++)d[i]=T.DataUtils.toHalfFloat(H.d[i]/500-10);const t=new T.DataTexture(d,H.w,H.h,T.RedFormat,T.HalfFloatType);t.minFilter=t.magFilter=T.LinearFilter;t.needsUpdate=true;GU.giH.value=t;GU.giK.value.set(1/H.s/H.w,(.5-H.x/H.s)/H.w,-1/H.s/H.h,(.5-H.y/H.s)/H.h)}
 const bb=W.bbox,oU={oT:{value:or},bb:{value:new T.Vector4(bb[0],bb[1],bb[2]-bb[0],bb[3]-bb[1])}};
 const noise=`float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}uniform sampler2D nzT;float vn(vec2 p){return texture2D(nzT,p*.015625).r;}
 vec3 ortho(vec2 w){return texture2D(oT,vec2((w.x-bb.x)/bb.z,1.-(-w.y-bb.y)/bb.w)).rgb;}`;
 // ground
 const gm=patch(new T.MeshStandardMaterial({roughness:1}),'attribute vec4 aD;varying vec3 vW;varying vec4 vD;','vW=(modelMatrix*vec4(transformed,1.)).xyz;vD=aD;',
 `precision highp sampler2DArray;uniform sampler2DArray gA,gN;uniform sampler2D oT;uniform vec4 bb;varying vec3 vW;varying vec4 vD;${noise}
 uniform sampler2D rT;uniform mat4 rM;uniform float rOn,uW;float pud,dmp;const float SC[12]=float[12](.42,.36,.62,.6,.83,.4,.45,.5,.4,1.,.3,.35);vec3 gn;float gr;vec2 gax;`,
 `int L=int(vD.x+.5);float an=vD.y*3.14159265/255.;vec2 ax=vec2(cos(an),-sin(an));gax=ax;vec2 bx=vec2(ax.y,-ax.x);
 vec2 p=vW.xz;vec2 uv=vec2(dot(p,bx),dot(p,ax))*SC[L];
 if(L==9){vec3 c=ortho(p);diffuseColor.rgb=c*1.05;gn=vec3(.5,.5,.95);}
 else{vec3 c=texture(gA,vec3(uv,float(L))).rgb;gn=texture(gN,vec3(uv,float(L))).rgb;float n=vn(p*.16)*.6+vn(p*.9)*.4;c*=.86+.28*n;c*=vD.z/128.;
  if(L==5){c*=vec3(1.45,1.28,1.25);c=mix(c,c*vec3(1.25,1.12,.8),smoothstep(.5,.85,vn(p*.07+9.)));}
  if(L<4){float g=vn(p*.35+3.);c*=mix(1.,.9,smoothstep(.55,.9,g));}
  if(L==0||L==2)c*=1.06;if(L==1){float g=dot(c,vec3(.34));c=mix(vec3(g)*vec3(1.08,1.0,.94),c,.60)*(1.02+.22*vn(p*.12+31.));c=mix(c,vec3(g*1.02),smoothstep(.52,.9,vn(vec2(dot(p,ax)*.05,dot(p,bx)*.9)+4.))*.35);}
  if(L<5||L==11||L==7){float q=vn(p*.21+4.)*.5+vn(p*.83)*.32+vn(p*3.1)*.18;float road=L<4?1.:.55;float on=step(.01,uW);pud=smoothstep(.715,.745,q)*step(float(L),3.5)*on*.85;dmp=road*smoothstep(.34,.66,q+.10*(1.-gn.z))*uW;float cr=0.;if(L<2){vec2 g=p*.55+vec2(vn(p*1.7),vn(p*1.7+7.))*.9;cr=.7*(1.-smoothstep(.0,.013,abs(vn(g)-.5)));cr*=smoothstep(.45,.7,vn(p*.09+2.));}c*=1.-.5*cr;c*=mix(1.,.50,dmp);c*=mix(1.,.62,pud);}
  diffuseColor.rgb=c;}`,'roughnessFactor=mix(clamp(gn.z,.3,1.),.36,dmp*.9);roughnessFactor=mix(roughnessFactor,.07,pud);',`{vec2 q=(gn.xy*2.-1.);vec3 wn=vec3(gax.y*q.x+gax.x*q.y,0.,-gax.x*q.x+gax.y*q.y);normal=normalize(normal+(viewMatrix*vec4(wn,0.)).xyz*.9*(1.-.97*pud));}`,{gA:{value:gA},gN:{value:gN},...oU,...RU});
 {const f=gm.onBeforeCompile;gm.onBeforeCompile=q=>{f(q);q.fragmentShader=q.fragmentShader.replace('#include <lights_fragment_end>','#include <lights_fragment_end>\nif(rOn>.5)reflectedLight.indirectSpecular*=1.-max(pud,dmp*.7);').replace('#include <opaque_fragment>',`if(rOn>.5&&dmp>.02){vec3 V=normalize(cameraPosition-vW);vec2 rp=(vec2(vn(vW.xz*5.),vn(vW.xz*5.+9.))-.5)*.012+(gn.xy*2.-1.)*.10*(1.-pud);vec4 q=rM*vec4(vW,1.);vec2 u=q.xy/q.w+rp;float ld=mix(3.4,.6,pud);vec3 r=textureLod(rT,u,ld).rgb;if(pud<.9)r=(r+textureLod(rT,u+vec2(0.,.03),ld).rgb+textureLod(rT,u+vec2(0.,-.03),ld).rgb+textureLod(rT,u+vec2(0.,.065),ld).rgb)*.25;
  float F=.025+.975*pow(1.-clamp(V.y,0.,1.),5.);float am=mix(dmp*.55,.9,pud)*F;am*=smoothstep(140.,70.,length(cameraPosition-vW));outgoingLight=outgoingLight*(1.-am)+min(r,vec3(6.))*am;}
 #include <opaque_fragment>`)}}
 // buildings
 const bmat=new T.MeshStandardMaterial({roughness:1,metalness:0,side:T.DoubleSide});bmat.userData.metal='metalnessFactor=glass*.5;';bmat.userData.emis='totalEmissiveRadiance+=winL;';
 patch(bmat,'attribute vec2 aU;attribute float aH;attribute vec4 aD;varying float vH;varying vec2 vU;varying vec3 vW;varying vec3 vNw;varying vec4 vD;','vH=aH*12.7;vU=aU/256.;vW=(modelMatrix*vec4(transformed,1.)).xyz;vD=aD;vNw=normal;',
 `precision highp sampler2DArray;uniform sampler2DArray fA,fN,mA,mN;uniform sampler2D oT;uniform vec4 bb;varying float vH;varying vec2 vU;varying vec3 vW;varying vec3 vNw;varying vec4 vD;${noise}
 float glass,rgh;vec2 fnn;vec3 winL;`,
 `glass=0.;winL=vec3(0.);rgh=.88;fnn=vec2(0.);vec3 tint=vD.yzw/255.;tint*=tint;float L=vD.x;
 if(L>250.){vec3 c=ortho(vW.xz);float sl=1.-abs(vNw.y);float w=vU.y;if(w>.01){float l0=pow(max(vU.x*256./255.,.05),2.2);float rel=clamp(dot(c,vec3(.33))/l0,.45,1.7);c=mix(c,tint*sqrt(rel),clamp(w,0.,1.));}float lum=dot(c,vec3(.33));
  c=max(mix(vec3(lum),c,1.2),0.)*mix(1.,.9,step(.12,sl))*1.05;if(sl>.08){vec2 hd=normalize(vNw.xz+1e-4);vec2 q=vec2(dot(vW.xz,vec2(-hd.y,hd.x))/2.,vW.y/max(sqrt(1.-vNw.y*vNw.y),.2)/2.1);vec3 t=texture(mA,vec3(q,2.)).rgb*2.857,n=texture(mN,vec3(q,2.)).rgb;c*=t*(.84+.32*vn(vW.xz*.55+vW.y));fnn=(n.xy*2.-1.)*1.15;}
  diffuseColor.rgb=c;rgh=.82;}
 else if(L>23.5){vec2 e=min(vU,1.-vU)*vec2(1.,1.65);float fr=step(min(e.x,e.y),.018);vec2 g=abs(fract(vU*vec2(6.,10.))-.5);float aw=clamp(fwidth(vU.x)*6.*1.2,0.,.5);float ln=smoothstep(.485-aw,.497,max(g.x,g.y))*(1.-aw*1.6);vec3 c=mix(vec3(.010,.013,.022),vec3(.05,.055,.065),ln*.7);diffuseColor.rgb=mix(c,vec3(.03),fr);rgh=.12;glass=0.;}
 else if(L>19.5){float l=floor(L+.5);vec2 uu=vU,d1=dFdx(vU),d2=dFdy(vU);if(l<21.5){vec2 k=floor(uu);uu+=vec2(floor(h21(k+3.7)*8.)/8.,floor(h21(k+9.1)*7.)/7.);}vec3 c=textureGrad(mA,vec3(uu,l-20.),d1,d2).rgb*2.857,n=textureGrad(mN,vec3(uu,l-20.),d1,d2).rgb;fnn=(n.xy*2.-1.)*(l<21.5?.9:.6);vec2 w=vec2(dot(vW.xz,vec2(vNw.z,-vNw.x)),vW.y);
  float big=vn(w*vec2(.28,.45)+3.)*.6+vn(w*vec2(1.3,1.1))*.4,str=vn(vec2(w.x*3.7,w.y*.22+7.));
  if(l<21.5){vec3 mt=l<20.5?vec3(.150,.132,.110):vec3(.235,.222,.200);c=mix(mt*c,tint*c,n.z);c*=.80+.40*big;c*=1.-.20*smoothstep(.55,.95,str);c=mix(c,vec3(dot(c,vec3(.33)))*vec3(1.5,1.45,1.35),smoothstep(.72,.95,vn(w*vec2(.7,.5)+20.))*.22);rgh=.93;}
  else{c*=tint*(.82+.36*big);c*=1.-.25*smoothstep(.5,.95,str);rgh=.85;}
  float bs=smoothstep(.75+.5*big,.0,vH);c*=mix(1.,.66,bs);c=mix(c,c*vec3(.86,1.02,.72),smoothstep(.35,.0,vH)*.6);diffuseColor.rgb=c;}
 else{float lay=L+.5;lay=floor(lay);vec2 u=vU;if(lay<11.5&&u.y>=1.)lay+=1.;else if(lay>15.5&&lay<16.5&&u.y>=1.)lay=7.;
  vec2 dx=dFdx(vU),dy=dFdy(vU);if(lay<11.5&&h21(vec2(floor(u.x),floor(u.y)+floor(vW.x*.03)))>.5&&u.y>=1.){u.x=1.-fract(u.x);dx.x=-dx.x;dy.x=-dy.x;}
  vec3 c=textureGrad(fA,vec3(u,lay),dx,dy).rgb,n=textureGrad(fN,vec3(u,lay),dx,dy).rgb;float m=n.z;fnn=(n.xy*2.-1.);
  float br=smoothstep(.7,.9,m);glass=1.-smoothstep(.12,.3,m);
  float solid=step(11.5,lay)*step(lay,14.5);vec3 tc=c*tint*1.75;c=mix(c,tc,max(br,solid));
  if(lay<11.5&&glass<.5&&br<.5&&h21(floor(vU*vec2(1.,.5))+floor(vW.xz*.12))>.62&&c.b<c.r+.02)c*=vec3(.92,.94,.97);
  float hgt=vU.y*2.85;c*=mix(.62,1.,smoothstep(0.,1.1,hgt));c*=.9+.2*vn(vec2(vU.x*1.7+vW.x*.1,vU.y*.8));
  diffuseColor.rgb=c;rgh=mix(mix(.55,.92,br),.04,glass);if(lay<11.5||lay>15.5){float hh=h21(floor(vU)+floor(vW.xz*.09)*3.);if(hh>.80)winL=glass*c*vec3(3.4,1.9,.8)*(1.+(hh-.8)*4.)+glass*vec3(.10,.05,.015);}}`,
 'roughnessFactor=rgh;',`{vec3 wn=normalize(vNw);vec3 tx=normalize(vec3(wn.z,0.,-wn.x)+1e-5);vec3 ty=vNw.y>.1?normalize(cross(wn,tx))*sign(cross(wn,tx).y):vec3(0.,1.,0.);normal=normalize(normal+(viewMatrix*vec4(tx*fnn.x+ty*fnn.y,0.)).xyz*(gl_FrontFacing?1.:-1.)*.95);if(glass>.5){normal=normalize(normal+(viewMatrix*vec4(tx*(vn(vU*3.)-.5)+ty*(vn(vU*3.+7.)-.5),0.)).xyz*.06);}}`,{fA:{value:fA},fN:{value:fN},mA:{value:mA},mN:{value:mN},...oU});
 const pmA=new T.MeshStandardMaterial({color:0xe2e0d8,roughness:.6,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4});
 patch(pmA,'varying vec3 vW;','vW=(modelMatrix*vec4(transformed,1.)).xyz;',`varying vec3 vW;uniform sampler2D oT;uniform vec4 bb;${noise}`,'{float w=vn(vW.xz*9.)*.6+vn(vW.xz*31.)*.4;diffuseColor.rgb*=.62+.5*w;}','','',oU);
 const pmB=new T.MeshStandardMaterial({vertexColors:true,roughness:.6,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-6});
 patch(pmB,'varying vec3 vW;','vW=(modelMatrix*vec4(transformed,1.)).xyz;',`varying vec3 vW;uniform sampler2D oT;uniform vec4 bb;${noise}`,'{float w=vn(vW.xz*9.)*.6+vn(vW.xz*31.)*.4;diffuseColor.rgb*=.62+.5*w;}','','',oU);
 vakM=new T.Mesh(new T.BufferGeometry,pmB);vakM.receiveShadow=true;vakM.renderOrder=1;scene.add(vakM);noRefl.push(vakM);
 const wm=new T.MeshStandardMaterial({color:0x223328,roughness:.07,metalness:.25});
 patch(wm,'varying vec3 vW;','vW=(modelMatrix*vec4(transformed,1.)).xyz;',`varying vec3 vW;uniform float uT;uniform sampler2D oT;uniform vec4 bb;${noise}`,'','',`{vec2 p=vW.xz;float t=uT;vec2 g=vec2(vn(p*1.3+t*.5)-vn(p*1.3+vec2(.3,0.)+t*.5),vn(p*1.3+t*.4)-vn(p*1.3+vec2(0.,.3)+t*.4))+.5*vec2(vn(p*3.7-t*.8)-vn(p*3.7+vec2(.3,0.)-t*.8),vn(p*3.7-t)-vn(p*3.7+vec2(0.,.3)-t));normal=normalize(normal+(viewMatrix*vec4(g.x,0.,g.y,0.)).xyz*.35);}`,{...oU,uT});
 const add=(list,mat,bld,cast,ord)=>{for(const c of list){const m=new T.Mesh(chunkGeo(c,bld),mat);m.scale.setScalar(1/200);m.position.set(...c.o);m.castShadow=cast;m.receiveShadow=true;m.matrixAutoUpdate=false;m.updateMatrix();m.updateMatrixWorld();m.geometry.computeBoundingSphere();m.renderOrder=ord||0;scene.add(m);chunks.push(m);if(!bld)noRefl.push(m)}};
 add(W.ground,gm,0,false);add(W.bld,bmat,1,true);det0=chunks.length;add(W.det,bmat,1,!MOB);for(let i=det0;i<chunks.length;i++){chunks[i].userData.r=MOB?170:300;noRefl.push(chunks[i])}openings(noise,mA,mN);add(W.paint,pmA,0,false,1);add(W.water,wm,0,false);
 B=null;
 // colliders
 const put=(s)=>{const x0=floor(min(s[0],s[2])/8),x1=floor(max(s[0],s[2])/8),y0=floor(min(s[1],s[3])/8),y1=floor(max(s[1],s[3])/8);for(let i=x0;i<=x1;i++)for(let j=y0;j<=y1;j++){const k=i*4096+j;(grid.get(k)||grid.set(k,[]).get(k)).push(s)}};W.put=put;
 for(let i=0;i<SEG.length;i+=4)put([SEG[i],-SEG[i+1],SEG[i+2],-SEG[i+3]]);
 const pc=(x,z,r,t)=>put([x,z,x,z,r,t||0]);
 for(let i=0;i<TREES.length;i+=7)if(TREES[i+6])pc(TREES[i],-TREES[i+1],.14+TREES[i+3]*.016);
 for(const l of W.lamps)pc(l[0],-l[1],.12);for(const l of W.bol)pc(l[0],-l[1],.12);for(const l of W.bins)pc(l[0],-l[1],.6);for(const l of W.bench)pc(l[0],-l[1],.6);
 W.abri??=[];W.halte??=[];for(const c of W.cars){const L_=c[4]===2?1.5:1.25;for(const k of[-1,0,1])pc(c[0]+cos(c[3])*k*L_,-(c[1]+sin(c[3])*k*L_),.9)}
 pc(W.cs[0],-W.cs[1],9.6);pc(W.cw[0],-W.cw[1],0.1);
 // lap
 nLap=LAP.length/2;LN=[];cum=[0];for(let i=0;i<nLap;i++)LN.push({x:LAP[i*2],z:-LAP[i*2+1]});
 for(let i=0;i<nLap;i++){const a=LN[(i+nLap-1)%nLap],b=LN[(i+1)%nLap],l=hypot(b.x-a.x,b.z-a.z);LN[i].tx=(b.x-a.x)/l;LN[i].tz=(b.z-a.z)/l}
 for(let i=0;i<nLap;i++){const a=LN[i],b=LN[(i+1)%nLap];cum.push(cum[i]+hypot(b.x-a.x,b.z-a.z));a.k=abs(a.tx*b.tz-a.tz*b.tx)/2}
 W.ll=cum[nLap];for(let i=0;i<nLap;i++){let k=0;for(let j=-2;j<3;j++)k+=LN[(i+j+nLap)%nLap].k;LN[i].k2=k/5}profile();
 nature(L);verge(L);furniture();cars();
}
// ---------------------------------------------------------------- openings: windows, doors, shop fronts (one quad each; frames, curtains and rooms are worked out per pixel)
const opn=[];
const GI_C=`const vec3 FCOL[11]=vec3[11](vec3(.80,.78,.72),vec3(.74,.66,.48),vec3(.028,.070,.045),vec3(.042,.046,.052),vec3(.22,.42,.36),vec3(.22,.105,.045),vec3(.014,.014,.016),vec3(.32,.33,.34),vec3(.035,.072,.17),vec3(.22,.022,.020),vec3(.50,.30,.07));`;
function openings(noise,fA,fN){
 const R=new Int16Array(B,W._b+W.ops[0],W.ops[1]),n=R.length/14,cell=new Map(),u16=v=>v&65535;
 for(let i=0;i<n;i++){const k=floor(R[i*14]*.02/90)*1000+floor(R[i*14+2]*.02/90);(cell.get(k)||cell.set(k,[]).get(k)).push(i)}
 // quad for the pane
 const qg=new T.PlaneGeometry(1,1);
 // edges of the opening: reveals, sill, lintel. corner (0/1), offset (m), depth factor + depth offset, part
 const c=[],o=[],z=[],nn=[],ix=[];const Q=(v,nx,ny,nz,p)=>{const b=c.length/2;for(const[cx,cy,ox,oy,zd,zo]of v){c.push(cx,cy);o.push(ox,oy,p);z.push(zd,zo);nn.push(nx,ny,nz)}ix.push(b,b+1,b+2,b,b+2,b+3)};
 Q([[0,0,-1,-1,0,0],[0,0,-1,-1,1,0],[0,1,-1,1,1,0],[0,1,-1,1,0,0]],1,0,0,0);Q([[1,0,1,-1,1,0],[1,0,1,-1,0,0],[1,1,1,1,0,0],[1,1,1,1,1,0]],-1,0,0,0);
 Q([[0,1,-1,1,1,0],[1,1,1,1,1,0],[1,1,1,1,0,0],[0,1,-1,1,0,0]],0,-1,0,0);
 Q([[0,0,-1,0,0,1],[1,0,1,0,0,1],[1,0,1,0,1,0],[0,0,-1,0,1,0]],0,1,.12,1);Q([[0,0,-1,-1,0,1],[1,0,1,-1,0,1],[1,0,1,0,0,1],[0,0,-1,0,0,1]],0,0,1,1);
 Q([[0,0,-1,-1,0,0],[1,0,1,-1,0,0],[1,0,1,-1,0,1],[0,0,-1,-1,0,1]],0,-1,0,1);Q([[0,0,-1,-1,0,0],[0,0,-1,-1,0,1],[0,0,-1,0,0,1],[0,0,-1,0,0,0]],-1,0,0,1);Q([[1,0,1,-1,0,1],[1,0,1,-1,0,0],[1,0,1,0,0,0],[1,0,1,0,0,1]],1,0,0,1);
 Q([[0,1,-1,0,0,2],[1,1,1,0,0,2],[1,1,1,1,0,2],[0,1,-1,1,0,2]],0,0,1,2);
 const tg=new T.BufferGeometry;tg.setAttribute('position',new T.Float32BufferAttribute(new Float32Array(c.length/2*3),3));tg.setAttribute('normal',new T.Float32BufferAttribute(nn,3));tg.setAttribute('aC',new T.Float32BufferAttribute(c,2));tg.setAttribute('aO',new T.Float32BufferAttribute(o,3));tg.setAttribute('aZ',new T.Float32BufferAttribute(z,2));tg.setIndex(ix);
 const V0='attribute vec4 iP,iS,iK,iQ,iT;varying vec2 vL;varying vec3 vWp;flat varying vec4 vS,vK,vQ,vT;flat varying vec3 vU3;\n';
 const VB=`vec2 cu=vec2(cos(iP.w),sin(iP.w));vec3 U3=vec3(cu.x,0.,-cu.y),N3=vec3(cu.y,0.,cu.x);`;
 const VP=`vec3 transformed=iP.xyz+U3*(position.x*(iS.x+.06))+vec3(0.,(position.y+.5)*(iS.y+.06)-.03,0.)-N3*iS.z;`;
 const wm=new T.MeshStandardMaterial({roughness:1,metalness:0});wm.defines.GI_WIN='';
 wm.onBeforeCompile=s=>{Object.assign(s.uniforms,GU,{fA:{value:fA}});
  s.vertexShader=V0+s.vertexShader.replace('#include <beginnormal_vertex>',VB+'vec3 objectNormal=N3;').replace('#include <begin_vertex>',VP+'vL=vec2(position.x*(iS.x+.06)+iS.x*.5,(position.y+.5)*(iS.y+.06)-.03);vS=iS;vK=iK;vQ=iQ;vT=iT;vU3=U3;vWp=transformed;');
  s.fragmentShader=V0.replace(/attribute[^;]+;/,'')+noise.replace(/vec3 ortho[\s\S]*$/,'')+GI_C+`
  float gR,gG;vec3 gE;vec2 gN;vec3 gHz;
  float sdB(vec2 p,vec2 c,vec2 h){vec2 q=abs(p-c)-h;return max(q.x,q.y);}
  float h1(float a){return fract(sin(a*127.1+vQ.w*3.7)*43758.55);}
  float pane(vec2 p,vec2 S,float nx,float ny,float tr,float tn,float fw,float mw,out vec2 id){
   vec2 a=vec2(fw-mw*.5),b=S-a;float yt=tr>0.?mix(b.y,a.y,tr):b.y+1.;bool up=p.y>yt;vec2 lo=up?vec2(a.x,yt):a,hi=up?b:vec2(b.x,min(yt,b.y));
   float cx=up&&tn>0.?nx*tn:nx,cy=up?(tn>0.?2.:1.):ny;vec2 cs=(hi-lo)/vec2(cx,cy),i=clamp(floor((p-lo)/cs),vec2(0.),vec2(cx,cy)-1.);id=i+(up?vec2(0.,20.):vec2(0.));
   vec2 c=lo+(i+.5)*cs;float m=up&&tn>0.?.022:mw;float d=sdB(p,c,cs*.5-m*.5);
   if(up&&tn>0.){float ml=(hi.x-lo.x)/nx,ic=clamp(floor((p.x-lo.x)/ml),0.,nx-1.);d=max(d,sdB(p,vec2(lo.x+(ic+.5)*ml,(lo.y+hi.y)*.5),vec2(ml,hi.y-lo.y)*.5-mw*.5));}
   else if(h1(i.x+i.y*7.+3.)>.52)d+=.045; // light that opens: thicker sash
   return d;}
  vec3 room(vec2 p,vec3 V,vec2 S,float sill,bool shop){
   vec3 r=-V;r.xy+=1e-4;float x0=-.35-h1(1.)*.9,x1=S.x+.35+h1(2.)*.9,y0=-sill,y1=S.y+.3,dz=shop?6.:2.6+h1(3.)*2.4;
   float tx=((r.x>0.?x1:x0)-p.x)/r.x,ty=((r.y>0.?y1:y0)-p.y)/r.y,tz=dz/V.z,t=min(tx,min(ty,tz));vec3 q=vec3(p,0.)+r*t;
   float w=h1(4.);vec3 wall=w<.4?vec3(.62,.57,.48):w<.7?vec3(.50,.52,.46):w<.86?vec3(.55,.42,.30):vec3(.30,.36,.40);vec3 c=wall;
   if(t==ty)c=r.y>0.?vec3(.74,.72,.67):vec3(.26,.17,.10);
   else if(t==tz){float k=floor(q.x*1.1+h1(5.)*4.);float a=h1(k+9.);if(q.y<-sill+1.0+a*.9&&a>.35)c=mix(vec3(.10,.065,.04),vec3(.30,.27,.24),step(.72,a));else if(a>.55&&sdB(q.xy,vec2((k+.5-h1(5.)*4.)/1.1,.75+a*.2),vec2(.22+.1*a,.26))<0.)c=vec3(.16,.13,.11)+.25*vec3(a,h1(k+2.),h1(k+3.));}
   float L=(.10+.90*exp(q.z*.55))*(shop?.9:.42);vec3 lit=vec3(.62,.72,.86)*L;
   if(shop){lit+=vec3(1.0,.88,.68)*.62;float y=q.y+sill;if(t==tz&&y<2.05){float r=floor(y/.42),g=floor(q.x*(3.2+r*.7)+r*2.7),k=h1(g*1.3+r*7.+20.),f=fract(y/.42);if(f<.09)c=vec3(.30,.26,.21);else if(k>.22&&f<.25+.65*h1(g+r+3.)){vec3 m=vec3(h1(g+r*3.+1.),h1(g+r*5.+2.),h1(g+r*7.+3.));c=mix(vec3(dot(m,vec3(.33))),m,.45)*.42+.05;}else c*=.55;}else if(t==ty&&r.y>0.){float l=smoothstep(.42,.5,abs(fract(q.z*.55)-.5)+.02);c=mix(c,vec3(2.2,2.0,1.7),l*step(.3,fract(q.x*.7)));}}
   else if(h1(6.)>.80){vec3 lp=vec3(mix(x0,x1,.3+.4*h1(7.)),1.25,-dz*.55);lit+=vec3(1.,.60,.26)*1.05/(.45+dot(q-lp,q-lp)*.5);}
   return c*lit;}
`+s.fragmentShader.replace('#include <map_fragment>',`
  {vec3 N3=vec3(-vU3.z,0.,vU3.x);vec3 Vw=normalize(cameraPosition-vWp),V=vec3(dot(Vw,vU3),Vw.y,max(dot(Vw,N3),.06));vec2 S=vS.xy,p=vL;float kind=vK.x,sd=vQ.w,sill=clamp(vS.w,0.,1.2);
  float aa=max(fwidth(p.x),fwidth(p.y))*.7+1e-4;vec3 fc=FCOL[int(vQ.y+.5)],lc=FCOL[int(vQ.z+.5)];gE=vec3(0.);gN=vec2(0.);gG=0.;gR=.42;vec3 col=fc;
  bool old=vK.w>0.;vec2 vz=V.xy/V.z;vec2 id,id2;float fw=old?.075:.065,mw=.07;
  float d;bool glass=true;vec2 gp=p;float nx=vK.y,ny=vK.z,tr=vK.w,tn=vQ.x;bool shop=kind==4.;vec2 oS=S;float yb=0.;
  if(kind==1.){ // front door
   float yt=tr>0.?S.y*(1.-tr):S.y-.06;if(p.y>yt-.03&&tr>0.){p.y-=yt-.03;S.y-=yt-.03;yb=yt-.03;nx=tn>0.?3.:1.;ny=1.;tr=0.;fw=.06;mw=.03;d=pane(p,S,nx,ny,0.,0.,fw,mw,id);}
   else{glass=false;float st=mod(sd,4.);vec2 c=vec2(S.x*.5,yt*.5),hs=vec2(S.x*.5-.075,yt*.5-.02);float e=sdB(p,c,hs);
    float lf=smoothstep(aa,-aa,e);col=mix(fc,lc,lf);gR=.38;float g=0.;vec2 l=p-vec2(S.x*.5,0.);float gl,pn=1.,yy=yt-2.02;
    if(st<1.){gl=sdB(l,vec2(0.,1.52+yy),vec2(.25,.27));gl=max(gl,-(min(abs(l.x-.083),abs(l.x+.083))-.013));pn=min(sdB(l,vec2(0.,.55),vec2(.27,.38)),1.);}
    else if(st<2.){gl=sdB(l,vec2(-.20,1.15),vec2(.07,.66));}
    else if(st<3.){gl=sdB(l,vec2(0.,1.58+yy),vec2(.14,.14));float k=abs(fract(l.x/.115)-.5)*.115;pn=k-.004>0.?.02:-.001;col*=mix(1.,.55,smoothstep(.006+aa,.0,k)*lf*(1.-smoothstep(.02,.05,aa)));pn=1.;}
    else{gl=sdB(l,vec2(0.,1.36+yy*.7),vec2(.29,.52));pn=min(sdB(l,vec2(0.,.42),vec2(.29,.26)),1.);}
    if(lf>.5){float bv=smoothstep(.022+aa,.0,abs(pn))*(1.-smoothstep(.012,.05,aa));col*=1.-.42*bv;}
    float ga=smoothstep(aa,-aa,gl)*lf;if(ga>.5){vec2 q=l-vz*.03;col=vec3(.02);gG=1.;gR=.06;gE=vec3(.055,.060,.062)*(.6+.8*vn(q*7.+sd));}else col*=mix(1.,.6,smoothstep(.03,.0,gl)*lf);
    float lb=sdB(l,vec2(0.,1.0),vec2(.13,.017));if(lb<aa&&st!=3.){col=vec3(.42,.40,.36)*(lb<-.006?.35:1.);gR=.3;}
    float kn=length((l-vec2(S.x*.5-.15,1.03))*vec2(1.,.55))-.022;if(kn<aa*.5){col=vec3(.62,.60,.55);gR=.25;}
    if(e>0.)col*=mix(.62,1.,smoothstep(0.,.03,e));if(p.y<.10)col*=.72;}
  }else if(kind==5.){glass=false;float e=sdB(p,S*.5,S*.5-vec2(.06,.05));float k=st_(p,S);col=mix(fc,lc,smoothstep(aa,-aa,e));if(e<0.)col*=1.-.45*k;gR=.5;}
  else if(kind==6.){vec2 i6;d=pane(p,S,nx,1.,0.,0.,.05,.06,i6);glass=false;col=mix(lc,fc,smoothstep(-aa,aa,d));gR=.3;if(d<0.)col*=mix(.7,1.,smoothstep(0.,.03,-d));}
  else{if(kind==2.){fw=.085;mw=.11;if(p.y<.0)p.y=0.;}d=pane(p,S,nx,ny,tr,tn,fw,mw,id);if(kind==2.&&vK.w==0.&&S.y>1.9&&p.y<.34&&sd>150.){d=max(d,sdB(p,vec2(S.x*.5,1.),vec2(9.,.66)));if(d>0.&&p.y<.34&&p.y>.09)fc*=.96;}}
  if(glass){float fm=smoothstep(-aa,aa,d);
   vec2 pg=p-vz*.042;float d1=pane(pg,S,nx,ny,tr,tn,fw,mw,id2);float sidef=max(smoothstep(-aa*.6,aa*.6,d1),any(notEqual(id,id2))?1.:0.);
   col=fc;if(aa<.02&&d>0.){float e=.004;vec2 i_;vec2 g=vec2(pane(p+vec2(e,0.),S,nx,ny,tr,tn,fw,mw,i_)-d,pane(p+vec2(0.,e),S,nx,ny,tr,tn,fw,mw,i_)-d)/e;gN=-g*.55*smoothstep(.014,.004,d);col*=mix(1.,.82,smoothstep(.030,.026,d)*smoothstep(.018,.022,d)*(tr>0.?1.:.6));}
   vec3 sc=fc*(pg.y>p.y?.42:.70); // inner faces of the frame
   vec3 dif=vec3(0.),em=vec3(0.);float cov=0.;vec3 cc=vec3(0.);
   if(fm<.99){vec2 rs=vec2(oS.x,oS.y),pr=pg+vec2(0.,yb);em=room(pr,V,rs,sill+.02,shop);
    if(!shop&&kind!=3.){vec2 pc=pr-vz*.11;float a=h1(11.),b=h1(12.);float cw=rs.x*(.10+.16*h1(13.));vec3 wh=mix(vec3(.80,.77,.70),vec3(.62,.60,.56),h1(14.));if(h1(15.)>.86)wh=vec3(.45,.34,.24);if(h1(15.)<.10)wh=vec3(.28,.34,.36);
     if(a>.42){float e=min(pc.x,rs.x-pc.x)-cw*(1.+.12*sin(pc.y*1.7+sd));float s=smoothstep(.012+aa,-.012-aa,e);float f=sin(pc.x*58.+sin(pc.y*1.3+sd)*.8);cc=wh*(.74+.26*f*(1.-smoothstep(.02,.06,aa)));cov=s*step(0.,pc.y);}
     if(b<.16){float y=rs.y*(.25+.6*h1(16.));float s=smoothstep(-aa,aa,pc.y-y);float k=fract(pc.y/.05);float sl=mix(.55,1.,smoothstep(.0,.55,k))*(1.-step(.9,k)*.5);cc=mix(cc,vec3(.74,.73,.69)*mix(sl,.80,smoothstep(.01,.03,aa)),s);cov=max(cov,s*.94);}
     else if(b<.30){float y=rs.y*(.45+.45*h1(16.));float s=smoothstep(-aa,aa,pc.y-y);cc=mix(cc,wh*.95*(.96+.04*sin(pc.x*9.)),s);cov=max(cov,s);}
     else if(b>.72){float top=b>.88?9.:rs.y*(.5+.2*h1(17.));float s=smoothstep(aa,-aa,pc.y-top);float f=.80+.20*sin(pc.x*41.+sin(pc.y*.9)*.9)*(1.-smoothstep(.03,.08,aa));float v=s*(.62+.14*f)*(1.-cov);cc=mix(cc,vec3(.80,.80,.78)*f,v/max(v+cov,.001));cov+=v;}
     float ph=.05+.34*vn(vec2(pc.x*6.+sd,2.))*step(.52,vn(vec2(pc.x*1.9+sd,5.)));if(sill>.3&&sill<1.15&&vS.w<3.&&b<=.72&&pc.y<ph&&pc.y>0.){float l=vn(pc*34.+sd);cc=vec3(.05,.10,.035)*(.5+l);cov=max(cov,.96);}}
    if(id2.y>=20.&&tn>0.&&h1(18.)>.45){float g=h1(id2.x+id2.y*5.+30.);vec3 gl=g<.22?vec3(.9,.55,.14):g<.36?vec3(.25,.55,.25):g<.46?vec3(.75,.16,.10):vec3(.85,.88,.80);em=mix(em,vec3(.10),.5)*gl*1.5;cc*=gl;cov=max(cov,.12);cc=mix(cc,gl*.5,.4);}
    float ao=smoothstep(-.02,.06,-d1)*.45+.55;em*=(1.-cov)*.55;dif=cc*cov*.80*ao;}
   vec3 gc=mix(dif,sc,sidef);col=mix(gc,col,fm);gE=em*(1.-sidef)*(1.-fm);gG=(1.-fm)*(1.-sidef);gR=mix(.42,old?.075:.05,gG);
   if(gG>.5){vec2 w=vec2(h1(id2.x*3.+id2.y+40.)-.5,h1(id2.x+id2.y*3.+50.)-.5)*.011;if(old)w+=(vec2(vn(p*5.+sd),vn(p*5.+sd+9.))-.5)*.016;gN=w;}}
  float dp=vS.z;col*=mix(.80,1.,smoothstep(0.,.09,min(min(vL.x,oS.x-vL.x),oS.y-vL.y)+.012/max(dp,.02)*.0));
  diffuseColor.rgb=col;
  // what the pane mirrors: sky above the roofs, the houses and trees across the street below them
  vec3 R_=reflect(-Vw,normalize(N3+vU3*gN.x+vec3(0.,gN.y,0.)));float tq=(19.+7.*h1(60.))/max(dot(R_,N3),.12);vec3 hp=vWp+R_*tq;float s_=dot(hp,vU3);float roof=5.4+3.2*vn(vec2(s_*.11,3.))+2.6*step(.55,vn(vec2(s_*.05,8.)))*vn(vec2(s_*.6,1.));float gy=vWp.y-vS.w-vL.y;
  float hz=smoothstep(-.35,.35,hp.y-gy-roof);float opp=clamp(dot(-N3,normalize(vec3(sunD.x,0.,sunD.z)))*1.3,0.,1.);float bay=step(.5,fract(s_/2.7))*step(.35,fract((hp.y-gy)/2.8+.1));vec3 br=mix(vec3(.050,.040,.034),vec3(.018,.022,.028),bay)+opp*mix(vec3(.42,.23,.12),vec3(.16,.13,.10),bay);
  if(hp.y-gy<0.)br=vec3(.055,.053,.05)+opp*.08;gHz=vec3(hz,0.,0.);gE+=gG*(1.-hz)*br*(.055+.945*pow(1.-clamp(dot(Vw,N3),0.,1.),5.));gHz.x=mix(1.,hz,gG);}`)
  .replace('#include <roughnessmap_fragment>','float roughnessFactor=gR;').replace('#include <normal_fragment_maps>','{vec3 N3=vec3(-vU3.z,0.,vU3.x);normal=normalize((viewMatrix*vec4(N3+vU3*gN.x+vec3(0.,gN.y,0.),0.)).xyz);nonPerturbedNormal=normal;}')
  .replace('#include <emissivemap_fragment>','totalEmissiveRadiance+=gE;').replace('#include <lights_physical_fragment>','#include <lights_physical_fragment>\nmaterial.specularColor=mix(vec3(.04),vec3(.075),gG);').replace('#include <lights_fragment_end>','#include <lights_fragment_end>\nreflectedLight.indirectSpecular*=gHz.x;');
  s.fragmentShader=s.fragmentShader.replace('float h1(float a)','float st_(vec2 p,vec2 S){float k=mod(vQ.w,2.)<1.?abs(fract(p.y/.42)-.5)*.42:abs(fract(p.x/.14)-.5)*.14;return smoothstep(.012,.0,k-.002);}\n  float h1(float a)')};
 wm.customProgramCacheKey=()=>'win';
 const dm=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking});dm.onBeforeCompile=s=>{s.vertexShader='attribute vec4 iP,iS;\n'+s.vertexShader.replace('#include <begin_vertex>',VB+VP)};dm.customProgramCacheKey=()=>'wind';
 // edges
 const tm=new T.MeshStandardMaterial({roughness:.9,metalness:0,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2});
 tm.onBeforeCompile=s=>{Object.assign(s.uniforms,GU,{fA:{value:fA},fN:{value:fN}});
  s.vertexShader='attribute vec2 aC,aZ;attribute vec3 aO;varying vec3 vq;flat varying vec2 vPt;varying float vA;'+V0+s.vertexShader.replace('#include <beginnormal_vertex>',VB+'vec3 objectNormal=normalize(U3*normal.x+vec3(0.,normal.y,0.)+N3*normal.z);').replace('#include <begin_vertex>',`
  float sl=iK.y,li=iK.z,pt=aO.z;float px=pt<.5?.012:pt<1.5?(sl>3.5?.14:.055):.10,py=pt<.5?.012:pt<1.5?(sl>3.5?.17:.075):.215,pz=aZ.y>1.5?.008:aZ.y*(sl>3.5?.34:.055);if((pt>.5&&pt<1.5&&sl<.5)){px=.012;py=0.;pz=0.;}if(pt>1.5&&li<.5){px=0.;py=0.;}
  vec2 q=aC*iS.xy+vec2(aO.x*px,aO.y*py);float zz=-aZ.x*iS.z+pz;if(pt>.5&&pt<1.5&&aZ.y>.5&&aO.y>-.5)q.y-=.012;
  vec3 transformed=iP.xyz+U3*(q.x-iS.x*.5)+vec3(0.,q.y,0.)+N3*zz;vq=vec3(q,zz);vPt=vec2(pt,pt<1.5?sl:li);vA=1.-aZ.x*.42;vS=iS;vK=iK;vQ=iQ;vT=iT;vU3=U3;vWp=transformed;vL=q;`);
  s.fragmentShader='precision highp sampler2DArray;uniform sampler2DArray fA,fN;varying vec3 vq;flat varying vec2 vPt;varying float vA;'+V0.replace(/attribute[^;]+;/,'')+noise.replace(/vec3 ortho[\s\S]*$/,'')+'float tR;\n'+s.fragmentShader.replace('#include <map_fragment>',`
  {vec3 t=vT.rgb/255.;t*=t;float ly=vT.w;vec3 c;tR=.9;vec2 u;bool br=ly>19.5&&ly<21.5;
  if(vPt.x<.5){u=vec2(vq.z/1.76,vWp.y/1.75);c=t;if(br){vec3 q=texture(fA,vec3(u,ly-20.)).rgb*2.857;float m=texture(fN,vec3(u,ly-20.)).b;c=mix(vec3(.17,.15,.125)*q,t*q,m);}}
  else if(vPt.x<1.5){float s=vPt.y;if(s<1.5){c=vec3(.115,.045,.030)*(.8+.4*vn(vec2(floor(vq.x/.16)*3.,1.)));c*=1.-.5*smoothstep(.010,.004,abs(fract(vq.x/.16)-.5)*.16)*step(0.,1.);tR=.42;}else if(s<2.5)c=vec3(.30,.29,.265);else if(s<3.5){c=vec3(.72,.70,.64);tR=.5;}else{c=vec3(.13,.135,.14)*(.8+.4*vn(vWp.xz*9.));tR=.6;}c*=.86+.28*vn(vWp.xz*7.+vWp.y*3.);}
  else if(vPt.y<1.5){u=vec2((vq.y-vS.y)/1.76+.011,vq.x/1.75);c=t*1.02;if(br){vec3 q=texture(fA,vec3(u,ly-20.)).rgb*2.857;float m=texture(fN,vec3(u,ly-20.)).b;c=mix(vec3(.17,.15,.125)*q,t*q,m);}}
  else{c=vec3(.52,.50,.45)*(.85+.3*vn(vWp.xz*4.+vWp.y*6.));tR=.8;}
  diffuseColor.rgb=c*vA;}`).replace('#include <roughnessmap_fragment>','float roughnessFactor=tR;')};tm.customProgramCacheKey=()=>'trm';
 for(const[,l]of cell){const m=l.length,P=new Float32Array(m*4),S_=new Float32Array(m*4),K_=new Float32Array(m*4),Q_=new Float32Array(m*4),K2=new Float32Array(m*4),T_=new Uint8Array(m*4);let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9,y1=0;
  l.forEach((i,j)=>{const r=R.subarray(i*14,i*14+14),fb=u16(r[12]),x=r[0]*.02+((fb>>9)&7)*.0025+.00125,z=r[2]*.02+((fb>>12)&7)*.0025+.00125,a=u16(r[6]),b=u16(r[7]),c=u16(r[8]),d=u16(r[10]),e=u16(r[11]),f=u16(r[12]);P.set([x,r[1]*.005,z,r[3]/1e4],j*4);S_.set([r[4]*.01,r[5]*.01,r[9]*.001,r[13]*.01],j*4);K_.set([a&15,(a>>4)&15,(a>>8)&15,(b&255)/100],j*4);Q_.set([b>>8,c&15,(c>>4)&15,d&255],j*4);K2.set([a&15,(c>>8)&15,(c>>12)&15,0],j*4);T_.set([e&255,e>>8,f&255,d>>8],j*4);x0=min(x0,x);x1=max(x1,x);z0=min(z0,z);z1=max(z1,z);y1=max(y1,r[1]*.005)});
  const mk=(g,mat,k)=>{const G=new T.InstancedBufferGeometry;G.index=g.index;for(const a in g.attributes)G.setAttribute(a,g.attributes[a]);const ia=(v,s,nz)=>new T.InstancedBufferAttribute(v,s,nz);G.setAttribute('iP',ia(P,4));G.setAttribute('iS',ia(S_,4));G.setAttribute('iK',ia(k,4));G.setAttribute('iQ',ia(Q_,4));G.setAttribute('iT',ia(T_,4,false));G.instanceCount=m;G.boundingSphere=new T.Sphere(new T.Vector3((x0+x1)/2,y1/2,(z0+z1)/2),hypot(x1-x0,z1-z0,y1+4)/2+4);const M=new T.Mesh(G,mat);M.receiveShadow=true;M.matrixAutoUpdate=false;scene.add(M);return M};
  const w=mk(qg,wm,K_);w.castShadow=true;w.customDepthMaterial=dm;const t=mk(tg,tm,K2);t.castShadow=false;noRefl.push(t);opn.push({w,t,x:(x0+x1)/2,z:(z0+z1)/2})}
}
// ---------------------------------------------------------------- merge helper
function merge(list){let n=0,k=0;for(const[g]of list){n+=g.attributes.position.count;k+=g.index?g.index.count:g.attributes.position.count}
 const p=new Float32Array(n*3),q=new Float32Array(n*3),u=new Float32Array(n*2),c=new Float32Array(n*3),ix=new Uint32Array(k);let o=0,oi=0;
 for(const[g,m,col]of list){const G=g.clone();if(m)G.applyMatrix4(m);const N=G.attributes.position.count;p.set(G.attributes.position.array,o*3);q.set(G.attributes.normal.array,o*3);if(G.attributes.uv)u.set(G.attributes.uv.array,o*2);const cc=new T.Color(col??0xffffff);for(let i=0;i<N;i++)cc.toArray(c,(o+i)*3);if(G.index)for(let i=0;i<G.index.count;i++)ix[oi++]=G.index.array[i]+o;else for(let i=0;i<N;i++)ix[oi++]=i+o;o+=N}
 const r=new T.BufferGeometry();r.setAttribute('position',new T.BufferAttribute(p,3));r.setAttribute('normal',new T.BufferAttribute(q,3));r.setAttribute('uv',new T.BufferAttribute(u,2));r.setAttribute('color',new T.BufferAttribute(c,3));r.setIndex(new T.BufferAttribute(ix,1));return r}
const M4=(x=0,y=0,z=0,rx=0,ry=0,rz=0,sx=1,sy=1,sz=1)=>new T.Matrix4().compose(new T.Vector3(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz,'YXZ')),new T.Vector3(sx,sy,sz));
const box=(w,h,d)=>new T.BoxGeometry(w,h,d),cyl=(a,b,h,s=8,o=false)=>new T.CylinderGeometry(a,b,h,s,1,o);

// ---------------------------------------------------------------- trees and shrubs
const veg={};
function tube(a,b,ra,rb,s=6){const d=new T.Vector3().subVectors(b,a),g=new T.CylinderGeometry(rb,ra,d.length(),s,1,true);const m=new T.Matrix4().compose(new T.Vector3().addVectors(a,b).multiplyScalar(.5),new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),d.normalize()),new T.Vector3(1,1,1));return[g,m]}
function leaves(n,size,f,half){ // sprays that turn towards the viewer; normals point outwards, slightly ruffled
 const p=[],q=[],u=[],ix=[],c=[],k=[];let o=0;for(let i=0;i<n;i++){const[ctr,nrm,s,sh]=f(i,n),a=rnd()*6.283,R=size*s,ca=cos(a)*R,sa=sin(a)*R,h=half??(rnd()<.5?0:1),w=nrm.clone().add(new T.Vector3((rnd()-.5)*.9,(rnd()-.5)*.7+.22,(rnd()-.5)*.9)).normalize();
  for(const[x,y]of[[-1,-1],[1,-1],[1,1],[-1,1]]){p.push(ctr.x,ctr.y,ctr.z);k.push(x*ca-y*sa,x*sa+y*ca);q.push(w.x,w.y,w.z);u.push(h*.5+(x*.5+.5)*.5,y*.5+.5);c.push(sh,sh,sh)}ix.push(o,o+1,o+2,o,o+2,o+3);o+=4}
 const G=new T.BufferGeometry();G.setAttribute('position',new T.Float32BufferAttribute(p,3));G.setAttribute('aK',new T.Float32BufferAttribute(k,2));G.setAttribute('normal',new T.Float32BufferAttribute(q,3));G.setAttribute('uv',new T.Float32BufferAttribute(u,2));G.setAttribute('color',new T.Float32BufferAttribute(c,3));G.setIndex(ix);return G}
function foliage(im,maxs){ // mip levels that keep the same leaf cover, colours bled under the edges
 let w=min(im.width,maxs),h=round(im.height*w/im.width);const cv=document.createElement('canvas'),x=cv.getContext('2d',{willReadFrequently:true}),L=[];let ref=0;
 for(;;){cv.width=w;cv.height=h;x.imageSmoothingQuality='high';x.drawImage(im,0,0,w,h);const I=x.getImageData(0,0,w,h),d=I.data,N=w*h;const cov=k=>{let n=0;for(let i=3;i<d.length;i+=4)if(d[i]*k>107)n++;return n/N};if(!L.length)ref=cov(1);else if(w>3){let lo=.6,hi=3.5;for(let i=0;i<8;i++){const m=(lo+hi)/2;if(cov(m)<ref)lo=m;else hi=m}for(let i=3;i<d.length;i+=4)d[i]=min(255,d[i]*hi)}L.push(I);if(w===1&&h===1)break;w=max(1,w>>1);h=max(1,h>>1)}
 for(let l=L.length-2;l>=0;l--){const a=L[l],b=L[l+1];for(let y=0,i=0;y<a.height;y++)for(let X=0;X<a.width;X++,i+=4)if(a.data[i+3]<60){const j=(min(y>>1,b.height-1)*b.width+min(X>>1,b.width-1))*4;a.data[i]=b.data[j];a.data[i+1]=b.data[j+1];a.data[i+2]=b.data[j+2]}}
 const t=new T.Texture(L[0]);t.mipmaps=L;t.generateMipmaps=false;t.flipY=false;t.premultiplyAlpha=false;t.colorSpace=T.SRGBColorSpace;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.anisotropy=min(4,ANI);t.needsUpdate=true;return t}
const KP=`vec4 mvPosition=vec4(transformed,1.);
 #ifdef USE_INSTANCING
 mvPosition=instanceMatrix*mvPosition;float kS=length(instanceMatrix[0].xyz);
 #else
 float kS=1.;
 #endif
 mvPosition=modelViewMatrix*mvPosition;mvPosition.xy+=aK*kS;gl_Position=projectionMatrix*mvPosition;`;
// foliage is lit per card (in the vertex shader): sky light, bounce, sun with shadow, light shining through the leaves
const FU={sm:{value:null},sM:{value:new T.Matrix4},smS:{value:new T.Vector2(1,1)}};
const LIT=`{mat4 im=modelMatrix;
 #ifdef USE_INSTANCING
 im=modelMatrix*instanceMatrix;
 #endif
 vec3 wp=(im*vec4(transformed,1.)).xyz,sq=vec3(dot(im[0].xyz,im[0].xyz),dot(im[1].xyz,im[1].xyz),dot(im[2].xyz,im[2].xyz)),n=normalize(mat3(im)*(normal/sq));
 vec2 q=(wp.xz+n.xz*.5-giR.xy)*giR.zw;vec3 A=texture2D(giA,q).rgb,G=texture2D(giB,q).rgb;float H=wp.y-texture2D(giH,vec2(wp.x*giK.x+giK.y,wp.z*giK.z+giK.w)).r;
 float k=smoothstep(0.,9.,H-1.2),a0=mix(max(A.r,.22),1.,k*.9);vec2 a1=(A.gb-.502)*1.25*(1.-k);float V=mix(clamp(a0+.785*dot(a1,n.xz),.10,1.),pow(clamp(a0,.02,1.),.34),clamp(n.y,0.,1.));V+=.14*(1.-V);
 vec3 n2=n*n;vec3 E=n2.x*(n.x>0.?vec3(.242,.249,.275):vec3(.333,.312,.311))+n2.y*(n.y>0.?vec3(.298,.320,.396):vec3(.154,.150,.115))+n2.z*(n.z>0.?vec3(.228,.238,.269):vec3(.257,.258,.278));
 float far_=smoothstep(-.6,.6,H-G.g*25.5)*mix(G.b,1.,smoothstep(1.,7.,H)),S=far_;vec4 c=sM*vec4(wp+n*.12,1.);vec3 sc=c.xyz/c.w;float ed=max(abs(sc.x-.5),abs(sc.y-.5))*2.;
 if(ed<.96&&sc.z<1.){S=0.;for(int i=0;i<4;i++){vec2 o=vec2(i<2?-1.:1.,mod(float(i),2.)<.5?-1.:1.)*2.2*smS;S+=step(sc.z-.0012,unpackRGBAToDepth(texture2D(sm,sc.xy+o)))*.25;}S=mix(S,far_,smoothstep(.80,.95,ed));}
 vec3 vd=normalize(wp-cameraPosition);float b=max(0.,dot(vd,sunD));vec3 sun=vec3(6.4,3.068,1.181)*S;
 vLt=E*1.25*V+vec3(1.,.62,.38)*G.r*.62*(1.-smoothstep(5.,16.,H))+sun*(max(dot(n,sunD),0.)*.3183+vec3(1.25,1.10,.38)*(.040+.17*b*b*b)*LTR);}`;
function leafMat(map,at,tr){const lm=new T.MeshBasicMaterial({map,alphaTest:at,side:T.DoubleSide,vertexColors:true,alphaToCoverage:true});
 lm.onBeforeCompile=s=>{Object.assign(s.uniforms,GU,FU);s.uniforms.uT=uT;s.vertexShader='uniform float uT;uniform vec3 sunD;uniform sampler2D giA,giB,giH,sm;uniform vec2 smS;uniform vec4 giR,giK;uniform mat4 sM;attribute vec2 aK;varying vec3 vLt;\n#include <packing>\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
 #ifdef USE_INSTANCING
 vec3 ip=vec3(instanceMatrix[3]);float sw=sin(uT*1.3+ip.x*.4+position.y*3.)*.012+sin(uT*3.7+position.x*9.+ip.z)*.006;transformed.x+=sw;transformed.z+=sw*.7;
 #endif`).replace('#include <project_vertex>',KP+LIT.replace('LTR',tr));
 s.fragmentShader='varying vec3 vLt;\n'+s.fragmentShader.replace('#include <opaque_fragment>','outgoingLight*=vLt;\n#include <opaque_fragment>')};lm.customProgramCacheKey=()=>'leaf'+tr;
 const dm=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,map,alphaTest:at,side:T.DoubleSide});dm.onBeforeCompile=s=>{s.vertexShader='attribute vec2 aK;\n'+s.vertexShader.replace('#include <project_vertex>',KP)};dm.customProgramCacheKey=()=>'leafd';lm.userData.dm=dm;return lm}
function nature(L){
 const lt=foliage(L.leaf,MOB?1024:2048),gt=foliage(L.gr,MOB?512:1024),bt=tex(L.bark,true);bt.wrapS=bt.wrapT=T.RepeatWrapping;bt.repeat.set(3,8);const lm=leafMat(lt,.42,'1.');lm.color.setRGB(1.5,1.5,1.38);
 const bm=new T.MeshStandardMaterial({map:bt,roughness:.95});
 const kinds=[];for(let k=0;k<3;k++){const V=(x,y,z)=>new T.Vector3(x,y,z),parts=[],trunkR=.055;const top=V((rnd()-.5)*.1,.42,(rnd()-.5)*.1);parts.push(tube(V(0,-.02,0),top,trunkR*1.25,trunkR*.85,8));parts.push(tube(top,V(top.x*2,.82,top.z*2),trunkR*.8,.012,6));
  const blobs=[];for(let i=0;i<8;i++){const a=i*2.4+k,r=.45+rnd()*.2,y=.52+rnd()*.3,e=V(cos(a)*r,y,sin(a)*r);parts.push(tube(V(top.x,.3+i*.03,top.z),e,trunkR*.45,.01,5));blobs.push([e,.36+rnd()*.12])}
  blobs.push([V(0,.84,0),.42],[V(.1,.66,0),.5]);
  const f=(i,n)=>{const[b,r]=blobs[i%blobs.length],d=V(rnd()-.5,(rnd()-.42),rnd()-.5).normalize(),rr=r*(.55+.45*sqrt(rnd()));const c=V(b.x+d.x*rr,b.y+d.y*rr*.40,b.z+d.z*rr);const o=V(c.x,(c.y-.62)*2.2,c.z);const l=o.length();const nn=o.clone().normalize();return[c,nn,.75+rnd()*.55,clamp(.50+.58*l+(c.y-.62)*.5,.40,1.15)*(.82+rnd()*.36)]};
  const s0=seedv;const hi=leaves(MOB?300:540,MOB?.185:.15,f);const lo=leaves(MOB?64:110,.32,f),fa=leaves(MOB?20:34,.50,f);
  const tb=merge(parts);const tl=merge([tube(V(0,0,0),V(top.x,.6,top.z),trunkR*1.2,trunkR*.5,5)]);
  const N=MOB?90:160,mk=(g,m,n,cs)=>{const q=new T.InstancedMesh(g,m,n);q.instanceMatrix.setUsage(T.DynamicDrawUsage);q.setColorAt(0,new T.Color(1,1,1));q.instanceColor.setUsage(T.DynamicDrawUsage);q.count=0;q.frustumCulled=false;q.castShadow=cs;q.receiveShadow=true;if(m.userData.dm)q.customDepthMaterial=m.userData.dm;scene.add(q);return q};
  kinds.push({hl:mk(hi,lm,N,true),hb:mk(tb,bm,N,true),ll:mk(lo,lm,900,false),lb:mk(tl,bm,900,false),fl:mk(fa,lm,1400,false)})}
 veg.kinds=kinds;veg.gt=gt;
 veg.list=[];for(let i=0;i<TREES.length;i+=7){const x=TREES[i],z=-TREES[i+1],h=TREES[i+3],r=TREES[i+4],g=.85+rnd()*.3;veg.list.push({x,z,h,r,k:TREES[i+5],m:M4(x,TREES[i+2]-.1,z,0,rnd()*6.28,0,r/.9,h/1.02,r/.9),c:new T.Color(g*(.88+rnd()*.3),g,g*(.85+rnd()*.3))})}
 const sg=leaves(MOB?46:80,.27,()=>{const d=new T.Vector3(rnd()-.5,rnd()*.55,rnd()-.5).normalize();return[new T.Vector3(d.x*.5,.12+d.y*.55,d.z*.5),d,.8+rnd()*.4,.5+d.y*.55+rnd()*.1]},1);
 veg.sh=new T.InstancedMesh(sg,lm,600);veg.sh.setColorAt(0,new T.Color(1,1,1));veg.sh.count=0;veg.sh.frustumCulled=false;veg.sh.receiveShadow=true;veg.sh.castShadow=!MOB;veg.sh.customDepthMaterial=lm.userData.dm;scene.add(veg.sh);
 veg.shl=[];for(let i=0;i<SHR.length;i+=4){const s=SHR[i+3];veg.shl.push({x:SHR[i],z:-SHR[i+1],m:M4(SHR[i],SHR[i+2]-.05,-SHR[i+1],0,rnd()*6.28,0,s*1.15,s*1.05,s*1.15),c:new T.Color().setHSL(.2+rnd()*.1,.35,.62+rnd()*.25)})}
}
function verge(L){const hm=leafMat(veg.gt,.42,'.6');hm.color.setRGB(1.45,1.5,1.3);
 {const l=[],V=(x,y,z)=>new T.Vector3(x,y,z),g=leaves(MOB?20:34,.21,(i,n)=>{const t=rnd(),x=rnd()-.5;return t<.40?[V(x,1.0+rnd()*.05,(rnd()-.5)*.66),V(0,1,0),.8+rnd()*.5,1.05]:[V(x,.12+rnd()*.86,(t<.70?1:-1)*.33),V(0,.15,t<.70?1:-1),.8+rnd()*.5,.45+.0+rnd()*.4]},1);
  for(let i=0;i<W.hd.length;i+=6){const[ax,ay,bx,by,h,z]=W.hd.slice(i,i+6),d=hypot(bx-ax,by-ay),n=max(1,round(d)),an=atan2(by-ay,bx-ax);for(let k=0;k<n;k++){const t=(k+.5)/n,x=ax+(bx-ax)*t,y=ay+(by-ay)*t,v=.8+rnd()*.35;l.push({x,z:-y,m:M4(x,z,-y,0,an,0,1,h,1),c:new T.Color(v*(.9+rnd()*.2),v,v*.9)})}
   for(const[ex,ey,sg]of[[ax,ay,-1],[bx,by,1]]){const v=.85+rnd()*.3;l.push({x:ex,z:-ey,m:M4(ex-cos(an)*sg*.05,z,-(ey-sin(an)*sg*.05),0,an+PI/2,0,.78,h*.97,.22),c:new T.Color(v,v,v*.9)})}}
  if(l.length){inst([[g,hm]],l,MOB?42:75,MOB?110:260,false)}}
 {const p=[],q=[],u=[],ix=[],c=[];let o=0;for(const a of[0,1.05,2.1]){for(const[x,y]of[[-.5,0],[.5,0],[.5,1],[-.5,1]]){p.push(cos(a)*x,y,sin(a)*x);q.push(0,1,0);u.push((x+.5)*.5,1-y);c.push(.75+.4*y,.75+.4*y,.75+.4*y)}ix.push(o,o+1,o+2,o,o+2,o+3);o+=4}
  const G=new T.BufferGeometry;for(const[k,a,n]of[['position',p,3],['normal',q,3],['uv',u,2],['color',c,3]])G.setAttribute(k,new T.Float32BufferAttribute(a,n));G.setIndex(ix);
  G.setAttribute('aK',new T.Float32BufferAttribute(new Float32Array(o*2),2));const m=leafMat(veg.gt,.4,'.35'),l=[];m.color.setRGB(1.55,1.5,1.2);
  const G_=v=>v===9||v===1;for(let i=0;i<nLap;i++){const a=LN[i];for(let k=0;k<(MOB?26:44);k++){const o_=(rnd()<.5?-1:1)*(3+rnd()*13),x=a.x-a.tz*o_+(rnd()-.5)*2,z=a.z+a.tx*o_+(rnd()-.5)*2;if(!G_(surf(x,z)))continue;const e=!(G_(surf(x+.55,z))&&G_(surf(x-.55,z))&&G_(surf(x,z+.55))&&G_(surf(x,z-.55)));if(!e&&rnd()>.13)continue;const h=(e?.16:.10)+rnd()*.12,v=.75+rnd()*.5;l.push({x,z,m:M4(x,gnd(x,z)-.02,z,0,rnd()*6,0,h*1.7,h,h*1.7),c:new T.Color(v*(.95+rnd()*.25),v,v*.8)})}}
  inst([[G,m]],l,MOB?24:46,MOB?700:2200,false)}
 {const S_=128,cv=document.createElement('canvas');cv.width=S_*4;cv.height=S_;const x=cv.getContext('2d'),R=(a,b,c,d,f)=>{x.fillStyle=f;x.fillRect(a,b,c,d)};
  R(0,0,S_*4,S_,'#3a3b3b');R(4,10,120,108,'#4c4d4c');R(10,16,108,96,'#232424');for(let i=0;i<8;i++)R(12+i*13.4,18,6,92,'#565756'); // drain grate
  x.fillStyle='#8b8982';x.fillRect(S_,0,S_,S_);x.fillStyle='#4a4b4a';x.beginPath();x.arc(S_*1.5,64,60,0,7);x.fill();x.fillStyle='#5a5b59';x.beginPath();x.arc(S_*1.5,64,52,0,7);x.fill();x.fillStyle='#464746';for(let i=-4;i<5;i++)for(let j=-4;j<5;j++)if(hypot(i,j)<4.3)x.fillRect(S_*1.5+i*11-3.5,64+j*11-3.5,7,7); // manhole
  R(S_*2,0,S_,S_,'#4a4b4a');R(S_*2+8,8,112,112,'#5b5c5a');x.strokeStyle='#3c3d3c';x.lineWidth=5;x.strokeRect(S_*2+20,20,88,88);x.beginPath();x.moveTo(S_*2+20,20);x.lineTo(S_*3-20,108);x.stroke();
  const t=new T.CanvasTexture(cv);t.colorSpace=T.SRGBColorSpace;t.anisotropy=ANI;t.flipY=false;const g=[.0,.25,.5].map(u=>{const q=new T.PlaneGeometry(1,1);q.rotateX(-PI/2);const U=q.attributes.uv;for(let i=0;i<4;i++)U.setX(i,u+U.getX(i)*.25);return q});const m=new T.MeshStandardMaterial({map:t,roughness:.62,metalness:.35,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-6});
  g.forEach((q,k)=>{const l=[];for(let i=0;i<W.pits.length;i+=5)if(W.pits[i+4]===k){const X=W.pits[i],Y=W.pits[i+1],d=[[.46,.34],[.72,.72],[.34,.24]][k];l.push({x:X,z:-Y,m:M4(X,gnd(X,-Y,.006)+(k===0?-.004:0),-Y,0,W.pits[i+3],0,d[0],1,d[1])})}if(l.length)inst([[q,m]],l,MOB?55:90,120,false)})}
}
const dyn=[];// {list,mesh[],r}
let lodT=0;
function lod(force){const cx=cam.position.x,cz=cam.position.z,d=new T.Vector3();cam.getWorldDirection(d);const hr=MOB?42:80,far=MOB?330:620;
 const md=MOB?95:170;for(const k of veg.kinds)k.a=k.b=k.d=0;
 for(const t of veg.list){const dx=t.x-cx,dz=t.z-cz,q=hypot(dx,dz);if(q>far)continue;const f=dx*d.x+dz*d.z;const k=veg.kinds[t.k];if(q<hr&&(f>-30)){if(k.a<k.hl.instanceMatrix.count){k.hl.setMatrixAt(k.a,t.m);k.hl.setColorAt(k.a,t.c);k.hb.setMatrixAt(k.a++,t.m)}}else if(f>q*.25&&q>md){if(k.d<1400){if(k.b<900&&q<md*1.9)k.lb.setMatrixAt(899-(k.e=(k.e||0)),t.m);k.fl.setMatrixAt(k.d,t.m);k.fl.setColorAt(k.d++,t.c)}}else if(f>q*.25&&k.b<900){k.ll.setMatrixAt(k.b,t.m);k.ll.setColorAt(k.b,t.c);k.lb.setMatrixAt(k.b++,t.m)}}
 for(const k of veg.kinds){k.hl.count=k.hb.count=k.a;k.ll.count=k.lb.count=k.b;k.fl.count=k.d;for(const m of[k.hl,k.hb,k.ll,k.lb,k.fl]){m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true}}
 let n=0;const sr=MOB?70:120;for(const t of veg.shl){const dx=t.x-cx,dz=t.z-cz;if(n<600&&dx*dx+dz*dz<sr*sr&&dx*d.x+dz*d.z>-12){veg.sh.setMatrixAt(n,t.m);veg.sh.setColorAt(n++,t.c)}}veg.sh.count=n;veg.sh.instanceMatrix.needsUpdate=true;veg.sh.instanceColor.needsUpdate=true;
 {const R=MOB?120:210;for(const o of opn)o.t.visible=hypot(o.x-cx,o.z-cz)<R+50;}
 for(const e of dyn){let n=0;for(const t of e.list){const dx=t.x-cx,dz=t.z-cz;if(n<e.max&&dx*dx+dz*dz<e.r*e.r&&dx*d.x+dz*d.z>-14){for(const m of e.mesh)m.setMatrixAt(n,t.m);if(t.c)e.mesh[0].setColorAt(n,t.c);n++}}for(const m of e.mesh){m.count=n;m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true}}
}
function inst(geos,list,r,maxn,cast=true){const mesh=geos.map(([g,m],i)=>{const q=new T.InstancedMesh(g,m,min(maxn,list.length)||1);q.frustumCulled=false;q.castShadow=cast;q.receiveShadow=true;q.count=0;if(list[0]&&list[0].c&&i===0)q.setColorAt(0,new T.Color(1,1,1));scene.add(q);return q});if(!cast&&r<95)noRefl.push(...mesh);dyn.push({list,mesh,r,max:maxn})}

// ---------------------------------------------------------------- mirror pass for the wet road
const VC=new T.PerspectiveCamera();VC.matrixAutoUpdate=true;let RT_,A_,BL_=[],TIER=0;
function mirror(){const d=new T.Vector3;cam.getWorldDirection(d);const f=hypot(d.x,d.z)||1,h=hAt(cam.position.x+d.x/f*11,cam.position.z+d.z/f*11)+.01;VC.position.set(cam.position.x,2*h-cam.position.y,cam.position.z);const up=new T.Vector3(0,1,0).applyQuaternion(cam.quaternion);VC.up.set(up.x,-up.y,up.z);VC.lookAt(cam.position.x+d.x,2*h-(cam.position.y+d.y),cam.position.z+d.z);VC.projectionMatrix.copy(cam.projectionMatrix);VC.projectionMatrixInverse.copy(cam.projectionMatrixInverse);VC.updateMatrixWorld();VC.matrixWorldInverse.copy(VC.matrixWorld).invert();
 RU.rM.value.set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1).multiply(VC.projectionMatrix).multiply(VC.matrixWorldInverse);
 const off=[];for(const m of noRefl)if(m.visible){m.visible=false;off.push(m)}const su=ren.shadowMap.needsUpdate;ren.shadowMap.needsUpdate=false;const y=worldU.sky.position.y;worldU.sky.position.copy(VC.position);
 RU.rOn.value=0;ren.setRenderTarget(RT_);ren.clear();ren.render(scene,VC);ren.setRenderTarget(null);worldU.sky.position.copy(cam.position);for(const m of off)m.visible=true;ren.shadowMap.needsUpdate=su}
const noRefl=[];
// ---------------------------------------------------------------- film look: bloom, haze, grade, grain, speed blur
const fsG=new T.BufferGeometry;fsG.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));const fsC=new T.OrthographicCamera(-1,1,1,-1,0,1),fsM=new T.Mesh(fsG);fsM.frustumCulled=false;const fsS=new T.Scene;fsS.add(fsM);
const pass=(f,u)=>new T.ShaderMaterial({depthTest:false,depthWrite:false,fog:false,uniforms:u,vertexShader:'varying vec2 u;void main(){u=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:'varying vec2 u;\n'+f});
const pB=pass(`uniform sampler2D t;uniform vec2 p;uniform float th;void main(){vec3 c=vec3(0.);float w=0.;for(int i=0;i<4;i++){vec2 o=vec2(i<2?-1.:1.,mod(float(i),2.)<.5?-1.:1.);vec3 s=min(texture2D(t,u+o*p).rgb,vec3(20.));float l=max(s.r,max(s.g,s.b));float k=1./(1.+l*.25);s*=th>0.?smoothstep(th,th*2.2,l):1.;c+=s*k;w+=k;}gl_FragColor=vec4(c/w,1.);}`,{t:{value:null},p:{value:new T.Vector2},th:{value:0}});
const pU=pass(`uniform sampler2D t,b;uniform vec2 p;void main(){vec3 c=texture2D(t,u).rgb*4.;c+=(texture2D(t,u+vec2(p.x,0.)).rgb+texture2D(t,u-vec2(p.x,0.)).rgb+texture2D(t,u+vec2(0.,p.y)).rgb+texture2D(t,u-vec2(0.,p.y)).rgb)*2.;c+=texture2D(t,u+p).rgb+texture2D(t,u-p).rgb+texture2D(t,u+vec2(p.x,-p.y)).rgb+texture2D(t,u+vec2(-p.x,p.y)).rgb;gl_FragColor=vec4(c/16.+texture2D(b,u).rgb,1.);}`,{t:{value:null},b:{value:null},p:{value:new T.Vector2}});
const pF=pass(`uniform sampler2D t,b;uniform vec4 k;uniform vec2 r;uniform vec3 sp;uniform float mg;
 vec3 film(vec3 x){x*=1.02;return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
 float h(vec2 p){p=fract(p*vec2(443.897,441.423));p+=dot(p,p.yx+19.19);return fract(p.x*p.y);}
 void main(){vec2 c=u-vec2(.5,.52);float a=r.x/r.y;vec2 q=c*vec2(a,1.);float d=length(q);vec3 o;float m=k.x*smoothstep(.20,.75,d);
  if(m>.0008){vec2 cp=(u-vec2(.5,.33))*vec2(a,1.)*vec2(1.,.9);m*=smoothstep(.16,.34,length(cp));o=vec3(0.);float j=h(u*r+k.y);for(int i=0;i<7;i++){o+=min(texture2D(t,u-c*m*(float(i)+j)/7.).rgb,vec3(12.));}o/=7.;}else o=texture2D(t,u).rgb;
  vec3 g=texture2D(b,u).rgb;o+=g*.16;
  if(sp.z>0.){vec2 s=(u-sp.xy)*vec2(a,1.);o+=vec3(1.,.62,.30)*exp(-dot(s,s)*5.)*.16*sp.z;}
  o*=k.z;if(mg>0.){float y=dot(o,vec3(.27,.6,.13));o*=mix(vec3(1.),mix(vec3(.60,.52,.98),vec3(.86,.80,.98),smoothstep(.02,.55,y)),mg);}o=film(o);float l=dot(o,vec3(.27,.6,.13));o=mix(vec3(l),o,.88);o=mix(o*vec3(.955,.99,1.055)+vec3(.004,.007,.013),o*vec3(1.035,1.0,.945),smoothstep(.10,.62,l));
  o=pow(max(o,0.),vec3(1./2.2));o=mix(o,o*o*(3.-2.*o),.22);o*=1.-.30*smoothstep(.45,1.15,d);o+=(h(u*r+k.y*7.)-.5)*.026;gl_FragColor=vec4(o,1.);}`,{t:{value:null},b:{value:null},k:{value:new T.Vector4(0,0,1,0)},r:{value:new T.Vector2},sp:{value:new T.Vector3},mg:{value:0}});
function targets(){const w=floor(innerWidth*PR),h=floor(innerHeight*PR);A_?.dispose();RT_?.dispose();BL_.forEach(r=>r.dispose());const o={type:T.HalfFloatType,minFilter:T.LinearFilter,magFilter:T.LinearFilter,depthBuffer:false};A_=new T.WebGLRenderTarget(w,h,{...o,depthBuffer:true,samples:4});const k=(MOB?.42:.6);RT_=new T.WebGLRenderTarget(max(64,floor(w*k)),max(64,floor(h*k)),{...o,depthBuffer:true,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});RU.rT.value=RT_.texture;BL_=[4,8,16,32].map(d=>new T.WebGLRenderTarget(max(2,floor(w/d)),max(2,floor(h/d)),o));BL_.push(...[8,4,2].map((_,i)=>new T.WebGLRenderTarget(BL_[2-i].width,BL_[2-i].height,o)))}
function blit(m,to){fsM.material=m;ren.setRenderTarget(to);ren.render(fsS,fsC)}
function post(dt){ren.setRenderTarget(A_);ren.render(scene,cam);let src=A_;for(let i=0;i<4;i++){pB.uniforms.t.value=src.texture;pB.uniforms.p.value.set(.5/src.width*(i?1:2),.5/src.height*(i?1:2));pB.uniforms.th.value=i?0:.95;blit(pB,BL_[i]);src=BL_[i]}
 for(let i=0;i<3;i++){pU.uniforms.t.value=src.texture;pU.uniforms.b.value=BL_[2-i].texture;pU.uniforms.p.value.set(1/src.width,1/src.height);blit(pU,BL_[4+i]);src=BL_[4+i]}
 const U=pF.uniforms;U.t.value=A_.texture;U.b.value=src.texture;U.mg.value+=clamp((MG?.aan()?1:0)-U.mg.value,-dt*2,dt*2);U.k.value.set(CALM||state!=='play'?0:min(.034,max(0,abs(P.u)-9)*.0019)+(P.bst>0?.020:0),uT.value%7,1.21,0);U.r.value.set(A_.width,A_.height);const v=v3.copy(cam.position).addScaledVector(SUN,500).project(cam);U.sp.value.set(v.x*.5+.5,v.y*.5+.5,v.z<1&&abs(v.x)<1.6&&abs(v.y)<1.6?1:0);blit(pF,null)}
// ---------------------------------------------------------------- life in the street
const FL=[];let pig;
function life(){
 // pigeons
 {const el=(rx,ry,rz,x,y,z,c)=>[new T.SphereGeometry(1,9,7),M4(x,y,z,0,0,0,rx,ry,rz),c];const g=merge([el(.062,.062,.125,0,.115,0,0x6f7a86),el(.034,.036,.04,0,.205,.115,0x3e5a58),el(.03,.05,.035,0,.165,.095,0x4a5f66),[box(.07,.012,.12),M4(0,.115,-.17,.12),0x434c57],[box(.009,.012,.03),M4(0,.203,.165),0x2a2420],[box(.01,.07,.01),M4(.022,.035,0),0xa8544a],[box(.01,.07,.01),M4(-.022,.035,0),0xa8544a]]);
  const wing=s=>{const w=new T.BufferGeometry,p=[0,.14,.07, 0,.14,-.09, .17*s,.145,-.07, .17*s,.145,.08, .34*s,.145,-.06];w.setAttribute('position',new T.Float32BufferAttribute(p,3));w.setAttribute('normal',new T.Float32BufferAttribute([0,1,0,0,1,0,0,1,0,0,1,0,0,1,0],3));w.setIndex(s>0?[0,3,1,1,3,2,2,3,4]:[0,1,3,1,2,3,2,4,3]);return w};const wg=merge([[wing(1),null,0x848e99],[wing(-1),null,0x848e99]]);
  const mb=new T.MeshStandardMaterial({vertexColors:true,roughness:.7}),mw=new T.MeshStandardMaterial({vertexColors:true,roughness:.8,side:T.DoubleSide});mw.onBeforeCompile=q=>{q.uniforms.uT=uT;q.vertexShader='uniform float uT;attribute float fl;\n'+q.vertexShader.replace('#include <begin_vertex>','vec3 transformed=position;{float a=fl>0.?sin(uT*32.+fl*9.)*1.05+.15:0.;float x=abs(position.x);if(fl>0.){transformed.x=sign(position.x)*x*cos(a);transformed.y=.14+x*sin(a);}else{transformed.x=sign(position.x)*min(x,.06);transformed.y=.125-min(x,.06)*.3;transformed.z=position.z-x*.35;}}')};
  const N=12*14;pig={b:new T.InstancedMesh(g,mb,N),w:new T.InstancedMesh(wg,mw,N),fl:new T.InstancedBufferAttribute(new Float32Array(N),1),d:[]};wg.setAttribute('fl',pig.fl);for(const m of[pig.b,pig.w]){m.frustumCulled=false;m.castShadow=true;scene.add(m)}
  const S0=[150,330,455,610,770,930,1090,1330,1510,1690,1900,2180];S0.forEach((s,f)=>{const F={s,on:0,t:0,b:[]};const q=lapPt(s,0);F.x=q.x;F.z=q.z;for(let i=0;i<14;i++){const a=lapPt(s+(rnd()-.5)*7,(rnd()-.5)*4.6);F.b.push({x0:a.x,z0:a.z,x:a.x,z:a.z,y:gnd(a.x,a.z),y0:gnd(a.x,a.z),yaw:rnd()*6.28,vx:0,vy:0,vz:0,ph:.1+rnd(),k:f*14+i,dl:rnd()*.22})}FL.push(F)})}
 // spectators behind the barriers
 const skin=[0xe2b594,0xc98f6b,0x8b5a3c,0xf0c8a8],jk=[0xb23a2c,0x2f4a66,0xd9b44a,0x3e5b45,0x23262b,0xd8d3c6,0x7a4a6a,0xe07a34];const mk=(k,up)=>{const V=(x,y,z)=>new T.Vector3(x,y,z),t=(a,b,r,q,c)=>[...tube(a,b,r,q,8),c],e=(x,y,z,a,b,c,col)=>[new T.SphereGeometry(1,12,9),M4(x,y,z,0,0,0,a,b,c),col],tr=[0x2a3342,0x3a342d,0x1f2226][k],sk=skin[k+(up?1:0)],pr=[],tp=[];
  for(const s of[1,-1]){pr.push(t(V(s*.095,.92,0),V(s*.11,.49,.02),.088,.062,tr),t(V(s*.11,.50,.02),V(s*.115,.08,-.01),.062,.045,tr),e(s*.118,.045,.05,.048,.045,.125,0x1a1a1c));const h=up?V(s*.30,1.86,.10):V(s*.12,1.06,.24),l=up?V(s*.36,1.56,.02):V(s*.29,1.13,.02);tp.push(t(V(s*.19,1.41,0),l,.058,.048,0xffffff),t(l,h,.048,.036,0xffffff));pr.push(e(h.x,h.y,h.z,.04,.05,.035,sk));tp.push(e(s*.185,1.40,0,.07,.065,.07,0xffffff))}
  const pf=[[0,.86],[.155,.88],[.165,1.0],[.15,1.12],[.175,1.28],[.185,1.38],[.13,1.46],[.06,1.50],[0,1.51]].map(a=>new T.Vector2(...a));const L=new T.LatheGeometry(pf,16);tp.push([L,M4(0,0,0,0,0,0,1.08,1,.66),0xffffff]);pr.push(t(V(0,1.47,.0),V(0,1.58,.015),.052,.05,sk),e(0,1.665,.02,.076,.104,.092,sk),e(0,1.655,.108,.012,.018,.016,sk),e(0,1.70,-.008,.085,.092,.095,[0x3a2718,0x6b4a2a,0x17130f][k]));return[merge(tp),merge(pr)]};
 const ms=new T.MeshStandardMaterial({vertexColors:true,roughness:.82});ms.onBeforeCompile=q=>{Object.assign(q.uniforms,GU);q.uniforms.uT=uT;q.vertexShader='uniform float uT;\n'+q.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n#ifdef USE_INSTANCING\n{float ph=instanceMatrix[3].x*1.7+instanceMatrix[3].z;float h=max(position.y-.9,0.);transformed.x+=sin(uT*1.1+ph)*.035*h;transformed.z+=sin(uT*.8+ph*2.)*.03*h;if(position.y>1.52&&abs(position.x)>.2)transformed.xy+=vec2(sin(uT*7.+ph)*.05,cos(uT*7.+ph)*.03);}\n#endif')};
 const lists=[[],[],[],[]];for(const b of W.bars){if(rnd()>.5)continue;const n=near(b[0],-b[1]),p=LN[n.i],dx=b[0]-p.x,dz=-b[1]-p.z,l=hypot(dx,dz);for(let j=0;j<1+floor(rnd()*2);j++){const o=.75+rnd()*1.1,side=(rnd()-.5)*2,x=b[0]+dx/l*o-dz/l*side,z=-b[1]+dz/l*o+dx/l*side,q=lists[floor(rnd()*4)];const h=.92+rnd()*.14;q.push({x,z,m:M4(x,gnd(x,z)-.01,z,0,atan2(-dx,-dz)+(rnd()-.5)*.8,0,h,h,h),c:new T.Color(jk[floor(rnd()*jk.length)])})}}
 lists.forEach((q,i)=>{if(!q.length)return;const[a,b]=mk(i%3,i===3);inst([[a,ms],[b,ms]],q,95,40)});
 // fallen leaves along the kerbs
 const lf=new T.BufferGeometry;lf.setAttribute('position',new T.Float32BufferAttribute([0,.012,-.06,.032,.02,0,0,.008,.06,-.032,.022,0],3));lf.setAttribute('normal',new T.Float32BufferAttribute([0,1,0,0,1,0,0,1,0,0,1,0],3));lf.setIndex([0,2,1,0,3,2]);const lm=new T.MeshStandardMaterial({roughness:.6,side:T.DoubleSide}),ll=[];for(let s=0;s<W.ll;s+=.55){const w=rnd()<.5?1:-1,o=w*(1.9+abs(rnd()-.5)*4.5),a=lapPt(s,o),x=a.x+(rnd()-.5),z=a.z+(rnd()-.5);const k=.7+rnd()*.7;ll.push({x,z,m:M4(x,gnd(x,z)+.006,z,(rnd()-.5)*.3,rnd()*6.28,(rnd()-.5)*.3,k,k,k),c:new T.Color().setHSL(.075+rnd()*.06,.65,.16+rnd()*.2)})}inst([[lf,lm]],ll,42,300,false);
}
const pM=new T.Matrix4,pQ=new T.Quaternion,pE=new T.Euler,pP=new T.Vector3,pS=new T.Vector3(1,1,1);
function flocks(dt){if(!pig)return;schrik=sir?1:max(0,schrik-dt);let any=false;for(const F of FL){const D=(a,u)=>{const d=hypot(a.x-F.x,a.z-F.z);return d<9+u*.62};if(!F.on){if(D(P,abs(P.u))&&abs(P.u)>1.5||schrik>0&&D(P,34)||rivals.some(a=>a.v>2&&D(a,a.v))){F.on=1;F.t=0;const c=abs(P.u)>1?P:rivals[0]||P;for(const b of F.b){const s=random()<.5?1:-1;b.vx=sin(P.yaw)*(3+random()*5)-cos(P.yaw)*s*(2+random()*4);b.vz=cos(P.yaw)*(3+random()*5)+sin(P.yaw)*s*(2+random()*4);b.vy=2.6+random()*3.4}if(AC)for(let i=0;i<5;i++)setTimeout(()=>thump(.9+random()),i*55)}}
  else{F.t+=dt;if(F.t>16&&hypot(P.x-F.x,P.z-F.z)>90){F.on=0;for(const b of F.b){b.x=b.x0;b.z=b.z0;b.y=b.y0;b.vx=b.vy=b.vz=0}}}
  const far=hypot(cam.position.x-F.x,cam.position.z-F.z)>150;for(const b of F.b){let fl=0,p=0;if(F.on&&F.t>b.dl){fl=b.ph;b.x+=b.vx*dt;b.y+=b.vy*dt;b.z+=b.vz*dt;b.vy=lerp(b.vy,1.6,dt*.7);b.vx*=1+dt*.18;b.vz*=1+dt*.18;b.yaw=atan2(b.vx,b.vz);p=-.45}else if(!F.on&&random()<dt*.6)b.yaw+=(random()-.5)*1.4;const pk=fl?0:max(0,sin(uT.value*2.1+b.ph*40)-.72)*1.9;pE.set(p+pk,b.yaw,0,'YXZ');const nc=fl&&hypot(cam.position.x-b.x,cam.position.y-b.y,cam.position.z-b.z)<4.2;pM.compose(pP.set(b.x,nc||far||F.t>14&&F.on?-60:b.y,b.z),pQ.setFromEuler(pE),pS);pig.b.setMatrixAt(b.k,pM);pig.w.setMatrixAt(b.k,pM);pig.fl.array[b.k]=fl}}
 pig.b.instanceMatrix.needsUpdate=pig.w.instanceMatrix.needsUpdate=pig.fl.needsUpdate=true}

// ---------------------------------------------------------------- street furniture
function label(lines,w,h,bg,fg,border=true){const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d');x.fillStyle=bg;x.fillRect(0,0,w,h);if(border){x.strokeStyle=fg;x.lineWidth=h*.04;x.strokeRect(h*.06,h*.06,w-h*.12,h-h*.12)}x.fillStyle=fg;x.textAlign='center';x.textBaseline='middle';lines.forEach((l,i)=>{let s=h*.52/lines.length;x.font=`700 ${s}px Overpass,Arial`;while(x.measureText(l).width>w*.88){s*=.95;x.font=`700 ${s}px Overpass,Arial`}x.fillText(l,w/2,h*(i+.54)/lines.length)});const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=ANI;return t}
function routePt(s,o){const n=RT.length/2,ds=W.rl/(n-1),i=clamp(floor(s/ds),0,n-2),f=s/ds-i;const ax=RT[i*2],ay=RT[i*2+1],bx=RT[i*2+2],by=RT[i*2+3],l=hypot(bx-ax,by-ay),tx=(bx-ax)/l,ty=(by-ay)/l;return{x:lerp(ax,bx,f)+ty*o,z:-(lerp(ay,by,f)-tx*o),yaw:atan2(tx,-ty),tx,tz:-ty}}
const lapPt=(s,o)=>{const a=LN[idx(s)];return{x:a.x-a.tz*o,z:a.z+a.tx*o,tx:a.tx,tz:a.tz}};
function furniture(){life();
 const std=new T.MeshStandardMaterial({vertexColors:true,roughness:.55,metalness:.35}),matte=new T.MeshStandardMaterial({vertexColors:true,roughness:.85});
 const at=l=>({x:l[0],z:-l[1]}),big=[],small=[];
 for(const l of W.lamps)(l[4]?big:small).push({...at(l),m:M4(l[0],l[2],-l[1],0,l[3],0)});
 const z=0xa9aeb0,arm=[[cyl(.06,.095,7.6,8),M4(0,3.8,0),z],[cyl(.11,.11,.9,8),M4(0,.45,0),0x9a9fa1]];let p=new T.Vector3(0,7.6,0);for(let i=1;i<=6;i++){const a=i/6*PI/2,q=new T.Vector3((1-cos(a))*.75,7.6+sin(a)*.6,0);const[g,m]=tube(p,q,.055,.05,6);arm.push([g,m,z]);p=q}arm.push([box(.72,.09,.26),M4(1.15,8.2,0,0,0,.06),0x8d9396],[box(.5,.02,.2),M4(1.18,8.15,0,0,0,.06),0xf4f2e6]);
 inst([[merge(arm),std]],big,260,80);
 inst([[merge([[cyl(.045,.07,4,7),M4(0,2,0),z],[cyl(.30,.12,.12,12),M4(0,4.12,0),0x8c9194],[cyl(.12,.12,.2,10),M4(0,4.0,0),0xf0eee2]]),std]],small,140,70);
 inst([[merge([[cyl(.075,.085,.9,10),M4(0,.45,0),0x4a3c33],[cyl(.078,.078,.07,10),M4(0,.8,0),0xc8432f]]),matte]],W.bol.map(l=>({...at(l),m:M4(l[0],l[2],-l[1])})),120,60);
 const wood=0x8a6a48,be=[];for(let i=0;i<4;i++)be.push([box(1.9,.045,.09),M4(0,.45,-.18+i*.115),wood]);for(let i=0;i<3;i++)be.push([box(1.9,.09,.04),M4(0,.6+i*.13,.24+i*.03,.18),wood]);for(const s of[-.75,.75])be.push([box(.08,.45,.45),M4(s,.22,0),0x77756f],[box(.06,.5,.06),M4(s,.65,.27,.18),0x55585a]);
 inst([[merge(be),matte]],W.bench.map(l=>({...at(l),m:M4(l[0],l[2],-l[1],0,l[3],0)})),120,40);
 inst([[merge([[box(1.15,1.25,1.15),M4(0,.62,0),0x5c6468],[box(1.2,.1,1.2),M4(0,1.28,0),0x3b4144],[box(.6,.35,.05),M4(0,.95,.59),0x2b2f31]]),std]],W.bins.map(l=>({...at(l),m:M4(l[0],l[2],-l[1],0,l[3],0)})),120,30);
 // bus shelters: glass, a bench, a light box and, as in most of Utrecht, a planted roof. Local x runs along the road, z towards it.
 {const st=0x34393c,pr=0x24282b,fr=[],gl=[],sed=[],wit=[];let sd=7;const rn=()=>(sd=sd*16807%2147483647)/2147483647;
  for(const[x,z]of[[-1.98,-.65],[-.66,-.65],[.66,-.65],[1.98,-.65],[1.98,.42]])fr.push([box(.07,2.42,.07),M4(x,1.21,z),st]);
  for(const y of[.16,2.36])fr.push([box(4,.05,.05),M4(0,y,-.65),st],[box(.05,.05,1.05),M4(1.98,y,-.12),st]);
  fr.push([box(4.3,.13,1.62),M4(0,2.5,.08),st],[box(4.1,.02,1.42),M4(0,2.425,.08),0xb9bdbd],[box(3.2,.03,.09),M4(0,2.41,.1),0xf6f1de]);
  for(let i=0;i<3;i++)fr.push([box(2.1,.045,.11),M4(.5,.47,-.42+i*.13),0x9a7449]);for(const x of[-.3,1.3])fr.push([box(.06,.45,.3),M4(x,.23,-.29),pr]);fr.push([box(.16,2.16,1.3),M4(-1.98,1.2,-.02),pr],[box(.62,.85,.03),M4(.0,1.5,-.6),pr],[box(.56,.79,.035),M4(.0,1.5,-.597),0xe9ebe6]);
  for(const x of[-1.32,0,1.32])gl.push([box(1.25,2.12,.012),M4(x,1.26,-.65)]);gl.push([box(.012,2.12,1),M4(1.98,1.26,-.12)]);
  const G=[0x5f7a34,0x7d8c3c,0x4c6a30,0x8d8a3e,0x8a4a34,0xa9a24a];for(let i=0;i<150;i++){const a=.09+rn()*.1;sed.push([new T.IcosahedronGeometry(1,0),M4((rn()-.5)*3.95,2.57,.08+(rn()-.5)*1.3,rn()*.5,rn()*6,0,a*1.35,a*.75,a*1.35),G[floor(rn()*rn()*6)]])}
  wit.push([box(4.36,.1,1.68),M4(0,2.61,.08),0xe8e9e6]);
  const c=document.createElement('canvas');c.width=300;c.height=450;const x=c.getContext('2d'),g=x.createLinearGradient(0,0,0,450);g.addColorStop(0,'#f6b45a');g.addColorStop(.55,'#e8663f');g.addColorStop(1,'#1c2f55');x.fillStyle=g;x.fillRect(0,0,300,450);x.fillStyle='#fff2cf';x.beginPath();x.arc(205,175,46,0,7);x.fill();
  x.fillStyle='#16233f';for(let i=0;i<8;i++){const w=300/8,h=60+(i*37%5)*13;x.fillRect(i*w,290-h,w+1,h+40);x.beginPath();x.moveTo(i*w,290-h);x.lineTo(i*w+w/2,268-h);x.lineTo(i*w+w,290-h);x.fill()}x.fillStyle='#23262b';x.beginPath();x.moveTo(110,330);x.lineTo(190,330);x.lineTo(330,450);x.lineTo(-30,450);x.fill();x.fillStyle='#fff';for(let i=0;i<4;i++)x.fillRect(148-i,342+i*28,4+i*2,14+i*2);x.textAlign='center';x.font='700 44px Overpass,Arial';x.fillText('Rondje Zuilen',150,58,270);
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=ANI;const pos=new T.MeshStandardMaterial({map:t,emissiveMap:t,emissive:0xffffff,emissiveIntensity:.45,roughness:.12}),pl=s=>[new T.PlaneGeometry(1.14,1.72),M4(-1.98+s*.084,1.3,-.02,0,s*PI/2)];
  const glas=new T.MeshStandardMaterial({color:0xb4c8c6,roughness:.05,metalness:.2,transparent:true,opacity:.24,depthWrite:false}),L=W.abri.map(l=>({...at(l),g:l[4],m:M4(l[0],l[2],-l[1],0,l[3],0)}));
  inst([[merge(fr),std],[merge([pl(1),pl(-1)]),pos]],L,300,8);inst([[merge(gl),glas]],L,300,8,false);inst([[merge(sed),matte]],L.filter(l=>l.g),300,8);inst([[merge(wit),matte]],L.filter(l=>!l.g),300,8);
  // stop pole with the blue bus sign, and the block marking and ribbed tiles along the platform edge
  const B=[],bord=n=>{const c=document.createElement('canvas');c.width=256;c.height=n?384:256;const x=c.getContext('2d'),R=(a,b,w,h,r)=>{x.beginPath();x.roundRect?x.roundRect(a,b,w,h,r):x.rect(a,b,w,h);x.fill()};x.fillStyle='#f4f5f3';x.fillRect(0,0,256,384);x.fillStyle='#1457a8';x.fillRect(8,8,240,240);x.fillStyle='#fff';R(38,66,180,112,14);R(62,164,36,30,8);R(158,164,36,30,8);x.fillStyle='#1457a8';for(let i=0;i<4;i++)R(50+i*40,80,34,40,4);R(50,146,156,6,2);if(n){x.fillStyle='#14233f';x.textAlign='center';const w=n.split(' '),h=n.length<20?[w[0],w.slice(1).join(' ')]:[w.slice(0,3).join(' '),w.slice(3).join(' ')];x.font='700 34px Overpass,Arial';h.forEach((q,i)=>x.fillText(q,128,302+i*44,236))}const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=ANI;return new T.MeshStandardMaterial({map:t,roughness:.45})};
  const p=[],cl=[],ix=[];for(const[x0,y0,x1,y1,k,n]of W.halte){const a=x0,b=-y0,l=hypot(x1-x0,y1-y0),dx=(x1-x0)/l,dz=-(y1-y0)/l,rx=-dz,rz=dx,h=(s,o)=>gnd(a+dx*s+rx*(o+.9),b+dz*s+rz*(o+.9)),vl=(s0,s1,o0,o1,c)=>{const m=p.length/3;for(const s of[s0,s1])for(const o of[o0,o1]){p.push(a+dx*s+rx*o,h(s,.3)+.015,b+dz*s+rz*o);cl.push(c,c,c*.96)}ix.push(m,m+1,m+2,m+1,m+3,m+2)};
   if(k){for(let s=0;s<l-.3;s+=.6)vl(s,s+.3,-.15,.15,.74);for(let s=0;s<l-.5;s+=1)vl(s,s+.97,.62,1.2,.46)}
   const X=a+dx*(l-.8)+rx*1.05,Z=b+dz*(l-.8)+rz*1.05,Y=h(l-.8,.3),H=n?.72:.48,ry=atan2(dx,dz),g=new T.Mesh(merge([[cyl(.035,.035,2.95,8),M4(0,1.47,0),0x9aa0a2],[box(.52,H+.04,.03),M4(0,2.95-H/2,.04),0xd6d9d8]]),std),m=new T.Mesh(merge([[new T.PlaneGeometry(.48,H),M4(0,2.95-H/2,.058)],[new T.PlaneGeometry(.48,H),M4(0,2.95-H/2,.022,0,PI)]]),bord(n));for(const q of[g,m]){q.position.set(X,Y,Z);q.rotation.y=ry;q.castShadow=q.receiveShadow=true;scene.add(q)}W.put([X,Z,X,Z,.06,0])}
  const e=new T.BufferGeometry;e.setAttribute('position',new T.Float32BufferAttribute(p,3));e.setAttribute('normal',new T.Float32BufferAttribute(p.map((_,i)=>i%3===1?1:0),3));e.setAttribute('color',new T.Float32BufferAttribute(cl,3));e.setIndex(ix);const v=new T.Mesh(e,vakM.material);v.receiveShadow=true;v.renderOrder=1;scene.add(v);noRefl.push(v)}
 // crowd barriers at the side streets
 const bg=[],tb=(a,b,r=.018)=>{const[g,m]=tube(new T.Vector3(...a),new T.Vector3(...b),r,r,5);bg.push([g,m,0xb9bec0])};tb([-1.1,1.1,0],[1.1,1.1,0]);tb([-1.1,.22,0],[1.1,.22,0]);tb([-1.1,.05,0],[-1.1,1.1,0]);tb([1.1,.05,0],[1.1,1.1,0]);for(let i=1;i<14;i++)tb([-1.1+i*.157,.22,0],[-1.1+i*.157,1.1,0],.009);for(const s of[-.8,.8])tb([s,.03,-.3],[s,.03,.3]);
 bg.push([box(1.7,.26,.02),M4(0,.72,.02),0xffffff]);for(let i=0;i<4;i++)bg.push([box(.2,.262,.024),M4(-.62+i*.42,.72,.02),0xc8332a]);
 inst([[merge(bg),std]],W.bars.map(l=>({...at(l),m:M4(l[0],l[2]+.02,-l[1],0,l[3],0)})),200,90);
 // bicycles along the fronts
 const bk=[],fr=0x20262b,t2=(a,b,r=.016,c=fr)=>{const[g,m]=tube(new T.Vector3(...a),new T.Vector3(...b),r,r,5);bk.push([g,m,c])};for(const x of[-.52,.52]){bk.push([new T.TorusGeometry(.33,.02,5,18),M4(x,.35,0),0x17181a]);bk.push([new T.TorusGeometry(.335,.03,3,10,PI),M4(x,.36,0),fr]);for(let i=0;i<5;i++)t2([x-cos(i*.628)*.32,.35-sin(i*.628)*.32,0],[x+cos(i*.628)*.32,.35+sin(i*.628)*.32,0],.004,0xa0a0a0)}
 t2([-.52,.35,0],[-.12,.33,0]);t2([-.12,.33,0],[-.27,.86,0]);t2([-.52,.35,0],[-.22,.7,0]);t2([-.12,.33,0],[.38,.78,0],.02);t2([.52,.35,0],[.35,.95,0],.018);t2([.35,.95,0],[.3,1.06,0]);t2([.3,1.06,-.27],[.3,1.06,.27],.013);bk.push([box(.25,.06,.17),M4(-.29,.92,0),0x3a2a20],[box(.38,.02,.14),M4(-.58,.76,0),fr],[box(.32,.24,.36),M4(.68,.86,0),0x6e5638]);
 const bl=[];for(let i=0;i<SEG.length&&bl.length<300;i+=4){const ax=SEG[i],az=-SEG[i+1],bx=SEG[i+2],bz=-SEG[i+3],l=hypot(bx-ax,bz-az);if(l<3.5||l>70)continue;const nx=(bz-az)/l,nz=-(bx-ax)/l;for(let k=0;k<l/6;k++){if(rnd()>.42)continue;const u=(k+.3+rnd()*.4)/(l/6);if(u>1)continue;for(const s of[1,-1]){const x=lerp(ax,bx,u)+nx*s*.6,zz=lerp(az,bz,u)+nz*s*.6;const e=near(x,zz);if(e.d>4.5&&e.d<13&&((LN[e.i].x-x)*nx+(LN[e.i].z-zz)*nz)*s>0&&(surf(x,zz)&7)===2){const y=hAt(x,zz)+.11;for(let j=0,m=1+floor(rnd()*3);j<m;j++)bl.push({x,z:zz,m:M4(x+nx*s*j*.42,y,zz+nz*s*j*.42,0,atan2(-(bz-az),bx-ax)+(rnd()<.5?PI:0)+(rnd()-.5)*.25,.0,1,1,1).multiply(M4(0,0,0,-.10*(rnd()<.5?1:-1)))});break}}}}
 inst([[merge(bk),std]],bl,80,70);
 // street name signs
 const names=['Adriaan van Bergenstraat','Pionstraat','Pr. Irenelaan'],post=merge([[cyl(.035,.035,2.7,8),M4(0,1.35,0),0x9fa4a6]]);
 for(const[s,o,n]of[[14,5.2,0],[150,-5.4,0],[245,4.6,0],[392,4.4,1],[560,4.6,1],[715,-5,2],[905,5,2],[1100,-5.6,2],...W.names.filter((n,i)=>i>3&&i!==5&&i!==8).map((n,i)=>[-n[0]-26,0,n[1]])]){const p=s<0?lapPt(-s,5.2):routePt(s,o),y=gnd(p.x,p.z);const g=new T.Group;g.add(new T.Mesh(post,std));const t=label([names[n]??n],512,96,'#0a4a9c','#fff');const pl=new T.Mesh(box(1.25,.235,.02),[0,0,0,0,1,1].map(k=>new T.MeshStandardMaterial(k?{map:t,roughness:.35}:{color:0xffffff})));pl.position.y=2.5;g.add(pl);g.position.set(p.x,y,p.z);g.rotation.y=atan2(p.tx,p.tz)+PI/2*.0;g.traverse(o=>o.castShadow=true);scene.add(g);W.put([p.x,p.z,p.x,p.z,.06,0])}
 // start gantry: W.start is the lap distance right under this banner, and that is where the finish counts
 {const g=new T.Group,tr=0x2b2f33,ps=[];for(const x of[-4.6,4.6]){for(const[a,b]of[[-.15,-.15],[.15,-.15],[.15,.15],[-.15,.15]])ps.push([cyl(.025,.025,5.96,6),M4(x+a,2.98,b),0xb9bec0]);for(let i=0;i<12;i++)ps.push([cyl(.012,.012,.5,4),M4(x,.3+i*.46,.15,0,0,i%2?.65:-.65),0xb9bec0],[cyl(.012,.012,.5,4),M4(x,.3+i*.46,-.15,0,0,i%2?-.65:.65),0xb9bec0]);ps.push([box(1,.12,1),M4(x,.06,0),tr])}
  g.add(new T.Mesh(merge(ps),std));const BW=9.6,BH=1.26,c=document.createElement('canvas'),h=270,w=c.width=round(h*BW/BH);c.height=h;const x=c.getContext('2d'),q=h/3;x.fillStyle='#0a4a9c';x.fillRect(0,0,w,h);
  for(const k of[0,w-5*q]){for(let i=0;i<5;i++)for(let j=0;j<3;j++){x.fillStyle=(i+j)%2?'#f4f4f1':'#101114';x.fillRect(k+i*q,j*q,q+1,q+1)}}x.fillStyle='#fff';x.textAlign='center';x.textBaseline='middle';x.font='700 128px Overpass,Arial';x.fillText('Start / finish',w/2,h*.66,w-11*q);x.font='500 54px Overpass,Arial';x.fillText('Rondje Zuilen',w/2,h*.22);
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=ANI;const bn=new T.Mesh(box(BW,BH,.3),[0,0,0,0,1,1].map(k=>new T.MeshStandardMaterial(k?{map:t,roughness:.6}:{color:0x0a4a9c})));bn.position.y=5.32;g.add(bn);const p=routePt(104,0),e=near(p.x,p.z),n=LN[e.i];W.start=cum[e.i]+(p.x-n.x)*n.tx+(p.z-n.z)*n.tz;g.position.set(p.x,hAt(p.x,p.z),p.z);g.rotation.y=atan2(p.tx,p.tz);g.traverse(o=>o.castShadow=true);scene.add(g);for(const o of[-4.6,4.6]){const q=routePt(104,o);W.put([q.x,q.z,q.x,q.z,.35,0])}}
 // Berlageplein ring wall
 {const X=W.cs[0],Z=-W.cs[1],y=hAt(X,Z)+.09,st=new T.MeshStandardMaterial({color:0xb9b2a2,roughness:.86,side:T.DoubleSide}),add=(g,m)=>{const q=new T.Mesh(g,m);q.position.set(X,y,Z);q.castShadow=q.receiveShadow=true;scene.add(q);return q};
  const lt=a=>add(new T.LatheGeometry(a.map(v=>new T.Vector2(...v)),72),st);lt([[0,-.36],[5.2,-.36]]);lt([[5.2,-.36],[5.2,.16]]);lt([[5.2,.16],[5.62,.16]]);lt([[5.62,.16],[5.62,.12]]);lt([[5.62,.12],[7.3,.12]]);lt([[7.3,.12],[7.3,.17]]);lt([[7.3,.17],[9.2,.17]]);lt([[9.2,.17],[9.2,.05]]);lt([[9.2,.12],[10.05,.12]]);lt([[10.05,.12],[10.05,-.1]]);
  for(let i=0;i<5;i++){const a0=i*2*PI/5+.55,sh=new T.Shape(),w=2*PI/5-.26;sh.absarc(0,0,9.95,a0,a0+w,false);sh.absarc(0,0,9.28,a0+w,a0,true);const g=new T.ExtrudeGeometry(sh,{depth:.40,bevelEnabled:true,bevelSize:.025,bevelThickness:.025,bevelSegments:1,curveSegments:22});g.rotateX(-PI/2);g.translate(0,.12,0);add(g,st)}
  add(merge([[cyl(.16,.42,.55,14),M4(0,-.08,0),0xffffff],[cyl(.30,.30,.06,14),M4(0,.22,0),0xffffff]]),st);
  const wt=add(new T.CircleGeometry(5.2,48).rotateX(-PI/2),new T.MeshStandardMaterial({color:0x2c4038,roughness:.09,metalness:.2}));wt.castShadow=false;wt.position.y+=-.05;
  const n=MOB?420:900,q=new Float32Array(n*3),r=new Float32Array(n*3);for(let i=0;i<n;i++){const a=rnd()*6.283,v=.35+rnd()*.75;r[i*3]=cos(a)*v;r[i*3+1]=6.2+rnd()*1.6;r[i*3+2]=sin(a)*v;q[i*3]=rnd()*1.7}
  const g=new T.BufferGeometry;g.setAttribute('position',new T.BufferAttribute(q,3));g.setAttribute('v',new T.BufferAttribute(r,3));g.boundingSphere=new T.Sphere(new T.Vector3(0,1.5,0),4);
  const m=new T.ShaderMaterial({transparent:true,depthWrite:false,fog:false,uniforms:{uT,k:{value:1}},vertexShader:'attribute vec3 v;uniform float uT;varying float a;void main(){float t=mod(uT+position.x,1.55);vec3 p=vec3(0.,.25,0.)+v*t;p.y-=4.9*t*t;a=smoothstep(0.,.08,t)*(1.-smoothstep(1.1,1.55,t))*step(-.05,p.y);vec4 q=modelViewMatrix*vec4(p,1.);gl_PointSize=clamp(19./-q.z*(1.+t*1.6),1.,7.);gl_Position=projectionMatrix*q;}',fragmentShader:'varying float a;void main(){vec2 c=gl_PointCoord-.5;float d=dot(c,c)*4.;if(d>1.)discard;gl_FragColor=vec4(vec3(1.05,.98,.88),(1.-d)*a*.50);}'});
  const f=new T.Points(g,m);f.position.set(X,y,Z);scene.add(f)}
}
// Everything that differs per vehicle. M mass, I yaw inertia, a/b axles, t half track, r wheel, cd drag, ro rolling [road, grass, grass per m/s],
// eb coasting, br brake, rv/vr reversing, sm steering lock, R/of collision circles, pt/rl pitch and roll per m/s2, fl/w2/lc/lane/so/gap/co/cr/hb rivals,
// cam chase camera [distance, height, aim] landscape and portrait, eye the two views from the vehicle, mn menu [width, height, middle, camera height, side, nearest, sway]; rust/sport: force, power, top speed, corner, grip, steering, braking
const VE={
 auto:{nm:'Auto',knop:'Drift',dr:1,M:1980,I:3100,a:1.44,b:1.45,t:.8,r:.365,cd:.62,ro:[210,620,34],eb:1.15,br:9.6,rv:5200,vr:9,sm:.56,R:.93,of:[1.42,0,-1.42],pt:.0032,rl:-.0046,ls:[170,15],
  ns:2.37,fl:6.2,w2:2.05,lc:1.75,lane:[.95,-.95,.8],so:1.35,gap:5.8,co:[1.35,-1.35],cr:1.88,hb:1.4,la:[4,.62],oc:.8,sp:[.75,1.9,.35],cam:[6.3,2.15,1.12,7.6,2.8,1.0,4],eye:[[.55,1.32,0,0],[-.12,1.24,.36,0]],mn:[5.3,1.8,.80,1.35,2.55,4.6,.42],
  rust:{F:5300,P:112e3,vm:25,lat:5.4,cap:.80,rate:.72,bd:4.2},sport:{F:8400,P:195e3,vm:37,lat:8.,cap:1.02,rate:1,bd:6.5}},
 fiets:{nm:'Fiets',knop:'Bel',kin:1,M:98,I:9,a:.55,b:.51,t:.05,r:.35,cd:.52,ro:[5,22,9],eb:.10,br:4.8,rv:70,vr:1.4,sm:.72,R:.34,of:[.55,0,-.55],pt:.002,rl:0,ls:[230,20],
  ns:.9,fl:2.7,w2:.85,lc:1.9,lane:[.85,-.85,.45],so:.85,gap:2.5,co:[.5,-.5],cr:.68,hb:.53,la:[3,.70],oc:.85,sp:null,cam:[3.9,1.95,1.22,5.0,2.35,1.12,3.4],eye:[[-.30,1.64,0,1],[.40,1.15,0,0]],mn:[1.9,2.0,.93,1.30,.75,3.1,.42],
  rust:{F:160,P:780,vm:10.4,lat:3.9,cap:.46,rate:1.,bd:3.},sport:{F:240,P:1450,vm:14.2,lat:5.4,cap:.64,rate:1.25,bd:4.}},
 fatbike:{nm:'Fatbike',knop:'Toeter',kin:1,M:125,I:14,a:.60,b:.52,t:.05,r:.255,cd:.62,ro:[9,18,4],eb:.45,br:5.4,rv:90,vr:1.4,sm:.74,mu:[1.,.80,.97,.96,.5],R:.38,of:[.6,0,-.55],pt:.002,rl:0,ls:[200,18],
  ns:.85,fl:2.8,w2:.95,lc:1.9,lane:[.85,-.85,.45],so:.9,gap:2.6,co:[.5,-.5],cr:.76,hb:.56,la:[3,.68],oc:.85,sp:[0,.7,.14],cam:[3.9,1.85,1.12,5.0,2.25,1.02,3.6],eye:[[-.30,1.55,0,1],[.46,1.08,0,0]],mn:[1.9,1.85,.87,1.20,.75,3.0,.42],
  rust:{F:270,P:1800,vm:11.8,lat:4.2,cap:.50,rate:.95,bd:3.4},sport:{F:390,P:3300,vm:16.4,lat:5.8,cap:.68,rate:1.2,bd:4.6}},
 quad:{nm:'Quad',knop:'Drift',dr:1,M:345,I:88,a:.62,b:.62,t:.43,r:.305,cd:.75,ro:[45,85,6],eb:1.3,br:7.8,rv:640,vr:5,sm:.60,mu:[.98,.88,.96,.95,.62],R:.62,of:[.42,-.42],pt:.0042,rl:-.0065,ls:[150,13],
  ns:1.05,fl:3.6,w2:1.4,lc:1.8,lane:[.95,-.95,.7],so:1.1,gap:3.5,co:[.42,-.42],cr:1.20,hb:.62,la:[3.4,.62],oc:.8,sp:[.43,.8,.24],cam:[4.5,2.0,1.10,5.7,2.45,1.0,3.8],eye:[[-.12,1.60,0,1],[.62,1.02,0,0]],mn:[2.4,1.9,.86,1.35,.75,3.4,.42],
  rust:{F:1000,P:15.5e3,vm:19.6,lat:4.9,cap:.76,rate:.85,bd:4.},sport:{F:1500,P:29e3,vm:26.5,lat:5.9,cap:.84,rate:1.05,bd:5.2,es:3.2}},
 kart:{nm:'Kart',knop:'Drift',dr:1,kd:1,M:172,I:34,a:.545,b:.475,t:.5,r:.142,cd:.72,ro:[26,60,9],eb:1.2,br:8.2,rv:420,vr:4,sm:.56,mu:[1.04,.66,1.,.98,.5],R:.60,of:[.36,-.30],pt:.0026,rl:-.0035,ls:[210,17],
  ns:.89,fl:3.2,w2:1.38,lc:2.,lane:[1.05,-1.05,.5,-.5,0],so:1.05,gap:2.7,co:[.38,-.34],cr:1.16,hb:.5,la:[3.2,.60],oc:.85,sp:[.55,.6,.16],cam:[4.3,1.75,.78,5.4,2.25,.70,3.6],eye:[[-.38,.97,0,1],[.72,.46,0,0]],mn:[2.1,1.25,.50,.90,.75,2.5,.42],
  rust:{F:640,P:9.6e3,vm:17.6,lat:5.6,cap:.84,rate:1.05,bd:4.4},sport:{F:930,P:17e3,vm:24,lat:7.4,cap:1.,rate:1.25,bd:6.4,es:2.4}},
 brandweer:{nm:'Brandweer',knop:'Sirene',M:12500,I:52000,a:1.95,b:1.95,t:1.,r:.5,cd:5.2,ro:[1100,4600,280],eb:1.,br:6.4,rv:17e3,vr:4.5,sm:.68,R:1.12,of:[2.28,1.2,.1,-.95,-1.95,-2.86],pt:.0050,rl:-.0105,ls:[120,13],
  ns:3.44,fl:9.6,w2:2.55,lc:1.45,lane:[.9,-.9,.7],so:1.35,gap:9,co:[2.3,-.2,-2.7],cr:2.30,hb:1.95,la:[5.5,.78],oc:.5,sp:[1.,3.,.5],cam:[11.2,4.3,2.0,13.6,5.6,1.8,6.5],eye:[[2.02,2.10,.58,1],[3.60,1.30,0,0]],mn:[6.6,3.5,1.55,2.3,.36,8.,.20],
  rust:{F:23e3,P:26e4,vm:19.5,lat:3.3,cap:.52,rate:.70,bd:3.},sport:{F:31e3,P:38e4,vm:27,lat:4.5,cap:.66,rate:.95,bd:4.4}}};
if(!VE[opt.veh])opt.veh='auto';let V=VE.auto,G_=V.rust;const vk=()=>opt.rij+(opt.veh==='auto'?'':'-'+opt.veh); // records are kept per vehicle
const BV=1.42; // a boost raises the top speed by this much; b is the speed profile that goes with it
function profile(){V=VE[opt.veh]||VE.auto;G_=V[opt.rij]||V.rust;for(const p of LN){const k=sqrt(G_.lat/max(p.k2,1e-4));p.v=min(G_.vm,k);p.b=min(G_.vm*BV,k*1.06)}for(let i=2*nLap;i>=0;i--){const a=LN[i%nLap],b=LN[(i+1)%nLap],q=2*G_.bd*2;a.v=min(a.v,sqrt(b.v*b.v+q));a.b=min(a.b,sqrt(b.b*b.b+q*1.1))}}
// The chequered line lies right under the banner. Behind it every starting place gets a box that fits the vehicle, with the first nose at the line.
const LIJN=.84,kop=()=>V.ns+LIJN+.40;let vakM;
function startvak(n){const p=[],c=[],ix=[],q={},vlak=(a,b,o0,o1,k)=>{const m=p.length/3,t=max(1,Math.ceil((b-a)/1.5));for(let i=0;i<=t;i++)for(const o of[o0,o1]){baan(lerp(a,b,i/t),o,q);p.push(q.x,q.y+.014,q.z);c.push(k,k,k*.97)}for(let i=0;i<t;i++){const e=m+i*2;ix.push(e,e+1,e+2,e+1,e+3,e+2)}};
 for(let i=0;i<4;i++)for(let j=0;j<16;j++)vlak(W.start+(i-2)*LIJN/2,W.start+(i-1)*LIJN/2,-3.34+j*.41,-3.34+(j+1)*.41,(i+j)%2?.78:.018);
 const h=V.cr*.5+.34,l=min(1.2,V.ns*.9);for(let i=0;i<n;i++){const a=W.start-LIJN-.16-i*V.gap,o=n<2?0:i%2?-V.so:V.so;vlak(a-.10,a,o-h,o+h,.76);vlak(a-l,a-.10,o-h,o-h+.10,.76);vlak(a-l,a-.10,o+h-.10,o+h,.76)}
 const g=new T.BufferGeometry;g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('normal',new T.Float32BufferAttribute(p.map((_,i)=>i%3===1?1:0),3));g.setAttribute('color',new T.Float32BufferAttribute(c,3));g.setIndex(ix);g.computeBoundingSphere();vakM.geometry.dispose();vakM.geometry=g}
function baan(s,o,q){const k=idx(s),a=LN[k],r=LN[(k+1)%nLap],e=cum[k+1]??W.ll,f=clamp((((s%W.ll)+W.ll)%W.ll-cum[k])/max(.01,e-cum[k]),0,1);q.tx=lerp(a.tx,r.tx,f);q.tz=lerp(a.tz,r.tz,f);q.x=lerp(a.x,r.x,f)-q.tz*o;q.z=lerp(a.z,r.z,f)+q.tx*o;q.y=gnd(q.x,q.z)+humpAtFast(q.x,q.z);return q}
function near(x,z,i0,w){let b=1e9,k=0;if(i0===undefined)for(let i=0;i<nLap;i++){const p=LN[i],d=(p.x-x)**2+(p.z-z)**2;if(d<b){b=d;k=i}}else for(let j=-w;j<=w;j++){const i=(i0+j+nLap)%nLap,p=LN[i],d=(p.x-x)**2+(p.z-z)**2;if(d<b){b=d;k=i}}return{i:k,d:sqrt(b)}}

// ---------------------------------------------------------------- cars: own designs, lofted
const spl=(pts)=>x=>{let i=0;while(i<pts.length-2&&x>pts[i+1][0])i++;const p0=pts[max(i-1,0)],p1=pts[i],p2=pts[i+1],p3=pts[min(i+2,pts.length-1)],h=p2[0]-p1[0],t=clamp((x-p1[0])/h,0,1),m=(a,b)=>b[0]===a[0]?0:(b[1]-a[1])/(b[0]-a[0]);const s=m(p1,p2),l=i?m(p0,p1):s,r=i<pts.length-2?m(p2,p3):s,m1=l*s<=0?0:2*l*s/(l+s),m2=r*s<=0?0:2*r*s/(r+s),t2=t*t,t3=t2*t;return p1[1]*(2*t3-3*t2+1)+m1*h*(t3-2*t2+t)+p2[1]*(3*t2-2*t3)+m2*h*(t3-t2)};
const D={ // z: rear(-) .. front(+)
 cross:{L:4.74,w:.955,top:[[-2.37,.80],[-2.34,1.0],[-2.27,1.07],[-2.18,1.10],[-1.86,1.35],[-1.55,1.485],[-.9,1.60],[-.2,1.625],[.25,1.555],[.75,1.31],[1.12,1.10],[1.6,1.00],[2.05,.885],[2.28,.75],[2.37,.56]],belt:[[-2.37,.76],[-2.32,.97],[-2.1,1.03],[-1,.995],[.9,.94],[1.6,.875],[2.1,.775],[2.37,.53]],roof:.60,ax:[1.44,-1.45],r:.365,win:[-1.92,.98],pil:[-.22,-1.18],ws:[.22,1.1],rw:[-2.18,-1.62]},
 hatch:{L:4.0,w:.87,top:[[-2.0,.6],[-1.97,.95],[-1.85,1.2],[-1.6,1.40],[-.9,1.48],[-.1,1.47],[.25,1.38],[.72,1.14],[1.0,1.0],[1.5,.9],[1.85,.76],[2.0,.5]],belt:[[-2,.58],[-1.93,.88],[-1,.95],[.8,.9],[1.5,.8],[2,.46]],roof:.55,ax:[1.24,-1.25],r:.31,win:[-1.62,.86],pil:[-.22,-1.04],ws:[.2,.98],rw:[-1.93,-1.58]},
 estate:{L:4.55,w:.90,top:[[-2.27,.6],[-2.24,.95],[-2.1,1.22],[-1.85,1.40],[-1,1.465],[-.1,1.45],[.25,1.36],[.8,1.10],[1.1,.97],[1.7,.88],[2.1,.74],[2.27,.48]],belt:[[-2.27,.58],[-2.2,.86],[-1,.92],[.9,.87],[1.7,.78],[2.27,.44]],roof:.56,ax:[1.36,-1.32],r:.32,win:[-1.95,.95],pil:[-.2,-1.12],ws:[.2,1.05],rw:[-2.18,-1.85]},
 van:{L:4.7,w:.95,top:[[-2.35,.6],[-2.33,1.5],[-2.25,1.86],[-1.9,1.92],[0,1.92],[.55,1.86],[.95,1.62],[1.42,1.2],[1.75,1.06],[2.15,.88],[2.35,.5]],belt:[[-2.35,.58],[-2.3,1.0],[0,1.06],[1.3,1.0],[2.0,.8],[2.35,.46]],roof:.78,ax:[1.42,-1.42],r:.33,win:[.12,1.28],pil:[-9,-9],ws:[.66,1.36],rw:[-9,-9]}};
function loft(d,nz,ns){const top=spl(d.top),belt=spl(d.belt),L=d.L/2,p=[],u=[],ix=[];
 for(let i=0;i<=nz;i++){const t=i/nz,z=-L+d.L*(t+(-sin(t*2*PI))*.09),e=abs(z)/L,Y=top(z),b=min(belt(z),Y-.03),en=pow4(e),wd=d.w*(1-.13*en*(z>0?1.25:.8))*(e>.93?sqrt(1-((e-.93)/.074)**2*.33):1),yb=lerp(.2,.27,en),gh=sst(.05,.30,Y-b),rw=lerp(wd*.80,d.roof,gh);
  const c=[[0,yb],[wd*.80,yb],[wd*.955,yb+.045],[wd*.985,yb+.16],[wd,lerp(yb,b,.55)],[wd*.985,lerp(yb,b,.85)],[wd*.945,b],[lerp(wd*.90,rw,.52),lerp(b,Y,lerp(.6,.52,gh))],[rw,lerp(b,Y,.90)],[rw*.80,lerp(b,Y,.975)],[rw*.4,Y-.004],[0,Y]];
  for(let j=0;j<=ns;j++){const s=j/ns*(c.length-1),k=min(floor(s),c.length-2),f=s-k,a=c[max(k-1,0)],q=c[k],r=c[k+1],w=c[min(k+2,c.length-1)];const cr=m=>{const t1=(r[m]-a[m])*.32,t2=(w[m]-q[m])*.32;return q[m]*(2*f**3-3*f*f+1)+t1*(f**3-2*f*f+f)+r[m]*(3*f*f-2*f**3)+t2*(f**3-f*f)};p.push(max(0,cr(0)),cr(1),z);u.push(s,z)}}
 const m=ns+1,half=p.length/3;for(let i=0;i<half;i++){p.push(-p[i*3],p[i*3+1],p[i*3+2]);u.push(u[i*2],u[i*2+1])}
 for(let i=0;i<nz;i++)for(let j=0;j<ns;j++){const a=i*m+j,b=a+1,c=a+m,e=c+1;ix.push(a,b,c,b,e,c);ix.push(a+half,c+half,b+half,b+half,c+half,e+half)}
 for(const[i,f]of[[0,0],[nz,1]])for(let j=1;j<ns;j++){const a=i*m,b=a+j,c=b+1;f?ix.push(a,b,c,a+half,c+half,b+half):ix.push(a,c,b,a+half,b+half,c+half)}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(u,2));g.setIndex(ix);g.computeVertexNormals();const n=g.attributes.normal;for(let i=0;i<=nz;i++)for(const j of[0,ns]){const a=i*m+j;n.setX(a,0);n.setX(a+half,0)}
 return g}
const pow4=e=>e*e*e*e;
function bodyMat(d,o={}){const P=MOB||o.lo?T.MeshStandardMaterial:T.MeshPhysicalMaterial,m=new P({color:o.color??0xffffff,roughness:o.lo||MOB?.24:.34,metalness:o.lo||MOB?.12:.25});if(!(MOB||o.lo)){m.clearcoat=1;m.clearcoatRoughness=.04}
 const U={brk:{value:0},glow:{value:o.lo&&!o.vk?0:1}};m.userData.u=U;m.userData.metal='if(mk>.5&&mk<1.5)metalnessFactor=.0;if(mk>1.5)metalnessFactor=0.;';m.userData.emis='totalEmissiveRadiance+=em;';
 const f=v=>'('+Number(v).toFixed(4)+')',be=d.belt.map(a=>a);
 patch(m,(o.vk?'attribute vec3 aB;varying vec3 vB;':'')+'varying vec3 vL,vCl;varying float vS;varying vec3 vLn;',`${o.vk?'vB=aB;':''}vL=position;vS=uv.x;vLn=normal;
 #ifdef USE_INSTANCING
 vCl=(inverse(modelMatrix*instanceMatrix)*vec4(cameraPosition,1.)).xyz;
 #else
 vCl=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;
 #endif
 `,`varying vec3 vL,vCl;varying float vS;varying vec3 vLn;${o.vk?'varying vec3 vB;\n#define brk vB.x\nuniform float glow;':'uniform float brk,glow;'}float mk;vec3 em;
 // what you see through the glass: seats, head rests, the light on the other side
 vec3 cabin(vec3 p,vec3 d){d+=vec3(1e-4);float YB=${f(d.win[0]>0?1.02:.95)},ZF=${f(d.ws[1]-.1)},ZB=${f(d.win[0]>0?d.win[0]-.55:d.win[0]-.05)};vec3 lo=vec3(${f(-d.w*.86)},.5,ZB),hi=vec3(${f(d.w*.86)},${f(Math.max(...d.top.map(a=>a[1]))-.05)},ZF),t3=max((lo-p)/d,(hi-p)/d);float te=min(t3.x,min(t3.y,t3.z));vec3 q=p+d*te;
  bool op_=q.y>YB&&(te==t3.x&&q.z>${f(d.win[0])}||te==t3.z&&(d.z>0.||${d.win[0]>0?'false':'true'}))${o.pano?'||te==t3.y':''};vec3 sky=mix(vec3(.075,.068,.060),vec3(.40,.43,.47),smoothstep(-.04,.30,d.y));vec3 c=op_?sky*.50:vec3(.010,.010,.011)*(1.+3.*smoothstep(.6,1.2,q.y));float tb=te;
  for(int i=0;i<2;i++){float zr=i==0?${f(d.pil[0]<-5?.05:d.pil[0]+.02)}:${f(d.pil[1]<-5?-50:Math.max(d.pil[1],-1.2)+.06)};
   float t=(zr-p.z)/d.z;if(t>.02&&t<tb){vec3 s=p+d*t;float ax=abs(abs(s.x)-.37);if(i==1)ax=min(ax,abs(s.x)+.03);float y=s.y-YB;bool b=(ax<.255&&y<.0+.03*cos(ax*9.))||(ax<.125&&y>.035&&y<.215-.8*ax*ax);if(b){c=vec3(.013,.0125,.0135)*(.4+1.2*smoothstep(-.5,.25,y))*(1.-.5*smoothstep(.15,.25,ax)*step(y,0.));tb=t;}}
   for(float k=-1.;k<2.;k+=2.){float t=(k*.37-p.x)/d.x;if(t>.02&&t<tb){vec3 s=p+d*t;float y=s.y-YB,z=s.z-zr+(s.y-.9)*.24;bool b=(z>-.09&&z<.07&&y<.02)||(z>-.055&&z<.045&&y>.04&&y<.20);if(b){c=vec3(.012,.0115,.0125)*(.4+1.2*smoothstep(-.5,.25,y));tb=t;}}}}
  ${o.vk?`{float zr=${f((d.pil[0]<-5?.05:d.pil[0]+.02)+.17)},t=(zr-p.z)/d.z;for(int i=0;i<2;i++){if(i==1)t=(.37-p.x)/d.x;if(t>.02&&t<tb+.12){vec3 s=p+d*t;vec2 h=vec2(i==0?s.x-.37:s.z-zr,s.y-YB-.13);if(length(h/vec2(.082,.115))<1.){c=h.y>.045||i==1&&h.x<-.035?vec3(.030,.022,.016):vec3(.17,.105,.075);c*=.75;break;}if(length(vec2(h.x,h.y+.34)/vec2(i==0?.23:.13,.24))<1.){c=vec3(.030,.038,.050);break;}}}}`:''}
  return c;}
float bx(vec2 p,vec2 c,vec2 h,float r){vec2 q=abs(p-c)-h+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}`,
 `mk=0.;em=vec3(0.);vec3 L=vL;float ax=abs(L.x);vec3 paint=diffuseColor.rgb;
 float ar=min(length(L.zy-vec2(${f(d.ax[0])},${f(d.r)})),length(L.zy-vec2(${f(d.ax[1])},${f(d.r)})));
 if(ar<${f(d.r+.055)}&&ax>.5&&L.y<${f(d.r*2+.12)})discard;
 float aw=fwidth(L.z)+fwidth(L.y);
 bool side=vS>6.02&&vS<8.15;bool gz=L.z>${f(d.win[0])}&&L.z<${f(d.win[1])};
 if(ar<${f(d.r+.10)}&&ax>.5&&L.y<${f(d.r*2+.2)}||vS<2.6){mk=2.;paint=vec3(.009);}
 if(vS>6.&&vS<8.2&&gz){float e=min(min(vS-6.02,8.12-vS)*.35,min(L.z-${f(d.win[0])},${f(d.win[1])}-L.z));if(e>0.){float pl=min(abs(L.z-(${f(d.pil[0])})),abs(L.z-(${f(d.pil[1])})));if(pl<.035||e<.022){mk=2.;paint=vec3(.010);if(e<.022&&e>.012&&vS<6.4)paint=vec3(.10);}else mk=1.;}}
 if(L.z>${f(d.ws[0])}&&L.z<${f(d.ws[1])}&&vS>8.2&&ax<${f(d.roof+.06)})mk=1.;
 if(L.z>${f(d.rw[0])}&&L.z<${f(d.rw[1])}&&vS>8.2&&ax<${f(d.roof-.03)})mk=1.;
 ${o.pano?`if(L.z>-1.2&&L.z<${f(d.ws[0])}&&vS>9.6)mk=1.;`:''}
 if(vS>2.9&&vS<6.0&&ax>.6){float s=min(min(abs(L.z-(${f(d.win[1]-.05)})),abs(L.z-(${f(d.pil[0])}))),abs(L.z-(${f(max(d.pil[1],-1.2)+(d.pil[1]<-5?1.2:0))})));float k=1.-smoothstep(.004,.004+aw*.7,s);paint*=1.-.8*k;
  float hd=min(bx(L.zy,vec2(${f(d.pil[0]+.16)},.80),vec2(.09,.011),.01),bx(L.zy,vec2(${f(d.pil[1]<-5?-1:d.pil[1]+.16)},.82),vec2(.09,.011),.01));if(hd<0.)paint*=.45;}
 float hood=1.-smoothstep(.004,.004+aw*.6,abs(ax-(${f(d.w*.74)}+.05*(L.z-1.8))));if(L.z>${f(d.ws[1]+.05)}&&vS>6.6&&L.z<${f(d.L/2-.22)})paint*=1.-.7*hood;
 float F=${f(d.L/2)};
 if(L.z>F-.62){float y=L.y-(${f(o.van?.80:.735)}+.07*(ax-.6)-.10*(L.z-F+.3));if(ax>${f(d.w*.42)}&&abs(y)<.055&&L.z<F-.045){mk=2.;paint=vec3(.05);if(abs(y-.02)<.014){em=vec3(1.,.98,.92)*2.2*glow;paint=vec3(.9);}else if(length(vec2((fract(ax*9.)-.5)/9.,y+.018))<.022){paint=vec3(.75);em=vec3(.5)*glow;}}
  if(L.y<.44&&L.y>.27&&ax<.62&&L.z>F-.30){mk=2.;paint=vec3(.02)*(.6+step(.5,fract(L.y*28.)));}}
 if(L.z<-F+.34&&L.y>.4){float y=L.y-${f(o.van?1.0:.955)};float hh=${o.bar?`mix(.020,.060,smoothstep(${f(d.w*.42)},${f(d.w*.74)},ax))`:'.055'};if(abs(y)<hh&&ax>${o.bar?'0.':'.42'}){mk=2.;float ed=smoothstep(hh,hh-.010,abs(y)),lm=smoothstep(${f(d.w*.40)},${f(d.w*.44)},ax);float seg=mix(1.,.55+.45*step(.16,fract(ax*19.)),lm);float ln=exp(-pow((y-lm*hh*.38)/.010,2.))+lm*exp(-pow((y+hh*.45)/.009,2.))*.8;paint=mix(vec3(.05,.004,.005),vec3(.20,.008,.010),ed);if(lm>.5&&abs(y+.004)<.010&&ax>${f(d.w*.58)})paint=vec3(.42,.40,.38);em=vec3(1.,.035,.022)*seg*ed*(ln*1.15*glow+brk*(1.3+ln*1.6));}}
 ${o.vk?`{float kn=L.x>0.?vB.y:vB.z,hy=L.y-${f(o.van?1.0:.955)};if(L.z<-F+.34&&abs(hy+.035)<.018&&ax>.42||L.z>F-.62&&L.z<F-.045&&abs(L.y-(${f(o.van?.80:.735)}+.07*(ax-.6)-.10*(L.z-F+.3))+.02)<.022&&ax>${f(d.w*.72)}){if(kn>.5){em=vec3(1.,.36,.02)*3.;paint=vec3(.8,.3,.02);}}}`:''}
 if(L.z<-F+.4&&L.y<.45){mk=2.;paint=vec3(.010)*(ax<.5&&fract(ax*6.)<.16&&L.y<.36?2.2:1.);}if(L.z<-F+.34&&abs(ax-(.46+.10*(L.y-.4)))<.006&&L.y>.82)paint*=.2;
 if(ax<.26&&abs(L.y-${f(o.van?.62:.60)})<.056&&abs(L.z)>F-.2){mk=2.;paint=vec3(.85,.56,.03);if(abs(abs(ax)-.252)<.006||abs(abs(L.y-${f(o.van?.62:.60)})-.052)<.003)paint=vec3(.02);float cx=fract((L.x+.24)*14.5);if(ax<.2&&abs(L.y-${f(o.van?.62:.60)})<.032&&cx>.25&&cx<.75&&abs(L.x)<.2)paint=mix(paint,vec3(.02),step(.45,fract(sin(floor((L.x+.24)*14.5)*7.+floor(L.y*60.))*43.)));}
 if(mk>.5&&mk<1.5){paint=vec3(.002);vec3 dr=normalize(L-vCl);em=cabin(L,dr)*(L.z<${f(d.pil[0])}?.62:1.);}else if(mk<.5){paint*=mix(.72,1.,smoothstep(.22,.62,L.y));}
 diffuseColor.rgb=paint;`,'if(mk>.5&&mk<1.5)roughnessFactor=.03;if(mk>1.5)roughnessFactor=.42;',`if(mk<.5&&vS<6.){float k=exp(-pow((vS-5.42)/.15,2.))-exp(-pow((vS-5.02)/.20,2.))*.9-exp(-pow((vS-3.55)/.16,2.))*.55+exp(-pow((vS-3.20)/.16,2.))*.5;normal=normalize(normal+(viewMatrix*vec4(0.,1.,0.,0.)).xyz*k*.34*abs(vLn.x));}`,U);return m}
function wheelGeo(r,lo){const w=.12,g=[],seg=lo?14:36,pr=[[r*.66,-w],[r*.9,-w],[r*.985,-w*.75],[r,-w*.4],[r,w*.4],[r*.985,w*.75],[r*.9,w],[r*.66,w]].map(a=>new T.Vector2(...a));g.push([new T.LatheGeometry(pr,seg),M4(0,0,0,0,0,PI/2),0x141516]);
 g.push([cyl(r*.67,r*.67,.12,seg),M4(0,0,0,0,0,PI/2),0x0b0c0d]);
 const n=lo?7:10,sc=lo?0x8d9195:0x9a9ea2;for(const s of[1,-1]){for(let i=0;i<n;i++)for(const e of lo?[-.13,.13]:[-.09,.09]){const a=i/n*2*PI+e;g.push([box(.022,r*.60,lo?.030:.024),new T.Matrix4().makeRotationX(a).multiply(M4(.088*s,r*.36,0,0,0,-.05*s)),sc])}
  g.push([new T.CylinderGeometry(r*.675,r*.675,.05,seg,1,true),M4(.085*s,0,0,0,0,PI/2),0x7c8084],[new T.RingGeometry(r*.615,r*.675,seg),M4(.110*s,0,0,0,s*PI/2,0),0xa4a8ac],[cyl(.045,.055,.03,10),M4(.095*s,0,0,0,0,PI/2),0x6f7377]);if(!lo)g.push([new T.TorusGeometry(r*.655,.010,6,seg),M4(.108*s,0,0,0,PI/2,0),0xb4b8bc])}
 return merge(g)}
const under=(d)=>merge([[box(d.w*1.62,.5,d.L*.80),M4(0,.52,0),0x050505]]);
function rbox(w,h,d,r=.02,n=3){const x=w/2-r,y=h/2-r,q=new T.Shape();q.absarc(x,y,r,0,PI/2);q.absarc(-x,y,r,PI/2,PI);q.absarc(-x,-y,r,PI,1.5*PI);q.absarc(x,-y,r,1.5*PI,2*PI);const g=new T.ExtrudeGeometry(q,{depth:max(.001,d-2*r),bevelEnabled:true,bevelSize:r*.9,bevelThickness:r,bevelSegments:n,curveSegments:4});g.translate(0,0,-(d-2*r)/2);return g}
function mirrors(d){const y=spl(d.belt)(d.win[1]-.18)+.10,z=d.win[1]-.20,g=rbox(.20,.125,.10,.045);return merge([1,-1].flatMap(s=>[[g,M4(s*(d.w+.085),y,z,0,s*-.12,0),0xffffff],[box(.12,.025,.06),M4(s*(d.w-.005),y-.055,z,0,0,s*.25),0x0a0a0a],[box(.165,.095,.004),M4(s*(d.w+.085)-s*.004,y,z-.062,0,s*-.12,0),0x30353a]]))}
let WM,DK;
const COLS=[0x86100f,0xc9cbcd,0x173a70,0x101214,0x53595e,0x204a36];
function makeCar(color,d=D.cross,o={}){const g=new T.Group,b=new T.Group,m=bodyMat(d,{color,pano:true,bar:true,...o});const body=new T.Mesh(loft(d,MOB?90:150,MOB?44:66),m);body.castShadow=true;b.add(body);const un=new T.Mesh(under(d),DK);b.add(un);const mi=new T.Mesh(mirrors(d),new T.MeshStandardMaterial({color,roughness:.25,metalness:.15,vertexColors:true}));b.add(mi);
 g.add(b);const wg=wheelGeo(d.r,false),wh=[];for(const[z,x]of[[d.ax[0],1],[d.ax[0],-1],[d.ax[1],1],[d.ax[1],-1]]){const p=new T.Group,q=new T.Mesh(wg,WM);q.castShadow=true;p.add(q);p.position.set(x*(d.w-.125),d.r,z);g.add(p);wh.push(p)}
 // soft contact shadow
 g.userData={b,wh,m,mi,d};scene.add(g);return g}
function cars(){WM=new T.MeshStandardMaterial({vertexColors:true,roughness:.5,metalness:.45});DK=new T.MeshStandardMaterial({vertexColors:true,roughness:.95});
 const ty=[['hatch',{}],['estate',{}],['van',{van:1}]];ty.forEach(([n,o],k)=>{const d=D[n],list=W.cars.filter(c=>c[4]===k).map(c=>{const col=new T.Color().setRGB(c[5]/255,c[6]/255,c[7]/255,T.SRGBColorSpace),h={};col.getHSL(h);col.setHSL(h.h,min(1,h.s*1.35),clamp(h.l*(h.l>.45?1.25:.7),.012,.85));const y=hAt(c[0],-c[1]);return{x:c[0],z:-c[1],m:M4(c[0],y,-c[1],0,c[3]+PI/2,0),c:col}});
  const w=wheelGeo(d.r,true),ws=[];for(const z of d.ax)for(const s of[1,-1])ws.push([w,M4(s*(d.w-.12),d.r,z)]);const wm=merge(ws.map(a=>a));{const c=wm.attributes.color.array,s=w.attributes.color.array;for(let i=0;i<4;i++)c.set(s,i*s.length)}
  inst([[loft(d,MOB?30:46,MOB?22:33),bodyMat(d,{...o,lo:1})],[wm,WM],[under(d),DK]],list,MOB?110:190,MOB?46:90)})}

// ---------------------------------------------------------------- audio
let AC,au;function audio(){if(AC||!opt.snd)return;try{AC=new(self.AudioContext||self.webkitAudioContext)}catch{return}
 const g=AC.createGain();g.gain.value=.7;const cp=AC.createDynamicsCompressor();g.connect(cp).connect(AC.destination);const nb=AC.createBuffer(1,AC.sampleRate*2,AC.sampleRate),d=nb.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=random()*2-1;
 const ns=(type,f,q)=>{const s=AC.createBufferSource();s.buffer=nb;s.loop=true;const b=AC.createBiquadFilter();b.type=type;b.frequency.value=f;b.Q.value=q;const v=AC.createGain();v.gain.value=0;s.connect(b).connect(v).connect(g);s.start(0,random());return{b,v}};
 const os=(type,k)=>{const o=AC.createOscillator();o.type=type;const v=AC.createGain();v.gain.value=0;o.connect(v).connect(g);o.start();return{o,v,k}};
 // engine of the quad and the fire engine: a rough pulse through a low-pass filter
 const n=26,re=new Float32Array(n),im=new Float32Array(n);for(let i=1;i<n;i++){const a=i**-.7,h=random()*6.28;re[i]=a*cos(h);im[i]=a*sin(h)}const pw=AC.createPeriodicWave(re,im),lp=AC.createBiquadFilter(),ev=AC.createGain();lp.type='lowpass';lp.frequency.value=400;lp.Q.value=.9;ev.gain.value=0;lp.connect(ev).connect(g);
 const mo=[[1,.55],[.5,.40],[1.503,.16]].map(([k,a])=>{const o=AC.createOscillator(),v=AC.createGain();o.setPeriodicWave(pw);v.gain.value=a;o.connect(v).connect(lp);o.start();return{o,k}});
 // free wheel: a loop of soft clicks, played faster with speed
 const tb=AC.createBuffer(1,AC.sampleRate,AC.sampleRate),td=tb.getChannelData(0);for(let i=0;i<24;i++){const q=floor(i/24*td.length);for(let j=0;j<220&&q+j<td.length;j++)td[q+j]=(random()*2-1)*exp(-j/34)}const ts=AC.createBufferSource(),tv=AC.createGain(),tf=AC.createBiquadFilter();ts.buffer=tb;ts.loop=true;tf.type='bandpass';tf.frequency.value=3600;tf.Q.value=1.1;tv.gain.value=0;ts.connect(tf).connect(tv).connect(g);ts.start();
 const sf=AC.createBiquadFilter(),sv=AC.createGain(),so=[1,1.004].map(k=>{const o=AC.createOscillator();o.type='sawtooth';o.connect(sf);o.start();return{o,k}});sf.type='lowpass';sf.frequency.value=1700;sv.gain.value=0;sf.connect(sv).connect(g);
 au={g,ns,nb,road:ns('lowpass',420,.4),wind:ns('bandpass',900,.5),skid:ns('bandpass',1500,3.5),rum:ns('bandpass',95,1.6),m:[os('sine',1),os('triangle',2.01),os('sine',5.03)],riv:os('triangle',1),eng:{lp,ev,mo,rpm:800},tik:{s:ts,v:tv},sir:{so,v:sv}};
}
function blip(f,t=.12,v=.25,type='sine'){if(!AC)return;const o=AC.createOscillator(),g=AC.createGain();o.type=type;o.frequency.value=f;g.gain.setValueAtTime(v,AC.currentTime);g.gain.exponentialRampToValueAtTime(.001,AC.currentTime+t);o.connect(g).connect(au.g);o.start();o.stop(AC.currentTime+t)}
function zoef(f0,f1,t,v,type='sine'){if(!AC)return;const o=AC.createOscillator(),g=AC.createGain(),n=AC.currentTime;o.type=type;o.frequency.setValueAtTime(f0,n);o.frequency.exponentialRampToValueAtTime(max(20,f1),n+t);g.gain.setValueAtTime(.001,n);g.gain.linearRampToValueAtTime(v,n+.012);g.gain.setValueAtTime(v,n+t*.45);g.gain.exponentialRampToValueAtTime(.001,n+t);o.connect(g).connect(au.g);o.start();o.stop(n+t)}
function ruis(f0,f1,t,v,q=1.2){if(!AC)return;const s=AC.createBufferSource(),b=AC.createBiquadFilter(),g=AC.createGain(),n=AC.currentTime;s.buffer=au.nb;b.type='bandpass';b.Q.value=q;b.frequency.setValueAtTime(f0,n);b.frequency.exponentialRampToValueAtTime(f1,n+t);g.gain.setValueAtTime(.001,n);g.gain.linearRampToValueAtTime(v,n+t*.18);g.gain.setValueAtTime(v,n+t*.45);g.gain.exponentialRampToValueAtTime(.001,n+t);s.connect(b).connect(g).connect(au.g);s.start(n,random());s.stop(n+t)}
function thump(v){if(!AC)return;const s=AC.createBufferSource(),b=AC.createBiquadFilter(),g=AC.createGain();const n=AC.createBuffer(1,AC.sampleRate*.25,AC.sampleRate),d=n.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=(random()*2-1)*exp(-i/d.length*7);s.buffer=n;b.type='lowpass';b.frequency.value=300+v*90;g.gain.value=min(1.2,v*.14);s.connect(b).connect(g).connect(au.g);s.start()}
const GEAR=[0,2.2,4,6.4,9.5,13.5,18.5,28,99];
function sound(p,dt){if(!AC)return;const t=AC.currentTime,on=state==='play'&&opt.snd?1:0,v=abs(p.u),k=opt.veh,th=max(0,p.thr),set=(a,x,c=.05)=>a.setTargetAtTime(x,t,c),q=(a,b,c,d,e,f=d)=>({auto:a,fiets:b,fatbike:c,quad:d,brandweer:e,kart:f})[k]??a;
 set(au.g.gain,on?.7:0);const f=q(70,70,120,70,70)+v*q(21,21,46,21,21),el=q(1,0,.6,0,0);au.m.forEach((m,i)=>{set(m.o.frequency,f*m.k);set(m.v.gain,el*[.05,.016,.012][i]*min(1,v/6)*(.35+abs(p.thr)*.9))});
 set(au.road.v.gain,min(.34,v*.0095)*(p.air?0:1)*q(1,1.15,1.5,1.2,1.25));set(au.road.b.frequency,260+v*17);set(au.wind.v.gain,min(.16,v*v*.0001*q(1,7,5,1.6,1)));set(au.skid.v.gain,p.air?0:clamp((p.slip-.13)*1.3,0,.28)*(p.sf===1?.25:1));set(au.skid.b.frequency,1150+p.slip*900);
 const r=p.sf===3||p.sf===2?.26:p.sf===1?.32:.02;set(au.rum.v.gain,p.air?0:r*min(1,v/9));set(au.rum.b.frequency,40+v*5.5);
 // combustion engines: one cylinder for the quad, six and a gearbox for the fire engine
 const E=au.eng;let w=0,hz=20,cut=300;if(k==='quad'){w=v<.6?1500+th*2300:2300+v*150+th*1400;E.rpm=lerp(E.rpm,w,min(1,dt*7));hz=E.rpm/120;cut=300+E.rpm*.13+th*900;w=.30+.16*th}else if(k==='kart'){w=v<.6?2100+th*2400:3000+v*300+th*1000+(p.bst>0?1400:0);E.rpm=lerp(E.rpm,w,min(1,dt*8));hz=E.rpm/60;cut=380+E.rpm*.13+th*800;w=.15+.08*th}else if(k==='brandweer'){let i=0;while(v>GEAR[i+1])i++;w=v<.7?640+th*520:860+1120*(v-GEAR[i])/(GEAR[i+1]-GEAR[i]);E.rpm=lerp(E.rpm,w,min(1,dt*4.5));hz=E.rpm/20;cut=210+E.rpm*.16+th*420;w=.30+.16*th}
 E.mo.forEach(m=>set(m.o.frequency,hz*m.k,.03));set(E.lp.frequency,cut);set(E.ev.gain,w>1?0:w*.62);
 set(au.tik.v.gain,(k==='fiets'||k==='fatbike')&&th<.05&&v>1?.10:0,.03);au.tik.s.playbackRate.setTargetAtTime(clamp(v/V.r/6.28,.2,6),t,.05);
 set(au.sir.v.gain,sir&&k==='brandweer'?.075:0,.02);const hi=t%1.24<.62;for(const m of au.sir.so)set(m.o.frequency,(hi?585:440)*m.k,.008);
 let b=99,bv=v;for(const a of rivals)b=min(b,hypot(a.x-p.x,a.z-p.z));if(VKR?.aan()){for(const a of VKR.lijst())if(!a.kin){const d=hypot(a.x-p.x,a.z-p.z);if(d<b){b=d;bv=a.v}}set(au.riv.o.frequency,38+bv*7);set(au.riv.v.gain,clamp(.05*(1-b/22),0,.045)*(.35+bv/12))}else{set(au.riv.o.frequency,q(240,0,300,48,62,70)+v*q(14,0,20,2.2,2.4,5));set(au.riv.v.gain,clamp(.05*(1-b/18),0,.04)*q(1,0,.5,2,2.4))}}
// bell, horn and siren; pigeons do not like them
let sir=false,schrik=0;
function actie(){if(state!=='play')return;if(mode==='magic'){if(!fin&&cd<=.6&&MG.gebruik()){const e=$('itm');if(/knop$|spatie$/.test($('mel').textContent))melT=0;e.classList.add('af');setTimeout(()=>e.classList.remove('af'),180)}return}const k=opt.veh;if(V.dr)return;schrik=.4;if(k==='fiets')for(let i=0;i<11;i++)setTimeout(()=>{blip(2240+i%2*24,.45,.055);blip(3570,.22,.028);blip(5120,.10,.014)},i*38);
 else if(k==='fatbike')for(const d of[0,240])setTimeout(()=>{blip(392,.20,.10,'square');blip(494,.20,.08,'square')},d);else{sir=!sir;$('drf').classList.toggle('aan',sir)}}

// ---------------------------------------------------------------- physics
const P={x:0,z:0,y:0,vy:0,yaw:0,u:0,v:0,r:0,st:0,thr:0,brk:0,hb:0,pitch:0,roll:0,slip:0,sf:0,air:false,i:0,s:0,lap:0,cp:0,bump:0,wheel:0,hp:0,sp:0,pv:0,rv:0};
const G=9.81;
function place(p,s,off=0){const i=idx(s),a=LN[i];p.x=a.x-a.tz*off;p.z=a.z+a.tx*off;p.yaw=atan2(a.tx,a.tz);p.u=p.v=p.r=p.vy=p.st=0;p.y=gnd(p.x,p.z);p.i=i;p.pitch=p.roll=p.pv=p.rv=0}
const idx=s=>{s=((s%W.ll)+W.ll)%W.ll;let i=floor(s/W.ll*nLap);while(i<nLap-1&&cum[i+1]<s)i++;while(i>0&&cum[i]>s)i--;return i};
const MU=[1.02,.66,.98,.97,.4];
function phys(p,inp,dt){const M_=V.M,LA=V.a,LB=V.b;
 const fx=sin(p.yaw),fz=cos(p.yaw),rx=-fz,rz=fx; // forward, and right-hand side
 const sf=surf(p.x,p.z)&7;p.sf=sf;const sp=abs(p.u);
 // steering: limited by available grip so a thumb is enough
 const mu=((V.mu||MU)[sf]??.6)*(p.ice>0?.55:1),bf=p.bst>0?1:0,kd=V.kd&&inp.hb&&sp>5?1:0,hbk=inp.hb&&!V.kd,cap=(1+.25*kd)*min(V.sm,atan2((LA+LB)*mu*G*G_.cap,max(p.u*p.u,V.kin?5:14))),sr=(2.4-min(1.5,sp*.045))*G_.rate;const tgt=inp.st*cap;p.st+=clamp(tgt-p.st,-dt*sr,dt*sr);
 const load=p.air?0:clamp(1+p.sp*1.2,.2,1.6);
 let F=0;const dir=p.u>=-.3;if(inp.th>0||bf&&inp.br<=0)F+=min(G_.F*(1+1.9*bf)*(.55+.45*min(1,sp/5)),G_.P*(1+2.6*bf)/max(sp,4))*max(inp.th,bf)*clamp((G_.vm*(bf?BV:1.02)-p.u)*.6,0,1);if(!bf&&p.u>G_.vm*1.05&&V.kd)F-=M_*1.5;if(inp.br>0){if(p.u>.6)F-=inp.br*M_*V.br;else F-=inp.br*V.rv*(p.u>-V.vr?1:0)}
 if(inp.th<=0&&inp.br<=0&&p.u>.5)F-=M_*V.eb;const Fm=mu*M_*G*load;F=clamp(F,-Fm,Fm);
 const drag=.5*1.22*V.cd*p.u*abs(p.u)+V.ro[sf===1?1:0]*sign(p.u)*min(1,sp)+(sf===1?V.ro[2]*p.u:0);
 if(V.kin){ // two wheels: they lean into the bend instead of sliding
  p.slip=0;if(!p.air){const m=mu*G*1.05/max(sp,1),rk=clamp(p.u*Math.tan(p.st)/(LA+LB),-m,m);p.u+=dt*(F-drag)/M_;p.r=lerp(p.r,rk,min(1,dt*10));p.v*=exp(-dt*7);if(inp.th<=0&&sp<.25&&inp.br<=0)p.u*=.9}
 }else{
 const long=F/Fm||0,lat=sqrt(max(.12,1-long*long*.72));
 const ud=max(sp,2.5),wv=p.v+LA*p.r,c0=cos(p.st),s0=sin(p.st),af=atan2(wv*c0-p.u*s0,max(abs(p.u*c0+wv*s0),2.5)),ar=atan2(p.v-LB*p.r,ud); // slip seen from the front wheel itself: none at standstill, so you can pull away with the wheel turned
 const pac=(a,D)=>-D*sin(1.38*atan2(a*10.5,1));const Ff=pac(af,Fm*.5*lat),hb=hbk&&sp>3?.42:1,Fr=pac(ar,Fm*.5*(inp.th>.5&&long>0?lerp(1,lat,.7):lat)*hb*1.04);
 if(hbk&&sp>1)F-=M_*2.2*sign(p.u);if(kd)F-=M_*.5;
 p.slip=p.air?0:max(abs(ar),abs(af)*.7)*min(1,sp/6);if(kd&&abs(inp.st)>.25&&!p.air)p.slip=max(p.slip,.27);
 if(!p.air){const cs=cos(p.st),sn=sin(p.st);p.u+=dt*((F-drag-Ff*sn)/M_+p.r*p.v);p.v+=dt*((Ff*cs+Fr)/M_-p.r*p.u);p.r+=dt*((LA*Ff*cs-LB*Fr)/V.I);
  const esc=hbk?.25:G_.es||(opt.rij==='sport'?1.7:2.9);p.r-=p.r*esc*dt*(abs(ar)>.09?2.2:.45);if(sp<2.5){const k=exp(-dt*9*(1-sp/2.5));p.v*=k;const rk=p.u*Math.tan(p.st)/(LA+LB);p.r=lerp(p.r,rk,min(1,dt*14*(1-sp/2.5)))}
  if(inp.th<=0&&sp<.25&&inp.br<=0)p.u*=.9}
 }
 p.thr=inp.th-(inp.br>0?.3:0);p.brk=inp.br;
 const vx=fx*p.u+rx*p.v,vz=fz*p.u+rz*p.v;p.yaw-=p.r*dt;const f2x=sin(p.yaw),f2z=cos(p.yaw);
 // keep world velocity when the body turns
 p.x+=vx*dt;p.z+=vz*dt;
 // suspension
 const W2=V.t,g=(a,b)=>{const x=p.x+f2x*a-f2z*b,z=p.z+f2z*a+f2x*b;return gnd(x,z)+humpAtFast(x,z)};
 const h0=g(LA,W2),h1=g(LA,-W2),h2=g(-LB,W2),h3=g(-LB,-W2),hm=(h0+h1+h2+h3)/4;let d=hm-p.y;p.air=d<-.13;
 const a=p.air?-G:d*V.ls[0]-p.vy*V.ls[1];p.vy+=a*dt;p.y+=p.vy*dt;if(p.y<hm-.12){if(p.vy<-1.4)p.bump=max(p.bump,-p.vy);p.y=hm-.12;if(p.vy<0)p.vy*=-.05}p.sp=clamp(d*6,-1,1);
 const tp=atan2(((h2+h3)-(h0+h1))/2,LA+LB)-(p.air?0:clamp((F-drag)/M_,-10,10)*V.pt),tr=V.kin?atan2(p.u*p.r,G):atan2((h1+h3)-(h0+h2),4*W2)+clamp(p.r*p.u,-11,11)*V.rl;
 p.pv+=((tp-p.pitch)*150-p.pv*15)*dt;p.pitch+=p.pv*dt;p.rv+=((tr-p.roll)*(V.kin?95:130)-p.rv*(V.kin?15:13))*dt;p.roll+=p.rv*dt;p.wheel+=p.u*dt/V.r;p.da=lerp(p.da||0,kd&&!p.air?clamp(inp.st*1.5,-1,1)*.42:0,min(1,dt*6));
}
let HB=null;function humpAtFast(x,z){ // cached raster of speed tables
 if(!HB)return 0;const i=((x-HB.x)*4)|0,j=((z-HB.z)*4)|0;return i<0||j<0||i>=HB.w||j>=HB.h?0:HB.d[j*HB.w+i]/1000}
function makeHB(){let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;for(let i=0;i<RT.length;i+=2){x0=min(x0,RT[i]);x1=max(x1,RT[i]);z0=min(z0,-RT[i+1]);z1=max(z1,-RT[i+1])}x0-=6;z0-=6;x1+=6;z1+=6;const w=((x1-x0)*4)|0,h=((z1-z0)*4)|0,d=new Uint8Array(w*h);for(const[a,b]of W.hump)for(let s=a-.1;s<b+.1;s+=.12)for(let o=-3.8;o<3.8;o+=.15){const p=routePt(s,o),i=((p.x-x0)*4)|0,j=((p.z-z0)*4)|0,r=min(1.1,(b-a)/2);d[j*w+i]=max(d[j*w+i],100*clamp(min(s-a,b-s)/r,0,1))}HB={x:x0,z:z0,w,h,d}}
function hitSeg(p,off,R,s){const cx=p.x+sin(p.yaw)*off,cz=p.z+cos(p.yaw)*off;let dx=s[2]-s[0],dz=s[3]-s[1];const l=dx*dx+dz*dz,t=l?clamp(((cx-s[0])*dx+(cz-s[1])*dz)/l,0,1):0;let nx=cx-(s[0]+dx*t),nz=cz-(s[1]+dz*t);const d=hypot(nx,nz),rr=R+(s[4]||0);if(d>=rr||d<1e-5)return;nx/=d;nz/=d;resolve(p,off,nx,nz,rr-d,.18)}
function resolve(p,off,nx,nz,pen,e,wv=0){p.x+=nx*pen;p.z+=nz*pen;const fx=sin(p.yaw),fz=cos(p.yaw),rx=-fz,rz=fx;let vx=fx*p.u+rx*p.v,vz=fz*p.u+rz*p.v; // contact velocity incl. yaw
 const lat=off,px=vx+rx*p.r*lat,pz=vz+rz*p.r*lat,vn=px*nx+pz*nz-wv;if(vn<0){const arm=(rx*nx+rz*nz)*off,im=-(1+e)*vn/(1+arm*arm*V.M/V.I);vx+=nx*im;vz+=nz*im;p.r+=arm*im*V.M/V.I;const tv=(px*-nz+pz*nx)*.06;vx-=-nz*tv;vz-=nx*tv;p.u=vx*fx+vz*fz;p.v=vx*rx+vz*rz;p.r=clamp(p.r,-3.2,3.2);if(-vn>1){p.bump=max(p.bump,-vn);p.hit=max(p.hit||0,-vn)}}return vn}
function collide(p){const i=floor(p.x/8),j=floor(p.z/8);for(let a=-1;a<2;a++)for(let b=-1;b<2;b++){const L=grid.get((i+a)*4096+j+b);if(L)for(const s of L)for(const o of V.of)hitSeg(p,o,V.R,s)}}

// ---------------------------------------------------------------- rivals
let rivals=[],pcar,ghost,ghostRec=[],ghostBest=null;
const RN=[['Vecht',0x2f7fb5,.90],['Pion',0xe3b125,.945],['Irene',0x2c8a5d,.985],['Berlage',0x7440b8,.96],['Tuyll',0xd9661f,.925]]; // the last two only join in Magic Kart
function rivalStep(a,dt,go){const i=idx(a.s),n=LN[i],n2=LN[(i+4)%nLap];const bs=a.bst>0;let v=(bs?min(n.b,n2.b):min(n.v,n2.v))*a.k;if(!go)v=0;if(a.spin>0)v=min(v,1.5);else if(a.ice>0)v*=.5;else if(a.slow>0)v*=.42;
 // rubber band, gentle
 const gap=a.prog-P.prog;v*=mode==='magic'?clamp(1-gap*.0017,.80,1.10)*(opt.rij==='sport'?1:.965):clamp(1-gap*.0011,.86,1.07);if(bs)a.bst-=dt;
 let to=a.doel??a.lane;const chk=(o,os,oo)=>{let d=os-a.s;d-=round(d/W.ll)*W.ll;if(d>0&&d<V.fl*2.25+a.v*.5&&abs(oo-a.o)<V.w2){if(o.v<a.v+1){to=oo>0?oo-V.w2-.1:oo+V.w2+.1;if(d<V.fl)v=min(v,max(o.v-.5,0))}}};
 for(const b of rivals)if(b!==a)chk(b,b.s,b.o);if(P.near<7&&!(P.gh>0))chk({v:P.u},P.s,P.off);
 let wijk=false;if(V.kd&&P.bst>0&&!(a.bst>P.bst)){let d=a.s-P.s;d-=round(d/W.ll)*W.ll;if(d>0&&d<24&&abs(a.o-P.off)<V.w2+.2){wijk=true;to=P.off>.5||P.off>-.5&&a.o<P.off?P.off-V.w2-.3:P.off+V.w2+.3}}
 to=clamp(to,-V.lc,V.lc);a.o+=clamp(to-a.o,-dt*(wijk?5.5:2.4),dt*(wijk?5.5:2.4))*min(1,a.v/5);
 const acc=v>a.v?min(G_.F/V.M*(.6+.4*min(1,a.v/5)),G_.P/V.M/max(a.v,4))*1.02*(bs?2.5:1):-min(a.spin>0?12:7,V.br*(a.spin>0?2:1));a.thr=v>a.v-.5&&a.v>.1?1:0;a.v=v>a.v?min(v,a.v+acc*dt):max(v,a.v+acc*dt);a.kick*=exp(-dt*2.5);a.s+=a.v*dt;a.prog+=a.v*dt;
 const k=idx(a.s),q=LN[k],r=LN[(k+1)%nLap],f=((a.s%W.ll+W.ll)%W.ll-cum[k])/(cum[k+1]-cum[k]),tx=lerp(q.tx,r.tx,f),tz=lerp(q.tz,r.tz,f),o=a.o+a.kick;const X=lerp(q.x,r.x,f)-tz*o,Z=lerp(q.z,r.z,f)+tx*o;
 const yaw=atan2(tx,tz)-clamp((to-a.o)*.05,-.1,.1)*(a.v>3?1:0)*1;let dy=yaw-a.yaw;dy-=round(dy/2/PI)*2*PI;const st_=dy*min(1,dt*9);a.yaw+=st_;a.r=lerp(a.r||0,-st_/dt,min(1,dt*6));a.st=lerp(a.st||0,atan2((V.a+V.b)*a.r,max(a.v,2)),min(1,dt*8));a.roll=lerp(a.roll||0,V.kin?atan2(a.v*a.r,G):clamp(a.v*a.r,-9,9)*V.rl,min(1,dt*7));a.x=X;a.z=Z;const hb=V.hb,hf=gnd(X+tx*hb,Z+tz*hb)+humpAtFast(X+tx*hb,Z+tz*hb),hr=gnd(X-tx*hb,Z-tz*hb)+humpAtFast(X-tx*hb,Z-tz*hb),y=(hf+hr)/2;a.y=lerp(a.y,y,min(1,dt*14));a.pitch=lerp(a.pitch,-(v>a.v+.3?.02:v<a.v-.3?-.03:0)-atan2(hf-hr,2*hb)*.8,min(1,dt*10));a.wheel+=a.v*dt/V.r;a.brake=v<a.v-.4;
 // contact with player
 const dx=P.x-a.x,dz=P.z-a.z;if(a===rivals[0])P.gh=max(0,(P.gh||0)-dt);if(abs(P.u)<1.6&&go&&dx*dx+dz*dz<(V.fl+V.cr)**2*.5&&(P.jm=(P.jm||0)+dt)>.9){P.gh=3;P.jm=0}else if(abs(P.u)>3)P.jm=0;const rq=(V.fl+V.cr)**2;if(!(P.gh>0)&&dx*dx+dz*dz<rq)for(const oa of V.co)for(const op of V.co){const cx=a.x+sin(a.yaw)*oa,cz=a.z+cos(a.yaw)*oa,px=P.x+sin(P.yaw)*op,pz=P.z+cos(P.yaw)*op;let nx=px-cx,nz=pz-cz;const d=hypot(nx,nz);if(d<V.cr&&d>.01){nx/=d;nz/=d;const wv=(sin(a.yaw)*nx+cos(a.yaw)*nz)*a.v,vn=resolve(P,op,nx,nz,(V.cr-d)*.7,.25,wv);const side=(nx*-cos(a.yaw)+nz*sin(a.yaw));a.kick=clamp(a.kick-side*(V.cr-d)*.8,-.7,.7);if(vn<0)a.v=max(0,a.v+vn*.35*(sin(a.yaw)*nx+cos(a.yaw)*nz>0?1:-.4))}}
}

// ---------------------------------------------------------------- input
const K={},I={st:0,th:0,br:0,hb:0};let tst=0,tg=0,tb=0,th_=0;
addEventListener('keydown',e=>{if(e.metaKey||e.ctrlKey)return;K[e.code]=1;if(/Arrow|Space/.test(e.code)&&state==='play')e.preventDefault();if(e.repeat)return;if(mode==='magic'?/^(Space|KeyE|Enter)$/.test(e.code):e.code==='Space'||e.code==='KeyH')actie();if(e.code==='KeyC')nextCam();if(e.code==='KeyR')reset();if(e.code==='Escape'||e.code==='KeyP')state==='play'?pause():paused&&resume()});
addEventListener('keyup',e=>K[e.code]=0);addEventListener('blur',()=>{for(const k in K)K[k]=0});
function hold(id,f){const e=$(id),ids=new Set;e.addEventListener('pointerdown',v=>{v.preventDefault();ids.add(v.pointerId);try{e.setPointerCapture(v.pointerId)}catch{}e.classList.add('on');f(1)});const u=v=>{ids.delete(v.pointerId);if(!ids.size){e.classList.remove('on');f(0)}};for(const t of['pointerup','pointercancel','lostpointercapture'])e.addEventListener(t,u)}
hold('gas',v=>tg=v);hold('brk',v=>tb=v);hold('drf',v=>{th_=v;if(v&&mode!=='magic')actie()});hold('itm',v=>{if(v)actie()});let bl=0,br=0;hold('aL',v=>{bl=v;tst=br-bl});hold('aR',v=>{br=v;tst=br-bl});
{const e=$('steer'),k=$('knob').firstElementChild;let id=null,x0=0;const mv=x=>{const d=clamp((x-x0)/80,-1,1);if(abs(x-x0)>80)x0=x-sign(d)*80;tst=sign(d)*abs(d)**1.55;k.style.transform=`translateX(${d*52}px)`};
 e.addEventListener('pointerdown',v=>{v.preventDefault();if(id!==null)return;id=v.pointerId;x0=v.clientX;try{e.setPointerCapture(id)}catch{}});e.addEventListener('pointermove',v=>{if(v.pointerId===id)mv(v.clientX)});const u=v=>{if(v.pointerId===id){id=null;tst=0;k.style.transform=''}};e.addEventListener('pointerup',u);e.addEventListener('pointercancel',u);e.addEventListener('lostpointercapture',u)}
for(const t of['touchmove','gesturestart','contextmenu','dblclick'])document.addEventListener(t,e=>{if(state==='play'||t!=='touchmove')e.preventDefault()},{passive:false});
let kst=0,gpb=0;function input(dt){const l=(K.ArrowLeft||K.KeyA?1:0),r=(K.ArrowRight||K.KeyD?1:0),t=r-l;kst+=clamp(t-kst,-dt*(t?4.2:7),dt*(t?4.2:7));let gp=null;try{gp=[...(navigator.getGamepads?.()||[])].find(g=>g&&g.connected)}catch{}
 I.st=clamp(kst+tst,-1,1);I.br=max(K.ArrowDown||K.KeyS?1:0,tb);I.th=max(K.ArrowUp||K.KeyW?1:0,tg,MOB&&opt.auto&&!tb&&state==='play'?1:0);I.hb=V.dr&&((mode==='magic'?K.ShiftLeft||K.ShiftRight:K.Space||V.kd&&K.ShiftLeft)||th_)?1:0;
 if(gp){const a=gp.axes[0]||0;if(abs(a)>.1)I.st=clamp(a*abs(a),-1,1);I.th=max(I.th,gp.buttons[7]?.value||0);I.br=max(I.br,gp.buttons[6]?.value||0);const b=gp.buttons[0]?.pressed?1:0;if(mode==='magic'?gp.buttons[5]?.pressed||gp.buttons[1]?.pressed:b&&V.dr)I.hb=1;if(b&&!gpb)actie();gpb=b}}

// ---------------------------------------------------------------- game flow
let state='load',paused=false,mode='race',clock=0,cd=0,fin=false,wrong=0,camM=0,steps=0,msgT=0;
const fmt=t=>`${floor(t/60)}:${(t%60).toFixed(1).padStart(4,'0')}`;
// the chosen vehicle: every kind has the same handles (pose, verf, rem), sculpted ones are fetched when needed
const VK={GU,MOB,ver:11},mijn={},pool={};let wis=null;
const haal=v=>v==='auto'?Promise.resolve():v==='brandweer'?Promise.race([document.fonts?.load?.('900 40px Overpass').catch(()=>{}),new Promise(r=>setTimeout(r,1500))]):VT.laad(()=>state==='load'?get('voertuigen.json',1.1e6):fetch('voertuigen.json'));
function nieuw(c,i,lod){if(opt.veh!=='auto'){const g=VT.maak(VK,opt.veh,i,lod);g.userData.verf(c);if(g.userData.los)noRefl.push(...g.userData.los);return g}
 const g=makeCar(c),u=g.userData,sd=VT.schaduw(.90,2.15,-2.2,.62,.40,[[.82,1.44,.24],[-.82,1.44,.24],[.82,-1.45,.24],[-.82,-1.45,.24]]);g.add(sd);noRefl.push(sd);scene.remove(g);return Object.assign(u,{verf(k){u.m.color.set(k);u.mi.material.color.set(k)},rem(v){u.m.userData.u.brk.value=v},pose(p,st){u.b.rotation.set(p.pitch,0,p.roll||0);u.wh.forEach((w,j)=>{w.rotation.y=j<2?-st:0;w.children[0].rotation.x=p.wheel})}}),g}
function wissel(){ // swap the player's vehicle in the menu
 const v=opt.veh;sir=false;knoppen();bests();for(const b of $('oV').querySelectorAll('button'))b.setAttribute('aria-busy',b.dataset.v===JSON.stringify(v)&&!mijn[v]);
 const w=wis=(async()=>{await haal(v);if(opt.veh!==v)return;await new Promise(r=>setTimeout(r,20));let g=mijn[v];if(!g){g=nieuw(COLS[opt.col]??COLS[0],0,'hi');ren.setRenderTarget(A_);const c=ren.compileAsync(g,cam,scene).catch(()=>{});ren.setRenderTarget(null);await Promise.race([c,new Promise(r=>setTimeout(r,9000))]);mijn[v]=g}if(opt.veh!==v)return;
  if(pcar)scene.remove(pcar);pcar=g;scene.add(g);for(const a of rivals)scene.remove(a.g);rivals=[];if(ghost){scene.remove(ghost);ghost=null}profile();P.u=P.v=P.r=P.st=P.roll=P.pitch=P.rv=P.pv=0;P.y=gnd(P.x,P.z);paint()})().catch(e=>{console.error(e);if(opt.veh===v&&v!=='auto'){opt.veh='auto';store.set('opt',opt);segs();const z=wissel();klacht('Dat voertuig laden lukt niet. Probeer het zo nog eens.');return z}}).finally(()=>{if(wis===w)wis=null;if(!wis)for(const b of $('oV').querySelectorAll('button'))b.removeAttribute('aria-busy')});
 MG?.stop();if(paused){paused=false;$('mt').textContent='Rondje Zuilen';$('mGo').hidden=true}return w}
function schim(){if(!ghost){ghost=nieuw(0xffffff,0,'lo');scene.add(ghost);const gm=new T.MeshBasicMaterial({color:0xcfe6ff,transparent:true,opacity:.28,depthWrite:false});ghost.traverse(o=>{if(o.isMesh){if(o.material.isShaderMaterial)o.scale.setScalar(0);o.material=gm;o.castShadow=false}})}ghost.userData.w=0}
function msg(t,d=1.2){$('msg').textContent=t;$('msg').style.opacity=1;msgT=d}
const klacht=t=>{$('res').textContent=t;$('res').hidden=false};
let MG=null,tover=null;
function boost(a,t,k=1.4){const n=!(a.bst>.3)||k>2;a.bst=a.bst>.3&&k>2?min(2.9,max(t,a.bst+.8)):max(a.bst||0,t);if(a===P){if(n){ruis(380,3400,.7,.46);zoef(170,620,.6,.10,'sawtooth')}shake=max(shake,.25);if(P.u>1)P.u=max(P.u,min(P.u+k,G_.vm*BV))}}
let VKR=null;function straat(){return VKR??=verkeer({scene,cam,noRefl,W,P,hoogte:(x,z)=>gnd(x,z)+humpAtFast(x,z),drempel:humpAtFast,D,loft,bodyMat,wheelGeo,under,mirrors,merge,M4,WM,DK,MOB,VK,resolve,V:()=>V,sirene:()=>sir&&opt.veh==='brandweer',haalFiets:()=>VT.laad(()=>fetch('voertuigen.json')),
 toeter:(s,v)=>{for(const f of s==='bus'?[311,370]:[415,523])blip(f,.42,.10*v,'square')},bel:v=>{for(let i=0;i<7;i++)setTimeout(()=>{blip(2240+i%2*24,.4,.05*v);blip(3570,.2,.025*v)},i*40)}})}
let melT=0;function meld(t,k=''){const e=$('mel');e.textContent=t;e.className=k;e.style.opacity=1;melT=1.7}
function magisch(){ // Magic Kart: everyone drives a kart; the first time the spells are built as well
 audio();AC?.resume?.();if(MG&&opt.veh==='kart'&&!wis)return start('magic');if(tover)return;const e=$('mMagic').firstChild;e.textContent='Even toveren';$('mMagic').setAttribute('aria-busy',true);
 tover=(async()=>{if(opt.veh!=='kart'){opt.veh='kart';store.set('opt',opt);segs();wissel()}if(wis)await wis;if(opt.veh!=='kart')return;if(!MG){await new Promise(r=>setTimeout(r,20));const m=MK.magie({scene,cam,noRefl,GU,uT,MOB,CALM,W,P,LN,idx,baan,gnd,sky:worldU.sky,blip:(f,t,v,y)=>blip(f,t*1.5,v*2.2,y),zoef:(a,b,t,v,y)=>zoef(a,b,t*1.15,v*1.7,y),ruis:(a,b,t,v,q)=>ruis(a,b,t*1.15,v*2.1,q),thump:v=>thump(v*1.6),boost,meld,schud:v=>{shake=max(shake,v);if(MOB)navigator.vibrate?.(v*70)},pcar:()=>pcar,sport:()=>opt.rij==='sport',hoog:()=>innerHeight*PR*.9});
  m.grp.visible=true;ren.setRenderTarget(A_);const c=ren.compileAsync(m.grp,cam,scene).catch(()=>{});ren.setRenderTarget(null);await Promise.race([c,new Promise(r=>setTimeout(r,9000))]);m.grp.visible=false;MG=m}return true})().catch(e=>{console.error(e);klacht('Magic Kart laden lukt niet. Probeer het zo nog eens.')}).finally(()=>{tover=null;e.textContent='Magic Kart';$('mMagic').removeAttribute('aria-busy')});return tover.then(ok=>ok&&state==='menu'&&start('magic'))}
function start(m){if(wis){wis.then(()=>start(m));return}mode=m;if(m!=='magic')MG?.stop();VKR?.stop();Object.assign(P,{bst:0,spin:0,draai:0,ice:0,slow:0,sh:0,inv:0,dl:0,da:0,it:null,rol:0});profile();audio();AC?.resume?.();paused=false;fin=false;clock=0;for(const a of rivals)scene.remove(a.g);rivals=[];
 paint();const s0=W.start-kop();let ps=s0,po=0;startvak(m==='race'?4:m==='magic'?6:1);
 if(m==='race'||m==='magic'){const L=m==='magic'?RN:RN.slice(0,3),G2=pool[opt.veh]??=[];L.forEach(([n,c,k],i)=>{const g=G2[i]??=nieuw(c,i+1,MOB?'lo':''),s=s0-i*V.gap,o=i%2?-V.so:V.so;scene.add(g);const a={n,g,s,o,i:i+1,hex:'#'+new T.Color(c).getHexString(),lane:V.lane[i]??0,k,v:0,yaw:0,prog:s-W.start,x:0,z:0,y:0,kick:0,wheel:0,pitch:0};const q=LN[idx(s)];a.yaw=atan2(q.tx,q.tz);a.y=gnd(q.x,q.z);rivals.push(a)});ps=s0-L.length*V.gap;po=-V.so}
 if(m==='free'){const S_=straat();S_.profiel(G_.lat,G_.bd,G_.vm);po=1.35}place(P,ps,po);P.s=ps;P.prog=ps-W.start;P.lap=0;stuck=0;traag=0;P.near=0;P.off=po;steps=0;ghostRec=[];lapT=0;
 ghostBest=m==='time'?store.get('ghost3-'+vk(),null):null;if(ghostBest)schim();if(ghost)ghost.visible=!!ghostBest;
 for(const a of rivals){a.v=0;rivalStep(a,.001,false);a.v=0}
 if(m==='magic'){MG.start(rivals);tips=0}$('menu').hidden=true;$('hud').hidden=false;state='play';cd=m==='free'?0:3.6;P.gh=0;if(m==='free')VKR.start(opt.vk);hudMode();camSnap=true;lodT=0;if(MOB){const d=document.documentElement;try{d.requestFullscreen?.({navigationUI:'hide'})?.then(()=>screen.orientation?.lock?.('landscape').catch(()=>{})).catch(()=>{})}catch{}}
 if(MOB&&innerHeight>innerWidth&&!store.get('rot',0)){msg('Draai je telefoon voor meer zicht',2.5);store.set('rot',1)}}
let lapT=0,camSnap=true,stuck=0,vastX=0,vastZ=0;
function knoppen(){$('drf').textContent=(VE[opt.veh]||VE.auto).knop;$('drf').classList.toggle('aan',sir);$('oC').hidden=opt.veh==='brandweer';const k={fiets:'bel',fatbike:'toeter',brandweer:'sirene',kart:'drift'}[opt.veh]||(TOUCH?'drift':'handrem');$('help').textContent=TOUCH?`Links schuif je om te sturen, rechts zitten rem en ${k}.`:`Pijltjes of WASD rijden, spatie ${k}, C camera, R terug op de weg, Esc pauze. In Magic Kart: spatie schieten, shift drift. Een gamepad werkt ook.`}
function hudMode(){knoppen();$('hud').classList.toggle('mk',mode==='magic');$('itm').hidden=mode!=='magic';$('mel').style.opacity=0;$('wrn').hidden=true;itL=null;$('touch').hidden=!TOUCH;$('hud').classList.toggle('auto',opt.auto);$('hud').classList.toggle('pd',TOUCH&&!opt.auto);$('knob').parentElement.style.display=opt.steer==='duim'?'':'none';$('aL').style.display=$('aR').style.display=opt.steer==='duim'?'none':''}
function pause(){if(state!=='play')return;state='menu';paused=true;$('mt').textContent='Pauze';$('res').hidden=true;$('mGo').hidden=false;$('menu').hidden=false}
function resume(){audio();AC?.resume?.();paused=false;$('menu').hidden=true;state='play';hudMode()}
function finish(te){fin=true;traag=1.8;for(const[f,d]of[[660,120],[880,240],[1320,360]])setTimeout(()=>blip(f,.3,.14),d);const t=clock-te;let r='';if(mode==='race'||mode==='magic'){const pl=1+rivals.filter(a=>a.fin).length;const nm=['Gewonnen!','Tweede!','Derde','Vierde','Vijfde','Zesde'][pl-1];msg(nm,3);r=`${nm}${nm.endsWith('!')?'':'.'} Je reed ${opt.laps} ${opt.laps>1?'rondes':'ronde'} in ${fmt(t)}.`}
 setTimeout(()=>{if(state!=='play'||!fin)return;state='menu';paused=false;$('mt').textContent='Rondje Zuilen';$('mGo').hidden=true;$('res').textContent=r;$('res').hidden=!r;$('menu').hidden=false},3200)}
function reset(){if(state!=='play')return;const yw_=P.yaw,j=mode==='free'?near(P.x,P.z).i:P.i,pr=P.prog;let d=cum[j]-P.s;d-=round(d/W.ll)*W.ll;place(P,cum[j],0);if(mode==='free'){const y0=yw_,b=VKR.strook({x:P.x,z:P.z,yaw:y0},16)||VKR.strook(P,16);if(b){[P.x,P.z]=b.punt(0);P.yaw=b.yaw;P.y=gnd(P.x,P.z)}}P.prog=pr+d;P.s=cum[j];P.near=0;stuck=0;P.gh=3;camSnap=true}
// Progress is always the place on the map: every metre the position moves along the lap counts, forwards and back, however you drive.
// Off the line we look further ahead and behind, so the other side of a roundabout or the second carriageway keeps its place in the lap.
function volg(){const e=near(P.x,P.z,P.i,14);if(e.d<7)return e;const w=near(P.x,P.z,P.i,70);return w.d<e.d-2?w:e}
function lapLogic(dt){const e=volg(),n=LN[e.i];P.i=e.i;P.near=e.d;const ds=(P.x-n.x)*n.tx+(P.z-n.z)*n.tz;P.off=(P.x-n.x)*-n.tz+(P.z-n.z)*n.tx;const s=cum[e.i]+ds;let d=s-P.s;d-=round(d/W.ll)*W.ll;P.s=s;P.prog+=d;
 // stuck is measured on the map as well, because wheels can keep turning against a tree
 if(hypot(P.x-vastX,P.z-vastZ)>1||cd>0||fin||!(I.th>0||I.br>0)||mode==='free'&&vrS<2.5){vastX=P.x;vastZ=P.z;stuck=0}else stuck+=dt;if(stuck>2.8){reset();msg('Terug op de weg',1);return}

 const dot=sin(P.yaw)*n.tx+cos(P.yaw)*n.tz;wrong=mode!=='free'&&dot<-.5&&P.u>4&&e.d<9?wrong+dt:0;if(wrong>1.1&&msgT<=0)msg('Verkeerde kant op',.6);
 if(e.d>64&&mode!=='free'){reset();msg('Terug op de weg',1)}
 if(mode==='free'){const g=near(P.x,P.z);P.i=g.i;if(g.d>62){reset();msg('Terug op de weg',1)}return}
 const over=P.prog+V.ns-(P.lap+1)*W.ll;if(over>=0&&!fin){P.lap++;const te=min(dt,over/max(P.u,1)),t=lapT-te;lapT=te;blip(880,.25);if(mode==='time'){const b=store.get('best3-'+vk(),0);if(!b||t<b){store.set('best3-'+vk(),+t.toFixed(2));store.set('ghost3-'+vk(),ghostRec);ghostBest=ghostRec;schim();ghost.visible=true;msg(b?`Record ${fmt(t)}`:fmt(t),2.2)}else msg(`${fmt(t)}  +${(t-b).toFixed(1)}`,2.2);ghostRec=[];bests()}else if(P.lap>=opt.laps)finish(te);else msg(`Ronde ${P.lap+1}`,1.2)}
 for(const a of rivals)if(!a.fin&&a.prog+V.ns>=opt.laps*W.ll){a.fin=true}}
function bests(){const b=store.get('best3-'+vk(),0);$('best').textContent=b?`Je record: ${fmt(b)}`:'Rijd tegen je eigen schim';$('best').classList.toggle('rec',!!b)}
let acc=0;
function sim(dt){acc=min(acc+dt,.1);const h=1/120;while(acc>=h){acc-=h;tick(h)}}
function tick(h){input(h);const go=cd<=.6||mode==='free';let inp=I;if(cd>0){const b=Math.ceil(cd-.6);cd-=h;const a=Math.ceil(cd-.6);if(a!==b){if(a>0){msg(a,.9);blip(440,.15)}else{msg('Rijden!',.9);blip(880,.4)}}}
 if(!go)inp={st:I.st,th:0,br:0,hb:0};if(go&&!fin)inp=assist(I);if(fin)inp={st:auto(),th:0,br:.5*(P.u>1?1:0),hb:0};
 if(P.bst>0)P.bst-=h;if(V.kd&&go&&!fin){if(I.hb&&abs(I.st)>.25&&P.u>6&&!P.air)P.dl=min(2.2,(P.dl||0)+h);else if(P.dl>0){if(P.dl>.7)boost(P,P.dl>1.5?1.25:.65);P.dl=0}} // a long drift pays off
 if(P.spin>0)inp={st:0,th:0,br:P.u>3?.5:0,hb:0};else if(P.ice>0||P.slow>0){const m=G_.vm*(P.ice>0?.5:.42);inp={st:inp.st*(P.ice>0?.65:1),th:P.u>m?0:inp.th,br:P.u>m*1.4?max(inp.br,.3):inp.br,hb:0}}
 phys(P,inp,h);collide(P);if(go&&mode!=='free'&&!fin){clock+=h;lapT+=h}else if(mode==='free')clock+=h;for(const a of rivals)rivalStep(a,h,go);if(mode==='free')VKR.tick(h);
 if(++steps%4===0){lapLogic(h*4);if(mode==='magic')MG.tick(h*4,go&&cd<=0&&!fin);if(mode==='time'&&go&&steps%12===0)ghostRec.push(+P.x.toFixed(2),+P.y.toFixed(2),+P.z.toFixed(2),+P.yaw.toFixed(3))}
 if(P.hit>1.5){thump(P.hit);shake=min(1,P.hit*.09);if(MOB)navigator.vibrate?.(min(60,P.hit*6))}else if(P.bump>1.2){thump(P.bump*.5);shake=max(shake,min(.35,P.bump*.07))}P.hit=0;P.bump=0;marks()}
let sk_=null,skT=0,vrS=99;
function rustigAan(q){ // free roaming: help to keep to your own lane, whichever way you go, and to stop behind the others
 if(--skT<=0){skT=6;sk_=VKR.strook(P);vrS=VKR.voor(V.fl*.5,V.cr*.5)}const rust=opt.rij!=='sport',b=sk_,u=max(0,P.u);let vt=P.bst>0?G_.vm*BV:G_.vm;if(b){vt=min(b.v(u*.15+2),b.v(u*.3+4));}let vr=rust?vrS:99;if(abs(q.st)>.3||q.th>0&&!MOB&&P.u<1)vr=max(vr,3);
 const w=min(vt,vr);if(MOB&&opt.auto&&!q.br){AI_.th=clamp((w-P.u)*.6,0,1);if(P.u>w+(vr<vt?.4:1.2))AI_.br=clamp((P.u-w)*(vr<vt?.24:.14),vr<.3?.25:0,vr<vt?.9:.6);if(vr<.4&&P.u<.6){AI_.th=0;AI_.br=P.u>.12?.4:0}}else if(rust&&!q.br&&(b&&P.u>vt*1.10||P.u>vr+.3)){AI_.th=0;AI_.br=clamp((P.u-min(vt*1.06,vr))*.16,0,.8)}
 if(rust&&b&&P.u>2&&!(q.hb&&!V.kd)){const[x,z]=b.punt(V.la[0]+P.u*V.la[1],clamp(b.off*.55,-1.2,1.2)*V.oc);let d=P.yaw-atan2(x-P.x,z-P.z);d-=round(d/2/PI)*2*PI;const a=clamp(d*(1+P.u*.12)*2.6-P.r*.30,-1,1);AI_.st=clamp(q.st*.9+a*(.70-.62*abs(q.st)),-1,1)}return AI_}
const AI_={st:0,th:0,br:0,hb:0};function assist(q){AI_.st=q.st;AI_.th=q.th;AI_.br=q.br;AI_.hb=q.hb;if(mode==='free')return rustigAan(q);const n=LN[P.i];if(P.near>7||q.hb&&!V.kd||P.u<2)return AI_;const dot=sin(P.yaw)*n.tx+cos(P.yaw)*n.tz;if(dot<.45)return AI_;
 const rust=opt.rij!=='sport';const n2=LN[(P.i+2)%nLap],n4=LN[(P.i+4)%nLap];let vt=P.bst>0?min(n2.b,n4.b):min(n2.v,n4.v),vr=99;const vb=V.kd?min(n2.b,n4.b):vt;const bo=V.kd&&P.bst>0;if(rust&&!(P.gh>0))for(const a of rivals){let d=a.s-P.s;d-=round(d/W.ll)*W.ll;if(d>0&&d<(bo?V.fl*.75:V.fl*.89+P.u*.45)&&abs(a.o-P.off)<V.w2*(bo?.6:.85))vr=min(vr,max(min(2.5,V.fl),a.v+(d-V.fl)*.5))}
 if(MOB&&opt.auto&&!q.br){vt=min(vt,vr);AI_.th=clamp((vt*(rust?1:1.02)-P.u)*.6,0,1);const w=min(vb,vr);if(P.u>w+1.2)AI_.br=clamp((P.u-w)*.14,0,.6)}else if(rust&&!q.br&&(P.u>vb*1.10||P.u>vr+.3)){AI_.th=0;AI_.br=clamp((P.u-min(vb*1.06,vr))*.12,0,.5)}
 if(rust){const la=(P.i+round((V.la[0]+P.u*V.la[1])/2))%nLap,t=LN[la],o=clamp(P.off,-1.5,1.5)*V.oc,x=t.x-t.tz*o,z=t.z+t.tx*o;let d=P.yaw-atan2(x-P.x,z-P.z);d-=round(d/2/PI)*2*PI;const a=clamp(d*(1+P.u*.12)*2.6-P.r*.30,-1,1);AI_.st=clamp(q.st*.85+a*(.72-.5*abs(q.st)),-1,1)}
 return AI_}
let shake=0;function auto(){const n=LN[(P.i+5)%nLap],a=atan2(n.x-P.x,n.z-P.z);let d=P.yaw-a;d-=round(d/2/PI)*2*PI;return clamp(d*2.5,-1,1)}

// ---------------------------------------------------------------- skid marks + smoke
let SK,sp,sn=0,sl=[null,null];function fx(){const N=900,g=new T.BufferGeometry;SK={g,p:new Float32Array(N*12),a:new Float32Array(N*4),N,k:0};g.setAttribute('position',new T.BufferAttribute(SK.p,3));g.setAttribute('al',new T.BufferAttribute(SK.a,1));const ix=[];for(let i=0;i<N;i++)ix.push(i*4,i*4+1,i*4+2,i*4+1,i*4+3,i*4+2);g.setIndex(ix);const m=new T.Mesh(g,new T.ShaderMaterial({transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-6,vertexShader:'attribute float al;varying float a;void main(){a=al;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying float a;void main(){gl_FragColor=vec4(.02,.02,.022,a);}'}));m.frustumCulled=false;m.renderOrder=2;scene.add(m);noRefl.push(m);
 const n=MOB?90:170,q=new T.BufferGeometry;sp={p:new Float32Array(n*3),a:new Float32Array(n*2),d:Array.from({length:n},()=>({l:0})),n,g:q};q.setAttribute('position',new T.BufferAttribute(sp.p,3));q.setAttribute('a',new T.BufferAttribute(sp.a,2));const pm=new T.Points(q,new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{h:{value:800}},vertexShader:'attribute vec2 a;varying float v;uniform float h;void main(){v=a.x;vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=min(a.y*h/-m.z,420.);}',fragmentShader:'varying float v;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vec3(.80,.66,.50)*.62,v*pow(max(0.,1.-d),1.5));}'}));pm.frustumCulled=false;pm.renderOrder=3;scene.add(pm);sp.m=pm}
function puff(x,z,u,yaw,sz){const s=sp.d[sn=(sn+1)%sp.n];Object.assign(s,{l:.62,x:x+(random()-.5)*sz*.8,y:gnd(x,z)+sz*.5,z:z+(random()-.5)*sz*.8,vx:sin(yaw)*u*.42+(random()-.5)*1.1,vy:.7+random()*.9,vz:cos(yaw)*u*.42+(random()-.5)*1.1,s:sz})}
function marks(){if(V.sp&&opt.nat>0&&steps%14===0)for(const a of[P,...rivals]){const u=a===P?P.u:a.v;if(u>7&&(a!==P||!P.air&&P.sf!==1)){const o=random()<.5?V.sp[0]:-V.sp[0],b=V.sp[1];puff(a.x-sin(a.yaw)*b-cos(a.yaw)*o,a.z-cos(a.yaw)*b+sin(a.yaw)*o,u,a.yaw,V.sp[2])}}
 if(steps%5)return;const on=P.slip>.16&&!P.air&&P.sf!==1&&abs(P.u)>3;const rx=-cos(P.yaw),rz=sin(P.yaw);[V.t,-V.t].forEach((o,w)=>{const x=P.x-sin(P.yaw)*V.b+rx*o,z=P.z-cos(P.yaw)*V.b+rz*o,y=gnd(x,z)+humpAtFast(x,z)+.018,c=[x-rx*.1,y,z-rz*.1,x+rx*.1,y,z+rz*.1];if(on&&sl[w]){const k=SK.k;SK.p.set(sl[w],k*12);SK.p.set(c,k*12+6);const a=min(.55,(P.slip-.12)*2.2);SK.a.fill(a,k*4,k*4+4);SK.k=(k+1)%SK.N;SK.g.attributes.position.needsUpdate=SK.g.attributes.al.needsUpdate=true}sl[w]=on?c:null;if(on&&P.slip>.24&&random()<.5){const s=sp.d[sn=(sn+1)%sp.n];Object.assign(s,{l:1,x,y:y+.15,z,vx:(random()-.5)*1.2,vy:.5+random()*.5,vz:(random()-.5)*1.2,s:.5})}})}

// ---------------------------------------------------------------- view
function nextCam(){camM=(camM+1)%3;camSnap=true}
const cp=new T.Vector3,ct=new T.Vector3,v3=new T.Vector3;let cy=0,fov=60;
function pose(g,p,st,dt){g.position.set(p.x,p.y,p.z);g.rotation.set(0,p.yaw-(p.da||0)+(p.draai||0),0);g.userData.pose(p,st,dt,hypot(cam.position.x-p.x,cam.position.y-p.y-1,cam.position.z-p.z))}
function camera(dt){if(cam.view?.enabled)cam.clearViewOffset();const f=P.u>=-1?1:-1,asp=cam.aspect,pt=asp<.8;const sx=sin(P.yaw),sz=cos(P.yaw);shake*=exp(-dt*5);const sk=CALM?0:shake+min(.05,abs(P.u)*.0007);
 if(camM===0){let dy=P.yaw-cy;dy-=round(dy/2/PI)*2*PI;cy=camSnap?P.yaw:cy+dy*min(1,dt*(4.4+abs(P.u)*.06));const C=V.cam,D_=(pt?C[3]:C[0])+abs(P.u)*.024,h=pt?C[4]:C[1];v3.set(P.x-sin(cy)*D_,0,P.z-cos(cy)*D_);const y=P.y+h;cp.set(v3.x,camSnap?y:lerp(cp.y,y,min(1,dt*9)),v3.z);cp.y=max(cp.y,gnd(cp.x,cp.z)+.6);ct.set(P.x+sin(cy)*C[6],P.y+(pt?C[5]:C[2]),P.z+cos(cy)*C[6])}
 else{const[a,h0,o0]=V.eye[camM-1],rl=V.kin?P.roll:0,h=h0*cos(rl)+o0*sin(rl),o=o0*cos(rl)-h0*sin(rl);v3.set(sx*a+cos(P.yaw)*o,h,sz*a-sin(P.yaw)*o);cp.set(P.x+v3.x,P.y+v3.y,P.z+v3.z);ct.set(cp.x+sx*10,cp.y-Math.tan(P.pitch)*10-(V.eye[camM-1][3]?(V.kin?2.4:1.5):.25),cp.z+sz*10)}
 {const z=camM&&V.eye[camM-1][3];pcar.visible=!camM||!!z;pcar.userData.oog=!!z}cam.position.copy(cp);if(sk>.001){cam.position.x+=(random()-.5)*sk*.16;cam.position.y+=(random()-.5)*sk*.16}cam.lookAt(ct);if(!CALM){const t=uT.value,q=min(1,abs(P.u)/20)*(P.sf===0?.35:1);cam.rotateZ((camM?-P.roll*.6:-P.roll*(V.kin?.22:.45))+(sin(t*7.3)+sin(t*11.7+1))*.0011*q);cam.rotateX((sin(t*8.9)+sin(t*13.1+2))*.0010*q)}
 const F=(pt?74:54)+min(14,abs(P.u)*(V.kin?.62:.38))+(camM?10:0)+(P.bst>0?12:0);fov=camSnap?F:lerp(fov,F,min(1,dt*(P.bst>0?7:3)));if(abs(cam.fov-fov)>.05){cam.fov=fov;cam.updateProjectionMatrix()}camSnap=false}
let ma=0,vak=null,vt_=0;
function meet(){ // the two parts of the screen that the menu leaves free: between title and panel, and beside the panel
 const a=$('kop').getBoundingClientRect(),b=$('panel').getBoundingClientRect(),W=innerWidth,H=innerHeight,q=[[8,a.bottom+4,W-8,b.top-6],[b.right+8,8,W-8,H-8]].filter(q=>q[3]-q[1]>110&&q[2]-q[0]>150);if(q.length||!vak)vak=q.length?q:[[0,0,W,H]]}
function menuCam(dt){ma+=CALM?0:dt*.09;if(!vak||(vt_+=dt)>.4){meet();vt_=0}const[w,h,c,y,a0,r0,sw]=V.mn,W=innerWidth,H=innerHeight,f=44,t=Math.tan(f/360*PI)*2;let r=1e9,q=vak[0];for(const k of vak){const d=max(h*H/(t*(k[3]-k[1])),w*H/(t*(k[2]-k[0])))*1.06;if(d<r){r=d;q=k}}r=clamp(r,r0,r0*2.3);
 const a=P.yaw+a0+sin(ma)*sw;pcar.userData.oog=false;cam.position.set(P.x+sin(a)*r,P.y+y,P.z+cos(a)*r);cam.position.y=max(cam.position.y,gnd(cam.position.x,cam.position.z)+.9);ct.set(P.x,P.y+c,P.z);cam.lookAt(ct);cam.fov=f;cam.setViewOffset(W,H,W/2-(q[0]+q[2])/2,H/2-(q[1]+q[3])/2,W,H);pcar.visible=true}
function sunUpdate(){const d=v3;cam.getWorldDirection(d);const r=sun.userData.r,o=r*.72,ts=2*r/sun.shadow.mapSize.x;let x=cam.position.x+d.x*o,z=cam.position.z+d.z*o;const y=2;// snap to texels in light space
 const right=new T.Vector3(0,1,0).cross(SUN).normalize(),up=new T.Vector3().crossVectors(SUN,right);const c=new T.Vector3(x,y,z),a=c.dot(right),b=c.dot(up);c.addScaledVector(right,round(a/ts)*ts-a).addScaledVector(up,round(b/ts)*ts-b);sun.target.position.copy(c);sun.position.copy(c).addScaledVector(SUN,170);sun.target.updateMatrixWorld()}
// minimap
let mp;function mapInit(){const c=$('map'),r=c.getBoundingClientRect(),k=min(devicePixelRatio||1,2),w=(r.width||104)*k,h=(r.height||128)*k;c.width=w;c.height=h;let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;for(const p of LN){x0=min(x0,p.x);x1=max(x1,p.x);z0=min(z0,p.z);z1=max(z1,p.z)}const s=min((w-16*k)/(x1-x0),(h-16*k)/(z1-z0));mp={c:c.getContext('2d'),k,w,h,f:(x,z)=>[w/2+(x-(x0+x1)/2)*s,h/2+(z-(z0+z1)/2)*s]}}
function map(){const{c,k,w,h,f}=mp;c.clearRect(0,0,w,h);c.lineJoin='round';for(const[l,s]of[[7,'#0006'],[3.4,'#fff']]){c.beginPath();for(let i=0;i<nLap;i+=4){const p=f(LN[i].x,LN[i].z);i?c.lineTo(...p):c.moveTo(...p)}c.closePath();c.lineWidth=l*k;c.strokeStyle=s;c.stroke()}{const a=LN[idx(W.start)],[x,y]=f(a.x,a.z),u=-a.tz*k,v=a.tx*k;c.lineCap='butt';for(const[l,w,s]of[[7,5.4,'#fff'],[5.6,3,'#111']]){c.beginPath();c.moveTo(x-u*l,y-v*l);c.lineTo(x+u*l,y+v*l);c.lineWidth=w*k;c.strokeStyle=s;c.stroke()}}const dot=(x,z,col,r)=>{const p=f(x,z);c.beginPath();c.arc(p[0],p[1],r*k,0,7);c.fillStyle=col;c.fill();c.lineWidth=1.5*k;c.strokeStyle='#fff';c.stroke()};if(VKR?.aan())for(const a of VKR.lijst())if(!a.kin){const p=f(a.x,a.z);c.beginPath();c.arc(p[0],p[1],(a.soort==='bus'?2.6:1.9)*k,0,7);c.fillStyle=a.soort==='bus'?'#1d8f86':'#3b4248';c.fill()}for(const a of rivals)dot(a.x,a.z,a.hex,4);dot(P.x,P.z,'#c8432f',5.5)}
let itL='',wrT=0,tips=0;function spreuk(){ // the spell in your hand, and the warning for what is coming from behind
 const ks=Object.keys(MK.SPR),k=P.rol>0?ks[floor(MG.tijd()*12)%5]:P.it,t=k?k+(P.rol>0?'?':P.nn):'';if(t!==itL){itL=t;const e=$('itm'),q=k&&MK.SPR[k];e.classList.toggle('vol',!!P.it);e.style.setProperty('--k',q?q.css:'#ffffff55');e.innerHTML=(q?`<svg viewBox="0 0 24 24" aria-hidden="true">${q.ic}</svg>`:'<svg viewBox="0 0 24 24" aria-hidden="true" class="leeg"><path d="M12 2.500 17 9l-5 12.500L7 9zM7 9h10"/></svg>')+(P.it&&P.nn>1?`<b>${P.nn}</b>`:'')+`<span>${P.it?q.nm:P.rol>0?'':'Pak een kristal'}</span>${P.it&&!TOUCH?'<em>Spatie</em>':''}`;if(P.it&&P.rol<=0&&!tips++&&store.get('tipM',0)<2){store.set('tipM',store.get('tipM',0)+1);meld(`${q.nm}: ${TOUCH?'tik op de knop':'druk op spatie'}`,P.it);melT=2.6}e.setAttribute('aria-label',P.it?`${q.nm} gebruiken`:'Geen spreuk')}
 const w=MG.waar();$('wrn').hidden=!(w>0);if(w>0&&(wrT-=.066)<=0){wrT=.42-.26*w;blip(1180+w*420,.07,.09,'square')}const f=$('fxl');f.className=P.ice>0?'ijs':P.slow>0?'str':'';f.style.opacity=max(P.ice>0?min(1,P.ice*2):0,P.slow>0?min(.9,P.slow*2):0)}
let ht=0,lastSt='';function hud(dt){if(msgT>0&&(msgT-=dt)<=0)$('msg').style.opacity=0;ht-=dt;if(ht>0)return;ht=.066;$('kmh').textContent=round(abs(P.u)*3.6);$('sp').classList.toggle('bst',P.bst>0);$('street').style.visibility=cd>.6&&mode!=='free'?'hidden':''; // keep the banner in sight until the startconst pw=$('pw').firstElementChild,q=clamp(P.thr>0?P.thr:P.brk?-.9*P.brk:P.u>1?-.3:0,-1,1);pw.style.left=(q<0?30+q*30:30)+'%';pw.style.width=abs(q)*(q<0?30:70)+'%';pw.style.background=q<0?'#7fd48a':'#fff';
 if((melT-=.066)<=0)$('mel').style.opacity=0;if(mode==='magic')spreuk();
 if(mode==='race'||mode==='magic'){const pl=1+rivals.filter(a=>a.prog>P.prog).length;$('pos').innerHTML=`${pl}<small>e van ${rivals.length+1}</small>`;$('time').textContent=fmt(clock);$('sub').textContent=opt.laps>1?`Ronde ${min(P.lap+1,opt.laps)} van ${opt.laps}`:''}
 else if(mode==='time'){const b=store.get('best3-'+vk(),0);$('pos').textContent='';$('time').textContent=fmt(lapT);$('sub').textContent=b?`Record ${fmt(b)}`:'Eerste ronde'}else{$('pos').textContent='';$('time').textContent='Vrij rijden';$('sub').textContent=''}
 let st='';for(const n of W.names)if(cum[P.i]>=n[0])st=n[1];if(st!==lastSt)$('street').textContent=lastSt=st;map()}
// menu options
function seg(id,items,key,cb){const e=$(id);for(const[v,t,css]of items){const b=document.createElement('button');if(css){b.className='col';b.style.background=css;b.setAttribute('aria-label',t)}else b.textContent=t;b.dataset.v=JSON.stringify(v);b.onclick=()=>{if(opt[key]===v)return;opt[key]=v;store.set('opt',opt);segs();cb&&cb()};e.append(b)}e.dataset.k=key}
function segs(){for(const e of document.querySelectorAll('.seg'))for(const b of e.querySelectorAll('button'))b.setAttribute('aria-pressed',b.dataset.v===JSON.stringify(opt[e.dataset.k]));$('oI').textContent=`${opt.laps} ${opt.laps>1?'rondes':'ronde'}, ${opt.rij==='sport'?'sport':'rustig'}, ${opt.nat>.5?'nat':opt.nat?'vochtig':'droog'}`}
function paint(){pcar?.userData.verf(COLS[opt.col]??COLS[0])}
{const w=(x,y,q)=>`<circle cx="${x}" cy="${y}" r="${q}"/>`,ic={auto:'<path d="M3 20v-5l5-2 7-6h13l8 6 8 2v5h-4M14 20h20M8 20H3M16 13h18M24 7v6"/>'+w(11,20,3.4)+w(37,20,3.4),
 fiets:w(12,18,7)+w(36,18,7)+'<path d="M12 18h10l9-9H18l4 9M12 18l6-9-1-3h-4M36 18 30.500 5h-4M22 18l1 3"/>',fatbike:'<g stroke-width="3">'+w(12,18,6)+w(37,18,6)+'</g><path d="M12 18h12l7-9H13M9 7h14M37 18 31 5l-5-1M18 9v6h9"/>',
 quad:'<g stroke-width="2.600">'+w(11,19,5.4)+w(37,19,5.4)+'</g><path d="M4 13c4-4 10-4 13 1h13c2-5 9-5 13-1M17 14l-3-4h12l6 4M31 11 28 5l-3 1M17 19h14"/>',
 kart:'<g stroke-width="2.600">'+w(10,20,4.4)+w(38,20,4.4)+'</g><path d="M3 19h2M15 19h18M43 19h2M12 14h8l3 4h9l3-5h6M17 14l-2-6h4l2 5 6-2M29 10l3 8"/>'+w(17.500,5,2.6),
 brandweer:'<path d="M3 21V9h27v12M30 21V6h9l5 7v8h-3M8 21H3M30 21H15M35 6V3M33 12h9M5 6h22M9 6V4M15 6V4M21 6V4M8 13v5M15 13v5M22 13v5"/>'+w(11.5,21,3.4)+w(36.5,21,3.4)};
 seg('oV',Object.keys(VE).map(k=>[k,VE[k].nm]),'veh',wissel);for(const b of $('oV').children)b.innerHTML=`<svg viewBox="0 0 48 27" aria-hidden="true">${ic[JSON.parse(b.dataset.v)]}</svg>${b.textContent}`}
seg('oL',[[1,'1'],[2,'2'],[3,'3']],'laps');seg('oR',[['rust','Rustig'],['sport','Sport']],'rij',()=>bests());seg('oW',[[0,'Droog'],[.36,'Vochtig'],[.8,'Nat']],'nat');seg('oV2',[[0,'Uit'],[1,'Normaal'],[1.9,'Druk']],'vk');seg('oS',[['duim','Schuif'],['knop','Knoppen']],'steer');seg('oA',[[true,'Automatisch'],[false,'Pedaal']],'auto');seg('oC',[['Rood','#b51f1c'],['Wit','#e9ebee'],['Blauw','#1f4c8f'],['Zwart','#16181b'],['Grijs','#6d7479'],['Groen','#2f6b4d']].map((a,i)=>[i,a[0],a[1]]),'col',paint);seg('oM',[[true,'Aan'],[false,'Uit']],'snd');segs();
if(!TOUCH){$('oS').hidden=$('oA').hidden=true;}knoppen();
$('bO').onclick=()=>{const o=$('panel').classList.toggle('open');$('bO').setAttribute('aria-expanded',o);vak=null};$('mRace').onclick=()=>start('race');$('mMagic').onclick=magisch;$('mTime').onclick=()=>start('time');$('mFree').onclick=()=>start('free');$('mGo').onclick=resume;$('bP').onclick=pause;$('bC').onclick=nextCam;$('bR').onclick=reset;
document.addEventListener('visibilitychange',()=>{if(document.hidden){pause();AC?.suspend?.()}});
function size(){const w=innerWidth,h=innerHeight;ren.setPixelRatio(PR);ren.setSize(w,h,false);targets();cam.aspect=w/h;cam.updateProjectionMatrix();if(sp)sp.m.material.uniforms.h.value=h*PR*.9;if(mp)mapInit()}addEventListener('resize',size);
let last=0,fr=0,ft=0,fc=0,warm=0;
const WT=new T.DataTexture(new Uint8Array([255,255,255,255]),1,1);WT.needsUpdate=true;
function render(dt){uT.value+=dt;const g=state==='play';if(g)camera(dt);else menuCam(dt);pcar.userData.sir=true;pose(pcar,P,P.st,dt);pcar.userData.rem(I.br>0&&g?1:0);for(const a of rivals){a.g.userData.sir=true;pose(a.g,a,a.st||0,dt);a.g.userData.rem(a.brake?1:0)}
 if(VKR?.aan())VKR.beeld(g?dt:0);
 if(MG?.aan())MG.beeld(g?dt:0);else if(V.kd){pcar.userData.licht(0x18202c,P.bst>0?1:0);for(const a of rivals)a.g.userData.licht(0x18202c,a.bst>0?1:0)}
 if(ghost&&ghost.visible&&ghostBest){const k=lapT*10,i=floor(k)*4,f=k%1;if(i+7<ghostBest.length&&mode==='time'){const b=ghostBest,u=ghost.userData,dy=b[i+7]-b[i+3],v=hypot(b[i+4]-b[i],b[i+6]-b[i+2])*10;u.w+=v*dt/V.r;u.lean=lerp(u.lean||0,V.kin?atan2(-dy*10*v,G):0,min(1,dt*6));ghost.position.set(lerp(b[i],b[i+4],f),lerp(b[i+1],b[i+5],f),lerp(b[i+2],b[i+6],f));ghost.rotation.y=b[i+3]+dy*f;u.pose({u:v,thr:1,pitch:0,roll:u.lean,wheel:u.w,r:-dy*10},atan2((V.a+V.b)*-dy*10,max(v,2)),dt);ghost.scale.setScalar(1)}else ghost.scale.setScalar(.0001)}
 if(sp){sp.d.forEach((s,i)=>{if(s.l>0){s.l-=dt*1.1;s.x+=s.vx*dt;s.y+=s.vy*dt;s.z+=s.vz*dt;s.s+=dt*2.2}sp.p[i*3]=s.x||0;sp.p[i*3+1]=s.y||-50;sp.p[i*3+2]=s.z||0;sp.a[i*2]=max(0,s.l)*.20;sp.a[i*2+1]=s.s||0});sp.g.attributes.position.needsUpdate=sp.g.attributes.a.needsUpdate=true}
 worldU.sky.position.copy(cam.position);lodT-=dt;if(lodT<=0){lodT=.22;lod()}
 flocks(dt);if(!MOB||fr%2===0){sunUpdate();ren.shadowMap.needsUpdate=true}const cr=MOB?420:900;for(const m of chunks){m.visible=hypot(m.position.x-cam.position.x,m.position.z-cam.position.z)<(m.userData.r||cr)}
 cam.updateMatrixWorld();{const m=TIER<3&&opt.nat>0;if(m&&(TIER<1||fr%2===0))mirror();RU.rOn.value=m?1:0;RU.uW.value=opt.nat}fr++;
 FU.sm.value=sun.shadow.map?sun.shadow.map.texture:WT;FU.sM.value=sun.shadow.matrix;FU.smS.value.set(1/sun.shadow.mapSize.x,1/sun.shadow.mapSize.y);post(dt)}
let traag=0; // slow motion right after the finish, so you see that it counts under the banner
function loop(t){requestAnimationFrame(loop);const dt=min(.1,(t-last)/1000||.016),dv=dt*(traag>.6?.22:lerp(1,.22,traag/.6));last=t;traag=max(0,traag-dt);if(state==='play'){sim(dv);hud(dt)}render(dv);sound(P,dt);
 // keep it smooth: trade resolution for frame rate
 if(warm++>40&&dt<.12){ft+=dt;if(++fc===45){const a=ft/45;if(a>1/47){if(PR>1.15)PR=max(1.15,PR*.85);else if(TIER<1)TIER=1;else if(PR>.95)PR=.95;else if(TIER<2)TIER=2;else if(PR>.75)PR=.75;else if(TIER<3)TIER=3;else if(sun.shadow.mapSize.x>1024){sun.shadow.mapSize.set(1024,1024);sun.shadow.map?.dispose();sun.shadow.map=null}size()}ft=fc=0}}}
Promise.all([build(),haal(opt.veh).catch(e=>{console.error(e);opt.veh='auto'})]).then(async()=>{makeHB();profile();pcar=mijn[opt.veh]=nieuw(COLS[opt.col]??COLS[0],0,'hi');scene.add(pcar);fx();size();place(P,W.start+30,0);P.s=P.prog=0;startvak(4);mapInit();bests();lod();$('lt').textContent='Licht en materialen worden klaargezet';ren.setRenderTarget(A_);const rd=ren.compileAsync(scene,cam).catch(()=>{});ren.setRenderTarget(null);await Promise.race([rd,new Promise(r=>setTimeout(r,15000))]);state='menu';$('menu').hidden=false;$('load').style.opacity=0;setTimeout(()=>$('load').remove(),700);
 self.__g={P,I,K,LN,TREES,SEG,life:flocks,post2:()=>{const cr=MOB?420:900;for(const m of chunks)m.visible=hypot(m.position.x-cam.position.x,m.position.z-cam.position.z)<(m.userData.r||cr);sunUpdate();ren.shadowMap.needsUpdate=true;worldU.sky.position.copy(cam.position);FU.sm.value=sun.shadow.map?sun.shadow.map.texture:WT;FU.sM.value=sun.shadow.matrix;FU.smS.value.set(1/sun.shadow.mapSize.x,1/sun.shadow.mapSize.y);mirror();post(0);post(0)},W,grid,ren,scene,cam,start,tick,render,rivals:()=>rivals,VKR:()=>VKR,opt,set:(k,v)=>{if(k==='camM')camM=v;if(k==='state')state=v},hud,place,cum,lod,surf,gnd,snap:()=>{camSnap=true;lodT=0},auto,wissel,magisch,camera,baan,film:pF,sky:()=>worldU.sky,MG:()=>MG,boost,sound,ac:()=>AC,pcar:()=>pcar,V:()=>V,actie,get:()=>({state,clock,cd,fin,PR,lapT,wis:!!wis,sir})};
 setTimeout(()=>{if(state==='menu'&&!VKR&&opt.vk){straat().warm();ren.setRenderTarget(A_);ren.compileAsync(VKR.grp,cam,scene).catch(()=>{});ren.setRenderTarget(null)}},1800); // so that the first drive starts without a hitch
 if(!self.__noloop)requestAnimationFrame(loop)}).catch(e=>{console.error(e);$('lt').textContent='Laden lukt niet. Ververs de pagina of probeer een recente browser. ('+e.message+')'});
