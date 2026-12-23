import * as T from "three";
import type { Flooring } from "../../plan/model.ts";

// The 3D pattern uses the same dimensions, local origin and rotation as the
// plan. Sample independent sections of veneer for adjacent boards.
export function floorSurface(f: Flooring, texture: T.Texture) {
  const timber = f.material === "wood" || f.material === "herringbone";
  const tile = f.material === "tile";
  const m = new T.MeshStandardMaterial({
    color: f.color,
    roughness: tile
      ? 0.26
      : timber
        ? 0.49
        : f.material === "carpet"
          ? 0.98
          : 0.4,
  });
  const pattern =
    f.material === "herringbone"
      ? `
  vec2 cell=floor(p/.16);
  float offset=mod(cell.x+cell.y,8.);
  bool horizontal=offset<4.;
  vec2 board=horizontal?cell-vec2(offset,0.):cell-vec2(0.,offset-4.);
  vec2 local=p-board*.16;
  if(!horizontal)local=local.yx;
  vec2 size=vec2(.64,.16);`
      : f.material === "wood"
        ? `
  float row=floor(p.y/.18);
  vec2 size=vec2(1.2,.18);
  vec2 stagger=vec2(mod(row,2.)<1.?.36:.95,0.);
  vec2 board=floor((p-stagger)/size);
  vec2 local=mod(p-stagger,size);`
        : `
  vec2 size=vec2(.6);
  vec2 board=floor(p/size);
  vec2 local=mod(p,size);`;
  m.customProgramCacheKey = () => "floor-" + f.material;
  m.onBeforeCompile = (shader) => {
    const angle = T.MathUtils.degToRad(f.rotation);
    shader.uniforms.surface = { value: texture };
    shader.uniforms.grout = { value: new T.Color(f.secondaryColor) };
    shader.uniforms.transformFloor = {
      value: new T.Vector2(Math.cos(angle), Math.sin(angle)).divideScalar(
        f.scale,
      ),
    };
    shader.vertexShader =
      "varying vec2 floorUV;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nfloorUV=uv;",
      );
    shader.fragmentShader =
      "varying vec2 floorUV; uniform sampler2D surface; uniform vec3 grout; uniform vec2 transformFloor;\n" +
      shader.fragmentShader.replace(
        "#include <map_fragment>",
        `
    vec2 p=mat2(transformFloor.x,-transformFloor.y,transformFloor.y,transformFloor.x)*floorUV;
    ${pattern}
    float seed=fract(sin(dot(board,vec2(13.13,39.27)))*4375.32);
    vec2 sampleUV=${timber ? "local.yx/1.1 + vec2(seed,fract(seed*4.))" : tile ? "local + vec2(seed,fract(seed*4.))" : f.material === "carpet" ? "p/.37" : "p/1.4"};
    // Derive the mip level from continuous floor coordinates. Per-board
    // offsets jump at joints and would otherwise flash between mip levels.
    vec2 dx=dFdx(p),dy=dFdy(p);
    ${timber ? "dx=dx.yx/1.1;dy=dy.yx/1.1;" : f.material === "carpet" ? "dx/=.37;dy/=.37;" : tile ? "" : "dx/=1.4;dy/=1.4;"}
    ${f.material === "herringbone" ? "if(!horizontal){dx=dx.yx;dy=dy.yx;}" : ""}
    float grain=dot(textureGrad(surface,sampleUV,dx,dy).rgb,vec3(.2126,.7152,.0722));
    float tone=${timber ? "(grain-.512)*2.1+(seed-.5)*.19" : tile ? "(grain-.62)*.53+(seed-.5)*.04" : f.material === "carpet" ? "(grain-.46)*1.6" : "(grain-.62)*2.1"};
    diffuseColor.rgb*=max(.25,1.+tone);
    ${
      timber || tile
        ? `
    vec2 edges=min(local,size-local);
    float aa=max(.0004,length(fwidth(p))*.55);
    float joint=1.-smoothstep(-aa,aa,min(edges.x,edges.y)-${tile ? ".0025" : ".0013"});
    diffuseColor.rgb=mix(diffuseColor.rgb,grout*${tile ? ".64" : ".53"},joint);`
        : ""
    }
   `,
      );
  };
  return m;
}

// A subtle paint finish for walls.
export function plaster() {
  const bytes = new Uint8Array(256 * 256);
  let seed = 217;
  for (let k = 0; k < bytes.length; k++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    bytes[k] = seed >>> 24;
  }
  const bump = new T.DataTexture(bytes, 256, 256, T.RedFormat);
  bump.wrapS = bump.wrapT = T.RepeatWrapping;
  bump.generateMipmaps = true;
  bump.minFilter = T.LinearMipmapLinearFilter;
  bump.magFilter = T.LinearFilter;
  bump.needsUpdate = true;
  return bump;
}
