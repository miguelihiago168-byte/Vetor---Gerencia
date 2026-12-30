import { useEffect, useRef } from 'react';

export const TINTA = '#052766';
export const ALERTA = '#b3261e';

export const movimentoReduzido = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Prepara a seção enquanto ela ainda está abaixo da tela e dispara a animação na primeira vez em que aparece.
export function useAoAparecer(id, preparar, aparecer) {
  const acoes = useRef();
  acoes.current = { preparar, aparecer };
  useEffect(() => {
    const secao = document.getElementById(id);
    if (!secao || typeof IntersectionObserver === 'undefined' || movimentoReduzido()) return undefined;
    let estado = '';
    const observador = new IntersectionObserver((entradas) => entradas.forEach((entrada) => {
      if (movimentoReduzido()) return;
      if (!entrada.isIntersecting && !estado && entrada.boundingClientRect.top > 0) { estado = 'espera'; acoes.current.preparar(); }
      else if (entrada.isIntersecting && estado === 'espera') { estado = 'visto'; acoes.current.aparecer(); }
      else if (entrada.isIntersecting) estado = 'visto';
    }), { threshold: 0.35 });
    observador.observe(secao);
    return () => observador.disconnect();
  }, [id]);
}

// Temporizadores que se cancelam juntos e somem com o componente.
export function useTemporizadores() {
  const lista = useRef([]);
  const cancelar = () => { lista.current.forEach(clearTimeout); lista.current = []; };
  useEffect(() => cancelar, []);
  return { cancelar, depois: (acao, ms) => lista.current.push(setTimeout(acao, ms)) };
}
