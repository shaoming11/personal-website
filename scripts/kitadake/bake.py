# Bake the Kitadake panorama: three stacked grey panels (tone, direct sun, log distance).
import sys,time,json;sys.path.insert(0,sys.argv[1])
from dem import *
from PIL import Image
OFF_E,OFF_N=float(sys.argv[2]),float(sys.argv[3]);out=sys.argv[4]
AZ0,AZ1,EL0,EL1,PPD=85.,235.,-30.,26.,16
SUN_AZ,SUN_EL=287.,9.
CAM=(HUT[0]+OFF_N/110950,HUT[1]+OFF_E/90500);EYE=1.6
t0=time.time();gcam=float(height(*CAM));h0=gcam+EYE
W=int((AZ1-AZ0)*PPD);Hh=int((EL1-EL0)*PPD)
azs=AZ0+(np.arange(W)+.5)/PPD;els=EL1-(np.arange(Hh)+.5)/PPD
ds=np.concatenate([np.arange(.5,60,.25),np.geomspace(60,112000,2600)])
A,Dd=np.meshgrid(azs,ds,indexing='ij');la,lo=dest(CAM[0],CAM[1],A,Dd);G=height(la,lo);G=np.where(np.isnan(G),-500,G)
E_=elev_angle(G,h0,Dd);M=np.maximum.accumulate(E_,1)
dist=np.full((Hh,W),np.nan);gz=np.zeros((Hh,W))
for i in range(W):
    k=np.searchsorted(M[i],els);ok=k<len(ds);kk=np.minimum(k,len(ds)-1);k0=np.maximum(kk-1,0)
    e0=E_[i,k0];e1=E_[i,kk];f=np.clip((els-e0)/np.where(e1-e0>1e-9,e1-e0,1),0,1)
    dist[:,i]=np.where(ok,ds[k0]+(ds[kk]-ds[k0])*f,np.nan);gz[:,i]=G[i,k0]+(G[i,kk]-G[i,k0])*f
print('cast',time.time()-t0)
sky=np.isnan(dist);dd=np.where(sky,1.,dist)
AZ,EL=np.meshgrid(azs,els);la,lo=dest(CAM[0],CAM[1],AZ,dd)
e=np.maximum(1.0,dd*0.004)
dzx=(height(la,lo+e/90500)-height(la,lo-e/90500))/(2*e);dzy=(height(la+e/110950,lo)-height(la-e/110950,lo))/(2*e)
n=np.nan_to_num(np.stack([-dzx,-dzy,np.ones_like(dzx)],-1));n/=np.maximum(np.linalg.norm(n,axis=-1,keepdims=True),1e-6)
sa,se=np.radians(SUN_AZ),np.radians(SUN_EL);S=np.array([np.sin(sa)*np.cos(se),np.cos(sa)*np.cos(se),np.sin(se)])
ndl=np.clip(n@S,0,1)
# cast shadows from terrain, out to 14 km
lit=np.ones_like(dd);m=(~sky)&(dd<14000);pl,po,pz=la[m],lo[m],gz[m];exc=np.full(pl.shape,-1e9)
for s in np.geomspace(3,7000,56):
    a=pl+s*np.cos(sa)/110950;o=po+s*np.sin(sa)/(111320*np.cos(np.radians(pl)));hh=height(a,o);exc=np.maximum(exc,np.nan_to_num(hh-(pz+s*np.tan(se)+s*s/(2*6371000*1.15)),nan=-1e9)/(s*0.035+0.6))
