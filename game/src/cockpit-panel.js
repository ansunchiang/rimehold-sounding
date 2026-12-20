import * as THREE from '../vendor/three.module.min.js';
import { box, beam, cylinder, material, canvasTexture } from './scene-primitives.js';
import { DIALS, dialFace, needleMesh, dialNeedleAngle, attitudeFace, glassTexture } from './instruments-draw.js';
import { MS_TO_KNOTS, METERS_TO_FEET, MS_TO_FPM } from './world-layout.js';
import { degrees, headingDegrees, clamp } from './random.js';

const panelDark=material('#263944',.76);
const edge=material('#697f86',.45,{metalness:.35});
const iron=material('#172631',.83);
const frame=material('#a5b5b7',.54,{metalness:.22});
const amber=material('#dbb276',.43,{emissive:'#b26929',emissiveIntensity:.25});
const canvasBasic=texture=>new THREE.MeshBasicMaterial({map:texture,side:THREE.DoubleSide});

function circle(parent,radius,z,mat) {
  const mesh=new THREE.Mesh(new THREE.CircleGeometry(radius,40),mat);
  mesh.position.z=z;parent.add(mesh);return mesh;
}

function mechanicalDial(parent,id,x,y,r) {
  const group=new THREE.Group();group.position.set(x,y,-1.54);parent.add(group);
  const bezel=new THREE.Mesh(new THREE.CylinderGeometry(r+.018,r+.025,.065,40),edge);
  bezel.rotation.x=Math.PI/2;group.add(bezel);
  circle(group,r+.005,.035,new THREE.MeshBasicMaterial({color:'#0b1d29'}));
  const face=circle(group,r*.90,.038,canvasBasic(dialFace(DIALS[id])));
  const needle=needleMesh(r*.72,r*.055);
  needle.position.z=.046;group.add(needle);
  circle(group,r*.10,.052,new THREE.MeshBasicMaterial({color:'#d7c39d'}));
  const glass=circle(group,r*.91,.058,new THREE.MeshBasicMaterial({
    map:glassTexture(),transparent:true,depthWrite:false
  }));
  const switchKnob=cylinder(group,.018,.022,.035,[r*.76,-r*.76,.044],edge,8);
  switchKnob.rotation.x=Math.PI/2;
  return {face,needle,glass};
}

function artificialHorizon(parent,x,y,r) {
  const group=new THREE.Group();group.position.set(x,y,-1.54);parent.add(group);
  const bezel=new THREE.Mesh(new THREE.CylinderGeometry(r+.022,r+.024,.065,40),edge);
  bezel.rotation.x=Math.PI/2;group.add(bezel);
  circle(group,r,.037,new THREE.MeshBasicMaterial({color:'#091c27'}));
  const texture=attitudeFace();texture.wrapS=texture.wrapT=THREE.ClampToEdgeWrapping;
  const face=circle(group,r*.87,.04,canvasBasic(texture));
  const ring=new THREE.Mesh(new THREE.RingGeometry(r*.88,r*.97,40),new THREE.MeshBasicMaterial({color:'#172d37'}));
  ring.position.z=.051;group.add(ring);
  const indexMat=new THREE.MeshBasicMaterial({color:'#ffcc8e'});
  box(group,[r*.57,.013,.01],[-r*.40,0,.055],indexMat,[0,0,.04]);
  box(group,[r*.57,.013,.01],[r*.40,0,.055],indexMat,[0,0,-.04]);
  box(group,[.04,.04,.01],[0,.0,.057],indexMat,[0,0,Math.PI/4]);
  circle(group,r*.88,.061,new THREE.MeshBasicMaterial({map:glassTexture(),transparent:true,depthWrite:false}));
  return {face,texture};
}

function legendTexture(text,background='#283944',foreground='#e5d5ac') {
  return canvasTexture(256,64,(ctx,w,h)=>{
    ctx.fillStyle=background;ctx.fillRect(0,0,w,h);
    ctx.fillStyle=foreground;ctx.font='bold 31px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.fillText(text,w/2,h/2);
  });
}

function label(parent,text,x,y,w,h) {
  const face=new THREE.Mesh(new THREE.PlaneGeometry(w,h),canvasBasic(legendTexture(text)));
  face.position.set(x,y,-1.48);parent.add(face);return face;
}

function annunciate(parent,x,y,text) {
  const backing=box(parent,[.34,.115,.04],[x,y,-1.48],iron);
  const face=new THREE.Mesh(new THREE.PlaneGeometry(.30,.076),canvasBasic(legendTexture(text,'#1b3c42','#a9e6b8')));
  face.position.set(x,y,-1.451);parent.add(face);
  return face;
}

