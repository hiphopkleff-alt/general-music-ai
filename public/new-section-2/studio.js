(async()=>{'use strict';
const $=id=>document.getElementById(id);
const status=(msg,type='')=>{const el=$('status');el.textContent=msg;el.className='statusline '+type};
let ctx=null,masterGain=null,masterPan=null,limiter=null,analyser=null,mediaStream=null,recorder=null,recordChunks=[],raf=0,playing=false,startedAt=0,pausedAt=0,loopOn=false,soloId=null,stereo=true,tracks=[],selectedId=null,importTargetId=null,micSource=null,micAnalyser=null,liveWaveRAF=0,recordingTrackId=null,persistenceReady=false,persistTimer=0,persistedBuffers=new Map();
const SESSION_KEY='mkm_studio_temp_session_v1',SESSION_MARKER='mkm_studio_temp_session_open_v1';
let sessionDbPromise=null;
function openSessionDb(){if(sessionDbPromise)return sessionDbPromise;sessionDbPromise=new Promise((resolve,reject)=>{const req=indexedDB.open('mkm-studio-temporary-session',1);req.onupgradeneeded=()=>{const db=req.result;if(!db.objectStoreNames.contains('trackAudio'))db.createObjectStore('trackAudio',{keyPath:'id'})};req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)});return sessionDbPromise}
function dbRequest(mode,action){return openSessionDb().then(db=>new Promise((resolve,reject)=>{const tx=db.transaction('trackAudio',mode),store=tx.objectStore('trackAudio');let req;try{req=action(store)}catch(e){reject(e);return}if(req){req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)}else{tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error)}}))}
async function clearTemporaryAudio(){await dbRequest('readwrite',s=>s.clear())}
async function storeTrackAudio(t){if(!t.buffer||persistedBuffers.get(t.id)===t.buffer)return;const b=t.buffer,channels=[];for(let c=0;c<b.numberOfChannels;c++)channels.push(new Float32Array(b.getChannelData(c)));await dbRequest('readwrite',s=>s.put({id:t.id,sampleRate:b.sampleRate,length:b.length,numberOfChannels:b.numberOfChannels,channels}));persistedBuffers.set(t.id,b)}
async function restoreTrackAudio(t){const data=await dbRequest('readonly',s=>s.get(t.id));if(!data)return;ensureAudio();const b=ctx.createBuffer(data.numberOfChannels,data.length,data.sampleRate);for(let c=0;c<data.numberOfChannels;c++)b.copyToChannel(data.channels[c],c);t.buffer=b;t.duration=b.duration;persistedBuffers.set(t.id,b)}
function sessionSnapshot(){const controls={};document.querySelectorAll('input[id],select[id]').forEach(el=>{if(el.id==='filePicker')return;controls[el.id]=el.type==='checkbox'?el.checked:el.value});return{version:1,tracks:tracks.map(t=>({id:t.id,name:t.name,fileName:t.fileName,gain:t.gain,pan:t.pan,mute:t.mute,solo:t.solo,fx:t.fx,pluginChain:t.pluginChain,selectedPluginIndex:t.selectedPluginIndex,autoMode:t.autoMode,analyzed:t.analyzed,normalized:t.normalized,recommendedPreset:t.recommendedPreset,analysisType:t.analysisType,hasAudio:!!t.buffer})),selectedId,controls,loopOn,stereo,soloId,effectsOpen:$('effectsPanel')?.classList.contains('open'),cleanupOpen:$('cleanupPanel')?.classList.contains('open'),analysisReport:$('rackAnalysisReport')?.innerHTML||''}}
function schedulePersistence(){if(!persistenceReady)return;clearTimeout(persistTimer);persistTimer=setTimeout(()=>{persistTemporarySession().catch(e=>console.warn('Temporary session autosave failed',e))},250)}
async function persistTemporarySession(){if(!persistenceReady)return;const snap=sessionSnapshot();try{sessionStorage.setItem(SESSION_KEY,JSON.stringify(snap));sessionStorage.setItem(SESSION_MARKER,'1')}catch(e){status('Temporary session storage is full; channel settings may not be retained.','error');return}for(const t of tracks){if(t.buffer)await storeTrackAudio(t)}}
async function restoreTemporarySession(){const existing=sessionStorage.getItem(SESSION_KEY);if(!sessionStorage.getItem(SESSION_MARKER)){try{await clearTemporaryAudio()}catch(e){console.warn('Temporary audio storage unavailable',e)}sessionStorage.setItem(SESSION_MARKER,'1')}if(!existing)return false;let snap;try{snap=JSON.parse(existing)}catch{return false}if(!snap||snap.version!==1||!Array.isArray(snap.tracks))return false;for(const [id,value] of Object.entries(snap.controls||{})){const el=$(id);if(!el)continue;if(el.type==='checkbox')el.checked=!!value;else el.value=value}loopOn=!!snap.loopOn;stereo=snap.stereo!==false;soloId=snap.soloId||null;tracks=snap.tracks.map(t=>({...t,buffer:null,duration:0,offset:0,source:null,gainNode:null,panNode:null,fxNodes:[],fx:t.fx||{eq:false,comp:false,delay:false,reverb:false},pluginChain:t.pluginChain||[],selectedPluginIndex:Number.isInteger(t.selectedPluginIndex)?t.selectedPluginIndex:0}));selectedId=tracks.some(t=>t.id===snap.selectedId)?snap.selectedId:(tracks[0]?.id||null);for(const t of tracks){if(t.hasAudio){try{await restoreTrackAudio(t)}catch(e){console.warn('Could not restore temporary channel audio',e)}}}if(snap.effectsOpen)$('effectsPanel').classList.add('open');if(snap.cleanupOpen)$('cleanupPanel').classList.add('open');if(snap.analysisReport)$('rackAnalysisReport').innerHTML=snap.analysisReport;$('loop').textContent=loopOn?'↻ LOOP ON':'↻ LOOP OFF';$('loop').classList.toggle('active',loopOn);$('mono').classList.toggle('active',!stereo);$('stereo').classList.toggle('active',stereo);render();renderPluginRack();const t=selected();if(t&&t.fx){['eq','comp','delay','reverb'].forEach(k=>{const el=$('fx'+k[0].toUpperCase()+k.slice(1));if(el)el.checked=!!t.fx[k]})}return true}
window.addEventListener('pagehide',()=>{if(persistenceReady){try{sessionStorage.setItem(SESSION_KEY,JSON.stringify(sessionSnapshot()));sessionStorage.setItem(SESSION_MARKER,'1')}catch{}persistTemporarySession().catch(()=>{})}});
const uid=()=>Math.random().toString(36).slice(2,10);
function ensureAudio(){if(!ctx){const AC=window.AudioContext||window.webkitAudioContext;if(!AC)throw Error('Web Audio is not supported by this browser. Try an updated Chrome browser.');ctx=new AC();masterGain=ctx.createGain();masterPan=ctx.createStereoPanner();limiter=ctx.createDynamicsCompressor();limiter.threshold.value=-1;limiter.knee.value=0;limiter.ratio.value=20;limiter.attack.value=.003;limiter.release.value=.12;analyser=ctx.createAnalyser();analyser.fftSize=256;masterGain.connect(masterPan);masterPan.connect(limiter);limiter.connect(analyser);analyser.connect(ctx.destination);$('masterVol').value=$('masterVolSide').value;masterGain.gain.value=+$('masterVol').value;masterPan.pan.value=0;meterLoop();}if(ctx.state==='suspended')ctx.resume();return ctx}
function meterLoop(){if(!analyser)return;const data=new Uint8Array(analyser.frequencyBinCount);const tick=()=>{if(!analyser)return;analyser.getByteFrequencyData(data);let sum=0;for(let i=0;i<data.length;i++)sum+=data[i];const level=Math.min(100,Math.max(3,(sum/data.length-35)*2.3));$('meterL').style.height=level+'%';$('meterR').style.height=Math.max(3,level*.94)+'%';raf=requestAnimationFrame(tick)};tick()}
function makeTrack(name='Audio '+(tracks.length+1)){const t={id:uid(),name,analyzed:false,normalized:false,buffer:null,fileName:'',duration:0,offset:0,gain:.85,pan:0,mute:false,solo:false,source:null,gainNode:null,panNode:null,fx:{eq:false,comp:false,delay:false,reverb:false},pluginChain:[],fxNodes:[]};tracks.push(t);selectedId=t.id;render();renderPluginRack();return t}
function clearSource(t){if(t.source){try{t.source.stop()}catch{}try{t.source.disconnect()}catch{}t.source=null}}
function connectTrack(t){clearSource(t);if(!t.buffer)return;const source=ctx.createBufferSource();source.buffer=t.buffer;const gain=ctx.createGain();const pan=ctx.createStereoPanner();gain.gain.value=(t.mute||(soloId&&soloId!==t.id)?0:t.gain);pan.pan.value=t.pan;source.connect(gain);let node=gain;const nodes=[];
if(t.fx.eq){const low=ctx.createBiquadFilter(),mid=ctx.createBiquadFilter(),high=ctx.createBiquadFilter();low.type='lowshelf';low.frequency.value=180;low.gain.value=+$('eqLow').value;mid.type='peaking';mid.frequency.value=1000;mid.Q.value=.8;mid.gain.value=+$('eqMid').value;high.type='highshelf';high.frequency.value=5000;high.gain.value=+$('eqHigh').value;node.connect(low);low.connect(mid);mid.connect(high);node=high;nodes.push(low,mid,high)}
if(t.fx.comp){const c=ctx.createDynamicsCompressor();c.threshold.value=+$('compThreshold').value;c.ratio.value=+$('compRatio').value;c.attack.value=.01;c.release.value=.18;const makeup=ctx.createGain();makeup.gain.value=Math.pow(10,+$('compGain').value/20);node.connect(c);c.connect(makeup);node=makeup;nodes.push(c,makeup)}
if(t.fx.delay){const dry=ctx.createGain(),wet=ctx.createGain(),delay=ctx.createDelay(2),feedback=ctx.createGain(),sum=ctx.createGain();dry.gain.value=(1-(+$('delayMix').value))*(+$('delayDry').value);wet.gain.value=(+$('delayMix').value)*(+$('delayWet').value);delay.delayTime.value=.28;feedback.gain.value=.24;node.connect(dry);node.connect(delay);delay.connect(feedback);feedback.connect(delay);delay.connect(wet);dry.connect(sum);wet.connect(sum);node=sum;nodes.push(dry,wet,delay,feedback,sum)}
if(t.fx.reverb){const con=ctx.createConvolver(),wet=ctx.createGain(),dry=ctx.createGain(),sum=ctx.createGain();con.buffer=impulse(ctx,1.7,2.2);wet.gain.value=(+$('reverbMix').value)*(+$('reverbWet').value);dry.gain.value=(1-(+$('reverbMix').value))*(+$('reverbDry').value);node.connect(dry);node.connect(con);con.connect(wet);dry.connect(sum);wet.connect(sum);node=sum;nodes.push(con,wet,dry,sum)}
node=buildPluginChain(t,node,ctx,nodes);node.connect(pan);pan.connect(masterGain);source.onended=()=>{if(t.source===source){t.source=null;if(tracks.every(x=>!x.source)){playing=false;cancelAnimationFrame(raf);updateTransport()}}};t.source=source;t.gainNode=gain;t.panNode=pan;t.fxNodes=nodes;source.start(0,Math.min(t.offset,t.buffer.duration));}
function buildPluginChain(t,input,audioCtx,nodes){
let node=input;
for(const p of (t.pluginChain||[])){
 if(p.bypass)continue;
 const v=(key,def)=>Number.isFinite(Number(p.params?.[key]))?Number(p.params[key]):def;
 let n=null;
 if(p.type==='eq'){n=audioCtx.createBiquadFilter();n.type='peaking';n.frequency.value=v('frequency',1200);n.Q.value=v('q',1);n.gain.value=v('gain',0)}
 else if(p.type==='compressor'||p.type==='limiter'){n=audioCtx.createDynamicsCompressor();n.threshold.value=v('threshold',p.type==='limiter'?-4:-20);n.knee.value=v('knee',p.type==='limiter'?0:12);n.ratio.value=v('ratio',p.type==='limiter'?16:3);n.attack.value=v('attack',.008);n.release.value=v('release',.16)}
 else if(p.type==='saturation'){n=audioCtx.createWaveShaper();const drive=v('drive',2.4),curve=new Float32Array(2048);for(let i=0;i<curve.length;i++){const x=i*2/(curve.length-1)-1;curve[i]=Math.tanh(x*drive)/Math.tanh(drive)}n.curve=curve;n.oversample='2x'}
 else if(p.type==='deesser'){n=audioCtx.createBiquadFilter();n.type='peaking';n.frequency.value=v('frequency',6500);n.Q.value=1.3;n.gain.value=-v('reduction',5)}
 else if(p.type==='delay'||p.type==='flanger'||p.type==='chorus'){const d=audioCtx.createDelay(2),fb=audioCtx.createGain(),wet=audioCtx.createGain(),dry=audioCtx.createGain(),sum=audioCtx.createGain();d.delayTime.value=v('time',p.type==='flanger'?.008:p.type==='chorus'?.025:.28);fb.gain.value=v('feedback',p.type==='flanger'?.35:p.type==='chorus'?.18:.22);wet.gain.value=v('mix',p.type==='delay'?.28:.32);dry.gain.value=1-v('mix',p.type==='delay'?.28:.32);node.connect(dry);node.connect(d);d.connect(fb);fb.connect(d);d.connect(wet);dry.connect(sum);wet.connect(sum);n=sum;nodes.push(d,fb,wet,dry)}
 else if(p.type==='reverb'){const con=audioCtx.createConvolver(),wet=audioCtx.createGain(),dry=audioCtx.createGain(),sum=audioCtx.createGain();con.buffer=impulse(audioCtx,v('decay',1.6),v('damping',2.1));wet.gain.value=v('mix',.28);dry.gain.value=1-v('mix',.28);node.connect(dry);node.connect(con);con.connect(wet);dry.connect(sum);wet.connect(sum);n=sum;nodes.push(con,wet,dry)}
 else if(p.type==='phaser'){n=audioCtx.createBiquadFilter();n.type='allpass';n.frequency.value=v('frequency',950);n.Q.value=v('q',1.2)}
 else if(p.type==='stereo'){n=audioCtx.createGain();n.gain.value=v('width',1.05)}
 if(n){node.connect(n);node=n;nodes.push(n)}
}
return node
}
const pluginNames={eq:'Parametric EQ',compressor:'Compressor',saturation:'Saturation',flanger:'Flanger',chorus:'Chorus',phaser:'Phaser',delay:'Delay',reverb:'Reverb',deesser:'De-Esser',limiter:'Limiter',stereo:'Stereo Widener'};
const presetLibrary={
lead_clean:{name:'MKM Clean & Present Lead Vocal',kind:'lead',chain:['eq','compressor','deesser','reverb']},
lead_warm:{name:'MKM Warm Studio Lead Vocal',kind:'lead',chain:['eq','compressor','saturation','reverb']},
rap_forward:{name:'MKM Forward Rap Vocal',kind:'rap',chain:['eq','compressor','saturation','deesser']},
rap_gritty:{name:'MKM Gritty Rap Vocal',kind:'rap',chain:['eq','saturation','compressor','deesser']},
back_soft:{name:'MKM Smooth Backing Vocal',kind:'backing',chain:['eq','compressor','chorus','reverb']},
inst_balanced:{name:'MKM Balanced Instrumental',kind:'instrumental',chain:['eq','compressor','stereo']},
inst_wide:{name:'MKM Wide Instrumental',kind:'instrumental',chain:['eq','stereo','compressor']},
drum_punch:{name:'MKM Punchy Drum Bus',kind:'drums',chain:['eq','compressor','saturation']},
bass_control:{name:'MKM Controlled 808 & Bass',kind:'808',chain:['eq','saturation','compressor']},
keys_clear:{name:'MKM Clear Piano & Keys',kind:'piano',chain:['eq','compressor','reverb']},
guitar_natural:{name:'MKM Natural Guitar',kind:'guitar',chain:['eq','compressor','chorus']}
};
const pluginSettingDefs={
eq:[['frequency','Frequency',40,16000,1200,'Hz'],['gain','Gain',-18,18,0,'dB'],['q','Q / Bandwidth',.2,8,1,'']],
compressor:[['threshold','Threshold',-60,0,-18,'dB'],['ratio','Ratio',1,20,2,':1'],['attack','Attack',.001,.2,.008,'s'],['release','Release',.02,1,.16,'s']],
limiter:[['threshold','Ceiling / Threshold',-12,0,-4,'dB'],['ratio','Ratio',4,20,16,':1'],['attack','Attack',.001,.05,.008,'s'],['release','Release',.02,1,.16,'s']],
saturation:[['drive','Drive',1,8,1.2,'x']],
deesser:[['frequency','Target Frequency',2000,12000,6500,'Hz'],['reduction','Reduction',0,18,5,'dB']],
delay:[['time','Delay Time',.01,1,.28,'s'],['feedback','Feedback',0,.85,.22,''],['mix','Wet Mix',0,1,.15,'%']],
reverb:[['decay','Decay Time',.2,5,1.6,'s'],['damping','Damping',.5,5,2.1,''],['mix','Wet Mix',0,1,.28,'%']],
flanger:[['time','Delay Time',.001,.02,.008,'s'],['feedback','Feedback',0,.85,.35,''],['mix','Wet Mix',0,1,.15,'%']],
chorus:[['time','Delay Time',.005,.06,.025,'s'],['feedback','Feedback',0,.7,.18,''],['mix','Wet Mix',0,1,.32,'%']],
phaser:[['frequency','Center Frequency',100,5000,950,'Hz'],['q','Resonance',.2,8,1.2,'']],
stereo:[['width','Width Amount',1,1.5,1,'x']]
};
function renderPluginSettings(){
 const t=selected(),panel=$('pluginSettingsPanel'),controls=$('pluginSettingsControls'),title=$('pluginSettingsTitle'),hint=$('pluginSettingsHint');
 if(!panel||!controls)return;
 const p=t&&t.pluginChain?.[t.selectedPluginIndex];
 if(!p){title.textContent='PLUGIN SETTINGS';hint.textContent='';controls.innerHTML='<div class="plugin-settings-empty" aria-hidden="true">▤</div>';return}
 const name=pluginNames[p.type]||p.type,defs=pluginSettingDefs[p.type]||[];
 title.textContent=name.toUpperCase()+' · SETTINGS';hint.textContent=(p.bypass?'BYPASSED':'ACTIVE')+' · '+(t.name||'Channel');
 controls.innerHTML=defs.map(([key,label,min,max,def,unit])=>{
  const value=Number.isFinite(Number(p.params?.[key]))?Number(p.params[key]):def;
  const step=(max-min)>100?1:((max-min)>10?.1:.001);
  const shown=unit==='%'?Math.round(value*100)+'%':(unit==='s'?value.toFixed(3)+' s':(unit==='Hz'?Math.round(value)+' Hz':(unit==='dB'?value.toFixed(1)+' dB':(unit===':1'?value.toFixed(1)+':1':value.toFixed(2)+(unit||'')))));
  return '<div class="plugin-setting"><label for="pluginParam_'+key+'">'+label+' <output>'+shown+'</output></label><input id="pluginParam_'+key+'" type="range" min="'+min+'" max="'+max+'" step="'+step+'" value="'+value+'" data-plugin-param="'+key+'" aria-label="'+label+'"></div>'
 }).join('')||'<div class="plugin-settings-empty">No adjustable controls are available for this processor.</div>';
}
function renderPluginRack(){
 const t=selected(),list=$('rackPluginList');if(!list)return;list.innerHTML='';
 $('rackManual').classList.toggle('active',!t?.autoMode);$('rackAutomatic').classList.toggle('active',!!t?.autoMode);
 if(!t){list.innerHTML='';renderPluginSettings();return}
 if(!t.pluginChain.length){list.innerHTML='';t.selectedPluginIndex=-1;renderPluginSettings();return}
 if(!Number.isInteger(t.selectedPluginIndex)||t.selectedPluginIndex<0||t.selectedPluginIndex>=t.pluginChain.length)t.selectedPluginIndex=0;
 t.pluginChain.forEach((p,i)=>{
  const row=document.createElement('div');row.className='plugin-item'+(i===t.selectedPluginIndex?' selected-plugin':'');
  row.innerHTML='<span title="'+pluginNames[p.type]+'">'+(i+1)+'. '+pluginNames[p.type]+'</span><button class="plugin-bypass" data-plugin-action="bypass" data-index="'+i+'" title="Bypass">'+(p.bypass?'OFF':'ON')+'</button><button data-plugin-action="up" data-index="'+i+'" title="Move up">↑</button><button data-plugin-action="down" data-index="'+i+'" title="Move down">↓</button><button data-plugin-action="remove" data-index="'+i+'" title="Remove">×</button>';
  list.appendChild(row)
 });
 renderPluginSettings();
}
function restartSelectedChain(){if(playing&&ctx){const p=position();tracks.forEach(x=>{if(x.buffer){x.offset=p%x.buffer.duration;connectTrack(x)}});startedAt=ctx.currentTime;pausedAt=p}renderPluginRack();status('Channel plugin chain updated for '+(selected()?.name||'channel')+'.','good')}
function insertPlugin(type){const t=selected();if(!t)return status('Add or select a channel first.','error');if(!pluginNames[type])return;t.pluginChain.push({type,bypass:false,params:{}});t.selectedPluginIndex=t.pluginChain.length-1;t.autoMode=false;restartSelectedChain()}
function applyAutoPreset(){const t=selected();if(!t?.buffer)return status('Select a channel containing audio before loading a preset.','error');const id=$('rackAutomaticChoice').value,p=presetLibrary[id];if(!p)return;const recommended=t.recommendedPreset;if(recommended&&recommended!==id){$('rackAnalysisReport').innerHTML+='<br><span class="metric">You selected a different preset from the analysis recommendation.</span>'}t.pluginChain=p.chain.map(type=>{const defs=pluginSettingDefs[type]||[],params={};defs.forEach(([key,label,min,max,def])=>params[key]=def);if(type==='eq')params.gain=0;if(type==='compressor'){params.threshold=-18;params.ratio=2}if(type==='saturation')params.drive=1.2;if(type==='reverb'||type==='delay'||type==='chorus'||type==='flanger')params.mix=.15;if(type==='stereo')params.width=1;return{type,bypass:false,params}});t.selectedPluginIndex=0;t.autoMode=true;t.appliedPreset=id;restartSelectedChain();status('Loaded '+p.name+' on '+t.name+'. Adjust or bypass each inserted processor as needed.','good')}
function impulse(c,duration,decay){const rate=c.sampleRate,len=Math.floor(rate*duration),b=c.createBuffer(2,len,rate);for(let ch=0;ch<2;ch++){const a=b.getChannelData(ch);for(let i=0;i<len;i++)a[i]=(Math.random()*2-1)*Math.pow(1-i/len,decay)}return b}
function position(){if(!playing)return pausedAt;return pausedAt+(ctx?ctx.currentTime-startedAt:0)}
function play(){try{ensureAudio();if(!tracks.some(t=>t.buffer)){status('Import an audio file first, or record a track.','error');return}if(playing)return;const p=position();tracks.forEach(t=>{if(t.buffer){t.offset=p%t.buffer.duration;connectTrack(t)}});startedAt=ctx.currentTime;pausedAt=p;playing=true;updateTransport();clockLoop()}catch(e){status(e.message,'error')}}
function pause(){if(!playing)return;pausedAt=position();tracks.forEach(clearSource);playing=false;updateTransport()}
function stop(){tracks.forEach(t=>{clearSource(t);t.offset=0});playing=false;pausedAt=0;updateTransport();$('clock').textContent='00:00.0'}
function clockLoop(){const tick=()=>{if(!playing)return;let p=position();if(loopOn){const max=Math.max(0,...tracks.map(t=>t.buffer?.duration||0));if(max&&p>=max){stop();play();return}}$('clock').textContent=formatTime(p);updateWavePlayheads(p);if(tracks.every(t=>!t.buffer||p>=t.buffer.duration)){stop();return}raf=requestAnimationFrame(tick)};tick()}
function formatTime(s){const tenths=Math.max(0,Math.floor((Number(s)||0)*10+1e-7));const m=Math.floor(tenths/600),sec=((tenths%600)/10).toFixed(1).padStart(4,'0');return String(m).padStart(2,'0')+':'+sec}
function updateTransport(){$('play').classList.toggle('active',!!playing);$('play').setAttribute('aria-pressed',playing?'true':'false');$('pause').classList.toggle('active',!playing&&pausedAt>0);updateWavePlayheads(playing?position():pausedAt)}
function updateWavePlayheads(p){
 document.querySelectorAll('.track').forEach(row=>{
  const canvas=row.querySelector('.wave-canvas:not(.live-wave)'),head=row.querySelector('.wave-playhead'),fill=row.querySelector('.wave-progress');
  if(!canvas||!head||!fill)return;
  const t=tracks.find(x=>x.id===row.dataset.id),duration=t?.buffer?.duration||0,ratio=duration?Math.max(0,Math.min(1,p/duration)):0;
  const x=canvas.offsetLeft+canvas.clientWidth*ratio;
  head.style.left=x+'px';head.style.top=canvas.offsetTop+'px';head.style.height=canvas.clientHeight+'px';
  fill.style.left=canvas.offsetLeft+'px';fill.style.top=canvas.offsetTop+'px';fill.style.width=(canvas.clientWidth*ratio)+'px';fill.style.height=canvas.clientHeight+'px';
  head.classList.toggle('playing',!!(playing||pausedAt>0)&&ratio<1);fill.classList.toggle('playing',!!(playing||pausedAt>0)&&ratio>0);
 });
}
function drawWave(canvas,buffer){const c=canvas.getContext('2d'),w=canvas.width= Math.max(250,canvas.clientWidth*devicePixelRatio),h=canvas.height=canvas.clientHeight*devicePixelRatio;c.clearRect(0,0,w,h);c.strokeStyle='#48cbd8';c.lineWidth=1;const data=buffer.getChannelData(0),step=Math.max(1,Math.floor(data.length/w));c.beginPath();for(let x=0;x<w;x++){let min=1,max=-1;for(let j=0;j<step;j++){const v=data[x*step+j]||0;if(v<min)min=v;if(v>max)max=v}c.moveTo(x,(1+min)*h/2);c.lineTo(x,(1+max)*h/2)}c.stroke();c.strokeStyle='#ffffff22';c.beginPath();c.moveTo(0,h/2);c.lineTo(w,h/2);c.stroke()}
function render(){const rackPanel=$('rackMiniPanel'),activeTrack=tracks.find(t=>t.id===selectedId);if(rackPanel){if(activeTrack){const accent=getComputedStyle(document.querySelector('.track')||document.body).getPropertyValue('--track-accent').trim()||'#55d9e8';const trackIndex=tracks.indexOf(activeTrack);const accents=['#55d9e8','#ad8cff','#f3b86d','#67d79b','#ee82b6'];rackPanel.style.setProperty('--connected-track-accent',accents[trackIndex%accents.length]);rackPanel.classList.add('channel-connected');}else{rackPanel.classList.remove('channel-connected');rackPanel.style.removeProperty('--connected-track-accent')}}const root=$('tracks');root.innerHTML='';tracks.forEach((t,i)=>{const row=document.createElement('article');row.className='track'+(t.id===selectedId?' selected':'')+(recordingTrackId===t.id?' recording':'');row.dataset.id=t.id;row.innerHTML=`<div class="track-controls"><div class="track-top"><span class="track-name" title="${escapeHtml(t.name)}">${escapeHtml(t.name)}</span><span style="font-size:9px;color:#8ea4c1">CH ${i+1}</span></div><div class="track-buttons"><button data-act="import">IMPORT</button><button data-act="rec" class="record-btn ${recordingTrackId===t.id?'recording':''}" aria-pressed="${recordingTrackId===t.id}">REC</button><button data-act="solo" class="${t.solo?'active':''}">S</button><button data-act="mute" class="${t.mute?'active':''}">M</button><button data-act="remove">×</button></div><div class="knob-row"><label>VOLUME <input data-knob="gain" type="range" min="0" max="1.5" step=".01" value="${t.gain}"></label><label>PAN <input data-knob="pan" type="range" min="-1" max="1" step=".01" value="${t.pan}"></label></div><div class="route-row"><select data-route><option>MASTER</option></select><button data-act="fx">FX</button></div></div><div class="track-wave"><div class="wave-head"><span>${escapeHtml(t.fileName||'Empty channel')}</span><span>${t.buffer?formatTime(t.buffer.duration):'NO AUDIO'}</span></div>${t.buffer?'<canvas class="wave-canvas"></canvas><div class="wave-progress"></div><div class="wave-playhead"></div>':(recordingTrackId===t.id?'<canvas class="wave-canvas live-wave"></canvas>':'<div class="wave-empty">Import audio or press REC to create a waveform</div>')}<div class="track-actions"><button data-act="analyze" class="${t.analyzed?'active':''}">${t.analyzed?'ANALYZED ✓':'Analyze'}</button><button data-act="normalize" class="${t.normalized?'active':''}">${t.normalized?'NORMALIZED ✓':'Normalize'}</button><button data-act="cleanup">Clean Up</button><span class="status">${t.buffer?'READY':'WAITING FOR AUDIO'}</span></div></div>`;root.appendChild(row);if(t.buffer)drawWave(row.querySelector('canvas'),t.buffer);else if(recordingTrackId===t.id)startLiveWave(row.querySelector('canvas'))});updateWavePlayheads(playing?position():pausedAt);$('trackCount').textContent=tracks.length+' CHANNEL'+(tracks.length===1?'':'S');const rackCount=$('rackMiniCount');if(rackCount)rackCount.textContent=tracks.length+' channel'+(tracks.length===1?'':'s')+' available';schedulePersistence();}
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
async function loadFiles(files,trackId){const list=[...files];if(!list.length)return;ensureAudio();for(let i=0;i<list.length;i++){const f=list[i];const t=i===0?tracks.find(x=>x.id===trackId)||makeTrack():makeTrack(f.name.replace(/\.[^.]+$/,''));try{const ab=await f.arrayBuffer();t.buffer=await ctx.decodeAudioData(ab.slice(0));t.analyzed=false;t.normalized=false;t.duration=t.buffer.duration;t.fileName=f.name;t.name=f.name.replace(/\.[^.]+$/,'').slice(0,28);t.offset=0;status('Loaded '+f.name+' · '+formatTime(t.duration),'good')}catch(e){status('Could not decode '+f.name+': '+e.message,'error')} }selectedId=trackId||tracks[tracks.length-1].id;render()}
function chooseFile(id){importTargetId=id;$('filePicker').value='';$('filePicker').click()}
function selected(){return tracks.find(t=>t.id===selectedId)||tracks[0]}
function refreshFx(){const t=selected();if(!t)return;['eq','comp','delay','reverb'].forEach(k=>t.fx[k]=$('fx'+k[0].toUpperCase()+k.slice(1)).checked);if(playing){const p=position();tracks.forEach(x=>{if(x.buffer){x.offset=p%x.buffer.duration;connectTrack(x)}});startedAt=ctx.currentTime;pausedAt=p}status('Effects chain updated for '+t.name,'good')}
function selectTrack(id){selectedId=id;const t=selected();if(!t)return;['eq','comp','delay','reverb'].forEach(k=>$('fx'+k[0].toUpperCase()+k.slice(1)).checked=!!t.fx[k]);render();renderPluginRack()}
function setRecordingUI(active){['record','recordBottom'].forEach(id=>{const b=$(id);b.classList.toggle('recording',active);b.setAttribute('aria-pressed',String(active));b.title=active?'Recording microphone — press to stop':'Record from microphone'});document.querySelectorAll('[data-act="rec"]').forEach(b=>{const on=active&&b.closest('.track')?.dataset.id===recordingTrackId;b.classList.toggle('recording',on);b.setAttribute('aria-pressed',String(on))})}
function startLiveWave(canvas){if(!micAnalyser||!canvas)return;cancelAnimationFrame(liveWaveRAF);const c=canvas.getContext('2d'),data=new Uint8Array(micAnalyser.fftSize);const tick=()=>{if(!micAnalyser||recordingTrackId===null)return;const w=canvas.width=Math.max(250,canvas.clientWidth*devicePixelRatio),h=canvas.height=canvas.clientHeight*devicePixelRatio;micAnalyser.getByteTimeDomainData(data);c.clearRect(0,0,w,h);c.strokeStyle=getComputedStyle(canvas.closest('.track')).getPropertyValue('--track-accent').trim()||'#55d9e8';c.lineWidth=1.6*devicePixelRatio;c.beginPath();for(let i=0;i<data.length;i++){const x=i/(data.length-1)*w,y=(data[i]/255)*h;i?c.lineTo(x,y):c.moveTo(x,y)}c.stroke();c.strokeStyle='#ffffff22';c.beginPath();c.moveTo(0,h/2);c.lineTo(w,h/2);c.stroke();liveWaveRAF=requestAnimationFrame(tick)};tick()}
async function record(){try{ensureAudio();if(recorder&&recorder.state==='recording'){recorder.stop();return}const t=selected()||makeTrack('Recording');recordingTrackId=t.id;mediaStream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false}});recordChunks=[];micSource=ctx.createMediaStreamSource(mediaStream);micAnalyser=ctx.createAnalyser();micAnalyser.fftSize=2048;micSource.connect(micAnalyser);recorder=new MediaRecorder(mediaStream);recorder.ondataavailable=e=>{if(e.data.size)recordChunks.push(e.data)};recorder.onstop=async()=>{cancelAnimationFrame(liveWaveRAF);try{const blob=new Blob(recordChunks,{type:recorder.mimeType||'audio/webm'});const ab=await blob.arrayBuffer();const decoded=await ctx.decodeAudioData(ab);t.buffer=decoded;t.analyzed=false;t.normalized=false;t.duration=decoded.duration;t.fileName='Microphone recording';t.name='Recording '+new Date().toLocaleTimeString();t.offset=0;status('Recording saved directly to '+t.name,'good')}catch(e){status('Recording was captured but could not be decoded: '+e.message,'error')}finally{mediaStream?.getTracks().forEach(x=>x.stop());try{micSource?.disconnect();micAnalyser?.disconnect()}catch{}mediaStream=null;micSource=null;micAnalyser=null;recordingTrackId=null;setRecordingUI(false);render()}};recorder.start(100);setRecordingUI(true);render();status('Recording live microphone input. Press either REC button to stop and save to this channel.','good')}catch(e){cancelAnimationFrame(liveWaveRAF);mediaStream?.getTracks().forEach(x=>x.stop());mediaStream=null;micSource=null;micAnalyser=null;recordingTrackId=null;setRecordingUI(false);render();status('Microphone unavailable: '+e.message,'error')}}
function normalizeTrack(t){if(!t?.buffer)return status('Select a channel with audio first.','error');const b=t.buffer;let peak=0;for(let c=0;c<b.numberOfChannels;c++){const a=b.getChannelData(c);for(let i=0;i<a.length;i++)peak=Math.max(peak,Math.abs(a[i]))}if(!peak)return status('This track is silent.','error');const out=ctx.createBuffer(b.numberOfChannels,b.length,b.sampleRate);const scale=.94/peak;for(let c=0;c<b.numberOfChannels;c++){const src=b.getChannelData(c),dst=out.getChannelData(c);for(let i=0;i<src.length;i++)dst[i]=src[i]*scale}t.buffer=out;t.normalized=true;render();status('NORMALIZED ✓ '+t.name+' — peak level set to -0.5 dBFS.','good')}
async function renderChannelForAnalysis(t){
 const source=t.buffer;
 if(!source)return source;
 const hasFx=Object.values(t.fx||{}).some(Boolean);
 const hasPlugins=(t.pluginChain||[]).some(p=>!p.bypass);
 if(!hasFx&&!hasPlugins)return source;
 const channels=source.numberOfChannels,rate=source.sampleRate;
 const tail=(t.fx?.delay||t.fx?.reverb||(t.pluginChain||[]).some(p=>!p.bypass&&['delay','reverb','chorus','flanger'].includes(p.type)))?2.25:0;
 const offline=new OfflineAudioContext(channels,source.length+Math.ceil(rate*tail),rate);
 const src=offline.createBufferSource(),gain=offline.createGain(),pan=offline.createStereoPanner(),nodes=[];
 src.buffer=source;
 gain.gain.value=(t.mute||(soloId&&soloId!==t.id))?0:(Number.isFinite(t.gain)?t.gain:1);
 pan.pan.value=Number.isFinite(t.pan)?t.pan:0;
 src.connect(gain);
 let node=gain;
 if(t.fx?.eq){
  const low=offline.createBiquadFilter(),mid=offline.createBiquadFilter(),high=offline.createBiquadFilter();
  low.type='lowshelf';low.frequency.value=180;low.gain.value=+$('eqLow').value;
  mid.type='peaking';mid.frequency.value=1000;mid.Q.value=.8;mid.gain.value=+$('eqMid').value;
  high.type='highshelf';high.frequency.value=5000;high.gain.value=+$('eqHigh').value;
  node.connect(low);low.connect(mid);mid.connect(high);node=high;nodes.push(low,mid,high);
 }
 if(t.fx?.comp){
  const c=offline.createDynamicsCompressor(),makeup=offline.createGain();
  c.threshold.value=+$('compThreshold').value;c.ratio.value=+$('compRatio').value;c.attack.value=.01;c.release.value=.18;
  makeup.gain.value=Math.pow(10,+$('compGain').value/20);
  node.connect(c);c.connect(makeup);node=makeup;nodes.push(c,makeup);
 }
 if(t.fx?.delay){
  const dry=offline.createGain(),wet=offline.createGain(),delay=offline.createDelay(2),feedback=offline.createGain(),sum=offline.createGain();
  dry.gain.value=(1-(+$('delayMix').value))*(+$('delayDry').value);
  wet.gain.value=(+$('delayMix').value)*(+$('delayWet').value);
  delay.delayTime.value=.28;feedback.gain.value=.24;
  node.connect(dry);node.connect(delay);delay.connect(feedback);feedback.connect(delay);delay.connect(wet);
  dry.connect(sum);wet.connect(sum);node=sum;nodes.push(dry,wet,delay,feedback,sum);
 }
 if(t.fx?.reverb){
  const con=offline.createConvolver(),wet=offline.createGain(),dry=offline.createGain(),sum=offline.createGain();
  con.buffer=impulse(offline,1.7,2.2);
  wet.gain.value=(+$('reverbMix').value)*(+$('reverbWet').value);
  dry.gain.value=(1-(+$('reverbMix').value))*(+$('reverbDry').value);
  node.connect(dry);node.connect(con);con.connect(wet);dry.connect(sum);wet.connect(sum);node=sum;nodes.push(con,wet,dry,sum);
 }
 node=buildPluginChain(t,node,offline,nodes);
 node.connect(pan);pan.connect(offline.destination);src.start(0);
 return await offline.startRendering();
}
function measureAudio(b){
 const n=b.length,ch=b.numberOfChannels,rate=b.sampleRate;let sum=0,peak=0,clipped=0;
 for(let c=0;c<ch;c++){const a=b.getChannelData(c);for(let i=0;i<n;i++){const v=a[i];sum+=v*v;const av=Math.abs(v);if(av>peak)peak=av;if(av>=.999)clipped++}}
 const rms=Math.sqrt(sum/(n*ch)),rmsDb=20*Math.log10(Math.max(rms,1e-9)),peakDb=20*Math.log10(Math.max(peak,1e-9)),crest=peakDb-rmsDb,clipPct=clipped/(n*ch)*100;
 // Windowed FFT broad-band energy replaces the old incorrectly sampled
 // five-frequency estimate. Bands are 20–250 Hz, 250 Hz–4 kHz, and 4–11.025 kHz.
 const targetRate=22050,fftSize=4096,hop=2048,half=fftSize>>1,totalSamples=Math.max(1,Math.floor(b.duration*targetRate));
 const totalFrames=Math.max(1,Math.ceil(totalSamples/hop)),frameCount=Math.min(96,totalFrames),powers=[0,0,0];
 const starts=Array.from({length:frameCount},(_,i)=>Math.floor(i*(totalFrames-1)/Math.max(1,frameCount-1))*hop);
 const real=new Float64Array(fftSize),imag=new Float64Array(fftSize),window=new Float64Array(fftSize),reverse=new Uint16Array(fftSize);
 for(let i=0;i<fftSize;i++){window[i]=.5-.5*Math.cos(2*Math.PI*i/(fftSize-1));let x=i,r=0;for(let bit=fftSize>>1;bit;bit>>=1){r=(r<<1)|(x&1);x>>=1}reverse[i]=r;}
 for(let c=0;c<ch;c++){
  const data=b.getChannelData(c);
  for(const frameStart of starts){
   for(let i=0;i<fftSize;i++){
    const pos=(frameStart+i)*rate/targetRate,idx=Math.floor(pos),frac=pos-idx,a=idx<n?data[idx]:0,z=idx+1<n?data[idx+1]:0;
    real[reverse[i]]=(a+(z-a)*frac)*window[i];imag[reverse[i]]=0;
   }
   for(let size=2;size<=fftSize;size<<=1){
    const angle=-2*Math.PI/size,stepR=Math.cos(angle),stepI=Math.sin(angle),mid=size>>1;
    for(let base=0;base<fftSize;base+=size){
     let wr=1,wi=0;
     for(let j=0;j<mid;j++){
      const even=base+j,odd=even+mid,tr=wr*real[odd]-wi*imag[odd],ti=wr*imag[odd]+wi*real[odd];
      real[odd]=real[even]-tr;imag[odd]=imag[even]-ti;real[even]+=tr;imag[even]+=ti;
      const nextR=wr*stepR-wi*stepI;wi=wr*stepI+wi*stepR;wr=nextR;
     }
    }
   }
   for(let k=1;k<half;k++){
    const hz=k*targetRate/fftSize,p=real[k]*real[k]+imag[k]*imag[k];
    if(hz>=20&&hz<250)powers[0]+=p;else if(hz>=250&&hz<4000)powers[1]+=p;else if(hz>=4000&&hz<=targetRate/2)powers[2]+=p;
   }
  }
 }
 const total=Math.max(1e-20,powers[0]+powers[1]+powers[2]),ratio=v=>100*v/total;
 let corr=1,width=0;if(ch>1){const l=b.getChannelData(0),r=b.getChannelData(1),stride=Math.max(1,Math.floor(rate/12000));let xy=0,ll=0,rr=0;for(let i=0;i<n;i+=stride){xy+=l[i]*r[i];ll+=l[i]*l[i];rr+=r[i]*r[i]}corr=xy/Math.sqrt(Math.max(1e-12,ll*rr));width=Math.sqrt(Math.max(0,1-Math.min(1,Math.abs(corr))))}
 const windows=[],win=Math.max(1,Math.floor(rate*.05));for(let s=0;s<n;s+=win){let v=0,k=0;for(let c=0;c<ch;c++){const a=b.getChannelData(c),end=Math.min(n,s+win);for(let i=s;i<end;i++){v+=a[i]*a[i];k++}}if(k)windows.push(Math.sqrt(v/k))}
 windows.sort((a,b)=>a-b);const noiseDb=20*Math.log10(Math.max(1e-9,windows[Math.floor(windows.length*.05)]||0));
 return {rmsDb,peakDb,crest,clipPct,bassPct:ratio(powers[0]),midPct:ratio(powers[1]),highPct:ratio(powers[2]),corr,width,noiseDb,channels:ch,rate,duration:b.duration};
}
function analysisQuality(m,score,relativeGain=0){
 if(m.rmsDb<-65||m.peakDb<-60||m.clipPct>.1||m.peakDb>-.1||m.rmsDb>-3||m.corr<-.35||score<55||relativeGain>6)return 'POOR';
 if(m.clipPct>.005||m.peakDb>-1||m.rmsDb>-9||m.rmsDb<-36||m.crest<5||m.crest>22||m.corr<-.05||score<80||relativeGain>3)return 'FAIR';
 return 'GOOD';
}
function analysisScore(m,source){
 let score=100;
 if(m.rmsDb<-65||m.peakDb<-60)return 0;
 if(m.clipPct>.1)score-=45;else if(m.clipPct>.005)score-=25;else if(m.clipPct>.001)score-=10;
 if(m.peakDb>-.1)score-=35;else if(m.peakDb>-.5)score-=25;else if(m.peakDb>-1)score-=16;else if(m.peakDb>-3)score-=7;
 if(m.rmsDb>-3)score-=35;else if(m.rmsDb>-6)score-=25;else if(m.rmsDb>-9)score-=16;else if(m.rmsDb>-12)score-=7;else if(m.rmsDb<-36)score-=12;else if(m.rmsDb<-30)score-=6;
 if(m.crest<5)score-=22;else if(m.crest>22)score-=12;
 if(m.corr<-.35)score-=25;else if(m.corr<-.05)score-=12;
 const relativeGain=source?m.rmsDb-source.rmsDb:0;
 if(relativeGain>6)score-=35;else if(relativeGain>3)score-=20;else if(relativeGain>1.5)score-=10;
 return Math.max(0,Math.min(100,Math.round(score)));
}

