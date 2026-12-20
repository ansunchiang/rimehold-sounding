import * as THREE from '../vendor/three.module.min.js';
import { headingDegrees, clamp } from './random.js';
import { METERS_TO_FEET, MS_TO_KNOTS, MS_TO_FPM } from './world-layout.js';
import { freezingMist } from './fuel-icing-damage.js';

const byId=id=>document.getElementById(id);
const pad=(value,digits=3)=>String(Math.max(0,Math.round(value))).padStart(digits,'0');
const cardinal={0:'N',90:'E',180:'S',270:'W'};
const projection=new THREE.Vector3();

function tape(scale,value,step,pixelsPerStep) {
  const height=scale.clientHeight||218;
  const center=Math.floor(value/step)*step;
  const ticks=[];
  for(let i=-6;i<=6;i++){
    const tick=center+i*step;
    if(tick<0)continue;
    const top=height/2+(value-tick)/step*pixelsPerStep;
    if(top<-10||top>height+10)continue;
    ticks.push('<div class="tape-tick" style="top:'+top.toFixed(1)+'px"><span>'+tick+'</span></div>');
  }
  scale.innerHTML=ticks.join('');
}

function compass(strip,heading){
  const width=strip.clientWidth||320;
  const center=Math.floor(heading/10)*10;
  const ticks=[];
  for(let i=-7;i<=7;i++){
    const n=center+i*10,normalized=(n%360+360)%360;
    const x=width/2+(n-heading)*width/116;
    if(x<15||x>width-15)continue;
    const label=cardinal[normalized]||((normalized%30===0)?pad(normalized):'');
    ticks.push('<span class="compass-tick" style="left:'+x.toFixed(1)+'px;height:'+(label?12:7)+'px">'+(label?'<b>'+label+'</b>':'')+'</span>');
  }
  strip.innerHTML=ticks.join('');
}

function meter(id,value) {
  const fill=byId(id+'-meter');
  fill.style.width=clamp(value,0,100)+'%';
  byId(id+'-value').textContent=Math.round(value)+'%';
  if(id!=='ice')fill.style.background=value<20?'#ff8f78':value<45?'#ffd087':'#7ce4df';
}

export function createHUD() {
  const hud=byId('hud'),objective=byId('objective'),warning=byId('warning'),marker=byId('target-marker');
  const speedScale=byId('speed-scale'),altitudeScale=byId('altitude-scale'),compassStrip=byId('compass-strip');
  let lastObjective='';
  return {
    show(){hud.hidden=false;},
    hide(){hud.hidden=true;},
    update(state,tracker,description,cameraMode,camera,audioMuted,result=false) {
      hud.classList.toggle('cockpit-hud',cameraMode==='cockpit');
      hud.classList.toggle('result-visible',result);
      const ias=state.speed*MS_TO_KNOTS;
      const altitude=state.y*METERS_TO_FEET;
      const heading=headingDegrees(state.heading);
      const rate=Math.round(state.vy*MS_TO_FPM/10)*10;
      byId('speed-value').textContent=pad(ias);
      byId('altitude-value').textContent=pad(altitude,4);
      byId('heading-number').textContent=pad(heading);
      byId('vertical-rate').textContent=(rate>=0?'+':'−')+Math.abs(rate)+' FPM';
      const speedState=byId('speed-state');
      speedState.textContent=state.stall?'STALL':state.stallWarning?'LOW SPEED':state.onGround?'ICE ROLL':'GREEN ARC';
      speedState.style.color=state.stall?'#ff9b85':state.stallWarning?'#ffd184':'#7ce4df';
      tape(speedScale,Math.round(ias),10,28);
      tape(altitudeScale,Math.round(altitude),100,29);
      compass(compassStrip,heading);
      const count=tracker.total?'<span class="objective-count">'+tracker.completed+'/'+tracker.total+'</span>':'';
      const bars=Array.from({length:tracker.total},(_,i)=>'<i class="'+(i<tracker.completed?'done':i===tracker.completed?'active':'')+'"></i>').join('');
      const html='<div class="objective-kicker">SORTIE '+tracker.definition.number+' · '+(tracker.id==='free'?'TRAINING':'FIELD OPERATIONS')+'</div>'+
        '<div class="objective-name"><span>'+tracker.definition.name+'</span>'+count+'</div>'+
        '<div class="objective-detail">'+description.detail+'</div>'+(bars?'<div class="progress">'+bars+'</div>':'');
      if(html!==lastObjective){objective.innerHTML=html;lastObjective=html;}
      meter('fuel',state.fuel);meter('ice',state.ice);meter('frame',100-state.damage);
      byId('throttle-value').textContent='THR '+Math.round(state.throttle*100)+'%';
      byId('flaps-value').textContent='FLAPS '+[0,15,30][state.flaps]+'°';
      byId('gear-value').textContent=state.gear?'SKIS DOWN':'SKIS UP';
      byId('gear-value').classList.toggle('on',state.gear);
      byId('heat-value').textContent=state.heat?'HEAT ON':'HEAT OFF';
      byId('heat-value').classList.toggle('on',state.heat);
      const windRight=state.wind.x*Math.cos(state.heading)+state.wind.z*Math.sin(state.heading);
      byId('wind-value').textContent=(windRight>=0?'→ ':'← ')+Math.round(Math.hypot(state.wind.x,state.wind.z)*MS_TO_KNOTS)+' KT';
      byId('camera-label').textContent=cameraMode==='cockpit'?'COCKPIT / FS-4':'CHASE / FS-4';
      byId('mute-label').textContent=audioMuted?'M MUTED':'M SOUND';
      const guidance=byId('guidance');
      guidance.textContent=tracker.message&&state.time<tracker.messageUntil?tracker.message:description.guidance;
      guidance.hidden=result;
      guidance.style.borderColor=description.ready?'#81ecc0':'#d8e5d280';
      let notice='';
      if(state.stall)notice='STALL · LOWER NOSE';
      else if(state.stallWarning)notice='STALL WARNING · ADD POWER';
      else if(state.brakes&&state.onGround)notice='BRAKES SET';
      else if(state.flaps&&state.speed>(state.flaps===2?43:49))notice='FLAP OVERSPEED';
      else if(state.fuel<15)notice='LOW FUEL';
      else if(freezingMist(state)&&!state.heat)notice='FREEZING MIST · H HEAT';
      warning.textContent=notice;
      warning.classList.toggle('active',!!notice&&!result);
      warning.classList.toggle('critical',state.stall||state.fuel<10);
      if(result){marker.hidden=true;return;}
      projection.set(description.target.x,description.target.y,description.target.z).project(camera);
      const visible=projection.z<1&&projection.z>-1&&Math.abs(projection.x)<.80&&Math.abs(projection.y)<.72;
      // The physical ring and photo gate are the forward-view markers. A small edge cue helps reacquire them.
      marker.hidden=visible&&tracker.id!=='drop';
      if(tracker.id==='free'&&state.onGround)marker.hidden=true;
      if(!marker.hidden){
        let x=projection.x,y=projection.y;
        if(projection.z>1){x=-Math.sign(x||1);y=.25;}
        x=clamp(x,-.72,.72); y=clamp(y,-.62,.68);
        marker.style.left=((x+1)*50)+'%';marker.style.top=((1-y)*50)+'%';
        marker.querySelector('b').textContent=description.marker+' · '+Math.round(description.distance)+' M';
      }
    }
  };
}
