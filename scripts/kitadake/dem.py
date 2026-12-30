import math,os,glob,numpy as np
from PIL import Image
D=os.environ.get('KITADAKE_TILES','tiles')   # folder of downloaded GSI tiles (see fetch.py)
HUT=(35.6793896,138.2377064)
def t(la,lo,z):
    n=2.0**z;la=np.asarray(la,float);lo=np.asarray(lo,float)
    return (lo+180)/360*n*256,(1-np.arcsinh(np.tan(np.radians(la)))/math.pi)/2*n*256
class Mos:
    def __init__(s,L,z):
        fs=[tuple(map(int,os.path.basename(f)[:-4].split('_')[-2:])) for f in glob.glob(f'{D}/{L}_{z}_*.png')]
        s.z=z;s.x0=min(f[0] for f in fs);s.y0=min(f[1] for f in fs);x1=max(f[0] for f in fs);y1=max(f[1] for f in fs)
        s.a=np.full(((y1-s.y0+1)*256,(x1-s.x0+1)*256),np.nan,np.float32)
        for x,y in fs:
            p=np.asarray(Image.open(f'{D}/{L}_{z}_{x}_{y}.png').convert('RGB')).astype(np.int64)
            v=p[...,0]*65536+p[...,1]*256+p[...,2]
            h=np.where(v==2**23,np.nan,np.where(v>2**23,v-2**24,v)*0.01)
            s.a[(y-s.y0)*256:(y-s.y0+1)*256,(x-s.x0)*256:(x-s.x0+1)*256]=h
    def at(s,la,lo):
        X,Y=t(la,lo,s.z);X=X-s.x0*256-.5;Y=Y-s.y0*256-.5
        H,W=s.a.shape;ok=(X>=0)&(Y>=0)&(X<W-1)&(Y<H-1)
        i=np.clip(X,0,W-2).astype(int);j=np.clip(Y,0,H-2).astype(int);fx=np.clip(X-i,0,1);fy=np.clip(Y-j,0,1)
        v=(s.a[j,i]*(1-fx)+s.a[j,i+1]*fx)*(1-fy)+(s.a[j+1,i]*(1-fx)+s.a[j+1,i+1]*fx)*fy
        return np.where(ok,v,np.nan)
_m=None
def mos():
    global _m
    if _m is None: _m=[Mos('dem1a_png',17),Mos('dem5a_png',15),Mos('dem_png',14),Mos('dem_png',12)]
    return _m
def height(la,lo,start=0):
    v=np.full(np.broadcast(la,lo).shape,np.nan)
    for m in mos()[start:]:
        b=np.isnan(v)
        if not b.any(): break
        v=np.where(b,m.at(la,lo),v)
    return v
A=6378137.0;F=1/298.257222101;E2=F*(2-F)
def ecef(la,lo,h):
    la=np.radians(la);lo=np.radians(lo);N=A/np.sqrt(1-E2*np.sin(la)**2)
    return np.stack([(N+h)*np.cos(la)*np.cos(lo),(N+h)*np.cos(la)*np.sin(lo),(N*(1-E2)+h)*np.sin(la)],-1)
def dest(la0,lo0,az,d):
    # Vincenty direct
    f=F;a=A;b=a*(1-f);az=np.radians(az);U1=math.atan((1-f)*math.tan(math.radians(la0)))
    s1=np.arctan2(math.tan(U1),np.cos(az));sa=math.cos(U1)*np.sin(az);c2=1-sa**2;u2=c2*(a*a-b*b)/(b*b)
    AA=1+u2/16384*(4096+u2*(-768+u2*(320-175*u2)));B=u2/1024*(256+u2*(-128+u2*(74-47*u2)))
    s=d/(b*AA)
    for _ in range(4):
        cm=np.cos(2*s1+s);ds=B*np.sin(s)*(cm+B/4*(np.cos(s)*(2*cm**2-1)));s=d/(b*AA)+ds
    cm=np.cos(2*s1+s)
    la=np.arctan2(math.sin(U1)*np.cos(s)+math.cos(U1)*np.sin(s)*np.cos(az),(1-f)*np.sqrt(sa**2+(math.sin(U1)*np.sin(s)-math.cos(U1)*np.cos(s)*np.cos(az))**2))
    lam=np.arctan2(np.sin(s)*np.sin(az),math.cos(U1)*np.cos(s)-math.sin(U1)*np.sin(s)*np.cos(az))
    C=f/16*c2*(4+f*(4-3*c2));L=lam-(1-C)*f*sa*(s+C*np.sin(s)*(cm+C*np.cos(s)*(2*cm**2-1)))
    return np.degrees(la),lo0+np.degrees(L)
def dist_az(la0,lo0,la,lo):
    # iterate direct solution (Newton in local coords)
    d=np.hypot((lo-lo0)*90500,(la-la0)*110950);az=np.degrees(np.arctan2((lo-lo0)*90500,(la-la0)*110950))%360
    for _ in range(12):
        a,o=dest(la0,lo0,az,d);e=(lo-o)*math.cos(math.radians(la))*111320;n=(la-a)*110950
        r=math.radians(az);d+=e*math.sin(r)+n*math.cos(r);az+=math.degrees((e*math.cos(r)-n*math.sin(r))/d)
    return float(d),float(az)
K=0.13
def elev_angle(h,h0,d): # curvature+refraction
    R=6371000.; return np.degrees(np.arctan2(h-h0-(1-K)*d*d/(2*R),d))
