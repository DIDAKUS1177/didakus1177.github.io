// Lee el resultado de la colada y lo explica: qué pasó, por qué y qué mover. Los "cada
// 100 kg" salen de volver a calcular el balance con ese cambio, no de una tabla fija.
import { calcular, type MaterialId, type Receta, type Resultado, type Viento } from './balance';
import { cifra as n } from '../../cifra';
import type { Etapa } from './escena';
import { FICHAS_MATERIAL } from './materiales';
import type { Colada } from './misiones';
import { mediaDe, TAMANOS } from './tamanos';

export type Frase = { tono: 'bien' | 'ojo' | 'dato'; es: string; en: string };

/** Cuánto cambia algo por cada 100 kg más de ese material en la carga. */
export function porCien(receta: Receta, viento: Viento, m: MaterialId, mirar: (r: Resultado) => number) {
  const a = calcular(receta, viento);
  const b = calcular({ ...receta, [m]: receta[m] + 100 }, viento);
  return a && b ? mirar(b) - mirar(a) : 0;
}

export function explicar(r: Resultado, receta: Receta, viento: Viento, colada?: Colada): Frase[] {
  const f: Frase[] = [];
  const { arrabio, escoria, coque, reparto } = r;
  const pct = (x: number) => n(100 * x);
  const lleva = n(coque.porTonelada);
  const pide = n(coque.necesario - 0.88 * viento.carbon);
  const grados = n(arrabio.temperatura);
  const si = n(arrabio.pct.Si, 2);
  const b2 = n(escoria.b2, 2);

  if (r.estado === 'helado') f.push({
    tono: 'ojo',
    es: `El horno se enfrió. Esta carga pedía ${pide} kg de coque por tonelada y llevaba ${lleva}. Sin calor la escoria no corre y el hierro se queda adentro.`,
    en: `The furnace went cold. This charge needed ${pide} kg of coke per tonne and carried ${lleva}. Without heat the slag will not run and the iron stays inside.`,
  });
  else if (r.estado === 'frio') f.push({
    tono: 'ojo',
    es: `Faltó calor: la carga pedía ${pide} kg de coque por tonelada y llevaba ${lleva}. El arrabio salió a ${grados} °C, y en un horno frío la escoria retiene menos azufre.`,
    en: `Not enough heat: the charge needed ${pide} kg of coke per tonne and carried ${lleva}. The iron came out at ${grados} °C, and in a cold furnace the slag holds less sulfur.`,
  });
  else if (r.estado === 'bien') f.push({
    tono: 'bien',
    es: `El calor quedó en su punto: la carga pedía ${pide} kg de coque por tonelada y llevaba ${lleva}.`,
    en: `The heat was right: the charge needed ${pide} kg of coke per tonne and carried ${lleva}.`,
  });
  else f.push({
    tono: r.estado === 'pasado' ? 'ojo' : 'dato',
    es: `Sobró coque: la carga pedía ${pide} kg por tonelada y llevaba ${lleva}. Ese calor de más redujo sílice, y el silicio del arrabio subió a ${si} %.`,
    en: `There was coke to spare: the charge needed ${pide} kg per tonne and carried ${lleva}. The extra heat reduced silica, and silicon in the iron rose to ${si}%.`,
  });

  if (r.estado !== 'helado' && colada) {
    if (colada.abierta === 'antes') f.push({
      tono: 'dato',
      es: 'Perforaste antes de que el crisol se llenara, así que habrá que volver a abrir la piquera más pronto.',
      en: 'You drilled before the hearth was full, so the taphole will have to be opened again sooner.',
    });
    if (colada.abierta === 'tarde') f.push({
      tono: 'ojo',
      es: 'Perforaste tarde: el líquido subió hasta las toberas. Ahí le estorba al viento y aumenta el riesgo de que una se queme y suelte agua.',
      en: 'You drilled late: the liquid rose as far as the tuyeres. There it gets in the way of the blast and raises the risk that one burns and leaks water.',
    });
    if (colada.tapada === 'antes') f.push({
      tono: 'dato',
      es: `Tapaste antes de tiempo. Quedó adentro cerca del ${n(100 * (1 - colada.salio))}\u00a0% de lo que había en el crisol, y sale en la próxima colada.`,
      en: `You plugged too early. About ${n(100 * (1 - colada.salio))}% of what was in the hearth stayed inside and comes out in the next cast.`,
    });
    if (colada.tapada === 'tarde') f.push({
      tono: 'ojo',
      es: 'Tapaste tarde. Con el crisol vacío, lo que sale por la piquera es gas a presión que desgasta el agujero y el canal.',
      en: 'You plugged late. With the hearth empty, what comes out of the taphole is pressurized gas that wears away the hole and the runner.',
    });
  }

  const cal = Math.abs(porCien(receta, viento, 'caliza', (x) => x.escoria.b2));
  if (escoria.b2 < 1.05) f.push({
    tono: 'ojo',
    es: `La escoria salió ácida (basicidad ${b2}): hay poca cal para tanta sílice y por eso retiene poco azufre. Cada 100 kg de caliza por carga suben la basicidad unos ${n(cal, 2)}.`,
    en: `The slag came out acid (basicity ${b2}): there is too little lime for that much silica, so it holds little sulfur. Every 100 kg of limestone per charge raises the basicity by about ${n(cal, 2)}.`,
  });
  else if (escoria.b2 > 1.28) f.push({
    tono: 'ojo',
    es: `La escoria salió muy básica (${b2}). Limpia bien el azufre, pero empieza a formar cristales y se vuelve pastosa cuando se enfría. Cada 100 kg menos de caliza la bajan unos ${n(cal, 2)}.`,
    en: `The slag came out very basic (${b2}). It cleans the sulfur well, but crystals start to form and it turns pasty as it cools. Every 100 kg less limestone lowers it by about ${n(cal, 2)}.`,
  });

  if (escoria.pct.Al2O3 > 15.5) f.push({
    tono: escoria.viscosidad > 0.35 ? 'ojo' : 'dato',
    es: `La escoria tiene ${n(escoria.pct.Al2O3, 1)} % de alúmina y una viscosidad cercana a ${n(escoria.viscosidad, 2)} Pa·s. La dolomita le sube la magnesia y la vuelve más fluida.`,
    en: `The slag has ${n(escoria.pct.Al2O3, 1)}% alumina and a viscosity near ${n(escoria.viscosidad, 2)} Pa·s. Dolomite raises its magnesia and makes it more fluid.`,
  });
  if (arrabio.pct.P > 0.15) f.push({
    tono: 'ojo',
    es: `El fósforo quedó en ${n(arrabio.pct.P, 2)} %. En el alto horno no hay cómo quitarlo: el ${pct(reparto.P.arrabio)} % del que entró está en el arrabio. Solo baja si entra menos.`,
    en: `Phosphorus ended up at ${n(arrabio.pct.P, 2)}%. A blast furnace cannot remove it: ${pct(reparto.P.arrabio)}% of what went in is in the iron. It only drops if less goes in.`,
  });
  if (viento.carbon > 0 && r.viento.llama < 2000) f.push({
    tono: 'ojo',
    es: `La llama de las toberas bajó a ${n(r.viento.llama)} °C. El carbón inyectado la enfría: sube el oxígeno o la temperatura del viento.`,
    en: `The tuyere flame dropped to ${n(r.viento.llama)} °C. Injected coal cools it: raise the oxygen or the blast temperature.`,
  });
  if (receta.caliza + receta.dolomita > 900) f.push({
    tono: 'dato',
    es: `Van ${n(receta.caliza + receta.dolomita)} kg de carbonatos crudos por carga. Descomponerlos dentro del horno cuesta coque; el sínter trae la cal ya cocida.`,
    en: `There are ${n(receta.caliza + receta.dolomita)} kg of raw carbonates per charge. Breaking them down inside the furnace costs coke; sinter brings its lime already burned.`,
  });
  const azufre = (10 * r.entra.S) / (arrabio.kg / 100);
  f.push({
    tono: arrabio.pct.S <= 0.04 ? 'bien' : 'dato',
    es: `Entraron ${n(azufre, 1)} kg de azufre por tonelada, casi todo con el coque. La escoria se llevó el ${pct(reparto.S.escoria)} % y en el arrabio quedó ${n(arrabio.pct.S, 3)} %.`,
    en: `${n(azufre, 1)} kg of sulfur per tonne went in, nearly all of it with the coke. The slag took ${pct(reparto.S.escoria)}% and the iron kept ${n(arrabio.pct.S, 3)}%.`,
  });
  return f.slice(0, 6);
}

