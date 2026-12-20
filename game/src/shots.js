import { createFlightState, windAt, stepFlight } from './flight-model.js';
import { SortieTracker } from './sorties.js';
import { terrainHeight } from './glacier-terrain.js';

// Capture presets are ordinary mission snapshots. The same aircraft, instruments,
// terrain, camera, goal logic and result screen are used by the interactive flight.
const presets={
  cover:{id:'sounding',camera:'chase',completed:1,start:{
    x:-87,y:119,z:-1175,heading:-.19,pitch:.105,bank:.105,trim:.095,vy:4.3,speed:44.5,throttle:.82,gear:false,fuel:78
  }},
  cockpit:{id:'sounding',camera:'cockpit',completed:2,start:{
    x:-116,y:150,z:-1513,heading:-.035,pitch:.063,bank:-.045,trim:.11,vy:4.6,speed:43.7,throttle:.83,gear:false,ice:6,heat:true,fuel:71
  }},
  sounding:{id:'sounding',camera:'chase',completed:3,start:{
    x:-96,y:218,z:-1980,heading:.20,pitch:.103,bank:.19,trim:.102,vy:4.5,speed:43,throttle:.84,gear:false,ice:14,fuel:72
  }},
  crevasse:{id:'crevasse',camera:'chase',completed:1,start:{
    x:617,y:terrainHeight(617,-1045)+38,z:-1045,heading:.059,pitch:.035,bank:-.068,trim:0,vy:.4,speed:37,throttle:.62,flaps:1,gear:false,fuel:68
  }},
  drop:{id:'drop',camera:'chase',completed:0,start:{
    x:198,y:120,z:-254,heading:-.055,pitch:.021,bank:.035,trim:0,vy:.1,speed:47.5,throttle:.76,gear:false,fuel:61
  }},
  touchdown:{id:'landing',camera:'chase',completed:0,start:{
    x:-3.8,y:2.92,z:430,heading:-.035,pitch:.042,bank:0,trim:0,vy:0,speed:19.1,throttle:.08,gear:true,flaps:2,onGround:true,fuel:53,ice:4,damage:2
  }},
  final:{id:'landing',camera:'chase',completed:0,start:{
    x:-14,y:29,z:825,heading:-.115,pitch:.024,bank:.055,trim:-.067,vy:-2.4,speed:33.5,throttle:.48,gear:true,flaps:2,fuel:55,ice:3,damage:2
  }}
};

export function createShot(name) {
  const preset=presets[name];
  if(!preset)return null;
  const tracker=new SortieTracker(preset.id);
  const state=createFlightState(preset.start);
  state.time=23.64;state.flightTime=37.4;
  state.clearance=state.y-terrainHeight(state.x,state.z);
  state.wind=windAt(state.x,state.y,state.z,state.time);
  tracker.completed=preset.completed;
  if(name==='drop') {
    // An already released payload is descending from the actual ballistic model.
    tracker.release(state);
    for(let i=0;i<30;i++){
      const prev={x:state.x,y:state.y,z:state.z};
      stepFlight(state,{pitch:0,roll:0,rudder:0,throttle:0,level:false},1/60);
      tracker.update(state,prev,1/60);
    }
  }
  if(name==='touchdown'){
    state.everAirborne=true;
    state.slideTime=2.0;
    state.touchdown={quality:'Smooth',descent:1.72,speed:29.7,heading:state.heading,x:state.x,z:state.z+49};
    state.brakes=true;
    tracker.update(state,state,1/60);
  }
  return {state,tracker,camera:preset.camera,variant:name==='touchdown'||name==='final'?'touchdown':name==='drop'?'drop':''};
}
