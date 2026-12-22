// La página de proyectos: el sistema solar para recorrerlos, una ficha por proyecto y
// el globo con los tres países. Los textos y las capturas están en datos.ts.
import { Suspense, lazy, useRef, type ReactNode } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { Flag, nombrePais } from '../Banderas';
import { IconoWhatsApp, useLineaCercana } from '../BotonWhatsapp';
import Cierre from '../Cierre';
import { MENSAJES, enlaceWhatsApp, mensajeProyecto } from '../contacto';
import AltoHorno from '../espacio3d/AltoHorno';
import Brujula from '../espacio3d/Brujula';
import Espesores from '../espacio3d/Espesores';
import Estufa from '../espacio3d/Estufa';
import MundoProyectos, { type ProyectoMundo } from '../espacio3d/MundoProyectos';
import Planeta3D from '../espacio3d/Planeta3D';
import Recaudo from '../espacio3d/Recaudo';
import SistemaSolar, { type FichaSistema } from '../espacio3d/SistemaSolar';
import { planetaDeProyecto } from '../espacio3d/destinos';
import type { Vista } from '../paginas';
import type { Idioma } from '../rutas';
import { useRevelar } from '../useRevelar';
import Capturas from './Capturas';
import { PROYECTOS, foto, type Proyecto } from './datos';

const MapaPlano = lazy(() => import('./MapaPlano'));

const delMundo = (lang: Idioma): ProyectoMundo[] => PROYECTOS.map((p) => ({ id: p.id, titulo: p.titulo[lang], ciudad: p.ciudad, pais: p.pais }));
const MUNDO = { es: delMundo('es'), en: delMundo('en') };

// Lo que muestra el panel del sistema solar al llegar a cada planeta
const fichas = (lang: Idioma): Record<string, FichaSistema> => Object.fromEntries(PROYECTOS.map((p) => [`proyecto-${p.id}`, {
  titulo: p.titulo[lang],
  cliente: p.cliente[lang],
  ciudad: p.ciudad,
  pais: p.pais,
  desc: p.hecho,
  tags: p.etiquetas.map((e) => e[lang]),
  foto: foto(p),
}]));
const FICHAS = { es: fichas('es'), en: fichas('en') };

const T = {
  es: {
    titulo: 'Proyectos',
    texto: 'Nueve sistemas que hice para empresas, alcaldías y consultoras en Colombia, México y España. Cada planeta es uno de ellos.',
    encargo: 'El encargo', hecho: 'Lo que hice', estado: 'Hoy',
    abrir: 'Ver plataforma en línea', privado: 'Abrir (pide usuario)', parecido: 'Quiero algo parecido',
    cierreTitulo: '¿Tu caso se parece a alguno?',
    cierreTexto: 'Escríbeme y en 15 minutos te digo si tiene solución y por dónde empezaría.',
    cierreBoton: 'Cuéntame tu caso',
  },
  en: {
    titulo: 'Projects',
    texto: 'Nine systems I built for companies, municipalities and consultancies in Colombia, Mexico and Spain. Each planet is one of them.',
    encargo: 'The need', hecho: 'What I did', estado: 'Today',
    abrir: 'View live platform', privado: 'Open (login required)', parecido: 'I want something similar',
    cierreTitulo: 'Does your case look like one of these?',
    cierreTexto: 'Write to me and in 15 minutes I tell you whether it has a solution and where I would start.',
    cierreBoton: 'Tell me about your case',
  },
};

