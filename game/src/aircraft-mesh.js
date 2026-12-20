import * as THREE from '../vendor/three.module.min.js';
import { box, beam, cylinder, material, canvasTexture } from './scene-primitives.js';
import { ease } from './random.js';

const cream = material('#f4dfba',.43,{metalness:.12,emissive:'#776348',emissiveIntensity:.19});
const oxide = material('#ac452b',.48,{metalness:.12,emissive:'#64270e',emissiveIntensity:.13});
const scarlet = material('#b44730',.38,{metalness:.13});
const pale = material('#f7eed2',.65);
const dark = material('#263645',.48);
const gasket = material('#62727b',.68);
const metal = material('#a3b0b5',.37,{metalness:.64});
const glass = material('#315c76',.14,{metalness:.42});
const rubber = material('#263039',.83);
const seam = material('#a0a59c',.8);

function loft(parent, profiles, segments, mats, selector) {
  const vertices=[], indices=[];
  const geometry = new THREE.BufferGeometry();
  for(const [z,cy,rx,ry] of profiles){
    for(let i=0;i<segments;i++){
      const a=i/segments*2*Math.PI;
      vertices.push(Math.cos(a)*rx,cy+Math.sin(a)*ry,z);
    }
  }
  for(let p=0;p<profiles.length-1;p++){
    for(let i=0;i<segments;i++){
      const a=p*segments+i,b=p*segments+(i+1)%segments,c=(p+1)*segments+i,d=(p+1)*segments+(i+1)%segments;
      const start=indices.length;
      indices.push(a,b,c,b,d,c);
      geometry.addGroup(start,6,selector(p,i,segments));
    }
  }
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  // Sort the opaque panels by paint so each material is drawn only once.
  const ordered=[];
  const groups=geometry.groups.slice();
  geometry.clearGroups();
  for(let mi=0;mi<mats.length;mi++){
    const start=ordered.length;
    for(const group of groups){
      if(group.materialIndex===mi)ordered.push(...indices.slice(group.start,group.start+group.count));
    }
    if(ordered.length>start)geometry.addGroup(start,ordered.length-start,mi);
  }
  geometry.setIndex(ordered);geometry.computeVertexNormals();
  const mesh=new THREE.Mesh(geometry,mats);parent.add(mesh);return mesh;
}

function singleFace(parent,points,mat) {
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(points.flat(),3));
  geometry.setIndex([0,1,2,0,2,3]);geometry.computeVertexNormals();
  const mesh=new THREE.Mesh(geometry,mat);parent.add(mesh);return mesh;
}

