// Los cuatro emblemas que giran con el anillo del retrato: ingeniería de datos,
// automatización, integridad de activos y analítica.
import * as THREE from 'three';

export function crearEmblemas(guardar: <T extends { dispose: () => void }>(x: T) => T) {
  const material = (color: string, p: THREE.MeshStandardMaterialParameters = {}) =>
    guardar(new THREE.MeshStandardMaterial({ color, roughness: 0.32, metalness: 0.42, ...p }));
  const pieza = (geo: THREE.BufferGeometry, mat: THREE.Material, padre: THREE.Object3D) => {
    const m = new THREE.Mesh(guardar(geo), mat);
    padre.add(m);
    return m;
  };

  // Ingeniería de datos: el cilindro de una base de datos
  const datos = new THREE.Group();
  {
    const cuerpo = material('#3b82f6');
    const borde = material('#bfdbfe', { metalness: 0.2 });
    for (let i = 0; i < 3; i++) {
      const y = -0.34 + i * 0.34;
      pieza(new THREE.CylinderGeometry(0.5, 0.5, 0.26, 40), cuerpo, datos).position.y = y;
      const aro = pieza(new THREE.TorusGeometry(0.5, 0.028, 8, 48), borde, datos);
      aro.rotation.x = Math.PI / 2;
      aro.position.y = y + 0.13;
    }
  }

  // Automatización: un engranaje que gira sobre su eje
  const automatizacion = new THREE.Group();
  const rueda = new THREE.Group();
  {
    const forma = new THREE.Shape();
    const dientes = 9;
    for (let i = 0; i < dientes * 2; i++) {
      const r = i % 2 === 0 ? 0.58 : 0.45;
      const a0 = (i / (dientes * 2)) * Math.PI * 2;
      const a1 = ((i + 1) / (dientes * 2)) * Math.PI * 2;
      if (i === 0) forma.moveTo(Math.cos(a0) * r, Math.sin(a0) * r);
      else forma.lineTo(Math.cos(a0) * r, Math.sin(a0) * r);
      forma.lineTo(Math.cos(a1) * r, Math.sin(a1) * r);
    }
    forma.closePath();
    const hueco = new THREE.Path();
    hueco.absarc(0, 0, 0.17, 0, Math.PI * 2, true);
    forma.holes.push(hueco);
    const geo = new THREE.ExtrudeGeometry(forma, { depth: 0.2, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.025, bevelSegments: 2, curveSegments: 18 });
    geo.center();
    pieza(geo, material('#14b8a6'), rueda);
    automatizacion.add(rueda);
  }

  // Integridad de activos: un tanque de almacenamiento con su faja y una boquilla
  const integridad = new THREE.Group();
  {
    const acero = material('#cbd5e1', { metalness: 0.65, roughness: 0.28 });
    pieza(new THREE.CylinderGeometry(0.46, 0.46, 0.66, 40), acero, integridad);
    const techo = pieza(new THREE.SphereGeometry(0.46, 40, 12, 0, Math.PI * 2, 0, Math.PI / 2), acero, integridad);
    techo.scale.y = 0.36;
    techo.position.y = 0.33;
    const faja = pieza(new THREE.TorusGeometry(0.47, 0.04, 8, 48), material('#f59e0b', { metalness: 0.3 }), integridad);
    faja.rotation.x = Math.PI / 2;
    faja.position.y = -0.06;
    const boquilla = pieza(new THREE.CylinderGeometry(0.075, 0.075, 0.26, 16), acero, integridad);
    boquilla.rotation.z = Math.PI / 2;
    boquilla.position.set(0.54, -0.2, 0);
  }

  // Analítica: tres barras que crecen
  const analitica = new THREE.Group();
  {
    const colores = ['#7c3aed', '#8b5cf6', '#a78bfa'];
    [0.42, 0.7, 1].forEach((h, i) => {
      const barra = pieza(new THREE.BoxGeometry(0.24, h, 0.24), material(colores[i]), analitica);
      barra.position.set(-0.32 + i * 0.32, -0.5 + h / 2, 0);
    });
    pieza(new THREE.BoxGeometry(1.02, 0.05, 0.4), material('#64748b'), analitica).position.y = -0.53;
  }

  return {
    grupos: [datos, automatizacion, integridad, analitica],
    /** El engranaje se balancea de frente y gira sobre su eje. */
    animar: (tiempo: number) => {
      automatizacion.rotation.set(0.25, Math.sin(tiempo * 0.5) * 0.55, 0);
      rueda.rotation.z = -tiempo * 1.1;
    },
  };
}
