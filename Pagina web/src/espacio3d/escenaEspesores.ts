// Medición de espesores por ultrasonido en 3D: un tubo abierto para ver la
// corrosión de adentro, una sonda que recorre puntos por la parte de arriba (o
// que se arrastra con el dedo), la onda que baja, rebota y vuelve por la pared,
// y la señal A-scan con el espesor. Los valores son ilustrativos.
import * as THREE from 'three';
import { crearTaller, rodar, v3, type Escena3D, type Montaje, type Rotulo } from './base';

export type ParteEspesor = 'sonda' | 'onda' | 'picadura' | 'corrosion' | 'original';
export type Nivel = 'bien' | 'vigilar' | 'bajo';

type Opciones = Montaje<ParteEspesor> & {
  pantalla: () => HTMLCanvasElement | null;              // dónde se dibuja el A-scan
  lupa: () => HTMLCanvasElement | null;                  // y el corte ampliado bajo la sonda
  dato: (id: string) => HTMLElement | null;              // 'mm', 'us' y 'p0'… 'p7'
  alNivel: (n: Nivel) => void;
};

const RO = 1.6;                       // radio exterior (unidades)
const RI = 1.1;                       // radio interior sin desgaste
const PARED = RO - RI;
const NOMINAL = 8.18;                 // mm que representa la pared sana (tubo de 8" SCH 40)
const MINIMO = 4.8;                   // espesor mínimo del ejemplo (mm)
const VIGILAR = 7;                    // por debajo de esto conviene seguirlo (mm)
const VEL = 5920;                     // velocidad del sonido en acero (m/s)
const LARGO = 9;
const CORTE = THREE.MathUtils.degToRad(115);   // se quita desde arriba (0°) hasta aquí
const ZS = -0.22;                     // la sonda va justo detrás del borde del corte
const PUNTOS = [-3.3, -2.35, -1.35, -0.45, 0.55, 1.62, 2.55, 3.35];

// [x, ángulo desde arriba, radio, profundidad, forma]. Las dos de la línea de
// medida van escogidas; las demás salen de una secuencia fija, en racimos y casi
// todas atrás y abajo, que es donde se acumula el agua
type Picadura = [number, number, number, number, number];
const PICADURAS: Picadura[] = [[1.62, 0, 0.46, 0.27, 0], [2.55, 0, 0.34, 0.055, 0]];
let semilla = 7;
const al = () => { semilla = (semilla * 16807) % 2147483647; return semilla / 2147483647; };
for (let c = 0; c < 22; c++) {
  const cx = -4.3 + al() * 8.6;
  const cp = THREE.MathUtils.degToRad(170 + al() * 145);
  const n = 3 + Math.floor(al() * 7);
  for (let i = 0; i < n; i++) {
    PICADURAS.push([cx + (al() - 0.5) * 0.7, cp + (al() - 0.5) * 0.55, 0.05 + al() * al() * 0.24, 0.03 + al() * 0.15, al() * 6.3]);
  }
}

// Las que tocan esa columna: el tubo se arma columna por columna, y así no hay que
// repasar las 124 en cada punto
let columna = NaN;
let deLaColumna: Picadura[] = [];
const picadurasEn = (x: number) => {
  if (x !== columna) {
    columna = x;
    deLaColumna = PICADURAS.filter(([px, , r]) => Math.abs(x - px) <= r * 1.4);
  }
  return deLaColumna;
};

const vuelta = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

// Ruido suave (para las manchas de óxido y los bordes irregulares)
const azar = (i: number, j: number) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); };
function ruido(a: number, b: number) {
  const i = Math.floor(a), j = Math.floor(b);
  const u = a - i, v = b - j;
  const s = u * u * (3 - 2 * u), r = v * v * (3 - 2 * v);
  return THREE.MathUtils.lerp(
    THREE.MathUtils.lerp(azar(i, j), azar(i + 1, j), s),
    THREE.MathUtils.lerp(azar(i, j + 1), azar(i + 1, j + 1), s), r);
}

