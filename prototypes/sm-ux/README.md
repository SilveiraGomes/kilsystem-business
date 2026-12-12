# SM-UX — Protótipo navegável Supermercado/POS (D1)

Protótipo **isolado** e **demonstrativo** da primeira entrega (D1) do Supermercado/POS do KIL BUSINESS. Registo da tarefa, rastreabilidade, decisões pendentes e conformidade: [docs/tasks/SM-UX.md](../../docs/tasks/SM-UX.md). Mapa de navegação e guia visual: [docs/tasks/SM-UX-design.md](../../docs/tasks/SM-UX-design.md).

> **SEM VALOR FISCAL — DEMONSTRAÇÃO.** Todos os dados são fictícios. Os montantes são pré-calculados e ilustrativos. Não há transacções comerciais, ligação a serviços nem gravação de dados.

## Executar no Windows

Não é preciso instalar nada nem compilar.

1. Abra a pasta `prototypes\sm-ux` no Explorador de Ficheiros.
2. Faça duplo clique em `index.html`. Abre no navegador predefinido (testado com o Microsoft Edge).
3. Comece por **Cenários** (barra lateral): cada cartão repõe a demonstração e abre a tela de partida do fluxo da SM-0.

Em alternativa, numa janela do PowerShell, a partir da raiz do repositório:

```powershell
Start-Process "prototypes\sm-ux\index.html"
```

Ligação directa para um estado de demonstração: acrescente `#/painel?preset=<id>` ao endereço, por exemplo `index.html#/painel?preset=ev-pagamento-misto`. As pré-definições estão em `src/scenarios.js`.

Recarregar a página repõe tudo: nada fica guardado.

## Utilização

| Onde | O quê |
| --- | --- |
| Barra lateral | Visão geral, Empresa cliente, Produtos, Balanças, Stock, **Frente de Caixa**, Fecho de caixa, Documentos, Cenários, Guia visual, Sobre e licença |
| Frente de Caixa | Ecrã inteiro. Campo de leitura sempre com o foco: um leitor que funciona como teclado escreve o código e envia Enter |
| Códigos de demonstração | `DEMO-EAN-0001` (água), `ETQ-DEMO-00042-00742-K` (etiqueta da banana), `ETQ-DEMO-00042-00742-X` (etiqueta inválida), `DEMO-EAN-0005` (produto inactivo) |
| Atalhos no POS | F1 pesquisar · F3 ler balança · F4 desconto de linha · F6 desconto de documento · F7 suspender (D2, inactivo) · F9 dividir conta · F10 pagar / confirmar / nova venda · Esc cancelar o diálogo ou voltar · ↑ ↓ seleccionar linha (na venda, fora de campos editáveis) |
| Diálogos | Foco inicial no controlo principal; Tab e Shift+Tab ficam no diálogo; o fundo fica inactivo; Esc cancela e devolve o foco |
| Listas | Enter ou Espaço numa linha focada abrem o detalhe |
| Ecrã táctil | Todas as acções têm botão; nenhum alvo do POS abaixo de 44 px; acções de 48 px (64 px no Pagar e no campo de leitura) |
| Cenários no POS | O guia de passos começa recolhido («Mostrar passos»); o total e «Pagar» ficam sempre visíveis |

Fora das sequências dos cenários, o protótipo **não calcula**: informa que a combinação não tem resultado ilustrativo.

## Estrutura

```text
prototypes/sm-ux/
├── index.html              entrada; CSP sem rede (connect-src 'none')
├── assets/styles.css       guia visual aplicado (tokens de cor, tipografia, densidade)
├── src/
│   ├── fixtures.js         dados fictícios e montantes pré-calculados (texto)
│   ├── core.js             construção de elementos, estado em memória, rotas, componentes
│   ├── screens.js          retaguarda: visão geral, empresa, produtos, balanças, stock, documentos, guia, sobre
│   ├── pos.js              Frente de Caixa: abertura, venda, descontos, supervisor, pagamento, divisão, documento, fecho
│   ├── scenarios.js        cenários F-xx e pré-definições de estado
│   └── app.js              estrutura, atalhos de teclado, foco, arranque
├── scripts/
│   ├── validate.mjs        validação: fronteira, fixtures, legibilidade, navegação e fluxos (jsdom)
│   ├── browser-check.mjs   ensaio em navegador real: teclado, foco, CSP, dimensões, visibilidade
│   └── capture-evidence.mjs  capturas com o Edge sem interface
└── evidence/*.png          evidência visual (40 capturas)
```

Sem `package.json`: não é um pacote do workspace, não entra no `pnpm-workspace.yaml` nem no `tsconfig.json`. Não importa nada de `apps/`, `services/` nem `packages/`.

## Validar

Com o Node.js de `.node-version` (24.22.3) e as dependências da raiz instaladas (`pnpm.cmd install --frozen-lockfile`), a partir da raiz do repositório:

```powershell
$env:Path = "$env:LOCALAPPDATA\KIL-Tools\node\node-v24.22.3-win-x64;" + $env:Path
node prototypes/sm-ux/scripts/validate.mjs
```

Usa só o `jsdom` que já é devDependency da raiz. Termina com código 0 quando todas as verificações passam.

O jsdom não mede o layout nem executa o teclado do navegador. Para isso há o ensaio em navegador real (Microsoft Edge e Google Chrome instalados, sem interface):

```powershell
node prototypes/sm-ux/scripts/browser-check.mjs              # Edge e Chrome
node prototypes/sm-ux/scripts/browser-check.mjs --browser=edge
```

Verifica, pelo protocolo DevTools e sem dependências: a CSP por igualdade e com efeito; o teclado real (setas em campos nativos, `preventDefault` das teclas F, linhas com Enter e Espaço); os diálogos (foco inicial, Tab confinado, fundo inerte, Esc, devolução do foco); o total e «Pagar» visíveis a 1280 × 720, 1366 × 768 e 1920 × 1080; alvos ≥ 44 px; rotas hostis; contraste; e os fluxos principais. Cria um perfil temporário `kil-smux-browser-*` em `%TEMP%` e remove-o no fim. As sondas de rede visam só `127.0.0.1:9` e são bloqueadas pela CSP. `EDGE_PATH` e `CHROME_PATH` aceitam outros executáveis. Falta de Edge conta como falha; falta de Chrome é só assinalada.

O `pnpm check` da raiz **não executa** estes dois scripts (só o lint de `prototypes/`). Devem ser executados à parte antes de entregar alterações ao protótipo.

Regenerar a evidência visual (precisa do Microsoft Edge; `EDGE_PATH` aceita outro executável Chromium):

```powershell
node prototypes/sm-ux/scripts/capture-evidence.mjs
```

O script cria um perfil temporário `kil-smux-evidence-*` em `%TEMP%` e remove-o no fim, depois de confirmar o caminho.

## Fronteira (SM-0-dependencies §3.5)

- Sem ligação à API local nem a qualquer serviço; sem autenticação, RBAC, persistência, contratos operacionais nem biblioteca criptográfica.
- Dados fictícios só em memória; nenhum armazenamento do navegador nem gravação em disco.
- Montantes pré-calculados e marcados «ilustrativo»; nenhuma fórmula monetária no protótipo.
- Documentos sem valor fiscal: sem certificação AGT, QR, *hash* nem séries reais.
- A identidade comercial apresentada é a da empresa cliente fictícia. A identidade KIL SYSTEM aparece só em «Sobre e licença».
