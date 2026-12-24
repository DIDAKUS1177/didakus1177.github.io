// El comienzo del sitio: la portada y los tres casos. Detrás va una sola figura 3D
// fija (el enjambre) que cambia mientras se baja: el anillo de la foto se vuelve una
// tubería, luego una alcaldía y al final un globo. El texto es HTML corriente y se
// lee completo aunque la figura no cargue.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowDown, ArrowRight } from 'lucide-react';
import { BotonWhatsapp } from '../BotonWhatsapp';
import { MENSAJES } from '../contacto';
import Enlace from '../Enlace';
import type { Enjambre, Rotulo } from '../espacio3d/enjambre';
import { distancia, enFila, mostrada } from '../espacio3d/fila';
import { rondar, type Ronda } from '../espacio3d/patrulla';
import type { Idioma, Lugar } from '../rutas';

type Caso = {
  id: 'inspeccion' | 'alcaldias' | 'consultoras';
  proyecto: string;
  puerta: string;
  resumen: string;
  para: string;
  titulo: string;
  texto: string[];
  ver: string;
};

const TEXTOS: Record<Idioma, {
  oficio: string; titulo: string; texto: string; cuentame: string; proyectos: string; gratis: string; puertas: string; preguntar: string; otraCosa: (string | { a: Lugar; dice: string })[]; casos: Caso[];
}> = {
  es: {
    oficio: 'ingeniero metalúrgico y desarrollador de software',
    titulo: 'Construyo el software que a tu operación le falta.',
    texto: 'Automatizo lo repetitivo y dejo a tu equipo sabiendo usarlo. Trabajo con empresas industriales, alcaldías y consultoras en Colombia, México y España.',
    cuentame: 'Cuéntame tu caso',
    proyectos: 'Ver proyectos',
    gratis: 'Los primeros 15 minutos son gratis y sin compromiso.',
    puertas: 'Con quién trabajo',
    preguntar: 'Preguntar por mi caso',
    otraCosa: [
      '¿Vienes por otra cosa? Puedes ', { a: { pagina: 'resume' }, dice: 'ver mi currículum' }, ', ', { a: { pagina: 'mapas' }, dice: 'explorar los mapas' },
      ', ', { a: { pagina: 'notas' }, dice: 'leer las notas' }, ' o ', { a: { pagina: 'horno' }, dice: 'jugar con el alto horno' }, '.',
    ],
    casos: [
      {
        id: 'inspeccion',
        proyecto: 'proyecto-2',
        puerta: 'Inspección industrial',
        resumen: 'Del dato en campo al informe',
        para: 'Para empresas de inspección',
        titulo: 'El inspector captura en campo y el informe sale armado.',
        texto: [
          'Para una empresa de inspección industrial de Bogotá hice 20 aplicaciones de campo y la plataforma que convierte esos datos en el informe de cada técnica, en Excel y PDF.',
          'Soy ingeniero metalúrgico, así que no hay que explicarme qué es un espesor mínimo ni para qué sirve la API 570.',
        ],
        ver: 'Ver el gestor de reportes',
      },
      {
        id: 'alcaldias',
        proyecto: 'proyecto-6',
        puerta: 'Alcaldías',
        resumen: 'Impuestos que se pagan en línea',
        para: 'Para alcaldías',
        titulo: 'Impuestos que se consultan y se pagan por internet.',
        texto: [
          'Con ERPSoft S.A.S. trabajo en el portal del predial de cinco municipios de Boyacá. El contribuyente ve lo que debe, descarga la factura con código de barras y, en cuatro de ellos, paga por PSE.',
          'También hice la declaración en línea de Industria y Comercio que usan cuatro alcaldías.',
        ],
        ver: 'Ver los portales',
      },
      {
        id: 'consultoras',
        proyecto: 'proyecto-1',
        puerta: 'Consultoras y empresas',
        resumen: 'Datos de varios países en un tablero',
        para: 'Para consultoras y empresas',
        titulo: 'Datos de muchos países en un solo tablero.',
        texto: [
          'Para Business & Human Rights, una consultora de Madrid, hice un tablero de riesgo con 194 países y 16 indicadores, y la plataforma con la que evalúa proveedores y saca sus informes en Word y PowerPoint.',
          'Las encuestas a trabajadores del café en México se llenan en el celular, sin internet.',
        ],
        ver: 'Ver las plataformas',
      },
    ],
  },
  en: {
    oficio: 'metallurgical engineer and software developer',
    titulo: 'I build the software your operation is missing.',
    texto: 'I automate the repetitive work and leave your team knowing how to use it. I work with industrial companies, municipalities and consultancies in Colombia, Mexico and Spain.',
    cuentame: 'Tell me about your case',
    proyectos: 'See projects',
    gratis: 'The first 15 minutes are free, no strings attached.',
    puertas: 'Who I work with',
    preguntar: 'Ask about my case',
    otraCosa: [
      'Here for something else? You can ', { a: { pagina: 'resume' }, dice: 'see my resume' }, ', ', { a: { pagina: 'mapas' }, dice: 'explore the maps' },
      ', ', { a: { pagina: 'notas' }, dice: 'read the notes' }, ' or ', { a: { pagina: 'horno' }, dice: 'play with the blast furnace' }, '.',
    ],
    casos: [
      {
        id: 'inspeccion',
        proyecto: 'proyecto-2',
        puerta: 'Industrial inspection',
        resumen: 'From field data to the report',
        para: 'For inspection companies',
        titulo: 'The inspector captures data in the field and the report comes out ready.',
        texto: [
          'For an industrial inspection company in Bogotá I built 20 field apps and the platform that turns their data into each technique’s report, in Excel and PDF.',
          'I am a metallurgical engineer, so nobody has to explain to me what a minimum thickness is or what API 570 is for.',
        ],
        ver: 'See the report manager',
      },
      {
        id: 'alcaldias',
        proyecto: 'proyecto-6',
        puerta: 'Municipalities',
        resumen: 'Taxes people can pay online',
        para: 'For municipalities',
        titulo: 'Taxes people can look up and pay online.',
        texto: [
          'With ERPSoft S.A.S. I work on the property tax portal of five municipalities in Boyacá, Colombia. Taxpayers see what they owe, download a barcoded invoice and, in four of them, pay through PSE.',
          'I also built the online business tax filing that four municipalities use.',
        ],
        ver: 'See the portals',
      },
      {
        id: 'consultoras',
        proyecto: 'proyecto-1',
        puerta: 'Consultancies and companies',
        resumen: 'Data from several countries in one dashboard',
        para: 'For consultancies and companies',
        titulo: 'Data from many countries in a single dashboard.',
        texto: [
          'For Business & Human Rights, a consultancy in Madrid, I built a risk dashboard with 194 countries and 16 indicators, and the platform it uses to assess suppliers and produce its Word and PowerPoint reports.',
          'The surveys of coffee workers in Mexico are filled in on a phone, with no internet.',
        ],
        ver: 'See the platforms',
      },
    ],
  },
};

