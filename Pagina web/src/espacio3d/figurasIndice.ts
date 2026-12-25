// Las miniaturas del índice: una figura de puntos por destino. Son para verse a unos 70 px,
// así que llevan pocos trazos y bien separados. Miden unas 3 unidades, con el centro en cero.
import { AZUL, BLANCO, FUEGO, TAU, VERDE, obra, type Hacer, type V } from './obra';

const { PI, cos, sin, sqrt } = Math;

/** Proyectos: el sistema solar de esa página, con un planeta en cada órbita. */
const sistema: Hacer = (n, azar) => {
  const o = obra(n, azar);
  o.bola([0, 0, 0], 0.4, { tono: FUEGO, brillo: 1, tam: 1.1 }, 2.6, true);
  ([[0.8, 0.9, 0.13, VERDE], [1.2, 3.9, 0.17, BLANCO], [1.62, 5.6, 0.22, AZUL]] as const).forEach(([r, a, planeta, tono]) => {
    o.aro([0, 0, 0], r, 'y', { tono: 0.3, brillo: 0.6, tam: 0.7 }, r * 1.7);
    o.bola([r * cos(a), 0, r * sin(a)], planeta, { tono, brillo: 1, tam: 1 }, 1.1, true);
  });
  return o.cerrar();
};

/** Servicios: un celular con sus renglones y la gráfica que sale de ellos. */
const aplicacion: Hacer = (n, azar) => {
  const o = obra(n, azar);
  o.caja([-0.62, 0, 0], 1.25, 2.5, 0.16, { tono: AZUL, brillo: 1 }, 0.75);
  [0.72, 0.36, 0, -0.36].forEach((y, i) => o.linea([-1.02, y, 0.1], [-1.02 + [0.8, 0.55, 0.8, 0.4][i], y, 0.1], { tono: i === 1 ? FUEGO : VERDE, brillo: 1 }, 1.3));
  o.aro([-0.62, -0.95, 0.1], 0.11, 'z', { tono: BLANCO, brillo: 1 }, 0.5);
  [0.55, 0.95, 1.5].forEach((h, i) => {
    const x = 0.48 + i * 0.45;
    o.mas(h * 1.5, () => [x + (azar() - 0.5) * 0.28, -1.25 + azar() * h, (azar() - 0.5) * 0.28], { tono: [0.35, VERDE, FUEGO][i], brillo: 0.95 });
  });
  return o.cerrar();
};

/** Cómo trabajo: cuatro escalones y la bandera al final. */
const pasos: Hacer = (n, azar) => {
  const o = obra(n, azar);
  for (let i = 0; i < 4; i++) {
    const x = -1.2 + i * 0.72, alto = 0.35 + i * 0.42, tono = [AZUL, 0.4, 0.55, VERDE][i];
    o.caja([x, -1.25 + alto / 2, 0], 0.72, alto, 0.9, { tono, brillo: 0.9, tam: 0.7 }, 0.45);
    o.mas(1.5, () => [x + (azar() - 0.5) * 0.7, -1.25 + alto, (azar() - 0.5) * 0.9], { tono, brillo: 0.9 });
  }
  o.linea([0.96, 0.36, 0], [0.96, 1.42, 0], { tono: BLANCO, brillo: 1 }, 1);
  o.mas(1.5, () => { const u = azar(); return [0.96 + u * 0.62, 1.4 - azar() * 0.42, 0.08 * sin(u * 5)]; }, { tono: FUEGO, brillo: 1 });
  return o.cerrar();
};

