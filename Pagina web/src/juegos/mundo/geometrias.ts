// Con qué se arma la escena: los puntos del terreno, las líneas, el borde del recuadro y las luces de la gente.
// Aquí solo se calculan números; escena.ts los manda a la tarjeta gráfica.
import { altura, areaDeFila, KM, porCelda, type Caja, type Detalle, type Linea, type Mundo } from './datos';
import { enVuelta, porLuz, type Recuadro } from './recuadros';

const RAD = Math.PI / 180;
export const RADIO = 6371;                          // km
/** Un punto de la esfera de radio 1; el meridiano 0 mira hacia +Z. */
export function direccion(lon: number, lat: number, v: Float32Array | number[] = [0, 0, 0], i = 0) {
  const o = lon * RAD, a = lat * RAD, c = Math.cos(a);
  v[i] = c * Math.sin(o);
  v[i + 1] = Math.sin(a);
  v[i + 2] = c * Math.cos(o);
  return v;
}
/** Cuánto se exagera la altura para que el relieve se note, según el lado de lo que se mira en km. */
export const exagerar = (km: number) => Math.min(26, 11 * (km / 450) ** 0.36);

export type Puntos = { n: number; sitio: Float32Array; geo: Float32Array; alto: Float32Array; luz: Float32Array; gente: Float32Array };
const vacios = (n: number): Puntos => ({ n, sitio: new Float32Array(3 * n), geo: new Float32Array(2 * n), alto: new Float32Array(n), luz: new Float32Array(n), gente: new Float32Array(n) });

type Alturas = (lon: number, lat: number) => number;
const LUZ = [-0.62, 0.66, 0.42];                    // de dónde llega: oeste, arriba y norte, como en los mapas
/** Sombra del relieve. `grados` es a qué distancia se miran los vecinos y `aumento`, cuánto se exagera la pendiente. */
function sombra(h: Alturas, lon: number, lat: number, grados: number, aumento: number) {
  const metros = 2 * grados * KM * 1000 / aumento;
  const enLon = grados / Math.max(0.05, Math.cos(lat * RAD));
  const dx = (h(lon + enLon, lat) - h(lon - enLon, lat)) / metros;
  const dy = (h(lon, lat + grados) - h(lon, lat - grados)) / metros;
  return (-dx * LUZ[0] + LUZ[1] - dy * LUZ[2]) / Math.sqrt(1 + dx * dx + dy * dy) / LUZ[1];
}
/** Habitantes por km², de 0 a 1: mil por kilómetro cuadrado ya es 0.75. */
const enEscala = (densidad: number) => Math.min(1, Math.log10(1 + densidad) / 4);

/** Los puntos del globo. */
export function puntosDelGlobo(m: Mundo): Puntos {
  const { lon, lat, alto } = m.puntos;
  const p = vacios(lon.length);
  const h: Alturas = (x, y) => altura(m, x, y);
  const columnas = Math.sqrt(m.tierra.length * 2);
  for (let k = 0; k < lon.length; k++) {
    direccion(lon[k], lat[k], p.sitio, 3 * k);
    p.geo[2 * k] = lon[k];
    p.geo[2 * k + 1] = lat[k];
    p.alto[k] = alto[k];
    p.luz[k] = sombra(h, lon[k], lat[k], 0.3, 22);
    const f = Math.floor((90 - lat[k]) * 2), celda = f * columnas + (Math.floor((lon[k] + 180) * 2) % columnas);
    let gente = 0;
    for (let j = m.celdas.desde[celda]; j < m.celdas.desde[celda + 1]; j++) gente += m.celdas.personas[j];
    p.gente[k] = enEscala(gente / areaDeFila(f));
  }
  return p;
}