const ETIQUETAS: { id: Exclude<Rotulo, 'emblema'>; es: string; en: string }[] = [
  { id: 'sonda', es: 'Sonda de ultrasonido', en: 'Ultrasonic probe' },
  { id: 'corrosion', es: 'Corrosión interna', en: 'Internal corrosion' },
  { id: 'casa', es: 'Contribuyente', en: 'Taxpayer' },
  { id: 'pago', es: 'Pago en línea', en: 'Online payment' },
  { id: 'alcaldia', es: 'Alcaldía', en: 'City hall' },
  { id: 'mexico', es: 'México', en: 'Mexico' },
  { id: 'colombia', es: 'Colombia', en: 'Colombia' },
  { id: 'espana', es: 'España', en: 'Spain' },
];
const EMBLEMAS: Record<Idioma, string[]> = {
  es: ['Ingeniería de datos', 'Automatización', 'Integridad de activos', 'Analítica'],
  en: ['Data engineering', 'Automation', 'Asset integrity', 'Analytics'],
};

const pausado = () => document.documentElement.dataset.movimiento === 'off';
const limitar = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** La figura fija de atrás: la foto, el enjambre y sus etiquetas. */
function Figura({ lang, bloques }: { lang: Idioma; bloques: () => HTMLElement[] }) {
  const caja = useRef<HTMLDivElement>(null);
  const foto = useRef<HTMLDivElement>(null);
  const etiquetas = useRef<Partial<Record<Rotulo, HTMLSpanElement | null>>>({});
  const idioma = useRef(lang);
  idioma.current = lang;
  const [sin3d, setSin3d] = useState(false);

  useEffect(() => {
    if (!caja.current || !foto.current) return;
    const contenedor = caja.current;
    const retrato = foto.current;
    let vivo = true;
    let escena: Enjambre | null = null;

    // En qué figura va la lectura: el centro de la pantalla contra el centro de cada
    // bloque. Entre uno y otro hay un tramo quieto, para poder leer con la figura armada.
    // Y en celular, cuánto espacio deja libre cada texto (que termina al 95 % del alto)
    const ancha = window.matchMedia('(min-width: 900px)');
    let centros: number[] = [];
    let libres: number[] = [];
    let ronda: Ronda | null = null;
    const medir = () => {
      const alto = contenedor.clientHeight;
      const ancho = contenedor.clientWidth;
      const lista = bloques();
      centros = lista.map((b) => { const r = b.getBoundingClientRect(); return r.top + window.scrollY + r.height / 2; });
      libres = lista.map((b) => alto * 0.95 - (b.firstElementChild as HTMLElement).offsetHeight - 12);
      ronda = ancha.matches
        ? { x: ancho * 0.735, y: alto * 0.54, rx: Math.min(ancho * 0.2, 400), ry: alto * 0.3, ladeo: 0.26 }
        : { x: ancho / 2, y: retrato.offsetTop + retrato.offsetHeight * 0.45, rx: ancho * 0.36, ry: retrato.offsetHeight * 0.5, ladeo: 0.16 };
    };
    const zona = (i: number) => (ancha.matches ? null : { arriba: 72, abajo: Math.max(210, libres[i] ?? 0) });
    const destino = () => {
      const y = window.scrollY + window.innerHeight / 2;
      for (let i = 0; i < centros.length - 1; i++) {
        const [a, b] = [i === 0 ? window.innerHeight / 2 : centros[i], centros[i + 1]];
        if (y < b) return i + limitar(((y - a) / (b - a) - 0.2) / 0.62, 0, 1);
      }
      return centros.length - 1;
    };
    const mover = (paso: number) => {
      const k = limitar(1 - paso / 0.42, 0, 1);
      retrato.style.opacity = k.toFixed(3);
      retrato.style.scale = (0.8 + 0.2 * k).toFixed(3);
    };
    // sin 3D la foto se desvanece igual al bajar
    const alBajar = () => { if (!escena) mover(destino()); };
    medir();
    alBajar();
    const tamano = new ResizeObserver(medir);
    bloques().forEach((b) => tamano.observe(b));
    window.addEventListener('scroll', alBajar, { passive: true });
    // Mientras se ve la figura, la nave le da vueltas y el resto del cielo se despeja
    const vigia = new IntersectionObserver(([d]) => {
      document.documentElement.toggleAttribute('data-figura', d.isIntersecting);
      rondar(d.isIntersecting ? () => ronda : null);
    }, { rootMargin: '-45% 0px -45% 0px' });
    vigia.observe(contenedor.closest('section') ?? contenedor);

    mostrada
      .then(() => import('../espacio3d/enjambre'))
      .then(({ crearEnjambre }) => enFila(() => distancia(contenedor), async () => {
        if (!vivo) return;
        const nueva = crearEnjambre({
          contenedor,
          foto: () => ({
            x: retrato.offsetLeft + retrato.offsetWidth / 2,
            y: retrato.offsetTop + retrato.offsetHeight / 2,
            r: retrato.offsetWidth / 2,
          }),
          zona,
          destino,
          alMover: mover,
          etiqueta: (id) => etiquetas.current[id] ?? null,
          emblemas: () => EMBLEMAS[idioma.current],
          pausado,
        });
        escena = nueva;
        if (nueva) await nueva.lista;
        else setSin3d(true);
      }))
      .catch(() => { if (vivo) setSin3d(true); });
    return () => {
      vivo = false;
      tamano.disconnect();
      vigia.disconnect();
      document.documentElement.removeAttribute('data-figura');
      rondar(null);
      window.removeEventListener('scroll', alBajar);
      escena?.destruir();
    };
  }, [bloques]);

  const rotulo = 'absolute left-0 top-0 whitespace-nowrap rounded-full border border-white/15 bg-slate-950/70 px-2.5 py-0.5 text-[11px] font-semibold text-slate-200 shadow-sm backdrop-blur-sm';

  return (
    <div aria-hidden="true" className="absolute inset-0 pointer-events-none print:hidden">
      <div ref={caja} className="sticky top-0 h-svh overflow-hidden">
        {/* en celular va pequeña arriba; en tableta crece con el alto que deja libre el texto */}
        <div
          ref={foto}
          className="absolute left-[calc(50%-62px)] top-[88px] size-[124px] sm:max-[900px]:[--foto:clamp(124px,calc((100svh-500px)*.5),330px)] sm:max-[900px]:left-[calc(50%-var(--foto)/2)] sm:max-[900px]:top-[max(88px,calc(47svh-146px-var(--foto)/2))] sm:max-[900px]:size-(--foto) min-[900px]:left-[calc(73.5%-min(17svh,160px))] min-[900px]:top-[calc(53%-min(17svh,160px))] min-[900px]:size-[min(34svh,320px)]"
        >
          <div className="absolute -inset-[14%] rounded-full blur-2xl bg-[radial-gradient(circle,rgba(96,165,250,0.34),transparent_70%)]" />
          <img
            src="/profile.webp"
            alt=""
            width={600}
            height={600}
            decoding="sync"
            fetchPriority="high"
            className="relative size-full rounded-full object-cover shadow-[0_30px_60px_-20px_rgba(0,0,0,0.45)]"
          />
          {/* sin 3D queda un anillo de texto */}
          {sin3d && (
            <svg className="absolute -inset-[26%] size-[152%] ring-spin" viewBox="0 0 400 400">
              <defs><path id="anillo-hero" d="M200,200 m-176,0 a176,176 0 1,1 352,0 a176,176 0 1,1 -352,0" /></defs>
              <text fontSize="14" fill="currentColor" className="uppercase">
                <textPath href="#anillo-hero" textLength="1100" lengthAdjust="spacing">{EMBLEMAS[lang].join(' · ')} · </textPath>
              </text>
            </svg>
          )}
        </div>
        <span ref={(el) => { etiquetas.current.emblema = el; }} style={{ opacity: 0 }} className={`${rotulo} z-[1]`} />
        {ETIQUETAS.map((e) => (
          <span key={e.id} ref={(el) => { etiquetas.current[e.id] = el; }} style={{ opacity: 0 }} className={`${rotulo} z-[1]`}>{e[lang]}</span>
        ))}
      </div>
    </div>
  );
}