/** Contacto: un globo de conversación con sus tres puntos. */
const mensaje: Hacer = (n, azar) => {
  const o = obra(n, azar);
  const [w, h, r] = [1.35, 0.92, 0.5];
  /** Un punto del borde redondeado, a esa distancia del principio (0 a 1). */
  const borde = (u: number): [number, number] => {
    const a = u * TAU, c = cos(a), s = sin(a);
    return [Math.sign(c) * (w - r) + r * c, Math.sign(s) * (h - r) + r * s];
  };
  const contorno = (z: number, brillo: number) => {
    o.mas(3, () => { const [x, y] = borde(azar()); return [x, y + 0.25, z]; }, { tono: AZUL, brillo });
    [h, -h].forEach((y) => o.linea([-(w - r), y + 0.25, z], [w - r, y + 0.25, z], { tono: AZUL, brillo }, 0.9));
    [w, -w].forEach((x) => o.linea([x, r - h + 0.25, z], [x, h - r + 0.25, z], { tono: AZUL, brillo }, 0.9));
    o.linea([-0.72, -h + 0.25, z], [-0.95, -1.35, z], { tono: AZUL, brillo }, 1);
    o.linea([-0.95, -1.35, z], [-0.1, -h + 0.25, z], { tono: AZUL, brillo }, 1);
  };
  contorno(0.16, 1);
  contorno(-0.16, 0.5);
  [-0.6, 0, 0.6].forEach((x, i) => o.bola([x, 0.25, 0.1], 0.17, { tono: [VERDE, BLANCO, FUEGO][i], brillo: 1, tam: 1.1 }, 1, true));
  return o.cerrar();
};

/** Mapas: un terreno con sus curvas de nivel y dos barras. */
const relieve: Hacer = (n, azar) => {
  const o = obra(n, azar);
  const alto = (x: number, z: number) => 1.25 * Math.exp(-((x + 0.45) ** 2 + (z + 0.1) ** 2) / 0.42) + 0.75 * Math.exp(-((x - 0.75) ** 2 + (z - 0.35) ** 2) / 0.3) + 0.1 * sin(x * 4) * cos(z * 3);
  for (let i = 0; i < 15; i++) {
    const z = -1.3 + (i / 14) * 2.6, medio = 1.55 * sqrt(1 - (z / 1.45) ** 2);
    for (let k = 0; k < 10; k++) {
      const x0 = -medio + (k / 10) * 2 * medio, h = alto(x0 + medio / 10, z);
      o.mas(medio / 5, () => { const x = x0 + azar() * (medio / 5); return [x, alto(x, z) - 0.7, z]; }, { tono: h > 0.8 ? FUEGO : h > 0.35 ? VERDE : AZUL, brillo: 0.95, tam: 0.75 });
    }
  }
  ([[-1.05, 0.75, 0.9], [0.2, 0.95, 0.6]] as const).forEach(([x, z, h]) => o.mas(0.8, () => [x + (azar() - 0.5) * 0.09, alto(x, z) - 0.7 + azar() * h, z + (azar() - 0.5) * 0.09], { tono: BLANCO, brillo: 1 }));
  return o.cerrar();
};

/** Data Lab: una nube de datos y su recta. */
const recta: Hacer = (n, azar) => {
  const o = obra(n, azar);
  o.linea([-1.4, -1.25, 0], [1.45, -1.25, 0], { tono: AZUL, brillo: 0.9 }, 0.9);
  o.linea([-1.4, -1.25, 0], [-1.4, 1.35, 0], { tono: AZUL, brillo: 0.9 }, 0.9);
  o.linea([-1.25, -0.95, 0], [1.35, 1.05, 0], { tono: FUEGO, brillo: 1 }, 1.5);
  for (let i = 0; i < 17; i++) {
    const x = -1.15 + (i / 16) * 2.4, y = -0.87 + (x + 1.15) * 0.77 + (azar() - 0.5) * 0.95;
    o.bola([x, y, (azar() - 0.5) * 0.5], 0.085, { tono: i % 4 ? VERDE : BLANCO, brillo: 1 }, 0.32, true);
  }
  return o.cerrar();
};

/** Notas: un libro abierto con sus renglones, inclinado hacia quien mira. */
const libro: Hacer = (n, azar) => {
  const o = obra(n, azar);
  /** Un punto de la hoja: u va del lomo (0) a la orilla (1) y v de abajo a arriba. */
  const en = (lado: number, u: number, v: number): V => [lado * u * 1.5, v * 0.92 - 0.1 + 0.16 * sin(u * PI * 0.9), 0.34 * sin(u * PI * 0.92) - v * 0.55];
  [-1, 1].forEach((lado) => {
    [-1, 1].forEach((v) => o.mas(2, () => en(lado, azar(), v), { tono: AZUL, brillo: 1 }));
    [0.97, 1].forEach((u) => o.mas(0.9, () => en(lado, u, azar() * 2 - 1), { tono: AZUL, brillo: 1 }));
    for (let i = 0; i < 5; i++) {
      const v = 0.62 - i * 0.31, largo = [0.88, 0.74, 0.88, 0.55, 0.8][i];
      const tono = i === (lado > 0 ? 1 : 3) ? FUEGO : i % 2 ? VERDE : BLANCO;
      o.mas(0.8, () => en(lado, 0.14 + azar() * (largo - 0.14), v), { tono, brillo: 0.95 });
    }
  });
  o.mas(1.1, () => en(1, 0, azar() * 2 - 1), { tono: BLANCO, brillo: 1 });
  return o.cerrar();
};