function windshield(parent) {
  // Pillars are far to either side of the forward view, so the sightline remains open.
  for(const s of [-1,1]){
    beam(parent,[s*1.56,-.72,-1.72],[s*1.66,.96,-1.75],.053,frame,10);
    beam(parent,[s*1.66,.96,-1.75],[s*.97,1.14,-.7],.047,frame,10);
    beam(parent,[s*1.45,-.49,-1.50],[s*1.2,-.43,-.66],.06,iron,10);
    beam(parent,[s*1.54,-.5,-1.69],[s*1.78,.03,-1.85],.025,edge);
    // The bent side glazing catches pale twilight along its edges.
    const panel=new THREE.Mesh(new THREE.PlaneGeometry(.58,1.66),new THREE.MeshBasicMaterial({
      color:'#82b7dc',transparent:true,opacity:.055,depthWrite:false,side:THREE.DoubleSide
    }));
    panel.position.set(s*1.53,.23,-1.52);panel.rotation.y=s*.37;parent.add(panel);
  }
  beam(parent,[-1.66,.96,-1.75],[1.66,.96,-1.75],.055,frame,10);
  beam(parent,[0,.96,-1.75],[0,1.22,-.65],.025,edge);
  const visor=box(parent,[1.1,.12,.40],[0,1.00,-1.43],iron,[-.13,0,0]);
  // The cream engine bonnet is seen beyond the black glare shield.
  const bonnet=new THREE.Mesh(new THREE.CylinderGeometry(.57,.68,2.45,32,1,false,0,Math.PI),material('#dfd6b7',.45));
  bonnet.rotation.x=Math.PI/2;bonnet.rotation.z=Math.PI/2;bonnet.position.set(0,-1.17,-4);parent.add(bonnet);
  box(parent,[.27,.035,1.9],[0,-.56,-3.6],material('#a64932',.47));
}

export function createCockpit(camera) {
  const cabin=new THREE.Group();
  cabin.name='Fulmar cockpit canopy and luminous instruments';
  camera.add(cabin);
  windshield(cabin);
  const group=new THREE.Group();
  group.position.set(0,.10,-.58);
  cabin.add(group);
  const shell=box(group,[3.32,1.08,.16],[0,-.91,-1.67],iron);
  box(group,[3.23,.91,.085],[0,-.88,-1.55],panelDark);
  box(group,[3.44,.13,.40],[0,-.40,-1.60],iron);
  box(group,[3.38,.045,.39],[0,-.325,-1.60],edge);
  // Outer metal trim and real rivets along the instrument shroud.
  for(const x of [-1.59,1.59])box(group,[.036,.87,.05],[x,-.88,-1.48],edge);
  for(let i=0;i<13;i++){
    const screw=cylinder(group,.017,.017,.019,[-1.49+i*.248,-.49,-1.487],edge,8);
    screw.rotation.x=Math.PI/2;
  }
  label(group,'FULMAR  FS–4',-1.16,-.49,.63,.11);
  label(group,'RIMEHOLD  /  AIR 04',1.13,-.49,.74,.11);
  const speed=mechanicalDial(group,'speed',-.90,-.76,.245);
  const attitude=artificialHorizon(group,-.32,-.76,.245);
  const altitude=mechanicalDial(group,'altitude',.26,-.76,.245);
  const climb=mechanicalDial(group,'climb',.84,-.76,.215);
  const rpm=mechanicalDial(group,'rpm',-1.38,-.76,.176);
  const heading=mechanicalDial(group,'heading',-.36,-1.25,.193);
  const fuel=mechanicalDial(group,'fuel',.22,-1.25,.193);
  const altShort=needleMesh(.115,.017,'#eaf6df');altShort.position.z=.048;altitude.needle.parent.add(altShort);
  const radio=new THREE.Mesh(new THREE.PlaneGeometry(.55,.16),canvasBasic(legendTexture('121.50  COM','#172c29','#bdfac2')));
  radio.position.set(1.35,-.75,-1.479);group.add(radio);
  const radio2=new THREE.Mesh(new THREE.PlaneGeometry(.55,.13),canvasBasic(legendTexture('POLAR  03','#132a33','#e8ba78')));
  radio2.position.set(1.35,-.94,-1.479);group.add(radio2);
  const skis=annunciate(group,-1.18,-1.06,'SKIS');
  const heat=annunciate(group,-.79,-1.06,'HEAT');
  const ice=annunciate(group,.88,-1.08,'ICE');
  const stall=annunciate(group,1.27,-1.08,'STALL');
  for(const x of [-1.33,-1.04,-.77,.76,1.07,1.35]){
    const switchBase=cylinder(group,.036,.04,.03,[x,-1.27,-1.48],edge,8);
    switchBase.rotation.x=Math.PI/2;
    beam(group,[x,-1.28,-1.44],[x,-1.22,-1.38],.017,amber,8);
  }
  const grip=box(group,[.32,.11,.16],[0,-1.235,-.96],iron,[.13,0,0]);
  beam(group,[0,-1.7,-1.12],[0,-1.24,-.96],.035,edge);
  cabin.visible=false;
  return {
    group:cabin,
    update(state) {
      speed.needle.rotation.z=dialNeedleAngle(state.speed*MS_TO_KNOTS,160,false);
      altitude.needle.rotation.z=dialNeedleAngle(state.y*METERS_TO_FEET/100,10,true);
      altShort.rotation.z=dialNeedleAngle(state.y*METERS_TO_FEET/1000,10,true);
      climb.needle.rotation.z=dialNeedleAngle(clamp(state.vy*MS_TO_FPM/1000,-2,2)+2,4,false);
      rpm.needle.rotation.z=dialNeedleAngle(7+state.throttle*21,30,false);
      heading.needle.rotation.z=dialNeedleAngle(headingDegrees(state.heading)/30,12,true);
      fuel.needle.rotation.z=dialNeedleAngle(state.fuel,100,false);
      attitude.face.rotation.z=-state.bank;
      attitude.texture.offset.y=clamp(state.pitch*1.15,-.25,.25);
      skis.material.color.set(state.gear?'#d7ffc0':'#647e83');
      heat.material.color.set(state.heat?'#ffe097':'#647e83');
      ice.material.color.set(state.ice>20?'#ffb573':'#66868a');
      stall.material.color.set(state.stall?'#ff9576':'#647e83');
      grip.rotation.z=-state.bank*.5;
    }
  };
}
