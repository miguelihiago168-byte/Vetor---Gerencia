import React from 'react';
import { Link } from 'react-router-dom';

const SECOES = [['Soluções', '#solucoes'], ['Módulos', '#modulos'], ['Resultados', '#resultados'], ['Contato', '#contato']];

// Usado no menu do celular e no rodapé.
export default function LinksDoSite({ estilo, aoClicar }) {
  return <>
    {SECOES.map(([texto, href]) => <a key={href} href={href} onClick={aoClicar} style={estilo}>{texto}</a>)}
    <Link to="/login" onClick={aoClicar} style={estilo}>Entrar</Link>
  </>;
}
