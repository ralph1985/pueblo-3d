import { Color, type MeshStandardMaterial } from 'three';
import { encadenar } from '../mundo/aparejo';
import type { Ambiente } from '../mundo/hora';

export function surfaceUniforms() {
  return {
    uSurfaceRain: { value: 0 },
    uSurfaceSnow: { value: 0 },
    uSurfaceSky: { value: new Color() },
  };
}

type SurfaceUniforms = ReturnType<typeof surfaceUniforms>;
type Surface = 'ground' | 'street' | 'building' | 'urban';

export function updateSurfaceUniforms(uniforms: SurfaceUniforms, weather: Ambiente) {
  uniforms.uSurfaceRain.value = weather.lluvia;
  uniforms.uSurfaceSnow.value = weather.nieve;
  uniforms.uSurfaceSky.value
    .copy(weather.nubeLuz)
    .lerp(weather.nubeSombra, 0.55)
    .multiplyScalar(0.32 * Math.min(1, weather.ambiente));
}

const GLSL = `
uniform float uSurfaceRain, uSurfaceSnow;
uniform vec3 uSurfaceSky;

float surfaceHash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float surfaceNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f *= f * (3. - 2. * f);
  return mix(
    mix(surfaceHash(i), surfaceHash(i + vec2(1., 0.)), f.x),
    mix(surfaceHash(i + vec2(0., 1.)), surfaceHash(i + 1.), f.x), f.y
  );
}
`;

function surfaceFragment(surface: Surface) {
  const exposed = surface === 'building' ? 'smoothstep(0.35, 0.75, surfaceUp)' : 'smoothstep(0.55, 0.85, surfaceUp)';
  const paved = surface === 'street' || surface === 'urban';
  // Urban also contains pool water and other untyped geometry. Only alter its paved faces.
  const allowed = surface === 'urban' ? 'vAsp.z >= 103. && vAsp.z <= 110. && vAsp.z != 108.' : 'true';
  return `
float surfaceWater = 0.;
if ((uSurfaceRain > 0. || uSurfaceSnow > 0.) && (${allowed})) {
  float surfaceUp = dot(nonPerturbedNormal, viewMatrix[1].xyz);
  float exposed = ${exposed};
  if (exposed > 0.) {
    vec2 p = (-vViewPosition * mat3(viewMatrix) + cameraPosition).xz;
    float wet = uSurfaceRain * exposed * (1. - uSurfaceSnow);
    diffuseColor.rgb *= 1. - wet * ${paved ? '0.40' : '0.31'};
    roughnessFactor = mix(roughnessFactor, ${paved ? '0.38' : '0.64'}, wet);
    ${
      paved
        ? `if (wet > 0.04) {
      // Static patches on flatter pavement. Fade the details at distance.
      float nearPuddle = 1. - smoothstep(40., 105., length(vViewPosition));
      if (nearPuddle > 0.) {
        float pooled = surfaceNoise(p * vec2(0.74, 0.97)) + 0.14 * (surfaceNoise(p * 2.9) - 0.5);
        surfaceWater = wet * nearPuddle * smoothstep(0.84, 0.97, surfaceUp)
          * smoothstep(0.79 - 0.17 * wet, 0.82 - 0.17 * wet, pooled);
        diffuseColor.rgb *= 1. - 0.5 * surfaceWater;
        roughnessFactor = mix(roughnessFactor, 0.13, surfaceWater);
      }
    }`
        : ''
    }
    if (uSurfaceSnow > 0.) {
      float pattern = surfaceNoise(p * 0.7);
      float patches = smoothstep(0.73 - 0.62 * uSurfaceSnow, 0.89 - 0.64 * uSurfaceSnow, pattern);
      float coverage = uSurfaceSnow * exposed * ${surface === 'building' ? 'mix(0.82 * uSurfaceSnow, 1., patches)' : 'patches'};
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.87, 0.91, 0.95), ${paved ? '0.86' : '0.98'} * coverage);
      roughnessFactor = mix(roughnessFactor, 0.86, coverage);
    }
  }
}
`;
}

/** Updates existing materials: the snow and puddles need neither extra geometry nor textures. */
export function withWeatherSurface(material: MeshStandardMaterial, uniforms: SurfaceUniforms, surface: Surface) {
  return encadenar(material, `+weather-surface-${surface}`, (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\n' + GLSL)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + surfaceFragment(surface))
      .replace(
        '#include <opaque_fragment>',
        `if (surfaceWater > 0.) {
  // Approximate sky reflection, enough to read as water without another render pass.
  float grazing = 1. - clamp(dot(normalize(vViewPosition), nonPerturbedNormal), 0., 1.);
  outgoingLight = mix(outgoingLight, uSurfaceSky, surfaceWater * (0.10 + 0.28 * grazing * grazing));
}
#include <opaque_fragment>`,
      );
  });
}
