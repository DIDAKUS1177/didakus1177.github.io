// Las misiones del alto horno: con qué se empieza, qué se puede mover y qué hay que lograr.
// Cada una enseña una cosa. Las metas marcadas como `extra` dan las otras dos estrellas.
import { calcular, CARGAS, VACIA, VIENTO, type MaterialId, type Receta, type Resultado, type Viento } from './balance';
import type { Cierre } from './tiempos';

type Texto = { es: string; en: string };
export type Meta = {
  id: string;
  texto: Texto;
  valor: (r: Resultado, c: Colada) => number;
  min?: number;
  max?: number;
  decimales: number;
  unidad?: string;
  extra?: boolean;
};
/** Lo que se sabe de la colada además del balance: cuándo se abrió, cuándo se tapó y lo que costó hacerlo tarde. */
export type Colada = {
  receta: Receta; abierta: Cierre; tapada: Cierre;
  /** Qué parte del líquido salió, de 0 a 1. */
  salio: number;
  /** Las toberas que alcanzó a tapar la escoria, y si una se quemó. */
  toberas: number; quemada: boolean;
  /** Nadie la tapó. */
  sola: boolean;
};

export type Mision = {
  id: string;
  titulo: Texto;
  encargo: Texto;
  /** La idea que se practica; sale en el panel de la carga. */
  pista: Texto;
  receta: Receta;
  viento: Viento;
  /** Materiales que se pueden mover. El resto de la receta queda fijo. */
  libres: MaterialId[];
  /** Mandos del viento que se pueden tocar. */
  soplo?: (keyof Viento)[];
  metas: Meta[];
};

const AZUFRE = (max: number, extra = false): Meta => ({
  id: 's', texto: { es: 'Azufre en el arrabio', en: 'Sulfur in the iron' }, valor: (r) => r.arrabio.pct.S, max, decimales: 3, unidad: '%', extra,
});
const BASICIDAD = (min: number, max: number): Meta => ({
  id: 'b2', texto: { es: 'Basicidad CaO/SiO₂', en: 'Basicity CaO/SiO₂' }, valor: (r) => r.escoria.b2, min, max, decimales: 2,
});
const SILICIO = (min: number, max: number): Meta => ({
  id: 'si', texto: { es: 'Silicio', en: 'Silicon' }, valor: (r) => r.arrabio.pct.Si, min, max, decimales: 2, unidad: '%',
});
const CALOR = (min: number, max?: number): Meta => ({
  id: 't', texto: { es: 'Temperatura del arrabio', en: 'Hot metal temperature' }, valor: (r) => r.arrabio.temperatura, min, max, decimales: 0, unidad: '°C',
});
const COQUE = (max: number, extra = true): Meta => ({
  id: 'k', texto: { es: 'Coque por tonelada', en: 'Coke per tonne' }, valor: (r) => r.coque.porTonelada, max, decimales: 0, unidad: 'kg', extra,
});
const ESCORIA = (max: number, extra = true): Meta => ({
  id: 'e', texto: { es: 'Escoria por tonelada', en: 'Slag per tonne' }, valor: (r) => r.escoria.porTonelada, max, decimales: 0, unidad: 'kg', extra,
});
const A_TIEMPO: Meta = {
  id: 'tiempo', texto: { es: 'Piquera abierta y tapada a tiempo', en: 'Taphole opened and plugged on time' },
  valor: (_, c) => (c.salio > 0 && c.abierta === 'bien' && c.tapada === 'bien' ? 1 : 0), min: 1, decimales: 0, extra: true,
};

