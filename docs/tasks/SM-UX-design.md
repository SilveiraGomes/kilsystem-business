# SM-UX — Mapa de navegação D1 e guia visual

- Parte de [SM-UX](SM-UX.md). Protótipo em [`prototypes/sm-ux/`](../../prototypes/sm-ux/README.md).
- Estado: **proposta de design**, para revisão independente SM-UX-M. Não altera `apps/desktop` nem nenhuma decisão aprovada.
- Telas e IDs: [SM-0-ui-map](SM-0-ui-map.md). Fluxos: [SM-0-flows](SM-0-flows.md).

## 1. Mapa de navegação D1

### 1.1 Estrutura

A retaguarda segue as áreas de `apps/desktop/src/renderer/navigation.ts` (SM-0-ui-map, ponto de partida). Há duas diferenças, propostas para decisão:

- «Produtos» aparece como entrada própria. A SM-0-ui-map §2.3 deixa ao design a escolha entre «Stock» e uma área «Catálogo».
- «Balanças» também tem entrada própria, para a demonstração.

O POS é um modo de ecrã inteiro, sem barra lateral, aberto a partir de «Frente de Caixa».

```text
Faixa permanente «SEM VALOR FISCAL — DEMONSTRAÇÃO» (UX-01) em todas as telas
│
├── Retaguarda (barra lateral + cabeçalho comercial da empresa cliente, UX-02 e UX-05)
│   ├── Visão geral ─────────── indicadores, estado dos caixas, alertas, documentos da sessão
│   ├── Empresa cliente ─────── UI-ADM-01 · UI-ADM-02 (estabelecimento activo)
│   ├── Produtos ────────────── UI-CAT-01 → UI-CAT-02 (ficha)
│   ├── Balanças ────────────── simulador · UI-ADM-04 · UI-POS-11
│   ├── Stock ───────────────── UI-STK-01 · UI-STK-02 · UI-STK-09 (cenário F-18)
│   ├── Frente de Caixa ─────── abre o POS ▼
│   ├── Fecho de caixa ──────── UI-POS-08 → UI-REL-01 (no modo POS)
│   ├── Documentos ──────────── lista e pesquisa → UI-POS-07 (2.ª via)
│   ├── Cenários ────────────── F-01 … F-18 (selecção e reposição)
│   ├── Guia visual ─────────── componentes vivos
│   └── Sobre e licença ─────── UI-SYS-01 (única tela com identidade KIL SYSTEM)
│
└── POS (ecrã inteiro; cabeçalho: cliente · estabelecimento · posto · operador · sessão · equipamentos)
    ├── sessão fechada ──────── UI-POS-00 (autenticação simulada) → UI-POS-01 (fundo)
    ├── sessão aberta ───────── UI-POS-02 (venda)
    │     ├── F1 ──────────────── pesquisa (diálogo)
    │     ├── F4 / F6 ─────────── desconto de linha / de documento → UI-POS-06 acima do limite
    │     ├── F9 ──────────────── UI-POS-10 (por artigos · por valores inactivo)
    │     └── F10 ─────────────── UI-POS-03 (pagamento) → UI-POS-07 (documento) → nova venda
    └── em fecho ────────────── vendas bloqueadas → UI-POS-08 → UI-REL-01
```

### 1.2 Rotas

| Rota | Tela | IDs |
| --- | --- | --- |
| `#/painel` | Visão geral | — (área «Visão geral») |
| `#/empresa` | Empresa cliente e estabelecimento activo | UI-ADM-01, UI-ADM-02 |
| `#/produtos` | Lista e pesquisa de produtos | UI-CAT-01 |
| `#/produtos/<SKU>` | Ficha de produto | UI-CAT-02 |
| `#/balancas` | Simulador, regras de etiqueta, equipamentos | UI-ADM-04, UI-POS-11 |
| `#/stock` | Saldos, movimentos, saldo inicial | UI-STK-01, UI-STK-02, UI-STK-09 |
| `#/pos` | Autenticação, abertura ou venda, conforme a sessão | UI-POS-00, UI-POS-01, UI-POS-02, UI-POS-06 (diálogo) |
| `#/pos/pagamento` | Pagamento | UI-POS-03 |
| `#/pos/dividir` | Divisão de conta | UI-POS-10 |
| `#/pos/documento` | Documento demonstrativo | UI-POS-07 |
| `#/fecho` | Fecho e relatório | UI-POS-08, UI-REL-01 |
| `#/documentos`, `#/documentos/<n.º>` | Documentos da sessão e 2.ª via | UI-POS-07 |
| `#/cenarios` | Selecção de cenários | — |
| `#/guia` | Guia visual | — |
| `#/sobre` | Sobre, licença e suporte | UI-SYS-01 |

Qualquer rota aceita `?preset=<id>` para abrir um estado de demonstração ([`src/scenarios.js`](../../prototypes/sm-ux/src/scenarios.js)).