/** Metal perdido por dentro (unidades) en la posición x y el ángulo phi. */
function perdida(x: number, phi: number) {
  const general = 0.135 * Math.exp(-(((x + 1.35) / 0.7) ** 2)) * (0.55 + 0.45 * Math.cos(phi));
  const abajo = 0.085 * Math.exp(-((vuelta(phi - Math.PI) / 0.55) ** 2)) * (0.55 + 0.9 * ruido(x * 1.7, 3.1));
  let pica = 0;
  for (const [px, ph, r, d, forma] of picadurasEn(x)) {
    const dx = x - px;
    const dy = vuelta(phi - ph) * RI;
    let radio = r;
    if (forma) {                 // borde irregular, salvo en las dos de la medida
      const giro = Math.atan2(dy, dx);
      radio *= 1 + 0.22 * Math.sin(3 * giro + forma) + 0.14 * Math.sin(5 * giro - forma * 2);
    }
    const q = (dx * dx + dy * dy) / (radio * radio);
    if (q < 1) pica = Math.max(pica, d * (1 - q) ** 0.9);
  }
  // aspereza: casi nada en la parte de arriba, más donde hay agua
  const humedo = 0.35 + 0.65 * Math.max(0, -Math.cos(phi - 0.35));
  const aspero = 0.022 * humedo * Math.max(0, ruido(x * 9, phi * 11) - 0.45);
  return Math.min(0.36, general + abajo + pica + aspero);
}

/** Lo que lee la sonda: la parte más delgada bajo su huella. */
function espesor(x: number) {
  let t = PARED;
  for (let dx = -0.1; dx <= 0.101; dx += 0.025) t = Math.min(t, PARED - perdida(x + dx, 0));
  return t;
}
const aMm = (t: number) => (t / PARED) * NOMINAL;
const nivelDe = (mm: number): Nivel => (mm < MINIMO ? 'bajo' : mm < VIGILAR ? 'vigilar' : 'bien');