function body(parent) {
  const profiles=[
    [-6.04,.12,.22,.23],[-5.62,.12,.94,.96],[-4.75,.09,1.10,1.14],
    [-3.75,.09,1.13,1.18],[-2.75,.10,1.22,1.30],
    [-1.35,.12,1.28,1.37],[.65,.10,1.28,1.33],[2.2,.06,.95,1.03],
    [3.8,.18,.62,.73],[5.15,.31,.35,.43],[6.12,.36,.12,.17],[6.25,.38,.025,.03]
  ];
  loft(parent,profiles,20,[cream,oxide,dark],(p,i,n)=>{
    const a=(i+.5)/n*Math.PI*2;
    if(p===0 || p===1) return 1;
    if(p<9 && Math.sin(a)<.02 && Math.sin(a)>-.6) return 1;
    return 0;
  });
  // Black firewall and narrow spinner collar.
  const collar=cylinder(parent,.93,.93,.17,[0,.12,-5.64],metal,24);
  collar.rotation.x=Math.PI/2;
  const spinner=new THREE.Mesh(new THREE.ConeGeometry(.48,1.13,24),oxide);
  spinner.rotation.x=-Math.PI/2;spinner.position.set(0,.12,-6.19);parent.add(spinner);
  // Two swept windshield panes, side glazing and door skins.
  const windowMat=glass.clone();windowMat.side=THREE.DoubleSide;
  for(const side of [-1,1]){
    singleFace(parent,[[side*.08,1.33,-2.62],[side*1.03, .69,-2.94],[side*1.05,.62,-3.77],[side*.12,.98,-3.75]],windowMat);
    const coords=[
      [side*1.08,.97,-2.66],[side*1.29,1.02,-1.25],[side*1.31,.27,-1.2],[side*1.17,.26,-2.75]
    ];
    singleFace(parent,side===1?coords:[...coords].reverse(),windowMat);
    const rear=[
      [side*1.295,.96,-.99],[side*1.28,.95,.36],[side*1.34,.3,.5],[side*1.34,.31,-1.0]
    ];
    singleFace(parent,side===1?rear:[...rear].reverse(),windowMat);
    for(const list of [coords,rear]){
      for(let i=0;i<4;i++)beam(parent,list[i],list[(i+1)%4],.045,gasket,6);
    }
    box(parent,[.08,.055,.43],[side*1.305,-.13,-.76],metal);
    beam(parent,[side*1.27,-.72,-1.12],[side*1.29,.28,-1.08],.026,seam,6);
    beam(parent,[side*1.2,-.70,-2.78],[side*1.27,-.72,-1.12],.023,seam,6);
    for(let i=0;i<7;i++){
      box(parent,[.065,.18,.074],[side*1.02,.13,-4.69+i*.18],dark,[0,0,side*.25]);
    }
    // Exhaust stack and exposed warm-metal mounting bolts.
    beam(parent,[side*.79,-.68,-4.65],[side*.95,-.84,-3.98],.14,dark);
    beam(parent,[side*.95,-.84,-3.98],[side*.99,-.91,-3.65],.15,metal);
    const label=canvasTexture(512,128,(ctx,w,h)=>{
      ctx.fillStyle='#e9e2c9';ctx.fillRect(0,0,w,h);
      ctx.fillStyle='#87392c';ctx.font='900 81px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.fillText('FS–041',w/2,h/2+3);
    });
    const registration=new THREE.Mesh(new THREE.PlaneGeometry(2.6,.65),new THREE.MeshStandardMaterial({map:label,roughness:.66}));
    registration.position.set(side*1.03,.16,1.65);registration.rotation.y=side*Math.PI/2;parent.add(registration);
  }
  beam(parent,[0,1.28,-2.5],[0,.98,-3.76],.045,cream);
  // Fastener heads on the cowling seam.
  for(let i=0;i<12;i++){
    const angle=i*Math.PI/6;
    const rivet=new THREE.Mesh(new THREE.SphereGeometry(.045,5,4),metal);
    rivet.position.set(Math.cos(angle)*1.06,.10+Math.sin(angle)*1.12,-4.9);parent.add(rivet);
  }
  beam(parent,[0,1.45,1.7],[0,2.05,1.58],.034,dark);
  beam(parent,[0,2.05,1.58],[0,1.77,4.4],.013,dark);
}

function airfoil(parent,sections,matList,choose) {
  // Rounded leading edge, curved upper skin, narrow trailing edge.
  const sectionShape=[
    [0,.04],[.04,.105],[.18,.155],[.42,.12],[.75,.07],[1,0],
    [.76,-.025],[.37,-.055],[.10,-.04]
  ];
  const verts=[], indices=[];
  const geometry=new THREE.BufferGeometry();
  for(const [x,y,front,chord] of sections){
    for(const [u,v] of sectionShape) verts.push(x,y+v*chord,front+u*chord);
  }
  const n=sectionShape.length;
  for(let s=0;s<sections.length-1;s++){
    const start=indices.length;
    for(let k=0;k<n;k++){
      const a=s*n+k,b=s*n+(k+1)%n,c=(s+1)*n+k,d=(s+1)*n+(k+1)%n;
      indices.push(a,b,c,b,d,c);
    }
    geometry.addGroup(start,indices.length-start,choose(s));
  }
  for(const end of [0,sections.length-1]){
    const start=indices.length, offset=end*n;
    for(let k=1;k<n-1;k++)indices.push(offset,offset+k,offset+k+1);
    geometry.addGroup(start,indices.length-start,choose(Math.max(0,end-1)));
  }
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));
  geometry.setIndex(indices);geometry.computeVertexNormals();
  const mats=matList.map(mat=>{ const m=mat.clone();m.side=THREE.DoubleSide;return m;});
  const mesh=new THREE.Mesh(geometry,mats);parent.add(mesh);return mesh;
}