### 1.3 Fluxo principal da venda

```mermaid
flowchart LR
  A[UI-POS-00<br/>autenticação simulada] --> B[UI-POS-01<br/>fundo 10 000,00]
  B --> C[UI-POS-02<br/>venda]
  C -- F4/F6 acima do limite --> D[UI-POS-06<br/>supervisor simulado]
  D --> C
  C -- F9 --> E[UI-POS-10<br/>por artigos]
  E --> F
  C -- F10 --> F[UI-POS-03<br/>pagamento]
  F --> G[UI-POS-07<br/>documento SEM VALOR FISCAL]
  G -- nova venda --> C
  G -- venda 2 da divisão --> F
  C -. fecho .-> H[UI-POS-08<br/>fecho] --> I[UI-REL-01<br/>relatório]
```

## 2. Guia visual

### 2.1 Princípios

1. **A empresa cliente em primeiro plano.** Logotipo, nome comercial, razão social e NIF fictícios no cabeçalho da retaguarda, do POS e dos documentos. A KIL SYSTEM aparece só em «Sobre e licença» (UX-02).
2. **O POS concentra a atenção em três zonas:** leitura (campo grande, sempre com o foco), carrinho (linhas de 18 px) e pagamento (total de 44 px e botão «Pagar» laranja). O resto é secundário.
3. **Operação sem rato.** Cada acção do POS tem atalho de teclado visível no botão; o leitor funciona como teclado; o foco volta ao campo de leitura depois de cada acção (UX-04).
4. **Também por toque.** No POS nenhum alvo fica abaixo de 44 px; acções de 48 px, 64 px no campo de leitura e no «Pagar»; produtos rápidos em mosaico (SM-UX-R1, UXM-06).
5. **Honestidade da demonstração.** Faixa permanente; montantes marcados «ilustrativo»; o que é simulado diz que é simulado; o que é do produto final aparece **visível, tracejado e inactivo**, nunca escondido.
6. **Sobriedade.** Sem gradientes, brilhos, sombras luminosas, animações nem transições. Fontes do sistema, sem descargas.

### 2.2 Cores

