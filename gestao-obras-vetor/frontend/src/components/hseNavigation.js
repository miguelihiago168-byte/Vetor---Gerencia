export const hseSections = [
  { id: 'visao', label: 'Visão geral', group: 'Acompanhar', description: 'Veja as pendências, a situação das pessoas e a prevenção na obra.' },
  { id: 'relatorios', label: 'Relatórios', group: 'Acompanhar', description: 'Consulte e exporte os registros da obra por período.' },
  { id: 'riscos', label: 'Gestão de riscos', group: 'Prevenção em campo', description: 'Identifique os perigos, avalie os riscos e acompanhe as medidas de controle.' },
  { id: 'apr', label: 'APR', title: 'Análise preliminar de riscos', group: 'Prevenção em campo', description: 'Prepare, revise e aprove as análises de cada atividade.' },
  { id: 'pt', label: 'Permissões de trabalho', group: 'Prevenção em campo', flag: 'pt', description: 'Emita e acompanhe as permissões vinculadas a uma APR aprovada.' },
  { id: 'inspecoes', label: 'Inspeções', group: 'Prevenção em campo', description: 'Prepare checklists, faça inspeções e registre os desvios encontrados.' },
  { id: 'dds', label: 'DDS', title: 'Diálogo diário de segurança', group: 'Prevenção em campo', flag: 'dds', description: 'Registre o tema, os participantes e o reconhecimento de cada diálogo.' },
  { id: 'acoes', label: 'Observações e ações', group: 'Tratamento e ocorrências', description: 'Registre observações e acompanhe o tratamento com responsável e prazo.' },
  { id: 'incidentes', label: 'Incidentes e acidentes', group: 'Tratamento e ocorrências', flag: 'incidentes', description: 'Registre e acompanhe as ocorrências com acesso restrito às pessoas autorizadas.' },
  { id: 'ambiente', label: 'Meio ambiente', group: 'Tratamento e ocorrências', flag: 'ambiente', description: 'Acompanhe ocorrências ambientais, medidas de tratamento e resíduos.' },
  { id: 'treinamentos', label: 'Treinamentos', group: 'Pessoas e recursos', flag: 'treinamentos', description: 'Acompanhe capacitações, certificados, validades e validações.' },
  { id: 'equipamentos', label: 'EPI e EPC', group: 'Pessoas e recursos', flag: 'equipamentos', description: 'Registre entregas de proteção individual e verificações de proteção coletiva.' },
  { id: 'pessoas', label: 'Pessoas', group: 'Pessoas e recursos', legacy: true, description: 'Gerencie o cadastro de pessoas e a classificação da mão de obra da empresa.' },
  { id: 'funcoes', label: 'Funções', group: 'Pessoas e recursos', legacy: true, description: 'Organize as funções utilizadas no cadastro e no planejamento da mão de obra.' },
  { id: 'planejamento', label: 'Planejamento de efetivo', group: 'Pessoas e recursos', planning: true, description: 'Planeje a mão de obra e consulte a previsão de efetivo por período.' },
  { id: 'configuracoes', label: 'Configurações', group: 'Administração da obra', description: 'Organize os vínculos, requisitos, documentos e responsáveis da obra.' },
];

export function getHseGroups(access = {}) {
  const sections = hseSections.filter(section => (!section.flag || access[section.flag])
    && (!section.legacy || access.legacy)
    && (!section.planning || access.legacy || access.manage));
  return [...new Set(sections.map(section => section.group))].map(label => ({
    label, sections: sections.filter(section => section.group === label),
  }));
}
