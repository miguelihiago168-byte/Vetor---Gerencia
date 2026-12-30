import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import LinksDoSite from './LinksDoSite';

const SECOES = ['solucoes', 'modulos', 'resultados', 'contato'];

export default function Cabecalho() {
  const [menu, setMenu] = useState(false);
  const [secao, setSecao] = useState('');

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return undefined;
    const observador = new IntersectionObserver((entradas) => entradas.forEach(({ target, isIntersecting }) => {
      setSecao((atual) => (isIntersecting ? target.id : atual === target.id ? '' : atual));
    }), { rootMargin: '-45% 0px -50% 0px' });
    SECOES.forEach((id) => observador.observe(document.getElementById(id)));
    return () => observador.disconnect();
  }, []);

  const marca = (id) => (secao === id ? '#00c4e7' : 'transparent');

  return (
    <header style={{ position: 'sticky', top: 0, zIndex: 10, background: '#ffffff', borderBottom: '1px solid #d3e5f1' }}>
      <div className="v-w" style={{ display: 'flex', alignItems: 'center', gap: 'clamp(10px, 1.8vw, 24px)', minHeight: 72 }}>
        <a href="#inicio" style={{ display: 'flex', alignItems: 'center', gap: 12, textDecoration: 'none', color: '#052766', marginRight: 'auto' }}>
          <svg width="44" height="35" viewBox="525 73 152 121" aria-hidden="true" style={{ flex: 'none' }}>
            <path d="M527 75h40q7 0 11 6l46 73-22 34q-4 6-8 0z" fill="#002458" />
            <path d="M676 75h-30q-9 0-14 7l-23 34 16 28q4 5 8 0z" fill="#00c4e7" />
          </svg>
          <span style={{ display: 'flex', flexDirection: 'column' }}>
            <span style={{ fontSize: 23, fontWeight: 700, lineHeight: 1, letterSpacing: '-0.04em' }}>VETOR</span>
            <span className="v-desk" style={{ fontSize: 11, fontWeight: 500, lineHeight: 1.5, color: '#1d4a86' }}>Gerenciamento, consultoria e tecnologia</span>
          </span>
        </a>
        <nav className="v-nav" aria-label="Navegação principal" style={{ display: 'flex', gap: 30 }}>
          <a href="#solucoes" style={{ borderColor: marca('solucoes') }}>Soluções</a>
          <a href="#modulos" style={{ borderColor: marca('modulos') }}>Módulos</a>
          <a href="#resultados" style={{ borderColor: marca('resultados') }}>Resultados</a>
          <a href="#contato" style={{ borderColor: marca('contato') }}>Contato</a>
        </nav>
        <Link className="v-b v-o v-desk" to="/login" style={{ minHeight: 44, padding: '0 20px', fontSize: 14 }}>Entrar</Link>
        <a className="v-b v-p" href="#contato" style={{ minHeight: 44, padding: '0 18px', fontSize: 14 }}>Demonstração</a>
        <button className="v-b v-o v-only" type="button" aria-label={menu ? 'Fechar menu' : 'Abrir menu'} aria-expanded={menu} onClick={() => setMenu(!menu)} style={{ flex: 'none', minHeight: 44, width: 44, padding: 0 }}>
          <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <path className="v-t" d={menu ? 'M4 4L16 16M16 4L4 16' : 'M2 5H18M2 10H18M2 15H18'} />
          </svg>
        </button>
      </div>
      {menu && (
        <nav className="v-w v-only v-in" aria-label="Menu" style={{ flexDirection: 'column', paddingBottom: 14 }}>
          <LinksDoSite aoClicar={() => setMenu(false)} estilo={{ padding: '13px 0', borderTop: '1px solid #d3e5f1', color: '#052766', fontWeight: 600, textDecoration: 'none' }} />
        </nav>
      )}
    </header>
  );
}
