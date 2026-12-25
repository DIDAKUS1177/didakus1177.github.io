// Cuándo se abre y cuándo se tapa la piquera, y qué pasa si se hace tarde. Aparte de la escena
// para que los paneles lo usen sin traerse todo el 3D.

/** Nivel del crisol, donde 1 es lleno: entre estos dos se debe abrir. */
export const ABRIR = [1.08, 1.4] as const;
/** Aquí la escoria ya tapó todas las toberas, el arrabio que viene debajo las alcanza y quema una. */
export const DESBORDE = 1.62;
/** Y aquí, un par de segundos después, se perfora como sea. */
export const TOPE = 1.7;
/** Por debajo de este nivel casi no queda líquido, y ya se puede tapar. */
export const TAPAR = 0.2;
/** Segundos del juego que tarda en vaciarse, y los que aguanta después soplando gas. */
export const DURA_COLADA = 11;
export const SOPLA = 7;
/** Desde aquí ya se tapó tarde: es cuando el gas empieza a comerse la piquera. */
const TARDE = DURA_COLADA + 1.6;
/** Segundos desde que rompe la arcilla hasta que la taponadora puede entrar: antes sigue ahí la perforadora. */
export const LISTA = 1.8;
/** Metros de arcilla que atraviesa la perforadora: en planta, de 10 a 12 minutos (Gozeling, 1984). */
export const LARGO_PIQUERA = 2.5;

const entre = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));

export const TOBERAS = 9;
/** En qué orden las va tapando la escoria: primero las dos del corte, que son las que se ven por dentro. */
export const TURNO_TOBERA = [0, 8, 4, 2, 6, 1, 7, 3, 5];
/** Cuántas toberas alcanzó la escoria: empieza al pasar de la franja, y antes del desborde ya son todas. */
export const tapadas = (nivel: number) => Math.round(TOBERAS * entre((nivel - ABRIR[1]) / 0.18, 0, 1));
/** El calor que se pierde con esas toberas tapadas, contado en kg de coque por tonelada. */
export const perdidaPor = (toberas: number) => 5 * toberas;
/** Cuánto se ha comido el gas a la piquera, de 0 a 1. `corre` son los segundos desde que se abrió. */
export const desgaste = (corre: number) => entre((corre - TARDE) / (DURA_COLADA + SOPLA - TARDE), 0, 1);

export type Cierre = 'bien' | 'antes' | 'tarde';
export const alAbrir = (nivel: number): Cierre => (nivel < ABRIR[0] ? 'antes' : tapadas(nivel) > 0 ? 'tarde' : 'bien');
/** `corre` son los segundos desde que se rompió la arcilla. */
export const alTapar = (nivel: number, corre: number): Cierre => (corre > TARDE ? 'tarde' : nivel > TAPAR ? 'antes' : 'bien');
