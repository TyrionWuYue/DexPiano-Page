'use strict';

// Align labels with decoded frames, including after seeks and loops.
(()=>{
 const root=document.getElementById('ww-demo'),video=root.querySelector('video')
 // Fall back to the three written steps if the media fails.
 video.addEventListener('error', () => {root.hidden=true})
 const get=s=>root.querySelector('.ww-'+s)
 const lock='<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 1 1 8 0v3"/>'
 const learn='<path d="M3 16l6-6 4 4 8-9m-6 0h6v6"/>'
 function icon(path){return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+path+'</svg>'}
 const state=(kind,label)=>'<span data-kind="'+kind+'">'+(kind==='lock'?icon(lock):kind==='text'?'':icon(learn))+label+'</span>'
 const model=state('learn','Fine-tuning WM')+state('lock','Actor frozen')
 const frozen=state('lock','Updated WM frozen')
 const forward=state('lock','WM frozen')+state('text','Round 00 actions')
 const actor=state('lock','WM frozen')+state('update','Updating Actor')
 const compare=state('lock','WM frozen')+state('text','Recorded actions')
 const test=state('text','Winter Wind  ·  Hardware at 60 Hz')
 const trials=state('text','On hardware  ·  F1 over 60 s')
 const rows=[
 [0,1,test,'The score calls for E5. The robot misses it.','Round 00'],
 [2.06,1,test,'The score calls for E5. The robot misses it.','Round 00','','start'],
 [3.3,2,model,'Fine-tune the world model on the robot’s recorded motion.','Initial WM','Updated WM','','Same starting state and commands'],
 [5.98,2,model,'The updated model correctly predicts the miss.','Initial WM|P(E5) >99%|warn','Updated WM|P(E5) 10%','','On hardware  ·  E5 missed'],
 [7.73,3,frozen,'Keep this model fixed while the Actor learns.','Updated WM'],
 [8.63,3,forward,'Start from a recorded state before the miss.','Updated WM|16-step rollout'],
 [12.6,3,forward,'The WM predicts the thumb will miss E5.','Updated WM|P(E5) 10%|warn'],
 [14.1,3,actor,'BPTT traces the error back through the WM rollout.','Updated WM|BPTT|gold'],
 [16.34,3,actor,'The gradients teach the Actor to adjust earlier.','Updated WM|BPTT|gold'],
 [18.1,3,compare,'Compare both rounds from the same recorded state.','Updated WM|Same start'],
 [20.46,3,compare,'The updated Actor lowers the thumb earlier.','Updated WM|100 ms before E5'],
 [21.6,3,compare,'The updated Actor lowers the thumb earlier.','Updated WM'],
 [23.0,3,compare,'The WM now predicts a successful press.','Updated WM|P(E5)'],
 [24.34,1,trials,'Compare the same passage on the real piano.','Round 00|F1 80.5%|plain','Round 05|F1 87.0%'],
 [26.86,1,trials,'The updated Actor plays the missing E5.','Round 00|F1 80.5%|plain','Round 05|F1 87.0%','end']
 ]
 const cues=rows.slice().reverse()
 let prev
 function draw(t){
  const row=cues.find(r=>r[0]<=t)||rows[0]
  if(prev===row)return
  prev=row
  const [,step,status,caption,left,right,mark,notice]=row
  root.dataset.focus=row[0]===7.73?'handoff':row[0]>=8.63&&row[0]<24.34?'rollout':row[0]>=3.3&&row[0]<7.73?'fit':'off'
  root.dataset.reference=row[0]>=18.1&&row[0]<24.34?'yes':'no'
  root.dataset.dual=right?'yes':'no';root.dataset.step=step;root.dataset.mark=mark||''
  get('state').innerHTML=status;get('caption').textContent=caption;const result=row[0]===23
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
