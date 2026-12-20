import { clamp, angleDelta, degrees, radians, headingDegrees } from './random.js';
import { terrainHeight } from './glacier-terrain.js';
import { SOUNDING_RINGS, CREVASSE_ROUTE, DROP_PAD, RUNWAY, METERS_TO_FEET, MS_TO_KNOTS } from './world-layout.js';

const firstPass=CREVASSE_ROUTE[0];
export const SORTIES = [
  {
    id:'sounding', number:'01', name:'Sounding climb', short:'Sample six atmospheric layers.',
    briefing:'A warm inversion is developing above the glacier. Join the six rising sampling gates, logging a clean pressure and temperature reading at each altitude.',
    instructions:['Follow the amber ring through its centre. The next ring lights as the sample is recorded.',
      'Hold a gentle climb. Turn with a shallow bank and maintain at least 56 kt.',
      'Freezing mist begins near 540 ft. Toggle H to clear ice at the cost of fuel.'],
    start:{x:-49,z:-700,y:68,heading:-.18,trim:.105,pitch:.125,speed:43.5,vy:4.5,throttle:.79,gear:false,flaps:0,fuel:82},
    count:6
  },
  {
    id:'crevasse', number:'02', name:'Crevasse survey', short:'Map five fracture zones at low altitude.',
    briefing:'The icefall has shifted overnight. Fly the marked photo transects while maintaining enough clearance for the downward-facing survey camera.',
    instructions:['Keep between 60 and 185 ft above the ice, with 58–97 kt airspeed.',
      'Pass through each pair of amber survey markers. Photos are taken automatically.',
      'T levels your pitch trim. Use small bank corrections while watching the terrain.'],
    start:{x:594,z:-660,y:terrainHeight(594,-660)+40,heading:.002,trim:0,pitch:.04,speed:35,vy:0,throttle:.57,gear:false,flaps:1,fuel:74},
    count:5
  },
  {
    id:'drop', number:'03', name:'Station drop', short:'Deliver an instrument canister to the flare pad.',
    briefing:'The meteorological team needs a new radiosonde. Fly over the flare-marked landing pad north of the weather mast and release the insulated canister ahead of the target.',
    instructions:['The impact cue predicts drift and fall time using current speed and height.',
      'Stay above 100 ft and below 430 ft AGL. Release with Space when the predicted miss is inside the pad.',
      'You have two canisters. A missed first drop leaves a second attempt.'],
    start:{x:176,z:95,y:83,heading:-.04,trim:0,pitch:.035,speed:38,vy:0,throttle:.63,gear:false,flaps:0,fuel:66},
    count:1
  },
  {
    id:'landing', number:'04', name:'Ice-runway return', short:'Fly the crosswind approach and land on strip 36.',
    briefing:'The station is calling the last flight home. The runway is firm but a crosswind is moving across the threshold. Descend onto the ice and bring the Fulmar to a controlled stop.',
    instructions:['Start on final with full flaps and skis down. Keep 54–78 kt, aligned with strip 36.',
      'Use Q/E or shallow bank to correct drift. Flare with a few W presses before contact.',
      'Reduce throttle, toggle B for brakes after touchdown and roll out on the marked strip.'],
    start:{x:-13,z:1170,y:63,heading:-.119,trim:-.065,pitch:.035,speed:33,vy:-2.1,throttle:.48,gear:true,flaps:2,fuel:59,ice:4,damage:2},
    count:1
  },
  {
    id:'free', number:'00', name:'Free flight', short:'Start on the ice. Explore the plateau.',
    briefing:'Take the Fulmar up from strip 36. Follow the glacier at your own pace, practise approaches and bring it back to the station.',
    instructions:['Increase throttle to full with Shift or +. Roll with the skis down and keep straight.',
      'At 54–62 kt add pitch with W or Up. Retract the skis with G once airborne.',
      'T sets level trim. F changes flaps. Plan your return before fuel runs low.'],
    start:{x:0,z:465,y:2.92,heading:0,trim:0,pitch:.035,speed:0,throttle:.08,gear:true,flaps:1,onGround:true,fuel:98},
    count:0
  }
];

export function sortieById(id) {
  return SORTIES.find(item=>item.id===id)||SORTIES[0];
}

function horizontalDistance(a,b){return Math.hypot(a.x-b.x,a.z-b.z);}
function distance(a,b){return Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);}
function bearing(a,b){return Math.atan2(b.x-a.x,a.z-b.z);}

