# Prepare the floating-city texture from the night photo of Central (Alexkom000, CC BY 4.0):
# paint out the aircraft light trail, take the photo's own sky brightness away so the sky is black,
# crop to the skyline band down to the waterline, and store a soft "how solid" envelope in alpha.
import numpy as np, cv2
from PIL import Image
from scipy import ndimage as ndi
import sys
SRC=sys.argv[1] if len(sys.argv)>1 else 'hk-full.jpg'; OUT=sys.argv[2] if len(sys.argv)>2 else 'hk-float.webp'
im=cv2.imread(SRC); H,W=im.shape[:2]
# 1. the trail and the aircraft's lights: anything in the open sky that stands out from its surroundings
g=cv2.cvtColor(im,cv2.COLOR_BGR2GRAY)
diff=cv2.subtract(g,cv2.medianBlur(g,75))
m=np.zeros((H,W),np.uint8)
roi=(slice(250,1150),slice(200,3600))
m[roi]=(diff[roi]>4).astype(np.uint8)*255
m[642:1150,1040:1360]=0                                   # the spire of the tallest tower is not a trail
m[840:1150,200:1040]=0; m[980:1150,1360:3600]=0           # nor are the tops of the towers under it
m=cv2.dilate(m,np.ones((19,19),np.uint8))
im=cv2.inpaint(im,m,7,cv2.INPAINT_TELEA)
a=im[:,:,::-1].astype(np.float32)
# 2. sky floor: the darkest sky colour, taken well above the skyline on the right
floor=np.median(a[200:500,3600:5600].reshape(-1,3),axis=0); print('floor',floor)
y0,y1=540,2866
c=a[y0:y1]
lum=c@np.array([0.299,0.587,0.114],np.float32)
flum=float(floor@np.array([0.299,0.587,0.114]))
# the photo's sky (and a little more: the haze near the towers) is taken away, so the picture can be laid over
# any dark background as light; the edges fade out so no frame shows
rgb=np.clip((c-floor*1.22),0,255)*1.16
h,w=rgb.shape[:2]
sm=lambda t: np.clip(t,0,1)**2*(3-2*np.clip(t,0,1))
fy=sm(np.arange(h)/170)*sm((h-np.arange(h))/22)
fx=sm(np.arange(w)/340)*sm((w-np.arange(w))/340)
rgb=np.clip(rgb*fy[:,None,None]*fx[None,:,None],0,255).astype(np.uint8)
# the one magenta sign (the spire lights) is pulled to a warm white: the site's palette has no pink or purple
f=rgb.astype(np.float32); mag=np.clip((np.minimum(f[:,:,0],f[:,:,2])-f[:,:,1]-18)/50,0,1)[:,:,None]
l=f.max(axis=2,keepdims=True)
rgb=np.clip(f*(1-mag)+l*np.array([1.0,0.86,0.66],np.float32)*mag,0,255).astype(np.uint8)
print('aspect h/w',h/w)
im2=Image.fromarray(rgb).resize((4096,2048),Image.LANCZOS)      # power-of-two, so the page can use mip-maps; the page knows the true shape
print(im2.size)
im2.save(OUT,quality=88,method=6)
im2.resize((1600,620)).save('cut2-preview.jpg',quality=85)
