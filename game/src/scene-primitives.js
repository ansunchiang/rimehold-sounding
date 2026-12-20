import * as THREE from '../vendor/three.module.min.js';

export function material(color, roughness = .78, extras = {}) {
  return new THREE.MeshStandardMaterial({color, roughness, ...extras});
}

export function box(parent, dimensions, position, mat, rotation) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...dimensions), mat);
  mesh.position.set(...position);
  if (rotation) mesh.rotation.set(...rotation);
  parent.add(mesh);
  return mesh;
}

export function cylinder(parent, upper, lower, length, position, mat, radial = 12) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(upper,lower,length,radial),mat);
  mesh.position.set(...position);
  parent.add(mesh);
  return mesh;
}

export function beam(parent, a, b, thickness, mat, radial = 8) {
  const start = new THREE.Vector3(...a), end = new THREE.Vector3(...b);
  const vector = end.clone().sub(start);
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(thickness,thickness,vector.length(),radial),mat);
  mesh.position.copy(start.add(end).multiplyScalar(.5));
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),vector.normalize());
  parent.add(mesh);
  return mesh;
}

export function flatPlane(parent, width, height, position, mat) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width,height),mat);
  mesh.position.set(...position);
  mesh.rotation.x = -Math.PI/2;
  parent.add(mesh);
  return mesh;
}

export function canvasTexture(width,height,draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d'),width,height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function softLightTexture() {
  return canvasTexture(64,64,ctx => {
    const glow = ctx.createRadialGradient(32,32,0,32,32,32);
    glow.addColorStop(0,'#fff8e9ff');
    glow.addColorStop(.13,'#ffcc8edc');
    glow.addColorStop(.35,'#ffbd7967');
    glow.addColorStop(1,'#ffb46d00');
    ctx.fillStyle = glow;
    ctx.fillRect(0,0,64,64);
  });
}

export function groundShadowTexture() {
  return canvasTexture(128,128,ctx => {
    const fade = ctx.createRadialGradient(64,64,3,64,64,63);
    fade.addColorStop(0,'#152e4eae');
    fade.addColorStop(.48,'#16365480');
    fade.addColorStop(1,'#18355400');
    ctx.fillStyle = fade;
    ctx.fillRect(0,0,128,128);
  });
}

// Static buildings share a handful of materials. Bake their transforms into
// combined meshes to keep the station light enough for software WebGL.
export function batchStaticMeshes(root, excluded = []) {
  const skip=new Set(excluded);
  const batches=new Map();
  root.updateMatrixWorld(true);
  const inverse=root.matrixWorld.clone().invert();
  function collect(node){
    if(skip.has(node))return;
    if(node.isMesh&&!node.isInstancedMesh&&!Array.isArray(node.material)&&!node.material.transparent){
      const list=batches.get(node.material)||[];
      list.push(node);
      batches.set(node.material,list);
    }
    for(const child of node.children)collect(child);
  }
  collect(root);
  const point=new THREE.Vector3(),normal=new THREE.Vector3(),transform=new THREE.Matrix4(),normalTransform=new THREE.Matrix3();
  for(const [mat,meshes] of batches){
    if(meshes.length<3)continue;
    const positions=[],normals=[],uvs=[],indices=[];
    let offset=0;
    for(const mesh of meshes){
      transform.multiplyMatrices(inverse,mesh.matrixWorld);
      normalTransform.getNormalMatrix(transform);
      const g=mesh.geometry,p=g.attributes.position,n=g.attributes.normal,uv=g.attributes.uv;
      for(let i=0;i<p.count;i++){
        point.fromBufferAttribute(p,i).applyMatrix4(transform);
        normal.fromBufferAttribute(n,i).applyNormalMatrix(normalTransform);
        positions.push(point.x,point.y,point.z);normals.push(normal.x,normal.y,normal.z);
        uvs.push(uv?uv.getX(i):0,uv?uv.getY(i):0);
      }
      if(g.index){for(let i=0;i<g.index.count;i++)indices.push(g.index.getX(i)+offset);}
      else for(let i=0;i<p.count;i++)indices.push(i+offset);
      offset+=p.count;
      mesh.removeFromParent();g.dispose();
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    g.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));
    g.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));
    g.setIndex(indices);
    root.add(new THREE.Mesh(g,mat));
  }
}
