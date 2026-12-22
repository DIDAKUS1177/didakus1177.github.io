// El contacto: un ayudante que deja el mensaje listo para WhatsApp o correo, y los
// datos para escribir o llamar. El mensaje se arma aquí mismo; el sitio no guarda nada.
import { useId, useState } from 'react';
import { Check, Copy, Linkedin, Mail, Phone } from 'lucide-react';
import { BotonWhatsapp, IconoWhatsApp, useLineaCercana } from '../BotonWhatsapp';
import { CORREO, LINEAS, LINKEDIN, MENSAJES, enlaceCorreo, enlaceWhatsApp } from '../contacto';
import type { Idioma } from '../rutas';

const TEMAS: { es: string; en: string; frase: Record<Idioma, string> }[] = [
  { es: 'Informes automáticos', en: 'Automatic reports', frase: { es: 'Quiero automatizar informes.', en: 'I want to automate reports.' } },
  { es: 'Una aplicación o portal', en: 'An app or portal', frase: { es: 'Necesito una aplicación o un portal.', en: 'I need an app or a portal.' } },
  { es: 'Datos y tableros', en: 'Data and dashboards', frase: { es: 'Necesito ordenar datos y tener un tablero.', en: 'I need to organize data and have a dashboard.' } },
  { es: 'Calidad o integridad de activos', en: 'Quality or asset integrity', frase: { es: 'Es un tema de calidad o integridad de activos.', en: 'It is about quality or asset integrity.' } },
  { es: 'Una vacante', en: 'A job opening', frase: { es: 'Quiero hablarte de una vacante.', en: 'I want to talk to you about a job opening.' } },
];

const TEXTOS = {
  es: {
    titulo: 'Cuéntame tu caso',
    texto: 'En 15 minutos te digo si tiene solución y por dónde empezaría. Es gratis y sin compromiso.',
    necesitas: '¿Qué necesitas?',
    detalle: 'Cuéntame un poco más (opcional)',
    ejemplo: 'Por ejemplo: hacemos 40 informes al mes en Excel y cada uno toma dos horas.',
    whatsapp: 'Enviar por WhatsApp',
    correo: 'Enviar por correo',
    nota: 'El botón abre tu WhatsApp o tu correo con el mensaje escrito. Este sitio no guarda nada.',
    saludo: 'Hola, Diego. Vi tu portafolio.',
    asunto: 'Consulta desde tu portafolio',
    directo: 'O directamente',
    copiar: 'Copiar el correo',
    copiado: 'Copiado',
    llamar: (p: string) => `Llamar a la línea de ${p}`,
    escribir: (p: string) => `Escribir por WhatsApp a la línea de ${p}`,
    base: 'Ciudad de México. Trabajo a distancia con Colombia, México y España.',
  },
  en: {
    titulo: 'Tell me about your case',
    texto: 'In 15 minutes I tell you whether it has a solution and where I would start. It is free, no strings attached.',
    necesitas: 'What do you need?',
    detalle: 'Tell me a bit more (optional)',
    ejemplo: 'For example: we write 40 Excel reports a month and each one takes two hours.',
    whatsapp: 'Send by WhatsApp',
    correo: 'Send by email',
    nota: 'The button opens your WhatsApp or email with the message written. This site stores nothing.',
    saludo: 'Hi Diego. I saw your portfolio.',
    asunto: 'Inquiry from your portfolio',
    directo: 'Or directly',
    copiar: 'Copy the email address',
    copiado: 'Copied',
    llamar: (p: string) => `Call the ${p} number`,
    escribir: (p: string) => `Message the ${p} number on WhatsApp`,
    base: 'Mexico City. I work remotely with Colombia, Mexico and Spain.',
  },
};

