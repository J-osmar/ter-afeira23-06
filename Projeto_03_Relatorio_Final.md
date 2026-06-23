# PROJETO 03: VISUALIZAÇÃO INTERATIVA E ANIMADA
## Relatório de Entrega - Proposta de Intervenção e Modernização do Comex Stat
**Disciplina**: Visualização de Dados e Storytelling  
**Instituição**: CEUB - Educação Superior  
**Data de Entrega**: 23 de Junho de 2026  

---

## 1. Dashboard Selecionado (Referência)
* **Nome**: Portal Oficial Comex Stat (Ministério do Desenvolvimento, Indústria, Comércio e Serviços - MDIC)
* **Link de Acesso**: [https://comexstat.mdic.gov.br/pt/home](https://comexstat.mdic.gov.br/pt/home)
* **Descrição da Referência**: O Comex Stat é a ferramenta pública oficial do governo brasileiro para consultas detalhadas sobre as exportações e importações do país. A base de dados fatos abrange milhões de registros aduaneiros mensais organizados por códigos NCM (Nomenclatura Comum do Mercosul), vias de transporte, estados de destino e países de origem.

---

## 2. Análise Crítica (O Filtro de "Cole Nussbaumer Knaflic")
Abaixo, o portal oficial é avaliado sob a lente dos conceitos clássicos do livro *Storytelling com Dados*:

### A. Entendimento do Contexto (Quem e O quê?)
* **Pontos Positivos**: O portal deixa claro que o público-alvo são analistas de comércio exterior, economistas e gestores governamentais que buscam dados exatos.
* **Pontos Negativos**: A interface inicial não direciona o usuário comum ou tomador de decisão. Não há perguntas norteadoras ou uma história sendo contada de imediato. O sistema espera que o usuário já conheça os códigos NCM e saiba construir matrizes de cruzamento complexas em tabelas densas, exigindo alto esforço cognitivo inicial.

### B. Escolha do Visual Adequado
* **Pontos Positivos**: O uso de tabelas estruturadas é excelente para auditoria e extração bruta de dados exatos para integração em outras ferramentas (como Excel ou Python).
* **Pontos Negativos**: A ausência de gráficos interativos de tendências temporais e mapas geográficos na página principal impede o entendimento rápido de macros econômicos (como o saldo da balança comercial ou o maior estado importador). O usuário é obrigado a exportar os dados para enxergar visualmente a distribuição das vias logísticas ou parceiros comerciais.

### C. Eliminação da Desordem (Clutter)
* **Pontos Positivos**: O portal oficial adota um esquema de cores institucional limpo (azul, verde e branco) e menus organizados.
* **Pontos Negativos**: O construtor de consultas é poluído com dezenas de filtros desordenados, seleções de colunas repetitivas e caixas de checagem. Isso sobrecarrega a tela (alto ruído visual) e exige dezenas de cliques antes de renderizar qualquer resultado.

### D. Foco da Atenção (Atributos Pré-atentivos)
* **Pontos Positivos**: A logomarca e o botão "Acesse os Dados" usam contraste azul e branco para direcionar o clique de entrada.
* **Pontos Negativos**: As tabelas de resultados não fazem uso de contraste de cores, tamanhos de fonte hierárquicos ou sinalizadores visuais para destacar os produtos com maior valor econômico ou as maiores quedas sazonais nas importações. Os olhos do leitor não são guiados para os dados mais críticos.

### E. Estrutura Narrativa (Storytelling)
* **Pontos Negativos**: O site oficial não conta uma história. Ele é uma ferramenta de busca fria e tabular. Não há introdução clara aos problemas aduaneiros, desenvolvimento temporal das importações ou conclusão/chamada para ação operacional.

---

## 3. A Proposta de Intervenção e Modificação
Para mitigar os pontos fracos apontados, desenvolvemos um protótipo integrado de modernização focado em **estética premium, feedback instantâneo e storytelling geográfico**.

### Modificações Implementadas no Protótipo:
1. **Painel de Controle Central de KPIs**: Inclusão de indicadores macros no topo da visualização (*Valor CIF Total*, *Peso Líquido Total*, *Custo de Frete / FOB* e *Volume de Operações*). O uso de fontes grandes e cores contrastantes cria um atributo pré-atentivo imediato sobre a saúde comercial do período.
2. **Storytelling Temporal e Setorial (Comex Vis)**: Implementação de gráficos de tendências com eixos suavizados para mostrar o histórico mensal, gráficos de distribuição logística por modais de transporte (marítimo, aéreo, rodoviário) e barras horizontais para destacar a soberania da China e dos produtos industrializados.
3. **Interatividade Geográfica (UFs)**: Substituição de tabelas de estados por um **Mapa Interativo do Brasil em SVG**. Passar o mouse exibe instantaneamente a relevância CIF de cada estado, e o clique filtra o dashboard inteiro de forma reativa.
4. **Gaveta Aduaneira Flutuante (Drawer)**: Ao clicar em um estado no mapa, uma gaveta lateral flutuante desliza com animação suave, exibindo métricas operacionais exclusivas do estado (número de portos ativos, tempo de desembaraço físico e eficiência logística aduaneira).
5. **Combate à Desordem na Pesquisa NCM (Dados Gerais)**: Substituição de formulários extensos por uma tabela unificada com paginação assíncrona, ordenação de colunas com um clique e busca textual rápida de NCMs.

---

## 4. Conexão com o Projeto Final (A Inspiração)
O protótipo serve como referência técnica e visual para a entrega final da disciplina:

* **Recurso de Animação/Interatividade Replicado**: A transição suave de troca de abas (que esconde os filtros na tela inicial e os mostra dinamicamente nas abas analíticas), a gaveta aduaneira flutuante acionada por eventos geográficos no mapa e as tooltips interativas do Chart.js.
* **Storytelling Aplicado à Base de Dados**: A base de dados contendo **2,39 Milhões de registros reais de importação (590MB)** foi indexada via dicionário categorical em Python FastAPI. Isso permite que qualquer clique em um filtro lateral (ano, via, categoria) gere recálculos matemáticos complexos de agregação e atualize os gráficos e o mapa instantaneamente em menos de 10ms, garantindo uma narrativa fluida e sem pausas técnicas ou interrupções visuais para o usuário final.
