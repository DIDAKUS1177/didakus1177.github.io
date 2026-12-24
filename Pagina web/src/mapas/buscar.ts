// El buscador de lugares: con qué nombres se encuentra cada uno y en qué orden salen.
import type { Idioma } from '../rutas';
import { PAISES } from './catalogo';
import { plano, type PaisId } from './datos';
import type { Territorio } from './geografia';

/** Un lugar para mostrar. `otro` es el nombre con el que se encontró, si no es el suyo: "Cook (Chicago)". */
export type Hallazgo = { clave: string; nombre: string; detalle: string; region: number; municipio: number | null; otro?: string };
/** El primero de `nombres` es el que se muestra. `todo` junta lo que vale para buscarlo, también lo de su región. */
type Buscable = Hallazgo & { nombres: { texto: string; plano: string }[]; todo: string; gente: number };

/** Todos los lugares de un país con sus nombres. `tierra` los trae en los dos idiomas; `gente` dice cuántos viven en cada uno. */
export function indiceDe(territorio: Territorio, tierra: Territorio, pais: PaisId, lang: Idioma, gente: (i: number) => number): Buscable[] {
  const lista: Buscable[] = [];
  const poner = (x: Hallazgo, otros: (string | undefined)[], donde: string, cuantos: number) => {
    const nombres = [...new Set([x.nombre, ...otros])].filter((n): n is string => !!n).map((texto) => ({ texto, plano: plano(texto) }));
    lista.push({ ...x, nombres, todo: `${nombres.map((n) => n.plano).join(' ')} ${donde}`, gente: cuantos });
  };
  const { nombre, en, otros } = tierra.municipios;
  const region = PAISES[pais].region[lang][0];
  territorio.regiones.forEach((r, k) => {
    const de = tierra.regiones[k];
    const suyos = [de.nombre, de.en, de.otro];
    const donde = plano([...new Set([...suyos, de.grupo, de.grupoEn])].filter(Boolean).join(' '));
    let todos = 0;
    for (let i = r.desde; i < r.hasta; i++) {
      todos += gente(i);
      poner({ clave: territorio.municipios.codigo[i], nombre: territorio.municipios.nombre[i], detalle: r.nombre, region: k, municipio: i }, [nombre[i], en?.[i], ...(otros?.[i].split('|') ?? [])], donde, gente(i));
    }
    poner({ clave: r.codigo, nombre: r.nombre, detalle: region[0].toUpperCase() + region.slice(1), region: k, municipio: null }, suyos, donde, todos);
  });
  return lista;
}

/** Qué tan lejos está lo escrito de un nombre: 0 si es ese mismo, menos de 1 si empieza o termina así ("Washington" y
 *  Washington, D.C.; "La Laguna" y San Cristóbal de La Laguna) y 4 si no está en él. */
const lejos = (nombre: string, q: string) => (nombre === q ? 0
  : nombre.startsWith(`${q} `) ? 0.5 : nombre.endsWith(` ${q}`) ? 0.7
    : nombre.startsWith(q) ? 1 : nombre.includes(` ${q}`) ? 2 : nombre.includes(q) ? 3 : 4);

const CABEN = 8;

/** Los que mejor calzan. Cada paso más lejos del nombre pesa lo mismo que tener diez veces menos gente. Los que se llaman justo así
 *  salen siempre que quepan, en el lugar que les toque: el Santa Cruz de Sonora tiene unas 2000 personas y hay muchos Santa Cruz de algo. */
export function buscar(indice: Buscable[], texto: string): Hallazgo[] {
  const q = plano(texto);
  if (!q) return [];
  const palabras = q.split(' ');
  const seguido = q.replaceAll(' ', '');
  const hallados = indice
    .filter((x) => palabras.every((p) => x.todo.includes(p)) || x.todo.replaceAll(' ', '').includes(seguido))
    .map((x) => {
      const pasos = x.nombres.map((n, k) => lejos(n.plano, q) + (k ? 0.3 : 0));
      const menos = Math.min(...pasos);
      const cual = pasos.indexOf(menos);
      return { ...x, igual: x.nombres[cual].plano === q, puntos: Math.log10(x.gente + 1) - menos, otro: cual ? x.nombres[cual].texto : undefined };
    })
    .sort((a, b) => b.puntos - a.puntos || a.nombre.localeCompare(b.nombre, 'es'));
  const iguales = hallados.filter((x) => x.igual);
  const salen = [...new Set([...(iguales.length > CABEN ? [] : iguales), ...hallados])].slice(0, CABEN);
  return hallados.filter((x) => salen.includes(x));
}