lit[m]=np.clip(0.5-exc,0,1)
print('shadow',time.time()-t0)
# materials: gravel yard, grass, rock
slope=np.sqrt(dzx**2+dzy**2)
rng=np.random.default_rng(3)
def vnoise(x,y,seed):
    r=np.random.default_rng(seed).random((257,257));r[256]=r[0];r[:,256]=r[:,0];xi=np.floor(x).astype(int)%256;yi=np.floor(y).astype(int)%256;fx=x-np.floor(x);fy=y-np.floor(y);fx=fx*fx*(3-2*fx);fy=fy*fy*(3-2*fy)
    return (r[yi,xi]*(1-fx)+r[yi,xi+1]*fx)*(1-fy)+(r[yi+1,xi]*(1-fx)+r[yi+1,xi+1]*fx)*fy
ex=(lo-CAM[1])*90500;ny=(la-CAM[0])*110950   # local east/north metres from camera
rock=np.clip((slope-0.55)/0.5,0,1)
tex=vnoise(ex/np.maximum(.25,dd*.01),ny/np.maximum(.25,dd*.01),1)*.5+vnoise(ex/6+9,ny/6,2)*.5
alb=(0.42+0.2*rock)*(0.8+0.4*tex)
alb=np.where(dd<70,alb*(0.85+0.5*vnoise(ex/.12,ny/.12,5)),alb)  # gravel grain underfoot
direct=ndl*lit;amb=0.22+0.16*n[...,2]
# ---- hut and log benches: convex solids in local metres (x east, y north, z up from camera ground)
dirs=np.stack([np.sin(np.radians(AZ))*np.cos(np.radians(EL)),np.cos(np.radians(AZ))*np.cos(np.radians(EL)),np.sin(np.radians(EL))],-1)
O=np.array([0,0,EYE])
def gl(x,y): return float(height(CAM[0]+y/110950,CAM[1]+x/90500))-gcam
AX=25.0   # the hut's long axis, degrees clockwise from north (traced from the GSI aerial photo)
def frame(az):
    r=np.radians(az);uy=np.array([np.sin(r),np.cos(r),0.]);ux=np.array([np.cos(r),-np.sin(r),0.]);return ux,uy
def loc(E,N): return np.array([E-OFF_E,N-OFF_N,0.])   # metres east/north of the hut map point -> camera-local
def box(C,az,hw,hl,z0,z1):
    ux,uy=frame(az)
    return [(ux,ux@C+hw),(-ux,-(ux@C)+hw),(uy,uy@C+hl),(-uy,-(uy@C)+hl),(np.array([0,0,1.]),z1),(np.array([0,0,-1.]),-z0)]
def roof(C,az,hw,hl,ze,zr,over=0.55,thick=0.18):   # gable roof slab, ridge along the long axis, eaves overhanging
    ux,uy=frame(az);k=(zr-ze)/hw;H=hw+over;L=hl+over;out=[(uy,uy@C+L),(-uy,-(uy@C)+L)]
    for sg in(1,-1):
        nn=sg*k*ux+np.array([0,0,1.]);Ln=np.linalg.norm(nn);out.append((nn/Ln,(sg*k*(ux@C)+zr+thick)/Ln))
    out.append((np.array([0,0,-1.]),-(ze-k*over)));return out
def gablewalls(C,az,hw,hl,z0,ze,zr):
    ux,uy=frame(az);k=(zr-ze)/hw;out=box(C,az,hw,hl,z0,zr)[:4]+[(np.array([0,0,-1.]),-z0)]
    for sg in(1,-1):
        nn=sg*k*ux+np.array([0,0,1.]);Ln=np.linalg.norm(nn);out.append((nn/Ln,(sg*k*(ux@C)+zr)/Ln))
    return out
def leanroof(C,az,hw,hl,zlo,zhi,over=0.4,thick=0.14):   # single slope, high side toward +uy... falls toward the yard (-uy)
    ux,uy=frame(az);k=(zhi-zlo)/(2*hl);nn=np.array([0,0,1.])+k*uy;Ln=np.linalg.norm(nn);zc=(zlo+zhi)/2   # high against the hut, low toward the yard
    top=(nn/Ln,(nn@(C+np.array([0,0,zc+thick])))/Ln);bot=(-nn/Ln,-(nn@(C+np.array([0,0,zc])))/Ln)
    return [(ux,ux@C+hw+over),(-ux,-(ux@C)+hw+over),(uy,uy@C+hl+over),(-uy,-(uy@C)+hl+over),top,bot]
