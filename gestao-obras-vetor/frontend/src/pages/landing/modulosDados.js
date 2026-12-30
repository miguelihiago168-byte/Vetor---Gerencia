import { ALERTA, TINTA } from './movimento';

// Identificador, nome, pergunta e descrição de cada módulo.
export const MODULOS = [
  ['painel', 'Gestão e painel', 'Como está a obra hoje?', 'Avanço, pendências e indicadores de todos os projetos em uma visão consolidada.'],
  ['plan', 'Planejamento', 'O que segura a data de entrega?', 'EAP, cronograma, Gantt e caminho crítico, com avanço físico e Curva S.'],
  ['rdo', 'Produção e campo', 'O que foi feito nesta semana?', 'RDO com atividades, quantitativos, mão de obra, ocorrências e fotos. Os relatórios diário e semanal saem dos registros.'],
  ['qual', 'Qualidade', 'Em que etapa está cada não conformidade?', 'RIR, FIQ e RNC com evidências e tratativas, do registro ao encerramento.'],
  ['sup', 'Suprimentos', 'Quem entrega melhor, e quando?', 'Solicitação, cotação, pedido e recebimento no mesmo mapa de suprimentos.'],
  ['alm', 'Almoxarifado e ativos', 'O que vai faltar na obra?', 'Entradas, saídas, saldo e histórico de movimentações, com gestão de ativos.'],
  ['hse', 'Segurança (HSE)', 'Que desvio ainda está aberto?', 'Inspeções, desvios e ocorrências de segurança, com responsável e prazo.'],
  ['adm', 'Administração', 'Quem pode ver, preencher e aprovar?', 'Mão de obra, usuários, perfis e permissões configurados por função.']
];

// Números de exemplo mostrados nas telas.
const etapas = (names, at) => names.map((t, i) => ({ t, fw: i === at ? 700 : 400, c: i > at ? '#4a6890' : TINTA, bg: i < at ? '#0051a3' : i === at ? '#00c4e7' : '#dcedf7' }));
export const pend = [['Aço do 5º pavimento sem pedido', 'Suprimentos, parado na cotação', '3 dias', ALERTA], ['RNC 031 aguardando correção', 'Qualidade, pilar P14', '2 dias', ALERTA], ['RDO de ontem sem aprovação', 'Produção e campo', 'Hoje', TINTA], ['Guarda-corpo do 3º pavimento', 'Segurança, desvio aberto', 'Hoje', TINTA]].map(([t, m, d, c]) => ({ t, m, d, c }));
export const gantt = [['1 Fundações', 0, 15, 1, 100, 0], ['2 Estrutura', 13, 45, 1, 62, 0], ['2.4 Pavimento 4', 42, 10, 1, 70, 16], ['2.5 Pavimento 5', 51, 9, 1, 0, 16], ['3 Alvenaria', 40, 32, 0, 18, 0], ['4 Instalações', 45, 38, 0, 8, 0], ['5 Fachada', 60, 34, 1, 0, 0], ['6 Entrega', 93, 7, 1, 0, 0]].map(([t, st, wd, cr, pr, ind]) => ({ t, s: st, w: wd, p: pr, in: ind, fw: ind ? 400 : 600, fg: cr ? TINTA : '#6da4d3', bg: cr ? '#a9bbd8' : '#d5e6f4' }));
export const dias = [['Seg', 16, 'Sol'], ['Ter', 15, 'Nublado'], ['Qua', 6, 'Chuva'], ['Qui', 14, 'Sol'], ['Sex', 17, 'Sol'], ['Sáb', 8, 'Sol']].map(([d, n, wt]) => ({ d, n, w: wt, h: n * 6, c: wt === 'Chuva' ? '#8fb4d6' : '#0051a3' }));
export const rnc = etapas(['Identificação', 'Registro', 'Ações', 'Correção', 'Verificação', 'Encerramento'], 3);
export const insp = [['FIQ, armação da laje do 4º pavimento', '12 de 12 itens conferidos', 'Aprovada', '#0051a3'], ['RIR, bloco cerâmico 14 × 19 × 29', 'Lote com 3% de quebra', 'Aprovado com ressalva', TINTA], ['FIQ, prumo dos pilares do 4º pavimento', '9 de 14 itens conferidos', 'Em andamento', TINTA]].map(([t, m, d, c]) => ({ t, m, d, c }));
export const compra = etapas(['Solicitação', 'Aprovação', 'Cotação', 'Pedido', 'Recebimento'], 2);
export const estoque = [['Tela soldada Q138', '72 painéis', 60, 25, 1], ['Cimento CP II', '118 sacos', 39, 30, 1], ['Aço CA-50 10 mm', '640 kg', 14, 35, 0], ['Eletroduto 25 mm', '410 m', 68, 20, 1], ['Bloco cerâmico', '3.200 un.', 52, 30, 1]].map(([t, v, pc, mn, ok]) => ({ t, v: ok ? v : v + ', abaixo do mínimo', p: pc, min: mn, c: ok ? TINTA : ALERTA, bg: ok ? '#0051a3' : ALERTA }));
export const itens = Array.from({ length: 20 }, (_, i) => ({ c: i === 6 || i === 13 ? ALERTA : '#5cb9dc' }));
export const desvios = [['Trecho sem guarda-corpo na periferia', 'Encarregado de carpintaria, prazo hoje', 'Aberto', ALERTA], ['Extintor com carga vencida', 'Almoxarifado, prazo amanhã', 'Em tratativa', TINTA], ['Fiação exposta no quadro provisório', 'Corrigido com foto anexada', 'Encerrado', '#0051a3']].map(([t, m, d, c]) => ({ t, m, d, c }));
