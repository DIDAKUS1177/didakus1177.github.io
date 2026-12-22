import { useEffect, type RefObject } from 'react';

/**
 * Lo marcado con data-revela entra con un fundido al llegar a la pantalla. Solo toca lo
 * que está por debajo de ella: lo que ya se ve nunca se esconde, y sin JavaScript (o
 * con las animaciones en pausa) todo queda visible.
 */
export function useRevelar(raiz: RefObject<HTMLElement | null>) {
  useEffect(() => {
    if (document.documentElement.dataset.movimiento === 'off' || !raiz.current) return;
    const objetivos = [...raiz.current.querySelectorAll<HTMLElement>('[data-revela]')]
      .filter((el) => el.getBoundingClientRect().top > window.innerHeight);
    objetivos.forEach((el) => el.classList.add('reveal'));
    const relojes: number[] = [];
    const observador = new IntersectionObserver((datos) => {
      datos.filter((d) => d.isIntersecting).forEach((d, i) => {
        const el = d.target as HTMLElement;
        observador.unobserve(el);
        el.style.transitionDelay = `${i * 70}ms`;
        el.classList.add('reveal-in');
        relojes.push(window.setTimeout(() => {
          el.classList.remove('reveal', 'reveal-in');
          el.style.transitionDelay = '';
        }, 1000 + i * 70));
      });
    }, { rootMargin: '0px 0px -60px 0px', threshold: 0.08 });
    objetivos.forEach((el) => observador.observe(el));
    return () => {
      observador.disconnect();
      relojes.forEach((r) => window.clearTimeout(r));
      objetivos.forEach((el) => el.classList.remove('reveal', 'reveal-in'));
    };
  }, [raiz]);
}
