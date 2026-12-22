// El mapa plano de los tres países. Solo se usa si el navegador no tiene 3D: lo normal
// es el globo (espacio3d/MundoProyectos.tsx). Las ciudades están en coordenadas ya
// proyectadas (Mercator) sobre el lienzo de data/mapaPaises.ts.
import { useEffect, useState, type CSSProperties } from 'react';
import { BanderaMini, Flag, nombrePais } from '../Banderas';
import { NaveTrazo } from '../Ilustraciones';
import type { PaisMapa } from '../data/mapaPaises';
import type { Idioma } from '../rutas';
import { PROYECTOS } from './datos';

const COUNTRIES = ['España', 'México', 'Colombia'] as const;
const CITY_XY: Record<string, { x: number; y: number }> = {
  'Madrid': { x: 821.5, y: 245.3 },
  'Ciudad de México': { x: 158.8, y: 415.0 },
  'Chiapas': { x: 200.6, y: 435.3 },   // Tuxtla Gutiérrez
  'Bogotá': { x: 332.8, y: 519.9 },
  'Sogamoso': { x: 340.7, y: 512.9 },
  'Paipa': { x: 339.5, y: 512.5 },
  'Palmira': { x: 317.3, y: 528.1 },
};

// Recuadros de encuadre por región, en coordenadas del mapa.
// Los tres recuadros de pais miden lo mismo (300x210), asi que el zoom es
// identico en los tres: k = 2.67. Antes cada uno tenia su propio tamano y
// Colombia llegaba a 6.7x, donde la geometria de Natural Earth 110m (baja
// resolucion, pensada para vista mundial) se deforma y parece una mancha.
const MAP_VIEWS: Record<string, { x: number; y: number; w: number; h: number }> = {
  todos:      { x: 110, y: 200, w: 780, h: 370 },
  'España':   { x: 671, y: 140, w: 300, h: 210 },
  'México':   { x: 9,   y: 310, w: 300, h: 210 },
  'Colombia': { x: 179, y: 415, w: 300, h: 210 },
};

// --- Mapa de proyectos -------------------------------------------------------
// Un contorno por país (src/data/mapaPaises.ts, Natural Earth 50m). Los tres
// países con proyectos se resaltan y se pueden tocar; el resto da contexto con
// su nombre en letra fina. Los datos se cargan solo al abrir el portafolio.
const MAPA_LON0 = -122, MAPA_LON1 = 22, MAPA_LAT0 = -30, MAPA_LAT1 = 62;
const mercY = (lat: number) => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360));
const mapaX = (lon: number) => ((lon - MAPA_LON0) / (MAPA_LON1 - MAPA_LON0)) * 1000;
const mapaY = (lat: number) => ((mercY(MAPA_LAT1) - mercY(lat)) / (mercY(MAPA_LAT1) - mercY(MAPA_LAT0))) * 771.3;

// País del portafolio -> código ISO numérico del contorno
const ID_PAIS: Record<string, string> = { 'España': '724', 'México': '484', 'Colombia': '170' };
const REGION_DE_ID: Record<string, string> = Object.fromEntries(Object.entries(ID_PAIS).map(([r, id]) => [id, r]));

