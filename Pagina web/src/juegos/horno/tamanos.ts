// Qué tamaños trae cada materia prima. Cada granulometría es de una planta, un lote o un ensayo
// publicado; `de` dice cuál (las fuentes completas están en fuentes.ts).
import type { MaterialId, Receta } from './balance';
import type { IdFuente } from './fuentes';

/**
 * Lo que se queda entre dos tamices: tamaños en mm y % del peso. `abierta` es la fracción más
 * gruesa cuando la fuente no dice hasta dónde llega: ahí `a` solo sirve para dibujarla.
 */
export type Fraccion = { de: number; a: number; pct: number; abierta?: true };
type Texto = { es: string; en: string };
export type Tamano = {
  /** De la más gruesa a la más fina. */
  fracciones: Fraccion[];
  /** La malla con la que se cuenta lo menudo. */
  corte?: number;
  /** El promedio publicado; `null` si con estos datos no se puede sacar uno serio. */
  media?: number | null;
  /** Solo se conoce entre qué tamaños va, no cuánto pesa cada uno. */
  soloFranja?: true;
  porque: Texto;
  de: IdFuente;
};

export const TAMANOS: Record<MaterialId, Tamano> = {
  coque: {
    // los totales de más de 40 y de menos de 25 mm están en el texto; el reparto se leyó de la figura 3
    fracciones: [{ de: 80, a: 100, pct: 11, abierta: true }, { de: 60, a: 80, pct: 25.1 }, { de: 40, a: 60, pct: 49.6 }, { de: 25, a: 40, pct: 9.8 }, { de: 0, a: 25, pct: 4.5 }],
    corte: 25, media: 54.9, de: 'niu',
    porque: {
      es: 'Debajo de la zona cohesiva es lo único que sigue sólido: sostiene la carga y deja pasar el gas y el arrabio. En un horno chino que pararon para repararlo entraba de 55 mm en promedio, y el que hallaron en el crisol medía entre 26 y 31.',
      en: 'Below the cohesive zone it is the only thing still solid: it holds up the burden and lets gas and iron through. In a Chinese furnace that was shut down for repairs it went in at 55 mm on average, and the pieces found in the hearth measured 26 to 31.',
    },
  },
  sinter: {
    fracciones: [{ de: 40, a: 50, pct: 3.3 }, { de: 20, a: 40, pct: 17.1 }, { de: 10, a: 20, pct: 40.7 }, { de: 5, a: 10, pct: 38.9 }],
    corte: 10, de: 'hadi',
    porque: {
      es: 'Es el promedio de un año en la planta de IJmuiden, en Países Bajos. Lo que sale de menos de 5 mm se devuelve a la máquina de sínter, porque lo menudo se mete en los huecos y ahoga el gas.',
      en: 'This is a one-year average at the IJmuiden plant in the Netherlands. Anything under 5 mm goes back to the sinter strand, because the small stuff fills the gaps and chokes the gas.',
    },
  },
  mineral: {
    fracciones: [{ de: 40, a: 50, pct: 5.97 }, { de: 31.5, a: 40, pct: 19.09 }, { de: 25, a: 31.5, pct: 21.32 }, { de: 20, a: 25, pct: 16.14 }, { de: 10, a: 20, pct: 28.04 }, { de: 5, a: 10, pct: 9.44 }],
    corte: 10, de: 'hadi',
    porque: {
      es: 'Mientras más parejo es el tamaño, más espacio le queda al gas. Una siderúrgica de Brasil cambió los trozos de 6 a 60 mm por otros de 8 a 45, y eso le ayudó a subir el carbón inyectado de unos 150 a 180 kg por tonelada.',
      en: 'The more even the size, the more room is left for the gas. A steelmaker in Brazil swapped lumps of 6 to 60 mm for lumps of 8 to 45, and that helped it raise coal injection from about 150 to 180 kg per tonne.',
    },
  },
  pellets: {
    fracciones: [{ de: 16, a: 20, pct: 3.4 }, { de: 12.7, a: 16, pct: 19 }, { de: 10, a: 12.7, pct: 70.1 }, { de: 8, a: 10, pct: 4.7 }, { de: 0, a: 8, pct: 2.8 }],
    corte: 8, de: 'iljana',
    porque: {
      es: 'Se hacen casi del mismo tamaño a propósito. Uno grande aguanta más peso, pero el gas tarda en llegarle al centro: en laboratorio, los de 8 a 10 mm soltaron el 62\u00a0% de su oxígeno y los de 16 a 20, el 51\u00a0%.',
      en: 'They are made nearly the same size on purpose. A big one bears more load, but the gas takes longer to reach its center: in the lab, those of 8 to 10 mm gave up 62% of their oxygen and those of 16 to 20, 51%.',
    },
  },
  oolitico: {
    // triturado salía 17 % de 0 a 10 mm, 10 % de 10 a 25 y 73 % de 25 a 100: aquí va sin lo primero
    fracciones: [{ de: 25, a: 100, pct: 88 }, { de: 10, a: 25, pct: 12 }],
    corte: 25, media: null, de: 'coche',
    porque: {
      es: 'Las cifras son de un mineral parecido de Kahlenberg, Alemania, porque no encontré publicadas las de Paz de Río. Al triturarlo, el 17\u00a0% quedó de menos de 10 mm. Eso no se carga, porque el gas se lo lleva: se aprovecha en el sínter.',
      en: 'The figures are for a similar ore from Kahlenberg, Germany, because I found none published for Paz de Río. When it was crushed, 17% came out under 10 mm. That part is not charged, because the gas would carry it off: it is used for sinter.',
    },
  },
  caliza: {
    fracciones: [{ de: 63.5, a: 76, pct: 12.4, abierta: true }, { de: 50.8, a: 63.5, pct: 41.4 }, { de: 38.1, a: 50.8, pct: 37.1 }, { de: 25.4, a: 38.1, pct: 6.5 }, { de: 0, a: 25.4, pct: 2.6 }],
    corte: 25.4, de: 'kokal',
    porque: {
      es: 'Algunas calizas revientan con el calor, y ese polvo le cierra el paso al gas. Por eso se escoge una que aguante y se le quitan los finos antes de cargarla.',
      en: 'Some limestones burst in the heat, and that dust closes the way for the gas. So a stone that holds up is chosen, and its fines are screened out before charging.',
    },
  },
  dolomita: {
    fracciones: [{ de: 50.8, a: 63.5, pct: 11.3, abierta: true }, { de: 38.1, a: 50.8, pct: 38.2 }, { de: 25.4, a: 38.1, pct: 35.7 }, { de: 19.1, a: 25.4, pct: 12.8 }, { de: 0, a: 19.1, pct: 2 }],
    corte: 25.4, de: 'kokal',
    porque: {
      es: 'Se golpea en cada tolva y en cada descarga, y el polvo que suelta estorba al gas. Esta es más chica que la caliza: la mitad pasa por una malla de 38 mm.',
      en: 'It takes a knock at every bin and every discharge, and the dust it sheds gets in the way of the gas. This one is smaller than the limestone: half of it passes a 38 mm mesh.',
    },
  },
  cuarcita: {
    fracciones: [{ de: 10, a: 150, pct: 100 }],
    media: null, soloFranja: true, de: 'bis',
    porque: {
      es: 'La norma india para altos hornos pide piedra dura, de 10 a 150 mm, que no se desmorone a 1300 °C. Aquí se ve solo esa franja: no encontré publicado cuánto pesa cada tamaño.',
      en: 'The Indian standard for blast furnaces asks for hard stone of 10 to 150 mm that does not crumble at 1300 °C. Only that range is shown here: I found no published weight for each size.',
    },
  },
};

