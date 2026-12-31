import shapely.ops
import json,numpy as np,pickle,math,cv2,tifffile,random,gzip,time,collections
from scipy import ndimage as nd
from shapely.geometry import shape,LineString,Point,Polygon,box,MultiLineString
from shapely.ops import unary_union,substring
from shapely.strtree import STRtree
from shapely import prepare,segmentize
import shapely,mapbox_earcut as ec
rng_=np.random.default_rng(5);random.seed(4);np.random.seed(4);T0=time.time()
OX,OY=134620.,458440.;X0,Y0,X1,Y1=133960,457930,135060,459000
def load(c):
    r=[]
    for f in json.load(open(f'bgt_{c}.json')):
        g=shapely.force_2d(shape(f['geometry']))
        if not g.is_valid:g=g.buffer(0)
        r.append((g,f['properties']))
    return r
STR=pickle.load(open('route.pkl','rb'));c=STR[0];N=len(c);route=LineString(c);SL=route.length;prepare(route)
LNS=[LineString(q) for q in STR];net=unary_union(LNS);prepare(net)
def which(p):return min(range(3),key=lambda k:LNS[k].distance(p))
M=cv2.imread('ortho.png')
dsm=tifffile.imread('dsm.tif').astype(float);dtm=tifffile.imread('dtm.tif').astype(float)
bad=~(np.abs(dtm)<500);idx=nd.distance_transform_edt(bad,return_distances=False,return_indices=True);dtm=dtm[tuple(idx)]
dsm[~(np.abs(dsm)<500)]=-99
# bridge decks: the elevation model shows the water, so rebuild the deck height from its two ends
deck=[(g,p) for g,p in load('overbruggingsdeel')];dU=unary_union([g for g,_ in deck]);prepare(dU)
yy,xx=np.mgrid[0:dtm.shape[0],0:dtm.shape[1]];gx=X0+(xx+.5)/2;gy=Y1-(yy+.5)/2
base=nd.median_filter(dtm,9);SB=(809.,852.);pb=[route.interpolate(v).coords[0] for v in SB]
zb=[float(np.median(base[int((Y1-q[1])*2)-2:int((Y1-q[1])*2)+3,int((q[0]-X0)*2)-2:int((q[0]-X0)*2)+3])) for q in pb]
main=unary_union([g for g,_ in deck if g.distance(route)<9]);prepare(main)
def onmain(buf):
    m=np.zeros(dtm.shape,bool);x0,y0,x1,y1=main.buffer(buf+1).bounds;r0,r1,c0,c1=int((Y1-y1)*2),int((Y1-y0)*2)+1,int((x0-X0)*2),int((x1-X0)*2)+1
    m[r0:r1,c0:c1]=shapely.contains_xy(main.buffer(buf),gx[r0:r1,c0:c1],gy[r0:r1,c0:c1]);return m
def sval(m):return shapely.line_locate_point(route,shapely.points(gx[m],gy[m]))
def zline(sv):return np.interp(sv,SB,zb)
for g,_ in deck:
    if g.distance(route)<9:continue
    x0,y0,x1,y1=g.buffer(5).bounds
    if x0<X0+2 or y0<Y0+2 or x1>X1-2 or y1>Y1-2:continue
    r0,r1,c0,c1=int((Y1-y1)*2),int((Y1-y0)*2)+1,int((x0-X0)*2),int((x1-X0)*2)+1;sub=base[r0:r1,c0:c1];mm=shapely.contains_xy(g.buffer(1),gx[r0:r1,c0:c1],gy[r0:r1,c0:c1]);sub[mm]=np.percentile(sub,85)
m1=onmain(3.5);base[m1]=zline(sval(m1));G=nd.gaussian_filter(base,5)
m2=onmain(1.2);w_=np.clip(nd.gaussian_filter(m2.astype(float),1.5)*1.6,0,1);k_=w_>.01;t_=np.zeros_like(G);t_[k_]=zline(sval(k_));G=G*(1-w_)+t_*w_
road=np.zeros(dtm.shape,bool)

# flatten along the road for a smooth ride
def Hg(x,y):
    x=np.asarray(x,float);y=np.asarray(y,float)
    if x.ndim==0:return float(nd.map_coordinates(G,[[(Y1-y)*2-.5],[(x-X0)*2-.5]],order=1,mode='nearest')[0])
    return nd.map_coordinates(G,[(Y1-y)*2-.5,(x-X0)*2-.5],order=1,mode='nearest')
def polys(g):
    if g.is_empty:return []
    if g.geom_type=='Polygon':return [g]
    return [p for h in getattr(g,'geoms',[]) for p in polys(h)]
def lines(g):
    if g.is_empty:return []
    if g.geom_type in('LineString','LinearRing'):return [g]
    return [p for h in getattr(g,'geoms',[]) for p in lines(h)]
def tri(p):
    rings=[np.array(p.exterior.coords)[:-1]]+[np.array(r.coords)[:-1] for r in p.interiors]
    v=np.concatenate(rings);e=np.cumsum([len(r) for r in rings]).astype(np.uint32)
    if len(v)<3:return None
    i=ec.triangulate_float64(v,e).reshape(-1,3)
    if not len(i):return None
    a=v[i];cr=(a[:,1,0]-a[:,0,0])*(a[:,2,1]-a[:,0,1])-(a[:,1,1]-a[:,0,1])*(a[:,2,0]-a[:,0,0])
    i=i.copy();f=cr<0;i[f]=i[f][:,::-1];return v[i[np.abs(cr)>1e-5]]
def ratio(g,ab=(2,0)):
    x0,y0,x1,y1=g.bounds;Y=int((Y1-y1)*10);X=int((x0-X0)*10);h=int((y1-y0)*10)+1;w=int((x1-x0)*10)+1
    if Y<0 or X<0 or w*h>4e7:return 1.
    I=M[Y:Y+h,X:X+w];m=np.zeros(I.shape[:2],np.uint8)
    for q in polys(g):cv2.fillPoly(m,[((np.array(q.exterior.coords)-[x0,y1])*[10,-10]).astype(np.int32)],1)
    v=I[m>0].astype(float);v=v[v.sum(1)>120]
    return float(np.median(v[:,ab[0]]/(v[:,ab[1]]+1))) if len(v)>20 else 1.
# ---------- loops around both roundabouts
W=load('wegdeel');rb=unary_union([g for g,p in W if p['functie']=='rijbaan lokale weg' and g.distance(net)<90]).buffer(.05)
CN=np.array([134311.5,458850.7]);CS=np.array([134797.5,458010.5]);CW=np.array([134127.4,458643.])
def ring(C,r0,off):
    th=np.arange(0,360,3);R=[]
    for t in np.radians(th):
        d=np.array([math.cos(t),math.sin(t)]);s=lines(LineString([C+d*r0,C+d*45]).intersection(rb))
        R.append(min([Point(C).distance(l) for l in s if l.length>2.5] or [np.nan]))
    R=np.array(R);ok=~np.isnan(R);R=np.interp(th,th[ok],R[ok]);R=nd.median_filter(R,7,mode='wrap');return nd.gaussian_filter1d(R,2,mode='wrap')+off
RN=ring(CN,9.5,3.4);RS=ring(CS,12,3.6);RW=ring(CW,9.5,3.4);print('ring',RN.min(),RN.max(),RS.min(),RS.max())
tan=np.gradient(c,axis=0);tan/=np.linalg.norm(tan,axis=1)[:,None];nr=np.c_[tan[:,1],-tan[:,0]]
TN=[];NR=[]
for q in STR:
    t_=np.gradient(q,axis=0);t_/=np.linalg.norm(t_,axis=1)[:,None];TN.append(t_);NR.append(np.c_[t_[:,1],-t_[:,0]])
def arc(C,R,a0,a1):
    t=np.arange(a0,a1,3.);r=np.interp(t%360,np.arange(0,363,3),np.r_[R,R[0]]);t=np.radians(t);return np.c_[C[0]+np.cos(t)*r,C[1]+np.sin(t)*r]
an=lambda p,C:math.degrees(math.atan2(*(np.array(p)-C)[::-1]))
def loop(C,R,p,q,d0,d1):
    a0=an(p,C);a1=an(q,C)
    while a1<a0+60:a1+=360
    return arc(C,R,a0+d0,a1-d1)
