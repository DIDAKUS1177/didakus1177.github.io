// Nombre, color y para qué sirve cada materia prima. Los usan los controles y la escena 3D.
import type { MaterialId } from './balance';

type Texto = { es: string; en: string };
export type Ficha = Texto & {
  /** Color de las piedras en 3D y de la pastilla en los controles. */
  color: string;
  hace: Texto;
  /** Nombre de una palabra, para el rótulo de la tolva. */
  corto?: Texto;
};

export const FICHAS_MATERIAL: Record<MaterialId, Ficha> = {
  coque: {
    es: 'Coque', en: 'Coke', color: '#454957',
    hace: { es: 'Da el calor, el gas que le quita el oxígeno al mineral y el armazón que sostiene la carga.', en: 'Provides the heat, the gas that strips oxygen from the ore and the skeleton that holds the burden.' },
  },
  sinter: {
    es: 'Sínter', en: 'Sinter', color: '#7b5a4c',
    hace: { es: 'Mineral fino cocido con caliza. Ya trae su propio fundente.', en: 'Fine ore baked with limestone. It already carries its own flux.' },
  },
  mineral: {
    es: 'Mineral en trozos', en: 'Lump ore', color: '#a8452a', corto: { es: 'Mineral', en: 'Ore' },
    hace: { es: 'Hematita directa de la mina. Trae sílice y casi nada de cal.', en: 'Hematite straight from the mine. It brings silica and almost no lime.' },
  },
  pellets: {
    es: 'Pellets', en: 'Pellets', color: '#b9705c',
    hace: { es: 'Bolitas de concentrado. Mucho hierro y poca ganga.', en: 'Small balls of concentrate. Plenty of iron and little gangue.' },
  },
  oolitico: {
    es: 'Mineral oolítico', en: 'Oolitic ore', color: '#cf9040', corto: { es: 'Oolítico', en: 'Oolitic' },
    hace: { es: 'Mineral pobre y con mucho fósforo, que pasa casi todo al arrabio.', en: 'Lean ore with a lot of phosphorus, nearly all of which ends up in the iron.' },
  },
  caliza: {
    es: 'Caliza', en: 'Limestone', color: '#dcd6c6',
    hace: { es: 'Pone la cal que atrapa la sílice y el azufre. Descomponerla gasta coque.', en: 'Supplies the lime that captures silica and sulfur. Breaking it down costs coke.' },
  },
  dolomita: {
    es: 'Dolomita', en: 'Dolomite', color: '#cbb09c',
    hace: { es: 'Cal con magnesia. La magnesia hace más fluida la escoria con mucha alúmina.', en: 'Lime plus magnesia. Magnesia thins a slag that is high in alumina.' },
  },
  cuarcita: {
    es: 'Cuarcita', en: 'Quartzite', color: '#c3d6e2',
    hace: { es: 'Sílice casi pura. Baja la basicidad.', en: 'Almost pure silica. It lowers the basicity.' },
  },
};
/** kg que suben de muestra cuando la carga no lleva ese material. */
export const DE_MUESTRA: Record<MaterialId, number> = { coque: 5000, sinter: 9000, mineral: 9000, pellets: 9000, oolitico: 9000, caliza: 1500, dolomita: 1500, cuarcita: 800 };
/** En este orden van las tolvas y los controles. */
export const ORDEN: MaterialId[] = ['coque', 'sinter', 'mineral', 'pellets', 'oolitico', 'caliza', 'dolomita', 'cuarcita'];