function wings(parent) {
  const sections=[
    [-10.65,2.05,-1.84,2.14],[-10.08,2.05,-2.27,3.04],
    [-8.85,1.94,-2.62,3.64],[-7.4,1.87,-2.76,3.93],
    [-5.8,1.66,-2.84,4.24],[-1.25,1.52,-2.9,4.45],
    [1.25,1.52,-2.9,4.45],[5.8,1.66,-2.84,4.24],
    [7.4,1.87,-2.76,3.93],[8.85,1.94,-2.62,3.64],
    [10.08,2.05,-2.27,3.04],[10.65,2.05,-1.84,2.14]
  ];
  airfoil(parent,sections,[cream,scarlet,pale],s => s<3||s>7 ? 1 : s===3||s===7?2:0);
  const flaps=[];
  for(const side of [-1,1]){
    const s=side;
    // Lower V struts of the wing and a fine rear tie member.
    beam(parent,[s*.98,-.76,-.57],[s*6.35,1.46,-1.44],.13,cream);
    beam(parent,[s*.98,-.76,-.57],[s*5.33,1.46,.54],.085,metal);
    beam(parent,[s*4.7,1.40,-1.44],[s*4.7,1.43,.6],.065,gasket);
    for(const x of [2.5,5.8,7.45,8.88]){
      beam(parent,[s*x,1.95+.042*x,-2.12],[s*x,1.68+.041*x,.95],.024,seam,6);
    }
    beam(parent,[s*2.2,1.93,-1.02],[s*7.1,2.16,-.96],.026,seam,6);
    const flap=new THREE.Group();
    flap.position.set(s*3.65,1.65,.95);
    box(flap,[4.6,.14,.72],[0,0,.36],cream);
    box(flap,[4.55,.045,.035],[0,.085,.17],gasket);
    parent.add(flap);flaps.push(flap);
    const aileron=box(parent,[3.35,.14,.60],[s*8.15,1.89,.77],oxide);
    aileron.name=side===1?'right aileron':'left aileron';
    const nav=new THREE.Mesh(new THREE.SphereGeometry(.12,8,6),new THREE.MeshBasicMaterial({color:side===1?'#69fcc3':'#ff533c'}));
    nav.position.set(s*10.54,2.10,-.8);parent.add(nav);
    const landingLight=new THREE.Mesh(new THREE.SphereGeometry(.16,12,8),new THREE.MeshBasicMaterial({color:'#fff1c1'}));
    landingLight.scale.set(1,.72,.48);landingLight.position.set(s*4.2,1.45,-2.65);parent.add(landingLight);
  }
  const wingText=canvasTexture(512,128,(ctx,w,h)=>{
    ctx.clearRect(0,0,w,h);ctx.fillStyle='#673b31';ctx.font='900 83px system-ui';
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('F S – 4',w/2,h/2);
  });
  const panel=new THREE.Mesh(new THREE.PlaneGeometry(4.6,1.15),new THREE.MeshBasicMaterial({
    map:wingText,transparent:true,depthWrite:false
  }));
  panel.rotation.x=-Math.PI/2; panel.position.set(4.15,2.35,-1.5);parent.add(panel);
  const leftLabel=panel.clone();leftLabel.position.x=-4.15;leftLabel.rotation.z=Math.PI;parent.add(leftLabel);
  return flaps;
}

function tail(parent) {
  airfoil(parent,[[-3.65,.59,3.88,1.48],[-3.3,.59,3.36,2.02],[-1.4,.48,3.22,2.3],[0,.48,3.19,2.35],
    [1.4,.48,3.22,2.3],[3.3,.59,3.36,2.02],[3.65,.59,3.88,1.48]],
  [cream,oxide],s=>s===0||s===5?1:0);
  const outline = new THREE.Shape();
  outline.moveTo(3.45,.61);outline.lineTo(5.75,.65);outline.lineTo(6.1,3.07);
  outline.lineTo(5.36,3.44);outline.lineTo(4.72,3.19);outline.closePath();
  const fin=new THREE.Mesh(new THREE.ExtrudeGeometry(outline,{depth:.14,bevelEnabled:true,bevelThickness:.06,bevelSize:.045,bevelSegments:1}),oxide);
  // Shape x is fuselage z. Shape y is height.
  fin.rotation.y=-Math.PI/2;fin.position.x=-.07;parent.add(fin);
  for(const side of [-1,1]){
    singleFace(parent,[[side*.151,1.65,4.28],[side*.151,1.65,5.88],[side*.151,2.36,6],[side*.151,2.36,4.55]],pale);
  }
  const rudder=box(parent,[.19,1.9,.47],[0,1.88,5.92],scarlet,[.14,0,0]);
  const tailLight=new THREE.Mesh(new THREE.SphereGeometry(.12,8,6),new THREE.MeshBasicMaterial({color:'#fff7d6'}));
  tailLight.position.set(0,.38,6.27);parent.add(tailLight);
  return rudder;
}

function ski(parent,length,width,position) {
  const group=new THREE.Group();group.position.set(...position);
  const shape=new THREE.Shape();
  shape.moveTo(-length/2,.29);shape.quadraticCurveTo(-length*.44,.02,-length*.30,-.06);
  shape.lineTo(length*.44,-.06);shape.quadraticCurveTo(length*.49,-.04,length/2,.10);
  shape.lineTo(length*.34,.15);shape.lineTo(-length*.21,.16);
  shape.quadraticCurveTo(-length*.36,.27,-length/2,.43);shape.closePath();
  const base=new THREE.Mesh(new THREE.ExtrudeGeometry(shape,{depth:width,bevelEnabled:true,bevelThickness:.056,bevelSize:.046,bevelSegments:1}),oxide);
  base.rotation.y=-Math.PI/2;base.position.x=-width/2;group.add(base);
  box(group,[width*.86,.12,length*.63],[0,.12,.1],metal);
  for(const side of [-1,1])beam(group,[side*width*.3,.25,-length*.28],[side*width*.3,.25,length*.34],.034,dark);
  parent.add(group);return group;
}