/** La altura en cualquier lugar del detalle, entre las cuatro celdas vecinas. */
export function alturaDe(m: Mundo, d: Detalle | null): Alturas {
  if (!d?.alto) return (lon, lat) => altura(m, lon, lat);
  const { alto, columnas, filas, porGrado: g } = d;
  const norte = d.caja.sur + d.caja.alto;
  return (lon, lat) => {
    const x = ((lon - d.caja.oeste + 720) % 360) * g - 0.5, y = (norte - lat) * g - 0.5;
    const c = Math.min(columnas - 2, Math.max(0, Math.floor(x > 359 * g ? 0 : x))), f = Math.min(filas - 2, Math.max(0, Math.floor(y)));
    const fx = Math.min(1, Math.max(0, x - c)), fy = Math.min(1, Math.max(0, y - f)), i = f * columnas + c;
    return (alto[i] * (1 - fx) + alto[i + 1] * fx) * (1 - fy) + (alto[i + columnas] * (1 - fx) + alto[i + columnas + 1] * fx) * fy;
  };
}

/** Los puntos finos de cerca, en panal y separados `paso` km. */
export function puntosDelDetalle(m: Mundo, d: Detalle, paso: number): Puntos {
  const { caja: c, columnas, filas, porGrado: g, hay, gente } = d;
  const h = alturaDe(m, d);
  const enLat = paso * 0.866 / KM, renglones = Math.floor(c.alto / enLat), medio = c.oeste + c.ancho / 2;
  const p = vacios(Math.ceil(renglones * (c.ancho * KM / paso + 2)));
  let k = 0;
  for (let r = 0; r < renglones; r++) {
    const lat = c.sur + c.alto - (r + 0.5) * enLat;
    const enLon = paso / (KM * Math.cos(lat * RAD));
    const f = Math.min(filas - 1, Math.floor((c.sur + c.alto - lat) * g));
    const lados = Math.floor(c.ancho / 2 / enLon);
    const area = (KM / g) ** 2 * Math.cos(lat * RAD);
    for (let j = -lados; j <= lados && k < p.n; j++) {
      const lon = medio + (j + 0.5 * (r % 2)) * enLon;
      const celda = f * columnas + Math.floor((lon - c.oeste) * g);
      if (lon >= c.oeste + c.ancho || !hay[celda]) continue;
      direccion(lon, lat, p.sitio, 3 * k);
      p.geo[2 * k] = enVuelta(lon);
      p.geo[2 * k + 1] = lat;
      p.alto[k] = h(lon, lat);
      p.luz[k] = sombra(h, lon, lat, Math.max(0.7 / g, paso / KM), 9 + paso * 0.7);
      p.gente[k++] = enEscala(gente[celda] / area);
    }
  }
  p.n = k;
  return p;
}

export type Tramos = { sitio: Float32Array; geo: Float32Array; alto: Float32Array };
/** Las líneas partidas en tramos de dos puntos. Con `caja`, solo los que tocan esa zona. */
export function tramos(m: Mundo, lineas: Linea[], d: Detalle | null = null): Tramos {
  const h = alturaDe(m, d), c = d?.caja;
  const cerca = (lon: number, lat: number) => !c || (lat >= c.sur && lat <= c.sur + c.alto && (lon - c.oeste + 720) % 360 <= c.ancho);
  const sitio: number[] = [], geo: number[] = [], alto: number[] = [];
  const poner = (lon: number, lat: number) => {
    sitio.push(...(direccion(lon, lat) as number[]));
    geo.push(lon, lat);
    alto.push(h(lon, lat));
  };
  for (const l of lineas) for (let i = 0; i + 3 < l.length; i += 2) {
    if (!cerca(l[i], l[i + 1]) && !cerca(l[i + 2], l[i + 3])) continue;
    poner(l[i], l[i + 1]);
    poner(l[i + 2], l[i + 3]);
  }
  return { sitio: new Float32Array(sitio), geo: new Float32Array(geo), alto: new Float32Array(alto) };
}