export const MISIONES: Mision[] = [
  {
    id: 'primera',
    titulo: { es: 'La primera colada', en: 'The first cast' },
    encargo: {
      es: 'El turno anterior dejó la carga lista, pero se le olvidó la caliza. Agrégala hasta que la escoria retenga el azufre.',
      en: 'The previous shift left the charge ready but forgot the limestone. Add it until the slag can hold the sulfur.',
    },
    pista: {
      es: 'La basicidad es la cal dividida entre la sílice de la escoria. Con poca cal, el azufre se queda en el arrabio. Con demasiada, la escoria se vuelve pastosa.',
      en: 'Basicity is the lime divided by the silica in the slag. With too little lime the sulfur stays in the iron. With too much, the slag turns pasty.',
    },
    receta: { ...VACIA, coque: 5000, sinter: 5000, mineral: 2000, pellets: 8500 },
    viento: VIENTO,
    libres: ['caliza'],
    metas: [BASICIDAD(1.1, 1.25), AZUFRE(0.04), { ...CALOR(1485), extra: true }, A_TIEMPO],
  },
  {
    id: 'calor',
    titulo: { es: 'El coque justo', en: 'Just enough coke' },
    encargo: {
      es: 'El horno viene frío y el arrabio sale lento. Súbele el calor sin desperdiciar coque, que es lo más caro de la carga.',
      en: 'The furnace is running cold and the iron comes out sluggish. Bring the heat up without wasting coke, the most expensive part of the charge.',
    },
    pista: {
      es: 'El coque de más calienta el arrabio y también le mete silicio. Por eso el silicio sirve de termómetro del horno.',
      en: 'Extra coke heats the iron and also puts silicon into it. That is why silicon works as the furnace thermometer.',
    },
    receta: { ...VACIA, coque: 4300, sinter: 9000, mineral: 3000, pellets: 3500, caliza: 350 },
    viento: VIENTO,
    libres: ['coque', 'caliza'],
    metas: [CALOR(1480, 1515), SILICIO(0.35, 0.75), BASICIDAD(1.1, 1.25), COQUE(500), A_TIEMPO],
  },
  {
    id: 'aceria',
    titulo: { es: 'Arrabio para la acería', en: 'Hot metal for the steel shop' },
    encargo: {
      es: 'La acería pide arrabio con poco azufre y silicio bajo. Tú escoges con qué mineral hacerlo.',
      en: 'The steel shop wants low sulfur and low silicon. You choose which ore to make it with.',
    },
    pista: {
      es: 'El sínter ya trae su cal. Mientras más sínter cargues, menos caliza cruda hace falta y menos coque gastas en descomponerla.',
      en: 'Sinter already carries its lime. The more sinter you charge, the less raw limestone you need and the less coke you spend breaking it down.',
    },
    receta: { ...VACIA, coque: 4900, sinter: 3000, mineral: 8500, pellets: 3500, caliza: 0 },
    viento: VIENTO,
    libres: ['coque', 'sinter', 'mineral', 'pellets', 'caliza'],
    metas: [
      { id: 'hm', texto: { es: 'Arrabio por colada', en: 'Hot metal per cast' }, valor: (r, c) => (r.arrabio.kg * CARGAS * c.salio) / 1000, min: 58, decimales: 1, unidad: 't' },
      SILICIO(0.3, 0.66), AZUFRE(0.03), COQUE(495), ESCORIA(285),
    ],
  },
  {
    id: 'alumina',
    titulo: { es: 'La escoria que no corre', en: 'The slag that will not run' },
    encargo: {
      es: 'Llegó mineral con mucha alúmina y la escoria sale espesa. Adelgázala para que se deje sacar.',
      en: 'High-alumina ore has arrived and the slag comes out thick. Thin it so it can be tapped.',
    },
    pista: {
      es: 'Con mucha alúmina la escoria se espesa. La magnesia de la dolomita la hace más fluida, y los pellets diluyen la alúmina porque casi no traen.',
      en: 'A lot of alumina thickens the slag. The magnesia in dolomite makes it more fluid, and pellets dilute the alumina because they bring very little.',
    },
    receta: { ...VACIA, coque: 5150, sinter: 5500, mineral: 8000, pellets: 1500, caliza: 100 },
    viento: VIENTO,
    libres: ['coque', 'sinter', 'mineral', 'pellets', 'caliza', 'dolomita'],
    metas: [
      { id: 'v', texto: { es: 'Viscosidad de la escoria', en: 'Slag viscosity' }, valor: (r) => r.escoria.viscosidad, max: 0.35, decimales: 2, unidad: 'Pa·s' },
      { id: 'mgo', texto: { es: 'MgO en la escoria', en: 'MgO in the slag' }, valor: (r) => r.escoria.pct.MgO, min: 8, max: 12, decimales: 1, unidad: '%' },
      BASICIDAD(1.05, 1.25), COQUE(530), A_TIEMPO,
    ],
  },
  {
    id: 'fundicion',
    titulo: { es: 'Hierro para fundición', en: 'Foundry iron' },
    encargo: {
      es: 'Un taller va a colar piezas de hierro gris y necesita arrabio con mucho silicio, pero sin azufre.',
      en: 'A foundry is going to cast gray iron parts and needs hot metal with plenty of silicon but little sulfur.',
    },
    pista: {
      es: 'El silicio pasa al arrabio cuando sobra calor y la escoria no es muy básica. Cuida que la cal todavía alcance para el azufre.',
      en: 'Silicon goes into the iron when there is heat to spare and the slag is not too basic. Make sure there is still enough lime for the sulfur.',
    },
    receta: { ...VACIA, coque: 5100, sinter: 7500, mineral: 4500, pellets: 3500, caliza: 300 },
    viento: VIENTO,
    libres: ['coque', 'sinter', 'mineral', 'pellets', 'caliza', 'cuarcita'],
    soplo: ['temperatura'],
    metas: [SILICIO(2.5, 3.5), AZUFRE(0.04), BASICIDAD(1.0, 1.25), COQUE(600), A_TIEMPO],
  },
  {
    id: 'fosforo',
    titulo: { es: 'El mineral de la casa', en: 'The local ore' },
    encargo: {
      es: 'Hay que gastar al menos 3 toneladas por carga de mineral oolítico, que es barato pero trae mucho fósforo.',
      en: 'You have to use at least 3 tonnes per charge of oolitic ore, which is cheap but carries a lot of phosphorus.',
    },
    pista: {
      es: 'El alto horno no quita el fósforo: casi todo el que entra sale en el arrabio. Lo único que sirve aquí es diluirlo con mineral limpio.',
      en: 'A blast furnace does not remove phosphorus: almost everything that goes in comes out in the iron. The only remedy here is to dilute it with clean ore.',
    },
    receta: { ...VACIA, coque: 5000, sinter: 6000, mineral: 3000, oolitico: 6000, caliza: 600 },
    viento: VIENTO,
    libres: ['coque', 'sinter', 'mineral', 'pellets', 'oolitico', 'caliza', 'dolomita'],
    metas: [
      { id: 'ool', texto: { es: 'Mineral oolítico por carga', en: 'Oolitic ore per charge' }, valor: (_, c) => c.receta.oolitico / 1000, min: 3, decimales: 1, unidad: 't' },
      { id: 'p', texto: { es: 'Fósforo', en: 'Phosphorus' }, valor: (r) => r.arrabio.pct.P, max: 0.4, decimales: 2, unidad: '%' },
      CALOR(1470), AZUFRE(0.04), BASICIDAD(1.05, 1.25), COQUE(515), A_TIEMPO,
    ],
  },
  {
    id: 'clima',
    titulo: { es: 'Menos coque, menos CO₂', en: 'Less coke, less CO₂' },
    encargo: {
      es: 'La planta quiere bajar sus emisiones. Usa el viento caliente y el carbón inyectado para reemplazar coque.',
      en: 'The plant wants to cut its emissions. Use hotter blast and coal injection to replace coke.',
    },
    pista: {
      es: 'Un viento más caliente trae calor gratis de las estufas. El carbón inyectado reemplaza coque, pero enfría la llama de las toberas: compénsalo con oxígeno.',
      en: 'Hotter blast brings free heat from the stoves. Injected coal replaces coke but cools the tuyere flame: make up for it with oxygen.',
    },
    receta: { ...VACIA, coque: 5000, sinter: 10500, mineral: 2500, pellets: 3000, caliza: 100 },
    viento: { temperatura: 1000, carbon: 0, oxigeno: 0 },
    libres: ['coque', 'sinter', 'mineral', 'pellets', 'caliza'],
    soplo: ['temperatura', 'carbon', 'oxigeno'],
    metas: [
      COQUE(340, false), CALOR(1475),
      { id: 'll', texto: { es: 'Temperatura de llama', en: 'Flame temperature' }, valor: (r) => r.viento.llama, min: 2000, max: 2300, decimales: 0, unidad: '°C' },
      AZUFRE(0.035),
      { id: 'co2', texto: { es: 'CO₂ por tonelada', en: 'CO₂ per tonne' }, valor: (r) => r.co2, max: 1340, decimales: 0, unidad: 'kg', extra: true }, A_TIEMPO,
    ],
  },
];