/** Un bloque de texto que se desvanece al pasar por encima de la figura (solo en celular, donde va arriba). */
function Bloque({ id, etiqueta, registrar, children }: {
  key?: string;
  id: string;
  etiqueta: string;
  registrar: (el: HTMLElement | null) => void;
  children: ReactNode;
}) {
  const texto = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = texto.current;
    if (!el) return;
    const ancha = window.matchMedia('(min-width: 900px)');
    let raf = 0;
    const ajustar = () => {
      raf = 0;
      if (ancha.matches) { el.style.opacity = ''; return; }
      const alto = window.innerHeight;
      const arriba = el.getBoundingClientRect().top / alto;
      el.style.opacity = limitar((arriba - 0.08) / 0.16, 0, 1).toFixed(2);
    };
    const pedir = () => { if (!raf) raf = requestAnimationFrame(ajustar); };
    ajustar();
    window.addEventListener('scroll', pedir, { passive: true });
    window.addEventListener('resize', pedir);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', pedir);
      window.removeEventListener('resize', pedir);
    };
  }, []);
  // Mide un poco más que la pantalla; al llegar por un enlace queda centrado
  return (
    <article id={id} ref={registrar} aria-label={etiqueta} className={`relative mx-auto flex min-h-[108svh] max-w-7xl scroll-mt-[calc(-4svh-6rem)] items-end px-5 pb-[9svh] sm:px-8 min-[900px]:items-center min-[900px]:pb-0`}>
      <div ref={texto} className="w-full min-[900px]:w-[52%]">{children}</div>
    </article>
  );
}

