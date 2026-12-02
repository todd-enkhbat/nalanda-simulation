import * as THREE from "three";
import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter.js";
import { zipSync, strToU8 } from "three/examples/jsm/libs/fflate.module.js";
import { studyBlockout, studyCamera, views } from "./groveStudy";

async function png(pixels: Uint8Array, width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width; canvas.height = height;
  const ctx = canvas.getContext("2d")!, img = ctx.createImageData(width, height);
  img.data.set(pixels); ctx.putImageData(img,0,0);
  const blob = await new Promise<Blob>((resolve,reject) => canvas.toBlob(b => b ? resolve(b) : reject(new Error("PNG encoding failed"))));
  return new Uint8Array(await blob.arrayBuffer());
}

function topDown(gl: THREE.WebGLRenderer, target: THREE.WebGLRenderTarget) {
  const { width, height } = target, stride = width * 4;
  const bottom = new Uint8Array(height * stride), top = new Uint8Array(bottom.length);
  gl.readRenderTargetPixels(target,0,0,width,height,bottom);
  for(let y = 0; y < height; y++) top.set(bottom.subarray(y*stride,(y+1)*stride),(height-1-y)*stride);
  return top;
}

/** Export from an independent original scene. A registered variant never enters an input image. */
export async function exportGrove(gl: THREE.WebGLRenderer, treeScale: number) {
  const {scene, land, trees} = studyBlockout();
  trees.scale.y = treeScale;
  const width = 640, height = 360;
  const rgb = new THREE.WebGLRenderTarget(width,height, {colorSpace: THREE.SRGBColorSpace});
  const depth = new THREE.WebGLRenderTarget(width,height);
  const depthMaterial = new THREE.ShaderMaterial({
    uniforms: { far: { value: 110 } },
    vertexShader: "varying float z; void main(){vec4 p=modelViewMatrix*vec4(position,1.0);z=-p.z;gl_Position=projectionMatrix*p;}",
    fragmentShader: "varying float z; uniform float far; void main(){float n=floor(clamp(z/far,0.0,1.0)*65535.0+0.5);gl_FragColor=vec4(floor(n/256.0)/255.0,mod(n,256.0)/255.0,0.0,1.0);}",
  });
  const output: Record<string,Uint8Array> = {}, cameraViews = [];
  const prev = gl.getRenderTarget();
  const clear = scene.background;
  try {
    for (let i = 0; i < views.length; i++) {
      const camera = studyCamera(i,width/height), prefix = "view-" + (i+1);
      scene.background = clear;
      scene.overrideMaterial = null;
      gl.setRenderTarget(rgb); gl.render(scene,camera);
      const colorPixels = topDown(gl,rgb);
      scene.background = new THREE.Color(0xffffff);
      scene.overrideMaterial = depthMaterial;
      gl.setRenderTarget(depth); gl.render(scene,camera);
      const z = topDown(gl,depth);
      gl.setRenderTarget(prev);
      const header = strToU8(`P5\n${width} ${height}\n65535\n`), pgm = new Uint8Array(header.length + width*height*2);
      pgm.set(header);
      for (let p = 0; p < width*height; p++) {
        pgm[header.length+p*2] = z[p*4]; pgm[header.length+p*2+1] = z[p*4+1];
        const value = 255 - z[p*4];
        z[p*4] = z[p*4+1] = z[p*4+2] = value; z[p*4+3] = 255;
      }
      output[prefix+"-rgb.png"] = await png(colorPixels,width,height);
      output[prefix+"-depth.png"] = await png(z,width,height);
      output[prefix+"-metric.pgm"] = pgm;
      cameraViews.push({ ...views[i], prefix, near: camera.near, far: camera.far, fov: camera.fov,
        cameraToWorld: camera.matrixWorld.toArray(), projection: camera.projectionMatrix.toArray() });
    }
    const model = await new GLTFExporter().parseAsync([land,trees],{binary:true});
    output["grove.glb"] = new Uint8Array(model as ArrayBuffer);
    output["manifest.json"] = strToU8(JSON.stringify({units:"metres",up:"+Y",extent:[104,78],treeScale,width,height,
      provenance:"Original editable atmospheric blockout. No historical geometry, source scans or survey captures.",
      depth:"PGM unsigned 16-bit big-endian axial distance in metres = value * 110 / 65535. Background = 65535. PNG preview is near-white and far-black.",
      matrices:"Column-major Three.js camera-to-world and perspective projection", views:cameraViews},null,2));
    const packed = zipSync(output,{level: 1});
    return new Blob([new Uint8Array(packed)],{type:"application/zip"});
  } finally {
    gl.setRenderTarget(prev); rgb.dispose(); depth.dispose(); depthMaterial.dispose();
    disposeBlockout(scene);
  }
}

export function disposeBlockout(scene: THREE.Scene) {
  const meshes: THREE.Mesh[] = [];
  scene.traverse(o => { if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh); });
  for (const g of new Set(meshes.map(m => m.geometry))) g.dispose();
  for (const mat of new Set(meshes.flatMap(m => Array.isArray(m.material) ? m.material : [m.material]))) mat.dispose();
}
