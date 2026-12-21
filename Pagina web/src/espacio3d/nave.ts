// La nave en 3D. Es un diseño propio: fuselaje, cabina de cristal, alas en
// flecha con luces de navegación, aleta y motor con llama. La punta mira a +X y
// la parte de arriba a +Z.
import * as THREE from 'three';

export type Nave3D = {
  grupo: THREE.Group;
  /** t en segundos; empuje de 0 (quieta) a 1 (a toda velocidad). */
  animar: (t: number, empuje: number) => void;
  destruir: () => void;
};

export function crearNave(): Nave3D {
  const grupo = new THREE.Group();
  const desechar: { dispose: () => void }[] = [];
  const material = (p: THREE.MeshStandardMaterialParameters) => {
    const m = new THREE.MeshStandardMaterial(p);
    desechar.push(m);
    return m;
  };
  const pieza = (geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    grupo.add(m);
    desechar.push(geo);
    return m;
  };

  const casco = material({ color: 0xdbe4f5, metalness: 0.62, roughness: 0.3 });
  const alas = material({ color: 0x2748a8, metalness: 0.55, roughness: 0.34 });
  const acento = material({ color: 0x19c2c0, metalness: 0.4, roughness: 0.3, emissive: 0x0f766e, emissiveIntensity: 0.6 });
  const oscuro = material({ color: 0x252d40, metalness: 0.8, roughness: 0.42 });
  const cristal = material({ color: 0x0b2440, metalness: 0.95, roughness: 0.07, emissive: 0x0e7490, emissiveIntensity: 0.28 });

  // Fuselaje: perfil de revolución (radio según la posición) algo aplastado
  const perfil: [number, number][] = [
    [-1.28, 0.001], [-1.26, 0.2], [-1.02, 0.31], [-0.45, 0.4], [0.2, 0.37], [0.8, 0.27], [1.35, 0.13], [1.7, 0.001],
  ];
  const cuerpo = new THREE.LatheGeometry(perfil.map(([x, r]) => new THREE.Vector2(r, x)), 32);
  cuerpo.rotateZ(-Math.PI / 2); // el torno gira sobre Y; así la punta mira a +X
  cuerpo.scale(1, 1, 0.8);
  pieza(cuerpo, casco);

  const cabina = new THREE.SphereGeometry(1, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2);
  cabina.rotateX(Math.PI / 2);
  cabina.scale(0.46, 0.21, 0.21);
  pieza(cabina, cristal, 0.42, 0, 0.23);
  const marco = new THREE.TorusGeometry(1, 0.06, 8, 40);
  marco.scale(0.47, 0.215, 0.3);
  pieza(marco, oscuro, 0.42, 0, 0.235);

  // Alas: la forma se dibuja una vez y la otra es su espejo
  const forma = new THREE.Shape();
  forma.moveTo(0.38, 0.24);
  forma.lineTo(-0.52, 1.24);
  forma.quadraticCurveTo(-0.72, 1.4, -0.98, 1.36);
  forma.lineTo(-0.9, 0.28);
  forma.closePath();
  const geoAla = new THREE.ExtrudeGeometry(forma, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.028, bevelSegments: 2 });
  geoAla.translate(0, 0, -0.06);
  const borde = new THREE.BoxGeometry(1.26, 0.06, 0.035);
  const anguloBorde = Math.atan2(1.0, -0.9);
  const capsula = new THREE.CapsuleGeometry(0.085, 0.46, 4, 12);
  capsula.rotateZ(Math.PI / 2);
  const luz = new THREE.SphereGeometry(0.055, 12, 10);
  const roja = new THREE.MeshBasicMaterial({ color: 0xff4d5e });
  const verde = new THREE.MeshBasicMaterial({ color: 0x43f59a });
  desechar.push(geoAla, borde, capsula, luz, roja, verde);
  const luces: THREE.Mesh[] = [];
  [1, -1].forEach((lado) => {
    const ala = new THREE.Mesh(geoAla, alas);
    ala.scale.y = lado;
    const filo = new THREE.Mesh(borde, acento);
    filo.position.set(-0.08, lado * 0.755, 0.025);
    filo.rotation.z = lado * anguloBorde;
    const punta = new THREE.Mesh(capsula, oscuro);
    punta.position.set(-0.7, lado * 1.37, -0.02);
    const foco = new THREE.Mesh(luz, lado === 1 ? roja : verde);
    foco.position.set(-0.36, lado * 1.37, 0);
    luces.push(foco);
    grupo.add(ala, filo, punta, foco);
  });

  const aleta = new THREE.Shape();
  aleta.moveTo(-0.42, 0.24);
  aleta.lineTo(-1.08, 0.86);
  aleta.lineTo(-1.32, 0.86);
  aleta.lineTo(-1.16, 0.2);
  aleta.closePath();
  const geoAleta = new THREE.ExtrudeGeometry(aleta, { depth: 0.045, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 1 });
  geoAleta.translate(0, 0, -0.022);
  geoAleta.rotateX(Math.PI / 2); // de pie sobre el fuselaje
  pieza(geoAleta, alas);

  const franja = new THREE.TorusGeometry(0.375, 0.028, 8, 36);
  franja.rotateY(Math.PI / 2);
  franja.scale(1, 1, 0.8);
  pieza(franja, acento, -0.62, 0, 0);

  const tobera = new THREE.CylinderGeometry(0.2, 0.25, 0.24, 24, 1, true);
  tobera.rotateZ(Math.PI / 2);
  const caja = pieza(tobera, oscuro, -1.32, 0, 0);
  (caja.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
  const boca = new THREE.CircleGeometry(0.18, 24);
  boca.rotateY(-Math.PI / 2);
  const brasa = new THREE.MeshBasicMaterial({ color: 0xb6fbff });
  desechar.push(brasa);
  pieza(boca, brasa, -1.4, 0, 0);

  // Llama: un cono que se desvanece hacia la punta
  const cono = new THREE.ConeGeometry(0.17, 1, 20, 6, true);
  cono.translate(0, 0.5, 0);
  cono.rotateZ(Math.PI / 2); // la punta hacia -X
  const fuego = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      varying float vL;
      void main() {
        vL = -position.x;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying float vL;
      void main() {
        vec3 col = mix(vec3(0.92, 1.0, 1.0), vec3(0.12, 0.45, 1.0), smoothstep(0.0, 0.75, vL));
        gl_FragColor = vec4(col, (1.0 - vL) * 0.92);
      }`,
  });
  desechar.push(fuego);
  const llama = pieza(cono, fuego, -1.4, 0, 0);

  return {
    grupo,
    animar: (t, empuje) => {
      const temblor = 0.1 * Math.sin(t * 37) + 0.06 * Math.sin(t * 61);
      llama.scale.set(0.55 + empuje * 0.9 + temblor, 1 + temblor * 0.6, 1 + temblor * 0.6);
      const parpadeo = (t * 1.3) % 1 < 0.82;
      luces.forEach((f) => { f.visible = parpadeo; });
    },
    destruir: () => desechar.forEach((d) => d.dispose()),
  };
}