export function crearEspesores({ pantalla, lupa, dato, alNivel, ...montaje }: Opciones): Escena3D | null {
  const taller = crearTaller(montaje.contenedor);
  if (!taller) return null;
  const { escena, camara, lienzo, medidor, guardar, std, poner, barra, resplandor, foco } = taller;

  const pintura = std(0x46688c, { metalness: 0.5, roughness: 0.42, side: THREE.DoubleSide });
  const acero = std(0x8a94a6, { metalness: 0.75, roughness: 0.35, side: THREE.DoubleSide });
  const aceroOscuro = std(0x333b4a, { metalness: 0.7, roughness: 0.45, side: THREE.DoubleSide });
  const soldadura = std(0x6f7c92, { metalness: 0.7, roughness: 0.55 });

  // --- El tubo ---------------------------------------------------------------------
  // Malla de un sector: x a lo largo y phi alrededor, con el radio que diga `radio`
  const sector = (nx: number, np: number, radio: (x: number, phi: number) => number, color?: (x: number, phi: number) => THREE.Color) => {
    const pos: number[] = [], col: number[] = [], idx: number[] = [];
    for (let i = 0; i <= nx; i++) {
      const x = -LARGO / 2 + (LARGO * i) / nx;
      for (let j = 0; j <= np; j++) {
        const phi = CORTE + ((Math.PI * 2 - CORTE) * j) / np;
        const r = radio(x, phi);
        pos.push(x, r * Math.cos(phi), r * Math.sin(phi));
        if (color) { const c = color(x, phi); col.push(c.r, c.g, c.b); }
        if (i < nx && j < np) {
          const a = i * (np + 1) + j, b = a + np + 1;
          idx.push(a, a + 1, b, a + 1, b + 1, b);
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    if (color) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  };

  const SANO = new THREE.Color('#8b95a5'), OXIDO = new THREE.Color('#9a4a1c'), HONDO = new THREE.Color('#3f1607');
  const tono = new THREE.Color();
  const escalon = THREE.MathUtils.smoothstep;
  poner(sector(2, 90, () => RO), pintura);
  const CLARO = new THREE.Color('#c96a24');
  let p = 0;                              // lo perdido en el punto que se está armando
  poner(sector(300, 150, (x, phi) => RI + (p = perdida(x, phi)), (x, phi) => {
    // manchas de óxido grandes y otras finas encima
    const mancha = ruido(x * 1.6 + 7, phi * 2.3) * 0.65 + ruido(x * 6.5, phi * 8) * 0.35;
    const cubre = Math.max(escalon(p, 0.008, 0.075), escalon(mancha, 0.45, 0.68));
    tono.copy(SANO).lerp(OXIDO, cubre);
    tono.lerp(CLARO, cubre * escalon(ruido(x * 11, phi * 13), 0.55, 0.85) * 0.7);
    return tono.lerp(HONDO, escalon(p, 0.09, 0.24) * (0.75 + 0.25 * ruido(x * 14, phi * 16)));
  }), std(0xffffff, { vertexColors: true, metalness: 0.3, roughness: 0.82, side: THREE.DoubleSide }));

  // Las dos caras del corte: el espesor de la pared, a la vista
  const cara = (phi: number, pasos: number) => {
    const pos: number[] = [], perd: number[] = [], idx: number[] = [];
    for (let i = 0; i <= pasos; i++) {
      const x = -LARGO / 2 + (LARGO * i) / pasos;
      const p = perdida(x, phi);
      [RI + p, RO].forEach((r) => {
        pos.push(x, r * Math.cos(phi), r * Math.sin(phi));
        perd.push(p);
      });
      if (i < pasos) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('perdida', new THREE.Float32BufferAttribute(perd, 1));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  };
  poner(cara(CORTE, 180), std(0x7e8899, { metalness: 0.6, roughness: 0.5, side: THREE.DoubleSide }));

  // la de arriba es la que se mide: por ella viaja la onda
  const uOnda = { uX: { value: PUNTOS[0] }, uT: { value: PARED }, uFrente: { value: -1 } };
  poner(cara(0, 600), guardar(new THREE.ShaderMaterial({
    uniforms: uOnda, side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      attribute float perdida;
      varying vec3 vP;
      varying float vPerdida;
      void main() { vP = position; vPerdida = perdida; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform float uX, uT, uFrente;
      varying vec3 vP;
      varying float vPerdida;
      void main() {
        float prof = ${RO.toFixed(3)} - vP.y;          // desde la cara de afuera
        float lado = vP.x - uX;
        float raya = step(0.8, fract((vP.x + vP.y) * 7.0));
        vec3 col = mix(vec3(0.27, 0.31, 0.39), vec3(0.34, 0.39, 0.48), raya);
        // borde oxidado donde se ha perdido metal
        float borde = smoothstep(0.06, 0.0, ${PARED.toFixed(3)} - vPerdida - prof);
        col = mix(col, vec3(0.62, 0.26, 0.08), borde * smoothstep(0.008, 0.06, vPerdida));
        float haz = smoothstep(0.2 + prof * 0.3, 0.04, abs(lado));
        col = mix(col, vec3(0.3, 0.75, 0.9), haz * 0.2);
        if (uFrente >= 0.0) {
          float ida = 0.0, eco = 0.0;
          for (int k = 0; k < 3; k++) {
            float r = uFrente - float(k) * 0.095;
            float fuerza = 1.0 - float(k) * 0.3;
            float qi = (length(vec2(lado, prof)) - r) / 0.026;
            if (r > 0.0 && r < uT) ida += exp(-qi * qi) * fuerza;
            // la vuelta es como si saliera de una sonda reflejada al otro lado de la cara interna
            float qe = (length(vec2(lado, 2.0 * uT - prof)) - r) / 0.026;
            if (r > uT && r < 2.0 * uT) eco += exp(-qe * qe) * fuerza;
          }
          float cono = smoothstep(0.34 + prof * 0.4, 0.08, abs(lado));
          col = mix(col, vec3(0.45, 0.98, 1.0), clamp(ida * cono, 0.0, 1.0));
          col = mix(col, vec3(1.0, 0.78, 0.22), clamp(eco * cono, 0.0, 1.0));
          vec2 golpe = vec2(lado, (prof - uT) * 2.0);
          float qg = (uFrente - uT) / 0.07;
          col += vec3(1.0, 0.82, 0.4) * exp(-qg * qg) * exp(-dot(golpe, golpe) / 0.016);
        }
        gl_FragColor = vec4(col, 1.0);
      }`,
  })));

  // Por dónde iba la cara interna antes de corroerse
  const original = new THREE.BufferGeometry().setFromPoints([v3(-LARGO / 2, RI, 0.006), v3(LARGO / 2, RI, 0.006)]);
  const lineaOriginal = new THREE.Line(guardar(original), guardar(new THREE.LineDashedMaterial({
    color: 0xffffff, transparent: true, opacity: 0.55, dashSize: 0.1, gapSize: 0.08,
  })));
  lineaOriginal.computeLineDistances();
  escena.add(lineaOriginal);

  // Bridas en las puntas, cordones de soldadura y apoyos
  const sectorPlano = new THREE.Shape();
  const BRIDA = RO + 0.42;
  // (en el plano de la brida: horizontal = -z, vertical = y)
  const enBrida = (r: number, phi: number) => [-r * Math.sin(phi), r * Math.cos(phi)] as const;
  for (let i = 0; i <= 60; i++) {
    const [a, b] = enBrida(BRIDA, CORTE + ((Math.PI * 2 - CORTE) * i) / 60);
    if (i === 0) sectorPlano.moveTo(a, b); else sectorPlano.lineTo(a, b);
  }
  for (let i = 60; i >= 0; i--) {
    const [a, b] = enBrida(RI + 0.04, CORTE + ((Math.PI * 2 - CORTE) * i) / 60);
    sectorPlano.lineTo(a, b);
  }
  const geoBrida = new THREE.ExtrudeGeometry(sectorPlano, { depth: 0.3, bevelEnabled: false });
  geoBrida.rotateY(Math.PI / 2);
  guardar(geoBrida);
  [-LARGO / 2 - 0.3, LARGO / 2].forEach((x) => {
    poner(geoBrida.clone(), acero, escena, v3(x, 0, 0));
    for (let g = 135; g < 360; g += 30) {
      const phi = THREE.MathUtils.degToRad(g);
      const y = (RO + 0.22) * Math.cos(phi), z = (RO + 0.22) * Math.sin(phi);
      barra(v3(x - 0.09, y, z), v3(x + 0.39, y, z), 0.085, aceroOscuro);
    }
  });
  [-2.85, 2.95].forEach((x) => {
    const cordon = poner(new THREE.TorusGeometry(RO + 0.005, 0.035, 8, 90, Math.PI * 2 - CORTE), soldadura, escena, v3(x, 0, 0));
    // el aro nace en el plano XY: se acomoda para seguir el mismo sector del tubo
    cordon.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(
      v3(0, Math.cos(CORTE), Math.sin(CORTE)), v3(0, -Math.sin(CORTE), Math.cos(CORTE)), v3(1, 0, 0),
    ));
  });
  [-2.3, 2.3].forEach((x) => {
    poner(new THREE.BoxGeometry(0.55, 0.85, 2.1), aceroOscuro, escena, v3(x, -RO - 0.3, 0));
    poner(new THREE.BoxGeometry(0.85, 0.14, 2.5), acero, escena, v3(x, -RO - 0.78, 0));
  });
  taller.suelo(8, -RO - 0.86);

  // Marcas de los puntos de medición sobre el tubo
  const GRIS = 0xd6dbe6, COLOR: Record<Nivel, number> = { bien: 0x34d399, vigilar: 0xfbbf24, bajo: 0xf87171 };
  const marcas = PUNTOS.map((x) => {
    const mat = guardar(new THREE.MeshBasicMaterial({ color: GRIS }));
    poner(new THREE.TorusGeometry(0.14, 0.024, 8, 28), mat, escena, v3(x, RO + 0.015, ZS)).rotation.x = Math.PI / 2;
    return mat;
  });

  // --- La sonda y su cable -----------------------------------------------------------
  const sonda = new THREE.Group();
  escena.add(sonda);
  poner(new THREE.CylinderGeometry(0.21, 0.21, 0.02, 32), guardar(new THREE.MeshBasicMaterial({ color: 0x7ee7ff, transparent: true, opacity: 0.75 })), sonda, v3(0, 0.02, 0));
  poner(new THREE.CylinderGeometry(0.175, 0.19, 0.34, 32), std(0x1f2937, { metalness: 0.5, roughness: 0.35 }), sonda, v3(0, 0.2, 0));
  poner(new THREE.CylinderGeometry(0.192, 0.192, 0.09, 32), std(0x3b82f6, { metalness: 0.5, roughness: 0.3, emissive: 0x0b2a66 }), sonda, v3(0, 0.25, 0));
  poner(new THREE.CylinderGeometry(0.075, 0.1, 0.12, 20), acero, sonda, v3(0, 0.43, 0));
  const matLed = guardar(new THREE.MeshBasicMaterial({ color: 0x7ee7ff }));
  poner(new THREE.SphereGeometry(0.045, 14, 10), matLed, sonda, v3(0, 0.3, 0.19));
  const brillo = resplandor(v3(0, 0.05, 0.2), 0.9, 0x55d8ff, 0, sonda);
  const matCable = std(0x10151f, { metalness: 0.2, roughness: 0.6 });
  const cable = new THREE.Mesh<THREE.BufferGeometry>(new THREE.BufferGeometry(), matCable);
  escena.add(cable);
  guardar({ dispose: () => cable.geometry.dispose() });
  let cableEn = 99;
  const tender = (x: number) => {
    if (Math.abs(x - cableEn) < 0.004) return;
    cableEn = x;
    cable.geometry.dispose();
    cable.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
      v3(x, RO + 0.47, ZS), v3(x + 0.12, RO + 0.95, ZS - 0.1), v3(x * 0.55 + 2.6, RO + 1.25, -0.8), v3(6.4, RO + 2.6, -1.6),
    ]), 48, 0.042, 8);
  };
  const luzSonda = foco(0x55d8ff, 0, 3, v3(0, RO + 0.3, 0.6));

  // --- Lectura, puntos y A-scan --------------------------------------------------------
  const lecturas: (number | null)[] = PUNTOS.map(() => null);
  let nivel: Nivel = 'bien';
  const anotar = (i: number) => {
    const mm = aMm(espesor(PUNTOS[i]));
    lecturas[i] = mm;
    marcas[i].color.setHex(COLOR[nivelDe(mm)]);
  };
  const pintarPuntos = () => PUNTOS.forEach((_, i) => {
    const el = dato(`p${i}`);
    if (!el) return;
    const mm = lecturas[i];
    el.textContent = mm === null ? '…' : mm.toFixed(1);
    const n = mm === null ? '' : nivelDe(mm);
    if (el.parentElement && el.parentElement.dataset.nivel !== n) el.parentElement.dataset.nivel = n;
  });
  const pintarLectura = (t: number) => {
    const mm = aMm(t);
    const grande = dato('mm');
    if (grande) grande.textContent = mm.toFixed(2);
    const us = dato('us');
    if (us) us.textContent = ((2 * mm) / (VEL / 1000)).toFixed(2);
    const n = nivelDe(mm);
    if (n !== nivel) { nivel = n; alNivel(n); }
  };

  // Señal A-scan: el pulso que sale, el eco de la cara interna y su segunda vuelta
  const MAX_US = 6.2;
  const pintarSenal = (x: number, t: number, frente: number, reloj: number) => {
    const c = pantalla();
    const caja = c && medidor.de(c);
    if (!c || !caja?.w) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.round(caja.w * dpr), h = Math.round(caja.h * dpr);
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    const g = c.getContext('2d');
    if (!g) return;
    g.clearRect(0, 0, w, h);
    const base = h * 0.56;
    const px = (us: number) => ((us + 0.25) / MAX_US) * w;
    g.lineWidth = 1;
    g.strokeStyle = 'rgba(148,163,184,0.2)';
    g.fillStyle = 'rgba(148,163,184,0.85)';
    g.font = `${9 * dpr}px ui-monospace, monospace`;
    g.textAlign = 'center';
    for (let us = 0; us <= 5; us++) {
      g.beginPath(); g.moveTo(px(us), 0); g.lineTo(px(us), h - 12 * dpr); g.stroke();
      g.fillText(us === 5 ? '5 µs' : String(us), px(us), h - 2 * dpr);
    }
    // el eco que llegue antes de esta marca está por debajo del mínimo
    const usMin = (2 * MINIMO) / (VEL / 1000);
    g.strokeStyle = 'rgba(248,113,113,0.85)';
    g.setLineDash([4 * dpr, 3 * dpr]);
    g.beginPath(); g.moveTo(px(usMin), 0); g.lineTo(px(usMin), h - 12 * dpr); g.stroke();
    g.setLineDash([]);

    const usEco = (2 * aMm(t)) / (VEL / 1000);
    // una picadura dispersa la onda; el desgaste parejo devuelve un eco limpio
    const picado = perdida(x, 0) > 0.17;
    const ecos: [number, number][] = [[0, 0.95], [usEco, picado ? 0.5 : 0.74], [usEco * 2, picado ? 0.12 : 0.3]];
    if (picado) ecos.push([usEco + 0.28, 0.26], [usEco + 0.52, 0.16]);
    const onda = (us: number) => {
      let y = 0.018 * Math.sin(us * 53 + reloj * 9) * Math.sin(us * 31);
      for (const [c0, amp] of ecos) {
        const d = us - c0;
        if (d > -0.4 && d < 0.4) y += amp * Math.exp(-((d / 0.11) ** 2)) * Math.cos(d * 34);
      }
      return y;
    };
    g.strokeStyle = '#67e8f9';
    g.lineWidth = 1.5 * dpr;
    g.beginPath();
    for (let i = 0; i <= w; i += 1) {
      const us = (i / w) * MAX_US - 0.25;
      const y = base - onda(us) * base * 0.95;
      if (i === 0) g.moveTo(i, y); else g.lineTo(i, y);
    }
    g.stroke();
    // marca del eco que da la medida
    g.fillStyle = '#fbbf24';
    g.beginPath(); g.moveTo(px(usEco), 9 * dpr); g.lineTo(px(usEco) - 4 * dpr, 1); g.lineTo(px(usEco) + 4 * dpr, 1); g.fill();
    if (frente >= 0 && frente <= 2 * t) {
      const xf = px((frente / (2 * t)) * usEco);
      g.strokeStyle = frente < t ? 'rgba(103,232,249,0.8)' : 'rgba(251,191,36,0.9)';
      g.lineWidth = dpr;
      g.beginPath(); g.moveTo(xf, 0); g.lineTo(xf, h - 12 * dpr); g.stroke();
    }
  };

  // La pared bajo la sonda, ampliada: el pulso baja en azul y el eco sube en ámbar
  const VISTA = 0.62;                     // medio ancho que se ve (unidades)
  const pintarLupa = (x: number, t: number, frente: number) => {
    const c = lupa();
    const caja = c && medidor.de(c);
    if (!c || !caja?.w) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.round(caja.w * dpr), h = Math.round(caja.h * dpr);
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    const g = c.getContext('2d');
    if (!g) return;
    g.clearRect(0, 0, w, h);
    const arriba = h * 0.24;                                  // cara externa
    const escala = (h * 0.68) / PARED;                        // px por unidad de profundidad
    const porX = w / (VISTA * 2);
    const px = (lado: number) => w / 2 + lado * porX;
    const py = (prof: number) => arriba + prof * escala;
    // contorno del acero: cara externa plana y cara interna como esté de corroída
    const acero = new Path2D();
    acero.moveTo(0, arriba);
    acero.lineTo(w, arriba);
    for (let i = 60; i >= 0; i--) {
      const lado = -VISTA + (2 * VISTA * i) / 60;
      acero.lineTo(px(lado), py(PARED - perdida(x + lado, 0)));
    }
    acero.closePath();
    g.save();
    g.clip(acero);
    g.fillStyle = '#3d475a';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(148,163,184,0.22)';
    g.lineWidth = dpr;
    for (let i = -h; i < w; i += 9 * dpr) { g.beginPath(); g.moveTo(i, h); g.lineTo(i + h, 0); g.stroke(); }
    if (frente >= 0) {
      for (let k = 0; k < 3; k++) {
        const r = frente - k * 0.095;
        if (r <= 0) continue;
        g.lineWidth = (2.6 - k * 0.5) * dpr;
        const fuerza = 1 - k * 0.28;
        if (r < t) {                       // va: arcos desde la sonda hacia abajo
          g.strokeStyle = `rgba(103,232,249,${fuerza})`;
          g.beginPath();
          g.ellipse(px(0), py(0), r * porX, r * escala, 0, Math.PI * 0.22, Math.PI * 0.78);
          g.stroke();
        } else if (r < 2 * t) {            // vuelve: arcos desde el reflejo hacia arriba
          g.strokeStyle = `rgba(251,191,36,${fuerza})`;
          g.beginPath();
          g.ellipse(px(0), py(2 * t), r * porX, r * escala, 0, Math.PI * 1.22, Math.PI * 1.78);
          g.stroke();
        }
      }
      const golpe = Math.exp(-(((frente - t) / 0.07) ** 2));
      if (golpe > 0.03) {
        const luz = g.createRadialGradient(px(0), py(t), 0, px(0), py(t), 26 * dpr);
        luz.addColorStop(0, `rgba(255,224,160,${golpe})`);
        luz.addColorStop(1, 'rgba(255,224,160,0)');
        g.fillStyle = luz;
        g.fillRect(0, 0, w, h);
      }
    }
    g.restore();
    // borde interno oxidado y, punteado, por dónde iba antes
    g.strokeStyle = '#d97733';
    g.lineWidth = 2 * dpr;
    g.beginPath();
    for (let i = 0; i <= 60; i++) {
      const lado = -VISTA + (2 * VISTA * i) / 60;
      const y = py(PARED - perdida(x + lado, 0));
      if (i === 0) g.moveTo(px(lado), y); else g.lineTo(px(lado), y);
    }
    g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.55)';
    g.lineWidth = dpr;
    g.setLineDash([4 * dpr, 3 * dpr]);
    g.beginPath(); g.moveTo(0, py(PARED)); g.lineTo(w, py(PARED)); g.stroke();
    g.setLineDash([]);
    // la sonda apoyada y la cota del espesor
    g.fillStyle = '#1f2937';
    g.fillRect(px(-0.1), 0, px(0.1) - px(-0.1), arriba);
    g.fillStyle = '#3b82f6';
    g.fillRect(px(-0.11), arriba * 0.3, px(0.11) - px(-0.11), arriba * 0.32);
    g.fillStyle = '#7ee7ff';
    g.fillRect(px(-0.11), arriba - 2 * dpr, px(0.11) - px(-0.11), 2 * dpr);
    const cota = px(VISTA * 0.66);
    const abajo = py(t);
    g.strokeStyle = g.fillStyle = '#f8fafc';
    g.lineWidth = dpr;
    g.beginPath(); g.moveTo(cota, arriba); g.lineTo(cota, abajo); g.stroke();
    [[arriba, 1], [abajo, -1]].forEach(([y, s]) => {
      g.beginPath(); g.moveTo(cota, y); g.lineTo(cota - 3 * dpr, y + 5 * dpr * s); g.lineTo(cota + 3 * dpr, y + 5 * dpr * s); g.fill();
    });
    g.font = `bold ${10 * dpr}px ui-sans-serif, system-ui, sans-serif`;
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    g.fillText('e', cota + 5 * dpr, (arriba + abajo) / 2);
  };

  // --- Recorrido ----------------------------------------------------------------------
  const RAPIDEZ = 1.35;           // cuánto avanza la onda dibujada (unidades por segundo)
  const PULSO_CADA = 0.95;
  const EN_PUNTO = 2.0;
  let x = PUNTOS[0];
  let meta = 0;                   // punto al que va
  let parado = 0;                 // tiempo en el punto
  let pulso = 0;                  // tiempo desde el último disparo
  let manual = 0;                 // segundos que faltan para volver a ir sola
  let destino: number | null = null;   // a dónde la llevan el dedo o el ratón
  let agarrada = false;                // la tienen agarrada en este momento
  let fin = 0;
  let reloj = 0;
  let cuenta = 0;

  const mirar = v3(0, 1.0, 0);    // en pantallas angostas la cámara sigue a la sonda

  const avanzar = (dt: number) => {
    reloj += dt;
    const quieto = montaje.pausado();
    if (destino !== null) {
      x += (destino - x) * (quieto ? 1 : Math.min(1, dt * 14));
      manual = 4;
      if (!agarrada && Math.abs(destino - x) < 0.01) destino = null;   // llegó a donde la mandó el toque
    } else if (manual > 0) {
      manual -= dt;
      if (manual <= 0) {
        // retoma por el punto más cercano
        meta = PUNTOS.reduce((mejor, p, i) => (Math.abs(p - x) < Math.abs(PUNTOS[mejor] - x) ? i : mejor), 0);
        parado = 0;
      }
    } else if (dt > 0) {
      const falta = PUNTOS[meta] - x;
      if (Math.abs(falta) > 0.004) {
        x += falta * Math.min(1, dt * 5);
        parado = 0;
        pulso = PULSO_CADA;
      } else {
        x = PUNTOS[meta];
        parado += dt;
        if (parado > EN_PUNTO) {
          if (meta < PUNTOS.length - 1) { meta++; parado = 0; }
          else {
            fin += dt;
            if (fin > 2.5) {       // vuelta a empezar
              fin = 0; meta = 0; parado = 0;
              lecturas.fill(null);
              marcas.forEach((m) => m.color.setHex(GRIS));
            }
          }
        }
      }
    }

    const t = espesor(x);
    pulso += dt;
    if (pulso >= PULSO_CADA) pulso = 0;
    const enMovimiento = destino === null && manual <= 0 && Math.abs(PUNTOS[meta] - x) > 0.05;
    let frente = enMovimiento || pulso * RAPIDEZ > 2 * t ? -1 : pulso * RAPIDEZ;
    if (quieto) frente = t * 1.4;          // en pausa se deja el eco a medio camino
    // se anota cuando vuelve el primer eco sobre un punto marcado
    PUNTOS.forEach((p, i) => {
      if (Math.abs(p - x) < 0.14 && (quieto || pulso * RAPIDEZ >= 2 * t)) anotar(i);
    });

    sonda.position.set(x, RO, ZS);
    tender(x);
    uOnda.uX.value = x;
    uOnda.uT.value = t;
    uOnda.uFrente.value = frente;
    const disparo = frente >= 0 ? Math.max(0, 1 - frente * 7) : 0;
    brillo.material.opacity = 0.25 + 0.7 * disparo;
    matLed.color.setScalar(0.35 + 0.65 * disparo).multiply(tono.set(0x7ee7ff));
    luzSonda.position.set(x, RO + 0.3, 0.6);
    luzSonda.intensity = 1.5 + 4 * disparo;

    // agarrada, la cámara espera: si la siguiera, el tubo se correría bajo el dedo
    const angosto = camara.aspect < 1.1;
    if (!agarrada) mirar.x += ((angosto ? THREE.MathUtils.clamp(x, -2.4, 2.4) : 0) - mirar.x) * (dt > 0 ? Math.min(1, dt * 3) : 1);

    pintarSenal(x, t, frente, reloj);
    pintarLupa(x, t, frente);
    pintarLectura(t);
    if (--cuenta <= 0 || quieto) { cuenta = 6; pintarPuntos(); }
  };

  // --- Arrastrar la sonda -----------------------------------------------------------------
  const rayo = new THREE.Raycaster();
  const plano = new THREE.Plane(v3(0, 0, 1), -ZS);
  const dedo = new THREE.Vector2();
  const golpe = v3();
  const llevar = (cx: number, cy: number) => {
    const c = lienzo.getBoundingClientRect();
    dedo.set(((cx - c.left) / c.width) * 2 - 1, -((cy - c.top) / c.height) * 2 + 1);
    rayo.setFromCamera(dedo, camara);
    if (rayo.ray.intersectPlane(plano, golpe)) destino = THREE.MathUtils.clamp(golpe.x, -4.1, 4.1);
  };

  const enTubo = (px: number, phi: number) => {
    const r = RI + perdida(px, phi);
    return v3(px, r * Math.cos(phi), r * Math.sin(phi));
  };
  const rotulos: Rotulo<ParteEspesor>[] = [
    { parte: 'sonda', punto: () => v3(x, RO + 0.42, ZS), get dx() { return x > 0.3 ? -66 : 66; }, dy: -2 },
    { parte: 'onda', punto: () => v3(x + 0.1, RO - uOnda.uT.value * 0.55, 0), dx: 56, dy: 34 },
    { parte: 'picadura', punto: () => v3(1.62, RO - PARED + 0.27, 0), dx: 26, dy: 52 },
    { parte: 'corrosion', punto: () => enTubo(-0.9, THREE.MathUtils.degToRad(212)), dx: -50, dy: 56 },
    { parte: 'original', punto: () => v3(-1.75, RI, 0), dx: -48, dy: 30 },
  ];

  const bucle = rodar(taller, montaje, {
    nombre: 'espesores',
    encuadre: {
      objetivo: mirar,
      medioAlto: 3.3,
      medioAncho: (aspecto) => (aspecto < 1.1 ? 2.55 : 5.45),
      azimut: -0.13,
      elevacion: 0.27,
      vaiven: 0.09,
      limite: 0.6,
    },
    rotulos,
    avanzar,
    arrastre: {
      empezar: (cx, cy) => { agarrada = true; llevar(cx, cy); },
      mover: llevar,
      soltar: () => { agarrada = false; destino = null; },
      tocar: llevar,
    },
    estado: () => ({ x, meta, manual, mm: aMm(espesor(x)), nivel, lecturas: lecturas.map((l) => l && +l.toFixed(2)) }),
  });
  // el recuadro puede traer lo de la vez anterior: arranca de cero
  alNivel(nivel);
  pintarPuntos();
  avanzar(0);

  return bucle;
}
