// De qué parecen hechas las rocas del juego. Todas usan las mismas pocas mallas; el grano,
// los cráteres, el metal picado, las grietas del hielo y las vetas de lava los pinta la
// tarjeta gráfica encima, así que de cerca también se ven bien.
import * as THREE from 'three';
import { RUIDO } from '../../espacio3d/ruido';

export type Material = 'roca' | 'metal' | 'hielo' | 'lava';

const COMUN = /* glsl */ `
varying vec3 vObj;
varying float vEsc;
${RUIDO}
float grano3(vec3 p) { return 0.55 * snoise(p) + 0.3 * snoise(p * 2.1 + 3.7) + 0.15 * snoise(p * 4.3 + 9.1); }
// cráteres con solo ocho vecinos: el centro de cada uno no se sale de su casilla
float hoyos(vec3 p) {
  vec3 i = floor(p - 0.5);
  float h = 0.0;
  for (int k = 0; k < 8; k++) {
    vec3 g = i + vec3(float(k & 1), float((k >> 1) & 1), float(k >> 2));
    vec3 o = azar3(g);
    float t = length(g + 0.25 + 0.5 * o.yzx - p) / (0.14 + 0.28 * o.x * o.x);
    if (t < 1.0) h -= 0.3 * (1.0 - t * t);
    float q = (t - 1.0) * 6.0;
    h += 0.16 * exp(-q * q);
  }
  return h;
}`;

/** Lo que cambia de una a otra: la altura del relieve, el color, la rugosidad y la luz propia. */
const PINTA: Record<Material, { altura: string; color: string; aspero?: string; brilla?: string }> = {
  roca: {
    altura: 'return 0.06 * grano3(p * 2.4) + 0.013 * snoise(p * 11.0) + HOYOS(p * 1.7, 0.16);',
    color: `float g = grano3(vObj * 1.7 + 4.0); float f = snoise(vObj * 12.0);
      diffuseColor.rgb *= clamp(0.78 + 0.6 * g + 0.16 * f, 0.2, 1.6);`,
  },
  metal: {
    altura: 'return 0.045 * grano3(p * 3.0) + HOYOS(p * 2.4, 0.22);',
    color: `float g = grano3(vObj * 2.6 + 4.0); float f = snoise(vObj * 7.0);
      diffuseColor.rgb *= 0.78 + 0.3 * g;
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.34, 0.15, 0.07), smoothstep(0.1, 0.6, f) * 0.5);`,
    aspero: 'roughnessFactor = clamp(roughnessFactor + 0.3 * g + 0.25 * f, 0.18, 0.95);',
  },
  hielo: {
    altura: 'float g = grano3(p * 2.2); return 0.05 * g - 0.035 * smoothstep(0.09, 0.0, abs(g));',
    color: `float g = grano3(vObj * 2.2);
      float raja = smoothstep(0.08, 0.0, abs(g));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.05, 0.2, 0.42), raja * 0.8);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.16, 0.12, 0.1), smoothstep(0.25, 0.7, snoise(vObj * 1.7 + 5.0)) * 0.7);`,
    brilla: 'totalEmissiveRadiance += vec3(0.02, 0.1, 0.22) * (0.5 + raja);',
  },
  lava: {
    altura: 'float g = grano3(p * 2.4); return 0.07 * g - 0.05 * smoothstep(0.16, 0.0, abs(g));',
    color: `float g = grano3(vObj * 2.4);
      float rio = smoothstep(0.13, 0.0, abs(g)) + 0.35 * smoothstep(0.08, 0.0, abs(snoise(vObj * 3.6 + g)));
      diffuseColor.rgb *= 0.3 + 0.25 * g;`,
    brilla: 'totalEmissiveRadiance += mix(vec3(0.9, 0.05, 0.0), vec3(1.0, 0.32, 0.05), clamp(rio, 0.0, 1.0)) * rio * 1.7;',
  },
};
// La normal se inclina según cuánto sube la altura un punto de pantalla más allá, a la
// derecha y arriba. Con dFdx(altura) saldría a cuadritos.
const RELIEVE = /* glsl */ `
{
  float h0 = altura(vObj);
  float hx = (altura(vObj + dFdx(vObj)) - h0) * vEsc, hy = (altura(vObj + dFdy(vObj)) - h0) * vEsc;
  vec3 sx = -dFdx(vViewPosition), sy = -dFdy(vViewPosition);
  vec3 a = cross(sy, normal), b = cross(normal, sx);
  float det = dot(sx, a);
  normal = normalize(abs(det) * normal - sign(det) * (hx * a + hy * b) + 1e-7);
}`;

/** Le pone esa cara a un material de three. `simple`: sin cráteres, para los celulares. */
export function vestirPiedra(m: THREE.MeshStandardMaterial, de: Material, simple: boolean) {
  const { altura, color, aspero, brilla } = PINTA[de];
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vObj;\nvarying float vEsc;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vEsc = 1.0;
        #ifdef USE_INSTANCING
          vEsc = length(instanceMatrix[0].xyz);
        #endif
        // a las grandes les sale más detalle; vEsc queda en metros por unidad de vObj
        float finura = 0.8 + 0.3 * vEsc;
        vObj = position * finura;
        vEsc /= finura;`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\n${COMUN}\n#define HOYOS(p, k) ${simple ? '0.0' : '(hoyos(p) * (k))'}\nfloat altura(vec3 p) { ${altura} }`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${color}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${aspero ?? ''}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${RELIEVE}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${brilla ?? ''}`);
  };
  m.customProgramCacheKey = () => `piedra-${de}-${simple}`;
  return m;
}
