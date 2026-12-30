import { useEffect, useRef, useState } from 'react';

export const RECAPTCHA_SITE_KEY = import.meta.env.VITE_RECAPTCHA_SITE_KEY || '';

// Mostra a verificação do Google em `area` enquanto o formulário estiver na tela.
export default function useRecaptcha(ativo) {
  const area = useRef(null);
  const widget = useRef(null);
  const [token, setToken] = useState('');
  const [erro, setErro] = useState('');

  useEffect(() => {
    if (!RECAPTCHA_SITE_KEY || !ativo) return undefined;
    let cancelado = false;
    const falhou = () => { setToken(''); setErro('Não foi possível carregar a verificação. Tente novamente.'); };
    const mostrar = () => window.grecaptcha?.ready(() => {
      if (cancelado || !area.current || widget.current !== null) return;
      widget.current = window.grecaptcha.render(area.current.appendChild(document.createElement('div')), {
        sitekey: RECAPTCHA_SITE_KEY,
        size: area.current.clientWidth < 304 ? 'compact' : 'normal',
        callback: (valor) => { setToken(valor); setErro(''); },
        'expired-callback': () => setToken(''),
        'error-callback': falhou,
      });
    });
    let script = document.getElementById('google-recaptcha-script');
    if (!script) {
      script = document.createElement('script');
      script.id = 'google-recaptcha-script'; script.src = 'https://www.google.com/recaptcha/api.js?render=explicit'; script.async = true;
      document.head.appendChild(script);
    }
    if (window.grecaptcha?.ready) mostrar(); else { script.addEventListener('load', mostrar); script.addEventListener('error', falhou); }
    return () => { cancelado = true; widget.current = null; setToken(''); script.removeEventListener('load', mostrar); script.removeEventListener('error', falhou); };
  }, [ativo]);

  const reiniciar = () => { setToken(''); if (widget.current !== null) window.grecaptcha.reset(widget.current); };
  return { area, token, erro, reiniciar };
}
