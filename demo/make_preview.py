"""Build the listening guide from the shared engine and rendered demo."""
from PIL import Image, ImageDraw, ImageFont
import json, math, subprocess
from pathlib import Path
P=Path(__file__).resolve().parent
data=json.loads(subprocess.check_output(['node',str(P/'trajectory.cjs')]))
font='/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
fonts={i:ImageFont.truetype(font,i) for i in (16,20,26,34,44)}
colors=['#8bf0c2','#caa5ff','#ffce80','#7cbcf8']
labels=['01  LOCK','02  SPLAY','03  DRIFT']
cmd=['ffmpeg','-v','error','-y','-f','rawvideo','-pixel_format','rgb24','-video_size','640x720','-framerate','24','-i','-','-i',str(P/'Chord_Ecology_26s.wav'),'-c:v','libx264','-preset','veryfast','-crf','23','-pix_fmt','yuv420p','-c:a','aac','-b:a','128k','-movflags','+faststart','-shortest',str(P/'Chord_Ecology_preview.mp4')]
proc=subprocess.Popen(cmd,stdin=subprocess.PIPE)
for f in range(624):
 t=f/24; section=min(2,int(t//9)); n=min(191,f-section*216)
 d=data[section]; frame=d['frames'][n]
 im=Image.new('RGB',(640,720),'#111220'); dr=ImageDraw.Draw(im)
 dr.text((38,28),'CHORD ECOLOGY',font=fonts[44],fill='#f3edf9')
 dr.text((39,91),'A graph you can hear',font=fonts[26],fill='#b5aec9')
 dr.rounded_rectangle((40,139,600,611),radius=28,fill='#1a1a2e',outline='#35344d',width=2)
 dr.text((63,162),labels[section],font=fonts[34],fill=colors[section])
 x,y,rad=320,386,151
 dr.ellipse((x-rad,y-rad,x+rad,y+rad),outline='#55526b',width=2)
 for i,name in enumerate(['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B']):
  a=math.tau*i/12
  dr.text((x+(rad+24)*math.sin(a),y-(rad+24)*math.cos(a)),name,font=fonts[16],anchor='mm',fill='#a9a5bf')
 pts=[(x+(rad-14)*math.sin(v),y-(rad-14)*math.cos(v)) for v in frame['theta']]
 for e in d['edges']:
  dr.line([pts[e['i']],pts[e['j']]],fill='#767194',width=max(1,round(1+e['w'])))
 for i,(a,b) in enumerate(pts):
  dr.ellipse((a-10,b-10,a+10,b+10),fill=colors[i],outline='#191b27',width=2)
 dr.text((63,572),f"Coherence {frame['order']:.2f}",font=fonts[20],fill='#e7e0f4')
 dr.text((575,572),f'{t:04.1f}s',font=fonts[20],anchor='ra',fill='#a9a5bf')
 dr.text((40,641),'Pitch = position around the circle',font=fonts[20],fill='#e7e0f4')
 dr.text((40,674),'The same equations generate the graph and sound.',font=fonts[16],fill='#b5aec9')
 proc.stdin.write(im.tobytes())
proc.stdin.close()
if proc.wait(): raise SystemExit('Preview encode failed')
