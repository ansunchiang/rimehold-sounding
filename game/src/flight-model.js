import { clamp, mix, ease, radians, angleDelta } from './random.js';
import { terrainHeight } from './glacier-terrain.js';
import { insideRunway } from './world-layout.js';
import { updateResources, effectiveAircraft } from './fuel-icing-damage.js';

const G=9.81;
const LIFT_SCALE=.5*1.18*35.6/1830;
export const SKI_HEIGHT=2.92;

export function createFlightState(start = {}) {
  const x=start.x ?? 0,z=start.z ?? 465;
  const onGround=start.onGround ?? false;
  return {
    x,z,y:start.y ?? terrainHeight(x,z)+SKI_HEIGHT,
    heading:start.heading ?? 0,pitch:start.pitch ?? .055, bank:start.bank ?? 0,
    trim:start.trim ?? 0,rudder:0,
    speed:start.speed ?? 0,vy:start.vy ?? 0,
    throttle:start.throttle ?? .64,flaps:start.flaps ?? 0,gear:start.gear ?? true,
    brakes:false,heat:start.heat ?? false,fuel:start.fuel ?? 86,ice:start.ice ?? 0,damage:start.damage ?? 0,frame:100-(start.damage ?? 0),
    onGround,crashed:false,stall:false,stallWarning:false,everAirborne:!onGround,
    touchdown:null,slideTime:0,flightTime:0,time:0,heatTime:0,
    wind:{x:0,z:0},groundSpeed:0,clearance:0,stallSpeed:24,load:1,
    contact:'',contactTime:-100,events:[]
  };
}

export function windAt(x,y,z,time) {
  const height=clamp(y/300,0,1);
  return {
    x:3.8+2.5*height+Math.sin(time*.61+z*.0021)*1.15*height,
    z:1.2+Math.sin(time*.47+x*.0031)*1.5*height
  };
}

function fail(state,cause,kind='crash') {
  if(state.crashed)return;
  state.crashed=true;
  state.contact=cause;
  state.contactTime=state.time;
  state.events.push({type:kind,cause});
  state.throttle=0;
  state.damage=100;state.frame=0;
}

function checkGroundContact(state,oldY,dt) {
  const floor=terrainHeight(state.x,state.z);
  const contactHeight=state.gear?SKI_HEIGHT:1.20;
  state.clearance=state.y-floor;
  if(state.y>floor+contactHeight || state.onGround) return;
  const descent=Math.max(0,-state.vy);
  const runway=insideRunway(state.x,state.z);
  const aligned=Math.min(Math.abs(angleDelta(state.heading,0)),Math.abs(angleDelta(state.heading,Math.PI)))<radians(22);
  const bank=Math.abs(state.bank);
  if(!state.gear){
    state.y=floor+1.2;state.vy=0;
    fail(state,'GEAR-UP IMPACT');
    return;
  }
  if(state.stall && descent>4.5){
    state.y=floor+contactHeight;state.vy=0;
    fail(state,'STALLED INTO THE GLACIER');
    return;
  }
  if(bank>radians(29) || descent>5.5 || state.speed>49){
    state.y=floor+contactHeight;state.vy=0;
    fail(state,runway?'HARD LANDING: GEAR COLLAPSED':'TERRAIN STRIKE');
    return;
  }
  if(!runway || !aligned){
    state.y=floor+contactHeight;state.vy=0;
    fail(state,runway?'RUNWAY SIDELOAD: SKIS FAILED':'OFF-STRIP CRASH');
    return;
  }
  if(descent>3.0 || bank>radians(15)){
    state.damage=clamp(state.damage+8+descent*4,0,100);
    state.frame=100-state.damage;
    state.vy=descent*.30;
    state.y=floor+contactHeight+.06;
    state.events.push({type:'bounce',descent});
    state.contact='HARD CONTACT · FLARE';state.contactTime=state.time;
    return;
  }
  state.onGround=true;state.vy=0;state.y=floor+contactHeight;state.slideTime=0;
  const quality=descent<1.3 && bank<radians(8)?'Silky':descent<2.2?'Smooth':'Firm';
  state.touchdown={quality,descent,speed:state.speed,heading:state.heading,x:state.x,z:state.z};
  state.events.push({type:'touchdown',quality,descent});
  state.contact='SKIS ON ICE';state.contactTime=state.time;
}

function groundStep(state,input,dt,thrust,drag,lift) {
  const steering=state.rudder+input.roll*.65;
  state.heading+=steering*state.speed*.0034*dt;
  state.bank=ease(state.bank,0,6,dt);
  const rolling=state.brakes?5.4:.30;
  const snowFriction=insideRunway(state.x,state.z)?rolling:rolling+1.0;
  state.speed=clamp(state.speed+(thrust-drag-snowFriction)*dt,0,76);
  const floor=terrainHeight(state.x,state.z);
  state.y=floor+SKI_HEIGHT;
  state.vy=0;
  state.slideTime+=dt;
  if(!insideRunway(state.x,state.z) && state.speed>17){
    state.damage=clamp(state.damage+15*dt,0,100);
    if(state.damage>34)fail(state,'SKIS LOST ON THE ICE BANK');
  }
  if(!state.gear) fail(state,'SKIS RETRACTED ON THE GROUND');
  if(lift>G*1.025 && state.speed>state.stallSpeed*.91 && state.trim>radians(2.0) && !state.brakes){
    state.onGround=false;state.everAirborne=true;
    state.y+=.18;state.vy=.6;state.touchdown=null;
    state.events.push({type:'takeoff'});
    state.contact='AIRBORNE';state.contactTime=state.time;
  }
}

