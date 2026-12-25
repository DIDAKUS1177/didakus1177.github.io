// La bandera de Didakus: una tela que ondea con el monograma, que se lee al derecho por los dos
// lados, y su asta. La llevan la cima del alto horno y algunos asteroides del juego de la nave.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { MONO_CAJA, MONO_D } from '../marca/trazos';

/** La tela mide 1 de alto por esto de largo, y el asta 1.7. */
export const LARGO_TELA = 1.5;
export const ALTO_ASTA = 1.7;
/** El degradado del monograma sobre fondo claro, como en Marca/logos. */
const DEGRADADO: [number, string][] = [[0, '#1c58b8'], [0.38, '#1a63c8'], [0.5, '#1a82cc'], [0.58, '#19acd0'], [0.72, '#19c2c0'], [1, '#26d8a6']];

function pintarTela() {
  const c = document.createElement('canvas');
  const [ancho, alto] = [384, 256];
  c.width = ancho;
  c.height = alto;
  const g = c.getContext('2d')!;
  g.fillStyle = '#efefec';
  g.fillRect(0, 0, ancho, alto);
  const [x, y, w, h] = MONO_CAJA.split(' ').map(Number);
  const k = 192 / h;
  g.setTransform(k, 0, 0, k, ancho / 2 - k * (x + w / 2), alto / 2 - k * (y + h / 2));
  const tinta = g.createLinearGradient(x, 0, x + w, 0);
  DEGRADADO.forEach(([t, color]) => tinta.addColorStop(t, color));
  g.fillStyle = tinta;
  g.fill(new Path2D(MONO_D), 'evenodd');
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/**
 * Las piezas de la bandera, con el pie del asta en el origen y la tela volando hacia +X.
 * Sirven sueltas o repetidas: con InstancedMesh, el atributo `fase` hace que cada una ondee a su paso.
 */
export function piezasBandera(guardar: <T extends { dispose: () => void }>(x: T) => T) {
  const uTiempo = { value: 0 };
  const tela = guardar(new THREE.PlaneGeometry(LARGO_TELA, 1, 18, 8));
  tela.translate(LARGO_TELA / 2, ALTO_ASTA - 0.55, 0);
  const asta = guardar(mergeGeometries([
    new THREE.CylinderGeometry(0.022, 0.032, ALTO_ASTA, 8).translate(0, ALTO_ASTA / 2, 0),
    new THREE.SphereGeometry(0.055, 10, 8).translate(0, ALTO_ASTA + 0.03, 0),
  ])!);
  const matAsta = guardar(new THREE.MeshStandardMaterial({ color: 0xc9ced8, metalness: 0.8, roughness: 0.3 }));
  const matTela = guardar(new THREE.MeshStandardMaterial({ map: guardar(pintarTela()), side: THREE.DoubleSide, roughness: 0.85, metalness: 0 }));
  matTela.onBeforeCompile = (s) => {
    s.uniforms.uTiempo = uTiempo;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>
        uniform float uTiempo;
        #ifdef USE_INSTANCING
          attribute float fase;
        #endif
        // cuánto se sale la tela de su plano y con qué pendiente; pegada al asta no se mueve
        vec3 ondear(vec3 p) {
          float u = p.x / ${LARGO_TELA.toFixed(1)}, t = uTiempo * 5.2;
          #ifdef USE_INSTANCING
            t += fase;
          #endif
          float a = p.x * 4.2 - t + p.y * 0.8, b = p.x * 7.6 - t * 1.37 - p.y * 1.9;
          float z = 0.15 * sin(a) + 0.05 * sin(b);
          return vec3(z * u, z / ${LARGO_TELA.toFixed(1)} + u * (0.63 * cos(a) + 0.38 * cos(b)), u * (0.12 * cos(a) - 0.095 * cos(b)));
        }`)
      .replace('#include <beginnormal_vertex>', 'vec3 onda = ondear(position); vec3 objectNormal = normalize(vec3(-onda.y, -onda.z, 1.0));')
      .replace('#include <begin_vertex>', `float u = position.x / ${LARGO_TELA.toFixed(1)};
        vec3 transformed = position + vec3(-0.05 * u * u, -0.07 * u * u, onda.x);`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <map_fragment>', 'diffuseColor *= texture2D(map, vec2(gl_FrontFacing ? vMapUv.x : 1.0 - vMapUv.x, vMapUv.y));')
      // la tela deja pasar algo de luz: del lado de la sombra el logo se sigue leyendo
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * 0.3;');
  };
  return { tela, asta, matTela, matAsta, uTiempo };
}