O guia oficial da marca KIL não está no repositório. As cores abaixo são **referências provisórias** de azul e laranja, a substituir pelos valores oficiais; só mudam os *tokens* em `assets/styles.css` (dependência DEP-UX-01 em [SM-UX §6](SM-UX.md#6-decisões-e-dependências-pendentes)).

| Token | Valor | Uso |
| --- | --- | --- |
| `--blue-800` | `#12355f` | barra lateral, cabeçalho do POS |
| `--blue-700` | `#1a4b8c` | acção primária, ligações, selecção |
| `--blue-100` / `--blue-50` | `#e6eef8` / `#f2f6fb` | fundos informativos, referências |
| `--accent-600` | `#bf530b` | acção principal: Pagar, Confirmar, Abrir caixa |
| `--accent-400` | `#f08a24` | contorno de foco, marca da linha seleccionada (não é texto) |
| `--accent-100` | `#fdeedd` | linha seleccionada no carrinho |
| `--ink` / `--muted` | `#0f1e33` / `#4a5a70` | texto / texto secundário |
| `--canvas` / `--paper` | `#f4f6f9` / `#ffffff` | fundo / superfícies |
| `--ok`, `--warn`, `--error`, `--off`, `--info` | `#146c43`, `#8a4b00`, `#b42318`, `#556274`, `#1a4b8c` | estados, sempre com ícone (● ▲ ■ ○) e texto |
| `--demo-bg` / `--demo-ink` | `#ffe8a3` / `#3d2c00` | faixa «SEM VALOR FISCAL — DEMONSTRAÇÃO» |

Contrastes medidos pela validação (WCAG 2.x, mínimo 4,5:1 para texto; 7:1 exigido à faixa):

| Par | Contraste |
| --- | --- |
| texto sobre superfície | 16,75 |
| texto secundário sobre superfície / fundo | 7,03 / 6,49 |
| branco sobre azul 700 / azul 800 | 8,65 / 12,35 |
| branco sobre laranja 600 (botão Pagar) | 4,71 |
| texto da faixa de demonstração | 11,11 |
| estados (ok, aviso, erro, inactivo, informação) sobre o fundo próprio | 5,70 · 6,24 · 5,75 · 5,48 · 7,39 |
| símbolo do estado vazio (`--muted`, elemento gráfico, mínimo 3:1) sobre superfície / fundo | 7,03 / 6,49 |

Os logotipos gerados das empresas fictícias (verde-petróleo e ameixa) são da demonstração. Não pertencem à paleta da interface.

### 2.3 Tipografia

| Nível | Tamanho | Uso |
| --- | --- | --- |
| Total do POS | 44 px, 700 | total e «em falta» |
| Título de página | 24 px, 600 | `h1` |
| Linha do POS | 18 px | carrinho, nome comercial no POS |
| Secção / POS base | 16 px, 600 / 16 px | `h2`, diálogos, POS |
| Retaguarda | 14 px | texto e tabelas |
| Legendas | 12–13 px | rótulos, notas, referências |
| Talão térmico | 12 px Consolas | pré-visualização de 80 mm (302 px) |

Família: `Segoe UI`, `system-ui` (Windows). Algarismos tabulares em toda a interface. Montantes com duas casas e separador de milhares por espaço inseparável; pesos com três casas (UX-06). Unidade monetária depois do número: `1 590,40 Kz`.

### 2.4 Densidade

| Contexto | Controlo | Espaçamento |
| --- | --- | --- |
| Retaguarda | 36 px | grelha de 4 px; cartões com 16 px; páginas com 24 px |
| POS | mínimo 44 px (`--touch-min`) em todos os botões, campos e separadores, incluindo o cabeçalho e a faixa de cenário; 48 px nas acções; 64 px no campo de leitura, no «Pagar» e no «Confirmar» | linhas do carrinho com 12 px; até 820 px de altura, espaçamentos compactos |
| Faixa de cenário | botões de 44 px, também na retaguarda | no POS o guia de passos começa recolhido; aberto, a lista tem no máximo 88 px e rola |
| Coluna de pagamento da venda | total no topo; teclas rápidas e acções F1–F9 numa área com rolagem interna; barra fixa com «Pagar» no fundo | o total e «Pagar» ficam sempre na janela |
| Resoluções verificadas | 1280 × 720, 1366 × 768, 1440 × 900 e 1920 × 1080 (capturas 12 e 35 a 40; ensaio em navegador da [SM-UX-R1](SM-UX-R1.md)) | abaixo de 1400 px o cabeçalho do POS passa os equipamentos para uma segunda linha; abaixo de 960 px uma coluna |

### 2.5 Componentes

| Componente | Comportamento |
| --- | --- |
| Faixa de demonstração | fixa no topo, em todas as telas, e no início e no fim de cada documento |
| Cabeçalho comercial | logotipo e nome da empresa cliente; contexto: estabelecimento, utilizador ou operador fictício, posto, sessão |
| Estado de equipamento | distintivo com ícone e texto (leitor, balança, impressora, gaveta); não bloqueia a venda quando o equipamento não é preciso (UX-08) |
| Botão | primário (azul), acção principal (laranja), secundário, discreto, perigo; inactivo com explicação em `title` |
| Atalho | `kbd` dentro do botão |
| Alerta | informação, sucesso, aviso, erro; mensagens genéricas, sem dados sensíveis (D-154) |
| Estado vazio | ícone (`--muted`, ≥ 3:1), título, explicação e acção; com `data-empty` para a validação |
| «ilustrativo» | etiqueta junto de cada montante de demonstração |
| Diálogo | `role="dialog"`, `aria-modal` e nome pelo título; fundo `inert`; foco inicial no controlo principal (pesquisa, «Quem autoriza»), senão no primeiro; Tab e Shift+Tab confinados; Esc e clique fora equivalem ao botão de cancelar («Fechar», «Cancelar», «Recusar»); ao fechar, o foco volta ao invocador ou ao campo de leitura; leituras e atalhos comerciais ignorados enquanto está aberto (SM-UX-R1, UXM-02) |
| Plano de pagamento | cartão seleccionável; variante do produto final tracejada e inactiva |
| Talão térmico | 80 mm; cabeçalho do cliente; linhas, descontos sem valores negativos; resumo por taxa reservado; pagamentos; faixa no início e no fim |
| Funcionalidade futura | separador ou cartão em itálico/tracejado com distintivo «Produto final — inactivo» |

### 2.6 Atalhos do POS (proposta)

| Tecla | Acção |
| --- | --- |
| Enter | confirmar a leitura |
| F1 | pesquisar produto |
| F3 | ler peso da balança |
| F4 | desconto de linha |
| F6 | desconto de documento |
| F7 | suspender (D2, inactivo) |
| F9 | dividir conta |
| F10 | pagar; confirmar o pagamento; nova venda |
| Esc | cancelar o diálogo; voltar |
| ↑ / ↓ | seleccionar linha, só na venda e com o foco no campo de leitura ou fora de campos editáveis; em listas, campos e diálogos as setas pertencem ao próprio controlo |
| Enter / Espaço | numa linha de tabela com acção, abrir o detalhe (SM-UX-R1, UXM-05) |

F5 e F12 não são usados: no navegador recarregam a página ou abrem as ferramentas de programador, e um recarregamento apagaria a demonstração. Na aplicação Electron o mapa pode ser revisto (pendência em [SM-UX §6](SM-UX.md#6-decisões-e-dependências-pendentes)).
