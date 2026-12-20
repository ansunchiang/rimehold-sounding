import * as THREE from '../vendor/three.module.min.js';
import { createGlacier, terrainHeight } from './glacier-terrain.js';
import { createTwilight, createIceMist } from './sky-twilight.js';
import { createRunway } from './runway-ice.js';
import { createStation } from './rimehold-station.js';
import { createAircraft } from './aircraft-mesh.js';
import { createCockpit } from './cockpit-panel.js';
import { createCameraRig } from './camera-rig.js';
import { createSurveyMarkers } from './survey-markers.js';
import { createEffects } from './effects.js';
import { createFlightState, stepFlight, windAt } from './flight-model.js';
import { createControls } from './controls.js';
import { SortieTracker, sortieById } from './sorties.js';
import { createFlightAudio } from './audio.js';
import { createHUD } from './hud.js';
import { createScreens } from './screens.js';
import { createShot } from './shots.js';
import { clamp, degrees, headingDegrees } from './random.js';

const query=new URLSearchParams(location.search);
const requestedSeed=Number(query.get('seed')||8149);
const seed=Number.isFinite(requestedSeed)?requestedSeed:8149;
const viewport=document.getElementById('viewport');
const renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance',alpha:false});
renderer.setPixelRatio(Math.min(1.1,window.devicePixelRatio||1));
renderer.setSize(innerWidth,innerHeight);
renderer.outputColorSpace=THREE.SRGBColorSpace;
renderer.toneMapping=THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure=1.07;
viewport.appendChild(renderer.domElement);
const scene=new THREE.Scene();
const camera=new THREE.PerspectiveCamera(56,innerWidth/innerHeight,.4,28000);
scene.add(camera);
const sky=createTwilight(scene,seed);
createGlacier(scene,seed);
createIceMist(scene,seed);
createRunway(scene);
const station=createStation(scene,seed);
const aircraft=createAircraft(scene);
const cockpit=createCockpit(camera);
const rig=createCameraRig(camera,aircraft,cockpit);
const markers=createSurveyMarkers(scene);
const effects=createEffects(scene,aircraft,seed);
const audio=createFlightAudio();
const hud=createHUD();
const records={};
let mode='title', staged=false, variant='title', dirty=true;
let state,tracker,chosen='sounding';
let hudAt=-100,renderTime=0,frames=0,frameRate=0,resultElapsed=0;
const neutral={pitch:0,roll:0,rudder:0,throttle:0,level:false,lookX:0,lookY:0};
let lastInput={...neutral};

function replaceFlight(nextState,nextTracker,cameraMode='chase') {
  state=nextState;tracker=nextTracker;chosen=tracker.id;
  state.clearance=state.y-terrainHeight(state.x,state.z);
  state.wind=windAt(state.x,state.y,state.z,state.time);
  rig.setMode(cameraMode);rig.reset();effects.reset();
  lastInput={...neutral};hudAt=-100;dirty=true;
}

function start(id) {
  const sortie=sortieById(id);
  replaceFlight(createFlightState(sortie.start),new SortieTracker(id));
  staged=false;variant='';mode='playing';resultElapsed=0;
  controls.reset();screens.close();hud.show();audio.unlock();
}

function title() {
  const preview=createShot('cover');
  replaceFlight(preview.state,preview.tracker,'chase');
  variant='title';staged=true;mode='title';controls.reset();
  hud.hide();screens.title();
}

function brief(id) {
  mode='brief';staged=true;variant='title';chosen=id;
  hud.hide();screens.briefing(id);dirty=true;
}

function togglePause() {
  if(mode==='playing'){
    mode='paused';staged=false;controls.reset();screens.pause();dirty=true;
  }else if(mode==='paused'){
    mode='playing';controls.reset();screens.close();dirty=true;
  }else if(mode==='brief'||mode==='campaign')title();
}

function complete() {
  if(!tracker.report)return;
  mode='result';resultElapsed=0;controls.reset();
  if(tracker.report.success&&(!records[tracker.id]||tracker.report.score>records[tracker.id].score)){
    records[tracker.id]=tracker.report;
  }
  screens.result(tracker);
  if(!staged)audio.cue(tracker.report.success?'sample':'touchdown');
  dirty=true;
}

function menuAction(action) {
  audio.unlock();
  if(action.startsWith('brief-'))brief(action.slice(6));
  else if(action.startsWith('launch-'))start(action.slice(7));
  else if(action==='board')title();
  else if(action==='resume')togglePause();
  else if(action==='restart')start(tracker.id);
  else if(action==='campaign'){mode='campaign';staged=true;hud.hide();screens.campaign();dirty=true;}
}
const screens=createScreens(menuAction,records);

function changeConfig(fn) {
  if(mode!=='playing')return;
  staged=false;fn();audio.cue('switch');dirty=true;
}