/** Todo abierto y sin metas, para probar lo que sea. */
export const LIBRE: Mision = {
  id: 'libre',
  titulo: { es: 'Horno libre', en: 'Free furnace' },
  encargo: { es: 'Todos los materiales y todos los mandos. Prueba lo que quieras y mira qué sale.', en: 'Every material and every control. Try anything and see what comes out.' },
  pista: {
    es: 'Cambia una sola cosa a la vez: así se nota qué hizo cada material.',
    en: 'Change one thing at a time, so you can tell what each material did.',
  },
  receta: { ...VACIA, coque: 5000, sinter: 10000, mineral: 3000, pellets: 3000, caliza: 200 },
  viento: VIENTO,
  libres: ['coque', 'sinter', 'mineral', 'pellets', 'oolitico', 'caliza', 'dolomita', 'cuarcita'],
  soplo: ['temperatura', 'carbon', 'oxigeno'],
  metas: [],
};

export const cumple = (m: Meta, v: number) => {
  const r = Number(v.toFixed(m.decimales));       // se juzga con lo que se ve escrito
  return (m.min === undefined || r >= m.min) && (m.max === undefined || r <= m.max);
};
/**
 * Las estrellas de la colada: 1 por cumplir las metas y una más por cada extra. Trabajar tarde nunca
 * puede salir mejor que hacerlo a tiempo; si por eso da menos de lo que dicen las metas, va el motivo.
 */
export function premio(m: Mision, r: Resultado, c: Colada, viento: Viento): { n: number; motivo?: 'quemada' | 'enfriada' | 'tarde' } {
  const suma = (x: Resultado) => {
    const bien = m.metas.map((y) => ({ extra: y.extra, si: cumple(y, y.valor(x, c)) }));
    return bien.some((b) => !b.extra && !b.si) ? 0 : 1 + bien.filter((b) => b.extra && b.si).length;
  };
  if (r.estado === 'helado' || !m.metas.length) return { n: 0 };
  // con una tobera quemada hay que parar el horno: por buena que sea la cuenta, no vale
  if (c.quemada) return { n: 0, motivo: 'quemada' };
  const n = suma(r);
  // las toberas tapadas enfrían: a una carga con calor de más no la puede salvar perforar tarde
  if (n && c.toberas && !suma(calcular(c.receta, viento)!)) return { n: 0, motivo: 'enfriada' };
  if (n > 2 && (c.abierta === 'tarde' || c.tapada === 'tarde')) return { n: 2, motivo: 'tarde' };
  return { n };
}
