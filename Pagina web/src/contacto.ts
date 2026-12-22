// Todo lo que hace falta para escribirle a Diego, en un solo lugar.
// Hay dos líneas de WhatsApp: a quien entra desde México se le muestra primero la
// mexicana y a los demás la colombiana, según la zona horaria del equipo.
import type { Idioma } from './rutas';

export const CORREO = 'dialhebl.dh@gmail.com';
export const LINKEDIN = 'https://www.linkedin.com/in/diego-alejandro-hernandez-blanco-08b64120b';

export type Linea = { id: 'mx' | 'co'; numero: string; texto: string; pais: Record<Idioma, string> };
export const LINEAS: Record<Linea['id'], Linea> = {
  mx: { id: 'mx', numero: '525647901745', texto: '+52 56 4790 1745', pais: { es: 'México', en: 'Mexico' } },
  co: { id: 'co', numero: '573216291861', texto: '+57 321 629 1861', pais: { es: 'Colombia', en: 'Colombia' } },
};

const ZONAS_MX = /^America\/(Mexico_City|Cancun|Merida|Monterrey|Matamoros|Chihuahua|Ciudad_Juarez|Ojinaga|Mazatlan|Bahia_Banderas|Hermosillo|Tijuana|Ensenada|Santa_Isabel)$/;

export function lineaCercana(): Linea {
  // al armar las páginas (sin navegador) no se sabe desde dónde entran
  if (typeof window === 'undefined') return LINEAS.co;
  try {
    return ZONAS_MX.test(Intl.DateTimeFormat().resolvedOptions().timeZone) ? LINEAS.mx : LINEAS.co;
  } catch {
    return LINEAS.co;
  }
}

export const enlaceWhatsApp = (mensaje: string, linea = lineaCercana()) =>
  `https://wa.me/${linea.numero}?text=${encodeURIComponent(mensaje)}`;

export const enlaceCorreo = (asunto: string, cuerpo = '') =>
  `mailto:${CORREO}?subject=${encodeURIComponent(asunto)}${cuerpo ? `&body=${encodeURIComponent(cuerpo)}` : ''}`;

/** El mensaje que queda escrito al abrir WhatsApp, según de dónde salió el toque. */
export const MENSAJES: Record<'general' | 'inspeccion' | 'alcaldias' | 'consultoras' | 'curriculum', Record<Idioma, string>> = {
  general: {
    es: 'Hola, Diego. Vi tu portafolio y quiero contarte un caso: ',
    en: 'Hi Diego. I saw your portfolio and want to tell you about a case: ',
  },
  inspeccion: {
    es: 'Hola, Diego. Trabajo en una empresa de inspección y quiero ver cómo sería la captura en campo con el informe automático.',
    en: 'Hi Diego. I work at an inspection company and would like to see how field capture with automatic reports would work for us.',
  },
  alcaldias: {
    es: 'Hola, Diego. Escribo de una alcaldía y quiero saber más del portal para pagar impuestos en línea.',
    en: 'Hi Diego. I am writing from a municipality and want to know more about the online tax payment portal.',
  },
  consultoras: {
    es: 'Hola, Diego. Tenemos datos de varias fuentes y buscamos un tablero o una encuesta en campo. Te cuento: ',
    en: 'Hi Diego. We have data from several sources and need a dashboard or a field survey. Let me tell you: ',
  },
  curriculum: {
    es: 'Hola, Diego. Vi tu hoja de vida y quiero hablar contigo sobre una vacante.',
    en: 'Hi Diego. I saw your resume and would like to talk to you about a position.',
  },
};

export const mensajeProyecto = (titulo: string, lang: Idioma) => (lang === 'es'
  ? `Hola, Diego. Vi el proyecto "${titulo}" en tu portafolio y me interesa algo parecido.`
  : `Hi Diego. I saw the project "${titulo}" in your portfolio and I am interested in something similar.`);