const controls=createControls(viewport,{
  flaps:()=>changeConfig(()=>{state.flaps=(state.flaps+1)%3;}),
  gear:()=>changeConfig(()=>{state.gear=!state.gear;}),
  brakes:()=>changeConfig(()=>{state.brakes=!state.brakes;}),
  heat:()=>changeConfig(()=>{state.heat=!state.heat;}),
  camera:()=>{
    if(mode==='playing'||mode==='paused'){
      rig.setMode(rig.mode==='chase'?'cockpit':'chase');
      dirty=true;
    }
  },
  restart:()=>{if(['playing','paused','result'].includes(mode))start(tracker.id);},
  mute:()=>{audio.toggle();dirty=true;},
  pause:togglePause,
  release:()=>{
    if(mode==='playing'){
      staged=false;if(tracker.release(state))audio.cue('release');
      dirty=true;
    }
  },
  throttle:delta=>{if(mode==='playing'){staged=false;state.throttle=clamp(state.throttle+delta,0,1);dirty=true;}}
},audio);

const shotName=query.get('shot')||'';
const preset=createShot(shotName);
if(preset) {
  replaceFlight(preset.state,preset.tracker,preset.camera);
  staged=true;mode='playing';variant=preset.variant;
  hud.show();screens.close();
  if(tracker.report)complete();
  // Settle the linkages and ski powder before the first capture.
  const settle=state.onGround?45:12;
  for(let i=0;i<settle;i++){
    aircraft.update(state,1/30);
    effects.update(state,tracker,1/30);
  }
}else if(shotName==='title'){
  title();
}else {
  title();
}

function stepSimulation(dt) {
  lastInput=controls.sample(dt);
  if(staged){
    if(mode==='playing'&&(lastInput.pitch||lastInput.roll||lastInput.rudder||lastInput.throttle||lastInput.level)){
      staged=false;variant='';
    }else return;
  }
  if(mode==='playing'){
    const previous={x:state.x,y:state.y,z:state.z};
    const oldCount=tracker.completed;
    stepFlight(state,lastInput,dt);
    tracker.update(state,previous,dt);
    for(const event of state.events) {
      if(['touchdown','bounce','crash'].includes(event.type))audio.cue('touchdown');
      if(event.type==='takeoff')audio.cue('sample');
    }
    if(oldCount!==tracker.completed)audio.cue('sample');
    if(tracker.report)complete();
    effects.update(state,tracker,dt);
  }else if(mode==='result'&&!staged&&(state.onGround||state.crashed)&&resultElapsed<9){
    resultElapsed+=dt;
    if(state.onGround){state.throttle=0;state.brakes=true;}
    stepFlight(state,neutral,dt);effects.update(state,tracker,dt);
  }
}

function render(dt,snap=false) {
  aircraft.update(state,snap?2:dt);
  cockpit.update(state);
  station.update(state.wind,state.time);
  rig.update(state,lastInput,snap?1:dt,snap,variant);
  sky.position.copy(camera.position);
  const description=tracker.description(state);
  markers.update(tracker,description);
  if(mode!=='title'&&mode!=='brief'&&mode!=='campaign'){
    hud.update(state,tracker,description,rig.mode,camera,audio.muted,mode==='result');
  }
  audio.update(state,mode!=='playing'&&mode!=='result'||staged);
  renderer.render(scene,camera);
  dirty=false;
}

window.addEventListener('resize',()=>{
  renderer.setSize(innerWidth,innerHeight);
  camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();dirty=true;
});

let last=performance.now(),accumulator=0,rateAt=last;
const fixed=1/60;
function loop(now) {
  const elapsed=clamp((now-last)/1000,0,.22);
  last=now;
  accumulator+=elapsed;
  while(accumulator>=fixed){stepSimulation(fixed);accumulator-=fixed;}
  const moving=!staged&&(mode==='playing'||(mode==='result'&&resultElapsed<9&&(state.onGround||state.crashed)));
  if(moving||dirty){
    render(Math.max(.016,elapsed),dirty&&!moving);
    frames++;
  }
  if(now-rateAt>1000){
    frameRate=Math.round(frames*1000/(now-rateAt));frames=0;rateAt=now;
  }
  requestAnimationFrame(loop);
}

render(1,true);
document.getElementById('loading').hidden=true;
window.__shotReady=true;
requestAnimationFrame(loop);

// Read-only telemetry is useful for comparing the instruments against the simulation.
window.__flightStatus=()=>({
  mode,sortie:tracker.id,completed:tracker.completed,total:tracker.total,camera:rig.mode,
  x:state.x,y:state.y,z:state.z,ias:state.speed*1.94384,speed:state.speed,
  vy:state.vy,heading:headingDegrees(state.heading),headingRad:state.heading,
  pitch:degrees(state.pitch),trim:degrees(state.trim),bank:degrees(state.bank),
  throttle:state.throttle,flaps:state.flaps,gear:state.gear,brakes:state.brakes,heat:state.heat,
  fuel:state.fuel,ice:state.ice,damage:state.damage,clearance:state.clearance,
  onGround:state.onGround,stall:state.stall,crashed:state.crashed,contact:state.contact,
  time:state.time,touchdown:state.touchdown,muted:audio.muted,report:tracker.report,
  goal:tracker.description(state),remaining:tracker.remaining,frameRate,
  renderStats:{calls:renderer.info.render.calls,triangles:renderer.info.render.triangles}
});
