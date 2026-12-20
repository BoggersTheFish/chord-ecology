const fs=require('node:fs'),E=require('./engine.js');
const p=JSON.parse(fs.readFileSync('presets.json'));
const evidence=JSON.parse(fs.readFileSync('replay-metrics.json'));
const labels={
'cluster-orbit': {
 summary:'Two pairs keep their own shape as the distance between pairs opens and closes.',
 comparison:'Shuffling the same strengths and preferred intervals weakens this specific pairing.',
 limitations:'A numerical return of the relative notes, not a proof of a periodic orbit.',
},
'six-voice-slip':{
 summary:'Two groups of three move past one another while the notes inside each group stay close.',
 comparison:'Reassignment loosens those same groups and removes this clear short-window return.',
 limitations:'Groups were built into the starting graph; this is retention, not discovery of a partition.',
},
'rewired-resolution':{
 summary:'Start both runs from exactly the same notes. Redistribute the same preferences and hear a different final chord.',
 comparison:'A/B changes only which labeled edge gets each paired strength and preferred interval.',
 limitations:'An effect in one selected configuration, not a claim that rewiring always makes a better chord.',
},
'open-drift':{
 summary:'Relative notes keep moving, without a close return over the short window tested.',
 comparison:'Contrast with Cluster Orbit: both move, but only one has a clean short-window return here.',
 limitations:'No close return was found among sampled lags; this does not establish aperiodicity or chaos.',
},
'nudge-recover':{
 summary:'At model time 8, move one note up a semitone and compare with the unnudged twin.',
 comparison:'The relative notes return to the original shape with coupling on. With coupling off the nudge stays.',
 limitations:'Recovery is in relative pitches for these kicks, not in the absolute chord rotation or for arbitrary disturbances.',
}};
const simple={
 'cluster-orbit':m=>({subgroupRmsRad:m.variants.nominal.late.internal,shuffledSubgroupRmsRad:m.variants.shuffled.late.internal,returnLag:m.variants.nominal.late.period,returnErrorRad:m.variants.nominal.late.gap,pairRms8Rad:m.metrics.matching.rms8}),
 'six-voice-slip':m=>({subgroupRmsRad:m.variants.nominal.late.internal,shuffledSubgroupRmsRad:m.variants.shuffled.late.internal,returnLag:m.variants.nominal.late.period,returnErrorRad:m.variants.nominal.late.gap,shuffledBestReturnErrorRad:m.variants.shuffled.late.gap}),
 'rewired-resolution':m=>({pairRms8Rad:m.metrics.matching.rms8,pairPeak8Rad:m.metrics.matching.max8,nominalRelativeSpeedRadPerUnit:m.variants.nominal.late.speed,shuffledRelativeSpeedRadPerUnit:m.variants.shuffled.late.speed}),
 'open-drift':m=>({relativeSpeedRadPerUnit:m.variants.nominal.late.speed,bestTestedReturnErrorRad:m.variants.nominal.late.gap}),
 'nudge-recover':m=>({sampleImmediatelyFollowingKickRmsRad:m.metrics.kicks.immediateAfter,gap4RmsRad:m.metrics.kicks.after4,uncoupledGap4RmsRad:m.metrics.uncoupledKicks.after4,stressCount:m.metrics.robustKick.length,worstStressGap4Rad:Math.max(...m.metrics.robustKick.map(a=>a.gap4))}),
};
const data=p.map(({id,name,config,seed,shuffleSeed,kick})=>({id,label:name,...labels[id],config,comparisonConfig:E.shuffleConfig(config,shuffleSeed),seed,shuffleSeed,kick,metrics:simple[id](evidence.find(x=>x.id===id))}));
fs.writeFileSync('observatory-presets.json',JSON.stringify(data,null,2)+'\n');
