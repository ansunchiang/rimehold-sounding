import { clamp } from './random.js';

const flightKeys=new Set([
  'KeyW','KeyS','KeyA','KeyD','KeyQ','KeyE','ArrowUp','ArrowDown','ArrowLeft','ArrowRight',
  'ShiftLeft','ShiftRight','ControlLeft','ControlRight','Shift','Control','Equal','Minus',
  'NumpadAdd','NumpadSubtract','Space','KeyF','KeyG','KeyB','KeyC','KeyH','KeyT','KeyR','KeyM','Escape'
]);

export function createControls(viewport,actions,audio) {
  const held=new Set(),pulses=new Map();
  let dragging=false,lastX=0,lastY=0,lookX=0,lookY=0;
  let level=false;
  function normalize(event) {
    const key=event.key;
    if(key==='Shift')return 'Shift';
    if(key==='Control')return 'Control';
    if(key==='+'||key==='=')return 'Equal';
    if(key==='-'||key==='_')return 'Minus';
    if(key===' '||key==='Spacebar')return 'Space';
    if(key.length===1&&/[a-z]/i.test(key))return 'Key'+key.toUpperCase();
    return event.code||key;
  }
  function down(event) {
    const code=normalize(event);
    if(!flightKeys.has(code))return;
    if(event.target instanceof HTMLButtonElement && code==='Space')return;
    event.preventDefault();
    audio.unlock();
    if(!held.has(code)){
      const pitchKey=['KeyW','KeyS','ArrowUp','ArrowDown'].includes(code);
      held.add(code);pulses.set(code,pitchKey?.10:.22);
      switch(code){
        case 'KeyF': actions.flaps();break;
        case 'KeyG': actions.gear();break;
        case 'KeyB': actions.brakes();break;
        case 'KeyC': actions.camera();break;
        case 'KeyH': actions.heat();break;
        case 'KeyR': actions.restart();break;
        case 'KeyM': actions.mute();break;
        case 'Escape': actions.pause();break;
        case 'Space': actions.release();break;
        case 'KeyT': level=true;break;
        case 'Equal': case 'NumpadAdd': actions.throttle(.055);break;
        case 'Minus': case 'NumpadSubtract': actions.throttle(-.055);break;
      }
    }
  }
  function up(event){held.delete(normalize(event));}
  function reset(){held.clear();pulses.clear();dragging=false;level=false;lookX=0;lookY=0;}
  document.addEventListener('keydown',down);
  document.addEventListener('keyup',up);
  window.addEventListener('blur',()=>{held.clear();pulses.clear();dragging=false;});
  viewport.addEventListener('pointerdown',event=>{
    if(event.button!==0)return;
    audio.unlock();dragging=true;lastX=event.clientX;lastY=event.clientY;
    viewport.setPointerCapture(event.pointerId);
  });
  viewport.addEventListener('pointermove',event=>{
    if(!dragging)return;
    lookX=clamp(lookX+(event.clientX-lastX)*.004,-1.45,1.45);
    lookY=clamp(lookY+(event.clientY-lastY)*.003,-.48,.58);
    lastX=event.clientX;lastY=event.clientY;
  });
  viewport.addEventListener('pointerup',()=>{dragging=false;});
  viewport.addEventListener('pointercancel',()=>{dragging=false;});
  viewport.addEventListener('dblclick',()=>{lookX=0;lookY=0;});
  viewport.addEventListener('wheel',event=>{
    event.preventDefault();audio.unlock();
    actions.throttle(clamp(-event.deltaY*.0007,-.10,.10));
  },{passive:false});
  function active(...codes){return codes.some(code=>held.has(code)||(pulses.get(code)||0)>0);}
  return {
    reset,
    sample(dt){
      const input={
        pitch:Number(active('KeyW','ArrowUp'))-Number(active('KeyS','ArrowDown')),
        roll:Number(active('KeyD','ArrowRight'))-Number(active('KeyA','ArrowLeft')),
        rudder:Number(active('KeyE'))-Number(active('KeyQ')),
        throttle:Number(active('Shift','ShiftLeft','ShiftRight'))-Number(active('Control','ControlLeft','ControlRight')),
        level,lookX,lookY
      };
      level=false;
      for(const [code,time] of pulses){
        if(time>dt)pulses.set(code,time-dt);else pulses.delete(code);
      }
      if(!dragging && Math.abs(lookX)+Math.abs(lookY)>0){
        const decay=Math.exp(-dt*.85);lookX*=decay;lookY*=decay;
      }
      return input;
    }
  };
}