/** Juego del alto horno: el perfil, las capas de la carga, el fuego de abajo y el puente de los skips. */
const horno: Hacer = (n, azar) => {
  const o = obra(n, azar);
  const PERFIL = [[1.35, 0.4], [1.05, 0.4], [-0.25, 0.78], [-0.5, 0.78], [-0.9, 0.6], [-1.4, 0.6]];
  const radio = (y: number) => {
    const i = Math.max(1, PERFIL.findIndex(([h]) => y >= h)), [[y0, r0], [y1, r1]] = [PERFIL[i - 1], PERFIL[i]];
    return r0 + ((r1 - r0) * (y0 - y)) / (y0 - y1);
  };
  PERFIL.forEach(([y, r]) => o.aro([0, y, 0], r, 'y', { tono: AZUL, brillo: 1 }, r * 2.2));
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU;
    o.mas(1, () => { const y = -1.4 + azar() * 2.75; return [radio(y) * cos(a), y, radio(y) * sin(a)]; }, { tono: AZUL, brillo: 0.7, tam: 0.7 });
  }
  for (let i = 0; i < 6; i++) {
    const y = 0.95 - i * 0.26;
    o.mas(0.95, () => { const r = sqrt(azar()) * radio(y) * 0.82, a = azar() * TAU; return [r * cos(a), y, r * sin(a)]; }, { tono: i % 2 ? BLANCO : VERDE, brillo: 0.8, tam: 0.8 });
  }
  o.mas(3.4, () => { const r = sqrt(azar()) * 0.52, a = azar() * TAU; return [r * cos(a), -1.36 + azar() * 0.5, r * sin(a)]; }, { tono: FUEGO, brillo: 1, tam: 1.1 });
  [-0.1, 0.1].forEach((z) => o.linea([-1.6, -1.4, z], [-0.3, 1.5, z], { tono: BLANCO, brillo: 0.9 }, 0.55));
  o.mas(0.9, () => [0.6 + azar() * 0.9, -1.4 + azar() * 0.05, (azar() - 0.5) * 0.12], { tono: FUEGO, brillo: 1 });
  return o.cerrar();
};

/** Juego de la nave: el casco, las alas y el fuego de los motores. */
const nave: Hacer = (n, azar) => {
  const o = obra(n, azar);
  const casco = (u: number) => 0.33 * sin(PI * Math.min(1, 0.12 + u * 0.62));      // u va de la punta (0) a la cola (1)
  o.mas(5, () => { const u = azar(), a = azar() * TAU; return [casco(u) * cos(a), 1.5 - u * 2.3, casco(u) * sin(a) * 0.8]; }, { tono: AZUL, brillo: 0.9 });
  [-1, 1].forEach((lado) => {
    const ala: V[] = [[lado * 0.24, 0.35, 0], [lado * 1.32, -0.85, 0], [lado * 1.32, -1.05, 0], [lado * 0.3, -0.72, 0]];
    ala.forEach((p, i) => o.linea(p, ala[(i + 1) % 4], { tono: VERDE, brillo: 1 }, 1));
    o.mas(1.4, () => { const u = azar(), v = azar(); return [lado * (0.26 + u * 1.04), 0.3 - u * 1.15 - v * (0.98 - u * 0.8), 0]; }, { tono: VERDE, brillo: 0.55, tam: 0.6 });
    o.linea([lado * 1.32, -0.45, 0], [lado * 1.32, -1.2, 0], { tono: BLANCO, brillo: 1 }, 0.8);
  });
  o.bola([0, 0.55, 0.2], 0.15, { tono: BLANCO, brillo: 1 }, 0.8, true);
  o.mas(2, () => { const u = azar(), a = azar() * TAU, r = 0.2 * (1 - u) * sqrt(azar()); return [r * cos(a), -0.85 - u * 0.65, r * sin(a)]; }, { tono: FUEGO, brillo: 1 });
  return o.cerrar();
};

