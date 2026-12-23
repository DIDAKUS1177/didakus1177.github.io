// Cuándo se abre y cuándo se tapa la piquera. Aparte de la escena para que los paneles lo usen
// sin traerse todo el 3D.

/** Nivel del crisol, donde 1 es lleno: entre estos dos se debe abrir. */
export const ABRIR = [1.08, 1.4] as const;
/** Aquí la escoria ya alcanza las toberas y hay que abrir como sea. */
export const DESBORDE = 1.62;
/** Por debajo de este nivel casi no queda líquido, y ya se puede tapar. */
export const TAPAR = 0.2;
/** Segundos del juego que tarda en vaciarse, y los que aguanta después soplando gas. */
export const DURA_COLADA = 11;
export const SOPLA = 4;
/** Segundos desde que rompe la arcilla hasta que la taponadora puede entrar: antes sigue ahí la perforadora. */
export const LISTA = 1.8;
/** Metros de arcilla que atraviesa la perforadora: en planta, de 10 a 12 minutos (Gozeling, 1984). */
export const LARGO_PIQUERA = 2.5;

export type Cierre = 'bien' | 'antes' | 'tarde';
export const alAbrir = (nivel: number): Cierre => (nivel < ABRIR[0] ? 'antes' : nivel > ABRIR[1] ? 'tarde' : 'bien');
/** `corre` son los segundos desde que se rompió la arcilla. */
export const alTapar = (nivel: number, corre: number): Cierre => (corre > DURA_COLADA + 1.6 ? 'tarde' : nivel > TAPAR ? 'antes' : 'bien');