function ringCrossed(previous,state,ring) {
  const nx=Math.sin(ring.heading),nz=-Math.cos(ring.heading);
  const a=(previous.x-ring.x)*nx+(previous.z-ring.z)*nz;
  const b=(state.x-ring.x)*nx+(state.z-ring.z)*nz;
  if(a*b>0 || Math.abs(b-a)<.001)return false;
  const t=clamp(-a/(b-a),0,1);
  const px=previous.x+(state.x-previous.x)*t-ring.x;
  const py=previous.y+(state.y-previous.y)*t-ring.y;
  const pz=previous.z+(state.z-previous.z)*t-ring.z;
  return Math.hypot(px,py,pz)<=ring.radius*1.04;
}

function updatePayload(payload,wind,dt) {
  payload.age+=dt;
  const drag=.18;
  payload.vx+=(wind.x-payload.vx)*drag*dt;
  payload.vz+=(wind.z-payload.vz)*drag*dt;
  payload.vy=Math.max(-36,payload.vy-9.81*dt);
  payload.x+=payload.vx*dt;payload.y+=payload.vy*dt;payload.z+=payload.vz*dt;
  const ground=terrainHeight(payload.x,payload.z)+.3;
  if(payload.y<=ground){
    payload.y=ground;payload.landed=true;
  }
}

export function predictedImpact(state) {
  const payload={
    x:state.x,y:state.y-1.4,z:state.z,vx:Math.sin(state.heading)*state.speed+state.wind.x,
    vz:-Math.cos(state.heading)*state.speed+state.wind.z,vy:state.vy,landed:false,age:0
  };
  for(let i=0;i<200 && !payload.landed;i++)updatePayload(payload,state.wind,.05);
  return {...payload,miss:horizontalDistance(payload,DROP_PAD)};
}

function makeReport(state,tracker,quality,success,cause) {
  const precision=tracker.id==='drop'&&tracker.miss!==null?Math.max(0,100-tracker.miss*1.8):100;
  const discipline=100-clamp(tracker.disciplinePenalty,0,100);
  const score=success?Math.max(0,Math.round(500+state.fuel*3.1+(100-state.ice)*1.25+
    (100-state.damage)*1.5+precision*1.1+discipline*.9+(quality==='Silky'?65:0))):0;
  return {
    success,cause,quality:quality||'Survey logged',score, time:state.flightTime,
    fuel:Math.round(state.fuel),ice:Math.round(state.ice),damage:Math.round(state.damage),
    precision:tracker.id==='drop'&&tracker.miss!==null?Math.round(tracker.miss):null,
    completed:tracker.completed,total:tracker.total,landing:state.touchdown
  };
}

