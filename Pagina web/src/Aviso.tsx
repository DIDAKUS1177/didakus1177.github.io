// Si una página falla al pintarse, React la quita entera y queda en blanco. Con esto se ve un aviso,
// la barra sigue sirviendo y al ir a otra página todo vuelve a funcionar.
import { Component, type ReactNode } from 'react';
import type { Idioma, Lugar } from './rutas';

type Datos = { lang: Idioma; lugar: Lugar; children: ReactNode };

export default class Aviso extends Component {
  declare props: Datos;
  declare setState: (nuevo: { fallo: boolean }) => void;
  state = { fallo: false };

  static getDerivedStateFromError() { return { fallo: true }; }

  componentDidUpdate(antes: Datos) {
    if (this.state.fallo && antes.lugar !== this.props.lugar) this.setState({ fallo: false });
  }

  render(): ReactNode {
    const { lang, children } = this.props;
    if (!this.state.fallo) return children;
    const es = lang === 'es';
    return (
      <div role="alert" className="mx-auto max-w-xl px-6 py-40 text-center">
        <p className="font-display text-4xl leading-tight">{es ? 'Esta página se trabó' : 'This page got stuck'}</p>
        <p className="mt-4 text-gray-300">{es ? 'Recárgala para seguir.' : 'Reload it to continue.'}</p>
        <button type="button" onClick={() => window.location.reload()} className="mt-8 rounded-full bg-white px-6 py-3 font-semibold text-gray-900">{es ? 'Recargar' : 'Reload'}</button>
      </div>
    );
  }
}
