"""Animate the exact states used by the paired renderer."""
import math, json, subprocess
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
P=Path.cwd()
with (P/'matched.json').open() as f: data=json.load(f)
W,H,FPS=720,864,24
fontroot=Path('/usr/share/fonts/truetype/dejavu')
def font(size,bold=False,mono=False):
    family='DejaVuSansMono' if mono else 'DejaVuSans'
    return ImageFont.truetype(str(fontroot/(family+('-Bold' if bold else '')+'.ttf')),size)
fonts = {k:font(*v) for k,v in {
   'logo':(22,True,True),'title':(46,True),'body':(20,), 'bodyBold':(20,True),
   'small':(16,), 'label':(14,True,True), 'tiny':(13,True,True),
   'number':(24,True,True), 'wheel':(15,), 'node':(12,True),
}.items()}
bg='#10111e'; card='#181b2c'; matte='#24283d'; dim='#34405b'
ink='#f0edf7'; secondary='#c9c7dc'; muted='#9999b5'
tone=['#98f3bf','#cbb4ff']; voices=['#92ede7','#f8e497','#e6a7f8','#ffaea7']
pitch=['C','','D','','E','F','','G','','A','','B']
edge_colors=['#6295a5','#648d9f','#8197c4','#8f8fc3','#ad82ae','#a97b9f',
             '#bf8997','#b28a70','#a99465','#8e9a67','#6ea98d','#61a996']
def put(dr,xy,value,style,color=ink,anchor=None):
   dr.text(xy,value,font=fonts[style],fill=color,anchor=anchor)
def box(dr,rect,fill,outline=None,radius=16,w=1):
   dr.rounded_rectangle(rect,radius=radius,fill=fill,outline=outline,width=w)
def wheel(dr, network, frame, on, final):
   x0=31+network*334; x1=x0+324
   left=network==0
   clr=tone[network]
   box(dr,(x0,284,x1,661),card,clr if on else dim,18,2 if on else 1)
   marker='A' if left else 'B'
   box(dr,(x0+16,300,x0+51,335),clr, radius=9)
   put(dr,(x0+33.5,317.5),marker,'bodyBold',bg,'mm')
   put(dr,(x0+63,307),'Original assignment' if left else 'Shuffled assignment','bodyBold')
   put(dr,(x0+63,332),'LISTENING' if on else ('SAME MODEL TIME' if final else 'RUNNING IN PARALLEL'), 'tiny', clr if on else muted)
   cx,cy,r=x0+162,491,112
   dr.ellipse((cx-r,cy-r,cx+r,cy+r),outline=dim,width=2)
   for j,name in enumerate(pitch):
       angle=j*math.tau/12; ss,cc=math.sin(angle),math.cos(angle)
       dr.line((cx+r*ss,cy-r*cc,cx+(r+6)*ss,cy-(r+6)*cc),
               fill=secondary if name else dim,width=1)
       if name:
           put(dr,(cx+(r+17)*ss,cy-(r+17)*cc),name,'wheel',muted,'mm')
   xy=[(cx+(r-13)*math.sin(theta),cy-(r-13)*math.cos(theta)) for theta in frame['theta']]
   for edge in data['edges'][network]:
       w,lag=edge['w'],edge['lag']
       c=edge_colors[round(12*lag/math.tau)%12]
       dr.line((xy[edge['i']],xy[edge['j']]),fill=c,width=1+round(3*w))
   for i,(a,b) in enumerate(xy):
       dr.ellipse((a-12,b-12,a+12,b+12),fill=voices[i],outline=bg,width=2)
       put(dr,(a,b),str(i+1),'node',bg,'mm')
   dr.line((x0+16,623,x1-16,623),fill=dim,width=1)
   put(dr,(x0+16,634),'COHERENCE','tiny',muted)
   put(dr,(x1-16,643),f"{frame['order']:.2f}",'number',clr,'rm')
def draw(index):
   s=index/FPS
   final=s>=16
   selected=0 if s<8 else 1 if s<16 else None
   at=min(192,index if s<8 else index-8*FPS if s<16 else 192)
   im=Image.new('RGB',(W,H),bg); dr=ImageDraw.Draw(im)
   put(dr,(31,28),'CHORD ECOLOGY  /  MATCHED A/B','logo',tone[0])
   put(dr,(31,65),'Same starting chord.', 'title')
   put(dr,(31,117),'Link settings reshuffled.', 'title')
   put(dr,(32,186),'Only the assignment of strengths and preferred intervals changes.','small',secondary)
   put(dr,(32,211),'Same voices, starting pitches, graph, and sound design.','small',muted)
   put(dr,(31,256),f'MODEL PROGRESSION  {at/FPS:0.2f} s','label', secondary)
   put(dr,(689,256),'FRUSTRATE  /  SEED 2718','label',muted,'rt')
   for network in (0,1): wheel(dr,network,data['frames'][network][at],selected==network,final)
   box(dr,(31,686,689,788),matte,radius=15)
   if selected is None:
       put(dr,(48,704),'IDENTICAL START  →  DIFFERENT INTERVALS','label',tone[0])
       put(dr,(48,733),'At 8 s, one voice differs by 4.69 semitones.','bodyBold')
       put(dr,(48,760),'Try Frustrate → sound + motion → A/B.','small',secondary)
   else:
       put(dr,(48,704),('NOW PLAYING  A' if selected==0 else 'NOW PLAYING  B  ·  SAME START'), 'label',tone[selected])
       put(dr,(48,733),('As it plays, watch both chords move.' if selected==0 else 'Same start. Listen for the new intervals.'),'bodyBold')
       put(dr,(48,760),'Line thickness: strength   ·   Colour: preferred interval','small',secondary)
   put(dr,(31,817),'12 SEMITONES = 1 TURN', 'tiny',muted)
   put(dr,(689,817),'OFFLINE INSTRUMENT  /  FREESTYLE', 'tiny',muted,'rt')
   return im
def main():
   output=P/'Chord_Ecology_Matched_AB.mp4'
   ff=['ffmpeg','-v','error','-y','-f','rawvideo','-pixel_format','rgb24','-video_size',f'{W}x{H}',
       '-framerate',str(FPS),'-i','-','-i',str(P/'paired.wav'),'-c:v','libx264','-threads','2',
       '-preset','veryfast','-crf','21','-pix_fmt','yuv420p','-af','volume=8dB','-c:a','aac','-b:a','160k',
       '-movflags','+faststart','-shortest',str(output)]
   with subprocess.Popen(ff,stdin=subprocess.PIPE) as proc:
       for i in range(19*FPS): proc.stdin.write(draw(i).tobytes())
       proc.stdin.close()
       if proc.wait(): raise RuntimeError('encode failed')
if __name__=='__main__': main()
