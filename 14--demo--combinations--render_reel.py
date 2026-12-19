import json, math, subprocess
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
D=json.loads(Path('score.json').read_text())
W,H=720,900
fps=D['fps']; ns=fps*D['secondsPerPass']
F='/usr/share/fonts/truetype/dejavu/'
def font(s,b=False):
 return ImageFont.truetype(F+('DejaVuSans-Bold.ttf' if b else 'DejaVuSans.ttf'),s)
fonts={k:font(s,b) for k,s,b in [('big',42,1),('section',23,1),('name',21,1),('body',18,0),('small',15,0),('tiny',13,1),('metric',21,1)]}
voices=['#97f1c6','#e9bbfa','#ffcc82','#8fd9ff','#f7b9a6','#b4aff8']
pal=[('#96f0c1','#ffb78a'),('#7ce5fc','#d5afff'),('#ffba75','#f0a6e7'),('#94ccff','#e7df88'),('#a3efb4','#ff9f9c'),('#b7a8fd','#b5d7a8')]
notes=['C','','D','','E','F','','G','','A','','B']
bg='#11131f'; txt='#f3eefc'; soft='#a8afc7'; panel='#1a2031'; line='#394361'
def label(d,x,y,s,k='body',c=txt,anchor=None):d.text((x,y),s,font=fonts[k],fill=c,anchor=anchor)
def box(d,x,y,w,h,fill=panel,outline=None,r=17,stroke=1):
 d.rounded_rectangle((x,y,x+w,y+h),r,fill=fill,outline=outline,width=stroke)
def blend(a,b,f):
 a=a.lstrip('#');b=b.lstrip('#')
 return tuple(round((1-f)*int(a[i:i+2],16)+f*int(b[i:i+2],16)) for i in (0,2,4))
def gap(x,y):return math.acos(max(-1,min(1,math.cos(x-y))))*12/math.tau
def orbit(d,side,t,x,y,accent,kick):
 points=side['frames'][t]['x'];cx=x+151;cy=y+156;R=96
 d.ellipse((cx-R,cy-R,cx+R,cy+R),outline=line,width=2)
 for i,n in enumerate(notes):
  a=i*math.tau/12
  sx,sy=math.sin(a),-math.cos(a)
  d.line((cx+R*sx,cy+R*sy,cx+(R+7)*sx,cy+(R+7)*sy),fill=line,width=2)
  if n:label(d,cx+(R+17)*sx,cy+(R+17)*sy,n,'small',soft,'mm')
 coords=[(cx+(R-12)*math.sin(a),cy-(R-12)*math.cos(a)) for a in points]
 for e in side['edges']:
  colour=blend('#56647f',accent,(1+math.cos(e['lag']))*.4+.10)
  d.line((*coords[e['i']],*coords[e['j']]),fill=colour,width=1+round(3*e['w']))
 for i,(p,q) in enumerate(coords):
  if kick and i==0:
   r=18+6*math.sin((t-29)*.3);d.ellipse((p-r,q-r,p+r,q+r),outline=accent,width=2)
  d.ellipse((p-9,q-9,p+9,q+9),fill=voices[i],outline=bg,width=2)
  label(d,p,q,str(i+1),'tiny',bg,'mm')
def matrix(d,side,t,x,y,accent):
 pts=side['frames'][t]['x'];n=len(pts)
 label(d,x,y,'INTERVAL MATRIX  /  SEMITONES','tiny',soft)
 z=30
 for i,a in enumerate(pts):
  for j,b in enumerate(pts):
   g=gap(a,b);u=x+76+j*(z+3); v=y+28+i*(z+3)
   box(d,u,v,z,z,blend('#262d46',accent,.12+.72*g/6),r=5)
   label(d,u+15,v+15,f'{g:.1f}','tiny',bg if g>2.5 else txt,'mm')
