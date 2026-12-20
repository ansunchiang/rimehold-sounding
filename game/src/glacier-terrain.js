import * as THREE from '../vendor/three.module.min.js';
import { clamp, mix, smooth, seededRandom, valueNoise } from './random.js';

const summits = [
  [-2620,-936,1000,1280,770], [-3550,-2050,1410,1700,1160],
  [-2220,-3330,950,1050,1190], [-1260,-5100,710,1100,1300],
  [400,-5500,1040,1250,1000], [1720,-4400,1210,1200,1040],
  [2710,-3100,1320,1150,1560], [2180,-880,760,840,980],
  [3610,890,1470,1570,1230], [-3400,1460,1230,1600,1470],
  [-1560,3900,740,960,990], [1360,4080,1130,1250,1350],
  [-4900,-4700,1830,1680,1600], [4820,-5100,1620,1750,1450],
  [-5380,550,1590,1750,1500], [5200,2860,1720,1900,1600]
];

function mountainHeight(x, z) {
  let result = 0;
  for (const [cx, cz, height, rx, rz] of summits) {
    const dx = (x - cx) / rx;
    const dz = (z - cz) / rz;
    const distance = Math.hypot(dx, dz);
    if (distance > 1.36) continue;
    const a = Math.atan2(dz, dx);
    const ribs = 1 + .16 * Math.sin(a * 5 + height) + .14 * Math.cos(a * 9 - height);
    const slope = Math.max(0, 1 - distance / ribs);
    const rough = (valueNoise(x / 210, z / 210) - .5) * 180 * smooth(slope * 4)
      + (valueNoise(x / 72 + 2, z / 72 - 7) - .5) * 85 * smooth(slope * 5);
    result = Math.max(result, height * Math.pow(slope, 1.14) + rough);
  }
  return result;
}

export function terrainHeight(x, z) {
  const base = 14 + 10 * Math.sin(x / 430 + z / 710) + 7 * Math.cos(z / 270)
    + 13 * valueNoise(x / 460, z / 460) + 4 * valueNoise(x / 92, z / 110);
  const apron = Math.hypot(Math.max(0, Math.abs(x) - 300), Math.max(0, Math.abs(z + 35) - 780));
  const flatten = smooth(apron / 390);
  return Math.max(0, base * flatten) + mountainHeight(x, z);
}

function snowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const context = canvas.getContext('2d');
  context.fillStyle = '#dce9ef';
  context.fillRect(0, 0, 256, 256);
  const random = seededRandom(442);
  for (let i = 0; i < 4200; i++) {
    const x = random() * 256, y = random() * 256;
    context.fillStyle = random() < .56 ? '#eff9fb55' : '#7593aa24';
    context.fillRect(x, y, 1 + random() * 2, .6 + random() * 1.2);
  }
  for (let i = 0; i < 220; i++) {
    const x = random() * 256, y = random() * 256;
    context.strokeStyle = '#8fb4c325';
    context.lineWidth = .8;
    context.beginPath();
    context.moveTo(x, y);
    context.quadraticCurveTo(x + 11, y - 2, x + 28 + random() * 35, y - 7);
    context.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 2;
  return texture;
}

function glacierMesh() {
  const span = 15200, segments = 248;
  const geometry = new THREE.PlaneGeometry(span, span, segments, segments);
  geometry.rotateX(-Math.PI / 2);
  const positions = geometry.attributes.position;
  const uv = geometry.attributes.uv;
  const colors = new Float32Array(positions.count * 3);
  const snow = new THREE.Color('#c4deeb'), blue = new THREE.Color('#679fb8');
  const slate = new THREE.Color('#344654'), powder = new THREE.Color('#e3edf0');
  const color = new THREE.Color();
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i), z = positions.getZ(i);
    const y = terrainHeight(x,z);
    positions.setY(i,y);
    uv.setXY(i, x / 88, z / 88);
    const dx = (terrainHeight(x + 20,z) - terrainHeight(x - 20,z)) / 40;
    const dz = (terrainHeight(x,z + 20) - terrainHeight(x,z - 20)) / 40;
    const steepness = Math.hypot(dx, dz);
    const iceBand = .28 + .34 * Math.sin(x / 145 + Math.sin(z / 240) * 1.5)
      + .22 * valueNoise(x / 270, z / 290);
    const rock = smooth((steepness + valueNoise(x / 145, z / 145) * .42 - .68) * 2.2)
      * smooth((y - 90) / 150);
    color.copy(snow).lerp(blue, clamp(iceBand, .02, .64) * (1 - smooth(y/500)));
    color.lerp(powder, smooth((y - 120) / 500) * .95).lerp(slate, rock * .78);
    const streak = .92 + .12 * valueNoise(x / 70 + z / 150, z / 155);
    color.multiplyScalar(streak);
    colors.set([color.r,color.g,color.b], i * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({
    vertexColors: true, map: snowTexture(), roughness: .97, metalness: 0
  }));
  mesh.name = 'Rimehold ice sheet and nunataks';
  mesh.receiveShadow = false;
  return mesh;
}