def log(C,az,L,rad,zc):     # round log lying along the given direction: an octagonal prism
    ux,uy=frame(az);out=[(uy,uy@C+L/2),(-uy,-(uy@C)+L/2)];c0=C+np.array([0,0,zc])
    for i in range(8):
        a_=np.pi/4*i+np.pi/8;nn=np.cos(a_)*ux+np.sin(a_)*np.array([0,0,1.]);out.append((nn,nn@c0+rad))
    return out
def hit(planes,o,d):
    tn=np.full(d.shape[:-1],-1e9);tf=np.full(d.shape[:-1],1e9);nrm=np.zeros(d.shape);fid=np.zeros(d.shape[:-1],np.int32)
    for j,(nn,c) in enumerate(planes):
        den=d@nn;num=c-o@nn if o.ndim==1 else c-(o*nn).sum(-1)
        with np.errstate(divide='ignore',invalid='ignore'): t=num/den
        ent=den<-1e-9;ext=den>1e-9;par=~ent&~ext
        upd=ent&(t>tn);nrm[upd]=nn;fid[upd]=j;tn=np.where(upd,t,tn);tf=np.where(ext&(t<tf),t,tf);tf=np.where(par&(num<0),-1e9,tf)
    ok=(tn<tf)&(tn>0.05);return np.where(ok,tn,np.inf),nrm,fid
ux_,uy_=frame(AX)
def near(v,cs,h): return np.any([np.abs(v-c)<h for c in cs],axis=0)
solids=[]   # (planes, albedo or callable(P,nrm)->(albedo,glow), kind)
# main building: 11.6 x 23 m, two storeys, shallow gable (footprint from the aerial photo)
Cm=loc(1.0,3.0);gm=gl(Cm[0],Cm[1]);HW,HL,ZE,ZR=5.8,11.5,gm+5.7,gm+6.8
def main_face(P,nrm):
    q=P-Cm;c=q@ux_;s_=q@uy_;lz=P[...,2]-gm
    al=0.2*(0.82+0.36*(((c+s_)*3.3)%1<.5))            # ribbed dark-brown cladding
    north=nrm@uy_>.9;west=nrm@ux_<-.9
    wn=north&((near(c,[-3.6,0,3.6],.8)&(np.abs(lz-4.4)<.5))|(near(c,[-2.2,2.4],.9)&(np.abs(lz-1.9)<.6)))
    ww=west&(np.abs((s_+11.5)%3.3-1.65)<.7)&((np.abs(lz-4.3)<.5)|(np.abs(lz-1.8)<.55))
    win=wn|ww;return np.where(win,0.62,al),np.where(win,0.55,0.)
solids.append((gablewalls(Cm,AX,HW,HL,gm-2,ZE,ZR),main_face,'wall'))
solids.append((roof(Cm,AX,HW,HL,ZE,ZR,over=0.3),0.4,'roof'))
# entrance block on the north end, lean-to roof falling toward the yard
Ce=Cm+uy_*(HL+2.6)-ux_*1.2;ge=gl(Ce[0],Ce[1])
def ent_face(P,nrm):
    q=P-Ce;c=q@ux_;lz=P[...,2]-ge;north=nrm@uy_>.9
    door=north&(np.abs(c-0.9)<.75)&(lz<2.05);win=north&near(c,[-1.9],.8)&(np.abs(lz-1.5)<.5)
    return np.where(door,0.08,np.where(win,0.62,0.24*(0.85+0.3*((c*3.3)%1<.5)))),np.where(win,0.5,0.)