/** Juego de los habitantes: el globo, un recuadro y la gente de adentro, en torres de luz. */
const mundo: Hacer = (n, azar) => {
  const o = obra(n, azar);
  const R = 1.36;
  const en = (lon: number, lat: number, r = R): V => [r * cos(lat) * sin(lon), r * sin(lat), r * cos(lat) * cos(lon)];
  [-0.95, -0.48, 0, 0.48, 0.95].forEach((lat) => o.mas(2.6 * cos(lat), () => en(azar() * TAU, lat), { tono: AZUL, brillo: 0.75, tam: 0.7 }));
  for (let k = 0; k < 5; k++) o.mas(1.7, () => en((k * PI) / 5, azar() * TAU), { tono: AZUL, brillo: 0.75, tam: 0.7 });
  // el recuadro va del lado que mira la miniatura
  const [oeste, este, sur, norte] = [-0.98, 0.08, -0.02, 0.86];
  [sur, norte].forEach((lat) => o.mas(1.5, () => en(oeste + azar() * (este - oeste), lat, R + 0.03), { tono: BLANCO, brillo: 1, tam: 1 }));
  [oeste, este].forEach((lon) => o.mas(1.5, () => en(lon, sur + azar() * (norte - sur), R + 0.03), { tono: BLANCO, brillo: 1, tam: 1 }));
  ([[-0.68, 0.56, 0.42], [-0.32, 0.3, 0.62], [-0.72, 0.2, 0.2], [-0.16, 0.62, 0.25]] as const)
    .forEach(([lon, lat, alto]) => o.mas(0.5 + alto * 2.2, () => en(lon + (azar() - 0.5) * 0.09, lat + (azar() - 0.5) * 0.09, R + azar() * alto), { tono: FUEGO, brillo: 1 }));
  return o.cerrar();
};

/** Quién soy: una persona con casco de obra. */
const persona: Hacer = (n, azar) => {
  const o = obra(n, azar);
  o.bola([0, 0.42, 0], 0.48, { tono: BLANCO, brillo: 0.85, tam: 0.75 }, 2.6);
  // el casco: media esfera, el ala y la visera
  o.mas(2.6, () => { const a = azar() * TAU, z = azar(); const s = sqrt(1 - z * z); return [0.6 * s * cos(a), 0.62 + 0.55 * z, 0.6 * s * sin(a)]; }, { tono: FUEGO, brillo: 1 });
  o.aro([0, 0.62, 0.06], 0.72, 'y', { tono: FUEGO, brillo: 1 }, 1.6);
  // los hombros
  o.mas(4.4, () => { const a = azar() * TAU, u = azar(); return [(0.24 + 0.92 * sqrt(u)) * cos(a), -0.22 - u * u * 1.1, (0.2 + 0.4 * sqrt(u)) * sin(a)]; }, { tono: AZUL, brillo: 0.9 });
  o.mas(1.1, () => { const a = azar() * TAU; return [1.16 * cos(a), -1.32, 0.6 * sin(a)]; }, { tono: VERDE, brillo: 1 });
  return o.cerrar();
};

/** Currículum: la hoja con la foto y los renglones. */
const hoja: Hacer = (n, azar) => {
  const o = obra(n, azar);
  o.caja([0, 0, 0], 2.05, 2.8, 0.1, { tono: AZUL, brillo: 1 }, 0.62);
  o.bola([-0.55, 0.82, 0.08], 0.29, { tono: FUEGO, brillo: 1 }, 1.4, true);
  ([[0.02, 0.98, 0.75, BLANCO], [0.02, 0.7, 0.5, VERDE], [-0.82, 0.18, 1.62, VERDE], [-0.82, -0.14, 1.3, VERDE], [-0.82, -0.62, 1.62, BLANCO], [-0.82, -0.94, 1.05, BLANCO]] as const)
    .forEach(([x, y, largo, tono]) => o.linea([x, y, 0.08], [x + largo, y, 0.08], { tono, brillo: 1 }, 0.95));
  return o.cerrar();
};

export const MINIATURAS = { sistema, aplicacion, pasos, mensaje, relieve, recta, libro, horno, nave, mundo, persona, hoja };
export type FiguraIndice = keyof typeof MINIATURAS;
