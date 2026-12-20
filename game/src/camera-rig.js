import * as THREE from '../vendor/three.module.min.js';
import { ease, clamp } from './random.js';

const upVector=new THREE.Vector3(0,1,0);
const rotation=new THREE.Quaternion(),lookRotation=new THREE.Quaternion();
const euler=new THREE.Euler(0,0,0,'YXZ');
const desired=new THREE.Vector3(),target=new THREE.Vector3(),forward=new THREE.Vector3(),offset=new THREE.Vector3();
const matrix=new THREE.Matrix4();

export function createCameraRig(camera,aircraft,cockpit) {
  let mode='chase',settled=false;
  let orbitYaw=0,orbitPitch=0;
  return {
    get mode(){return mode;},
    setMode(next){mode=next;settled=false;},
    reset(){settled=false;orbitYaw=0;orbitPitch=0;},
    update(state,input,dt,snap=false,variant='') {
      const isCockpit=mode==='cockpit';
      aircraft.root.visible=!isCockpit;
      cockpit.group.visible=isCockpit;
      orbitYaw=ease(orbitYaw,input.lookX||0,7,dt);
      orbitPitch=ease(orbitPitch,input.lookY||0,7,dt);
      forward.set(Math.sin(state.heading),0,-Math.cos(state.heading));
      const near=isCockpit;
      camera.fov=near?64:variant==='title'?52:56;
      camera.near=near?.075:.4;
      camera.updateProjectionMatrix();
      if(isCockpit){
        rotation.setFromEuler(euler.set(state.pitch,-state.heading,-state.bank,'YXZ'));
        desired.set(0,1.20,-2.20).applyQuaternion(rotation).add(aircraft.root.position);
        lookRotation.setFromEuler(euler.set(-orbitPitch,-orbitYaw,0,'YXZ'));
        rotation.multiply(lookRotation);
        // A small shudder is visible through the windshield during buffet.
        if(state.stall)rotation.multiply(new THREE.Quaternion().setFromEuler(euler.set(Math.sin(state.time*37)*.009,0,Math.cos(state.time*31)*.014)));
      }else{
        const titleView=variant==='title',dropView=variant==='drop',groundView=variant==='touchdown';
        const distance=titleView?-22:dropView?38:groundView?40:38;
        const lateral=titleView?-28:dropView?-18:groundView?-14:16;
        const height=titleView?11:dropView?22:groundView?8.5:8.2;
        offset.set(lateral+Math.sin(orbitYaw)*Math.abs(distance),height+orbitPitch*19,Math.cos(orbitYaw)*distance);
        rotation.setFromEuler(euler.set(0,-state.heading,0,'YXZ'));
        desired.copy(offset).applyQuaternion(rotation).add(aircraft.root.position);
        const groundClearance=state.onGround?5.5:4.5;
        desired.y=Math.max(desired.y,groundClearance);
        target.copy(aircraft.root.position).addScaledVector(forward,titleView?0:dropView?22:47);
        target.y+=titleView?0:dropView?-24:groundView?0:1.2+state.pitch*17;
        if(titleView){
          const viewing=aircraft.root.position.clone().sub(desired).normalize();
          const right=viewing.cross(new THREE.Vector3(0,1,0)).normalize();
          target.addScaledVector(right,-12);
        }
        upVector.set(-Math.sin(state.bank)*.33,1,0).applyAxisAngle(new THREE.Vector3(0,1,0),-state.heading);
        matrix.lookAt(desired,target,upVector);
        rotation.setFromRotationMatrix(matrix);
      }
      if(!settled||snap){
        camera.position.copy(desired);camera.quaternion.copy(rotation);settled=true;
      }else{
        const t=1-Math.exp(-(near?14:6)*dt);
        camera.position.lerp(desired,t);
        camera.quaternion.slerp(rotation,t);
      }
      camera.updateMatrixWorld();
    }
  };
}