aN=an(STR[0][-1],CN);aS=an(STR[0][0],CS)
lap=np.concatenate([STR[0][3:-3],loop(CN,RN,STR[0][-1],STR[1][0],24,24),STR[1][3:-3],loop(CW,RW,STR[1][-1],STR[2][0],24,24),STR[2][3:-3],arc(CS,RS,an(STR[0][0],CS)+13,an(STR[2][-1],CS)%360-13)[::-1]])
l=LineString(np.r_[lap,lap[:1]]);n=int(l.length/2);lap=np.array([l.interpolate(i/n,normalized=True).coords[0] for i in range(n)])
lap=np.c_[nd.gaussian_filter1d(lap[:,0],2.2,mode='wrap'),nd.gaussian_filter1d(lap[:,1],2.2,mode='wrap')];print('lap',len(lap),l.length)
lapL=LineString(np.r_[lap,lap[:1]])
core=unary_union([net,Point(CN).buffer(12),Point(CW).buffer(12),Point(CS).buffer(24)])
zone=core.buffer(78);prepare(zone);near=core.buffer(30);prepare(near)
# ---------- traffic for free roaming: closed loops with traffic on the right and roundabouts counter-clockwise, 1 m between points
def verkeer():
    fp=unary_union([g for g,p in W if p['functie']=='fietspad' and g.distance(net)<60]).buffer(.05)
    def cut(q,n,a,b,u):
        z=[];
        for l in lines(LineString([q+n*a,q+n*b]).intersection(u)):
            d=[float((np.array(w)-q)@n) for w in l.coords];z.append((min(d),max(d)))
        return z
    def lanes(k,mid,lo,hi,out,shift=None): # centre of the car lane and of the cycle lane along street k; out = side of the cycle lane
        q,n=STR[k],NR[k];L_=[]
        for i in range(len(q)):
            m=float(np.interp(i,*shift)) if shift else 0.;z=[v for v in cut(q[i],n[i],mid+m-9,mid+m+9,rb) if v[1]>lo+m+.8 and v[0]<hi+m-.8];L_.append((max(lo+m,min(v[0] for v in z)),min(hi+m,max(v[1] for v in z))) if z else (np.nan,np.nan))
        L_=np.array(L_)
        for j in(0,1):ok=~np.isnan(L_[:,j]);L_[:,j]=nd.median_filter(np.interp(np.arange(len(q)),np.flatnonzero(ok),L_[ok,j]),5,mode='nearest')
        w=L_[:,1]-L_[:,0];car=np.where(w>4.4,L_[:,0]+2. if out>0 else L_[:,1]-2.,L_.mean(1));cyc=np.where(w>4.4,L_[:,1]-.8 if out>0 else L_[:,0]+.8,np.nan)
        for i in np.flatnonzero(np.isnan(cyc)):
            e=L_[i,1] if out>0 else L_[i,0];z=[sum(v)/2 for v in cut(q[i],n[i],e+out*.8,e+out*13,fp) if v[1]-v[0]>1.2];cyc[i]=min(z,key=lambda v:abs(v-e)) if z else e+out*2.6
        f=lambda v:q+n*nd.gaussian_filter1d(nd.median_filter(v,5,mode='nearest'),3,mode='nearest')[:,None]
        return f(car),f(cyc)
    j1,_=lanes(1,0,-1.9,1.9,1);j2,_=lanes(1,-6.5,-8.3,-4.7,-1);p1,f1=lanes(2,0,-2.8,2.8,1);p2,f2=lanes(2,-29.7,-32.5,-26.9,-1,([0,31,62],[15.2,5.7,0]))
    m0=[]
    for i in range(70): # the street widens towards Berlageplein: follow the middle of the real carriageway
        z=[v for v in cut(STR[0][i],NR[0][i],-9,9,rb) if v[0]<1 and v[1]>-3 and v[1]-v[0]<12];m0.append(sum(max(z,key=lambda v:v[1]-v[0]))/2 if z else np.nan)
    m0=np.array(m0);print('midden',m0[::5].round(1));ok=~np.isnan(m0);m0=np.interp(np.arange(70),np.flatnonzero(ok),m0[ok]);mm=np.zeros(len(STR[0]));mm[:70]=nd.gaussian_filter1d(nd.median_filter(m0,7),3)*np.clip((70-np.arange(70))/20,0,1);S0=STR[0]+NR[0]*mm[:,None]
    a1,a2=S0+NR[0]*1.4,S0-NR[0]*1.4;K_=lambda q,i=4,j=4:q[i:len(q)-j]
    def cring(C,r0): # the cycle path around a roundabout
        r=[]
        for t in np.radians(np.arange(0,360,3)):
            d=np.array([math.cos(t),math.sin(t)]);z=[v for v in cut(C,d,r0+2.5,r0+22,fp) if v[1]-v[0]>1.2];r.append(sum(z[0])/2 if z else np.nan)
        r=np.array(r);ok=~np.isnan(r);r=np.interp(np.arange(120),np.flatnonzero(ok),r[ok],period=120);return nd.gaussian_filter1d(nd.median_filter(r,9,mode='wrap'),2,mode='wrap')
    def cw(C,R,p,q):
        a0=an(p,C);a1=an(q,C)
        while a1>a0:a1-=360
        return arc(C,R,a1+4,a0-4)[::-1]
    def turn(p,q,d): # half circle from p to q, first going on in direction d
        m=(p+q)/2;r=(p-q)/2;t=np.linspace(0,math.pi,9)[1:-1];d=d/np.linalg.norm(d)*np.linalg.norm(r);return np.array([m+r*math.cos(v)+d*math.sin(v) for v in t])
    ln_,lx_=[],[]
    def rnd_(C,R,p,q,m):
        r=loop(C,R,p,q,m,m);ln_.append(r[0]);lx_.append(r[-1]);return r
    A_=[K_(a1,5),rnd_(CN,RN,a1[-1],j1[0],24),K_(j1),rnd_(CW,RW,j1[-1],p1[0],24),K_(p1),rnd_(CS,RS,p1[-1],a1[0],13)]
    B_=[K_(a2,5,13)[::-1],rnd_(CS,RS,a2[0],p2[-1],13),K_(p2)[::-1],rnd_(CW,RW,p2[0],j2[-1],24),K_(j2)[::-1],rnd_(CN,RN,j2[0],a2[-1],24)]
    C_=[K_(j1),rnd_(CW,RW,j1[-1],p1[0],24),K_(p1),rnd_(CS,RS,p1[-1],p2[-1],13),K_(p2)[::-1],rnd_(CW,RW,p2[0],j2[-1],24),K_(j2)[::-1],rnd_(CN,RN,j2[0],j1[0],24)]
    b1,b2=S0+NR[0]*2.55,S0-NR[0]*2.55;F_=[K_(b1,9,10),turn(b1[-11],b2[-11],TN[0][-11]),K_(b2,9,10)[::-1],turn(b2[9],b1[9],-TN[0][9])]
    gS,gW=cring(CS,27),cring(CW,14.4);H_=[K_(f1,5,5),cw(CS,gS,f1[-1],f2[-1]),K_(f2,5,5)[::-1],cw(CW,gW,f2[0],f1[0])]
    def keep(v): # near the roundabouts: stay clear of kerbs and traffic islands
        t=np.roll(v,-2,0)-np.roll(v,2,0);t/=np.linalg.norm(t,axis=1)[:,None];o=np.zeros(len(v))
        for i,q in enumerate(v):
            if min(np.hypot(*(q-CN))-46,np.hypot(*(q-CW))-46,np.hypot(*(q-CS))-66)>0:continue
            z=[w for w in cut(q,np.array([t[i][1],-t[i][0]]),-6,6,rb) if w[1]-w[0]>2.3]
            if z:o[i]=min([min(max(0,a+1.2),b-1.2) if b-a>2.4 else (a+b)/2 for a,b in z],key=abs)
        o=nd.gaussian_filter1d(o,2.5,mode='wrap');return v+np.c_[t[:,1],-t[:,0]]*o[:,None]
    def close(L_,sg):
        v=np.concatenate(L_);l=LineString(np.r_[v,v[:1]]);n=int(round(l.length));v=np.array([l.interpolate(i/n,normalized=True).coords[0] for i in range(n)])
        v=np.c_[nd.gaussian_filter1d(v[:,0],sg,mode='wrap'),nd.gaussian_filter1d(v[:,1],sg,mode='wrap')]
        if sg>2:
            for _ in range(4):v=keep(v)
            l=LineString(np.r_[v,v[:1]]);n=int(round(l.length));v=np.array([l.interpolate(i/n,normalized=True).coords[0] for i in range(n)])
        d=np.linalg.norm(np.diff(np.r_[v,v[:1]],axis=0),axis=1);t=np.unwrap(np.arctan2(*(np.roll(v,-3,0)-v).T[::-1]));print('verkeer',n,'step',d.min().round(2),d.max().round(2),'krap',(3/np.abs(np.diff(t)).max()/3).round(1));return v
    VK_=[close(A_,2.6),close(B_,2.6),close(C_,2.6),close(F_,1.),close(H_,1.6)]
    def at_(v,p,k=None): # a loop can pass the same spot twice: k=0 takes the first pass, k=-1 the last
        d=np.hypot(*(v-p).T)
        if k is None:return int(np.argmin(d))
        g=np.flatnonzero(d<max(2.5,d.min()+.5));g=np.split(g,np.flatnonzero(np.diff(g)>5)+1)[k];return int(g[np.argmin(d[g])])
    HA=[[134242.4,458773.8],[134177.1,458579.2],[134423.9,458340.6],[134430.2,458378.4],[134173.0,458615.4]]
    R_=[]
    for k,(v,(a,b)) in enumerate(zip(VK_,[(0,3),(3,6),(6,10),(0,0),(0,0)])):R_.append((v,[at_(v,p,0) for p in ln_[a:b]],[at_(v,p,-1) for p in lx_[a:b]],[at_(v,np.array(p)) for p in HA] if k==2 else []))
    print('ringen',[x[1:3] for x in R_]);print('haltes',[(i,round(float(np.hypot(*(VK_[2][i]-p))),1)) for i,p in zip(R_[2][3],HA)]);np.save('/tmp/vk.npy',np.array([v-[134620,458440] for v in VK_],dtype=object),allow_pickle=True)
    return R_
