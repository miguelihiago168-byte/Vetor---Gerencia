## Resumo

As telas HSE concentravam muitos filtros, indicadores e cadastros no mesmo nível, dificultando localizar a próxima ação. A interface agora organiza as áreas por assunto, destaca pendências no painel e apresenta os detalhes conforme a necessidade.

Implementação no projeto principal, na branch existente `codex/feat/vetor-hse-local`.

## O que foi feito

- Navegação compartilhada entre o menu lateral e o seletor de seção, com grupos e descrições para orientar o uso.
- Painel com quatro indicadores principais de pessoas, atalhos para prevenção e acesso direto às pendências. Indicadores complementares e gráficos ficam recolhidos.
- Configurações numeradas e descritas, com uma seção aberta por vez. Seleção de pessoas autorizadas e participantes de DDS por caixas de seleção.
- Listas operacionais com contadores, situações destacadas, busca, filtros recolhidos, opção de limpar filtros e ações específicas para cada cadastro.
- Formulários com identificação, conteúdo e vínculos organizados; anexos, vínculos e histórico separados nos detalhes.
- Relatórios com tipo e período como escolhas principais, filtros complementares e limpeza de resultados quando a consulta muda.
- Navegação dos alertas com o registro selecionado na URL; retorno e avanço do navegador sincronizados com a seção.
- Ajustes de responsividade, foco por teclado e contraste no modo escuro.

## Validação

- Build Vite de produção em memória: aprovado.
- Cinco arquivos de testes do frontend, incluindo EAP e planejamento mensal HSE: aprovados.
- `hseBootstrapDatabase.test.js` com `HSE_VISUAL_URL`: bootstrap, migrations, JWT, RLS e fluxos autenticados HSE em PostgreSQL descartável, incluindo a interface em desktop e celular: aprovados. Banco e papel de teste removidos pelo próprio teste.
- `hseVisualSmoke.test.js`: painel, alertas, seletor de seção, voltar/avançar, busca, limpeza de filtros, APR, relatórios, configurações e acesso restrito, com API simulada em desktop e celular: aprovado.
- Regressões de indicadores, conformidade, comparativo, regras operacionais, riscos, identidade RDO e Relatório Semanal: aprovadas.
- `git diff --check`: aprovado.
- Localhost principal: frontend e API respondendo com HTTP 200.

## Riscos e pendências

Nenhuma regressão identificada nas verificações executadas. A organização visual deve ser revisada pela equipe que utiliza o módulo. Os testes autenticados utilizaram dados descartáveis; as capturas de interface utilizam respostas simuladas.

## Evidências visuais

- [Visão geral no desktop](../../output/hse-ux/depois/desktop-visao-geral.png)
- [Lista de APRs](../../output/hse-ux/depois/desktop-apr-lista.png)
- [Configurações da obra](../../output/hse-ux/depois/desktop-configuracoes.png)
- [Formulário de APR no celular](../../output/hse-ux/depois/mobile-apr-formulario.png)
- [Relatórios no modo escuro](../../output/hse-ux/depois/desktop-relatorios-escuro.png)
