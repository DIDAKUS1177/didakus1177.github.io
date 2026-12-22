// Qué planeta representa a cada proyecto del portafolio (la Tierra lleva a los
// tres países). Los proyectos hermanos de otro son lunas de su planeta: Titán
// (de Saturno, BHR) y Titania y Oberón (de Urano, los impuestos de Paipa).
// No importa three para no engordar el paquete principal.
export type DestinoId =
  | 'mercurio' | 'venus' | 'tierra' | 'marte' | 'jupiter' | 'saturno' | 'urano' | 'neptuno'
  | 'titan' | 'titania' | 'oberon';
export type Pais = 'España' | 'México' | 'Colombia';

export const DESTINOS: { id: DestinoId; seccion: string; color: string; es: string; en: string; pais?: Pais }[] = [
  { id: 'tierra', seccion: 'mundo', color: '#38bdf8', es: 'Mis 3 países', en: 'My 3 countries' },
  { id: 'saturno', seccion: 'proyecto-1', color: '#fcd34d', es: 'Due Diligence', en: 'Due Diligence', pais: 'España' },
  { id: 'titan', seccion: 'proyecto-10', color: '#fdba74', es: 'Encuesta café', en: 'Coffee survey', pais: 'México' },
  { id: 'jupiter', seccion: 'proyecto-2', color: '#fb923c', es: 'Reportes de inspección', en: 'Inspection reports', pais: 'Colombia' },
  { id: 'neptuno', seccion: 'proyecto-3', color: '#818cf8', es: 'Risk Compass', en: 'Risk Compass', pais: 'España' },
  { id: 'marte', seccion: 'proyecto-4', color: '#f87171', es: 'Alto Horno', en: 'Blast Furnace', pais: 'Colombia' },
  { id: 'venus', seccion: 'proyecto-5', color: '#fbbf24', es: 'KG Academy', en: 'KG Academy', pais: 'Colombia' },
  { id: 'urano', seccion: 'proyecto-6', color: '#5eead4', es: 'Portal tributario', en: 'Tax portal', pais: 'Colombia' },
  { id: 'titania', seccion: 'proyecto-8', color: '#99f6e4', es: 'Pago del predial', en: 'Tax payments', pais: 'Colombia' },
  { id: 'oberon', seccion: 'proyecto-9', color: '#2dd4bf', es: 'Gestión predial', en: 'Tax back office', pais: 'Colombia' },
];
// Mercurio se queda sin proyecto: es solo parte del paisaje.

export const planetaDeProyecto = (id: string) => DESTINOS.find((d) => d.seccion === `proyecto-${id}`);

// En computador llena lo que queda de la primera pantalla, debajo del título
export const ALTO_SISTEMA = 'h-[540px] sm:h-[clamp(500px,calc(100svh-10rem),740px)]';

/** Baja hasta la sección y, si es una tarjeta, la marca con un destello. */
export function irA(seccion: string, color: string, suave = true) {
  const el = document.getElementById(seccion);
  if (!el) return;
  const quieto = document.documentElement.dataset.movimiento === 'off';
  el.scrollIntoView({ behavior: quieto || !suave ? 'instant' : 'smooth', block: 'start' });
  el.focus({ preventScroll: true });
  if (seccion === 'mundo') return;
  el.style.setProperty('--llegada', color);
  el.classList.remove('llegada');
  void el.offsetWidth;
  el.classList.add('llegada');
}
