// Del archivo a la escena: los puntos del relieve, de qué municipio es cada uno y los límites.
// Cada país trae su escala, para que todos queden de un tamaño parecido; el norte es hacia -z. Los
// archivos los escribe _tools/mapas/territorio.py.
import type { Idioma } from '../rutas';

/** Una rejilla en panal: cada fila impar va corrida media celda. */
export type Puntos = {
  x: number;
  z: number;
  paso: number;
  columnas: number;
  filas: number;
  /** Altura en metros = base + byte * metros. */
  base: number;
  metros: number;
  /** Tramos seguidos: cuántas celdas y de qué municipio (0 es vacío, 1 el primero de la lista). */
  de: number[];
  alturas: string;
};
/** Cada límite una vez: los dos vecinos (-1 es el mar u otra región) y la línea en saltos enteros. */
export type Limites = { escala: number; arcos: number[][] };
/** Sus municipios son los que van de `desde` a `hasta`, sin incluir el último. `en` es el nombre en inglés,
 *  si cambia; `otro`, el que tuvo en castellano, y `grupo`, la comunidad autónoma de las provincias de España. */
export type Region = { codigo: string; nombre: string; en?: string; otro?: string; grupo?: string; grupoEn?: string; desde: number; hasta: number };
export type Territorio = {
  /** Kilómetros por unidad del mapa y cuántas veces se exagera la altura al ver el país entero. */
  km: number;
  veces: number;
  puntos: Puntos;
  limites: Limites;
  /** Las cajas de lo que va fuera de su sitio, como Canarias o Alaska: oeste, sur, este y norte. */
  recuadros: [number, number, number, number][];
  /** `en` trae los pocos nombres que cambian en inglés, por su número. `otros`, con qué más se busca cada uno:
   *  su ciudad o el nombre que tuvo antes, separados por una barra. */
  municipios: { codigo: string[]; nombre: string[]; en?: Record<number, string>; otros?: string[]; x: number[]; z: number[] };
  regiones: Region[];
};
/** El mismo territorio con los nombres en el idioma de la página. */
export function enIdioma(t: Territorio, lang: Idioma): Territorio {
  const { en } = t.municipios;
  if (lang === 'es' || (!en && t.regiones.every((r) => !r.en && !r.grupoEn))) return t;
  return {
    ...t,
    municipios: { ...t.municipios, nombre: en ? t.municipios.nombre.map((n, i) => en[i] ?? n) : t.municipios.nombre },
    regiones: t.regiones.map((r) => ({ ...r, nombre: r.en ?? r.nombre, grupo: r.grupoEn ?? r.grupo })),
  };
}
/** Los nombres de los municipios, con su región cuando en el país hay otro que se llama igual: "Capital, Salta". */
export function sinRepetir({ municipios: { nombre }, regiones }: Territorio): string[] {
  const veces = new Map<string, number>();
  nombre.forEach((n) => veces.set(n, (veces.get(n) ?? 0) + 1));
  return regiones.flatMap((r) => nombre.slice(r.desde, r.hasta).map((n) => (veces.get(n)! > 1 ? `${n}, ${r.nombre}` : n)));
}
/** Una región con sus propios puntos. Sus municipios se cuentan desde el primero de ella. */
export type Detalle = { puntos: Puntos; limites: Limites };

const FILA = Math.sqrt(3) / 2;
/** De dónde viene la luz que da relieve: del noroeste, como en los mapas de siempre. */
const LUZ = [-0.62, 0.66, -0.42] as const;

export class Rejilla {
  /** Dueño de cada celda, ya contado desde el primer municipio del país; -1 si está vacía. */
  readonly de: Int16Array;
  readonly metros: Float32Array;
  readonly n: number;
  readonly minimo: number;
  readonly maximo: number;

  constructor(readonly p: Puntos, readonly primero = 0) {
    const total = p.columnas * p.filas;
    this.de = new Int16Array(total);
    this.metros = new Float32Array(total);
    const bytes = atob(p.alturas);
    let celda = 0;
    let k = 0;
    let menor = Infinity;
    let mayor = -Infinity;
    for (let i = 0; i < p.de.length; i += 2) {
      const dueno = p.de[i + 1] - 1;
      for (let j = 0; j < p.de[i]; j++, celda++) {
        this.de[celda] = dueno < 0 ? -1 : dueno + primero;
        if (dueno < 0) continue;
        const m = p.base + bytes.charCodeAt(k++) * p.metros;
        this.metros[celda] = m;
        menor = Math.min(menor, m);
        mayor = Math.max(mayor, m);
      }
    }
    this.n = k;
    this.minimo = menor;
    this.maximo = mayor;
  }

