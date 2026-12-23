import * as T from "three";
import { FullScreenQuad } from "three/addons/postprocessing/Pass.js";

// Index zero clears the history whenever the camera, geometry or finishes change.
export function progressive(renderer: T.WebGLRenderer, scene: T.Scene) {
  const sample = new T.WebGLRenderTarget(1, 1, {
    type: T.HalfFloatType,
    depthTexture: new T.DepthTexture(1, 1),
  });
  const sum = new T.WebGLRenderTarget(1, 1, {
    type: T.HalfFloatType,
    depthBuffer: false,
  });
  const supported = renderer.extensions.has("EXT_color_buffer_float");
  const vertexShader =
    "varying vec2 coord;void main(){coord=uv; gl_Position=vec4(position.xy,0.,1.);}";
  const blend = new T.ShaderMaterial({
    vertexShader,
    depthTest: false,
    depthWrite: false,
    transparent: true,
    blending: T.AdditiveBlending,
    uniforms: {
      frame: { value: sample.texture },
      depthImage: { value: sample.depthTexture },
      inverseProjection: { value: new T.Matrix4() },
      turn: { value: 0 },
    },
    // Integrate short-range occlusion along a rotating spiral before averaging.
    fragmentShader: `
    varying vec2 coord;
    uniform sampler2D frame, depthImage;
    uniform mat4 inverseProjection;
    uniform float turn;
    vec3 pointAt(vec2 uv) {
      vec4 p=inverseProjection*vec4(uv*2.-1.,texture2D(depthImage,uv).r*2.-1.,1.);
      return p.xyz/p.w;
    }
    void main() {
      vec3 p=pointAt(coord);
      vec3 normal=normalize(cross(dFdx(p),dFdy(p)));
      vec2 uvScale=-0.5/(p.z*vec2(inverseProjection[0][0],inverseProjection[1][1]));
      float occlusion=0.;
      for(int j=0;j<8;j++){
        float theta=turn+float(j)*2.39996;
        float radius=.008+.135*pow(float(j)/7.,2.);
        vec3 delta=pointAt(coord+vec2(cos(theta),sin(theta))*radius*uvScale)-p;
        float dist=max(.0001,length(delta));
        occlusion+=max(0.,dot(normal,delta)/dist-.095)*(1.-smoothstep(.015,.19,dist));
      }
      gl_FragColor=vec4(texture2D(frame,coord).rgb*max(.31,1.-occlusion*.28),1.);
    }`,
  });
  const output = new T.ShaderMaterial({
    vertexShader,
    depthTest: false,
    depthWrite: false,
    uniforms: { total: { value: sum.texture }, weight: { value: 1 } },
    fragmentShader: `varying vec2 coord;
 uniform sampler2D total;
 uniform float weight;
 void main(){
 gl_FragColor=vec4(texture2D(total,coord).rgb*weight,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`,
  });
  const quad = new FullScreenQuad(blend);
  function render(camera: T.PerspectiveCamera, index: number) {
    if (!supported) {
      renderer.render(scene, camera);
      return;
    }
    const { width, height } = renderer.domElement;
    sample.setSize(width, height);
    sum.setSize(width, height);
    camera.setViewOffset(
      width,
      height,
      index === 0 ? 0 : ((index * 0.754877666) % 1) - 0.5,
      index === 0 ? 0 : ((index * 0.56984029) % 1) - 0.5,
      width,
      height,
    );
    blend.uniforms.inverseProjection.value.copy(camera.projectionMatrixInverse);
    blend.uniforms.turn.value = index * 1.324718;
    renderer.setRenderTarget(sample);
    renderer.render(scene, camera);
    camera.clearViewOffset();
    renderer.setRenderTarget(sum);
    // The full-screen first sample replaces history. Adding it to the scene's
    // clear colour would brighten every frame while the camera is moving.
    blend.blending = index === 0 ? T.NoBlending : T.AdditiveBlending;
    const autoClear = renderer.autoClear;
    renderer.autoClear = false;
    quad.material = blend;
    quad.render(renderer);
    renderer.autoClear = autoClear;
    renderer.setRenderTarget(null);
    output.uniforms.weight.value = 1 / (index + 1);
    quad.material = output;
    quad.render(renderer);
  }
  return {
    render,
    supported,
    dispose() {
      blend.dispose();
      output.dispose();
      quad.dispose();
      sample.dispose();
      sum.dispose();
    },
  };
}
