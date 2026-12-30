import React, { useLayoutEffect, useState } from 'react';
import Cabecalho from './landing/Cabecalho';
import Contato from './landing/Contato';
import Fluxo from './landing/Fluxo';
import LinksDoSite from './landing/LinksDoSite';
import Modulos from './landing/Modulos';
import Obra from './landing/Obra';
import Resultados from './landing/Resultados';
import './Landing.css';

// Página pública de entrada. Reproduz o layout aprovado "Vetor, novo site - Site no computador.html".
export default function Landing() {
  const [want, setWant] = useState(['Planejamento']);
  const [done, setDone] = useState(false);
  // Ao sair pelo fim da página, a próxima tela abre no topo.
  useLayoutEffect(() => () => window.scrollTo({ top: 0, behavior: 'instant' }), []);

  return (
    <div id="inicio" className="vetor-site">
      <Cabecalho />
      <main>
        <Obra />
        <Fluxo />
        <Modulos aoPedirDemonstracao={(modulo) => { setWant([modulo]); setDone(false); }} />
        <Resultados />
        <Contato want={want} setWant={setWant} done={done} setDone={setDone} />
      </main>
      <Rodape />
    </div>
  );
}

function Rodape() {
  return (
    <footer style={{ background: '#052766', color: '#c9def2', padding: '44px 0' }}>
      <div className="v-w" style={{ display: 'flex', flexWrap: 'wrap', gap: '24px 48px', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <svg width="48" height="38" viewBox="525 73 152 121" aria-hidden="true">
            <path d="M527 75h40q7 0 11 6l46 73-22 34q-4 6-8 0z" fill="#ffffff" />
            <path d="M676 75h-30q-9 0-14 7l-23 34 16 28q4 5 8 0z" fill="#00c4e7" />
          </svg>
          <span>
            <strong style={{ display: 'block', color: '#ffffff', fontSize: 22, lineHeight: 1.1, letterSpacing: '-0.04em' }}>VETOR</strong>
            <span style={{ fontSize: 13 }}>Tecnologia que constrói resultados</span>
          </span>
        </div>
        <nav aria-label="Rodapé" style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 26px' }}>
          <LinksDoSite estilo={{ color: '#ffffff', fontSize: 14, textDecoration: 'none', padding: '11px 0' }} />
        </nav>
        <span style={{ fontSize: 13 }}>© {new Date().getFullYear()} Vetor Gestão de Obras.<br />Todos os direitos reservados.</span>
      </div>
    </footer>
  );
}