  /** La celda que cae en ese punto, aunque esté vacía; -1 fuera de la rejilla. */
  celda(x: number, z: number): number {
    const { p } = this;
    const f = Math.round((z - p.z) / (p.paso * FILA));
    if (f < 0 || f >= p.filas) return -1;
    const c = Math.round((x - p.x) / p.paso - (f % 2) / 2);
    return c < 0 || c >= p.columnas ? -1 : f * p.columnas + c;
  }

  centro(celda: number): [number, number] {
    const { p } = this;
    const f = Math.floor(celda / p.columnas);
    return [p.x + ((celda % p.columnas) + (f % 2) / 2) * p.paso, p.z + f * p.paso * FILA];
  }

  /** La celda ocupada más cercana, sin alejarse más de dos. */
  ocupada(x: number, z: number): number {
    const aqui = this.celda(x, z);
    if (aqui >= 0 && this.de[aqui] >= 0) return aqui;
    let mejor = -1;
    let menor = Infinity;
    for (let f = -2; f <= 2; f++) {
      for (let c = -2; c <= 2; c++) {
        const otra = this.celda(x + c * this.p.paso, z + f * this.p.paso * FILA);
        if (otra < 0 || this.de[otra] < 0) continue;
        const [ox, oz] = this.centro(otra);
        const d = (ox - x) ** 2 + (oz - z) ** 2;
        if (d < menor) { menor = d; mejor = otra; }
      }
    }
    return mejor;
  }

  /** Metros sobre el mar en ese punto. */
  altura(x: number, z: number): number {
    const c = this.ocupada(x, z);
    return c < 0 ? this.minimo : this.metros[c];
  }

  /** Lo que necesita la tarjeta gráfica: posición (la altura, en metros), dueño y cuánta luz le cae. */
  puntos(exageracion: number) {
    const { p, de, metros, n } = this;
    const posicion = new Float32Array(n * 3);
    const dueno = new Float32Array(n);
    const luz = new Float32Array(n);
    const plano = LUZ[1];
    let k = 0;
    for (let celda = 0; celda < de.length; celda++) {
      if (de[celda] < 0) continue;
      const [x, z] = this.centro(celda);
      const m = metros[celda];
      posicion.set([x, m, z], k * 3);
      dueno[k] = de[celda];
      const en = (dx: number, dz: number) => {
        const otra = this.celda(x + dx * p.paso, z + dz * p.paso * FILA);
        return otra < 0 || de[otra] < 0 ? m : metros[otra];
      };
      const haciaElEste = ((en(1, 0) - en(-1, 0)) * exageracion) / (2 * p.paso);
      const haciaElSur = ((en(0.5, 1) + en(-0.5, 1) - en(0.5, -1) - en(-0.5, -1)) * exageracion) / (4 * p.paso * FILA);
      const largo = Math.hypot(haciaElEste, 1, haciaElSur);
      luz[k] = (-haciaElEste * LUZ[0] + LUZ[1] - haciaElSur * LUZ[2]) / largo / plano;
      k++;
    }
    return { posicion, dueno, luz };
  }
}

/** Una línea por límite, como segmentos sueltos: x, metros, z, x, metros, z… Los tramos largos se parten
 *  para que sigan el terreno: rectos, pasarían por debajo de una montaña o por encima de un valle. */
export function trazos({ escala, arcos }: Limites, rejilla: Rejilla, cuales: (a: number, b: number) => boolean = () => true): number[] {
  const salida: number[] = [];
  for (const arco of arcos) {
    if (!cuales(arco[0], arco[1])) continue;
    let x = arco[2] / escala;
    let z = arco[3] / escala;
    let antes: [number, number, number] = [x, rejilla.altura(x, z), z];
    for (let i = 4; i < arco.length; i += 2) {
      const dx = arco[i] / escala;
      const dz = arco[i + 1] / escala;
      const partes = Math.max(1, Math.ceil(Math.hypot(dx, dz) / (rejilla.p.paso * 1.5)));
      for (let k = 1; k <= partes; k++) {
        const [px, pz] = [x + (dx * k) / partes, z + (dz * k) / partes];
        const punto: [number, number, number] = [px, rejilla.altura(px, pz), pz];
        salida.push(...antes, ...punto);
        antes = punto;
      }
      x += dx;
      z += dz;
    }
  }
  return salida;
}