// Países con rótulo de contexto (clave: nombre en inglés de Natural Earth)
const ROTULOS: Record<string, { es: string; en: string }> = {
  'United States of America': { es: 'Estados Unidos', en: 'United States' },
  'Canada': { es: 'Canadá', en: 'Canada' },
  'Greenland': { es: 'Groenlandia', en: 'Greenland' },
  'Iceland': { es: 'Islandia', en: 'Iceland' },
  'Ireland': { es: 'Irlanda', en: 'Ireland' },
  'United Kingdom': { es: 'Reino Unido', en: 'United Kingdom' },
  'France': { es: 'Francia', en: 'France' },
  'Portugal': { es: 'Portugal', en: 'Portugal' },
  'Germany': { es: 'Alemania', en: 'Germany' },
  'Italy': { es: 'Italia', en: 'Italy' },
  'Switzerland': { es: 'Suiza', en: 'Switzerland' },
  'Belgium': { es: 'Bélgica', en: 'Belgium' },
  'Netherlands': { es: 'Países Bajos', en: 'Netherlands' },
  'Norway': { es: 'Noruega', en: 'Norway' },
  'Sweden': { es: 'Suecia', en: 'Sweden' },
  'Poland': { es: 'Polonia', en: 'Poland' },
  'Morocco': { es: 'Marruecos', en: 'Morocco' },
  'Algeria': { es: 'Argelia', en: 'Algeria' },
  'Tunisia': { es: 'Túnez', en: 'Tunisia' },
  'Libya': { es: 'Libia', en: 'Libya' },
  'Mauritania': { es: 'Mauritania', en: 'Mauritania' },
  'Mali': { es: 'Malí', en: 'Mali' },
  'Niger': { es: 'Níger', en: 'Niger' },
  'Senegal': { es: 'Senegal', en: 'Senegal' },
  'Nigeria': { es: 'Nigeria', en: 'Nigeria' },
  'Cuba': { es: 'Cuba', en: 'Cuba' },
  'Guatemala': { es: 'Guatemala', en: 'Guatemala' },
  'Honduras': { es: 'Honduras', en: 'Honduras' },
  'Nicaragua': { es: 'Nicaragua', en: 'Nicaragua' },
  'Costa Rica': { es: 'Costa Rica', en: 'Costa Rica' },
  'Panama': { es: 'Panamá', en: 'Panama' },
  'Venezuela': { es: 'Venezuela', en: 'Venezuela' },
  'Guyana': { es: 'Guyana', en: 'Guyana' },
  'Ecuador': { es: 'Ecuador', en: 'Ecuador' },
  'Peru': { es: 'Perú', en: 'Peru' },
  'Brazil': { es: 'Brasil', en: 'Brazil' },
  'Bolivia': { es: 'Bolivia', en: 'Bolivia' },
  'Paraguay': { es: 'Paraguay', en: 'Paraguay' },
  'Chile': { es: 'Chile', en: 'Chile' },
  'Argentina': { es: 'Argentina', en: 'Argentina' },
  'Uruguay': { es: 'Uruguay', en: 'Uruguay' },
  'Dominican Rep.': { es: 'Rep. Dominicana', en: 'Dominican Rep.' },
  'Haiti': { es: 'Haití', en: 'Haiti' },
  'Jamaica': { es: 'Jamaica', en: 'Jamaica' },
};

const MARES = [
  { es: 'Océano Atlántico', en: 'Atlantic Ocean', lon: -42, lat: 24 },
  { es: 'Mar Caribe', en: 'Caribbean Sea', lon: -75.5, lat: 14.6 },
  { es: 'Océano Pacífico', en: 'Pacific Ocean', lon: -112, lat: 1 },
];

const VB_W = 1000;
const VB_H = 560;

