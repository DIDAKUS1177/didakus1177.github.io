// Cada página se baja por separado. Aquí quedan las que ya llegaron, para que App las
// pinte de una vez al cambiar, sin pantallas de carga.
import type { ComponentType } from 'react';
import { traerNota } from './notas/indice';
import type { Idioma, Lugar, Pagina } from './rutas';

export type Vista = ComponentType<{ lang: Idioma; lugar: Lugar }>;

const TRAER: Record<Pagina, () => Promise<{ default: Vista }>> = {
  home: () => import('./inicio/Inicio'),
  projects: () => import('./proyectos/Proyectos'),
  resume: () => import('./Resume'),
  datalab: () => import('./DataLab'),
  mapas: () => import('./mapas/Mapas'),
  notas: () => import('./Conocimiento'),
  publicaciones: () => import('./Conocimiento'),
  horno: () => import('./juegos/AltoHorno'),
  nave: () => import('./juegos/NaveEspacial'),
  mundo: () => import('./juegos/Habitantes'),
};
const listas: Partial<Record<Pagina, Vista>> = {};

export const vista = (p: Pagina) => listas[p];
/** Baja lo que hace falta para mostrar ese lugar: la página y, si es una nota, su texto. */
export const traer = async ({ pagina: p, nota }: Lugar) => {
  await Promise.all([
    listas[p] ?? TRAER[p]().then((m) => { listas[p] = m.default; }),
    p === 'notas' && nota ? traerNota(nota) : undefined,
  ]);
};