async function requestAIMixAnalysis(buffer, metrics) {
 const sampleRate=22050,seconds=Math.min(25,buffer.duration),frames=Math.max(1,Math.floor(seconds*sampleRate));
 const offline=new OfflineAudioContext(2,frames,sampleRate),source=offline.createBufferSource();
 source.buffer=buffer;source.connect(offline.destination);source.start(0,0,seconds);
 const wav=pcmWav(await offline.startRendering());
 if(wav.size>4000000)throw new Error("Prepared listening sample is too large. Try a shorter clip.");
 const bytes=new Uint8Array(await wav.arrayBuffer());let binary="";
 for(let i=0;i<bytes.length;i+=32768)binary+=String.fromCharCode(...bytes.subarray(i,i+32768));
 const response=await fetch("/api/studio/ai-mix-analysis",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({audioBase64:btoa(binary),metrics:{duration:seconds,sampleRate,channels:2,rmsDb:metrics.rmsDb,peakDb:metrics.peakDb,crest:metrics.crest,bassPct:metrics.bassPct,corr:metrics.corr,clipPct:metrics.clipPct}})});
 const result=await response.json().catch(()=>({}));
 if(!response.ok||!result.success)throw new Error(result.message||"AI listening analysis failed.");
 return result.analysis;
}
function renderAIMixFindings(ai) {
 if(!ai)return "";
 const safe=s=>escapeHtml(String(s||"")),rows=[];
 if(ai.summary)rows.push('<span class="metric"><strong>AI LISTENING SUMMARY</strong><br>'+safe(ai.summary)+'</span>');
 if(ai.source_type)rows.push('<span class="metric">SOURCE: '+safe(ai.source_type)+'</span>');
 if(ai.detected_issues?.length){rows.push('<span class="metric"><strong>WHAT THE AI HEARD</strong></span>');ai.detected_issues.forEach(x=>rows.push('<span class="metric">• '+safe(x.issue)+' — '+safe(x.evidence)+' ('+Math.round((x.confidence||0)*100)+'% confidence)</span>'));}
 if(ai.recommendations?.length){rows.push('<span class="metric"><strong>RELEVANT PROCESSORS ONLY</strong></span>');ai.recommendations.forEach(x=>rows.push('<span class="metric"><strong>'+safe(x.processor)+'</strong> · '+safe(x.reason)+'<br>Starting point: '+safe(x.starting_settings)+(x.priority?' · '+safe(x.priority):'')+'</span>'));}
 else rows.push('<span class="metric">No additional processing is recommended from this listening pass. Keep the current sound and confirm by listening.</span>');
 if(ai.do_not_change?.length)rows.push('<span class="metric"><strong>LEAVE THESE ALONE</strong><br>'+ai.do_not_change.map(safe).join(' · ')+'</span>');
 return rows.join("");
}

