"use strict";
class GTNoiseGateProcessor extends AudioWorkletProcessor {
 constructor(options){
  super();
  const o=options.processorOptions||{};
  this.settings={gateReduction:o.gateReduction??70,noiseReduction:o.noiseReduction??0,gateThreshold:o.gateThreshold??-55,noiseFloor:o.noiseFloor??-55,gateAttack:o.gateAttack??8,gateRelease:o.gateRelease??180,noiseSmooth:o.noiseSmooth??180,deClick:o.deClick??0};
  this.env=[0,0];this.gain=[1,1];
  this.port.onmessage=e=>{if(e.data&&typeof e.data==="object")this.settings={...this.settings,...e.data}};
 }
 process(inputs,outputs){
  const input=inputs[0],output=outputs[0];if(!output||!output.length)return true;
  const s=this.settings,red=Math.max(0,Math.min(1,(s.gateReduction??70)/100)),nr=Math.max(0,Math.min(.85,(s.noiseReduction??0)/100)),floor=Math.pow(10,(s.gateThreshold??-55)/20),noiseFloor=Math.pow(10,(s.noiseFloor??-55)/20);
  const atk=Math.exp(-1/(sampleRate*Math.max(.001,(s.gateAttack??8)/1000))),rel=Math.exp(-1/(sampleRate*Math.max(.03,(s.gateRelease??180)/1000))),smooth=Math.exp(-1/(sampleRate*Math.max(.03,(s.noiseSmooth??180)/1000))),click=Math.max(0,Math.min(100,s.deClick||0))/100;
  for(let ch=0;ch<output.length;ch++){
   const out=output[ch],src=input&&input[Math.min(ch,Math.max(0,input.length-1))];let env=this.env[ch]||0,g=this.gain[ch]??1;
   if(!src){out.fill(0);continue}
   for(let i=0;i<out.length;i++){
    const x=src[i],a=Math.abs(x);env+=(a-env)*(a>env?atk:rel);
    let target=1;if(env<floor)target=1-red;else if(nr>0&&env<noiseFloor*3)target=1-nr*.55*(1-env/(noiseFloor*3));
    g+=(target-g)*(target<g?atk:smooth);let y=x*g;
    if(click>0&&i>1&&i<src.length-2){const near=(Math.abs(src[i-1])+Math.abs(src[i+1])+Math.abs(src[i-2])+Math.abs(src[i+2]))*.25;if(a>.18&&a>Math.max(.09,near*4))y*=1-click*.75}
    out[i]=y;
   }
   this.env[ch]=env;this.gain[ch]=g;
  }
  return true;
 }
}
registerProcessor("gt-noise-gate",GTNoiseGateProcessor);