const promedio = (f: Fraccion[]) => f.reduce((s, x) => s + (x.pct * (x.de + x.a)) / 200, 0);
/** La fracción que más pesa. */
export const principal = (m: MaterialId) => TAMANOS[m].fracciones.reduce((a, b) => (b.pct > a.pct ? b : a));
/** Tamaño medio en mm: el publicado o el que sale de la tabla. */
export const mediaDe = (m: MaterialId): number | null => {
  const { media, fracciones } = TAMANOS[m];
  return media === undefined ? promedio(fracciones) : media;
};
/** El tamaño que se usa para dibujarlo en la planta. */
export const paraDibujar = (m: MaterialId) => mediaDe(m) ?? Math.sqrt(principal(m).de * principal(m).a);

/** % que pasa una malla de `mm`. En los tamices publicados es exacto; entre dos de ellos se interpola. */
export const pasa = (m: MaterialId, mm: number) => TAMANOS[m].fracciones.reduce((s, { de, a, pct }) => (
  s + pct * (mm >= a ? 1 : mm <= de ? 0 : de ? Math.log(mm / de) / Math.log(a / de) : mm / a)
), 0);

/** Los tamices en los que coinciden el sínter, el mineral en trozos y los pellets. */
const COMUNES = [10, 20, 40];
const encaja = (m: MaterialId) => {
  const f = TAMANOS[m].fracciones;
  return COMUNES.every((c) => c >= f[0].a || c <= f[f.length - 1].de || f.some((x) => x.de === c || x.a === c));
};
/** La granulometría de lo que lleva un skip. Con varios materiales, todos se pasan por los mismos tamices. */
export function mezclar(receta: Partial<Receta>): { fracciones: Fraccion[]; aproximada: boolean; media: number | null } {
  const partes = (Object.entries(receta) as [MaterialId, number][]).filter(([, kg]) => kg > 0);
  if (partes.length === 1) return { fracciones: TAMANOS[partes[0][0]].fracciones, aproximada: false, media: mediaDe(partes[0][0]) };
  const total = partes.reduce((s, [, kg]) => s + kg, 0) || 1;
  const van = (mm: number) => partes.reduce((s, [m, kg]) => s + (kg / total) * pasa(m, mm), 0);
  const cortes = [0, ...COMUNES];
  const fracciones = cortes.map((de, i): Fraccion => {
    const a = cortes[i + 1];
    return a ? { de, a, pct: van(a) - van(de) } : { de, a: 60, pct: 100 - van(de), abierta: true };
  });
  const medias = partes.map(([m, kg]) => { const x = mediaDe(m); return x === null ? null : (x * kg) / total; });
  return {
    fracciones: partes.length ? fracciones.filter((f) => f.pct > 0.05).reverse() : [],
    aproximada: partes.some(([m]) => !encaja(m)),
    media: medias.includes(null) ? null : medias.reduce((a: number, b) => a + (b ?? 0), 0),
  };
}