function Datos({ p, lang }: { p: Proyecto; lang: Idioma }) {
  const t = T[lang];
  const linea = useLineaCercana();
  const planeta = planetaDeProyecto(p.id);
  return (
    <div className="flex flex-col">
      <div className="flex items-center gap-3">
        <Flag country={p.pais} lang={lang} className="w-9 shrink-0" />
        <p className="min-w-0 text-sm leading-snug">
          <span className="block font-semibold">{p.cliente[lang]}</span>
          <span className="block text-gray-400">{p.ciudad}, {nombrePais(p.pais, lang)}</span>
        </p>
        {planeta && (
          <Planeta3D cuerpo={planeta.id} className={`ml-auto ${planeta.id === 'saturno' ? 'h-10 w-20' : 'h-12 w-12'}`}>
            <span className="h-3 w-3 rounded-full" style={{ background: planeta.color }} />
          </Planeta3D>
        )}
      </div>
      <h2 className="mt-4 text-balance text-[clamp(1.9rem,3.2vw,2.6rem)]!">{p.titulo[lang]}</h2>
      <dl className="mt-4 space-y-3.5 text-[15px] leading-relaxed">
        {([['encargo', p.encargo], ['hecho', p.hecho], ['estado', p.estado]] as const).map(([k, texto]) => (
          <div key={k}>
            <dt className="text-sm font-semibold text-brand">{t[k]}</dt>
            <dd className="text-gray-300">{texto[lang]}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-4 text-sm text-gray-400">{p.etiquetas.map((e) => e[lang]).join(' · ')}</p>
      <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3 text-[15px] font-semibold">
        {p.enlace?.abierta && (
          <a href={p.enlace.url} target="_blank" rel="noopener noreferrer" className="group/enlace inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-gray-900 transition-opacity hover:opacity-85">
            {t.abrir}
            <ArrowUpRight size={17} className="transition-transform group-hover/enlace:-translate-y-0.5 group-hover/enlace:translate-x-0.5" />
          </a>
        )}
        <a href={enlaceWhatsApp(mensajeProyecto(p.titulo[lang], lang), linea)} target="_blank" rel="noopener noreferrer" className="-my-2 inline-flex items-center gap-2 py-2 text-brand underline-offset-4 hover:underline">
          <IconoWhatsApp size={18} />
          {t.parecido}
        </a>
        {p.enlace && !p.enlace.abierta && (
          <a href={p.enlace.url} target="_blank" rel="noopener noreferrer" className="-my-2 inline-flex items-center gap-1 py-2 font-medium text-gray-400 underline-offset-4 hover:underline">
            {t.privado}
            <ArrowUpRight size={15} />
          </a>
        )}
      </div>
    </div>
  );
}

// Las que tienen escena 3D: la escena es la imagen y el texto va al lado
const ESCENAS: Record<string, (lang: Idioma) => ReactNode> = {
  '2': (lang) => <Espesores lang={lang} />,
  '3': (lang) => <Brujula lang={lang} />,
  '6': (lang) => <Recaudo lang={lang} />,
  '4': (lang) => <AltoHorno lang={lang} />,
};
const PAREJAS = new Set(['8', '9', '10', '5']);

const Proyectos: Vista = ({ lang }) => {
  const t = T[lang];
  const raiz = useRef<HTMLDivElement>(null);
  useRevelar(raiz);
  let lado = 0;

  return (
    <div ref={raiz} id="projects">
      <header className="mx-auto flex max-w-7xl flex-col gap-x-12 gap-y-3 px-5 pt-8 sm:px-8 lg:flex-row lg:items-end lg:pt-10">
        <h1 className="font-display text-[clamp(2.8rem,6vw,4.6rem)] leading-[0.95] tracking-[-0.015em]">{t.titulo}</h1>
        <p className="max-w-xl text-lg leading-relaxed text-gray-300 lg:pb-1 lg:text-base">{t.texto}</p>
      </header>

      {/* El espacio: sin marco, fundido con el fondo de la página */}
      <div className="relative pb-16 pt-5">
        <div aria-hidden="true" className="espacio pointer-events-none absolute inset-0 -z-[9]" />
        <SistemaSolar lang={lang} fichas={FICHAS[lang]} bandera={(pais) => <Flag country={pais} lang={lang} className="w-4" />} />
      </div>

      <div className="mx-auto grid max-w-7xl gap-x-10 gap-y-24 px-5 pt-6 sm:px-8 lg:grid-cols-2 lg:gap-y-32">
        {PROYECTOS.map((p) => {
          const fotos = p.fotos.map((f) => foto(p, f)!);
          const escena = ESCENAS[p.id]?.(lang);
          const marco = 'min-w-0 rounded-[28px] outline-none';
          if (PAREJAS.has(p.id)) {
            return (
              <article key={p.id} id={`proyecto-${p.id}`} tabIndex={-1} data-revela className={`${marco} flex flex-col gap-6`}>
                <Capturas fotos={fotos} titulo={p.titulo[lang]} lang={lang} />
                <Datos p={p} lang={lang} />
              </article>
            );
          }
          const derecha = lado++ % 2 === 1;
          return (
            <article key={p.id} id={`proyecto-${p.id}`} tabIndex={-1} data-revela className={`${marco} lg:col-span-2`}>
              <div className={`grid gap-8 xl:items-center xl:gap-12 ${derecha ? 'xl:grid-cols-[1fr_1.55fr]' : 'xl:grid-cols-[1.55fr_1fr]'}`}>
                <div className={`min-w-0 max-xl:order-2 ${derecha ? 'xl:order-2' : ''}`}>
                  {escena ?? <Capturas fotos={fotos} titulo={p.titulo[lang]} lang={lang} />}
                  {escena && fotos.length > 0 && <Capturas fotos={fotos} titulo={p.titulo[lang]} lang={lang} soloTira />}
                </div>
                <Datos p={p} lang={lang} />
              </div>
              {p.id === '4' && <div className="mt-14"><Estufa lang={lang} /></div>}
            </article>
          );
        })}
      </div>

      <div className="relative mt-16 pb-28 pt-24">
        <div aria-hidden="true" className="espacio pointer-events-none absolute inset-0 -z-[9]" />
        <MundoProyectos
          lang={lang}
          proyectos={MUNDO[lang]}
          bandera={(pais, clase) => <Flag country={pais} lang={lang} className={clase} />}
          respaldo={<Suspense fallback={null}><MapaPlano lang={lang} /></Suspense>}
        />
      </div>

      <Cierre lang={lang} titulo={t.cierreTitulo} texto={t.cierreTexto} mensaje={MENSAJES.general[lang]} boton={t.cierreBoton} />
    </div>
  );
};
export default Proyectos;
