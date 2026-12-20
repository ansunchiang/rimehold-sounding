import * as THREE from '../vendor/three.module.min.js';
import { RUNWAY } from './world-layout.js';
import { seededRandom } from './random.js';
import { flatPlane, material, canvasTexture, softLightTexture, batchStaticMeshes } from './scene-primitives.js';

function runwayTexture() {
  const random = seededRandom(340);
  return canvasTexture(256,2048,(ctx,w,h) => {
    const ice = ctx.createLinearGradient(0,0,w,0);
    ice.addColorStop(0,'#8daebd');
    ice.addColorStop(.07,'#729ab1');
    ice.addColorStop(.25,'#91b8c9');
    ice.addColorStop(.52,'#a8ccd4');
    ice.addColorStop(.75,'#8baebc');
    ice.addColorStop(.94,'#719bb3');
    ice.addColorStop(1,'#adcbd4');
    ctx.fillStyle = ice;
    ctx.fillRect(0,0,w,h);
    for (let i = 0; i < 1800; i++) {
      ctx.fillStyle = random() < .4 ? '#cde6e84a' : '#4c7c9b27';
      ctx.fillRect(random()*w,random()*h, .6+random()*2,7+random()*75);
    }
    ctx.strokeStyle = '#eaf2e5';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(10,0);ctx.lineTo(10,h);ctx.moveTo(w-10,0);ctx.lineTo(w-10,h);ctx.stroke();
    ctx.setLineDash([55,48]);
    ctx.lineWidth = 4;
    ctx.beginPath();ctx.moveTo(w/2,80);ctx.lineTo(w/2,h-80);ctx.stroke();
    ctx.setLineDash([]);
    for (const y of [42,h-87]) {
      ctx.fillStyle = '#e7ede1';
      for (let x=24; x < w-20; x+=28) ctx.fillRect(x,y,10+(x%3),44);
    }
    ctx.fillStyle='#eef2e7';
    ctx.font='bold 47px system-ui';
    ctx.textAlign='center';
    ctx.textBaseline='middle';
    ctx.fillText('36',w/2,h-119);
    ctx.save();ctx.translate(w/2,119);ctx.rotate(Math.PI);ctx.fillText('18',0,0);ctx.restore();
    for (const y of [235,h-245]) {
      ctx.fillRect(35,y,21,49);
      ctx.fillRect(w-56,y,21,49);
    }
    for(let i=0;i<95;i++){
      ctx.strokeStyle = '#d3e7ed38';
      ctx.lineWidth = .5 + random()*2;
      const y=random()*h,x=random()*w;
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+10+random()*20,y+random()*3-1.5);ctx.stroke();
    }
  });
}

export function createRunway(scene) {
  const group = new THREE.Group();
  group.name = 'Ice strip 36 / 18';
  const length = RUNWAY.maxZ-RUNWAY.minZ;
  flatPlane(group,RUNWAY.width+11,length+40,[0,.08,RUNWAY.z],
    material('#9ab9c7',.97));
  flatPlane(group,RUNWAY.width,length,[0,.14,RUNWAY.z],
    new THREE.MeshStandardMaterial({map:runwayTexture(),roughness:.87,metalness:.05}));
  const mastMat = material('#475c69');
  const lampMat = new THREE.MeshBasicMaterial({color:'#ffd4a0'});
  const greenMat = new THREE.MeshBasicMaterial({color:'#86ffcb'});
  const redMat = new THREE.MeshBasicMaterial({color:'#ff745b'});
  const bases = [];
  const lights = [], thresholds = [];
  const glowMat = new THREE.SpriteMaterial({map:softLightTexture(),transparent:true,opacity:.85,depthWrite:false});
  for(let z=RUNWAY.minZ+15;z<RUNWAY.maxZ;z+=46) {
    for(const side of [-1,1]) {
      bases.push([side*(RUNWAY.width/2+1.8),z]);
      lights.push([side*(RUNWAY.width/2+1.8),z]);
    }
  }
  for(const z of [RUNWAY.minZ+4,RUNWAY.maxZ-4]){
    for(let x=-32;x<=32;x+=8) thresholds.push([x,z]);
  }
  const matrix = new THREE.Matrix4();
  const stems = new THREE.InstancedMesh(new THREE.CylinderGeometry(.24,.45,1.1,6),mastMat,bases.length);
  const bulbs = new THREE.InstancedMesh(new THREE.BoxGeometry(.85,.42,.65),lampMat,lights.length);
  for(let i=0;i<bases.length;i++) {
    const [x,z] = bases[i];
    stems.setMatrixAt(i,matrix.makeTranslation(x,.6,z));
    bulbs.setMatrixAt(i,matrix.makeTranslation(x,1.27,z));
    const glow = new THREE.Sprite(glowMat);
    glow.position.set(x,1.3,z);glow.scale.set(7.5,7.5,1);group.add(glow);
  }
  group.add(stems,bulbs);
  for(const [x,z] of thresholds){
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(1.7,.4,1.3),z>0?greenMat:redMat);
    lamp.position.set(x,.42,z);group.add(lamp);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({
      map:glowMat.map,color:z>0?'#6bffc2':'#ff7652',opacity:.85,depthWrite:false
    }));
    glow.position.set(x,.8,z);glow.scale.set(9,9,1);group.add(glow);
  }
  batchStaticMeshes(group);
  scene.add(group);
  return group;
}
