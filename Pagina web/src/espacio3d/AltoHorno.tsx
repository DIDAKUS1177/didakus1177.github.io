// El alto horno en 3D de la tarjeta de la plataforma académica.
import Escena, { type Parte } from './Escena';
import type { ParteHorno } from './escenaHorno';

const PARTES: Parte<ParteHorno>[] = [
  { id: 'skips', es: 'Skips', en: 'Skips', siempre: true },
  { id: 'campanas', es: 'Doble campana', en: 'Double bell' },
  { id: 'tragante', es: 'Tragante', en: 'Throat' },
  { id: 'cuba', es: 'Cuba: coque y mineral', en: 'Stack: coke and ore' },
  { id: 'etalajes', es: 'Zona cohesiva', en: 'Cohesive zone' },
  { id: 'toberas', es: 'Toberas', en: 'Tuyeres', siempre: true },
  { id: 'crisol', es: 'Crisol', en: 'Hearth' },
  { id: 'arrabio', es: 'Arrabio', en: 'Hot metal', siempre: true },
  { id: 'escoria', es: 'Escoria', en: 'Slag', siempre: true },
  { id: 'estufas', es: 'Estufas', en: 'Stoves' },
];

export default function AltoHorno({ lang }: { lang: 'es' | 'en' }) {
  const es = lang === 'es';
  return (
    <Escena
      lang={lang}
      partes={PARTES}
      cargar={() => import('./escenaHorno').then((m) => m.crearAltoHorno)}
      titulo={es ? 'El alto horno por dentro' : 'Inside the blast furnace'}
      texto={es
        ? 'La carga sube en los skips y baja en capas de coque y mineral. Por las toberas entra el aire caliente, y abajo se sacan el arrabio y la escoria.'
        : 'The charge goes up in the skips and descends in layers of coke and ore. Hot air enters through the tuyeres, and hot metal and slag are tapped at the bottom.'}
      aria={es
        ? 'Alto horno en 3D: los skips suben la carga, las capas de coque y mineral bajan y por abajo salen el arrabio y la escoria'
        : '3D blast furnace: skips lift the charge, coke and ore layers descend, and hot metal and slag come out at the bottom'}
      espera={es ? 'Encendiendo el alto horno…' : 'Firing up the blast furnace…'}
      altura="h-[430px] sm:h-[560px]"
      fondo="radial-gradient(55% 45% at 62% 82%, rgba(255,110,30,.20), transparent 70%), radial-gradient(70% 60% at 30% 12%, rgba(86,108,196,.22), transparent 70%), #0a0c14"
    />
  );
}