const ARTICULO: Record<MaterialId, string> = {
  coque: 'El', sinter: 'El', mineral: 'El', pellets: 'Los', oolitico: 'El', caliza: 'La', dolomita: 'La', cuarcita: 'La',
};

/** El recorrido de un material, desde su tolva hasta la capa que forma. */
export function camino(e: Etapa, m: MaterialId): { es: string; en: string } {
  const f = FICHAS_MATERIAL[m];
  const media = mediaDe(m);
  const { fracciones } = TAMANOS[m];
  const [de, a] = [n(fracciones[fracciones.length - 1].de), n(fracciones[0].a)];
  if (m === 'coque') {
    if (e === 'pesa') return {
      es: 'Se abre la compuerta, una criba le quita los finos y la tolva pesadora marca cuánto va cayendo.',
      en: 'The gate opens, a screen takes out the fines and the weigh hopper shows how much has fallen in.',
    };
    if (e === 'vierte') return {
      es: 'El coque baja por una canaleta directo al skip. No viaja en el carro báscula porque cada caída lo rompe.',
      en: 'The coke slides down a chute straight into the skip. It does not ride in the scale car because every drop breaks it.',
    };
  }
  switch (e) {
    case 'pesa': return {
      es: 'El carro báscula se para debajo de la tolva, se abre la compuerta y la aguja va marcando cuánto cae.',
      en: 'The scale car stops under the bin, the gate opens and the needle shows how much falls in.',
    };
    case 'lleva': return { es: 'Con el peso exacto, corre por la vía hasta el foso de los skips.', en: 'With the exact weight, it runs along the track to the skip pit.' };
    case 'vierte': return { es: 'Abre el fondo y descarga por la canaleta en el skip que espera abajo.', en: 'It opens its bottom and unloads through the chute into the skip waiting below.' };
    case 'sube': return { es: 'El malacate jala el skip por el puente inclinado. Mientras uno sube, el otro baja vacío.', en: 'The hoist pulls the skip up the inclined bridge. While one goes up, the other comes down empty.' };
    case 'campanas': return {
      es: 'El skip se vuelca arriba. Primero abre la campana chica y, cuando ya cerró, abre la grande: así el gas no se escapa.',
      en: 'The skip tips at the top. The small bell opens first and, once it has closed, the large one opens, so the gas does not escape.',
    };
    default: {
      const varios = m === 'pellets';
      return {
        es: `${ARTICULO[m]} ${f.es.toLowerCase()}, ${media === null ? `de entre ${de} y ${a} mm` : `de unos ${n(media)} mm en promedio`}, ${varios ? 'caen sobre la carga y forman' : 'cae sobre la carga y forma'} una capa nueva.`,
        en: `${f.en}, ${media === null ? `between ${de} and ${a} mm` : `about ${n(media)} mm on average`}, ${varios ? 'fall on the burden and form' : 'falls on the burden and forms'} a new layer.`,
      };
    }
  }
}