function undercarriage(parent) {
  const gear=[];
  for(const side of [-1,1]){
    const group=new THREE.Group();group.position.set(side*.78,-.67,-.72);
    const contact=[side*1.15,-1.75,.1];
    beam(group,[0,0,0],contact,.13,metal);
    beam(group,[0,0,.84],contact,.095,cream);
    beam(group,[0,-.18,-.1],[side*.59,-1.28,.08],.21,cream);
    const hub=cylinder(group,.48,.48,.43,[contact[0],contact[1]+.18,contact[2]],rubber);
    hub.rotation.z=Math.PI/2;
    const disc=cylinder(group,.25,.25,.49,[contact[0],contact[1]+.18,contact[2]],metal);
    disc.rotation.z=Math.PI/2;
    ski(group,4.2,.91,[contact[0],contact[1]-.28,contact[2]-.23]);
    parent.add(group); gear.push(group);
  }
  const back=new THREE.Group();back.position.set(0,.05,5.34);
  beam(back,[0,0,0],[0,-1.86,.32],.072,metal);
  ski(back,1.65,.54,[0,-2.1,.19]);parent.add(back);
  gear.push(back);
  return gear;
}

function propeller(parent) {
  const prop=new THREE.Group();prop.position.set(0,.12,-6.02);
  for(let i=0;i<3;i++){
    const blade=box(prop,[.18,1.6,.23],[0,.9,0],dark,[0,0,0]);
    const assembly=new THREE.Group();
    prop.remove(blade);assembly.add(blade);
    box(assembly,[.20,.21,.24],[0,1.62,0],pale);
    assembly.rotation.z=i*Math.PI*2/3;
    prop.add(assembly);
  }
  const blurMap=canvasTexture(256,256,(ctx,w,h)=>{
    ctx.translate(w/2,h/2);
    const radius=w*.46;
    for(let i=0;i<24;i++){
      ctx.fillStyle=i%3?'#243f4b0d':'#f9eed525';
      ctx.beginPath();ctx.moveTo(0,0);ctx.arc(0,0,radius,i*Math.PI/12,i*Math.PI/12+.14);ctx.closePath();ctx.fill();
    }
    ctx.strokeStyle='#edeed85b';ctx.lineWidth=2;
    ctx.beginPath();ctx.arc(0,0,radius,0,Math.PI*2);ctx.stroke();
  });
  const blur=new THREE.Mesh(new THREE.PlaneGeometry(4.1,4.1),new THREE.MeshBasicMaterial({
    map:blurMap,transparent:true,depthWrite:false,side:THREE.DoubleSide
  }));
  blur.position.set(0,.12,-6.03);parent.add(prop,blur);
  return {prop,blur};
}

export function createAircraft(scene) {
  const root=new THREE.Group();
  root.name='Fulmar FS-4 survey aircraft';
  root.rotation.order='YXZ';
  body(root);const flaps=wings(root);const rudder=tail(root);const gear=undercarriage(root);
  const engine=propeller(root);
  scene.add(root);
  let gearAmount=1, flapAngle=0;
  return {
    root,
    update(state,dt) {
      root.position.set(state.x,state.y,state.z);
      root.rotation.set(state.pitch,-state.heading,-state.bank,'YXZ');
      if(state.crashed) root.rotation.z-=.16;
      if(state.stall && !state.onGround) root.rotation.z+=Math.sin(state.time*31)*.025;
      gearAmount=ease(gearAmount,state.gear?1:0,3,dt);
      for(let i=0;i<gear.length;i++){
        gear[i].scale.y=.16+.84*gearAmount;
        if(i<2)gear[i].rotation.z=(i===0?1:-1)*(1-gearAmount)*.78;
      }
      flapAngle=ease(flapAngle,state.flaps*.27,4,dt);
      for(const flap of flaps)flap.rotation.x=flapAngle;
      rudder.rotation.y=state.rudder*.20;
      engine.prop.rotation.z=state.time*(18+state.throttle*53);
      engine.prop.visible=state.throttle<.25 || state.crashed;
      engine.blur.visible=!engine.prop.visible;
      engine.blur.rotation.z=state.time*16;
    }
  };
}