export type Borde = { n: number; sitio: Float32Array; alto: Float32Array; piso: number };
/** La orilla del recuadro, en el sentido del reloj desde la esquina noroeste, y la altura media de adentro. */
export function borde(m: Mundo, caja: Caja, d: Detalle | null, porLado = 60): Borde {
  const h = alturaDe(m, d), n = 4 * porLado + 1;
  const b: Borde = { n, sitio: new Float32Array(3 * n), alto: new Float32Array(n), piso: 0 };
  const norte = caja.sur + caja.alto, este = caja.oeste + caja.ancho;
  for (let i = 0; i < n; i++) {
    const lado = Math.floor(i / porLado) % 4, t = (i % porLado) / porLado;
    const lon = lado === 0 ? caja.oeste + t * caja.ancho : lado === 1 ? este : lado === 2 ? este - t * caja.ancho : caja.oeste;
    const lat = lado === 0 ? norte : lado === 1 ? norte - t * caja.alto : lado === 2 ? caja.sur : caja.sur + t * caja.alto;
    direccion(lon, lat, b.sitio, 3 * i);
    b.alto[i] = Math.max(0, h(lon, lat));
  }
  for (let i = 0; i < 12; i++) for (let j = 0; j < 12; j++) b.piso += h(caja.oeste + (i + 0.5) / 12 * caja.ancho, caja.sur + (j + 0.5) / 12 * caja.alto) / 144;
  return b;
}

export type Luces = {
  n: number;
  /** Personas por luz. */
  cada: number;
  sitio: Float32Array; alto: Float32Array; sube: Float32Array; azar: Float32Array;
  /** En qué segundo sale cada una, y cuánto dura la caída de todas. */
  sale: Float32Array; dura: number;
  /** De qué alto quedan las torres cerca de un lugar, en radios de la Tierra, y la más alta de todas. */
  torre: (lon: number, lat: number) => number;
  mayor: number;
};
type Celda = { lon: number; lat: number; ancho: number; alto: number; gente: number };

/** Reparte `n` luces entre las celdas según su gente y las apila en torres, una por bloque. `bloque` es lo que mide, en grados de longitud y latitud. */
function apilar(celdas: Celda[], n: number, cada: number, h: Alturas, o: { sube: number; tope: number; dura: number; bloque: [number, number] }): Luces {
  const total = celdas.reduce((s, c) => s + c.gente, 0) || 1;
  const l = { sitio: new Float32Array(3 * n), alto: new Float32Array(n), sube: new Float32Array(n), azar: new Float32Array(n), sale: new Float32Array(n) };
  const torres = new Map<string, { lon: number; lat: number; luces: number[]; piso: number }>();
  let falta = 0.5, k = 0;
  for (const c of celdas) {
    falta += c.gente / total * n;
    for (; falta >= 1 && k < n; falta--, k++) {
      const clave = `${Math.floor((c.lon + 180) / o.bloque[0])}_${Math.floor((c.lat + 90) / o.bloque[1])}`;
      let t = torres.get(clave);
      if (!t) torres.set(clave, t = { lon: 0, lat: 0, luces: [], piso: 0 });
      t.luces.push(k);
      t.lon += c.lon;
      t.lat += c.lat;
      const lon = c.lon + (Math.random() - 0.5) * c.ancho, lat = c.lat + (Math.random() - 0.5) * c.alto;
      direccion(lon, lat, l.sitio, 3 * k);
      l.alto[k] = Math.max(0, h(lon, lat));
      l.azar[k] = Math.random();
    }
  }
  const pisos = (luces: number) => Math.ceil(luces / 4);  // cuatro luces por piso
  let masAlta = 1;
  torres.forEach((t) => { masAlta = Math.max(masAlta, pisos(t.luces.length)); });
  const piso = Math.min(o.sube, o.tope / masAlta);
  torres.forEach((t) => {
    t.piso = pisos(t.luces.length) * piso;
    t.lon /= t.luces.length;                         // el medio de su gente
    t.lat /= t.luces.length;
    // toda la torre parte de la misma altura: si no, en la montaña saldría torcida
    const suelo = t.luces.reduce((s, i) => s + l.alto[i], 0) / t.luces.length;
    t.luces.forEach((i, j) => { l.sube[i] = Math.floor(j / 4) * piso; if (t.luces.length > 4) l.alto[i] = suelo; });
  });
  // salen sin orden; de a pocas al principio, muchas en la mitad y de a pocas al final
  const orden = Array.from({ length: k }, (_, i) => i);
  for (let i = k - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [orden[i], orden[j]] = [orden[j], orden[i]]; }
  // en una torre, las de abajo tienen que llegar primero
  const turno = new Float32Array(k);
  orden.forEach((i, t) => { turno[i] = o.dura * (0.5 - Math.sin(Math.asin(1 - 2 * (t + 0.5) / k) / 3)); });
  torres.forEach((t) => { const suyos = t.luces.map((i) => turno[i]).sort((a, b) => a - b); t.luces.forEach((i, j) => { l.sale[i] = suyos[j]; }); });
  // la gente de una ciudad puede quedar repartida entre su bloque y el de al lado
  const enLon = Math.max(0.4, 1.05 * o.bloque[0]), enLat = Math.max(0.3, 1.05 * o.bloque[1]);
  return {
    ...l, n: k, cada, dura: o.dura, mayor: masAlta * piso,
    torre: (lon, lat) => { let mas = 0; torres.forEach((t) => { if (Math.abs(t.lat - lat) < enLat && Math.abs(enVuelta(t.lon - lon)) < enLon) mas = Math.max(mas, t.piso); }); return mas; },
  };
}

