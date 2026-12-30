import math,urllib.request,os,sys,time
from concurrent.futures import ThreadPoolExecutor
D=sys.argv[1]
H=(35.6793896,138.2377064);F=(35.3606,138.7274)
def t(la,lo,z):
    n=2**z;return (lo+180)/360*n,(1-math.asinh(math.tan(math.radians(la)))/math.pi)/2*n
def inv(x,y,z):
    n=2**z;return math.degrees(math.atan(math.sinh(math.pi*(1-2*y/n)))),x/n*360-180
def enu(la,lo): return (lo-H[1])*90500,(la-H[0])*110950
jobs=set()
def add(L,z,R,az0=None,az1=None):
    cx,cy=t(*H,z);s=40075016*math.cos(math.radians(35.6))/2**z;r=int(R/s)+2
    for x in range(int(cx)-r,int(cx)+r+1):
        for y in range(int(cy)-r,int(cy)+r+1):
            ok=False
            for i in range(5):
                for j in range(5):
                    e,n=enu(*inv(x+i/4,y+j/4,z));d=math.hypot(e,n);a=math.degrees(math.atan2(e,n))%360
                    if d<R and (az0 is None or az0<=a<=az1 or d<2*s): ok=True
            if ok: jobs.add((L,z,x,y))
add('dem1a_png',17,900); add('dem5a_png',15,6000,80,250); add('dem_png',14,22000,85,235); add('dem_png',12,105000,85,235)
add('std',18,150); add('seamlessphoto',18,150)
print(len(jobs))
def get(j):
    L,z,x,y=j;ext='jpg' if L=='seamlessphoto' else 'png';p=f'{D}/{L}_{z}_{x}_{y}.{ext}'
    if os.path.exists(p): return 1
    for k in range(3):
        try:
            b=urllib.request.urlopen(f'https://cyberjapandata.gsi.go.jp/xyz/{L}/{z}/{x}/{y}.{ext}',timeout=30).read();open(p,'wb').write(b);return 1
        except urllib.error.HTTPError as e:
            if e.code==404: return 0
        except Exception: time.sleep(1)
    return -1
with ThreadPoolExecutor(6) as ex: r=list(ex.map(get,sorted(jobs)))
print({k:r.count(k) for k in(1,0,-1)})
from collections import Counter;print(Counter(f.split('_1')[0] for f in os.listdir(D)))
