import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { traer } from './paginas';
import { direccion, leerLugar } from './rutas';
import './index.css';

const lugar = leerLugar(window.location.pathname, window.location.hash);
// los enlaces de antes (/#resume) quedan con su dirección nueva
window.history.replaceState(window.history.state, '', direccion(lugar).replace(/(#.*)?$/, `${window.location.search}$1`));

// Lo que ya se ve es la página armada de antemano; React la reemplaza cuando tiene todo
// para pintarla igual, así nada parpadea
traer(lugar).then(() => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App inicial={lugar} />
    </StrictMode>,
  );
  document.documentElement.classList.remove('espera-idioma');
});
