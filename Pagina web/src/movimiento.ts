// Si la página se mueve o está en pausa. Lo da App.tsx; lo cambian la barra de arriba y el juego que la tapa.
import { createContext, useContext } from 'react';

export const Movimiento = createContext<{ va: boolean; cambiar: () => void }>({ va: true, cambiar: () => {} });
export const useMovimiento = () => useContext(Movimiento);