/** Lo que va pasando mientras la carga sube y baja. `k` es el viaje, de 1 a 12; en el 0 se llena el primer skip. */
export function relato(k: number, receta: Receta): { es: string; en: string; formula?: string } {
  if (k <= 0) return {
    es: 'El coque pasa por una criba, se pesa y cae directo al skip. Mientras menos caídas, menos se rompe.',
    en: 'The coke crosses a screen, is weighed and drops straight into the skip. The fewer the drops, the less it breaks.',
  };
  if (k <= 1) return {
    es: 'Mientras sube, el carro báscula pesa el mineral y los fundentes y los descarga en el otro skip.',
    en: 'As it goes up, the scale car weighs the ore and the fluxes and unloads them into the other skip.',
  };
  if (k <= 2) return {
    es: 'Ahora suben el mineral y los fundentes. Las dos campanas nunca se abren a la vez: así el gas no se escapa.',
    en: 'Now the ore and fluxes go up. The two bells never open at once, so the gas does not escape.',
  };
  if (k <= 3) return {
    es: 'El coque y el mineral van en capas aparte para que el gas tenga por dónde pasar.',
    en: 'Coke and ore go in separate layers so the gas has a way through.',
  };
  if (k <= 5) return {
    es: 'Arriba, entre 500 y 950 °C, el monóxido de carbono que sube le quita el oxígeno al mineral.',
    en: 'Near the top, between 500 and 950 °C, the rising carbon monoxide strips the oxygen from the ore.',
    formula: 'Fe₂O₃ + 3 CO → 2 Fe + 3 CO₂',
  };
  if (k <= 7 && receta.caliza + receta.dolomita > 0) return {
    es: 'Hacia los 900 °C la caliza se descompone. Queda la cal, que después atrapa la sílice.',
    en: 'Around 900 °C the limestone breaks down. It leaves the lime that will later capture the silica.',
    formula: 'CaCO₃ → CaO + CO₂',
  };
  if (k <= 9) return {
    es: 'En la zona cohesiva el mineral se ablanda y se funde. El metal y la escoria gotean por entre el coque, que sigue sólido.',
    en: 'In the cohesive zone the ore softens and melts. Metal and slag drip through the coke, which stays solid.',
    formula: 'FeO + C → Fe + CO',
  };
  if (k <= 11) return {
    es: 'Frente a las toberas el viento caliente quema el coque a más de 2000 °C. De ahí salen el calor y el gas de todo el horno.',
    en: 'In front of the tuyeres the hot blast burns coke above 2000 °C. All the heat and gas in the furnace come from there.',
    formula: '2 C + O₂ → 2 CO',
  };
  return {
    es: 'En el crisol la escoria flota sobre el arrabio. Al rozarse, la cal le saca el azufre.',
    en: 'In the hearth the slag floats on the iron. Where they touch, the lime draws the sulfur out.',
    formula: '[S] + CaO + C → CaS + CO',
  };
}