async function analyze(t){
 if(!t?.buffer){
  $('rackAnalysisReport').innerHTML='<strong>No audio loaded</strong><span class="metric">Import or record audio on the selected channel, then analyze again.</span>';
  $('analysisOverlay').classList.add('open');$('analysisOverlay').setAttribute('aria-hidden','false');
  return status('No audio is loaded on the selected channel.','error');
 }
 const button=$('rackAnalyze');button.disabled=true;
 status('Analyzing the selected channel, including its active channel effects and inserted processors…');
 try{
  const sourceMetrics=measureAudio(t.buffer);
  const rendered=await renderChannelForAnalysis(t);
  const m=measureAudio(rendered),previous=t.lastAnalysis||null;
  const hasActive=Object.values(t.fx||{}).some(Boolean)||(t.pluginChain||[]).some(p=>!p.bypass);
  const relativeGain=m.rmsDb-sourceMetrics.rmsDb,score=analysisScore(m,sourceMetrics),technicalStatus=analysisQuality(m,score,relativeGain);
  // Do not select an automatic preset from a single spectral ratio.
  t.recommendedPreset=null;t.analyzed=true;
  const activePlugins=(t.pluginChain||[]).filter(p=>!p.bypass);
  const pluginValue=(type,key,fallback)=>{const p=activePlugins.find(x=>x.type===type);return p&&Number.isFinite(Number(p.params?.[key]))?Number(p.params[key]):fallback};
  const fmt=(v,d=1)=>Number(v).toFixed(d);
  const stage=hasActive?'FULL CHANNEL CHAIN':'SOURCE AUDIO';
  const lines=[];
  lines.push('<strong>TECHNICAL READINESS: '+technicalStatus+' · '+score+'/100</strong>');
  lines.push('<span class="metric">AUTO PRESET: WITHHELD — technical measurements alone cannot choose a safe preset.</span>');
  lines.push('<span class="metric"><strong>TECHNICAL MEASUREMENTS</strong></span>');
  lines.push('<span class="metric">Peak '+fmt(m.peakDb)+' dBFS · RMS '+fmt(m.rmsDb)+' dBFS · Crest '+fmt(m.crest)+' dB · Bass-band energy '+fmt(m.bassPct)+'% · Stereo correlation '+fmt(m.corr,2)+'</span>');
  let ai=null,aiWarning='';
  try{status('Preparing a short audio excerpt for AI listening analysis…');ai=await requestAIMixAnalysis(rendered,m);t.aiMixAnalysis=ai;}
  catch(aiError){aiWarning=aiError.message;t.aiMixAnalysis=null;}
  if(ai){lines.push('<span class="metric"><strong>MIX QUALITY: AI LISTENING REVIEW COMPLETED</strong><br>The score above measures technical readiness, not subjective sound quality.</span>');lines.push(renderAIMixFindings(ai));}
  else lines.push('<span class="metric"><strong>MIX QUALITY: NOT VERIFIED</strong><br><strong>AI LISTENING ANALYSIS UNAVAILABLE</strong><br>'+escapeHtml(aiWarning||'Objective DSP measurements are shown above.')+'</span>');
  if(activePlugins.length)lines.push('<span class="metric">ACTIVE INSERTS: '+activePlugins.map(p=>escapeHtml(pluginNames[p.type]||p.type)).join(' · ')+'</span>');
  if(sourceMetrics.clipPct>.005)lines.push('<span class="metric">NOTE: SOURCE clipping detected ('+fmt(sourceMetrics.clipPct,3)+'%). A preset cannot restore clipped audio.</span>');
  if(m.clipPct>.005)lines.push('<span class="metric">WARNING: OUTPUT clipping remains after the active channel chain ('+fmt(m.clipPct,3)+'%). Reduce processing or gain.</span>');
  if(relativeGain>3)lines.push('<span class="metric">WARNING: Processing raised average level by '+fmt(relativeGain)+' dB. This is penalized in the score; reduce gain or processor intensity.</span>');
  if(m.corr<-.05)lines.push('<span class="metric">NOTE: Check stereo phase and mono compatibility.</span>');
  if(technicalStatus==='GOOD')lines.push('<span class="metric">Measured technical levels are within the configured range. This is not a substitute for listening review.</span>');
  else if(technicalStatus==='FAIR')lines.push('<span class="metric">Some technical levels need attention. Use the manual values above and re-analyze.</span>');
  else lines.push('<span class="metric">Major technical issue detected. Do not load a louder chain; correct gain, clipping or phase first.</span>');
  $('rackAnalysisReport').innerHTML=lines.join('');
  t.lastAnalysis=m;t.lastAnalysisStage=stage;t.lastAnalysisSource=sourceMetrics;
  $('analysisOverlay').classList.add('open');$('analysisOverlay').setAttribute('aria-hidden','false');
  const rack=$('rackMiniPanel'),trigger=$('rackAnalyze'),overlay=$('analysisOverlay'),popup=overlay.querySelector('.analysis-popup');
  if(rack&&trigger&&popup){const rackRect=rack.getBoundingClientRect(),triggerRect=trigger.getBoundingClientRect();overlay.style.top='0';overlay.style.left='0';overlay.style.right='0';overlay.style.bottom='0';const desiredTop=triggerRect.top-rackRect.top-popup.offsetHeight-6;popup.style.top=Math.max(4,desiredTop)+'px';popup.style.right='4px';popup.style.left='auto';}
  render();renderPluginRack();status(ai?'AI listening analysis and DSP checks completed for '+t.name+'.':'DSP checks completed; AI listening analysis unavailable.','good');
 }catch(e){
  status('Analysis could not complete: '+e.message,'error');
  $('rackAnalysisReport').innerHTML='<strong>ANALYSIS ERROR</strong><span class="metric">'+escapeHtml(e.message)+'</span>';
  $('analysisOverlay').classList.add('open');$('analysisOverlay').setAttribute('aria-hidden','false');
 }finally{button.disabled=false}
}
function cleanup(t){if(!t?.buffer)return status('Import audio before cleanup.','error');const sameOpen=$('cleanupPanel').classList.contains('open')&&selectedId===t.id;if(sameOpen){$('cleanupPanel').classList.remove('open');return}$('cleanupPanel').classList.add('open');$('cleanupPanel').scrollIntoView({behavior:'smooth',block:'nearest'});status('Adjust the cleanup controls, then apply them to '+t.name+'.','good')}
function pcmWav(buffer){const ch=buffer.numberOfChannels,len=buffer.length,rate=buffer.sampleRate,bytes=2,dataSize=len*ch*bytes,ab=new ArrayBuffer(44+dataSize),v=new DataView(ab);const str=(o,s)=>{for(let i=0;i<s.length;i++)v.setUint8(o+i,s.charCodeAt(i))};str(0,'RIFF');v.setUint32(4,36+dataSize,true);str(8,'WAVE');str(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,ch,true);v.setUint32(24,rate,true);v.setUint32(28,rate*ch*bytes,true);v.setUint16(32,ch*bytes,true);v.setUint16(34,16,true);str(36,'data');v.setUint32(40,dataSize,true);let o=44;for(let i=0;i<len;i++)for(let c=0;c<ch;c++){let s=Math.max(-1,Math.min(1,buffer.getChannelData(c)[i]));v.setInt16(o,s<0?s*32768:s*32767,true);o+=2}return new Blob([ab],{type:'audio/wav'})}
async function exportMix(){try{const active=tracks.filter(t=>t.buffer);if(!active.length)return status('Nothing to export. Import or record audio first.','error');status('Rendering mix offline…');const duration=Math.max(...active.map(t=>t.buffer.duration)),rate=active[0].buffer.sampleRate,channels=stereo?2:1,off=new OfflineAudioContext(channels,Math.ceil(duration*rate),rate);const mg=off.createGain(),mp=off.createStereoPanner(),lim=off.createDynamicsCompressor();mg.gain.value=+$('masterVol').value;mp.pan.value=+$('masterPan').value;lim.threshold.value=$('limiterToggle').classList.contains('active')?-1:0;lim.ratio.value=12;mg.connect(mp);mp.connect(lim);lim.connect(off.destination);for(const t of active){const src=off.createBufferSource(),g=off.createGain(),p=off.createStereoPanner();src.buffer=t.buffer;g.gain.value=(t.mute||(soloId&&soloId!==t.id)?0:t.gain);p.pan.value=t.pan;src.connect(g);const exportNodes=[];const processed=buildPluginChain(t,g,off,exportNodes);processed.connect(p);p.connect(mg);src.start(0)}const rendered=await off.startRendering(),blob=pcmWav(rendered),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='Mr-Kleff-Musik-Mix.wav';a.click();setTimeout(()=>URL.revokeObjectURL(url),3000);status('WAV mix exported successfully.','good')}catch(e){status('Export failed: '+e.message,'error')}}
function saveSession(){const data=tracks.map(t=>({name:t.name,fileName:t.fileName,gain:t.gain,pan:t.pan,mute:t.mute,solo:t.solo,fx:t.fx,pluginChain:t.pluginChain,autoMode:t.autoMode}));const blob=new Blob([JSON.stringify({app:'MKM Studio',version:2,tracks:data,bpm:$('bpm').value},null,2)],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='mkm-session.json';a.click();status('Session settings saved. Audio files are not embedded; keep the originals.','good')}
$('play').onclick=play;$('pause').onclick=pause;$('stop').onclick=stop;$('rewind').onclick=()=>{pause();pausedAt=0;tracks.forEach(t=>t.offset=0);$('clock').textContent='00:00.0'};$('loop').onclick=()=>{loopOn=!loopOn;$('loop').textContent=loopOn?'↻ LOOP ON':'↻ LOOP OFF';$('loop').classList.toggle('active',loopOn)};$('record').onclick=record;$('recordBottom').onclick=record;$('closeCleanup').onclick=()=>$('cleanupPanel').classList.remove('open');$('closeFx').onclick=()=>$('effectsPanel').classList.remove('open');
$('importAudio').onclick=()=>chooseFile(selectedId);$('importBottom').onclick=()=>chooseFile(selectedId);$('addTrack').onclick=$('addTrackTop').onclick=()=>{const t=makeTrack();status('Added '+t.name+'. Import audio or record into this channel.','good')};
$('masterVol').oninput=e=>{$('masterVolSide').value=e.target.value;if(masterGain)masterGain.gain.setTargetAtTime(+e.target.value,ctx.currentTime,.01)};$('masterVolSide').oninput=e=>{$('masterVol').value=e.target.value;if(masterGain)masterGain.gain.setTargetAtTime(+e.target.value,ctx.currentTime,.01)};$('masterPan').oninput=e=>{if(masterPan)masterPan.pan.setTargetAtTime(+e.target.value,ctx.currentTime,.01)};
$('limiterToggle').onclick=e=>{e.currentTarget.classList.toggle('active');e.currentTarget.textContent='Limiter: '+(e.currentTarget.classList.contains('active')?'ON':'OFF');if(limiter)limiter.threshold.value=e.currentTarget.classList.contains('active')?-1:0};$('masterReset').onclick=()=>{$('masterVol').value=$('masterVolSide').value=.85;$('masterPan').value=0;if(masterGain)masterGain.gain.value=.85;if(masterPan)masterPan.pan.value=0;$('masterPreset').value='none';status('Master controls reset.','good')};
$('masterPreset').onchange=e=>{const v=e.target.value;const presets={none:[.85,0,false],clean:[.72,0,false],balanced:[.85,0,true],loud:[1,0,true],wide:[.82,0,true]};const p=presets[v];if(!p)return;$('masterVol').value=$('masterVolSide').value=p[0];$('masterPan').value=p[1];$('limiterToggle').classList.toggle('active',p[2]);$('limiterToggle').textContent='Limiter: '+(p[2]?'ON':'OFF');if(masterGain)masterGain.gain.value=p[0];if(masterPan)masterPan.pan.value=p[1];if(limiter)limiter.threshold.value=p[2]?-1:0;status('Master preset applied: '+e.target.options[e.target.selectedIndex].text,'good')};
$('effectsToggle').onclick=$('openFx').onclick=()=>{const wasOpen=$('effectsPanel').classList.contains('open');$('effectsPanel').classList.toggle('open',!wasOpen);if(!wasOpen&&selected())selectTrack(selected().id)};$('masterOpen').onclick=()=>{$('masterPanel').scrollIntoView({behavior:'smooth',block:'center'});$('masterPanel').style.boxShadow='0 0 0 2px #54d7e8';setTimeout(()=>$('masterPanel').style.boxShadow='',1200)};
['fxEq','fxComp','fxDelay','fxReverb','eqLow','eqMid','eqHigh','compThreshold','compGain','compRatio','delayMix','delayWet','delayDry','reverbMix','reverbWet','reverbDry'].forEach(id=>$(id).addEventListener('change',refreshFx));
$('mono').onclick=()=>{stereo=false;$('mono').classList.add('active');$('stereo').classList.remove('active');status('Mono export mode selected. Live playback remains stereo-compatible.','good')};$('stereo').onclick=()=>{stereo=true;$('stereo').classList.add('active');$('mono').classList.remove('active');status('Stereo export mode selected.','good')};$('exportMix').onclick=exportMix;$('saveSession').onclick=saveSession;$('backDashboard').onclick=()=>location.href='/';
const cleanupControls=[['clLowCutHz','clLowCutVal',v=>v+' Hz'],['clHissAmt','clHissVal',v=>v+' dB'],['clDenoiseAmt','clDenoiseVal',v=>v+'%'],['clGateDb','clGateVal',v=>v+' dBFS'],['clDeEssAmt','clDeEssVal',v=>v+' dB'],['clClickAmt','clClickVal',v=>v+' / 10']];cleanupControls.forEach(([id,out,fmt])=>$(id).addEventListener('input',e=>$(out).textContent=fmt(e.target.value)));
$('applyCleanup').onclick=async()=>{const t=selected();if(!t?.buffer)return status('Select a channel containing audio first.','error');if(recordingTrackId)return status('Stop recording before processing cleanup.','error');try{const b=t.buffer,off=new OfflineAudioContext(b.numberOfChannels,b.length,b.sampleRate),src=off.createBufferSource();src.buffer=b;let node=src;
if($('clLowCut').checked){const f=off.createBiquadFilter();f.type='highpass';f.frequency.value=+$('clLowCutHz').value;f.Q.value=.707;node.connect(f);node=f}
if($('clHiss').checked&&+$('clHissAmt').value>0){const f=off.createBiquadFilter();f.type='highshelf';f.frequency.value=6500;f.gain.value=-+$('clHissAmt').value;node.connect(f);node=f}
if($('clDeEss').checked&&+$('clDeEssAmt').value>0){const f=off.createBiquadFilter();f.type='peaking';f.frequency.value=6800;f.Q.value=1.1;f.gain.value=-+$('clDeEssAmt').value;node.connect(f);node=f}
if($('clDenoise').checked&&+$('clDenoiseAmt').value>0){const f=off.createBiquadFilter();f.type='lowpass';f.frequency.value=19000-(+$('clDenoiseAmt').value*110);f.Q.value=.5;node.connect(f);node=f}
node.connect(off.destination);src.start();const processed=await off.startRendering();
for(let c=0;c<processed.numberOfChannels;c++){const a=processed.getChannelData(c);if($('clGate').checked){const threshold=Math.pow(10,+$('clGateDb').value/20);const fade=Math.floor(processed.sampleRate*.012);for(let i=0;i<a.length;i++){const amp=Math.abs(a[i]);if(amp<threshold){const k=Math.max(0,1-(threshold-amp)/threshold);a[i]*=k*.12}if(i<fade)a[i]*=i/fade;}}if($('clDenoise').checked){const factor=+$('clDenoiseAmt').value/100;let prev=0;for(let i=0;i<a.length;i++){const x=a[i];a[i]=x*(1-factor*.10)+(x-prev)*factor*.025;prev=x}}if($('clClicks').checked){const sensitivity=+$('clClickAmt').value;for(let i=1;i<a.length-1;i++){const avg=(a[i-1]+a[i+1])*.5;if(Math.abs(a[i]-avg)>.55-(sensitivity*.035))a[i]=avg*.65+a[i]*.35}}}
t.buffer=processed;t.analyzed=false;t.normalized=false;t.duration=processed.duration;t.offset=0;render();status('CLEANUP APPLIED ✓ '+t.name,'good')
}catch(e){status('Cleanup processing failed: '+e.message,'error')}};
$('rackInsert').onclick=()=>insertPlugin($('rackManualChoice').value);
$('rackManual').onclick=()=>{const t=selected();if(t){t.autoMode=false;renderPluginRack();status('Manual mode selected. Choose and insert processors one at a time.','good')}};
$('rackAutomatic').onclick=()=>{const t=selected();if(t){t.autoMode=true;renderPluginRack();status('Automatic preset library selected. Choose a named preset and load it.','good')}};
$('rackApplyPreset').onclick=applyAutoPreset;
$('rackAnalyze').onclick=()=>analyze(selected());
$('closeAnalysis').onclick=()=>{$('analysisOverlay').classList.remove('open');$('analysisOverlay').setAttribute('aria-hidden','true')};
$('analysisOverlay').addEventListener('click',e=>{if(e.target===$('analysisOverlay'))$('closeAnalysis').click()});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('analysisOverlay').classList.contains('open'))$('closeAnalysis').click()});
$('rackPluginList').addEventListener('click',e=>{const t=selected();if(!t)return;const b=e.target.closest('[data-plugin-action]');if(!b){const row=e.target.closest('.plugin-item');if(row){t.selectedPluginIndex=[...$('rackPluginList').children].indexOf(row);renderPluginRack();schedulePersistence()}return}const i=+b.dataset.index;if(!t.pluginChain[i])return;const action=b.dataset.pluginAction;if(action==='remove'){t.pluginChain.splice(i,1);t.selectedPluginIndex=Math.min(i,t.pluginChain.length-1)}else if(action==='bypass'){t.pluginChain[i].bypass=!t.pluginChain[i].bypass;t.selectedPluginIndex=i}else if(action==='up'&&i>0){[t.pluginChain[i-1],t.pluginChain[i]]=[t.pluginChain[i],t.pluginChain[i-1]];t.selectedPluginIndex=i-1}else if(action==='down'&&i<t.pluginChain.length-1){[t.pluginChain[i+1],t.pluginChain[i]]=[t.pluginChain[i],t.pluginChain[i+1]];t.selectedPluginIndex=i+1}restartSelectedChain()});
$('pluginSettingsControls').addEventListener('input',e=>{
 const input=e.target.closest('[data-plugin-param]');if(!input)return;
 const t=selected(),p=t?.pluginChain?.[t.selectedPluginIndex];if(!p)return;
 p.params=p.params||{};p.params[input.dataset.pluginParam]=+input.value;
 const def=(pluginSettingDefs[p.type]||[]).find(x=>x[0]===input.dataset.pluginParam);
 const out=input.closest('.plugin-setting')?.querySelector('output');
 if(def&&out){const unit=def[5],v=+input.value;out.textContent=unit==='s'?v.toFixed(3)+' s':unit==='Hz'?Math.round(v)+' Hz':unit==='dB'?v.toFixed(1)+' dB':unit==='%'?Math.round(v*100)+'%':unit===':1'?v.toFixed(1)+':1':v.toFixed(2)+(unit||'')}
 if(playing&&ctx){const pos=position();tracks.forEach(x=>{if(x.buffer){x.offset=pos%x.buffer.duration;connectTrack(x)}});startedAt=ctx.currentTime;pausedAt=pos}
 schedulePersistence();
});

