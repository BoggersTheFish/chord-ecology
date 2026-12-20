"""Build an H.264/AAC reel and a six-frame visual atlas from engine replay."""
import json, math, subprocess, sys
from pathlib import Path
from functools import lru_cache
from PIL import Image, ImageDraw, ImageFont

out = Path(sys.argv[1] if len(sys.argv) > 1 else '.')
doc = json.loads((out / 'flagship-timeline.json').read_text())
fps, speed = doc['fps'], doc['secondsPerModel']
W, H = 1280, 720
BG, PANEL, WHITE, MUTED = '#0B1020', '#131C30', '#F0F6FD', '#A8B9D2'
colors = ('#60EAC6','#AAC8FF','#FFD098','#F69BCD','#CFB8FF','#9FEE89')

@lru_cache(None)
def font(size, heavy=False):
    name = 'DejaVuSans-Bold.ttf' if heavy else 'DejaVuSans.ttf'
    return ImageFont.truetype('/usr/share/fonts/truetype/dejavu/'+name,size)

def label(d, x,y,s,size=25,color=WHITE,heavy=False):
    f=font(size,heavy)
    if x + d.textlength(s,font=f) > W-25:
        raise ValueError('Text extends past frame: '+s)
    d.text((x,y),s,font=f,fill=color)

def dot(d,x,y,r,fill,outline=None,width=1):
    d.ellipse((x-r,y-r,x+r,y+r),fill=fill,outline=outline,width=width)

def wheel(d, side, k, cx, cy, radius):
    theta=side['marks'][k]
    angle=lambda a:(cx+radius*math.sin(a),cy-radius*math.cos(a))
    d.ellipse((cx-radius,cy-radius,cx+radius,cy+radius),outline='#547093',width=2)
    for q in range(12):
        a=math.tau*q/12; x,y=angle(a)
        d.line((x,y,x+7*math.sin(a),y-7*math.cos(a)),fill='#7186A8',width=2)
    for e in sorted(side['edges'],key=lambda e:e['w']):
        if e['w'] <= 0: continue
        xy=[angle(theta[e[i]]) for i in ('i','j')]
        shade='#607795' if e['w']>.7 else '#30425F'
        d.line(xy,fill=shade,width=1+min(5,round(e['w']*3)))
    groups=[]
    for i,a in enumerate(theta):
        x,y=angle(a)
        for point in groups:
            if math.dist((x,y),(point[0],point[1]))<18:
                point[2].append(i);break
        else: groups.append([x,y,[i]])
    for x,y,voices in groups:
        for n,i in enumerate(voices):
            dot(d,x,y,8+6*(len(voices)-n-1),colors[i],BG,width=2)
    t=k/fps
    for e in side['events']:
        if 0 <= t-e['t']*speed < .15:
            i=e['voice'];x,y=angle(theta[i])
            dot(d,x,y,20+(t-e['t']*speed)*75,None,colors[i],2)

def trace(d, side, k, x0,y0,w,h):
    f=side['marks']; rows=len(f[0]); span=min(len(f),fps*4)
    start=max(0,k-span+1)
    for n in range(5):
        y=y0+n*h/4
        d.line((x0,y,x0+w,y),fill='#2E4262')
    for voice in range(rows):
        vals=[f[j][voice]%math.tau/math.tau for j in range(start,k+1)]
        for j,(a,b) in enumerate(zip(vals,vals[1:])):
            if abs(a-b)>.5:continue
            q=x0+j*w/(span-1)
            d.line((q,y0+h*(1-a),q+w/(span-1),y0+h*(1-b)),fill=colors[voice],width=3)
    for e in side['events']:
        j=e['t']*speed*fps
        if start<=j<=k:
            x=x0+(j-start)*w/(span-1)
            d.line((x,y0+h+10,x,y0+h+20),fill=colors[e['voice']],width=3)

def frame(shot, k, index):
    im=Image.new('RGB',(W,H),BG); d=ImageDraw.Draw(im)
    title=shot['title']; passname='DISCOVERY' if index<3 else 'LABORATORY'
    label(d,46,25,'CHORD ECOLOGY  /  '+passname,22,'#60EAC6',True)
    label(d,45,63,title,47,WHITE,True)
    label(d,48,130,shot['caption'],23,MUTED)
    sides=shot['sides']
    if len(sides)==1:
        side=sides[0]
        d.rounded_rectangle((44,177,1236,607),radius=23,fill=PANEL)
        wheel(d,side,k,318,392,163)
        label(d,545,213,'PITCH-CLASS TRAILS',22,WHITE,True)
        trace(d,side,k,547,263,620,228)
        label(d,545,536,'Colored ticks = synthesized event onsets',20,MUTED)
    else:
        for i,side in enumerate(sides):
            x=44+608*i; active=i==shot['active']
            d.rounded_rectangle((x,177,x+584,607),radius=23,fill=PANEL,outline='#6DE8C6' if active else '#344461',width=3)
            label(d,x+23,198,('A  ORIGINAL' if i==0 else 'B  REASSIGNED')+('  /  AUDIO' if active else ''),23,colors[0] if active else MUTED,True)
            wheel(d,side,k,x+166,392,103)
            trace(d,side,k,x+304,311,244,151)
        a,b=(s['marks'][k] for s in sides)
        gap=max(abs(math.atan2(math.sin(x-y),math.cos(x-y)))*12/math.tau for x,y in zip(a,b))
        label(d,70,558,'Largest same-voice pitch-class gap',19,MUTED)
        label(d,1030,547,f'{gap:.2f} st',31,WHITE,True)
    label(d,46,637,f'Seed {shot["seed"]}    /    Model time {k/fps/speed:04.1f}',20,MUTED)
    label(d,899,637,'Shared audio gain  ·  Actual engine',18,MUTED)
    total=sum(s['seconds'] for s in doc['timeline'])
    elapsed=sum(s['seconds'] for s in doc['timeline'][:index])+k/fps
    d.rectangle((45,679,1235,685),fill='#2E4262')
    d.rectangle((45,679,45+round(1190*elapsed/total),685),fill='#60EAC6')
    return im

def run():
    timeline=doc['timeline']
    atlas=Image.new('RGB',(W*2,H*3))
    for i,shot in enumerate(timeline):
        atlas.paste(frame(shot,round(shot['seconds']*fps*.78),i),(W*(i%2),H*(i//2)))
    atlas.save(out/'Visual_Atlas.png',optimize=True)
    cmd=['ffmpeg','-nostdin','-y','-loglevel','error','-f','rawvideo','-pixel_format','rgb24','-video_size',f'{W}x{H}','-framerate',str(fps),'-i','pipe:0','-i',str(out/'flagship.wav'),'-c:v','libx264','-preset','veryfast','-crf','18','-pix_fmt','yuv420p','-threads','3','-c:a','aac','-b:a','160k','-movflags','+faststart',str(out/'Chord_Ecology_Championship.mp4')]
    with subprocess.Popen(cmd,stdin=subprocess.PIPE) as ff:
        for i,shot in enumerate(timeline):
            for k in range(shot['seconds']*fps):ff.stdin.write(frame(shot,k,i).tobytes())
        ff.stdin.close()
        if ff.wait():raise RuntimeError('Video encoding failed')
if __name__=='__main__':run()