// Dark cores, ice-blue walls, and a thin overhanging white lip give each fracture a cross-section.
function crevasseField(seed) {
  const random = seededRandom(seed + 255);
  const vertices = [], colors = [];
  const palette = ['#c5e4ee','#6ba5bf','#275d7f','#123b60','#14354d','#1a506e','#509bb6','#b2dfeb']
    .map(hex => new THREE.Color(hex));
  function point(x,z,lift) { return [x, terrainHeight(x,z) + lift, z]; }
  function triangle(a,b,c, ca,cb,cc) {
    vertices.push(...a,...b,...c);
    colors.push(ca.r,ca.g,ca.b, cb.r,cb.g,cb.b, cc.r,cc.g,cc.b);
  }
  function fracture(x,z,length,width,angle) {
    const segments = Math.ceil(length / 30);
    const alongX = Math.cos(angle), alongZ = Math.sin(angle);
    const acrossX = -alongZ, acrossZ = alongX;
    let previous;
    const phase = random() * 7;
    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const sway = Math.sin(t * 8.6 + phase) * 16 + (random() - .5) * 15;
      const px = x + alongX * length * (t - .5) + acrossX * sway;
      const pz = z + alongZ * length * (t - .5) + acrossZ * sway;
      const w = width * (.06 + .94 * Math.pow(Math.sin(Math.PI * t), .45)) * (.75 + random() * .5);
      const row = [-1.25,-.75,-.5,-.1,.22,.48,.78,1.2].map((u,j) =>
        point(px + acrossX * w * u, pz + acrossZ * w * u, .9 + ((j === 0 || j === 7) ? .3 : 0)));
      if (previous && terrainHeight(px,pz)<112 && row.every(p=>p[1]<116) && previous.every(p=>p[1]<116)) {
        for (let j = 0; j < row.length - 1; j++) {
          triangle(previous[j],row[j],row[j+1],palette[j],palette[j],palette[j+1]);
          triangle(previous[j],row[j+1],previous[j+1],palette[j],palette[j+1],palette[j+1]);
        }
      }
      previous = row;
    }
  }
  // The surging icefall bends around the station's level apron.
  for (let i = 0; i < 79; i++) {
    const z = -830 - random() * 2600;
    const x = 440 + random() * 1330 + Math.sin(z / 540) * 150;
    fracture(x,z,90+random()*420,3+random()*10, -.35 + Math.sin(z/580)*.34 + random()*.85);
  }
  for (let i = 0; i < 53; i++) {
    const z = -500 - random() * 2900;
    const x = -600 - random() * 1120;
    fracture(x,z,100+random()*490,4+random()*11,.45+random()*.55);
  }
  // Finer fracture fans on the open plateau below the sounding circuit.
  for(let i=0;i<29;i++){
    const z=-1020-random()*2400;
    const x=-440+random()*820;
    fracture(x,z,90+random()*325,1.7+random()*5.3,-.18+random()*.7);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geometry.computeVertexNormals();
  return new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({
    vertexColors:true, side:THREE.DoubleSide, polygonOffset:true, polygonOffsetFactor:-2
  }));
}

function moraineBoulders(seed) {
  const random = seededRandom(seed + 199);
  const geometry = new THREE.IcosahedronGeometry(1, 0);
  const material = new THREE.MeshStandardMaterial({ color: '#74848d', roughness: 1, flatShading:true });
  const rocks = new THREE.InstancedMesh(geometry,material,320);
  const matrix = new THREE.Matrix4(), rotation = new THREE.Quaternion(), euler = new THREE.Euler();
  const position = new THREE.Vector3(), scale = new THREE.Vector3(), color = new THREE.Color();
  for (let i = 0; i < rocks.count; i++) {
    let x = (random() - .5) * 4800, z = (random() - .5) * 6800;
    if (Math.abs(x) < 370) x += x < 0 ? -590 : 590;
    const size = 1 + Math.pow(random(),3) * 13;
    position.set(x, terrainHeight(x,z) + size * .17, z);
    scale.set(size*(.7+random()),size*(.35+random()*.57),size*(.7+random()));
    rotation.setFromEuler(euler.set(random(),random()*6,random()));
    matrix.compose(position,rotation,scale);
    rocks.setMatrixAt(i,matrix);
    color.set('#b0bdc3').lerp(new THREE.Color('#465968'),random()*.83);
    rocks.setColorAt(i,color);
  }
  return rocks;
}

export function createGlacier(scene, seed) {
  scene.add(glacierMesh(), crevasseField(seed), moraineBoulders(seed));
}