export default function Portada({ lang }: { lang: Idioma }) {
  const t = TEXTOS[lang];
  const lista = useRef<(HTMLElement | null)[]>([]);
  const [bloques] = useState(() => () => lista.current.filter((b): b is HTMLElement => b !== null));

  return (
    <section id="hero" className="relative">
      <Figura lang={lang} bloques={bloques} />

      {/* --- Portada --- */}
      <div ref={(el) => { lista.current[0] = el; }} className="relative mx-auto flex min-h-svh max-w-7xl flex-col px-5 pb-6 pt-[232px] sm:px-8 sm:max-[900px]:justify-end sm:max-[900px]:pb-[6svh] min-[900px]:justify-center min-[900px]:pt-20">
        <div className="min-[900px]:w-[56%]">
          <p className="text-[13px] leading-snug text-gray-300 sm:text-[15px]">
            <strong className="font-semibold text-white">Diego Hernández</strong>, {t.oficio}
          </p>
          <h1 className="mt-2 font-display text-[clamp(2.3rem,min(9.6vw,6.4svh),3.4rem)] leading-[0.98] tracking-[-0.015em] text-balance sm:max-[900px]:text-[clamp(2.7rem,min(7.4vw,5.6svh),4.2rem)] min-[900px]:mt-4 min-[900px]:text-[clamp(2.7rem,min(5.4vw,10.6svh),5.6rem)]">
            {t.titulo}
          </h1>
          <p className="mt-3 max-w-[36rem] text-[15px] leading-relaxed text-gray-300 min-[900px]:mt-5 min-[900px]:text-[1.09rem]">{t.texto}</p>
          <div id="cta-portada" className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-2.5 sm:gap-x-3 min-[900px]:mt-7">
            <BotonWhatsapp mensaje={MENSAJES.general[lang]} tamano="grande">{t.cuentame}</BotonWhatsapp>
            <Enlace a={{ pagina: 'projects' }} className="inline-flex items-center gap-1.5 rounded-full border border-white/50 px-4 py-3 text-[15px] font-semibold sm:px-5 sm:text-base transition-colors hover:bg-white hover:text-gray-900">
              {t.proyectos}
              <ArrowRight size={16} />
            </Enlace>
          </div>
          <p className="mt-2.5 text-[13px] text-gray-400">{t.gratis}</p>
        </div>

        <div className="mt-6 min-[900px]:mt-7 min-[900px]:w-[58%]">
          <nav aria-label={t.puertas}>
            <ul className="grid gap-x-6 sm:grid-cols-3">
              {t.casos.map((c) => (
                <li key={c.id} className="border-t border-white/20">
                  <a href={`#${c.id}`} className="group flex h-full items-start justify-between gap-2 py-2.5 transition-colors hover:text-brand">
                    <span>
                      <span className="block text-[15px] font-semibold leading-tight">{c.puerta}</span>
                      <span className="mt-0.5 block text-[13px] leading-snug text-gray-400">{c.resumen}</span>
                    </span>
                    <ArrowDown size={16} className="mt-0.5 shrink-0 transition-transform group-hover:translate-y-0.5" />
                  </a>
                </li>
              ))}
            </ul>
          </nav>
          {/* quien no viene a contratar también encuentra lo suyo desde la primera pantalla */}
          <p className="mt-2.5 border-t border-white/20 pt-3 text-[13.5px] leading-relaxed text-gray-400 min-[900px]:text-[14.5px]">
            {t.otraCosa.map((x) => (typeof x === 'string' ? x : (
              <Enlace key={x.dice} a={x.a} className="font-semibold text-gray-200 underline decoration-white/30 underline-offset-4 transition-colors hover:text-brand hover:decoration-brand">{x.dice}</Enlace>
            )))}
          </p>
        </div>
      </div>

      {/* --- Los tres casos --- */}
      {t.casos.map((c, i) => (
        <Bloque
          key={c.id}
          id={c.id}
          etiqueta={c.puerta}
          registrar={(el) => { lista.current[i + 1] = el; }}
        >
          <p className="text-sm font-semibold text-brand">{c.para}</p>
          <h2 className="mt-2 text-balance font-display text-[clamp(2rem,8vw,2.9rem)]! leading-[1.02] tracking-[-0.015em] min-[900px]:text-[clamp(2.5rem,min(4.3vw,9svh),4.4rem)]!">{c.titulo}</h2>
          <div className="mt-4 max-w-[35rem] space-y-3 text-[15px] leading-relaxed text-gray-300 min-[900px]:mt-6 min-[900px]:text-[1.05rem]">
            {c.texto.map((p) => <p key={p}>{p}</p>)}
          </div>
          <div data-contacto className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3">
            <BotonWhatsapp mensaje={MENSAJES[c.id][lang]}>{t.preguntar}</BotonWhatsapp>
            <Enlace a={{ pagina: 'projects', ancla: c.proyecto }} className="group -my-2 inline-flex items-center gap-1.5 py-2 text-[15px] font-semibold underline decoration-white/30 underline-offset-4 hover:decoration-brand hover:text-brand">
              {c.ver}
              <ArrowRight size={16} className="transition-transform group-hover:translate-x-0.5" />
            </Enlace>
          </div>
        </Bloque>
      ))}
    </section>
  );
}
