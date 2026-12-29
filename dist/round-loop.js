'use strict';

// Align labels with decoded frames, including after seeks and loops.
(()=>{
 const root=document.getElementById('ww-demo'),video=root.querySelector('video')
 // Fall back to the written explanation if the media fails.
 video.addEventListener('error', () => {root.hidden=true})
 const get=s=>root.querySelector('.ww-'+s)
 const lock='<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 1 1 8 0v3"/>'
 const learn='<path d="M3 16l6-6 4 4 8-9m-6 0h6v6"/>'
 function icon(path){return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+path+'</svg>'}
 const state=(kind,label)=>'<span data-kind="'+kind+'">'+(kind==='lock'?icon(lock):kind==='text'?'':icon(learn))+label+'</span>'
 const label=text=>state('text',text)
 const test=label('Winter Wind  ·  60 Hz')
 const initial=label('Before fine-tuning')
 const model=state('learn','Fine-tuning WM')+state('lock','Actor frozen')
 const frozen=state('lock','Updated WM frozen')
 const forward=state('lock','WM frozen')+label('Round 00 actions')
 const actor=state('lock','WM frozen')+state('update','Updating Actor')
 const compare=state('lock','WM frozen')+label('Recorded actions')
 const trials=label('Hardware  ·  F1 over 60 s')
 // The two simulation stages precede a single closed-loop identification pass.
 const teacher=label('Simulation  ·  Teacher training')
 const student=label('Rapid Motor Adaptation (RMA)  ·  Kumar et al., 2021')
 const identify=label('First hardware pass  ·  Streaming inference at 60 Hz')
 const warm=label('Before fine-tuning')
 // Carry the same schematic code from the first performance into the E5 comparison.
 const fixed=state('lock','Fixed z')+'<svg aria-hidden="true" viewBox="0 0 81 44" style="width:1.9em;margin-left:-.6em;stroke:currentColor;stroke-width:3.6;stroke-linecap:round"><path d="M3 19v6M8 4v36M13 15v14M18 8v28M23 11v22M28 6v32M33 4v36M38 4v36M43 10v24M48 3v38M53 4v36M58 7v30M63 6v32M68 16v12M73 4v36M78 2v40"/></svg>'
 // Narration follows themes. The status and score labels follow the footage.
 const roundStart=39
 const captions=[
   [0,'Some physical settings are known only in simulation.'],
   [7.15,'The Actor and world model share the same physics code, z.'],
   [14,'The student learns to infer z from recent commands and feedback.'],
   [27,'After one pass on hardware, both networks use the average z.'],
   [roundStart,'Can the world model spot a missed note?'],
   [roundStart+6.3,'Recorded motion and MIDI teach the model to predict the miss.'],
   [roundStart+15.6,'Gradients through the frozen model guide the Actor’s update.'],
   [roundStart+23.46,'The updated Actor lowers its thumb earlier to play E5.']
 ].reverse()

 const transfer=[
   [0,0,label('Sim to real')],
   [4.24,0,teacher],
   [14,0,label('Transfer to hardware')],
   [18,0,student],
   [23.85,0,state('lock','Actor & WM frozen')+state('learn','Training the module')],
   [27,1,identify],
   [30.8,1,label('60 seconds  ·  3,600 estimates')],
   [33.3,1,warm]
 ]
 const rounds=[
   [0,1,test,'Round 00'],
   [2.06,1,test,'Round 00','','start'],
   [3.3,2,initial,'Initial WM','Hardware|E5 missed|warn'],
   [4.83,2,initial,'Initial WM|P(E5) >99%|warn','Hardware|E5 missed|warn'],
   [6.3,2,model,'Initial WM','Updated WM','','Same starting state and commands'],
   [8.98,2,model,'Initial WM|P(E5) >99%|warn','Updated WM|P(E5) 10%','','On hardware  ·  E5 missed'],
   [10.73,3,frozen,'Updated WM'],
   [11.63,3,forward,'Updated WM|16-step rollout'],
   [15.6,3,forward,'Updated WM|P(E5) 10%|warn'],
   [17.1,3,actor,'Updated WM|BPTT|gold'],
   [21.1,3,compare,'Updated WM|Same start'],
   [23.46,3,compare,'Updated WM|100 ms before E5'],
   [24.6,3,compare,'Updated WM'],
   [26,3,compare,'Updated WM|P(E5)'],
   [27.34,1,trials,'Round 00|F1 80.5%|plain','Round 05|F1 87.0%'],
   [29.86,1,trials,'Round 00|F1 80.5%|plain','Round 05|F1 87.0%','end']
 ]
 const cues=[
   ...transfer,
   ...rounds.map(([time,...cue])=>[roundStart+time,...cue])
 ].reverse()

 let prev,prevCaption
 function draw(t){
  const caption=captions.find(c=>c[0]<=t)||captions.at(-1)
  if(caption!==prevCaption){
   get('caption').textContent=caption[1]
   prevCaption=caption
  }
  const row=cues.find(r=>r[0]<=t)||cues.at(-1)
  if(prev===row)return
  prev=row
  const [,step,status,left,right,mark,notice]=row
  root.dataset.focus=row[0]<roundStart?'identify':status===model?'fit':status===frozen?'handoff':step===3?'rollout':'off'
  root.dataset.reference=status===compare?'yes':'no'
  root.dataset.dual=right?'yes':'no';root.dataset.step=step;root.dataset.mark=mark||''
  get('state').innerHTML=status+(row[0]<33.3?'':fixed)
  const result=row[0]===roundStart+26
  get('notice').innerHTML=root.dataset.reference==='yes'
   ? '<span>Round 00'+(result?' · 10%':'')+'</span><span>Round 05'+(result?' · 88%':'')+'</span>'
   : notice||''
  ;[left,right].forEach((s,i)=>{
    const [name,value,hue]=(s||'').split('|')
    get('legends').children[i].innerHTML='<span>'+name+'</span>'+(value?'<strong data-hue="'+(hue||'')+'">'+value+'</strong>':'')
  })
  root.querySelector('[data-dot="0"]').dataset.label='E5 missed'
  root.querySelector('[data-dot="1"]').dataset.label='E5 played'
 }
 draw(0)
 if(video.requestVideoFrameCallback){
   const frame=(_,meta)=>{draw(meta.mediaTime);video.requestVideoFrameCallback(frame)}
   video.requestVideoFrameCallback(frame)
 }else video.addEventListener('timeupdate',()=>draw(video.currentTime))
 video.addEventListener('seeked',()=>draw(video.currentTime))
})();
