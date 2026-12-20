import { clamp } from './random.js';
import { ICE_ZONE } from './world-layout.js';

export function freezingMist(state) {
  const inLayer = state.y > ICE_ZONE.low && state.y < ICE_ZONE.high && state.z < -1000;
  return inLayer && Math.abs(state.x - 140*Math.sin(state.z/480)) < 1450;
}

export function updateResources(state, dt) {
  const burn = .030 + .17 * state.throttle + (state.heat ? .095 : 0);
  state.fuel = Math.max(0,state.fuel - burn*dt);
  if(state.heat) state.ice=clamp(state.ice-3.25*dt,0,100);
  else if(freezingMist(state)) state.ice=clamp(state.ice+(1.45+state.speed*.009)*dt,0,100);
  else state.ice=Math.max(0,state.ice-.06*dt);
  const flapLimit=state.flaps===2?43:49;
  if(state.flaps && state.speed>flapLimit) {
    state.damage=clamp(state.damage+(state.speed-flapLimit)*.27*dt,0,100);
  }
  if(state.fuel===0)state.throttle=0;
  state.frame=100-state.damage;
}

export function effectiveAircraft(state) {
  return {
    massFactor:1+state.ice*.0032,
    liftFactor:Math.max(.64,1-state.ice*.0024-state.damage*.0011),
    dragFactor:1+state.ice*.006+state.damage*.003,
    engineFactor:Math.max(.43,1-state.damage*.004)
  };
}