solids.append((box(Ce,AX,3.4,2.6,ge-2,ge+2.5),ent_face,'wall'))
solids.append((leanroof(Ce,AX,3.4,2.6,ge+2.5,ge+3.3),0.5,'roof'))
# lower west wing
Cw=Cm+uy_*(HL-3.5)-ux_*(HW+3.6);gw=gl(Cw[0],Cw[1])
def wing_face(P,nrm):
    q=P-Cw;c=q@ux_;s_=q@uy_;lz=P[...,2]-gw;north=nrm@uy_>.9
    win=north&near(c,[-1.6,1.6],.7)&(np.abs(lz-1.6)<.5);return np.where(win,0.62,0.23*(0.85+0.3*(((c+s_)*3.3)%1<.5))),np.where(win,0.5,0.)
solids.append((gablewalls(Cw,AX,3.6,6.5,gw-2,gw+2.7,gw+3.9),wing_face,'wall'))
solids.append((roof(Cw,AX,3.6,6.5,gw+2.7,gw+3.9,over=.4),0.42,'roof'))
# signboard by the entrance
Cs=loc(4.6,24.5);gs=gl(Cs[0],Cs[1])
solids.append((box(Cs+np.array([0,0,0]),AX+8,0.75,0.05,gs+0.9,gs+1.75),0.7,'sign'))
for sx in(-.6,.6): solids.append((box(Cs+frame(AX+8)[0]*sx,AX+8,0.05,0.05,gs-.3,gs+0.9),0.3,'leg'))
# log benches across the yard: a round seat log on two stumps, a thinner foot log in front
BENCH=[(5.2,41.5,3.6,96),(3.4,38.9,4.2,86),(5.6,35.9,4.4,100),(3.0,32.3,4.0,90),(4.6,28.9,3.6,94)]
for (E,N,Lg,az) in BENCH:
    C=loc(E,N);g=gl(C[0],C[1]);ua=frame(az)[1]
    solids.append((log(C,az,Lg,0.17,g+0.3),0.5,'log'))
    for sx in(-Lg*.33,Lg*.33): solids.append((box(C+ua*sx,az,0.2,0.13,g-.3,g+0.15),0.3,'leg'))
tone_alb=alb.copy();N=n.copy();T=dd/np.cos(np.radians(EL));T=np.where(sky,np.inf,T);solid=np.zeros(dd.shape,bool)
glow=np.zeros(dd.shape);ids=np.zeros(dd.shape);cnt=0
for planes,al,kind in solids:
    t,nrm,fid=hit(planes,O,dirs);u=(t<T)
    if callable(al):
        P_=O+dirs*np.where(np.isfinite(t),t,0)[...,None];al,gw_=al(P_,nrm);glow=np.where(u,gw_,glow)
    else: glow=np.where(u,0.,glow)
    tone_alb=np.where(u,al,tone_alb);N[u]=nrm[u];T=np.where(u,t,T);solid|=u
    ids=np.where(u,((cnt*3+fid)%19+1)*12,ids);cnt+=1
ndl2=np.clip(N@S,0,1);P=O+dirs*np.where(np.isfinite(T),T,0)[...,None]
# shadows cast by the solids on everything close
sh=np.ones(dd.shape);mm=np.isfinite(T)&(T<400);Pm=P[mm]+np.where(solid[mm][:,None],N[mm]*0.05,np.array([0,0,0.05]))
blocked=np.zeros(Pm.shape[0],bool);Sd=np.broadcast_to(S,Pm.shape)
for planes,al,kind in solids:
    t,_,_=hit(planes,Pm,Sd);blocked|=np.isfinite(t)
