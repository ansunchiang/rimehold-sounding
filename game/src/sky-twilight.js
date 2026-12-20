import * as THREE from '../vendor/three.module.min.js';
import { seededRandom } from './random.js';

export const sunDirection = new THREE.Vector3(-.44, .079, -.894).normalize();

export function createTwilight(scene, seed) {
  scene.fog = new THREE.FogExp2('#83a8c3', .00015);
  const uniforms = {
    sun: {value: sunDirection},
    zenith: {value: new THREE.Color('#20385c')},
    upper: {value: new THREE.Color('#547da0')},
    horizon: {value: new THREE.Color('#9dbac9')},
    copper: {value: new THREE.Color('#e5ae94')}
  };
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(20000,40,22),
    new THREE.ShaderMaterial({
      uniforms, side: THREE.BackSide, depthWrite: false, fog: false,
      vertexShader: `
        varying vec3 ray;
        void main() {
          ray = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
        }`,
      fragmentShader: `
        uniform vec3 sun, zenith, upper, horizon, copper;
        varying vec3 ray;
        float cloud(vec2 p) {
          return sin(p.x + sin(p.y * .82) * 1.2) * .42
            + sin(p.x * 2.71 - p.y * 1.3) * .21
            + sin(p.y * 3.3 + p.x * .61) * .22
            + sin(p.x * 6.7 + p.y * 2.3) * .08;
        }
        void main() {
          vec3 d = normalize(ray);
          float y = d.y;
          float height = max(0.,y);
          float hot = max(dot(d,sun),0.);
          vec3 col = mix(horizon,upper,smoothstep(0.,.19,height));
          col = mix(col,zenith,smoothstep(.11,.72,height));
          col = mix(col,copper,pow(hot,12.) * exp(-abs(y-.055)*6.)*.68);
          col += vec3(.42,.13,.045) * pow(hot,190.);
          float disk = smoothstep(.99948,.99971,hot);
          col = mix(col,vec3(1.,.41,.17)*1.25,disk);
          float az = atan(d.x,-d.z);
          float ribbons = cloud(vec2(az * 9.,height * 59.));
          float band = smoothstep(.02,.38,ribbons) * smoothstep(.015,.07,height)
            * (1.-smoothstep(.26,.39,height));
          vec3 vapor = mix(vec3(.33,.41,.52),vec3(.73,.49,.39),pow(hot,7.));
          col = mix(col,vapor,band*.12);
          col = mix(col,horizon,smoothstep(.015,-.16,y)*.77);
          gl_FragColor = vec4(col,1.);
          #include <colorspace_fragment>
        }`
    })
  );
  sky.frustumCulled = false;
  sky.renderOrder = -100;
  scene.add(sky);
  scene.add(new THREE.HemisphereLight('#c3e1ff','#50768d',2.0));
  const sun = new THREE.DirectionalLight('#ffd4a3',2.65);
  sun.position.copy(sunDirection).multiplyScalar(3000);
  scene.add(sun);
  const fill = new THREE.DirectionalLight('#98cfff',.65);
  fill.position.set(900,450,1300);
  scene.add(fill);
  return sky;
}

export function createIceMist(scene, seed) {
  const random = seededRandom(seed + 37);
  const canvas = document.createElement('canvas');
  canvas.width = 128; canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createRadialGradient(64,32,1,64,32,32);
  gradient.addColorStop(0,'#d7e8f35a');
  gradient.addColorStop(.48,'#d5e5f32e');
  gradient.addColorStop(1,'#d9e8fa00');
  ctx.save();
  ctx.translate(64,32); ctx.scale(2,1); ctx.translate(-64,-32);
  ctx.fillStyle = gradient; ctx.fillRect(0,0,128,64);
  ctx.restore();
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const mist = new THREE.Group();
  for (let i = 0; i < 14; i++) {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map, color:'#b3cee1', transparent:true, opacity:.27, depthWrite:false
    }));
    const x = -1050 + random()*2400;
    const z = -1350 - random()*2550;
    sprite.position.set(x,210+random()*55,z);
    sprite.scale.set(510+random()*780,60+random()*90,1);
    mist.add(sprite);
  }
  scene.add(mist);
  return mist;
}