$('tracks').addEventListener('click',async e=>{const row=e.target.closest('.track');if(!row)return;const t=tracks.find(x=>x.id===row.dataset.id);if(!t)return;selectedId=t.id;renderPluginRack();const act=e.target.dataset.act;if(!act){selectTrack(t.id);return}if(act==='import')return chooseFile(t.id);if(act==='rec'){return record()}if(act==='solo'){t.solo=!t.solo;soloId=tracks.find(x=>x.solo)?.id||null;if(playing){const p=position();tracks.forEach(x=>{if(x.buffer){x.offset=p%x.buffer.duration;connectTrack(x)}});startedAt=ctx.currentTime;pausedAt=p}render();return}if(act==='mute'){t.mute=!t.mute;if(t.gainNode)t.gainNode.gain.setTargetAtTime(t.mute?0:t.gain,ctx.currentTime,.01);render();return}if(act==='remove'){pause();tracks=tracks.filter(x=>x.id!==t.id);if(!tracks.length)makeTrack();selectedId=tracks[0].id;render();return}if(act==='fx'){const sameOpen=$('effectsPanel').classList.contains('open')&&selectedId===t.id;if(sameOpen){$('effectsPanel').classList.remove('open');return}$('effectsPanel').classList.add('open');selectTrack(t.id);$('effectsPanel').scrollIntoView({behavior:'smooth'});return}if(act==='analyze')return analyze(t);if(act==='normalize')return normalizeTrack(t);if(act==='cleanup'){selectedId=t.id;return cleanup(t)}});
$('tracks').addEventListener('input',e=>{const row=e.target.closest('.track');if(!row)return;const t=tracks.find(x=>x.id===row.dataset.id);if(!t)return;const k=e.target.dataset.knob;if(k==='gain'){t.gain=+e.target.value;if(t.gainNode&&!t.mute)t.gainNode.gain.setTargetAtTime(t.gain,ctx.currentTime,.015)}if(k==='pan'){t.pan=+e.target.value;if(t.panNode)t.panNode.pan.setTargetAtTime(t.pan,ctx.currentTime,.015)}});
$('tracks').addEventListener('click',e=>{const c=e.target.closest('canvas');if(!c)return;const row=c.closest('.track'),t=tracks.find(x=>x.id===row.dataset.id);if(!t?.buffer)return;const rect=c.getBoundingClientRect(),ratio=(e.clientX-rect.left)/rect.width;pause();pausedAt=Math.max(0,Math.min(t.buffer.duration,ratio*t.buffer.duration));tracks.forEach(x=>x.offset=pausedAt%x.buffer.duration);$('clock').textContent=formatTime(pausedAt);status('Playhead moved to '+formatTime(pausedAt),'good')});
$('filePicker').addEventListener('change',e=>{if(e.target.files.length)loadFiles(e.target.files,importTargetId||selectedId);importTargetId=null});
const restored=await restoreTemporarySession();if(!restored||!tracks.length){tracks=[];selectedId=null;makeTrack('Audio 1')}else{render();renderPluginRack()}persistenceReady=true;schedulePersistence();document.addEventListener('input',schedulePersistence,true);document.addEventListener('change',schedulePersistence,true);$('masterVol').value=$('masterVolSide').value=$('masterVol').value||'.85';renderPluginRack();
window.addEventListener('error',e=>status('Studio error: '+e.message,'error'));window.addEventListener('unhandledrejection',e=>status('Audio operation failed: '+(e.reason?.message||e.reason),'error'));
$('bpm').addEventListener('change',e=>{e.target.value=Math.max(40,Math.min(240,+e.target.value||120))});
if(!navigator.mediaDevices?.getUserMedia)$('record').title='Microphone recording requires a secure HTTPS browser';
status('Studio loaded. Add channels, import audio, record, mix and export.','good');
})();