sh[mm]=np.where(blocked,0.,1.)
direct=np.where(solid,ndl2,direct)*sh
amb=np.where(solid,0.3+0.1*N[...,2],amb)
dist3=np.where(solid,T*np.cos(np.radians(EL)),dd)
tone=np.clip(tone_alb*(amb+1.25*direct),0,1)**0.8
tone=np.where(sky,1.,np.maximum(tone,glow))
z=np.clip(np.log(np.maximum(dist3,2)/2)/np.log(60000),0,1)*250/255;z=np.where(sky,1.,z)
# ---- for live relighting: how high the sun must be to reach each point, looking east (morning) and west (evening)
def horizon(az):
    r=np.radians(az);hz=np.zeros(dd.shape);exc=np.full(pl.shape,-90.)
    for s_ in np.geomspace(3,9000,56):
        a_=pl+s_*np.cos(r)/110950;o_=po+s_*np.sin(r)/(111320*np.cos(np.radians(pl)));hh=height(a_,o_)
        exc=np.maximum(exc,np.degrees(np.arctan2(np.nan_to_num(hh,nan=-1e5)-pz-s_*s_/(2*6371000*1.15),s_)))
    hz[m]=np.clip(exc,0,60);hz=np.where(solid,0.,hz)
    nearm=np.isfinite(T)&(T<150);Pn=P[nearm]+np.where(solid[nearm][:,None],N[nearm]*0.05,np.array([0,0,0.05]));hs=np.zeros(Pn.shape[0])
    for el_ in(3,7,12,18,26,36,50):
        e_=np.radians(el_);dv=np.broadcast_to(np.array([np.sin(r)*np.cos(e_),np.cos(r)*np.cos(e_),np.sin(e_)]),Pn.shape);blk=np.zeros(Pn.shape[0],bool)
        for planes,al,kind in solids:
            t_,_,_=hit(planes,Pn,dv);blk|=np.isfinite(t_)
        hs=np.where(blk,el_+3.,hs)
    hz[nearm]=np.maximum(hz[nearm],hs);return np.where(sky,0.,hz)/60.
hE=horizon(72.);hW=horizon(288.);print('horizons',time.time()-t0)
Nw=np.where(sky[...,None],np.array([0,0,1.]),N)
def save(panels,name,q,half=False):
    st=np.concatenate(panels,0);im=Image.fromarray((np.clip(st,0,1)*255+.5).astype(np.uint8))
    if half: im=im.resize((im.size[0]//2,im.size[1]//2),Image.BOX)
    im.save(out+name+'.webp',quality=q,method=6);print(name,im.size,os.path.getsize(out+name+'.webp'))
import os
save([np.where(sky,1.,tone_alb),z,ids/255.,glow],'',90)                       # albedo, log distance, face id, window glow
save([Nw[...,0]*.5+.5,Nw[...,1]*.5+.5,hE,hW],'-light',88,half=True)           # normal east, normal north, horizon east, horizon west
FJ=(35.36065886,138.72727425);KP=(35.67433083,138.23884461);facts={}
for nm,p,hh in(('fuji',FJ,3769.7),('kitadake',KP,3193.8)):
    D_,a=dist_az(CAM[0],CAM[1],*p);el=float(elev_angle(hh,h0,D_));col=int((a-AZ0)*PPD);top=np.where(~sky[:,col])[0][0]
    facts[nm]=dict(az=round(a,2),el=round(el,2),dist=round(D_),skyline_el=round(float(els[top]),2),skyline_dist=round(float(dist3[top,col])))
facts['cam']=dict(lat=CAM[0],lon=CAM[1],ground=round(gcam,1),eye=EYE,off_e=OFF_E,off_n=OFF_N);facts['pano']=dict(az0=AZ0,az1=AZ1,el0=EL0,el1=EL1,ppd=PPD,w=W,h=Hh,sun_az=SUN_AZ,sun_el=SUN_EL)
facts['skyline']=[round(float(els[np.where(~sky[:,c])[0][0]]),2) for c in range(0,W,PPD)]
json.dump(facts,open(out+'.json','w'),indent=1);print(json.dumps({k:facts[k] for k in('fuji','kitadake','cam')}));print('total',time.time()-t0)
Image.fromarray((tone*255).astype(np.uint8)).save(out+'_tone.png')