export default function MapaPlano({ lang }: { lang: Idioma }) {
  const [region, setRegion] = useState<string>('todos');
  const [paises, setPaises] = useState<PaisMapa[] | null>(null);

  useEffect(() => {
    let vivo = true;
    import('../data/mapaPaises').then((m) => { if (vivo) setPaises(m.PAISES_MAPA); });
    return () => { vivo = false; };
  }, []);

  const view = MAP_VIEWS[region];
  const k = Math.min(VB_W / view.w, VB_H / view.h);
  const tx = VB_W / 2 - (view.x + view.w / 2) * k;
  const ty = VB_H / 2 - (view.y + view.h / 2) * k;
  const to = (p: { x: number; y: number }) => ({ x: p.x * k + tx, y: p.y * k + ty });
  const enPantalla = (p: { x: number; y: number }, margen = 14) =>
    p.x > margen && p.x < VB_W - margen && p.y > margen && p.y < VB_H - margen;
  const proyectosTxt = (n: number) =>
    `${n} ${lang === 'es' ? (n === 1 ? 'proyecto' : 'proyectos') : (n === 1 ? 'project' : 'projects')}`;

  // Vista mundial: un pin por país. Vista de país: un pin por ciudad.
  const pins =
    region === 'todos'
      ? COUNTRIES.map((c) => {
          const cities = [...new Set(PROYECTOS.filter((p) => p.pais === c).map((p) => p.ciudad))];
          const pts = cities.map((n) => CITY_XY[n]).filter(Boolean);
          const avg = {
            x: pts.reduce((a, b) => a + b.x, 0) / pts.length,
            y: pts.reduce((a, b) => a + b.y, 0) / pts.length,
          };
          const n = PROYECTOS.filter((p) => p.pais === c).length;
          return {
            key: c,
            label: nombrePais(c, lang),
            pais: c as string | null,
            sub: proyectosTxt(n),
            ...to(avg),
            onClick: () => setRegion(c),
          };
        })
      : [...new Set(PROYECTOS.filter((p) => p.pais === region).map((p) => p.ciudad))].map((city) => {
          const n = PROYECTOS.filter((p) => p.ciudad === city).length;
          return {
            key: city,
            label: city,
            pais: null as string | null,
            sub: proyectosTxt(n),
            ...to(CITY_XY[city]),
            onClick: () => {},
          };
        });

  // Colocacion de etiquetas. Paipa y Sogamoso estan a 0.4 unidades una de
  // otra en el mapa: a cualquier zoom caen sobre el mismo punto, asi que
  // ningun ajuste de "arriba o abajo" las separa. En vez de eso, cada
  // etiqueta es una placa al costado del pin y se apilan en columna,
  // unidas al pin por una linea guia.
  const ALTO_PLACA = 46;
  const SEPARACION = 8;

  const placed = [...pins]
    .sort((a, b) => a.y - b.y)
    .map((p) => {
      const anchoTexto = Math.max(p.label.length * 9.4, p.sub.length * 6.4);
      const w = Math.round(anchoTexto + 26 + (p.pais ? 38 : 0));
      // Si no cabe a la derecha, la placa se voltea al otro lado del pin.
      const cabeDerecha = p.x + 22 + w < VB_W - 12;
      return { ...p, w, lado: cabeDerecha ? 1 : -1, cy: p.y };
    });

  // Empuja hacia abajo cada placa que invada la anterior.
  for (let i = 1; i < placed.length; i++) {
    const minimo = placed[i - 1].cy + ALTO_PLACA + SEPARACION;
    if (placed[i].cy < minimo) placed[i].cy = minimo;
  }

  // Si la columna se sale por abajo, se sube el bloque completo.
  const desborde = placed.length
    ? placed[placed.length - 1].cy + ALTO_PLACA / 2 - (VB_H - 12)
    : 0;
  if (desborde > 0) placed.forEach((p) => { p.cy -= desborde; });

  // Los países con proyectos se dibujan al final para que su borde quede encima.
  const ordenados = paises
    ? [...paises].sort((a, b) => Number(!!REGION_DE_ID[a.id]) - Number(!!REGION_DE_ID[b.id]))
    : [];

  return (
    <div>
      {/* Selector de región */}
      <div className="flex flex-wrap justify-center gap-2 mb-6">
        <button
          onClick={() => setRegion('todos')}
          className={`px-4 py-2 rounded-full text-xs font-bold uppercase tracking-widest transition-all ${
            region === 'todos'
              ? 'bg-brand text-brand-black'
              : 'bg-white/5 text-gray-400 hover:bg-white/10'
          }`}
        >
          {lang === 'es' ? 'Ver todo' : 'View all'}
        </button>
        {COUNTRIES.map((c) => (
          <button
            key={c}
            onClick={() => setRegion(c)}
            className={`px-4 py-2 rounded-full text-xs font-bold uppercase tracking-widest transition-all flex items-center gap-2 ${
              region === c
                ? 'bg-brand text-brand-black'
                : 'bg-white/5 text-gray-400 hover:bg-white/10'
            }`}
          >
            <Flag country={c} lang={lang} className="w-5" />
            {nombrePais(c, lang)}
          </button>
        ))}
      </div>

      <div className="relative rounded-[32px] overflow-hidden border border-white/10" style={{ background: 'var(--mapa-mar)' }}>
        <svg viewBox={`0 0 ${VB_W} ${VB_H}`} className="w-full h-auto block" role="img"
             aria-label={lang === 'es' ? 'Mapa de países donde se han realizado proyectos' : 'Map of countries where projects were delivered'}>
          {/* Tierra firme: un contorno por país, se escala con el zoom */}
          <g style={{ transform: `translate(${tx}px, ${ty}px) scale(${k})`, transition: 'transform 700ms cubic-bezier(0.4,0,0.2,1)' }}>
            {ordenados.map((p) => {
              const r = REGION_DE_ID[p.id];
              const clase = r ? `mapa-pais mapa-pais-activo${region === r ? ' mapa-pais-actual' : ''}` : 'mapa-pais';
              return (
                <path
                  key={p.id}
                  d={p.d}
                  className={clase}
                  onClick={r && region === 'todos' ? () => setRegion(r) : undefined}
                />
              );
            })}
          </g>

          {/* Nombres de mares y de países vecinos: fuera del grupo escalado, así
              mantienen su tamaño y solo aparecen cuando caben en su país. */}
          {region === 'todos' && MARES.map((m) => {
            const pos = to({ x: mapaX(m.lon), y: mapaY(m.lat) });
            return enPantalla(pos, 60) ? (
              <text key={m.es} x={pos.x} y={pos.y} textAnchor="middle" fontSize="21" fontStyle="italic"
                    letterSpacing="3" className="fill-white/20 pointer-events-none"
                    style={{ fontFamily: 'var(--font-display)' }}>
                {m[lang]}
              </text>
            ) : null;
          })}
          {paises && paises.filter((p) => ROTULOS[p.en] && !REGION_DE_ID[p.id]).map((p) => {
            const texto = ROTULOS[p.en][lang];
            const pos = to(p);
            if (p.w * k < texto.length * 6.6 + 12 || !enPantalla(pos, 26)) return null;
            return (
              <text key={p.id} x={pos.x} y={pos.y} textAnchor="middle" fontSize="9.5" fontWeight="600"
                    letterSpacing="1.8" className="fill-gray-400/55 pointer-events-none">
                {texto.toUpperCase()}
              </text>
            );
          })}

          {/* Vida en el océano: una ruta con un cohete que une los tres países, una
              idea que flota y un engranaje que gira. Solo en la vista mundial. */}
          {region === 'todos' && (() => {
            const pc = pins.find((p) => p.key === 'Colombia');
            const pm = pins.find((p) => p.key === 'México');
            const pe = pins.find((p) => p.key === 'España');
            if (!pc || !pm || !pe) return null;
            const ctrl = (a: { x: number; y: number }, b: { x: number; y: number }) => {
              const dx = b.x - a.x, dy = b.y - a.y;
              return `${(a.x + b.x) / 2 + dy * 0.28} ${(a.y + b.y) / 2 - dx * 0.28}`;
            };
            const d = `M ${pc.x} ${pc.y} Q ${ctrl(pc, pm)} ${pm.x} ${pm.y} Q ${ctrl(pm, pe)} ${pe.x} ${pe.y} Q ${ctrl(pe, pc)} ${pc.x} ${pc.y}`;
            const bombilla = to({ x: mapaX(-58), y: mapaY(41) });
            const engranaje = to({ x: mapaX(-24), y: mapaY(7) });
            return (
              <g className="text-brand pointer-events-none">
                <path d={d} fill="none" stroke="currentColor" strokeOpacity="0.45" strokeWidth="1.4" strokeDasharray="3 7" className="ruta-fluye" />
                <g style={{ offsetPath: `path("${d}")`, offsetRotate: 'auto', animation: 'viajarRuta 22s linear infinite' } as CSSProperties}>
                  <g transform="scale(0.55)"><NaveTrazo /></g>
                </g>

                <g transform={`translate(${bombilla.x} ${bombilla.y})`} opacity="0.65">
                  <g className="mapa-flota" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
                    <circle r="11" fill="currentColor" fillOpacity="0.1" />
                    <path d="M-5 14h10M-3.5 19h7M0 -18v-5M-15 -12l-3-3M15 -12l3-3" />
                  </g>
                </g>

                <g transform={`translate(${engranaje.x} ${engranaje.y})`} opacity="0.55">
                  <g className="mapa-gira" fill="none" stroke="currentColor" strokeWidth="1.5">
                    <circle r="9" fill="currentColor" fillOpacity="0.1" />
                    <circle r="3" />
                    {[0, 60, 120, 180, 240, 300].map((a) => (
                      <rect key={a} x="-2.2" y="-15" width="4.4" height="6" rx="1" transform={`rotate(${a})`} fill="currentColor" fillOpacity="0.3" />
                    ))}
                  </g>
                </g>
              </g>
            );
          })()}

          {/* Pines: fuera del grupo escalado para que no crezcan con el zoom */}
          {placed.map((p, i) => (
            <g
              key={p.key}
              onClick={p.onClick}
              className={region === 'todos' ? 'cursor-pointer' : ''}
            >
              {/* Halo que late. La animacion arranca escalonada por pin. */}
              <circle cx={p.x} cy={p.y} r="14" fill="#2563EB" opacity="0.18">
                <animate attributeName="r" values="10;20;10" dur="2.6s" begin={`${i * 0.4}s`} repeatCount="indefinite" />
                <animate attributeName="opacity" values="0.28;0;0.28" dur="2.6s" begin={`${i * 0.4}s`} repeatCount="indefinite" />
              </circle>
              <circle cx={p.x} cy={p.y} r="6" fill="#2563EB" stroke="var(--map-halo)" strokeWidth="2.5" />

              {/* Linea guia del pin a su placa */}
              <path
                d={`M ${p.x + p.lado * 7} ${p.y} L ${p.x + p.lado * 16} ${p.cy}`}
                stroke="#2563EB" strokeWidth="1.5" opacity="0.55" fill="none"
              />

              {/* Placa: bandera (si es un país), nombre en serif y conteo */}
              <g transform={`translate(${p.x + p.lado * 16 - (p.lado < 0 ? p.w : 0)}, ${p.cy - ALTO_PLACA / 2})`}>
                <rect
                  width={p.w} height={ALTO_PLACA} rx="12"
                  className="fill-[#1b1d22]/95 stroke-white/15"
                  strokeWidth="1"
                />
                {p.pais && <BanderaMini country={p.pais} x={12} y={(ALTO_PLACA - 20) / 2} w={30} />}
                <text
                  x={p.pais ? 52 : 14} y="21"
                  className="fill-white"
                  fontSize="20"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  {p.label}
                </text>
                <text x={p.pais ? 52 : 14} y="36" fill="#2563EB" fontSize="10.5" fontWeight="700" letterSpacing="1">
                  {p.sub.toUpperCase()}
                </text>
              </g>
            </g>
          ))}
        </svg>

        {/* Título de la vista de país: bandera y nombre grande en serif */}
        {region !== 'todos' && (
          <div className="absolute top-4 left-5 flex items-center gap-3 pl-3 pr-5 py-2 rounded-2xl bg-black/50 backdrop-blur-sm border border-white/10 pointer-events-none">
            <Flag country={region} lang={lang} className="w-10" />
            <span className="font-display text-4xl leading-none">{nombrePais(region, lang)}</span>
          </div>
        )}

        <p className="absolute bottom-3 left-5 text-[11px] text-gray-400">
          {region === 'todos'
            ? (lang === 'es' ? 'Toca un país para ver sus ciudades' : 'Tap a country to see its cities')
            : (lang === 'es' ? 'Ciudades donde se ejecutaron los proyectos' : 'Cities where projects were delivered')}
        </p>
        <p className="absolute bottom-3 right-5 text-[11px] text-gray-400">Natural Earth</p>
      </div>
    </div>
  );
}