export class SortieTracker {
  constructor(id) {
    this.definition=sortieById(id);
    this.id=this.definition.id;
    this.total=this.definition.count;
    this.completed=0;
    this.payloads=[];
    this.remaining=2;
    this.miss=null;
    this.disciplinePenalty=0;
    this.report=null;
    this.message='';
    this.messageUntil=0;
  }
  notify(message,state,duration=3) {
    this.message=message;
    this.messageUntil=state.time+duration;
  }
  target(state) {
    if(this.id==='sounding')return SOUNDING_RINGS[this.completed]||SOUNDING_RINGS.at(-1);
    if(this.id==='crevasse'){
      const zone=CREVASSE_ROUTE[this.completed]||CREVASSE_ROUTE.at(-1);
      return {...zone,y:terrainHeight(zone.x,zone.z)+34};
    }
    if(this.id==='drop')return {...DROP_PAD,y:1};
    if(this.id==='landing')return {x:RUNWAY.x,y:3,z:state.z>RUNWAY.maxZ?RUNWAY.maxZ:RUNWAY.minZ+180};
    return {x:RUNWAY.x,y:3,z:RUNWAY.z};
  }
  release(state) {
    if(this.id!=='drop'||this.report||this.remaining<=0||state.onGround)return false;
    if(state.clearance<27||state.clearance>150) {
      this.notify('RELEASE INHIBITED · 90–490 FT AGL',state);
      return false;
    }
    this.remaining--;
    this.payloads.push({
      x:state.x,y:state.y-1.4,z:state.z,
      vx:Math.sin(state.heading)*state.speed+state.wind.x,
      vz:-Math.cos(state.heading)*state.speed+state.wind.z,
      vy:state.vy,age:0,landed:false,counted:false
    });
    this.notify('CANISTER AWAY',state,2.2);
    return true;
  }
  finish(state,quality) {
    this.report=makeReport(state,this,quality,true,'Sortie complete');
  }
  update(state,previous,dt) {
    if(this.report)return;
    if(state.crashed){
      this.report=makeReport(state,this,'Flight lost',false,state.contact);
      return;
    }
    if(state.stall)this.disciplinePenalty+=dt*2.0;
    if(Math.abs(state.bank)>radians(37))this.disciplinePenalty+=dt*.65;
    if(this.id==='sounding'){
      const ring=SOUNDING_RINGS[this.completed];
      if(ring&&ringCrossed(previous,state,ring)){
        if(!state.stall&&Math.abs(state.bank)<radians(52)){
          this.completed++;
          this.notify('AIR LAYER '+this.completed+' · SAMPLE LOGGED',state);
          if(this.completed===this.total)this.finish(state,'All layers logged');
        }else this.notify('UNSTABLE PASS · REACQUIRE RING',state,4);
      }
    }else if(this.id==='crevasse'){
      const zone=CREVASSE_ROUTE[this.completed];
      if(zone&&horizontalDistance(state,zone)<72){
        const stable=state.clearance>=18&&state.clearance<=57&&state.speed>=29&&state.speed<=50&&Math.abs(state.bank)<radians(37);
        if(stable){
          this.completed++;
          this.notify('TRANSECT '+this.completed+' · PHOTO LOGGED',state,2.6);
          if(this.completed===this.total)this.finish(state,'Survey mapped');
        }else this.notify('CAMERA HOLD · CORRECT HEIGHT / SPEED',state,.35);
      }
    }else if(this.id==='drop'){
      for(const payload of this.payloads){
        if(!payload.landed)updatePayload(payload,state.wind,dt);
        if(payload.landed&&!payload.counted){
          payload.counted=true;
          const miss=horizontalDistance(payload,DROP_PAD);
          this.miss=miss;
          if(miss<=DROP_PAD.radius){
            this.completed=1;this.finish(state,'Canister received');
          }else if(this.remaining===0&&this.payloads.every(item=>item.landed)){
            this.report=makeReport(state,this,'Pad missed',false,'BOTH CANISTERS MISSED');
          }else this.notify('DROP MISSED BY '+Math.round(miss)+' M · ONE REMAINS',state,5);
        }
      }
    }else if(this.id==='landing'){
      if(state.onGround&&state.touchdown&&state.speed<20&&state.slideTime>1.2){
        this.completed=1;this.finish(state,state.touchdown.quality);
      }
    }else if(this.id==='free'){
      if(state.everAirborne&&state.touchdown&&state.onGround&&state.speed<8){
        this.finish(state,state.touchdown.quality);
      }
    }
  }
  description(state) {
    const target=this.target(state);
    const d=horizontalDistance(state,target);
    const hdg=headingDegrees(bearing(state,target)).toString().padStart(3,'0');
    const range=d>=1000?(d/1000).toFixed(1)+' km':Math.round(d)+' m';
    if(this.id==='sounding'){
      const alt=Math.round(target.y*METERS_TO_FEET);
      return {detail:'Layer '+Math.min(this.completed+1,this.total)+' · '+alt+' ft · '+range,
        guidance:'RING '+Math.min(this.completed+1,this.total)+'  /  HDG '+hdg+'°  /  '+range,
        distance:d,target,marker:'LAYER '+Math.min(this.completed+1,this.total)};
    }
    if(this.id==='crevasse'){
      return {detail:'60–185 ft AGL · '+Math.round(state.clearance*METERS_TO_FEET)+' ft now',
        guidance:'TRANSECT '+Math.min(this.completed+1,this.total)+'  /  '+hdg+'°  /  '+range,
        distance:d,target,marker:'PHOTO '+Math.min(this.completed+1,this.total)};
    }
    if(this.id==='drop'){
      const guess=predictedImpact(state);
      const ready=guess.miss<DROP_PAD.radius*.78&&state.clearance>=27&&state.clearance<=150&&this.remaining>0;
      const flying=this.payloads.some(payload=>!payload.landed);
      return {detail:flying?'Canister descending · flare pad':this.remaining+' '+(this.remaining===1?'CANISTER':'CANISTERS')+' · '+Math.round(guess.miss)+' m predicted miss',
        guidance:flying?'CANISTER DESCENDING':ready?'SPACE  /  RELEASE NOW':'DROP PAD '+hdg+'°  /  '+range+'  /  '+Math.round(guess.miss)+' m miss',
        distance:d,target,marker:'FLARE PAD',guess,ready};
    }
    if(this.id==='landing'){
      const ready=state.onGround&&state.touchdown;
      return {detail:ready?'Contact confirmed · roll out':'Strip 36 · '+Math.round(state.clearance*METERS_TO_FEET)+' ft AGL',
        guidance:ready?'IDLE THROTTLE  /  B BRAKES':state.clearance<12?'FLARE  /  LEVEL WINGS  /  REDUCE POWER':'FINAL 36  /  54–78 KT  /  SKIS DOWN',
        distance:d,target,marker:'STRIP 36'};
    }
    return {detail:state.onGround?'Strip 36 · takeoff at 58 kt':'Explore the polar plateau',
      guidance:state.onGround?'THROTTLE UP  /  W ROTATE  /  SKIS DOWN':'RIMEHOLD  /  '+hdg+'°  /  '+range,
      distance:d,target,marker:'RIMEHOLD'};
  }
}
