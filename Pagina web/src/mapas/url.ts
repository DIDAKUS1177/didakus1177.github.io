// Lo que se está viendo queda escrito en la dirección, para poder compartirlo y volver con "atrás".
import { lineaCercana } from '../contacto';
import { PAISES } from './catalogo';
import type { PaisId } from './datos';

export type Estado = {
  pais: PaisId;
  /** Indicador que pinta el mapa. */
  i: string;
  /** Código de la región abierta y del municipio elegido. */
  r: string | null;
  m: string | null;
  /** Año; null es el más reciente. */
  a: number | null;
  /** Pinta municipios o regiones enteras. */
  nivel: 'municipios' | 'regiones';
  /** La altura es la cifra en vez del terreno. */
  cifra: boolean;
  /** Barras con cuántas personas son. */
  barras: boolean;
};

export const INICIAL: Estado = { pais: 'co', i: 'poblacion', r: null, m: null, a: null, nivel: 'municipios', cifra: false, barras: false };

const ESPANA = /^(Europe\/Madrid|Atlantic\/Canary|Africa\/Ceuta)$/;
const ARGENTINA = /^America\/(Argentina\/\w+|Buenos_Aires|Catamarca|Cordoba|Jujuy|Mendoza|Rosario)$/;
// Chrome llama a Indianápolis y a Louisville como antes, sin su estado
const ESTADOS_UNIDOS = /^(US\/[\w-]+|Pacific\/Honolulu|America\/(New_York|Detroit|Indianapolis|Louisville|Chicago|Menominee|Denver|Boise|Phoenix|Los_Angeles|Anchorage|Juneau|Sitka|Metlakatla|Yakutat|Nome|Adak|(Indiana|Kentucky|North_Dakota)\/\w+))$/;

/** El país que le queda más cerca a quien entra, según la hora de su equipo. */
function paisCercano(): PaisId {
  let zona = '';
  try { zona = Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { /* queda el de la línea más cercana */ }
  return ESPANA.test(zona) ? 'es' : ARGENTINA.test(zona) ? 'ar' : ESTADOS_UNIDOS.test(zona) ? 'us' : lineaCercana().id;
}

export function leerUrl(): Estado {
  if (typeof window === 'undefined') return INICIAL;
  const q = new URLSearchParams(window.location.search);
  const pedido = q.get('pais');
  const pais = pedido && Object.hasOwn(PAISES, pedido) ? pedido as PaisId : paisCercano();
  const i = q.get('i');
  const codigo = (clave: string, largo: number) => { const v = q.get(clave); return v && new RegExp(`^\\d{${largo}}$`).test(v) ? v : null; };
  const m = codigo('m', 5);
  return {
    pais,
    i: PAISES[pais].indicadores.some((x) => x.id === i) ? i! : INICIAL.i,
    r: m ? m.slice(0, 2) : codigo('r', 2),
    m,
    a: codigo('a', 4) ? +q.get('a')! : null,
    nivel: q.get('por') === 'regiones' ? 'regiones' : 'municipios',
    cifra: q.get('altura') === 'cifra',
    barras: q.get('barras') === 'si',
  };
}

export function escribirUrl(e: Estado): string {
  const viejo = new URLSearchParams(window.location.search);
  const q = new URLSearchParams();
  const lang = viejo.get('lang');
  if (lang) q.set('lang', lang);
  q.set('pais', e.pais);
  if (e.i !== INICIAL.i) q.set('i', e.i);
  if (e.m) q.set('m', e.m); else if (e.r) q.set('r', e.r);
  if (e.a !== null) q.set('a', String(e.a));
  if (e.nivel === 'regiones') q.set('por', 'regiones');
  if (e.cifra) q.set('altura', 'cifra');
  if (e.barras) q.set('barras', 'si');
  return `${window.location.pathname}?${q}${window.location.hash}`;
}