VERKEER=verkeer()
# ---------- speed tables
HUMP=[(27.5,31),(60,72.3),(217.8,221.4),(299.9,307.5),(375.4,382.6),(488.2,494.8),(696.8,705.5),(813.5,851),(913.5,923),(1020.2,1028.2)]
def pt(s,o=0):
    i=min(max(s/(SL/(N-1)),0),N-1.001);k=int(i);f=i-k;p=c[k]*(1-f)+c[k+1]*f;m=nr[k]*(1-f)+nr[k+1]*f;return p+m*o
RAMP=1.1
def hump(x,y):
    s=route.project(Point(x,y))
    if s<=0 or s>=SL:return 0.
    for a,b in HUMP:
        if a-.2<s<b+.2:
            r=min(RAMP,(b-a)/2);return .10*float(np.clip(min(s-a,b-s)/r,0,1))
    return 0.
cuts=[]
for a,b in HUMP:
    r=min(RAMP,(b-a)/2)
    for s in(a,a+r,b-r,b):cuts.append(LineString([pt(s,-7),pt(s,7)]))
# ---------- mesh builder
CH=110
class Mesh:
    def __init__(s):s.d=collections.defaultdict(list)
    def add(s,P,Nr,A):  # P (n,3) RD coords, Nr (n,3), A (n,k) bytes/ints
        c0=P[0::3]+0;ctr=(P[0::3]+P[1::3]+P[2::3])/3
        k=(np.floor((ctr[:,0]-X0)/CH)*100+np.floor((ctr[:,1]-Y0)/CH)).astype(int)
        for u in np.unique(k):
            m=np.repeat(k==u,3);s.d[u].append((P[m],Nr[m],A[m]))