export default function Contacto({ lang }: { lang: Idioma }) {
  const t = TEXTOS[lang];
  const [tema, setTema] = useState(-1);
  const [detalle, setDetalle] = useState('');
  const [copiado, setCopiado] = useState(false);
  const cercana = useLineaCercana();
  const id = useId();

  const mensaje = tema < 0 && !detalle.trim()
    ? MENSAJES.general[lang]
    : [t.saludo, tema >= 0 && TEMAS[tema].frase[lang], detalle.trim()].filter(Boolean).join(' ');

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(CORREO);
      setCopiado(true);
      window.setTimeout(() => setCopiado(false), 2200);
    } catch { /* sin permiso para copiar: el correo está escrito al lado */ }
  };

  const redondo = 'grid h-10 w-10 shrink-0 place-items-center rounded-full border border-white/20 transition-colors hover:border-brand hover:text-brand';

  return (
    <section id="contact" data-contacto className="px-5 py-20 sm:px-8 lg:py-28">
      <div className="mx-auto max-w-[76rem]">
        <h2 data-revela>{t.titulo}</h2>
        <p data-revela className="mt-3 max-w-2xl text-lg text-gray-400">{t.texto}</p>

        <div data-revela className="mt-10 grid gap-10 lg:grid-cols-[1.35fr_1fr] lg:gap-16">
          <div className="glass rounded-3xl p-5 sm:p-8">
            <fieldset>
              <legend className="text-lg font-semibold">{t.necesitas}</legend>
              <div className="mt-3 flex flex-wrap gap-2">
                {TEMAS.map((x, i) => (
                  <label key={x.es} className="cursor-pointer">
                    <input type="radio" name={`${id}-tema`} checked={tema === i} onChange={() => setTema(i)} className="peer sr-only" />
                    <span className="block rounded-full border border-white/25 px-4 py-2 text-[15px] font-medium transition-colors hover:border-brand peer-checked:border-brand peer-checked:bg-brand peer-checked:text-gray-950 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand">
                      {x[lang]}
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
            <label htmlFor={`${id}-d`} className="mt-6 block font-semibold">{t.detalle}</label>
            <textarea
              id={`${id}-d`}
              value={detalle}
              onChange={(ev) => setDetalle(ev.target.value)}
              rows={3}
              maxLength={600}
              placeholder={t.ejemplo}
              className="mt-2 w-full resize-y rounded-2xl border border-white/20 bg-white/5 px-4 py-3 text-base leading-relaxed placeholder:text-gray-400 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25"
            />
            <div className="mt-5 flex flex-wrap gap-3">
              <BotonWhatsapp mensaje={mensaje} tamano="grande">{t.whatsapp}</BotonWhatsapp>
              <a href={enlaceCorreo(t.asunto, mensaje)} className="inline-flex items-center gap-2 rounded-full border border-white/50 px-6 py-3.5 text-base font-semibold transition-colors hover:bg-white hover:text-gray-900">
                <Mail size={19} />
                {t.correo}
              </a>
            </div>
            <p className="mt-4 text-[13px] text-gray-400">{t.nota}</p>
          </div>

          <div>
            <h3 className="font-display text-3xl">{t.directo}</h3>
            <ul className="mt-4 border-b border-white/15">
              {[cercana, cercana.id === 'mx' ? LINEAS.co : LINEAS.mx].map((l) => (
                <li key={l.id} className="flex items-center gap-3 border-t border-white/15 py-3.5">
                  <span className="mr-auto">
                    <span className="block text-sm text-gray-400">{l.pais[lang]}</span>
                    <span className="block text-lg font-semibold tabular-nums">{l.texto}</span>
                  </span>
                  <a href={`tel:+${l.numero}`} aria-label={t.llamar(l.pais[lang])} title={t.llamar(l.pais[lang])} className={redondo}><Phone size={17} /></a>
                  <a href={enlaceWhatsApp(mensaje, l)} target="_blank" rel="noopener noreferrer" aria-label={t.escribir(l.pais[lang])} title={t.escribir(l.pais[lang])} className={redondo}><IconoWhatsApp size={18} /></a>
                </li>
              ))}
              <li className="flex items-center gap-3 border-t border-white/15 py-3.5">
                <span className="mr-auto min-w-0">
                  <span className="block text-sm text-gray-400">{lang === 'es' ? 'Correo' : 'Email'}</span>
                  <a href={enlaceCorreo(t.asunto)} className="block text-lg font-semibold underline-offset-4 [overflow-wrap:anywhere] hover:text-brand hover:underline">{CORREO}</a>
                </span>
                <button type="button" onClick={copiar} aria-label={t.copiar} title={t.copiar} className={redondo}>
                  {copiado ? <Check size={17} className="text-brand" /> : <Copy size={17} />}
                </button>
                <span role="status" className="sr-only">{copiado ? t.copiado : ''}</span>
              </li>
              <li className="flex items-center gap-3 border-t border-white/15 py-3.5">
                <span className="mr-auto">
                  <span className="block text-sm text-gray-400">LinkedIn</span>
                  <a href={LINKEDIN} target="_blank" rel="noopener noreferrer" className="block text-lg font-semibold underline-offset-4 hover:text-brand hover:underline">Diego A. Hernández Blanco</a>
                </span>
                <a href={LINKEDIN} target="_blank" rel="noopener noreferrer" tabIndex={-1} aria-hidden="true" className={redondo}><Linkedin size={17} /></a>
              </li>
            </ul>
            <p className="mt-4 text-[15px] text-gray-400">{t.base}</p>
          </div>
        </div>
      </div>
    </section>
  );
}
