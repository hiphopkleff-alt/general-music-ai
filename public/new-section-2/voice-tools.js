(()=>{'use strict';
const box=document.createElement('section');box.id='mkmVoiceTools';
box.innerHTML='<div class="vt-head"><div><b>VOICE CREATION SUITE</b><small>VOICE → NOTES · VOICE → DRUMS · LEAD VOCAL → CHOIR</small></div><span>LOCAL PROCESSING</span></div><div class="vt-load"><label>Import vocal <input id="vtFile" type="file" accept="audio/*"></label><button id="vtRec">● Record</button><button id="vtStop" disabled>Stop</button><output id="vtName">No vocal loaded</output></div><div class="vt-grid"><article><h3>VOICE-TO-NOTE</h3><p>Detect a sung or hummed monophonic melody and export editable MIDI.</p><button id="vtNotes">Detect melody</button><button id="vtMidi" disabled>Export edited MIDI</button><div class="vt-roll-wrap"><canvas id="vtRoll" width="900" height="250" aria-label="Detected melody piano roll"></canvas></div><div id="vtNoteEditor" class="vt-note-editor"></div><output id="vtNoteStatus">Waiting for audio.</output></article><article><h3>VOICE-TO-BEAT / DRUM</h3><p>Map beatbox attacks to kick, snare and hi-hat. Export a MIDI pattern or playable drum WAV.</p><label>Tempo <input id="vtTempo" type="number" min="60" max="200" value="110"></label><label>Grid <select id="vtGrid"><option value="0">Free timing</option><option value="8">1/8 note</option><option value="16" selected>1/16 note</option></select></label><label>Swing <input id="vtSwing" type="range" min="0" max="60" value="0"><output id="vtSwingValue">0%</output></label><button id="vtBeat">Convert voice → drum MIDI</button><button id="vtDrumWav">Render drum loop WAV</button><output id="vtBeatStatus">Waiting for audio.</output><div id="vtBeatPreview" class="vt-note-editor" aria-live="polite">Detected drum events will appear here.</div></article><article><h3>VOICE-TO-INSTRUMENTAL</h3><p>Estimate the vocal key and create a backing draft with chords, 808 bass and tuned Amapiano-style Log Drum.</p><label>Backing style <select id="vtBackingStyle"><option value="amapiano">Amapiano · Log Drum + 808</option><option value="hiphop">Hip-hop · 808 + drums</option><option value="rnb">R&amp;B · warm chords + bass</option></select></label><label>Tempo <input id="vtInstTempo" type="number" min="60" max="200" value="110"></label><button id="vtInstrumental">Create backing WAV</button><output id="vtInstStatus">Vocal required for key estimate.</output></article><article><h3>LEAD VOCAL → CHOIR</h3><p>Build layered harmony voices from one lead recording.</p><div class="vt-parts"><label><input type="checkbox" value="soprano" checked> Soprano</label><label><input type="checkbox" value="alto" checked> Alto</label><label><input type="checkbox" value="tenor" checked> Tenor</label><label><input type="checkbox" value="bass"> Bass</label></div><label>Harmony level <input id="vtMix" type="range" min="10" max="90" value="40"></label><button id="vtChoir">Render choir WAV</button><output id="vtChoirStatus">Lead vocal required.</output></article></div><small class="vt-foot">Exported MIDI/WAV files can be imported into the Channel Rack for mixing and mastering. Choir parts are pitch-shifted layers; check harmony fit and timing before release.</small>';
const css=document.createElement('style');css.textContent='#mkmVoiceTools{margin:12px 0;padding:12px;background:linear-gradient(145deg,#16263d,#0b1526);border:1px solid #3c5b7a;border-radius:10px;color:#edf5ff}.vt-head,.vt-load{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}.vt-head b{display:block;color:#55d9e8;font-size:13px}.vt-head small,.vt-foot{color:#91a9c2;font-size:8px}.vt-head span{color:#6be0a4;font-size:8px}.vt-load{margin:10px 0;padding:8px;background:#0a1729;border:1px solid #2c4562;border-radius:6px}.vt-load label,.vt-load output{font-size:9px;color:#b9cce0}.vt-load button,.vt-grid button{background:#1b5368;border:1px solid #3a9ab0;color:white;border-radius:5px;padding:7px;font-size:10px}.vt-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}.vt-grid article{display:flex;flex-direction:column;gap:8px;padding:10px;background:#101e32;border:1px solid #344e6b;border-radius:7px;min-width:0}.vt-grid h3{font-size:10px;color:#f3c66d;margin:0}.vt-grid p{font-size:9px;color:#a9bdd2;min-height:40px;margin:0}.vt-grid output{font-size:8px;color:#78dcb3;min-height:28px}.vt-grid label{font-size:9px;color:#c8d8e9}.vt-grid input[type=number]{width:65px;background:#0a1526;color:white;border:1px solid #3b526e}.vt-grid input[type=range]{width:100%}.vt-roll-wrap{width:100%;overflow-x:auto;background:#091426;border:1px solid #304968;border-radius:5px}.vt-roll-wrap canvas{display:block;width:100%;min-width:560px;height:180px}.vt-note-editor{max-height:170px;overflow:auto;display:grid;gap:3px}.vt-note-row{display:grid;grid-template-columns:1fr 1fr 1fr 1fr;gap:3px;align-items:center;font-size:8px;color:#c7d8e9}.vt-note-row input{min-width:0;width:100%;background:#0a1526;color:#fff;border:1px solid #405778;border-radius:3px;padding:3px;font-size:9px}.vt-parts{display:grid;grid-template-columns:1fr 1fr;gap:5px}.vt-parts label{background:#172b43;padding:5px;border-radius:4px}.vt-foot{display:block;margin-top:9px}@media(max-width:760px){.vt-grid{grid-template-columns:1fr}.vt-grid p{min-height:0}}';css.textContent += '#mkmVoiceTools{background:linear-gradient(135deg,#ffffff,#dff4ff)!important;border:2px solid #087fbd!important;color:#102b46!important;box-shadow:0 4px 16px #174c7130}#mkmVoiceTools .vt-head b,#mkmVoiceTools .vt-grid h3{color:#005fae!important}#mkmVoiceTools .vt-head small,#mkmVoiceTools .vt-foot,#mkmVoiceTools .vt-load label,#mkmVoiceTools .vt-load output,#mkmVoiceTools .vt-grid p,#mkmVoiceTools .vt-grid label{color:#284d6c!important}#mkmVoiceTools .vt-load,#mkmVoiceTools .vt-grid article{background:#f0f9ff!important;border:2px solid #75b9df!important;color:#102b46!important}#mkmVoiceTools button{background:#075fb8!important;border:2px solid #034b94!important;color:#fff!important;font-weight:800!important}#mkmVoiceTools input,#mkmVoiceTools select{background:#fff!important;color:#102b46!important;border:2px solid #398fc1!important}#mkmVoiceTools .vt-parts label{background:#dff2ff!important;color:#102b46!important}#mkmVoiceTools output{color:#006b3b!important}';document.head.append(css);
const host=document.getElementById('channelToolHost');
if(host){host.appendChild(box);box.hidden=true;}else{const t=document.querySelector('.transport');if(t)t.insertAdjacentElement('afterend',box);else document.querySelector('main')?.prepend(box);}
const addMenu=document.getElementById('channelAddMenu');
if(addMenu){const style=document.createElement('style');style.textContent='.channel-add-menu{margin:8px 0 10px;padding:9px;background:#0c192b;border:1px solid #3d5c7b;border-radius:8px}.channel-add-menu[hidden]{display:none}.channel-add-head{display:flex;align-items:center;justify-content:space-between;margin-bottom:7px;color:#55d9e8;font-size:10px}.channel-add-head button{padding:3px 8px;font-size:9px}.channel-add-options{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:5px}.channel-add-options button{min-width:0;padding:7px 4px;font-size:9px;line-height:1.25;white-space:normal}.channel-add-options button.active{background:#145c64;border-color:#55d9e8}@media(max-width:650px){.channel-add-options{grid-template-columns:repeat(2,minmax(0,1fr))}}#mkmVoiceTools{margin:8px 0 0;padding:8px}#mkmVoiceTools[hidden]{display:none}';document.head.append(style);
addMenu.addEventListener('click',e=>{const b=e.target.closest('[data-channel-kind]');if(!b)return;const kind=b.dataset.channelKind;if(kind==='audio')return;activeVoiceMode=kind;box.hidden=false;document.querySelectorAll('.channel-add-options [data-channel-kind]').forEach(x=>x.classList.toggle('active',x===b));const target=kind==='instrumental'?'VOICE-TO-INSTRUMENTAL':kind==='beat'?'VOICE-TO-BEAT / DRUM':kind==='notes'?'VOICE-TO-NOTE':'';const card=[...box.querySelectorAll('.vt-grid article')].find(x=>x.querySelector('h3')?.textContent===target);if(card){box.querySelectorAll('.vt-grid article').forEach(x=>x.style.display=x===card?'flex':'none');card.scrollIntoView({behavior:'smooth',block:'nearest'});}box.querySelector('.vt-load').style.display='flex';});
window.addEventListener('mkm:open-channel-tool',e=>{const b=addMenu.querySelector('[data-channel-kind="'+e.detail.kind+'"]');b?.click();});
}
const $=id=>document.getElementById(id),out=(id,s)=>$(id).textContent=s;const choirCard=box.querySelector('.vt-grid article:last-child');const choirHome=choirCard?.parentElement;
window.addEventListener('mkm:open-track-choir',e=>{const {buffer,panel}=e.detail;if(!buffer||!panel||!choirCard)return;buf=buffer;panel.innerHTML='<div class="vt-choir-close"><button type="button" data-close-track-choir>Close choir tools ×</button></div>';panel.appendChild(choirCard);choirCard.style.display='flex';out('vtChoirStatus','Lead vocal loaded from this audio channel. Select harmony parts and render.');});
document.addEventListener('click',e=>{if(!e.target.closest('[data-close-track-choir]'))return;const panel=e.target.closest('[data-choir-panel]');if(panel){panel.hidden=true;panel.innerHTML='';if(choirHome)choirHome.appendChild(choirCard);}});
let buf=null,ctx=null,rec=null,stream=null,chunks=[],activeVoiceMode='';
async function load(f){if(!f)return;try{ctx ||= new (window.AudioContext||window.webkitAudioContext)();if(ctx.state==='suspended')await ctx.resume();buf=await ctx.decodeAudioData(await f.arrayBuffer());detectedNotes=[];renderNoteEditor();out('vtName',f.name+' · '+buf.duration.toFixed(1)+'s');['vtNoteStatus','vtBeatStatus','vtChoirStatus'].forEach(id=>out(id,'Vocal loaded. Ready.'));out('vtInstStatus','Vocal loaded. Ready to estimate key and create backing.')}catch(e){out('vtName','Audio decode failed: '+e.message)}}
$('vtFile').onchange=e=>load(e.target.files[0]);
$('vtRec').onclick=async()=>{try{if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder)throw new Error('This browser does not support microphone recording. Use Import vocal instead.');stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false}});chunks=[];const mime=['audio/webm;codecs=opus','audio/webm','audio/mp4'].find(t=>MediaRecorder.isTypeSupported?.(t));rec=new MediaRecorder(stream,mime?{mimeType:mime}:undefined);rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};rec.onstop=async()=>{const finishedMode=activeVoiceMode;out('vtName','Recording stopped · decoding audio…');$('vtNoteStatus').textContent='Decoding recording…';$('vtBeatStatus').textContent='Decoding recording…';try{await load(new Blob(chunks,{type:rec.mimeType||'audio/webm'}));if(buf&&finishedMode==='notes'){out('vtNoteStatus','Recording decoded · analysing melody…');setTimeout(()=>detectMelody(),30)}else if(buf&&finishedMode==='beat'){out('vtBeatStatus','Recording decoded · analysing drum attacks…');setTimeout(()=>{const found=detectBeatPattern();if(found.length)out('vtBeatStatus',found.length+' drum attacks detected. Review the pattern below, then export MIDI or render WAV.');},30)}}catch(err){out('vtName','Recording decode failed: '+err.message)}finally{stream?.getTracks().forEach(t=>t.stop());stream=null;$('vtRec').disabled=false;$('vtStop').disabled=true;rec=null}};rec.start(150);$('vtRec').disabled=true;$('vtStop').disabled=false;out('vtName','Recording… Speak or perform, then press Stop.');if(activeVoiceMode==='notes')out('vtNoteStatus','Recording melody… press Stop to decode and detect notes automatically.');if(activeVoiceMode==='beat')out('vtBeatStatus','Recording beatbox… press Stop to detect drum attacks automatically.')}catch(e){out('vtName','Microphone error: '+e.message)}};
$('vtStop').onclick=()=>{if(rec&&rec.state!=='inactive'){out('vtName','Stopping recording…');$('vtStop').disabled=true;rec.stop();}};
function mono(){const x=new Float32Array(buf.length);for(let c=0;c<buf.numberOfChannels;c++){const a=buf.getChannelData(c);for(let i=0;i<a.length;i++)x[i]+=a[i]/buf.numberOfChannels}return x}
function midiFile(events,tempo){tempo=Math.max(60,Math.min(200,Number(tempo)||120));const vlq=n=>{let a=[n&127];while(n>>=7)a.unshift((n&127)|128);return a},ticks=s=>Math.max(0,Math.round(s*tempo/60*480)),ev=events.flatMap(e=>[{t:ticks(e.s),on:1,n:e.n,v:Math.max(1,Math.min(127,Math.round(e.v||90)))},{t:Math.max(ticks(e.s)+1,ticks(e.e)),on:0,n:e.n,v:0}]).sort((a,b)=>a.t-b.t||a.on-b.on),d=[0,255,81,3,(60000000/tempo>>16)&255,(60000000/tempo>>8)&255,(60000000/tempo)&255];let p=0;for(const e of ev){d.push(...vlq(e.t-p),0x90,e.n,e.v);p=e.t}d.push(0,255,47,0);const a=[77,84,104,100,0,0,0,6,0,0,0,1,1,224,77,84,114,107,(d.length>>>24)&255,(d.length>>>16)&255,(d.length>>>8)&255,d.length&255,...d];return new Uint8Array(a)}
function save(data,type,name){const u=URL.createObjectURL(new Blob([data],{type})),a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1500)}
function pitch(x,s,n,sr){
 let energy=0;for(let i=s;i<s+n;i++)energy+=x[i]*x[i];const rms=Math.sqrt(energy/n);if(rms<.009)return null;
 // YIN difference/CMND reduces octave errors compared with raw autocorrelation.
 const minLag=Math.max(2,Math.floor(sr/1000)),maxLag=Math.min(Math.floor(sr/65),Math.floor(n/2)-1),diff=new Float32Array(maxLag+1);let running=0;
 for(let lag=1;lag<=maxLag;lag++){let d=0;for(let i=0;i<n-maxLag;i+=2){const v=x[s+i]-x[s+i+lag];d+=v*v}diff[lag]=d;running+=d;if(lag>=minLag)diff[lag]=diff[lag]*lag/Math.max(1,running)}
 let best=0;for(let lag=minLag;lag<=maxLag;lag++){if(diff[lag]<.16){while(lag+1<=maxLag&&diff[lag+1]<diff[lag])lag++;best=lag;break}}
 if(!best){let min=1;for(let lag=minLag;lag<=maxLag;lag++)if(diff[lag]<min){min=diff[lag];best=lag}if(min>.32)return null}
 const l=best>minLag&&best<maxLag?best+(diff[best-1]-diff[best+1])/(2*(diff[best-1]-2*diff[best]+diff[best+1]||1)):best;
 const hz=sr/l;if(!Number.isFinite(hz)||hz<65||hz>1000)return null;
 return {m:69+12*Math.log2(hz/440),confidence:Math.max(0,1-diff[best]),rms};
}
let detectedNotes=[];
const noteName=n=>['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'][((n%12)+12)%12]+(Math.floor(n/12)-1);
function drawRoll(){
 const c=$('vtRoll');if(!c)return;const w=900,h=250,ctx2=c.getContext('2d');ctx2.clearRect(0,0,w,h);
 if(!detectedNotes.length){ctx2.fillStyle='#091426';ctx2.fillRect(0,0,w,h);ctx2.fillStyle='#8da6c0';ctx2.font='14px sans-serif';ctx2.fillText('Detected melody notes will appear here',18,32);return}
 const lo=Math.max(36,Math.min(84,...detectedNotes.map(n=>n.n))-3),hi=Math.min(96,Math.max(60,...detectedNotes.map(n=>n.n))+3),rows=Math.max(1,hi-lo+1),maxT=Math.max(4,...detectedNotes.map(n=>n.e)),px=w/maxT,ry=h/rows;
 for(let n=lo;n<=hi;n++){const y=h-(n-lo+1)*ry;ctx2.fillStyle=n%12===0?'#172b43':n%12===1||n%12===3||n%12===6||n%12===8||n%12===10?'#0b1729':'#102039';ctx2.fillRect(0,y,w,ry);ctx2.strokeStyle='#263d59';ctx2.beginPath();ctx2.moveTo(0,y);ctx2.lineTo(w,y);ctx2.stroke()}
 ctx2.font='10px sans-serif';ctx2.fillStyle='#b7cbe0';ctx2.fillText('Pitch',5,12);
 detectedNotes.forEach((n,i)=>{const y=h-(n.n-lo+1)*ry+2;ctx2.fillStyle='#55d9e8';ctx2.fillRect(n.s*px,y,Math.max(3,(n.e-n.s)*px-2),Math.max(3,ry-4));ctx2.fillStyle='#071426';ctx2.fillText(noteName(n.n),n.s*px+3,y+Math.min(12,ry-2))});
}
function renderNoteEditor(){
 const el=$('vtNoteEditor');el.innerHTML='';detectedNotes.forEach((n,i)=>{const row=document.createElement('div');row.className='vt-note-row';row.innerHTML='<span>'+noteName(n.n)+'</span><label>Pitch <input aria-label="MIDI pitch" type="number" min="24" max="108" value="'+n.n+'" data-i="'+i+'" data-k="n"></label><label>Start <input aria-label="Note start seconds" type="number" min="0" step="0.01" value="'+n.s.toFixed(2)+'" data-i="'+i+'" data-k="s"></label><label>End <input aria-label="Note end seconds" type="number" min="0" step="0.01" value="'+n.e.toFixed(2)+'" data-i="'+i+'" data-k="e"></label>';el.append(row)});
 el.querySelectorAll('input').forEach(input=>input.onchange=()=>{const n=detectedNotes[+input.dataset.i],k=input.dataset.k,v=+input.value;if(!Number.isFinite(v))return;n[k]=k==='n'?Math.max(24,Math.min(108,Math.round(v))):Math.max(0,v);if(n.e<=n.s)n.e=n.s+.06;drawRoll()});
 $('vtMidi').disabled=!detectedNotes.length;drawRoll();
}
function detectMelody(){
 if(!buf){out('vtNoteStatus','Import or record a vocal first.');return 0;}out('vtNoteStatus','Analysing pitch frames…');
 const x=mono(),sr=buf.sampleRate,win=2048,hop=256,frames=[];
 for(let p=0;p+win<x.length;p+=hop){const q=pitch(x,p,win,sr);frames.push(q&&q.confidence>.45?{m:q.m,r:q.rms}:null)}
 // Median smoothing rejects brief pitch jumps; merge short gaps and quantise only after stable segmentation.
 const smooth=frames.map((_,i)=>{const a=frames.slice(Math.max(0,i-2),Math.min(frames.length,i+3)).filter(Boolean).map(v=>v.m).sort((a,b)=>a-b);return a.length>=2?a[Math.floor(a.length/2)]:null});
 detectedNotes=[];let start=-1,last=-1,current=0;
 const flush=end=>{if(current&&end-start>=3){const st=Math.max(0,(start*hop/sr)-.018),en=Math.min(buf.duration,(end*hop/sr)+.025);if(en-st>=.065)detectedNotes.push({n:Math.max(24,Math.min(108,Math.round(current))),s:st,e:en,v:88})}};
 for(let i=0;i<smooth.length;i++){const m=smooth[i],n=m===null?0:Math.round(m);if(n&&(!current||Math.abs(n-current)<=1)){if(!current){current=n;start=i}last=i}else if(n&&current){if(i-last<=2){last=i}else{flush(last+1);current=n;start=i;last=i}}else if(current&&i-last>2){flush(last+1);current=0;start=-1}}
 if(current)flush(last+1);
 if(!detectedNotes.length){out('vtNoteStatus','No stable monophonic melody detected. Try a clean, sustained humming or singing take.');renderNoteEditor();return 0}
 renderNoteEditor();out('vtNoteStatus',detectedNotes.length+' editable notes detected. Adjust pitch/start/end, then export MIDI.');return detectedNotes.length;
};
$('vtNotes').onclick=detectMelody;
$('vtMidi').onclick=()=>{if(!detectedNotes.length)return;save(midiFile(detectedNotes,120),'audio/midi','MKM_Voice_to_Notes_edited.mid');out('vtNoteStatus',detectedNotes.length+' edited notes exported as MIDI.')};
function grooveTime(seconds,tempo){
 const grid=+$('vtGrid')?.value||0,swing=Math.max(0,Math.min(60,+$('vtSwing')?.value||0))/100;
 if(!grid)return seconds;
 const step=60/tempo*4/grid,index=Math.round(seconds/step);
 let snapped=index*step;
 if(index%2===1)snapped+=step*swing;
 // Small repeatable timing offsets add human feel without randomising every render.
 const offsets=[0,.006,-.004,.003,-.005,.002,0,-.003];
 snapped+=offsets[((index%offsets.length)+offsets.length)%offsets.length];
 return Math.max(0,snapped);
}
function grooveVelocity(step,base){
 const accents=[1,.78,.9,.72, .96,.76,.88,.7];
 return Math.max(1,Math.min(127,Math.round(base*accents[((step%8)+8)%8])));
}
$('vtSwing').oninput=()=>out('vtSwingValue',$('vtSwing').value+'%');
function hits(){
 if(!buf)return [];
 const x=mono(),sr=buf.sampleRate,hop=128,win=512,eng=[];
 for(let s=0;s+win<x.length;s+=hop){let q=0;for(let i=s;i<s+win;i++)q+=x[i]*x[i];eng.push(Math.sqrt(q/win))}
 const sorted=[...eng].sort((a,b)=>a-b),noise=sorted[Math.floor(sorted.length*.55)]||0,threshold=Math.max(.012,noise*1.9),res=[];
 let last=-999;
 for(let i=2;i<eng.length-2;i++){
  const local=Math.max(eng[i-2],eng[i-1],eng[i+1],eng[i+2]);
  if(eng[i]>=threshold&&eng[i]>=eng[i-1]&&eng[i]>eng[i+1]&&eng[i]>=local&&i-last>Math.round(sr*.09/hop)){
   const start=i*hop,stop=Math.min(x.length,start+Math.round(sr*.045));let crossings=0,prev=x[start]||0;
   for(let j=start+1;j<stop;j++){const v=x[j];if((v>=0)!==(prev>=0))crossings++;prev=v}
   const z= crossings/Math.max(1,stop-start),low=eng.slice(i,Math.min(eng.length,i+5)).reduce((m,v)=>Math.max(m,v),0);
   const n=z>.22?42:z>.12?38:36;
   res.push({s:start/sr,n,v:Math.max(45,Math.min(120,Math.round(55+eng[i]*500)))});
   last=i;
  }
 }
 return res;
}
function detectBeatPattern(){
 if(!buf){out('vtBeatStatus','Import or record beatboxing first.');return []}
 out('vtBeatStatus','Analysing transient attacks…');
 const h=hits(),list=$('vtBeatPreview');list.innerHTML='';
 if(!h.length){list.textContent='No clear drum attacks found. Try recording isolated kick, snare and hi-hat sounds with short gaps, closer to the microphone.';out('vtBeatStatus','No clear percussive attacks detected.');return []}
 h.forEach((hit,i)=>{const row=document.createElement('div');row.className='vt-note-row';const names={36:'KICK',38:'SNARE',42:'HI-HAT'};row.textContent=(i+1)+'. '+names[hit.n]+' · '+hit.s.toFixed(3)+' s · velocity '+hit.v;list.append(row)});
 out('vtBeatStatus',h.length+' attacks detected. Pattern preview ready. MIDI and drum WAV can now be exported.');
 return h;
}
$('vtBeat').onclick=()=>{if(!buf)return out('vtBeatStatus','Import or record beatboxing first.');const h=detectBeatPattern(),tempo=+$('vtTempo').value||110;if(!h.length)return;save(midiFile(h.map(a=>({n:a.n,s:grooveTime(a.s,tempo),e:grooveTime(a.s,tempo)+.08,v:grooveVelocity(Math.round(a.s*tempo/15),a.v)})),tempo),'audio/midi','MKM_Voice_to_Drum_Pattern.mid');out('vtBeatStatus',h.length+' detected attacks exported as MIDI.')};
function wav(b){const ch=b.numberOfChannels,len=b.length,bytes=44+len*ch*2,a=new ArrayBuffer(bytes),v=new DataView(a),str=(o,s)=>[...s].forEach((c,i)=>v.setUint8(o+i,c.charCodeAt(0)));str(0,'RIFF');v.setUint32(4,bytes-8,true);str(8,'WAVE');str(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,ch,true);v.setUint32(24,b.sampleRate,true);v.setUint32(28,b.sampleRate*ch*2,true);v.setUint16(32,ch*2,true);v.setUint16(34,16,true);str(36,'data');v.setUint32(40,bytes-44,true);let o=44;for(let i=0;i<len;i++)for(let c=0;c<ch;c++){let s=Math.max(-1,Math.min(1,b.getChannelData(c)[i]));v.setInt16(o,s<0?s*32768:s*32767,true);o+=2}return a}
$('vtDrumWav').onclick=async()=>{if(!buf)return out('vtBeatStatus','Import or record beatboxing first.');const h=detectBeatPattern();if(!h.length)return;const sr=buf.sampleRate,tempo=+$('vtTempo').value||110,dur=Math.max(4,Math.ceil(buf.duration*tempo/240)*240/tempo),b=new AudioBuffer({length:Math.ceil(dur*sr),numberOfChannels:2,sampleRate:sr});for(const hit of h){const p=Math.floor(grooveTime(hit.s,tempo)*sr),kick=hit.n===36,hat=hit.n===42,dec=kick?.3:hat?.05:.16,f=kick?55:hat?8500:180,vel=grooveVelocity(Math.round(hit.s*tempo/15),hat?68:kick?105:88)/100;for(let i=0;i<dec*sr&&p+i<b.length;i++){const t=i/sr,env=Math.exp(-t*(kick?13:hat?60:25)),noise=Math.random()*2-1,y=kick?Math.sin(2*Math.PI*(f-20*t)*t)*env*vel:(noise*.5+Math.sin(2*Math.PI*f*t)*.2)*env*.6*vel;for(let c=0;c<2;c++)b.getChannelData(c)[p+i]+=y}}save(wav(b),'audio/wav','MKM_Voice_to_Drums.wav');if(window.mkmStudioImportBuffer)await window.mkmStudioImportBuffer(b,'Voice Drums');out('vtBeatStatus',h.length+' detected attacks rendered; WAV exported and added to Channel Rack.')};
$('vtChoir').onclick=async()=>{
 if(!buf)return out('vtChoirStatus','Import or record a lead vocal first.');
 const parts=[...choirCard.querySelectorAll('.vt-parts input:checked')].map(e=>e.value);
 const mix=Math.max(0,Math.min(1,+$('vtMix').value/100));
 if(!parts.length)return out('vtChoirStatus','Select at least one choir layer.');
 if(typeof window.mkmStudioImportBuffer!=='function')return out('vtChoirStatus','Channel Rack import is unavailable. Refresh the studio and try again.');
 out('vtChoirStatus','Building natural-pitch vocal layers and adding them directly to Channel Rack…');
 try{
  const sr=buf.sampleRate,length=buf.length;
  const settings={
   soprano:{cents:7,pan:.62,delay:.009,gain:.34},
   alto:{cents:-5,pan:-.38,delay:.015,gain:.38},
   tenor:{cents:4,pan:.38,delay:.022,gain:.36},
   bass:{cents:-8,pan:-.62,delay:.029,gain:.32}
  };
  const stems=[];
  for(const part of parts){
   const cfg=settings[part];if(!cfg)continue;
   const off=new OfflineAudioContext(2,length,sr);
   const src=off.createBufferSource(),detune=off.createGain(),delay=off.createDelay(.06),gain=off.createGain(),pan=off.createStereoPanner();
   src.buffer=buf;src.detune.value=cfg.cents;delay.delayTime.value=cfg.delay;
   gain.gain.value=cfg.gain*mix;pan.pan.value=cfg.pan;
   src.connect(detune);detune.connect(delay);delay.connect(gain);gain.connect(pan);pan.connect(off.destination);src.start(0);
   const stem=await off.startRendering();stems.push([part,stem]);
  }
  const mixCtx=new OfflineAudioContext(2,length,sr),master=mixCtx.createGain();
  master.gain.value=.72;master.connect(mixCtx.destination);
  const lead=mixCtx.createBufferSource(),leadGain=mixCtx.createGain();
  lead.buffer=buf;leadGain.gain.value=.72;lead.connect(leadGain);leadGain.connect(master);lead.start(0);
  for(const [part,stem] of stems){
   const src=mixCtx.createBufferSource(),g=mixCtx.createGain(),p=mixCtx.createStereoPanner();
   src.buffer=stem;g.gain.value=1;p.pan.value=0;src.connect(g);g.connect(p);p.connect(master);src.start(0);
  }
  const rendered=await mixCtx.startRendering();
  await window.mkmStudioImportBuffer(rendered,'Choir Mix');
  for(const [part,stem] of stems)await window.mkmStudioImportBuffer(stem,'Choir '+part);
  out('vtChoirStatus','Done — Choir Mix and selected vocal layers have been added directly to Channel Rack. No files were downloaded. This safer version keeps the original vocal pitch and uses subtle detuning/short offsets; it is a vocal-doubling/chorus texture, not yet a true SATB choir arranger.');
 }catch(e){out('vtChoirStatus','Render error: '+e.message)}
};
function estimateKey(){
 const x=mono(),hist=Array(12).fill(0),sr=buf.sampleRate,win=4096,hop=2048;
 for(let s=0;s+win<x.length;s+=hop){
  const q=pitch(x,s,win,sr);
  if(q&&q.confidence>.55){const midi=Math.round(q.m);hist[((midi%12)+12)%12]+=q.rms*q.confidence}
 }
 const total=hist.reduce((a,b)=>a+b,0);
 if(total<.0001)throw new Error('Could not estimate a stable vocal key. Use a clearer sustained melody.');
 return hist.indexOf(Math.max(...hist));
}
$('vtInstrumental').onclick=async()=>{
 if(!buf)return out('vtInstStatus','Import or record a lead vocal first.');
 const tempo=Math.max(60,Math.min(200,+$('vtInstTempo').value||110)),style=$('vtBackingStyle').value,root=estimateKey();
 const sr=Math.min(48000,Math.max(22050,buf.sampleRate)),bar=240/tempo,dur=bar*8;
 out('vtInstStatus','Rendering separate chord, 808, Log Drum and drum channels…');
 try{
  const scale=style==='rnb'?[0,2,3,5,7,8,10]:[0,2,4,5,7,9,11],degrees=style==='rnb'?[0,5,3,4]:[0,4,5,3];
  const freq=n=>440*Math.pow(2,(n-69)/12),parts=[];
  async function renderPart(kind){
   const off=new OfflineAudioContext(2,Math.ceil(dur*sr),sr),master=off.createGain();
   const lim=off.createDynamicsCompressor();master.gain.value=kind==='chords'?.72:.82;lim.threshold.value=-3;lim.ratio.value=8;master.connect(lim);lim.connect(off.destination);
   function tone(note,start,length,wave,gain,pan=0,attack=.04,release=.15){
    const o=off.createOscillator(),g=off.createGain(),p=off.createStereoPanner();o.type=wave;o.frequency.setValueAtTime(freq(note),start);
    g.gain.setValueAtTime(0,start);g.gain.linearRampToValueAtTime(gain,start+attack);g.gain.setValueAtTime(gain,Math.max(start+attack,start+length-release));g.gain.linearRampToValueAtTime(0,start+length);
    p.pan.value=pan;o.connect(g);g.connect(p);p.connect(master);o.start(start);o.stop(start+length+.01);
   }
   for(let rep=0;rep<2;rep++)for(let j=0;j<4;j++){
    const t=(rep*4+j*2)*bar,deg=degrees[j],triad=[scale[deg%7],scale[(deg+2)%7],scale[(deg+4)%7]];
    if(kind==='chords')triad.forEach((iv,k)=>{tone(48+root+iv,t,bar*1.9,'triangle',style==='rnb'?.105:.08,k===0?-.22:k===2?.22:0,.18,.35);tone(60+root+iv,t,bar*1.85,'sine',.03,k===0?-.18:k===2?.18:0,.2,.3)});
    if(kind==='bass')for(let b=0;b<2;b++)tone(36+root+triad[0],t+b*bar,bar*.82,'sine',.28,0,.008,.12);
   }
   const noiseBurst=(t,duration,level,cutoff)=>{
    const src=off.createBufferSource(),nb=off.createBuffer(1,Math.ceil(sr*duration),sr),d=nb.getChannelData(0);
    for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*Math.exp(-i/(sr*duration*.18));
    src.buffer=nb;const hp=off.createBiquadFilter(),g=off.createGain();hp.type='highpass';hp.frequency.value=cutoff;g.gain.setValueAtTime(level,t);g.gain.exponentialRampToValueAtTime(.0001,t+duration);src.connect(hp);hp.connect(g);g.connect(master);src.start(t);src.stop(t+duration);
   };
   for(let b=0;b<8;b++){
    const base=b*bar;
    if(kind==='log')for(let li=0;li<(style==='amapiano'?5:2);li++){
     const beats=style==='amapiano'?[0,.75,1.5,2.5,3.25]:[0,2.5],beat=beats[li],t=base+beat*bar/4;
     const degree=degrees[b%4],note=36+root+scale[degree%7]+(li===2?7:0);
     const o=off.createOscillator(),g=off.createGain(),body=off.createOscillator(),bodyGain=off.createGain(),filter=off.createBiquadFilter();
     const dur=style==='amapiano'?.38:.28,low=freq(note-7),high=freq(note+19);
     o.type='sine';o.frequency.setValueAtTime(high,t);o.frequency.exponentialRampToValueAtTime(Math.max(28,low),t+(li===2?.24:.17));
     g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(style==='amapiano'?(li===0?.34:.24):.13,t+.005);g.gain.exponentialRampToValueAtTime(.0001,t+dur);
     body.type='triangle';body.frequency.setValueAtTime(freq(note-12),t);bodyGain.gain.setValueAtTime(.0001,t);bodyGain.gain.exponentialRampToValueAtTime(style==='amapiano'?.055:.025,t+.008);bodyGain.gain.exponentialRampToValueAtTime(.0001,t+.12);
     filter.type='lowpass';filter.frequency.value=style==='amapiano'?1250:850;filter.Q.value=.7;
     o.connect(g);g.connect(filter);filter.connect(master);body.connect(bodyGain);bodyGain.connect(filter);o.start(t);body.start(t);o.stop(t+dur+.01);body.stop(t+.13);
    }
    if(kind==='bass'){
     const rootNote=36+root+scale[degrees[b%4]%7],sub=off.createOscillator(),sg=off.createGain(),lp=off.createBiquadFilter();
     const t=base,bd=bar*1.8;sub.type='sine';sub.frequency.setValueAtTime(freq(rootNote-12),t);lp.type='lowpass';lp.frequency.value=style==='amapiano'?115:95;sg.gain.setValueAtTime(.0001,t);sg.gain.exponentialRampToValueAtTime(style==='amapiano'?.22:.25,t+.025);sg.gain.setValueAtTime(style==='amapiano'?.16:.20,t+bd*.72);sg.gain.exponentialRampToValueAtTime(.0001,t+bd);sub.connect(lp);lp.connect(sg);sg.connect(master);sub.start(t);sub.stop(t+bd+.01);
    }
    if(kind==='kick'&&style!=='rnb'){
     const steps=style==='amapiano'?[0,1.5,2.5,3.25]:[0,2.75];
     for(const beat of steps){const t=base+beat*bar/4,o=off.createOscillator(),g=off.createGain();o.type='sine';o.frequency.setValueAtTime(style==='amapiano'?122:108,t);o.frequency.exponentialRampToValueAtTime(style==='amapiano'?39:43,t+(style==='amapiano'? .17:.13));g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime((beat===0?.68:.48)*[1,.82,.93,.76][(b+Math.round(beat*2))%4],t+.004);g.gain.exponentialRampToValueAtTime(.0001,t+(style==='amapiano'?.31:.27));o.connect(g);g.connect(master);o.start(t);o.stop(t+.3)}
    }
    if(kind==='snare'&&style!=='rnb'){
     for(const beat of (style==='amapiano'?[1.5,3.5]:[1,3])){const t=base+beat*bar/4+([0,.004,-.003,.002][(b+Math.round(beat*2))%4]);noiseBurst(t,style==='amapiano'?.13:.19,style==='amapiano'?.15:.27,style==='amapiano'?1800:1100);const o=off.createOscillator(),g=off.createGain();o.type='triangle';o.frequency.value=style==='amapiano'?205:178;g.gain.setValueAtTime(style==='amapiano'?.10:.20,t);g.gain.exponentialRampToValueAtTime(.0001,t+(style==='amapiano'?.085:.13));o.connect(g);g.connect(master);o.start(t);o.stop(t+.12)}
    }
    if(kind==='hats'&&style!=='rnb'){
     const subdivisions=style==='amapiano'?8:16;
     for(let h=0;h<subdivisions;h++){const accent=style==='amapiano'?(h%4===0?.065:h%2===0?.038:.022):(h%4===0?.052:h%2===0?.034:.018);const micro=style==='amapiano'&&h%2===1?bar*.006:0;const t=base+h*bar/subdivisions+micro+([0,.003,-.002,.001][h%4]);noiseBurst(t,.028,accent*(h%4===0?1:.88),style==='amapiano'?7600:9000)}
    }
   }
   return off.startRendering();
  }
  const chord=await renderPart('chords');parts.push(['Chord Pad',chord]);
  const bass=await renderPart('bass');parts.push(['808 Bass',bass]);
  if(style==='amapiano'){const log=await renderPart('log');parts.push(['Amapiano Log Drum',log]);}
  if(style!=='rnb'){const kick=await renderPart('kick');parts.push(['Kick',kick]);const snare=await renderPart('snare');parts.push(['Snare',snare]);const hats=await renderPart('hats');parts.push(['Hi-Hats',hats]);}
  for(const [name,audio] of parts)save(wav(audio),'audio/wav','MKM_'+name.replace(/\\s+/g,'_')+'.wav');
  if(window.mkmStudioImportBuffer){
   for(const [name,audio] of parts)await window.mkmStudioImportBuffer(audio,name);
  }
  const names=['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
  out('vtInstStatus',names[root]+'-centred '+style+' backing: '+parts.map(p=>p[0]).join(', ')+'. Each part is a separate Channel Rack track with independent controls.');
 }catch(e){out('vtInstStatus','Backing render failed: '+e.message)}
}
})();
