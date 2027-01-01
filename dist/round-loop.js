'use strict';

// Align labels with decoded frames, including after seeks and loops.
(()=>{
 const root=document.getElementById('ww-demo'),video=root.querySelector('video')
 // Keep the opening frame and expose the written explanation on failure.
 function failed(){root.dataset.failed='';document.getElementById('play-intro').hidden=true}
 video.addEventListener('error',failed)
 video.querySelector('source:last-child').addEventListener('error',failed)
 const get=s=>root.querySelector('.ww-'+s)
 const lock='<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 1 1 8 0v3"/>'
 const update='<path d="M3 16l6-6 4 4 8-9m-6 0h6v6"/>'
 function icon(path){return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+path+'</svg>'}
 const state=(kind,label)=>'<span data-kind="'+kind+'">'+(kind==='lock'?icon(lock):kind==='text'?'':icon(update))+label+'</span>'
 const label=text=>state('text',text)
 // Carry the same latent symbol from the first performance into the E5 comparison.
 const fixed=state('lock','Fixed z')+'<svg aria-hidden="true" viewBox="0 0 81 44" style="width:1.9em;margin-left:-.6em;stroke:currentColor;stroke-width:3.6;stroke-linecap:round"><path d="M3 19v6M8 4v36M13 15v14M18 8v28M23 11v22M28 6v32M33 4v36M38 4v36M43 10v24M48 3v38M53 4v36M58 7v30M63 6v32M68 16v12M73 4v36M78 2v40"/></svg>'
 // Hold chapter titles across changes in the diagram, trial labels and scores.
 const roundStart=39
 const chapters=[
   [0,label('Simulation  ·  Teacher training')],
   [14,label('Rapid Motor Adaptation (RMA)  ·  Kumar et al., 2021')],
   [27,label('First hardware pass  ·  Inference at 60 Hz')],
   [roundStart,label('Winter Wind  ·  Model adaptation')+fixed],
   [roundStart+10.73,state('update','Actor update')+state('lock','WM frozen')+fixed],
   [roundStart+23.46,label('Round 00 vs. Round 05')+fixed]
 ].reverse()
 const captions=[
   [0,'Some physical settings are known only in simulation.'],
   [7.15,'The Actor and world model share the same latent vector z.'],
   [14,'The student learns to infer z from recent commands and feedback.'],
   [27,'After one pass on hardware, both networks use the average z.'],
   [roundStart,'Can the world model spot a missed note?'],
   [roundStart+6.3,'Recorded motion and MIDI teach the model to predict the miss.'],
   [roundStart+15.6,'Gradients through the frozen model guide the Actor’s update.'],
   [roundStart+23.46,'The updated Actor lowers its thumb earlier to play E5.']
 ].reverse()

 // Only the navigation, in-frame markers and legends follow the individual shots.
 const transfer=[
   [0,0,'identify'],
   [27,1,'identify']
 ]
 const rounds=[
   [0,1,'off','Round 00'],
   [2.06,1,'off','Round 00','','start'],
   [3.3,2,'off','Initial WM','Hardware|E5 missed|warn'],
   [4.83,2,'off','Initial WM|P(E5) >99%|warn','Hardware|E5 missed|warn'],
   [6.3,2,'fit','Initial WM','Updated WM','','Same starting state and commands'],
   [8.98,2,'fit','Initial WM|P(E5) >99%|warn','Updated WM|P(E5) 10%','','On hardware  ·  E5 missed'],
   [10.73,3,'handoff','Updated WM'],
   [11.63,3,'rollout','Updated WM|16-step rollout'],
   [15.6,3,'rollout','Updated WM|P(E5) 10%|warn'],
   [17.1,3,'rollout','Updated WM|BPTT|gold'],
   [21.1,3,'comparison','Updated WM|Same start'],
   [23.46,3,'comparison','Updated WM|100 ms before E5'],
   [24.6,3,'comparison','Updated WM'],
   [26,3,'comparison','Updated WM|P(E5)'],
   [27.34,1,'off','Round 00|F1 80.5%|plain','Round 05|F1 87.0%'],
   [29.86,1,'off','Round 00|F1 80.5%|plain','Round 05|F1 87.0%','end']
 ]
 const cues=[
   ...transfer,
   ...rounds.map(([time,...cue])=>[roundStart+time,...cue])
 ].reverse()

 let prev,prevCaption,prevChapter
 function draw(t){
  const chapter=chapters.find(c=>c[0]<=t)||chapters.at(-1)
  if(chapter!==prevChapter){
   get('state').innerHTML=chapter[1]
   prevChapter=chapter
  }
  const caption=captions.find(c=>c[0]<=t)||captions.at(-1)
  if(caption!==prevCaption){
   get('caption').textContent=caption[1]
   prevCaption=caption
  }
  const row=cues.find(r=>r[0]<=t)||cues.at(-1)
  if(prev===row)return
  prev=row
  const [,step,shot,left,right,mark,notice]=row
  const comparing=shot==='comparison'
  root.dataset.focus=comparing?'rollout':shot
  root.dataset.reference=comparing?'yes':'no'
  root.dataset.dual=right?'yes':'no';root.dataset.step=step;root.dataset.mark=mark||''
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