GM,BM,MM=Mesh(),Mesh(),Mesh()
UP=np.array([0,0,1.])
def flat(M_,g,layer,ang,tint,dz,hf=None,grid=8.):
    for p in polys(g):
        if p.area<.02:continue
        x0,y0,x1,y1=p.bounds;pp=[p]
        if x1-x0>grid or y1-y0>grid:
            pp=[]
            for i in range(int(x0//grid),int(x1//grid)+1):
                q=shapely.clip_by_rect(p,i*grid,y0-1,(i+1)*grid,y1+1)
                for j in range(int(y0//grid),int(y1//grid)+1):pp+=polys(shapely.clip_by_rect(q,x0-1,j*grid,x1+1,(j+1)*grid))
        for q in pp:
            t=tri(q)
            if t is None or not len(t):continue
            v=t.reshape(-1,2);z=Hg(v[:,0],v[:,1])+dz
            if hf:z=z+np.array([hf(*a) for a in v])
            P=np.c_[v,z]
            if layer=='paint':A=np.zeros((len(v),4),int);A[:,0]=10;A[:,2]=tint
            else:A=np.tile([layer,int(ang/math.pi*255)&255,tint,0],(len(v),1))
            e=.6;nx=(Hg(v[:,0]-e,v[:,1])-Hg(v[:,0]+e,v[:,1]))/(2*e);ny=(Hg(v[:,0],v[:,1]-e)-Hg(v[:,0],v[:,1]+e))/(2*e)
            nn=np.c_[nx,ny,np.ones(len(v))]
            if hf:
                a=P[1::3]-P[0::3];b=P[2::3]-P[0::3];nn=np.repeat(np.cross(a,b),3,0)
            nn/=np.linalg.norm(nn,axis=1)[:,None];M_.add(P,nn,A)
def orient(g):
    r=np.array(g.minimum_rotated_rectangle.exterior.coords);d=np.diff(r,axis=0);k=np.argmax(np.linalg.norm(d,axis=1));return math.atan2(d[k,1],d[k,0])%math.pi
# ---------- ground
panden=load('pand');pz=[(g,p) for g,p in panden if g.intersects(zone)]
AS,RE,KG,KB,TI,GR,SO,KE,GV,OR,_,CO=range(12)
matmap={'asfalt':AS,'betonstraatstenen':KG,'gebakken klinkers':KB,'tegels':TI,'sierbestrating':KG,'grasklinkers':KG,'grind':GV,'gravel':GV,'cementbeton':CO}
NB=net.buffer(4.6);prepare(NB)
lvl_=lambda p:(p.get('relatieve_hoogteligging') or 0)
low=[];high=[];trackU=[];redU=[]
for g,p in W:
    if not g.intersects(zone):continue
    f=p['functie'];m=p.get('plus_fysiek_voorkomen');fv=p['fysiek_voorkomen'];g2=g.intersection(zone);ang=orient(g)
    L=matmap.get(m) if m else {'gesloten verharding':AS,'open verharding':KB if f.startswith('rij') else TI,'half verhard':GV,'onverhard':SO}.get(fv,TI)
    tint=128+random.randint(-10,10);lowp=f in('rijbaan lokale weg','parkeervlak','inrit')
    d=NB;tr=f.startswith('rij') and g.intersection(d).area>.8*g.area;lane_=f=='fietspad' and g.intersection(route.buffer(5)).area>.75*g.area;tr=tr or lane_;lowp=lowp or lane_
    if f=='parkeervlak' and L==KB and ratio(g)<1.05:L=KG
    if f=='fietspad' and L==AS and ratio(g)>1.07:L=RE
    if f.startswith('rij') or lane_:
        r=ratio(g) if not lane_ else 1.2
        if L==AS and r>1.09 and not tr:L=RE
        if tr or g.distance(Point(CS))<20:
            s=route.project(g.representative_point())
            k_=which(g.representative_point())
            if r>=1.052 and g.area/max(1,g.length/2)<2.3 and m!='gebakken klinkers':L=RE;redU.append(g)
            elif k_==0 and tr and 28<s<375:L=KG
            elif k_==0 or not m:L=AS
            tint=128
        if min(g.distance(Point(CN)),g.distance(Point(CW)))<13:L=AS
    if tr:
        trackU.append(g);gs=[g2]
        for cu in cuts:
            nx=[]
            for h in gs:
                try:nx+=polys(shapely.ops.split(h,cu)) if h.crosses(cu) else [h]
                except Exception:nx.append(h)
            gs=nx
        k_=which(g.representative_point());s=LNS[k_].project(g.representative_point());t=TN[k_][min(int(s/2),len(TN[k_])-1)];ang=math.atan2(t[1],t[0])%math.pi
        for h in gs:flat(GM,h,L,ang,tint,0,hump)
        low.append(g2)
    elif lowp:flat(GM,g2,L,ang,tint,0);low.append(g2)
    else:high.append((g2,L,ang,tint,lvl_(p)))
for g,p in load('ondersteunendwegdeel'):
    if g.intersects(zone):
        m=p.get('plus_fysiek_voorkomen');high.append((g.intersection(zone),AS if m=='asfalt' else KG if min(g.distance(Point(CN)),g.distance(Point(CW)))>12 else CO,orient(g),140,lvl_(p)))
shr=[]
for g,p in load('begroeidterreindeel'):
    if g.intersects(zone):
        m=p.get('plus_fysiek_voorkomen');s=m in('heesters','planten','bosplantsoen','bodembedekkers');gi=g.intersection(zone)
        high.append((gi,SO if s else GR,0,128+random.randint(-12,12),lvl_(p)))
        if s:shr.append((gi,m))
erf=[]
for g,p in load('onbegroeidterreindeel'):
    if g.intersects(zone):
        m=p.get('plus_fysiek_voorkomen');fv=p['fysiek_voorkomen'];gi=g.intersection(zone)
        if fv=='erf':
            green=ratio(g,(1,2))>1.0;L=GR if green else TI;erf.append((gi,green))
        else:L=matmap.get(m,{'gesloten verharding':AS,'open verharding':KG,'zand':GV,'half verhard':GV,'onverhard':SO}.get(fv,TI))
        if g.distance(Point(CS))<16:L=CO
        high.append((gi,L,orient(g),128+random.randint(-14,14),lvl_(p)))
for g,p in load('ondersteunendwaterdeel'):
    if g.intersects(zone):high.append((g.intersection(zone),GR,0,120,lvl_(p)))
lvl=lambda p:(p.get('relatieve_hoogteligging') or 0)
fz=lapL.buffer(3.1).intersection(Point(CS).buffer(46));nh_=[]
for h in high:
    q=h[0].intersection(fz) if h[0].intersects(fz) and h[1] in(RE,AS,KG,KB,TI,CO) else None
    if q is not None and q.area>.05:flat(GM,q,h[1],h[2],h[3],0);low.append(q);nh_.append((h[0].difference(fz),*h[1:]))
    else:nh_.append(h)
high=nh_
dk=dU.buffer(.05);high=[(h[0] if h[4]>0 else h[0].difference(dk),*h[1:4]) for h in high];lowU=unary_union(low).buffer(.02);highU=unary_union([h[0] for h in high])
KH=.11
for g,L,a,t in high:flat(GM,g,L,a,t,KH)
kerb=highU.buffer(.01).intersection(lowU.buffer(.16));flat(GM,kerb,KE,0,128,KH+.006)
def wallstrip(M_,seg,z0,z1,A,side=1):
    s=np.array(seg);a,b=s[:-1],s[1:];d=b-a;l=np.linalg.norm(d,axis=1);k=l>1e-4;a,b,d,l=a[k],b[k],d[k],l[k]
    if not len(a):return
    n=np.c_[d[:,1],-d[:,0]]/l[:,None]*side
    ha,hb=Hg(a[:,0],a[:,1]),Hg(b[:,0],b[:,1])
    A0,B0,A1,B1=np.c_[a,ha+z0],np.c_[b,hb+z0],np.c_[a,ha+z1],np.c_[b,hb+z1]
    P=np.stack([A0,B0,B1,A0,B1,A1] if side>0 else [A0,B1,B0,A0,A1,B1],1).reshape(-1,3)
    M_.add(P,np.repeat(np.c_[n,0*l],6,0),np.tile(A,(len(P),1)))
for l in lines(segmentize(highU.boundary.intersection(lowU.buffer(.08)),4)):
    q=np.array(l.coords)
    if len(q)<2:continue
    m=(q[0]+q[1])/2;d=q[1]-q[0];d/=np.linalg.norm(d)+1e-9;rgt=np.array([d[1],-d[0]])
    wallstrip(GM,q,-.03,KH+.006,[KE,0,118,0],1 if lowU.contains(Point(m+rgt*.12)) else -1)
print('ground',time.time()-T0)
# water
wat=unary_union([g for g,_ in load('waterdeel')]);WL=-.35
flat_w=Mesh()
for p in polys(wat):
    t=tri(p)
    if t is not None:v=t.reshape(-1,2);flat_w.add(np.c_[v,np.full(len(v),WL)],np.tile(UP,(len(v),1)),np.zeros((len(v),4),int))
for l in lines(segmentize(wat.boundary.difference(dU.buffer(.4)).intersection(box(X0+1,Y0+1,X1-1,Y1-1)),6)):
    q=np.array(l.coords);wallstrip(GM,q,-3,KH,[SO,0,110,0],1);wallstrip(GM,q,-3,KH,[SO,0,110,0],-1)
for p_ in polys(dU):
    if p_.distance(core)<90:
        for sd_ in(1,-1):wallstrip(GM,np.array(segmentize(p_,3).exterior.coords),-.75,KH-.01,[CO,0,112,0],sd_)
# outer terrain
rest=box(X0,Y0,X1,Y1).difference(unary_union([highU,lowU,wat]).buffer(.01))
inz=rest.intersection(zone);flat(GM,inz,TI,0,120,KH-.02);flat(GM,rest.difference(zone),OR,0,128,.05,grid=22)
print('outer',time.time()-T0)
# ---------- paint
def ptk(k,s,o=0):
    q=STR[k];n_=len(q);i=min(max(s/(LNS[k].length/(n_-1)),0),n_-1.001);j=int(i);f=i-j;return q[j]*(1-f)+q[j+1]*f+(NR[k][j]*(1-f)+NR[k][j+1]*f)*o
def strip(s0,s1,o0,o1,n=None,step=2.):
    k=max(1,int(math.ceil((s1-s0)/step)));ss=np.linspace(s0,s1,k+1);return Polygon([pt(s,o0) for s in ss]+[pt(s,o1) for s in ss[::-1]])
redA=unary_union(redU).buffer(.03);trk=unary_union(trackU).buffer(.05);prepare(redA)
def paint(g,t=235):flat(MM,g,'paint',0,t,.012,hump)
edges=[]
for s in np.arange(2,SL-2,1.):
    x=lines(LineString([pt(s,-6),pt(s,6)]).intersection(redA));x=[q for q in x if 1<q.length<2.6]
    L_=[None,None]
    for q in x:
        o=[(np.array(e)-pt(s))@nr[min(int(s/2),N-1)] for e in (q.coords[0],q.coords[-1])];m=sum(o)/2
        if m<-1:L_[0]=max(o)
        if m>1:L_[1]=min(o)
    edges.append((s,L_))
inh=lambda s:any(a-.3<s<b+.3 for a,b in HUMP)
for i in range(0,len(edges)-2,2):
    s,L_=edges[i]
    if inh(s+.5) or inh(s):continue
    for o in L_:
        if o is not None:paint(strip(s,s+1.05,o-.05,o+.05))
for a,b in HUMP:
    w=lines(LineString([pt((a+b)/2,-7),pt((a+b)/2,7)]).intersection(trk));w=max(w,key=lambda q:q.length)
    o=[(np.array(e)-pt((a+b)/2))@nr[int((a+b)/4)] for e in(w.coords[0],w.coords[-1])];o0,o1=min(o)+.1,max(o)-.1
    if b-a<4:paint(strip(a,a+.1,o0,o1));paint(strip(b-.1,b,o0,o1))
    k=int((o1-o0)/.62)
    for s,e in((a,a+1.),(b-1.,b)):
        for j in range(k+1):
            u=o0+(o1-o0)*j/k;paint(strip(s,e,u-.05,u+.05))
    paint(strip(a+1.,a+1.12,o0,o1));paint(strip(b-1.12,b-1.,o0,o1))
for k in(1,2):
    lk=LNS[k].length
    for s in np.arange(4,lk-4,2.):
        x=lines(LineString([ptk(k,s,-5),ptk(k,s,5)]).intersection(redA))
        for q in x:
            if not .9<q.length<2.6:continue
            o=[(np.array(e)-ptk(k,s))@NR[k][min(int(s/2),len(NR[k])-1)] for e in(q.coords[0],q.coords[-1])];m_=sum(o)/2
            if abs(m_)>.8:
                v_=max(o) if m_<0 else min(o);paint(Polygon([ptk(k,s,v_-.05),ptk(k,s+1.05,v_-.05),ptk(k,s+1.05,v_+.05),ptk(k,s,v_+.05)]))
    for z0,z1 in((1.,4.6),(lk-5,lk-1.4)):
        for j in range(5):paint(Polygon([ptk(k,z0,-2.2+j*.95),ptk(k,z1,-2.2+j*.95),ptk(k,z1,-1.7+j*.95),ptk(k,z0,-1.7+j*.95)]))
def zebra(s0,s1,o0,o1):
    n=int((o1-o0)/1.);
    for j in range(n):paint(strip(s0,s1,o0+j*(o1-o0)/n+.22,o0+j*(o1-o0)/n+.74))
zebra(63,69,-3.3,3.3);zebra(-0+1,4.8,-3.4,3.2);zebra(SL-9,SL-4.5,-3.6,3.4)
for C,R,arm in((CN,RN,aN),(CW,RW,0),(CS,RS,aS)):  # dashed ring outside + arrows
    a=np.arange(0,360,6 if C is not CS else 3.2)
    for t in a:
        q=arc(C,R+3.3,t,t+(3.5 if C is not CS else 1.8));q=arc(C,R+3.3,t,t+4)[:2]
        if len(q)==2 and rb.contains(LineString(q)):paint(LineString(q).buffer(.06,cap_style=2))
# the start grid and the finish line are drawn by game.js, right under the banner
print('paint',time.time()-T0)
S=np.full(((Y1-Y0)*2,(X1-X0)*2),9,np.uint8)
def fill(g,v):
    for p in polys(g):cv2.fillPoly(S,[((np.array(r.coords)-[X0,Y0])*32).astype(np.int32) for r in[p.exterior,*p.interiors]],v,shift=4)
for g,L,a,t in high:fill(g,(1 if L in(GR,SO,GV) else 0 if L in(AS,RE) else 2)+8)
for g in low:fill(g,0)
SNAP=dict(G=G,core=core,net=net,CN=CN,CS=CS,CW=CW,KH=KH,panden=[(g,p['bag_pnd']) for g,p in panden],S=S.copy(),lap=np.array(lapL.coords))
pickle.dump(SNAP,open('snap.pkl','wb')) # used by 12_licht.py
import basis,gevels,zonnepanelen;npv=0;basis.setup(SNAP);NEAR=78
# ---------- buildings
BL=pickle.load(open('bld.pkl','rb'));BAG=json.load(open('bag.json'));GEO=43.448
fps={p['bag_pnd']:g for g,p in panden}
bz=core.buffer(230);prepare(bz)
RF=np.full(((Y1-Y0)*4,(X1-X0)*4),-99.,np.float32);sel={}
for k,v in BL.items():
    v=v.copy();v[:,:,2]-=GEO;g=fps.get(k)
    ce=v.reshape(-1,3).mean(0)
    if not bz.contains(Point(ce[:2])):continue
    n=np.cross(v[:,1]-v[:,0],v[:,2]-v[:,0]);l=np.linalg.norm(n,axis=1);ok=(l>1e-6)&~((np.abs(n[:,2])>.95*l)&(v[:,:,2].max(1)<v[:,:,2].min()+.35));v,n=v[ok],n[ok]/l[ok][:,None]
    if not len(v):continue
    m=(n[:,2]<-.15)&(v[:,:,2].mean(1)>v[:,:,2].min()+2.5);n[m]*=-1;v[m]=v[m][:,::-1]
    sel[k]=(v,n,g)
    for t in v[n[:,2]>.15]:cv2.fillConvexPoly(RF,((t[:,:2]-[X0,Y1])*[4,-4]).astype(np.int32),float(t[:,2].max()))
def rf(x,y):
    r=((Y1-y)*4).astype(int).clip(0,RF.shape[0]-1);q=((x-X0)*4).astype(int).clip(0,RF.shape[1]-1);return RF[r,q]
A30,B30,R50,F60,Y80,MOD=0,2,4,6,8,10;PLAIN,PLAS,WOOD,HEDGE,SHOP=12,13,14,15,16;ROOF=255
stat=collections.Counter();ntri=0;bal=[]
def boxm(o,ux,uy,uz,layer,tint,uvs=1/2.6):
    o,ux,uy,uz=map(lambda a:np.array(a,float),(o,ux,uy,uz));P=[];Nn=[];A=[]
    for a,b,cc in((ux,uy,uz),(uy,uz,ux),(uz,ux,uy)):
        n=np.cross(a,b);n/=np.linalg.norm(n)+1e-9;la,lb=np.linalg.norm(a),np.linalg.norm(b)
        for s in(0,1):
            q=o+cc*s;v=[q,q+a,q+a+b,q,q+a+b,q+b];uv=[(0,0),(la,0),(la,lb),(0,0),(la,lb),(0,lb)]
            if a is not ux and abs(a[2])>.01:uv=[(y,x) for x,y in uv]
            if (np.dot(n,cc)>0)!=(s==1):v=[v[i] for i in(0,2,1,3,5,4)];uv=[uv[i] for i in(0,2,1,3,5,4)]
            nn=n if (np.dot(n,cc)>0)==(s==1) else -n
            P+=v;Nn+=[nn]*6;A+=[(x*uvs*256,y*uvs*256,layer,*tint) for x,y in uv]
    BM.add(np.array(P),np.array(Nn),np.array(A).astype(int))
def tints(year,key):
    r=random.Random(str(key));j=lambda t,a=.06:tuple(int(np.clip(v*(1+r.uniform(-a,a)),0,255)) for v in t)
    if year<1946:return j(r.choice([(168,104,86),(160,98,82),(148,100,84),(154,106,88)]))
    if year<1960:return j(r.choice([(148,98,84),(156,110,92),(166,124,104)]))
    if year<1972:return j(r.choice([(188,156,132),(164,116,98),(194,168,142),(150,104,90)]))
    if year<1995:return j(r.choice([(212,176,122),(204,166,114),(200,170,132)]))
    return j(r.choice([(166,98,82),(150,124,108),(120,96,86),(206,180,146)]))
cols=[]
for k,(v,n,g) in sel.items():
    info=BAG.get(k) or (1960,None,0);yr=info[0] or 1960;P_=v.reshape(-1,3);ce=P_.mean(0)
    gz=float(Hg(ce[0],ce[1]))+KH;top=P_[:,2].max();h=top-gz;area=g.area if g is not None else 50
    dr=core.distance(Point(ce[:2]))
    ti=tints(yr,(yr,int(ce[0]//45),int(ce[1]//45)) if yr<1990 else (yr,));shed=(h<4.3 and area<45) or info[2]==0 and h<5
    if dr>110 and shed:continue
    if n is None:continue
    up_=n[:,2]>.15;t=v[up_];nn=n[up_]
    if len(t):
        A=np.zeros((len(t)*3,6),int);A[:,2]=ROOF;A[:,3:]=200
        slp=nn[:,2]<.96;ky=np.where(slp,np.round(np.arctan2(nn[:,1],nn[:,0])/(math.pi/4)).astype(int)%8,9);fc={}
        for kk_ in np.unique(ky):
            tt_=t[ky==kk_];w_=rng_.random((len(tt_),14,3))+.06;w_/=w_.sum(2,keepdims=True);sp=(w_[:,:,:,None]*tt_[:,None,:,:2]).sum(2).reshape(-1,2)
            r_=((Y1-sp[:,1])*10).astype(int).clip(0,M.shape[0]-1);c_=((sp[:,0]-X0)*10).astype(int).clip(0,M.shape[1]-1);px_=M[r_,c_][:,::-1].astype(float);fc[kk_]=(np.median(px_,0),len(tt_))
        lit=max((v_[0] for v_ in fc.values()),key=lambda c_:c_.sum());pk=[q_ for q_ in fc if q_!=9]
        if pk:
            lit=max((fc[q_][0] for q_ in pk),key=lambda c_:c_.sum())
            if lit.sum()<290:lit=np.array([205,132,102.]) if lit[0]>lit[2]*1.12 else np.array([128,124,122.])
            for kk_ in pk:
                f_=fc[kk_][0];lf=f_.mean();m_=np.repeat(ky==kk_,3);A[m_,3:]=(lit*.92).astype(int);A[m_,0]=int(lf);A[m_,1]=int(256*np.clip(1.5-1.25*lf/lit.mean(),.35,1))
        BM.add(t.reshape(-1,3),np.repeat(nn,3,0),A)
    if dr<NEAR:
        gevels.facade(k,dr)
        if not k.endswith('063701'):
            for o_,a_,u_,N_ in zonnepanelen.find(M,t if False else v[up_],n[up_]):
                q_=[o_,o_+a_,o_+a_+u_,o_,o_+a_+u_,o_+u_];gevels.DM.add(np.array(q_),np.tile(N_,(6,1)),np.array([(x*256,y*256,24,20,24,32) for x,y in((0,0),(1,0),(1,1),(0,0),(1,1),(0,1))]));npv+=1
                for p0,e_ in((o_,a_),(o_+a_,u_),(o_+a_+u_,-a_),(o_+u_,-u_)):
                    w_=-N_*.05;gevels.DM.add(np.array([p0+w_,p0+e_+w_,p0+e_,p0+w_,p0+e_,p0]),np.tile(np.cross(e_,N_)/np.linalg.norm(e_),(6,1)),np.tile([0,0,23,60,62,66],(6,1)))
        continue
    w=np.abs(n[:,2])<=.15;t=v[w].copy();nn=n[w]
    if not len(t):continue
    cen=t.mean(1)
    if g is not None:
        ins=shapely.contains_xy(g,cen[:,0]+nn[:,0]*.12,cen[:,1]+nn[:,1]*.12)&~shapely.contains_xy(g,cen[:,0]-nn[:,0]*.12,cen[:,1]-nn[:,1]*.12)
        nn[ins]*=-1;t[ins]=t[ins][:,::-1]
    def expo(sg):
        e_=np.zeros(len(t),bool)
        for wgt in((1/3,1/3,1/3),(.7,.15,.15),(.15,.7,.15),(.15,.15,.7)):
            q=(t*np.array(wgt)[None,:,None]).sum(1)+nn*.8*sg;e_|=rf(q[:,0],q[:,1])<q[:,2]-.15
        return e_
    e1=expo(1);e2=expo(-1)&~e1;nn[e2]*=-1;t[e2]=t[e2][:,::-1];ex=e1|e2
    t,nn=t[ex],nn[ex]
    if not len(t):continue
    ang=np.arctan2(nn[:,1],nn[:,0]);off=(t.mean(1)[:,:2]*nn[:,:2]).sum(1)-(OX*nn[:,0]+OY*nn[:,1])
    tar=np.linalg.norm(np.cross(t[:,1]-t[:,0],t[:,2]-t[:,0]),axis=1);key=np.zeros(len(t),int);cl_=[]
    for i in np.argsort(-tar):
        for ci,(n0,o0) in enumerate(cl_):
            if nn[i][:2]@n0>.985 and abs((t[i].mean(0)[:2]-[OX,OY])@n0-o0)<.75:key[i]=ci;break
        else:cl_.append((nn[i][:2],(t[i].mean(0)[:2]-[OX,OY])@nn[i][:2]));key[i]=len(cl_)-1
    eave=np.percentile(t[:,:,2].max(1),50)-gz
    pitched=bool(len(n[up_]) and (n[up_][:,2]<.95).mean()>.3)
    for ky in np.unique(key):
        m=key==ky;q=t[m];nv=nn[m][0];u=np.array([-nv[1],nv[0]]);U=(q[:,:,:2]*u).sum(2);z=q[:,:,2]-gz
        u0,u1=U.min(),U.max();L=u1-u0;H=z.max();ar=(np.linalg.norm(np.cross(q[:,1]-q[:,0],q[:,2]-q[:,0]),axis=1)/2).sum()
        zmin=z.min();ez=z[(U-u0)<.8],z[(u1-U)<.8];gable=pitched and H>4 and L>1.5 and (len(ez[0])==0 or len(ez[1])==0 or min(ez[0].max(),ez[1].max())<H-.9)
        if yr<1946:base,bw=(B30,3.5) if H>8 and not gable else (A30,5.2)
        elif yr<1972:base,bw=(F60,3.7) if h>9.5 or area>260 else (R50,5.4)
        elif yr<1998:base,bw=(F60,3.7) if h>10.5 or area>400 else (Y80,5.4)
        else:base,bw=(MOD,3.6)
        if shed:base=None
        blank=base is None or L<bw*.55 or gable or H<2.2 or zmin>4.5
        if not blank and L/ max(H,1)<.9 and area>90 and L<11:blank=True
        fh=2.85
        if blank:lay=PLAIN if not(shed and random.Random(k).random()<.4) else WOOD;uu=(U-u0)/2.6;vv=z/fh
        else:
            nb=max(1,round(L/bw));uu=(U-u0)/L*nb;nf=max(1,round(H/fh)) if H<30 else round(H/fh)
            fh2=H/nf if not pitched or H/nf<3.6 else fh;vv=z/fh2;lay=base
            if dr<60 and h>8 and area>500 and yr>1950 and CS is not None and Point(ce[:2]).distance(Point(CS))<95:lay=SHOP
        tt=ti if zmin<4 or yr<1970 else (150,150,150)
        if zmin>=4 and L<4.5:lay=PLAS;tt=(205,205,200)
        A=np.zeros((len(q)*3,6),int);A[:,0]=np.clip(uu.reshape(-1)*256,-32000,32000);A[:,1]=np.clip(vv.reshape(-1)*256,-32000,32000);A[:,2]=lay;A[:,3:]=tt
        BM.add(q.reshape(-1,3),np.repeat(np.c_[nv[:2],0][None] if False else np.array([[nv[0],nv[1],0]]),len(q)*3,0),A);stat[lay]+=len(q)
        ea=z[(U-u0)<.7],z[(u1-U)<.7]
        if dr<95 and not shed and not gable and L>3 and zmin<3 and len(ea[0]) and len(ea[1]) and min(ea[0].max(),ea[1].max())>H-.45 and ar>.6*L*H and rf(*(np.array([[a_] for a_ in ((q.reshape(-1,3)[:,:2].min(0)+q.reshape(-1,3)[:,:2].max(0))/2+nv[:2]*1.2)])))[0]<gz+H-1:
            o=np.array(u*u0+nv[:2]*((q[0,0,:2]*nv[:2]).sum()));zt=gz+H
            boxm([*(o+nv[:2]*0),zt-.16],[*(u*L),0],[*(nv[:2]*.26),0],[0,0,.2],PLAS,(226,226,220) if pitched or yr<1960 else (90,92,96))
            if lay==F60 and L>9 and dr<90 and math.cos(ang[m][0]-0.6)>0:
                nf=max(1,round(H/2.85));fh2=H/nf;cl=random.Random(k).choice([(210,214,214),(70,96,120),(196,200,190),(120,126,128)])
                for f in range(1,nf):
                    for b in range(0,max(1,round(L/3.7)),2):
                        a=o+u*(b*L/max(1,round(L/3.7))+.35)+nv[:2]*.01;zz=gz+f*fh2-.12
                        boxm([*a,zz],[*(u*3.),0],[*(nv[:2]*1.35),0],[0,0,.16],PLAS,(190,190,186))
                        boxm([*(a+nv[:2]*1.29),zz+.25],[*(u*3.),0],[*(nv[:2]*.05),0],[0,0,.78],PLAS,cl)
                        for e in(0,2.95):boxm([*(a+u*e),zz+.25],[*(u*.05),0],[*(nv[:2]*1.3),0],[0,0,.78],PLAS,cl)
    if pitched and yr<1965 and dr<95 and not shed and h>6:
        q=v[up_].reshape(-1,3);p0=q[np.argmax(q[:,2])];a=ang[0];ux=np.array([-math.sin(a),math.cos(a)]);uy=np.array([math.cos(a),math.sin(a)])
        c2=ce[:2]*.12+p0[:2]*.88;boxm([*(c2-ux*.45-uy*.3),p0[2]-.6],[*(ux*.9),0],[*(uy*.6),0],[0,0,1.5],PLAIN,(140,84,66))
        boxm([*(c2-ux*.5-uy*.35),p0[2]+.9],[*(ux*1.),0],[*(uy*.7),0],[0,0,.1],PLAS,(170,168,160))
print('bld',len(sel),stat,time.time()-T0)
DM=Mesh();cat=np.concatenate
for src,dst in((gevels.WM,BM),(gevels.DM,DM)):
    if src.P:dst.add(cat(src.P),cat(src.N),np.c_[cat(src.A),np.round(cat(src.H)*10).clip(0,127).astype(int)])
def opsarr():
    r=np.zeros((len(gevels.OPS),14),np.int64)
    for i,o in enumerate(gevels.OPS):
        W=o['W'];p=W.u*o['x']+W.n*W.o;t=o['tint'];xi,zi=int(math.floor(p[0]/.0025)),int(math.floor(-p[1]/.0025));r[i]=[xi>>3,round(o['z']/.005),zi>>3,round(math.atan2(W.u[1],W.u[0])*1e4),round(o['w']*100),round(o['h']*100),o['kind']|min(o['nx'],15)<<4|min(o['ny'],15)<<8,int(o['tr'])|o['tn']<<8,o['fc']|o['lc']<<4|o['sill']<<8|o['lin']<<12,round(o['dep']*1000),o['seed']|o['lay']<<8,t[0]|t[1]<<8,t[2]|o['arch']<<8|(xi&7)<<9|(zi&7)<<12,round((o['z']-o['gz'])*100)]
    return (r&65535).astype(np.uint16)
print('pv panels',npv);OA=opsarr();print('openings',len(OA),'tris wall',sum(map(len,gevels.WM.P))//3,'detail',sum(map(len,gevels.DM.P))//3,time.time()-T0)
# ---------- walls, hedges, fences
for g,p in load('scheiding_vlak'):
    if p.get('type')=='muur' and g.distance(core)<85 and g.distance(Point(CS))>11:
        z=Hg(*np.array(g.representative_point().coords[0]));b=segmentize(g.buffer(.02).simplify(.03),6)
        for q in polys(b):
            e=np.array(q.exterior.coords);a,b_=e[:-1],e[1:];l=np.linalg.norm(b_-a,axis=1);s=np.r_[0,np.cumsum(l)]
            ccw=q.exterior.is_ccw
            for i in range(len(a)):
                if l[i]<.02:continue
                d=(b_[i]-a[i])/l[i];nv=np.array([d[1],-d[0]])*(1 if ccw else -1);h0,h1=float(z)-.1,float(z)+1.75
                V=[(*a[i],h0),(*b_[i],h0),(*b_[i],h1),(*a[i],h0),(*b_[i],h1),(*a[i],h1)];uv=[(s[i],0),(s[i+1],0),(s[i+1],1.85),(s[i],0),(s[i+1],1.85),(s[i],1.85)]
                if not ccw:V=[V[j] for j in(0,2,1,3,5,4)];uv=[uv[j] for j in(0,2,1,3,5,4)]
                BM.add(np.array(V),np.tile([*nv,0],(6,1)),np.array([((x/1.76-math.floor(s[i]/1.76))*256,y/1.75*256,20,136,94,77,min(127,max(0,(v_[2]-h0-.1)*10))) for (x,y),v_ in zip(uv,V)]).astype(int))
            t=tri(q)
            if t is not None:v=t.reshape(-1,2);BM.add(np.c_[v,np.full(len(v),float(z)+1.75)],np.tile(UP,(len(v),1)),np.tile([0,0,23,150,146,138,18],(len(v),1)))
HD=[];nh=0
def hedge(a,b,h=1.15,w=.7):
    global nh
    d=b-a;l=np.linalg.norm(d)
    if l<.4:return
    d/=l;nv=np.array([d[1],-d[0]]);z=float(Hg(*((a+b)/2)))+KH;boxm([*(a-nv*w/2),z-.1],[*(d*l),0],[*(nv*w),0],[0,0,h-.06],HEDGE,(176,182,168),.5);nh+=1
    HD.append((a,b,h))
for g,p in load('vegetatieobject_lijn'):
    if g.distance(core)<75:
        for l in lines(segmentize(g.simplify(.1),6)):
            q=np.array(l.coords)
            for a,b in zip(q[:-1],q[1:]):hedge(a,b)
nf=0
for g,p in load('scheiding_lijn'):
    if p.get('type')!='hek' or g.distance(core)>42:continue
    for l in lines(g.simplify(.15)):
        n=max(1,round(l.length/2.4));q=[np.array(l.interpolate(i/n,normalized=True).coords[0]) for i in range(n+1)]
        for a,b in zip(q[:-1],q[1:]):
            d=b-a;ln=np.linalg.norm(d)
            if ln<.3:continue
            z0,z1=float(Hg(*a))+KH,float(Hg(*b))+KH;m=np.array([d[1],-d[0]])/ln;nf+=1
            boxm([*a,z0-.05],[*(d/ln*.05),0],[*(m*.05),0],[0,0,1.05],PLAS,(74,84,80))
            for hh in(.45,.92):boxm([*a,z0+hh],[*d,z1-z0],[*(m*.035),0],[0,0,.045],PLAS,(74,84,80))
RL=[]
o_=[];s_=[]
for p_ in polys(main):
    for q in p_.exterior.coords:
        s0_=route.project(Point(q));i_=min(int(s0_/2),N-2);o_.append((np.array(q)-pt(s0_))@nr[i_]);s_.append(s0_)
o0,o1,s0_,s1_=min(o_)+.3,max(o_)-.3,min(s_)-1.5,max(s_)+1.5;print('brug',o0,o1,s0_,s1_)
for o in(o0,o1):
    ss=np.linspace(s0_,s1_,int((s1_-s0_)/1.6)+1)
    for a_,b_ in zip(ss[:-1],ss[1:]):
        a,b=pt(a_,o),pt(b_,o);d=b-a;ln=np.linalg.norm(d);z0,z1=float(Hg(*a))+KH,float(Hg(*b))+KH;m=np.array([d[1],-d[0]])/ln;RL.append((a,b))
        boxm([*a,z0-.1],[*(d/ln*.09),0],[*(m*.09),0],[0,0,1.18],PLAS,(236,236,230))
        for hh,tk in((1.0,.08),(.16,.05)):boxm([*a,z0+hh],[*d,z1-z0],[*(m*.06),0],[0,0,tk],PLAS,(236,236,230))
        for j in range(1,11):
            q=a+d*j/11;boxm([*q,z0+.2],[*(d/ln*.025),0],[*(m*.025),0],[0,0,.82],PLAS,(236,236,230))
print('hedge',nh,'fence',nf)
# ---------- point objects
bU=unary_union([g for _,_,g in sel.values() if g is not None and g.distance(core)<90]);prepare(bU)
trees=[]
for g,p in load('vegetatieobject_punt'):
    x,y=g.x,g.y;r=int((Y1-y)*2);q=int((x-X0)*2)
    if not(8<r<dsm.shape[0]-8 and 8<q<dsm.shape[1]-8) or wat.contains(g):continue
    w=dsm[r-6:r+7,q-6:q+7]-dtm[r-6:r+7,q-6:q+7];h=float(np.percentile(w,96));w2=dsm[r-14:r+15,q-14:q+15]-dtm[r-14:r+15,q-14:q+15] if 15<r<dsm.shape[0]-15 and 15<q<dsm.shape[1]-15 else w
    if bU.distance(g)<2.5 and h>9:h=8
    h=min(max(h,4.5),25);
    if trk.distance(g)<.3:continue
    Rr=.5*math.sqrt(max((w2>h*.35).sum()*.25,3)/math.pi)*2;cr=float(np.clip(Rr*.8,h*.22,h*.42))
    d=core.distance(g);trees.append([x-OX,y-OY,round(float(Hg(x,y))+KH,2),round(h,1),round(cr,2),random.randrange(3),int(d<78)])
lamps=[];bol=[]
for g,p in load('paal'):
    d=core.distance(g)
    if d<75 and p.get('plus_type')=='lichtmast':
        q=lapL.interpolate(lapL.project(g));big=int(core.distance(g)<9);lamps.append([g.x-OX,g.y-OY,float(Hg(g.x,g.y))+KH,math.atan2(q.y-g.y,q.x-g.x),big])
    elif d<45 and p.get('plus_type')=='afsluitpaal' and trk.distance(g)>.4:bol.append([g.x-OX,g.y-OY,float(Hg(g.x,g.y))+KH])
bench=[];bins=[]
for g,p in load('straatmeubilair'):
    q=g.centroid
    if core.distance(q)<60 and p['plus_type'] in('bank','picknicktafel'):bench.append([q.x-OX,q.y-OY,float(Hg(q.x,q.y))+KH,orient(g) if g.geom_type!='Point' else math.atan2(lapL.interpolate(lapL.project(q)).y-q.y,lapL.interpolate(lapL.project(q)).x-q.x)+math.pi/2])
for g,p in load('bak')+load('kast'):
    q=g.centroid
    if core.distance(q)<60 and trk.distance(q)>.6:bins.append([q.x-OX,q.y-OY,float(Hg(q.x,q.y))+KH,orient(g) if g.geom_type!='Point' else 0])
# bus shelters: measured points from the BGT, checked on the current PDOK aerial photo; the open side faces the nearest carriageway
abri=[];rij=[g for g,p in W if p['functie']=='rijbaan lokale weg' and g.distance(core)<80]
for g,p in load('straatmeubilair'):
    if p['plus_type']!='abri' or core.distance(g)>60:continue
    q=g.centroid;b=min(rij,key=lambda k:k.distance(q));e=b.exterior if b.geom_type=='Polygon' else b.boundary;v=e.interpolate(e.project(q));a=math.atan2(v.x-q.x,q.y-v.y)
    abri.append([q.x-OX,q.y-OY,float(Hg(q.x,q.y))+KH,a,0 if math.hypot(q.x-134870.6,q.y-457997.9)<2 else 1]) # 1 = planted roof
# stops, from the same photo: platform edge from back to front as the bus arrives, 1 = block marking visible, name. The one on Prins Bernhardlaan next to the lap has no shelter.
halte=[[134255.3,458787.8,134242.4,458773.8,1,'J.M. de Muinck Keizerlaan'],[134160.1,458599.4,134177.1,458579.2,1,'Prins Bernhardplein'],[134193.8,458598.4,134173.0,458615.4,1,'Prins Bernhardplein'],[134411.7,458352.2,134423.9,458340.6,1,'Prins Bernhardlaan'],[134440.0,458369.2,134430.2,458378.4,0,'Prins Bernhardlaan'],[134856.1,458012.9,134838.9,458019.1,1,''],[134848.6,458007.2,134873.3,457999.6,1,'']]
halte=[[a-OX,b-OY,c_-OX,d-OY,k,n] for a,b,c_,d,k,n in halte]
shrubs=[]
def scat(g,dens,s0,s1,mx=4000):
    for p in polys(g):
        x0,y0,x1,y1=p.bounds;n=int(p.area*dens+random.random())
        for _ in range(n):
            for _t in range(12):
                x,y=random.uniform(x0,x1),random.uniform(y0,y1)
                if p.contains(Point(x,y)):shrubs.append([x-OX,y-OY,float(Hg(x,y))+KH,round(random.uniform(s0,s1),2)]);break
for g,m in shr:
    q=g.intersection(core.buffer(55)).buffer(-.35)
    scat(q,{'heesters':.75,'planten':1.1,'bosplantsoen':.35,'bodembedekkers':.9}[m],.5 if m!='planten' else .3,1.35 if m!='planten' else .7)
n1=len(shrubs);kk=core.buffer(40)
for g,green in erf:
    q=g.intersection(kk).difference(bU.buffer(.8)).buffer(-.5);scat(q,.10 if green else .05,.6,1.6)
okl=lambda l,r:lapL.distance(Point(l[0]+OX,l[1]+OY))>r
lamps=[l for l in lamps if okl(l,2.2)];bol=[l for l in bol if okl(l,2.3)];bins=[l for l in bins if okl(l,3)]
print('trees',len(trees),sum(t[6] for t in trees),'lamps',len(lamps),'bol',len(bol),'bench',len(bench),'bins',len(bins),'shrubs',n1,len(shrubs))
# ---------- parked cars, seen on the aerial photo
cars=[];gray=cv2.cvtColor(M,cv2.COLOR_BGR2GRAY)
pk=[g for g,p in W if p['functie']=='parkeervlak' and g.distance(core)<48]
for g in pk:
    for p in polys(g):
        r=np.array(p.minimum_rotated_rectangle.exterior.coords)[:4];a=r[1]-r[0];b=r[3]-r[0]
        if np.linalg.norm(a)<np.linalg.norm(b):a,b=b,a
        l,w=np.linalg.norm(a),np.linalg.norm(b);a/=l;b/=w;o=r.mean(0)-a*l/2-b*w/2
        if w<1.5:continue
        perp=w>3.9;st=2.5 if perp else 5.7;n=int((l+.3)/st);rows=max(1,int(w/4.8)) if perp else 1
        for i in range(n):
            for rw in range(rows):
                q=o+a*((i+.5)*l/n)+b*((rw+.5)*w/rows);hd=b if perp else a
                if not p.contains(Point(q)) or trk.buffer(.95 if not perp else 2.3).contains(Point(q)):continue
                y,x=int((Y1-q[1])*10),int((q[0]-X0)*10);I=gray[max(y-14,0):y+14,max(x-14,0):x+14];C=M[y-6:y+6,x-6:x+6].reshape(-1,3)
                if not I.size or not C.size or I.std()<17:continue
                col=np.median(C,0)[::-1];an=math.atan2(hd[1],hd[0])+(math.pi if random.random()<.4 else 0)+random.gauss(0,.02)
                q=q+a*random.gauss(0,.15)
                cars.append([round(q[0]-OX,2),round(q[1]-OY,2),round(float(Hg(*q)),2),round(an,3),random.choice([0,0,0,1,1,2]),*[int(v) for v in col]])
cars=[l for l in cars if okl(l,3.0)]
print('cars',len(cars))
# ---------- barriers at side streets
bars=[]
ln=core.buffer(15.5).boundary.intersection(unary_union(low).buffer(-.2).union(unary_union([h[0] for h in high if h[1] in(RE,AS)]).buffer(-.2)))
for l in lines(shapely.line_merge(ln) if ln.geom_type!='LineString' else ln):
    if l.length<1.6 or l.length>16 or lapL.distance(l)<5:continue
    n=max(1,int(l.length/2.3)+1)
    for i in range(n):
        a,b=np.array(l.interpolate(i/n,normalized=True).coords[0]),np.array(l.interpolate((i+1)/n,normalized=True).coords[0]);m=(a+b)/2
        bars.append([m[0]-OX,m[1]-OY,float(Hg(*m)),math.atan2(*(b-a)[::-1])])
print('barriers',len(bars))
# ---------- colliders: segments (building edges, walls, hedges, barriers) and circles
segs=[]
cz=core.buffer(34)
for p in polys(bU.intersection(cz).simplify(.15)):
    for r in[p.exterior,*p.interiors]:
        q=np.array(r.coords);segs+=[[*a,*b] for a,b in zip(q[:-1],q[1:]) if min(Point(a).distance(core),Point(b).distance(core))<33.5]
for a,b,h in HD:
    if Point(a).distance(core)<30:segs.append([*a,*b])
for b in bars:
    d=np.array([math.cos(b[3]),math.sin(b[3])])*1.2;p=np.array(b[:2])+[OX,OY];segs.append([*(p-d),*(p+d)])
segs+=[[*a,*b] for a,b in RL]
for x,y,_,a,_g in abri: # back wall and both ends
    u=np.array([math.cos(a),math.sin(a)]);v=np.array([math.sin(a),-math.cos(a)]);o=np.array([x+OX,y+OY]);A,B=o-u*2-v*.65,o+u*2-v*.65;segs+=[[*A,*B],[*A,*(A+v*1.2)],[*B,*(B+v*.8)]]
segs=np.array(segs)-[OX,OY,OX,OY]
# soft outer wall so you never leave the detailed zone
# ---------- height + surface rasters
hx=np.arange(X0,X1+1,2.);hy=np.arange(Y0,Y1+1,2.);HH=Hg(*np.meshgrid(hx,hy));print('H',HH.shape,HH.min(),HH.max())
S=np.full(((Y1-Y0)*2,(X1-X0)*2),1,np.uint8) # 0 asphalt 1 grass 2 paved 3 klinker 4 water ; +8 raised
def fill(g,v):
    for p in polys(g):
        m=[((np.array(r.coords)-[X0,Y0])*2*16).astype(np.int32) for r in[p.exterior,*p.interiors]];cv2.fillPoly(S,m,v,shift=4)
S[:]=1+8
fill(wat,4)
for g,L,a,t in high:fill(g,(1 if L in(GR,SO,GV) else 0 if L in(AS,RE) else 2)+8)
for g in low:fill(g,0)
kl=unary_union([g for g,p in W if g.distance(core)<40 and p['functie']!='voetpad' and p.get('plus_fysiek_voorkomen') in('betonstraatstenen','gebakken klinkers')]);fill(kl.intersection(lowU),3)
# ---------- pack
blob=bytearray();meta={}
def put(a):
    while len(blob)%4:blob.append(0)
    o=len(blob);blob.extend(a.tobytes());return [o,a.size]
def planes(v): # bytes per component, stored as differences: compresses more than twice as well
    v=v.reshape(len(v),-1);st=v.shape[1];n16=(0,2,4,6,12,14) if st==20 else (0,2,4,6);o=[];c=0
    while c<st:
        if c in n16:
            w=v[:,c].astype(np.uint16)|(v[:,c+1].astype(np.uint16)<<8);s=np.diff(w,prepend=np.uint16(0)).astype(np.uint16).astype(np.int16).astype(np.int32);z=((s<<1)^(s>>15)).astype(np.uint16);o+=[(z&255).astype(np.uint8),(z>>8).astype(np.uint8)];c+=2
        else:o.append(np.diff(v[:,c],prepend=np.uint8(0)).astype(np.uint8));c+=1
    return np.concatenate(o)
def idx3(ix): # distance to the highest vertex used so far
    hi=np.maximum.accumulate(np.r_[0,ix[:-1].astype(np.int64)+1]);r=hi-ix.astype(np.int64);assert r.min()>=0;return np.concatenate([(r>>s&255).astype(np.uint8) for s in(0,8,16)])
def pack(M_,bld):
    out=[];tot=0
    for k,L in sorted(M_.d.items()):
        P=np.concatenate([a[0] for a in L]);Nn=np.concatenate([a[1] for a in L]);A=np.concatenate([a[2] if not bld or a[2].shape[1]>6 else np.c_[a[2],np.full(len(a[2]),127)] for a in L])
        o=np.array([X0+(k//100+.5)*CH,Y0+(k%100+.5)*CH,0]);q=np.round((P-o)*200).clip(-32767,32767).astype(np.int16)
        ns=np.round(Nn*127).clip(-127,127).astype(np.int8)
        r=np.zeros(len(P),dtype=[('p','<i2',4),('n','i1',4)]+([('u','<i2',2),('d','u1',4)] if bld else [('d','u1',4)]))
        r['p'][:,0]=q[:,0];r['p'][:,1]=q[:,2];r['p'][:,2]=-q[:,1];r['n'][:,0]=ns[:,0];r['n'][:,1]=ns[:,2];r['n'][:,2]=-ns[:,1]
        if bld:r['u']=A[:,:2];r['d']=A[:,2:6].clip(0,255);r['n'][:,3]=A[:,6]
        else:r['d']=A.clip(0,255)
        u,inv=np.unique(r.view(f'V{r.itemsize}'),return_inverse=True)
        # reorder by first use
        first=np.full(len(u),len(inv));np.minimum.at(first,inv,np.arange(len(inv)));od=np.argsort(first);rk=np.empty_like(od);rk[od]=np.arange(len(od));u=u[od];inv=rk[inv].astype(np.uint32)
        raw=np.frombuffer(u.tobytes(),np.uint8).reshape(len(u),-1)
        out.append(dict(o=[float(o[0]-OX),0,float(-(o[1]-OY))],v=put(planes(raw)),n=len(u),i=[put(idx3(inv))[0],len(inv)]));tot+=len(inv)//3
    print('tris',tot);return out
meta['ground']=pack(GM,0);meta['bld']=pack(BM,1);meta['det']=pack(DM,1);meta['ops']=put(OA.reshape(-1));meta['paint']=pack(MM,0);meta['water']=pack(flat_w,0)
f32=lambda a:put(np.array(a,np.float32))
meta['H']=dict(o=put(np.round((HH+10)*500).astype(np.uint16)),w=HH.shape[1],h=HH.shape[0],x=X0-OX,y=Y0-OY,s=2)
meta['S']=dict(o=put(S),w=S.shape[1],h=S.shape[0],x=X0-OX,y=Y0-OY,s=.5)
meta['trees']=f32(trees);meta['shrubs']=f32(shrubs);meta['segs']=f32(segs)
meta['lamps']=[[round(v,2) for v in l] for l in lamps];meta['bol']=[[round(v,2) for v in l] for l in bol];meta['bench']=[[round(v,2) for v in l] for l in bench];meta['bins']=[[round(v,2) for v in l] for l in bins]
meta['hd']=[round(float(q),2) for a,b,h in HD for q in(a[0]-OX,a[1]-OY,b[0]-OX,b[1]-OY,h,float(Hg(*((a+b)/2)))+KH) ] if HD else []
pits=[]
meta['verkeer']=[dict(p=f32(v-[OX,OY]),i=a,u=b,h=h) for v,a,b,h in VERKEER]
meta['abri']=[[round(v,3) for v in l] for l in abri];meta['halte']=[[round(v,2) if isinstance(v,float) else v for v in l] for l in halte];print('abri',meta['abri'])
for g,p in load('put'):
    q=g if g.geom_type=='Point' else g.centroid
    if lapL.distance(q)>16:continue
    s_=lapL.project(q);a_=np.array(lapL.interpolate(max(s_-1,0)).coords[0]);b_=np.array(lapL.interpolate(s_+1).coords[0]);pits+=[round(q.x-OX,2),round(q.y-OY,2),0,round(math.atan2(b_[1]-a_[1],b_[0]-a_[0]),2),{'kolk':0,'inspectie- / rioolput':1}.get(p.get('plus_type'),2)]
meta['pits']=pits;print('hedge pieces',len(HD),'pits',len(pits)//5)
meta['bars']=[[round(v,2) for v in l] for l in bars];meta['cars']=cars
meta['lap']=f32(lap-[OX,OY]);meta['route']=f32(c-[OX,OY]);meta['hump']=HUMP;meta['cn']=list(CN-[OX,OY]);meta['cs']=list(CS-[OX,OY]);meta['wl']=WL
meta['bbox']=[X0-OX,Y0-OY,X1-OX,Y1-OY]
start=LineString(lap).project(Point(pt(104,0))) # the line under the banner
meta['cw']=list(CW-[OX,OY]);_p=lambda q:LineString(lap).project(Point(q))
meta['names']=[[0,'Adriaan van Bergenstraat'],[_p(pt(303)),'Adriaan van Bergenplein'],[_p(pt(372)),'Pionstraat'],[_p(pt(560)),'Prinses Irenelaan'],[_p(STR[1][1]),'J.M. de Muinck Keizerlaan'],[_p(STR[1][-1]),'Prins Bernhardplein'],[_p(STR[2][2]),'Prins Bernhardlaan'],[_p((134437,458331)),'Burg. van Tuyllkade'],[_p(STR[2][-1]),'Berlageplein']];meta['start']=start
j=json.dumps(meta,separators=(',',':')).encode();j+=b' '*((4-len(j)%4)%4)
raw=np.uint32(len(j)).tobytes()+j+bytes(blob)
import zlib,base64
c_=zlib.compressobj(9,8,-15);b_=base64.b64encode(c_.compress(raw)+c_.flush()).decode()
json.dump([b_[i:i+60000] for i in range(0,len(b_),60000)],open('../world.json','w'),indent=0);print('world.json',len(b_),time.time()-T0)
o=cv2.resize(M,(3840,3736),interpolation=cv2.INTER_AREA);o=cv2.convertScaleAbs(o,alpha=1.12,beta=2);cv2.imwrite('../ortho.jpg',o,[1,80])
