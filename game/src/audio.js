import { clamp } from './random.js';

export function createFlightAudio() {
  let context,master,engineGain,windGain,stallGain,skiGain;
  let engine,engineHarmonic,windFilter,stall,ski;
  let muted=false,noiseBuffer=null;
  function unlock() {
    if(context){
      if(context.state==='suspended')context.resume().catch(()=>{});
      return;
    }
    const Audio=window.AudioContext||window.webkitAudioContext;
    if(!Audio)return;
    try {
      context=new Audio();
      master=context.createGain();master.gain.value=muted?0:.29;master.connect(context.destination);
      const length=context.sampleRate*2;
      noiseBuffer=context.createBuffer(1,length,context.sampleRate);
      const data=noiseBuffer.getChannelData(0);
      let previous=0;
      for(let i=0;i<length;i++){
        previous=(previous+.025*(Math.random()*2-1))*.98;
        data[i]=clamp(previous*5+(Math.random()*2-1)*.14,-1,1);
      }
      engineGain=context.createGain();engineGain.gain.value=.0;engineGain.connect(master);
      const low=context.createBiquadFilter();low.type='lowpass';low.frequency.value=390;low.connect(engineGain);
      engine=context.createOscillator();engine.type='sawtooth';engine.frequency.value=44;engine.connect(low);engine.start();
      engineHarmonic=context.createOscillator();engineHarmonic.type='triangle';engineHarmonic.frequency.value=86;engineHarmonic.connect(engineGain);engineHarmonic.start();
      const noise=context.createBufferSource();noise.buffer=noiseBuffer;noise.loop=true;
      windFilter=context.createBiquadFilter();windFilter.type='bandpass';windFilter.frequency.value=560;windFilter.Q.value=.65;
      windGain=context.createGain();windGain.gain.value=0;
      noise.connect(windFilter);windFilter.connect(windGain);windGain.connect(master);noise.start();
      stall=context.createOscillator();stall.type='square';stall.frequency.value=680;
      stallGain=context.createGain();stallGain.gain.value=0;stall.connect(stallGain);stallGain.connect(master);stall.start();
      ski=context.createBufferSource();ski.buffer=noiseBuffer;ski.loop=true;
      const skiFilter=context.createBiquadFilter();skiFilter.type='highpass';skiFilter.frequency.value=850;
      skiGain=context.createGain();skiGain.gain.value=0;ski.connect(skiFilter);skiFilter.connect(skiGain);skiGain.connect(master);ski.start();
      context.resume().catch(()=>{});
    }catch{
      context=null;
    }
  }
  function ramp(param,value,tau=.10){
    if(context)param.setTargetAtTime(value,context.currentTime,tau);
  }
  function cue(name) {
    if(!context||muted)return;
    const osc=context.createOscillator(),gain=context.createGain();
    const now=context.currentTime;
    const tone=name==='sample'?750:name==='release'?170:name==='touchdown'?96:name==='switch'?310:190;
    osc.type=name==='touchdown'||name==='release'?'triangle':'sine';
    osc.frequency.setValueAtTime(tone,now);osc.frequency.exponentialRampToValueAtTime(tone*(name==='sample'?1.45:.58),now+.2);
    gain.gain.setValueAtTime(.0001,now);gain.gain.exponentialRampToValueAtTime(.23,now+.025);gain.gain.exponentialRampToValueAtTime(.0001,now+.32);
    osc.connect(gain);gain.connect(master);osc.start(now);osc.stop(now+.34);
  }
  return {
    unlock,cue,
    get muted(){return muted;},
    toggle(){muted=!muted;if(master)ramp(master.gain,muted?0:.29,.035);return muted;},
    update(state,silent){
      if(!context)return;
      const live=!silent;
      const rpm=29+state.throttle*53+state.speed*.075;
      ramp(engine.frequency,rpm,.09);ramp(engineHarmonic.frequency,rpm*2.02,.09);
      ramp(engineGain.gain,live&&!state.crashed?.145+state.throttle*.20:0,.12);
      ramp(windFilter.frequency,230+state.speed*14,.1);
      ramp(windGain.gain,live?clamp(state.speed/63,0,1)*.45:0,.12);
      const alarm=state.stallWarning&&Math.sin(state.time*15)>-.10;
      ramp(stallGain.gain,live&&alarm?.115:0,.02);
      ramp(stall.frequency,state.stall?590:750,.04);
      ramp(skiGain.gain,live&&(state.onGround||state.crashed)?clamp(state.speed/46,0,1)*.65:0,.10);
    }
  };
}
