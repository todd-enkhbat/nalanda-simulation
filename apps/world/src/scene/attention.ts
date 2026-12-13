import { MathUtils, type MeshStandardMaterial, Vector3 } from "three";

// Before skinning, the eye centres are symmetric about the model midline.
// Move the lid mesh with the globe to avoid flashing a hole during a blink.
export function attention() {
  const focus = { value: new Vector3() },
    centre = { value: new Vector3() };
  const { smoothstep } = MathUtils;
  return {
    fit(size: Vector3, max: Vector3) {
      centre.value.copy(max);
      centre.value.x -= size.y * 0.49;
      centre.value.y -= size.y * 0.5;
      centre.value.z -= size.z * 0.5;
    },
    material(m: MeshStandardMaterial, eye: boolean) {
      if (eye && m.userData.focusBound) return;
      m.userData.focusBound = true;
      const original = m.onBeforeCompile;
      m.customProgramCacheKey = () => (eye ? "attention-eye" : "attention-skin");
      m.onBeforeCompile = (sh, renderer) => {
        original.call(m, sh, renderer);
        sh.uniforms.focus = focus;
        sh.uniforms.centre = centre;
        const body = `
          vec3 d=vec3(abs(position.x),position.yz)-centre;
          float socket=(1.-smoothstep(.013,.025,abs(d.x)))*(1.-smoothstep(.008,.017,abs(d.y)))*smoothstep(-.003,.006,d.z);
          transformed.y-=socket*focus.z*(d.y+.0025);
          transformed.z+=socket*focus.z*.002;
        `;
        const globe = `
          vec3 d=position-vec3(sign(position.x)*centre.x,centre.yz);
          transformed.x+=d.z*focus.x;
          transformed.y+=d.z*focus.y;
          transformed.z-=dot(d.xy,focus.xy);
          transformed.y-=focus.z*(transformed.y-centre.y+.0025);
          transformed.z-=.002*focus.z;
        `;
        sh.vertexShader = sh.vertexShader
          .replace("#include <common>", "#include <common>\nuniform vec3 focus,centre;")
          .replace("#include <begin_vertex>", "#include <begin_vertex>\n" + (eye ? globe : body));
      };
    },
    update(t: number, seed: number, yaw: number, pitch: number) {
      const time = t + seed * 2.73;
      const cycle = 3.35 + 1.32 * ((seed * 0.631) % 1);
      const f = (time + 0.18 * Math.sin(time * 1.06) + 0.14 * Math.cos(time * 0.34)) % cycle;
      const blink = smoothstep(f, 0, 0.064) * (1 - smoothstep(f, 0.072, 0.19));
      const shift = 0.045 * Math.tanh(6 * Math.sin(0.94 * time + Math.sin(3.9 * time)));
      focus.value.set(shift + 0.18 * yaw, -0.35 * pitch + 0.016 * Math.sin(time * 1.4), blink * 0.97);
    },
  };
}