def trajectory(d,side,t,x,y,accent,mode):
 label(d,x,y,'PITCH RIBBONS  /  ONE OCTAVE' if mode=='ribbon' else 'COHERENCE  /  0 TO 1','tiny',soft)
 px=x+4;py=y+27;wid=265;hei=99
 d.rectangle((px,py,px+wid,py+hei),outline=line,width=1)
 for j in (1,2,3):d.line((px,py+hei*j/4,px+wid,py+hei*j/4),fill='#28324b')
 def loc(i,v): return px+i*wid/ns,py+hei*(1-v)
 end=max(1,t)
 if mode=='ribbon':
  for j in range(len(side['frames'][0]['x'])):
   prev=None
   for i in range(end+1):
    q=side['frames'][i]['x'][j]%math.tau/math.tau
    if prev is not None and abs(q-prev)<.48:d.line((*loc(i-1,prev),*loc(i,q)),fill=voices[j],width=2)
    prev=q
 else:
  d.line([loc(i,side['frames'][i]['o']) for i in range(end+1)],fill=accent,width=3)
 d.line((px+t*wid/ns,py,px+t*wid/ns,py+hei),fill=soft,width=1)
def draw(k,t,active):
 sc=D['scenes'][k]; col=pal[k]
 im=Image.new('RGB',(W,H),bg);d=ImageDraw.Draw(im)
 d.rectangle((0,0,W,7),fill=col[active])
 label(d,32,27,'CHORD ECOLOGY     /     COMBINATION REEL','tiny',col[active])
 label(d,688,26,f'0{k+1} / 06','tiny',soft,'ra')
 label(d,31,57,sc['title'],'big',txt)
 label(d,34,119,sc['tag'],'tiny',col[active])
 label(d,34,147,sc['sub'],'body',soft)
 y=195
 for i,side in enumerate(sc['sides']):
  x=31+i*335; on=i==active
  box(d,x,y,322,544,fill=panel,outline=col[i] if on else line,stroke=3 if on else 1)
  box(d,x+15,y+15,33,32,fill=col[i],r=8)
  label(d,x+31,y+31,'AB'[i],'tiny',bg,'mm')
  label(d,x+58,y+20,side['label'],'name')
  label(d,x+59,y+48,'LISTENING' if on else 'SAME MODEL TIME','tiny',col[i] if on else soft)
  orbit(d,side,t,x+10,y+62,col[i],k==4 and i==1 and 29<=t<=42)
  label(d,x+20,y+353,side['spec'],'small',col[i])
  if sc['style']=='matrix':matrix(d,side,t,x+22,y+380,col[i])
  else:trajectory(d,side,t,x+22,y+371,col[i],sc['style'])
 d.line((33,754,687,754),fill=line,width=2)
 same_gap=max(gap(a,b) for a,b in zip(sc['sides'][0]['frames'][t]['x'],sc['sides'][1]['frames'][t]['x']))
 label(d,34,773,f'MODEL TIME {t/fps:04.1f} s','tiny',soft)
 label(d,685,773,f'MAX VOICE GAP   {same_gap:.2f} st','tiny',col[active],'ra')
 for j in range(6):box(d,34+j*110,816,99,5,col[active] if j==k else line,r=2)
 label(d,34,842,'A, THEN B FROM THE SAME START','tiny',soft)
 label(d,685,842,'SEED 2718 / MODEL REPLAY','tiny',soft,'ra')
 return im
if __name__=='__main__':
 # Compact still atlas is useful when the recipient cannot play video.
 atlas=Image.new('RGB',(1440,2700),bg)
 for i in range(6):
  frame=draw(i,round(3.7*fps),1)
  atlas.paste(frame,((i%2)*W,(i//2)*H))
 atlas.save('Chord_Ecology_Combination_Atlas.png')
 cmd=['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}','-r',str(fps),'-i','-','-i','score.wav','-af','volume=8dB','-threads','2','-c:v','libx264','-preset','veryfast','-crf','23','-pix_fmt','yuv420p','-c:a','aac','-b:a','160k','-movflags','+faststart','-shortest','Chord_Ecology_Combination_Reel.mp4']
 p=subprocess.Popen(cmd,stdin=subprocess.PIPE)
 for i in range(6):
  for on in range(2):
   for t in range(ns):p.stdin.write(draw(i,t,on).tobytes())
 p.stdin.close()
 assert p.wait()==0
