// Página del juego de la nave: el juego arriba y, debajo, las galaxias a escala, las armas
// que existen de verdad, de dónde sale cada elemento y qué se inventó.
import { useRef, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import Enlace from '../Enlace';
import Referencia from '../Referencia';
import type { Vista } from '../paginas';
import type { Idioma } from '../rutas';
import { useRevelar } from '../useRevelar';
import { LISTA } from './nave/fuentes';
import Juego from './nave/Juego';
import { ARMAS, ELEMENTOS, GALAXIAS } from './nave/niveles';

/** Millones de años luz desde aquí, en el orden de GALAXIAS, y si el nombre va arriba o abajo. */
const LEJOS: [number, 'arriba' | 'abajo'][] = [[0, 'arriba'], [2.5, 'abajo'], [12, 'arriba'], [30, 'arriba'], [31, 'abajo'], [54, 'arriba']];

const ORIGEN: Record<Idioma, string[]> = {
  es: [
    'Quedó de los primeros veinte minutos del universo.',
    'También es del principio, y las estrellas siguen haciéndolo con el hidrógeno.',
    'Se hace dentro de las estrellas, cuando fusionan helio.',
    'Todo el del sistema solar salió de estrellas masivas que explotaron.',
    'Aparece en los restos de esas explosiones, como en Casiopea A.',
    'Cerca del 40\u00a0% viene de estrellas masivas que explotaron y el resto, de enanas blancas.',
  ],
  en: [
    'Left over from the first twenty minutes of the universe.',
    'It is also from the beginning, and stars keep making it out of hydrogen.',
    'Made inside stars when they fuse helium.',
    'All of it in the solar system came from massive stars that exploded.',
    'It shows up in the remains of those explosions, such as Cassiopeia A.',
    'About 40% comes from massive stars that exploded and the rest from white dwarfs.',
  ],
};

const VERDAD: Record<Idioma, [string, string][]> = {
  es: [
    ['Los planetas son vecinos nuestros', 'Los cinco que se rompen en el juego están en la Vía Láctea. En otra galaxia todavía no hay ninguno confirmado: el candidato que se vio en M51 en 2021 sigue en duda. Por eso se copiaron mundos reales de aquí y se repartieron por el camino.'],
    ['El cinturón de asteroides está casi vacío', 'Entre dos asteroides de más de un kilómetro hay cientos de miles de kilómetros en promedio. La sonda Lucy lo cruza sin encender los motores para esquivar nada. Un juego así sería aburrido, y por eso aquí hay una roca cada segundo.'],
    ['Romper un planeta cuesta muchísimo', 'Para separar todos los pedazos de la Tierra haría falta la energía que el Sol entrega en unos siete días y medio, toda, en todas direcciones. Es un cálculo propio: se suma capa por capa, con las densidades medidas, la energía que mantiene unida a la Tierra (2.49 × 10³² joules) y se divide entre la potencia del Sol (3.83 × 10²⁶ watts).'],
    ['No hay sonido en el espacio', 'Sin aire no hay nada que vibre. Los ruidos del juego son para que se sienta el golpe. Se quitan con el botón de arriba.'],
  ],
  en: [
    ['The planets are our neighbors', 'The five you break in the game are in the Milky Way. None has been confirmed in another galaxy yet: the candidate seen in M51 in 2021 is still in doubt. So real worlds from here were copied and spread along the way.'],
    ['The asteroid belt is almost empty', 'Two asteroids wider than one kilometer are hundreds of thousands of kilometers apart on average. The Lucy probe crosses the belt without firing its engines to dodge anything. A game like that would be dull, so here there is a rock every second.'],
    ['Breaking a planet costs a lot', 'Pulling every piece of the Earth apart would take all the energy the Sun gives off, in every direction, for about seven and a half days. This is our own estimate: add up, layer by layer and with measured densities, the energy that holds the Earth together (2.49 × 10³² joules) and divide it by the power of the Sun (3.83 × 10²⁶ watts).'],
    ['There is no sound in space', 'With no air, nothing vibrates. The noises in the game are there so you feel the hits. The button at the top turns them off.'],
  ],
};

const NaveEspacial: Vista = ({ lang }) => {
  const es = lang === 'es';
  const [pedida, setPedida] = useState<{ n: number; vez: number } | null>(null);
  const raiz = useRef<HTMLDivElement>(null);
  useRevelar(raiz);
  const h2 = 'font-display text-[clamp(2.2rem,4.6vw,3.4rem)]! leading-[1]!';

  return (
    <div ref={raiz}>
      <Juego lang={lang} pedida={pedida} />

      <div className="mx-auto max-w-7xl px-5 pb-28 sm:px-8">
        <section className="pt-20" data-revela>
          <h2 className={h2}>{es ? 'Seis galaxias, a escala' : 'Six galaxies, to scale'}</h2>
          <p className="mt-3 max-w-2xl text-lg leading-relaxed text-gray-300">
            {es ? 'La línea mide 54 millones de años luz. La Vía Láctea completa cabe más de quinientas veces en ella.' : 'The line is 54 million light-years long. The whole Milky Way fits in it more than five hundred times.'}
          </p>
          <Escala lang={lang} />
          <ol className="border-t border-white/15">
            {GALAXIAS.map((g, i) => (
              <li key={g.id} className="border-b border-white/15">
                <button type="button" onClick={() => setPedida((p) => ({ n: i, vez: (p?.vez ?? 0) + 1 }))} className="group grid w-full gap-x-8 gap-y-1 py-5 text-left transition-colors hover:bg-white/[0.04] lg:grid-cols-[2.5rem_15rem_1fr_16rem_auto] lg:items-baseline lg:px-3">
                  <span className="hidden text-sm tabular-nums text-gray-400 lg:inline">{i + 1}</span>
                  <span className="font-display text-[1.7rem] leading-tight transition-colors group-hover:text-brand">{g.nombre[lang]}</span>
                  <span className="text-[15px] leading-relaxed text-gray-300">{g.clase[lang]}. {g.dato[lang]}</span>
                  <span className="text-[14px] leading-relaxed text-gray-400">{g.jefe ? <>{g.jefe.nombre}. {g.jefe.apodo[lang]}</> : (es ? 'El agujero negro del final' : 'The black hole at the end')}</span>
                  <span className="mt-1 inline-flex items-center gap-1.5 text-sm font-semibold text-brand lg:mt-0">{es ? 'Ir' : 'Go'} <ArrowRight size={16} className="transition-transform group-hover:translate-x-1" /></span>
                </button>
              </li>
            ))}
          </ol>
        </section>

        <section className="pt-20" data-revela>
          <h2 className={h2}>{es ? 'Cuatro de las cinco armas existen' : 'Four of the five weapons exist'}</h2>
          <ul className="mt-8 border-t border-white/15">
            {ARMAS.map((a) => (
              <li key={a.es} className="grid gap-x-10 gap-y-1.5 border-b border-white/10 py-5 md:grid-cols-[15rem_1fr]">
                <h3 className="flex items-center gap-3 text-lg font-semibold"><span aria-hidden="true" className="h-3 w-3 shrink-0 rounded-full" style={{ background: a.color, boxShadow: `0 0 14px ${a.color}` }} />{a[lang]}</h3>
                <p className="max-w-3xl text-[15.5px] leading-relaxed text-gray-300">{a.real[lang]}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="pt-20" data-revela>
          <h2 className={h2}>{es ? 'De dónde sale cada elemento' : 'Where each element comes from'}</h2>
          <ul className="mt-8 grid gap-x-12 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
            {ELEMENTOS.map((e, i) => (
              <li key={e.s} className="flex gap-4">
                <span className="grid h-14 w-14 shrink-0 place-items-center rounded-full border-2 text-lg font-bold" style={{ borderColor: e.color }}>{e.s}</span>
                <p className="text-[15.5px] leading-relaxed text-gray-300"><b className="block text-lg font-semibold text-white">{e[lang]}</b>{ORIGEN[lang][i]}</p>
              </li>
            ))}
          </ul>
          <p className="mt-9 max-w-3xl text-[17px] leading-relaxed text-gray-200">
            {es ? 'El hierro no se acaba en las estrellas: cerca de un tercio de la masa de la Tierra es hierro, y la parte que está en la corteza la convertimos en acero.' : 'Iron does not end in the stars: about a third of the mass of the Earth is iron, and we turn the part found in the crust into steel.'}{' '}
            <Enlace a={{ pagina: 'horno' }} className="font-semibold text-brand hover:underline">{es ? 'Sigue en el juego del alto horno' : 'Carry on with the blast furnace game'}</Enlace>
          </p>
        </section>

        <section className="pt-20" data-revela>
          <h2 className={h2}>{es ? 'Lo que se inventó' : 'What was made up'}</h2>
          <div className="mt-8 grid gap-x-14 gap-y-9 md:grid-cols-2">
            {VERDAD[lang].map(([a, b]) => (
              <div key={a}>
                <h3 className="text-lg font-semibold">{a}</h3>
                <p className="mt-1.5 text-[15.5px] leading-relaxed text-gray-300">{b}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="pt-20" data-revela>
          <h2 className={h2}>{es ? 'De dónde salen los datos' : 'Where the facts come from'}</h2>
          <dl className="mt-7 border-t border-white/15">
            {LISTA.map((u) => (
              <div key={u.es} className="grid gap-x-8 gap-y-1.5 border-b border-white/10 py-4 md:grid-cols-[15rem_1fr]">
                <dt className="text-[15px] font-semibold">{u[lang]}</dt>
                <dd className="space-y-1.5 text-[14.5px] leading-relaxed text-gray-300">
                  {u.de.map((f) => <Referencia key={f.url!} f={f} lang={lang} />)}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      </div>
    </div>
  );
};
export default NaveEspacial;

/** Dónde queda cada galaxia en una línea recta, con la distancia de verdad. Acostada en
 *  pantallas anchas y de pie en el celular. */
function Escala({ lang }: { lang: Idioma }) {
  const es = lang === 'es';
  const lejos = (i: number) => (i === 0 ? (es ? 'aquí estamos' : 'we are here') : `${LEJOS[i][0]} ${es ? 'millones de años luz' : 'million light-years'}`);
  const punto = 'absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow-[0_0_16px_4px_rgba(147,197,253,.7)]';
  return (
    <div className="mb-12 mt-10" role="img" aria-label={GALAXIAS.map((g, i) => `${g.nombre[lang]}: ${lejos(i)}`).join(', ')}>
      <div className="relative mx-16 hidden h-36 md:block" aria-hidden="true">
        <span className="absolute inset-x-0 top-1/2 h-px bg-[linear-gradient(to_right,#60a5fa,#c084fc_55%,#ffb15c)]" />
        {GALAXIAS.map((g, i) => {
          const arriba = LEJOS[i][1] === 'arriba';
          return (
            <span key={g.id} className="absolute top-1/2" style={{ left: `${(100 * LEJOS[i][0]) / 54}%` }}>
              <span className={punto} />
              <span className={`absolute left-0 h-6 w-px bg-white/35 ${arriba ? 'bottom-2' : 'top-2'}`} />
              <span className={`absolute left-0 -translate-x-1/2 whitespace-nowrap text-center leading-tight ${arriba ? 'bottom-9' : 'top-9'}`}>
                <b className="block text-[14.5px] font-semibold">{g.nombre[lang]}</b>
                <span className="text-[12.5px] tabular-nums text-gray-400">{i === 0 ? lejos(0) : `${LEJOS[i][0]} ${es ? 'millones' : 'million'}`}</span>
              </span>
            </span>
          );
        })}
      </div>
      <div className="relative my-4 h-[30rem] md:hidden" aria-hidden="true">
        <span className="absolute inset-y-0 left-1/2 w-px bg-[linear-gradient(to_bottom,#60a5fa,#c084fc_55%,#ffb15c)]" />
        {GALAXIAS.map((g, i) => {
          const derecha = LEJOS[i][1] === 'arriba';
          return (
            <span key={g.id} className="absolute left-1/2" style={{ top: `${(100 * LEJOS[i][0]) / 54}%` }}>
              <span className={punto} />
              <span className={`absolute top-0 h-px w-5 bg-white/35 ${derecha ? 'left-2' : 'right-2'}`} />
              <span className={`absolute top-0 w-[min(8rem,calc(50vw-3.75rem))] -translate-y-1/2 leading-tight ${derecha ? 'left-9' : 'right-9 text-right'}`}>
                <b className="block text-[15px] font-semibold">{g.nombre[lang]}</b>
                <span className="text-[13px] tabular-nums text-gray-400">{lejos(i)}</span>
              </span>
            </span>
          );
        })}
      </div>
    </div>
  );
}