/** La gente de un recuadro. `tope` es cuántas luces aguanta el equipo. */
export function lucesDe(m: Mundo, r: Recuadro, d: Detalle | null, tope: number, dura: number): Luces {
  const { caja, cuenta } = r;
  const cada = porLuz(cuenta.gente, tope);
  const celdas: Celda[] = [];
  let g = 2;
  if (d) {
    g = d.porGrado;
    const c0 = Math.round(((caja.oeste - d.caja.oeste + 720) % 360) * g), f0 = Math.round((d.caja.sur + d.caja.alto - caja.sur - caja.alto) * g);
    for (let f = 0; f < caja.alto * g; f++) for (let c = 0; c < caja.ancho * g; c++) {
      const gente = d.gente[(f0 + f) * d.columnas + c0 + c];
      if (gente > 0) celdas.push({ lon: caja.oeste + (c + 0.5) / g, lat: caja.sur + caja.alto - (f + 0.5) / g, ancho: 1 / g, alto: 1 / g, gente });
    }
  } else {
    porCelda(caja, (celda, f, c) => {
      let gente = 0;
      for (let j = m.celdas.desde[celda]; j < m.celdas.desde[celda + 1]; j++) gente += m.celdas.personas[j];
      if (gente > 0) celdas.push({ lon: -180 + (c + 0.5) / 2, lat: 90 - (f + 0.5) / 2, ancho: 0.5, alto: 0.5, gente });
    });
  }
  const lado = r.km / RADIO;
  // los bloques son de más o menos un sesentavo del recuadro, en celdas completas
  const junta = (grados: number) => Math.max(1, Math.round(grados * g / 60)) / g;
  return apilar(celdas, Math.max(1, Math.round(cuenta.gente / cada)), cada, alturaDe(m, d), {
    sube: lado / 170, tope: lado * 0.34, dura, bloque: [junta(caja.ancho), junta(caja.alto)],
  });
}

/** El mundo entero: una luz por cada millón de personas, en torres de un grado. */
export function lucesDelMundo(m: Mundo, cada = 1e6): Luces {
  const celdas: Celda[] = [], columnas = Math.sqrt(m.tierra.length * 2);
  for (let celda = 0; celda < m.tierra.length; celda++) {
    let gente = 0;
    for (let j = m.celdas.desde[celda]; j < m.celdas.desde[celda + 1]; j++) gente += m.celdas.personas[j];
    if (gente > 0) celdas.push({ lon: -180 + (celda % columnas + 0.5) / 2, lat: 90 - (Math.floor(celda / columnas) + 0.5) / 2, ancho: 0.5, alto: 0.5, gente });
  }
  return apilar(celdas, Math.round(m.gente / cada), cada, (lon, lat) => altura(m, lon, lat), {
    sube: 0.0052, tope: 0.09, dura: 2.4, bloque: [1, 1],
  });
}
