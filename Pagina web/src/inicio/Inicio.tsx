import { useRef } from 'react';
import type { Vista } from '../paginas';
import { useRevelar } from '../useRevelar';
import Analisis from './Analisis';
import ComoTrabajo from './ComoTrabajo';
import Contacto from './Contacto';
import Herramientas from './Herramientas';
import Portada from './Portada';
import QuienSoy from './QuienSoy';
import Servicios from './Servicios';

const Inicio: Vista = ({ lang }) => {
  const raiz = useRef<HTMLDivElement>(null);
  useRevelar(raiz);
  return (
    <div ref={raiz}>
      <Portada lang={lang} />
      <Servicios lang={lang} />
      <Analisis lang={lang} />
      <ComoTrabajo lang={lang} />
      <QuienSoy lang={lang} />
      <Herramientas lang={lang} />
      <Contacto lang={lang} />
    </div>
  );
};
export default Inicio;
