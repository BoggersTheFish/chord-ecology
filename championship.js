/* Private championship interface. The submitted engine owns simulation, audio and session state. */
(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const pitchColors = ["#a9f2ce","#ffae9e","#c8abff","#f2db92","#8ed9f0","#fca7d4"];
  const voice = i => String.fromCodePoint(65+i);
  const DT = 1/120;
  const semitones = rad => rad * 12 / (2*Math.PI);
  const short = (a,b) => Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));
  const researchDescriptions = {
    "cluster-orbit":"A search-selected recipe with two tightly linked pairs. Watch whether the pairs keep moving relative to one another.",
    "six-voice-slip":"Two three-voice communities with weaker cross-links. Switch A/B to see whether regrouping the weights preserves the two groups.",
    "rewired-resolution":"Incompatible target intervals. Compare what each arrangement settles toward.",
    "open-drift":"Unequal voice rates sustain relative motion. Look for crossings without expecting a strict beat.",
    "nudge-recovery":"A strongly connected graph. Try the same +1-semitone nudge in the matched A/B comparison."
  };
  const builtIns = [
    ["frustrated","Same chord, different ending","The two networks differ only in where the same link settings are placed. Use A/B."],
    ["splay","The control that should not change","All links have identical settings. Reassigning them leaves A and B unchanged."],
    ["drift","Drift against pull","Voice rates compete with link pull. Try a higher strength in Laboratory."]
  ];

  // ChordHarmony emits fixed 44-byte PCM headers. Copy both
  // payloads unchanged into one WAV so playback needs only one activation.
  function concatenatePcm(a,b) {
    const left=a.wav, right=b.wav, header=44;
    const info=bytes=>new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
    const compatible=bytes=>bytes.length>header && info(bytes).getUint32(40,true)===bytes.length-header;
    if (!compatible(left) || !compatible(right) ||
        !left.subarray(8,40).every((value,i)=>value===right[i+8])) {
      throw new Error("Cannot join incompatible WAV segments.");
    }
    const wav=new Uint8Array(left.length+right.length-header);
    wav.set(left); wav.set(right.subarray(header),left.length);
    const view=info(wav);
    view.setUint32(4,wav.length-8,true);
    view.setUint32(40,wav.length-header,true);
    return wav;
  }

  function mount(controller) {
    const E = window.ChordEngine, X = window.ChampionshipEngine;
    const shell = document.querySelector(".championship");
    if (!shell) return null;
    let points = [], ticks = [], last = -Infinity, lastSignal = -Infinity, previewURL = null;
    const canvas = $("trails"), modes = [...document.querySelectorAll("[data-mode-button]")], pair = $("edge-pair");
    const motionReduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let liveConfig = null, boundary = null, previewTrigger = null;
    const element = (type,text,cls) => {
      const item = document.createElement(type);
      if (text) item.textContent = text;
      if (cls) item.className = cls;
      return item;
    };
    function mode(next, focus = false) {
      const discovery = next === "discovery";
      shell.dataset.mode = next;
      $("discovery").hidden = !discovery;
      $("instrument").hidden = discovery;
      for (const node of modes) {
        if (node.dataset.modeButton === next) node.setAttribute("aria-current","page");
        else node.removeAttribute("aria-current");
      }
      if (focus) $("instrument-title").focus();
      controller.redraw();
    }
    function clearTrails() { points=[]; ticks=[]; last=-Infinity; lastSignal=-Infinity; }
    function stopPreview() {
      const audio = $("rhythm-preview");
      audio.pause();
      if (previewURL) {
        audio.removeAttribute("src");
        URL.revokeObjectURL(previewURL); previewURL=null;
      }
      boundary = null; previewTrigger = null;
      audio.hidden = true;
      $("stop-rhythm").hidden = true;
      $("rhythm-segment").hidden = true;
      $("rhythm-segment").textContent = "";
      $("rhythm-result").textContent = "";
      $("download-rhythm").hidden = true;
      $("download-rhythm").removeAttribute("href");
    }
    function reset(cfg) {
      clearTrails(); stopPreview(); liveConfig = cfg;
      const key = pair.value;
      pair.replaceChildren();
      for (let i=0;i<cfg.n;i++) for (let j=i+1;j<cfg.n;j++) {
        const node = element("option", voice(i)+" → "+voice(j));
        node.value=i+":"+j; pair.append(node);
      }
      if ([...pair.options].some(option=>option.value===key)) pair.value=key;
      updateEdge();
      $("proof").textContent="A is the original. B moves the same strength–interval pairs to different links.";
    }
    function updateEdge() {
      if (!liveConfig || !pair.value) return;
      const [i,j] = pair.value.split(":").map(Number);
      const edge = liveConfig.edges.find(e=>(e.i===i&&e.j===j)||(e.j===i&&e.i===j));
      $("edge-w").value = edge ? String(edge.w) : "1";
      const lag = edge ? semitones(edge.lag*(edge.i===i ? 1 : -1)) : 0;
      $("edge-lag").value = String(((lag+6)%12+12)%12-6);
      $("remove-edge").disabled = !edge || !X;
      $("edge-status").textContent = edge ? "Existing link." : "No link. Apply to add it.";
    }
    function changeLink(remove) {
      try {
        const [i,j] = pair.value.split(":").map(Number);
        const patch = remove ? null : {w:$("edge-w").valueAsNumber,lag:$("edge-lag").valueAsNumber*E.TAU/12};
        controller.editLink(i,j,patch);
        $("edge-status").textContent = "Link "+(remove?"removed":"updated")+". A and B restarted together.";
      } catch(error) { $("edge-status").textContent = error.message; }
    }
    if (!X) for (const button of [pair,$("edge-w"),$("edge-lag"),$("edge-form").querySelector("button")]) button.disabled = true;
    pair.addEventListener("change",()=>{updateEdge(); lastSignal=-Infinity; controller.redraw();});
    $("edge-form").addEventListener("submit",event=>{event.preventDefault();changeLink(false);});
    $("remove-edge").addEventListener("click",()=>changeLink(true));
    for (const node of modes) node.addEventListener("click",()=>mode(node.dataset.modeButton));
    $("start-session").addEventListener("click",()=>{stopPreview();void controller.stageTransport();});

    function addCard(id,label,description,config,buttonText,action) {
      const item = element("article",null,"recipe");
      item.append(element("div",config?"COMPUTATIONAL SEARCH":"BUILT-IN RECIPE","recipe-tag"),element("h3",label),element("p",description));
      if (config) {
        item.append(element("p",config.n+" voices · Seed "+config.seed.toString()));
        const detail=element("details");
        detail.append(element("summary","Exact starting parameters"),element("pre",JSON.stringify(config,null,2)));
        item.append(detail);
      }
      const button=element("button",buttonText,"secondary");
      button.type="button"; button.dataset.combo=id;
      button.addEventListener("click",()=>{action();mode("play",true);});
      item.append(button); $("recipes").append(item);
    }
    for (const record of window.ChampionshipPresets || []) {
      if (!Object.hasOwn(researchDescriptions,record.id)) continue;
      addCard(record.id,record.name,researchDescriptions[record.id],record.config,"Load "+record.name,()=>controller.installConfig(record.config,record.name));
    }
    for (const [id,label,copy] of builtIns) addCard(id,label,copy,null,"Load "+label,()=>document.querySelector('[data-preset="'+id+'"]').click());

    function transport(running,sounding) {
      const active = running || sounding;
      if (active && previewURL) stopPreview();
      $("start-session").textContent = active ? "Pause & mute" : "Start audio & motion";
      $("start-session").setAttribute("aria-pressed",String(active));
      $("stage-state").textContent=(sounding?"Sound on":"Sound off")+" · "+(running?"model running":"model paused");
    }
    function step(previous,cfg,current) {
      if (!X || shell.dataset.mode==="discovery") return;
      // Always use consecutive RK4 steps; a display frame could conceal wraps.
      ticks.push(...X.crossings(previous,current,cfg));
      while (ticks.length && ticks[0].t < current.t-8) ticks.shift();
    }
    function paint(cfg,st,mon) {
      if (shell.dataset.mode==="discovery") return;
      const width = canvas.clientWidth, height = canvas.clientHeight;
      if (!width || !height) return;
      if (st.t>=last+.045) {
        points.push({t:st.t,theta:st.theta.slice()});
        while (points.length > 200 || points[0].t < st.t-8) points.shift();
        last=st.t;
      }
      const scale=Math.min(window.devicePixelRatio||1,2);
      if (canvas.width!==Math.round(width*scale) || canvas.height!==Math.round(height*scale)) {
        canvas.width=Math.round(width*scale); canvas.height=Math.round(height*scale);
      }
      const ctx=canvas.getContext("2d"), left=21, right=width-7, top=9, bottom=height-24;
      ctx.setTransform(scale,0,0,scale,0,0); ctx.clearRect(0,0,width,height);
      const rightTime=Math.max(st.t,8), start=rightTime-8;
      const x=t=>left+(t-start)*(right-left)/8, y=phase=>bottom-E.wrap(phase)*(bottom-top)/E.TAU;
      ctx.font="10px monospace";ctx.fillStyle="#eee6fc";ctx.fillText("12",1,top+5);ctx.fillText("0",7,bottom+3);
      ctx.strokeStyle="#55526a";
      for (const level of [top,(top+bottom)/2,bottom,height-12]) {ctx.beginPath();ctx.moveTo(left,level);ctx.lineTo(right,level);ctx.stroke();}
      ctx.lineWidth=motionReduced.matches?2.2:1.7;
      for (let i=0;i<cfg.n;i++) {
        ctx.beginPath();ctx.strokeStyle=pitchColors[i];let previous=null;
        for (const sample of points) {
          const phase=sample.theta[i], xx=x(sample.t), yy=y(phase);
          if (previous===null || Math.abs(phase-previous)>Math.PI) ctx.moveTo(xx,yy);
          else ctx.lineTo(xx,yy);
          previous=phase;
        }
        ctx.stroke();
        ctx.fillStyle=pitchColors[i];ctx.beginPath();ctx.arc(x(st.t),y(st.theta[i]),2.6,0,E.TAU);ctx.fill();
      }
      ctx.fillStyle="#ffc176";
      for (const event of ticks) ctx.fillRect(x(event.t),height-18,2,12);
      if (X && st.t>=lastSignal+.2) {
        const number=ticks.length;
        const latest=ticks.at(-1);
        $("pulse-label").textContent=number
          ? mon+": "+number+" connected-pair crossings in view. Latest: "+voice(latest.i)+"–"+voice(latest.j)+" near model "+latest.t.toFixed(2)+"."
          : mon+": no connected-pair crossings in view. Marks represent pitch-class unisons, not audio beats.";
        const [i,j] = pair.value.split(":").map(Number);
        const link = X.signals(st,cfg).edges.find(e=>(e.i===i&&e.j===j)||(e.i===j&&e.j===i));
        $("edge-live").textContent = link
          ? mon+" live link: interval "+(link.i===i?link.intervalSemitones:(12-link.intervalSemitones)%12).toFixed(2)
            +" st; residual "+(link.errorSemitones*(link.i===i?1:-1)).toFixed(2)
            +" st; pull to "+voice(i)+" "+(link.torque*(link.i===i?1:-1)).toFixed(3)+" rad per model unit."
          : mon+" has no active edge in this slot.";
        lastSignal=st.t;
      }
    }
    function buildFrames(cfg,current,seconds) {
      const frames=[{t:0,theta:current.theta.slice()}];
      for (let i=0;i<seconds/DT;i++) frames.push(E.step(frames.at(-1),cfg,DT));
      return frames;
    }
    function distance(theta) {
      const result=[];
      for(let i=0;i<theta.length;i++) for(let j=i+1;j<theta.length;j++) result.push(semitones(short(theta[i],theta[j])));
      return Math.min(...result);
    }
    $("run-proof").addEventListener("click",()=>{
      const {aConfig,bConfig}=controller.snapshot();
      const initial=E.createState(aConfig), a=buildFrames(aConfig,initial,8).at(-1), b=buildFrames(bConfig,initial,8).at(-1);
      const max=Math.max(...a.theta.map((p,i)=>semitones(short(p,b.theta[i]))));
      $("proof").textContent="Same starting pitches. After 8 model units: closest pair in A "+distance(a.theta).toFixed(2)+" st, in B "+distance(b.theta).toFixed(2)+" st. Largest A/B difference for the same voice: "+max.toFixed(2)+" st. No change to the live run.";
    });
    const rhythm = $("listen-rhythm"), wiring = $("hear-wiring"), preview = $("rhythm-preview");
    const fixture = window.ChampionshipPresets?.find(entry=>entry.id==="six-voice-slip");
    rhythm.disabled = !window.ChordHarmony;
    wiring.disabled = !window.ChordHarmony || !fixture;
    function updateSegment() {
      if (boundary === null) return;
      const caption = $("rhythm-segment");
      const label = preview.ended ? "Finished · A then B"
        : preview.currentTime < boundary ? "1 of 2 · A · Original wiring"
        : "2 of 2 · B · Reassigned wiring";
      if (caption.textContent !== label) caption.textContent = label;
    }
    for (const event of ["timeupdate","ended","seeking","play"]) preview.addEventListener(event,updateSegment);
    $("stop-rhythm").addEventListener("click",()=>{
      const launcher = previewTrigger;
      stopPreview();
      launcher?.focus();
    });
    function showPreview(wav, gain, filename, message, launcher, split = null) {
      boundary = split; previewTrigger = launcher;
      const url = URL.createObjectURL(new Blob([wav],{type:"audio/wav"}));
      previewURL = url;
      preview.src = url; preview.volume = gain; preview.hidden = false;
      $("stop-rhythm").hidden = false;
      $("download-rhythm").href = url; $("download-rhythm").download = filename; $("download-rhythm").hidden = false;
      $("rhythm-result").textContent = message;
      $("rhythm-segment").hidden = split === null;
      if (split !== null) {
        $("rhythm-segment").textContent = "1 of 2 · A · Original wiring";
      }
      preview.play().catch(()=>{
        if (previewURL === url) $("rhythm-result").textContent += " Tap the audio player’s play control to hear it.";
      });
    }
    wiring.addEventListener("click",()=>{
      try {
        stopPreview(); controller.stopStage();
        const {config,shuffleSeed} = fixture, initial = E.createState(config);
        const control = E.shuffleConfig(config,shuffleSeed);
        const options = {rootMidi:50,secondsPerModel:.46};
        const a = window.ChordHarmony.render(buildFrames(config,initial,24),options);
        const b = window.ChordHarmony.render(buildFrames(control,initial,24),options);
        const ticksIn = result => result.events.filter(event=>event.kind==="tick").length;
        showPreview(concatenatePcm(a,b),.46,"chord-ecology-six-voice-slip-ab.wav",
          "Six-Voice Slip · identical starting pitches and synth. A: "+ticksIn(a)+" relative ticks; B: "+ticksIn(b)+
          " relative ticks in the same 24 model units. Only the assignment of link settings changes.",
          wiring,a.seconds);
      } catch(error) { $("rhythm-result").textContent = error.message; }
    });
    rhythm.addEventListener("click",()=>{
      try {
        stopPreview(); controller.stopStage();
        const {aConfig,bConfig,aState,bState,monitor,tonic,volume}=controller.snapshot();
        const fromA=monitor==="A", st=fromA?aState:bState;
        const rendered=window.ChordHarmony.render(buildFrames(fromA?aConfig:bConfig,st,18),{rootMidi:tonic,secondsPerModel:.46});
        showPreview(rendered.wav,Math.min(volume,.5),"chord-ecology-rhythm.wav",
          monitor+" from model "+st.t.toFixed(2)+": "+rendered.events.length+
          " sonified threshold events. Rhythm timing follows phase crossings; instruments and thresholds are designed.",rhythm);
      } catch(error) { $("rhythm-result").textContent = error.message; }
    });
    document.addEventListener("visibilitychange",()=>{if(document.hidden) stopPreview();});
    window.addEventListener("pagehide",stopPreview);
    for (const id of ["monitorA","monitorB","nudge"]) $(id).addEventListener("click",stopPreview);
    return {transport,reset,step,paint,clearTrails};
  }
  window.ChampionshipUI = Object.freeze({mount});
})();
