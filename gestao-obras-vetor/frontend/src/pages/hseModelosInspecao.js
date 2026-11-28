// Sugestões editáveis para revisão por profissional responsável antes da ativação.
// Referências: Fundacentro/RTPs e Plano de Segurança em Obras da SUDECAP/PBH.
const modelos = [
  ['canteiro', 'Canteiro e frente de serviço', 'Geral', [
    'A área e as vias de circulação estão organizadas e desobstruídas?',
    'Os acessos, desníveis e áreas de risco estão sinalizados e protegidos?',
    'A equipe conhece os riscos e controles definidos para a atividade?',
    'As proteções coletivas e os EPIs previstos estão disponíveis e em condições de uso?',
    'Ferramentas, materiais e equipamentos estão armazenados de forma segura?',
    'Água, instalações sanitárias e recursos de emergência estão disponíveis?'
  ]],
  ['altura', 'Trabalho em altura e andaimes', 'Altura', [
    'A atividade foi planejada e os controles e autorizações aplicáveis foram verificados?',
    'A equipe está autorizada e orientada para a atividade?',
    'Plataformas, acessos, guarda-corpos e rodapés estão íntegros e estáveis?',
    'O sistema contra quedas e seus pontos de ancoragem foram inspecionados?',
    'A área inferior está isolada contra queda de pessoas e materiais?',
    'As condições do ambiente e os recursos de resgate são adequados?'
  ]],
  ['escavacao', 'Escavações e fundações', 'Escavação', [
    'Interferências subterrâneas e condições do terreno foram identificadas?',
    'A escavação possui proteção, isolamento e sinalização adequados?',
    'Taludes, escoramentos e estabilidade foram avaliados por responsável competente?',
    'Há acesso e saída seguros para os trabalhadores?',
    'Materiais e equipamentos estão afastados da borda conforme planejamento?',
    'Água, atmosfera e condições após chuva ou alteração foram verificadas?'
  ]],
  ['eletrica', 'Instalações e serviços elétricos', 'Elétrica', [
    'A equipe possui autorização e orientação aplicáveis ao serviço?',
    'Os circuitos foram identificados e as medidas de desenergização e bloqueio verificadas?',
    'Quadros, cabos, tomadas e conexões estão íntegros e protegidos?',
    'Aterramento e dispositivos de proteção aplicáveis foram verificados?',
    'O acesso às partes energizadas está controlado e sinalizado?',
    'Ferramentas, instrumentos e EPIs adequados estão em condições de uso?'
  ]],
  ['equipamentos', 'Máquinas, veículos e equipamentos móveis', 'Equipamentos', [
    'O operador está autorizado e realizou a verificação antes do uso?',
    'Freios, comandos, alarmes, luzes e dispositivos de segurança funcionam?',
    'Pneus, proteções, mangueiras e componentes visíveis estão íntegros?',
    'Há vazamentos, danos ou condições que impeçam a operação segura?',
    'A área de manobra está isolada e a circulação de pedestres está controlada?',
    'O equipamento e sua capacidade são adequados à tarefa e ao terreno?'
  ]],
  ['cargas', 'Içamento e movimentação de cargas', 'Movimentação de cargas', [
    'O plano de movimentação e as capacidades dos equipamentos foram conferidos?',
    'Operador, sinaleiro e equipe estão autorizados e alinhados sobre a manobra?',
    'Cintas, cabos, ganchos e acessórios foram inspecionados e identificados?',
    'O apoio do equipamento e as condições do terreno são adequados?',
    'A trajetória está livre de interferências e a área está isolada?',
    'A carga está estável, corretamente presa e sem pessoas sob sua trajetória?'
  ]],
  ['quente', 'Soldagem, corte e trabalho a quente', 'Trabalho a quente', [
    'A área e os controles previstos para o trabalho a quente foram verificados?',
    'Materiais combustíveis foram removidos ou protegidos?',
    'Equipamentos, cabos, mangueiras e conexões estão íntegros?',
    'Cilindros estão fixados, protegidos e armazenados com segurança?',
    'Ventilação, proteção contra fagulhas e isolamento da área são adequados?',
    'Meios de combate a incêndio e acompanhamento após o serviço estão previstos?'
  ]],
  ['ferramentas', 'Ferramentas manuais e portáteis', 'Ferramentas', [
    'A ferramenta é adequada para a tarefa e está em boas condições?',
    'Cabos, plugues, conexões e carcaças não apresentam danos?',
    'Proteções, gatilhos e dispositivos de segurança estão instalados e funcionando?',
    'Discos, acessórios e consumíveis são compatíveis e estão íntegros?',
    'A alimentação está isolada antes de ajustes ou troca de acessórios?',
    'A área de trabalho e os EPIs são adequados ao risco da operação?'
  ]],
  ['ambiental', 'Inspeção ambiental da frente', 'Ambiental', [
    'Resíduos estão segregados, identificados e acondicionados adequadamente?',
    'Produtos químicos e combustíveis estão identificados e protegidos contra vazamentos?',
    'Há contenção e materiais para resposta a derramamentos onde necessário?',
    'Solo, drenagens e corpos d’água estão protegidos contra contaminação?',
    'Poeira, ruído e emissões estão controlados conforme planejamento?',
    'A área está limpa e os resíduos têm destinação definida?'
  ]],
  ['fotovoltaica', 'Montagem eletromecânica e solar', 'Montagem', [
    'Projeto, sequência de montagem e riscos da frente foram conferidos?',
    'Estruturas e materiais estão estáveis e armazenados com segurança?',
    'Ferramentas e equipamentos de movimentação são adequados e foram inspecionados?',
    'Proteções contra cortes, quedas e projeção estão disponíveis?',
    'Cabos, conectores e partes energizáveis estão protegidos e identificados?',
    'A circulação e o acesso à frente estão desobstruídos e sinalizados?'
  ]]
];

export const modelosInspecao = modelos.map(([id,titulo,categoria,perguntas]) => ({
  id, titulo, categoria, segmento: 'Multissetorial',
  descricao: 'Modelo inicial para adaptação às condições da obra e aos procedimentos aplicáveis.',
  itens: perguntas.map((pergunta,i)=>({chave:String(i+1),pergunta,orientacao:'',criticidade:'normal',evidencia_obrigatoria:false}))
}));
