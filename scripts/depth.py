import glob,os,numpy as np,scipy.sparse as sp,scipy.sparse.linalg as la
from scipy.ndimage import gaussian_filter
from PIL import Image
from concurrent.futures import ProcessPoolExecutor
def go(f):
    im=Image.open(f).split()[3]; s=176/max(im.size); im=im.resize([max(8,round(v*s)) for v in im.size],Image.LANCZOS)
    m=np.pad(np.array(im)>120,1); idx=-np.ones(m.shape,int); idx[m]=np.arange(m.sum()); n=m.sum()
    ys,xs=np.where(m); r=[np.arange(n)];c=[np.arange(n)];v=[np.full(n,4.)]
    for dy,dx in((0,1),(0,-1),(1,0),(-1,0)):
        j=idx[ys+dy,xs+dx]; k=j>=0; r.append(np.arange(n)[k]);c.append(j[k]);v.append(np.full(k.sum(),-1.))
    A=sp.csc_matrix((np.concatenate(v),(np.concatenate(r),np.concatenate(c))),(n,n))
    h=np.zeros(m.shape); u=la.spsolve(A,np.ones(n)); e=.12*u.max(); h[m]=np.sqrt(u+e)-np.sqrt(e)      # superficie gonfiata dal profilo
    cap=0.17*m.shape[1]; h=cap*np.tanh(h*.95/cap)                     # larghezza massima realistica del piede
    h=np.where(m,gaussian_filter(h,1.6)*np.clip(h/(.02*m.shape[1]),0,1),0)[1:-1,1:-1]
    Image.fromarray(np.clip(h/(0.2*m.shape[1])*255,0,255).astype('uint8')).save('public/depth/'+os.path.basename(f),lossless=True,method=6)
with ProcessPoolExecutor(3) as e: list(e.map(go,sorted(glob.glob('public/cutouts/*.webp'))))