// Energetic point-mass flight dynamics. The pilot commands pitch trim, bank and yaw;
// lift arises from dynamic pressure and angle of attack, with auto-trim at one g.
export function stepFlight(state,input,dt) {
  state.events.length=0;
  state.time+=dt;
  state.wind=windAt(state.x,state.y,state.z,state.time);
  if(state.crashed) {
    const slowdown=state.onGround?6:8.5;
    state.speed=Math.max(0,state.speed-slowdown*dt);
    state.x+=Math.sin(state.heading)*state.speed*dt;
    state.z-=Math.cos(state.heading)*state.speed*dt;
    state.y=terrainHeight(state.x,state.z)+(state.gear?1.8:1.0);
    state.pitch=ease(state.pitch,-.12,2,dt);
    return;
  }
  state.flightTime+=dt;
  if(state.heat)state.heatTime+=dt;
  updateResources(state,dt);
  const performance=effectiveAircraft(state);
  const speed=Math.max(0,state.speed);
  const flapLift=state.flaps*.16;
  const dynamic=LIFT_SCALE*speed*speed / performance.massFactor;
  const maxCl=(1.24+state.flaps*.20)*performance.liftFactor;
  const load=1/Math.max(.63,Math.cos(state.bank));
  state.stallSpeed=Math.sqrt(G*load/(LIFT_SCALE*maxCl/performance.massFactor));
  state.trim=clamp(state.trim+input.pitch*radians(13)*dt,radians(-23),radians(27));
  if(input.level)state.trim=0;
  state.throttle=clamp(state.throttle+input.throttle*.38*dt,0,1);
  if(state.fuel<=0)state.throttle=0;
  const bankTarget=input.roll*radians(49);
  state.bank=ease(state.bank,state.onGround?0:bankTarget,3.8,dt);
  state.rudder=ease(state.rudder,input.rudder,5,dt);
  const trimCl=G*load/Math.max(2.8,dynamic*performance.liftFactor);
  const autoAoA=clamp((trimCl-.39-flapLift)/4.1,-.085,.155);
  const flightPath=Math.atan2(state.vy,Math.max(10,speed));
  const commandedPitch=state.onGround? Math.max(.035,state.trim+.035) : autoAoA+state.trim;
  state.pitch=ease(state.pitch,commandedPitch,4.5,dt);
  const angleOfAttack=state.pitch-(state.onGround?0:flightPath);
  const clRaw=.39+4.1*angleOfAttack+flapLift;
  const separation=clamp((Math.abs(angleOfAttack)-.275)/.24,0,1);
  let liftCl=clamp(clRaw,-.66,1.24+state.flaps*.20)*(1-.69*separation)*performance.liftFactor;
  state.stallWarning=!state.onGround&&(speed<state.stallSpeed*1.16 || angleOfAttack>.255);
  state.stall=!state.onGround&&(speed<state.stallSpeed*.92 || separation>.30);
  if(state.stall){
    liftCl*=clamp(speed/state.stallSpeed,.22,.86);
    // A modest nose drop models the aircraft's natural stall recovery tendency.
    state.pitch=ease(state.pitch,Math.min(state.pitch,-.055),1.7,dt);
  }
  const lift=dynamic*liftCl;
  state.load=lift/G;
  const baseDrag=.00128+state.flaps*.00031+(state.gear?.00029:0);
  const drag=(baseDrag*speed*speed+.00053*speed*speed*liftCl*liftCl)*performance.dragFactor;
  const thrust=4.85*state.throttle*performance.engineFactor;
  if(state.onGround) groundStep(state,input,dt,thrust,drag,lift);
  else {
    state.speed=clamp(speed+(thrust-drag-G*Math.sin(flightPath))*dt,5,76);
    const bankTurn=G*Math.tan(state.bank)/Math.max(speed,19)*clamp(speed/25,.4,1);
    state.heading+=dt*(bankTurn+state.rudder*.048);
    const gust=Math.sin(state.time*1.47+state.z*.007)*.23*Math.min(state.y/120,1);
    state.vy=clamp(state.vy+(lift*Math.cos(state.bank)-G+gust)*dt,-26,20);
    const oldY=state.y;
    state.y+=state.vy*dt;
    // Crosswind drift is weaker at rolling speed, stronger while the skis are airborne.
    state.clearance=state.y-terrainHeight(state.x,state.z);
    checkGroundContact(state,oldY,dt);
  }
  const drift=state.onGround?clamp(state.speed/48,0,.20):1;
  const vx=Math.sin(state.heading)*state.speed+state.wind.x*drift;
  const vz=-Math.cos(state.heading)*state.speed+state.wind.z*drift;
  state.x+=vx*dt;state.z+=vz*dt;
  state.groundSpeed=Math.hypot(vx,vz);
  state.clearance=state.y-terrainHeight(state.x,state.z);
  if(!state.onGround && state.clearance<(state.gear?SKI_HEIGHT:1.2))checkGroundContact(state,state.y,dt);
  if(state.damage>=100)fail(state,'AIRFRAME FAILURE');
  if(state.fuel<=0&&!state.onGround) {
    if(state.speed<state.stallSpeed*1.03)fail(state,'OUT OF FUEL');
  }
  if(Math.abs(state.x)>6800||Math.abs(state.z)>6800||state.y>2600)fail(state,'BEYOND THE SURVEY SECTOR','lost');
}
