# SM-0 — Caderno de requisitos funcionais do Supermercado/POS

- Estado: **proposta documental — aguarda revisão e aprovação do responsável.** Nada foi implementado: sem tabelas, migrações, código POS, endpoints, alterações ao parser criptográfico nem à interface desktop.
- Autorização: missão do responsável «KIL BUSINESS — SM-0 — Caderno de Requisitos Funcionais do Supermercado/POS» (2026-12-11). Autoriza só análise e documentação, numa branch documental, sem merge.
- Base: `main` = `origin/main` = `9030e6e889b4823f2e8a85794d7caa6693707bf4` (merge do PR #77, D-284), actualizada por *fast-forward* a partir de `307d1d1`. Branch: `docs/sm-0-supermarket-requirements`.
- Documentos do conjunto:
  - este ficheiro — especificação principal (modelo, requisitos, fiscalidade, MVP);
  - [SM-0-decisions.md](SM-0-decisions.md) — decisões pendentes (DP-SM0-01 a DP-SM0-30) e alternativas;
  - [SM-0-flows.md](SM-0-flows.md) — fluxos de negócio, cenários de demonstração e critérios de aceitação;
  - [SM-0-ui-map.md](SM-0-ui-map.md) — mapa de telas, sem implementação visual;
  - [SM-0-dependencies.md](SM-0-dependencies.md) — gates de segurança, resposta à pergunta da missão §6, sequência técnica e GO/NO-GO.
- Regra de leitura: **(verificado)** = lido no repositório, num diploma oficial ou executado nesta sessão; **(fonte secundária)** = lido em texto não oficial (escritório, consultora, reprodução de diploma), por confirmar no Diário da República; **(proposta)** = só vigora depois de aprovado; **(não verificado)** = não confirmado, com o motivo.
- Gate seguinte: revisão independente SM-0-M e decisões do responsável sobre as DP-SM0 bloqueantes ([SM-0-decisions.md §1](SM-0-decisions.md#1-decisões-que-bloqueiam-implementação)).

## 1. Preparação (verificado)

- `origin` = `https://github.com/SilveiraGomes/kilsystem-business.git`; `git fetch origin` executado.
- A sessão começou na branch `docs/e107-crypto-sec-01-m`, com árvore limpa e igual ao remoto, mas com 4 commits documentais fora da `main` (`7f527a6` a `165599e`). Não foi alterada. O `project-status.md` regista que essa revisão «foi integrada por registo preservado»; a reconciliação desses 4 commits fica fora do âmbito da SM-0.
- `main` local estava em `307d1d1` (20 commits atrás). Actualizada **só por *fast-forward*** para `9030e6e`, igual a `origin/main`. A branch SM-0 foi criada a partir daí; o nome estava livre (local e remoto).
- Não existe especificação SM-0 nem nenhum documento sobre o módulo Supermercado/POS no repositório (pesquisa de `SM-0`, `SM-\d`, «caderno», «supermercado», «POS» em `docs/`, `apps/` e `packages/`). Não há duplicação.
- Lidos: `AGENTS.md`, `CLAUDE.md`; `docs/architecture.md` (integral); `docs/implementation-plan.md` (integral); `docs/project-status.md` (topo, resumo e pendências PD-09, PD-14 a PD-16, PD-60, PD-88, PD-95, PD-100, PD-102, PD-103, PD-105); `docs/decisions.md` (D-009, D-010, D-018, D-024, D-060, D-062 a D-068, D-154, D-159, D-161, D-255 a D-284); tarefas E1.07, E1.07-D, E1.07-D3, E1.07-D4, E1.07-E, E1.07-F, E1.08, E1.09, E1.10; E1.07-D3-PD88-P (§1–§3), PD88-P-C3 (§1–§7), E1 §7 e E1-R2 §6 (matriz offline e políticas da D-278); E1.07-CRYPTO-P1 (cabeçalho e API).
- Contratos inspeccionados: `packages/shared-types/src/company.ts` (`Company`: `id`, `tenantId`, `jurisdiction`, `legalName`, `tradeName?`, `nif?`, `status`, datas), `branch.ts` (`Branch`: `id`, `tenantId`, `companyId`, `name`, `code`, `sectorType`, `status`, datas), `permission.ts` (gramática e catálogo inicial de 24 permissões `ADMINISTRATION`, nenhuma `OPERATION`), `sectors.ts`; `packages/database/src/migrations.ts` (`sector_types` com `SUPERMARKET`); `apps/desktop/src/renderer/navigation.ts` (áreas demonstrativas «Vendas» e «Stock», sem conteúdo).
- Fiscalidade: ver §12 e o registo das fontes em §12.1.

## 2. Objectivo, não-objectivos e limites

**Objectivo.** Definir o que o primeiro módulo comercial — Supermercado/POS sobre o núcleo comercial partilhado — tem de fazer, com origem, estatuto, prioridade, dependências e critério de aceitação de cada requisito, de modo a que o responsável possa aprovar um recorte de MVP e a sequência dos incrementos, e a que o design das telas possa começar sem antecipar decisões.

**Não-objectivos (limites da missão §9, respeitados):** sem tabelas, migrações ou código POS; sem alterações ao parser criptográfico; sem iniciar E1.07-D3-A, D4 ou E1.08; sem activar autoridade empresarial; sem endpoints fiscais fictícios; sem alterar a interface desktop; sem substituir o logotipo do cliente pela identidade KIL; sem merge.

**Requisitos já estabelecidos pelo responsável** (missão §2) são tratados como **aprovados quanto ao «o quê»**. O «como» (contratos, regras de cálculo, protocolos) continua **proposta** ou **pendente de decisão**, e não foi presumido.

## 3. Ponto de partida no repositório (verificado)

| Área | Estado na `main` `9030e6e` | Consequência para o POS |
| --- | --- | --- |
| Multiempresa | Tenant 1:1 com empresa (D-016, D-023); repositórios filtram por `tenant_id`; acesso cruzado devolve `undefined`/`RecordNotFoundError` (D-020). | Todo o modelo SM herda `tenantId` + `companyId` + `branchId` e a mesma semântica de acesso cruzado. |
| Empresa | Sem logotipo, contactos nem morada no contrato. `ACTIVE` exige NIF validado pela `TaxIdPolicy`; não existe regra para `AO` (PD-09): nenhuma empresa real fica `ACTIVE`. | O cadastro pedido (missão §2 «Marca e cadastro») exige extensão do contrato. Operações comerciais reais ficam bloqueadas pela PD-09 (D-159: operações `OPERATION` só com empresa `ACTIVE`). |
| Estabelecimento | Nome, código, sector imutável, estado. Sem morada nem contactos. | Extensão do contrato para contactos e localização próprios. |
| Sector | `SUPERMARKET` existe no domínio e na base (D-018). Sem regras sectoriais. | O módulo SM é o primeiro a dar-lhe regras. |
| Identidade, autenticação, sessões | Locais, offline, internas ao serviço (E1.07-A/B/C). Sem HTTP, IPC ou interface. | Base suficiente para operadores; falta transporte (E1.08) e derivação do contexto (D4). |
| RBAC | Contratos, persistência e motor interno **não operacionais** até D4 (D-146, D-155). Catálogo só com `ADMINISTRATION`. | Permissões POS exigem nova versão do catálogo (D-148/D-149) e correspondência operação/permissão (D-161). |
| Autoridade administrativa | D3-A não iniciada; PD-88 aberta e bloqueante; arquitectura documental de confiança empresarial ratificada com condições (D-272 a D-276, D-278). | Ver [SM-0-dependencies.md](SM-0-dependencies.md). |
| Criptografia | `@kil/crypto-primitives` (CRYPTO-P1) na `main`, **sem consumidores**; uso operacional em NO-GO (D-280, D-281, D-284). | O POS não a consome. A assinatura fiscal da AGT é um mecanismo distinto (§12.5). |
| Valores monetários | Nenhum tipo monetário no código (pesquisa por `decimal`/`money` em `packages/`: só ocorrências do parser JSON). D-010 exige decimal seguro. | A estratégia é proposta em §11 e fica pendente de decisão (DP-SM0-05 a DP-SM0-07). |
| Desktop | Navegação demonstrativa com «Vendas» e «Stock» reservadas. | O mapa de telas parte destas áreas, sem as alterar. |

## 4. Glossário

| Termo | Definição neste caderno |
| --- | --- |
| Núcleo comercial | Contextos partilhados por todos os sectores: catálogo, preços, vendas, pagamentos, documentos comerciais/fiscais, stock, compras, clientes, fornecedores, equipamentos. |
| Módulo sectorial SUPERMARKET | Extensão do núcleo com regras próprias (peso variável, etiquetas de balança, promoções de retalho, POS de alto débito), activável por licença (D-068). |
| Posto (terminal POS) | Instalação lógica de venda num estabelecimento, com identificador próprio (`TerminalId`, proposta), associado a equipamentos. No modo A há um posto por computador. |
| Sessão de caixa | Período entre abertura e fecho de caixa num posto, sob um operador responsável, com fundo inicial e contagem final. Distinta da sessão de autenticação (E1.07-C). |
| Operador | Identidade local autenticada com permissões operacionais no estabelecimento (autoridade AO da PD-88). |
| Supervisor | Operador com permissões de autorização (descontos acima do limite, devoluções, anulações, abertura de gaveta sem venda). Papel funcional, não autoridade distinta. |
| Venda (documento em preparação) | Agregado mutável até à finalização; não tem efeito fiscal. |
| Venda suspensa | Venda em preparação guardada para retoma posterior; nunca impressa como documento fiscal (regra da proposta AGT 2018, n.º 4 k, §12.4). |
| Documento comercial/fiscal | Documento finalizado e imutável (factura, factura-recibo, talão de venda, nota de crédito, recibo…), com série e número. Corrigido só por documento rectificativo ou anulação auditável (D-010). |
| Linha de pagamento | Montante recebido numa modalidade (numerário, cartão por TPA, transferência…), com referência opcional. |
| Pagamento misto | Uma venda, um pagador, várias linhas de pagamento de modalidades diferentes. |
| Vários pagadores | Uma venda paga por mais de uma pessoa, sem dividir o documento. |
| Conta dividida | Divisão de uma venda em várias vendas/documentos, por artigos ou por valores, antes da finalização. |
| Saldo pendente (crédito) | Venda finalizada sem pagamento integral, que gera um valor a receber de um cliente identificado. |
| Produto de peso variável | Produto vendido por massa (kg) cujo preço da linha depende do peso medido ou codificado em etiqueta. |
| Etiqueta de balança | Código de barras emitido por uma balança de etiquetagem que codifica produto e peso ou preço, segundo uma regra configurada e aprovada (DP-SM0-12). |
| Peso bruto / tara / líquido | Massa total medida / massa do recipiente ou embalagem / massa vendida (bruto − tara). |
| Movimento de stock | Registo imutável de entrada, saída, transferência ou ajuste de quantidade num local de stock. |
| Local de stock | Armazém ou zona (loja, armazém, trânsito, quebras) de um estabelecimento. |
| Série fiscal | Identificador de série de numeração de documentos; nas facturas electrónicas é gerada pela AGT (DE 683/25, art. 4.º). |
| Contingência | Emissão sem comunicação com a plataforma da AGT, sujeita a submissão posterior (DP 71/25, art. 18.º, fonte secundária). |
| SEM VALOR FISCAL | Marca obrigatória de qualquer documento produzido em demonstração (missão §3). |

## 5. Contextos de domínio (proposta)

```text
                 ┌──────────────────── Plataforma (existente) ─────────────────────┐
                 │ Tenancy · Empresa · Estabelecimento · Identidade · Sessões · RBAC │
                 └──────────────┬───────────────────────────────────┬──────────────┘
                                │ TenantContext derivado (D4)        │ permissões (D-161)
   ┌────────────┐   ┌───────────▼──────────┐   ┌──────────────┐   ┌─▼─────────────┐
   │ Marca e    │   │ Catálogo e preços    │   │ Stock        │   │ Compras e     │
   │ cadastro   │   │ produtos, códigos,   │◀─▶│ locais,      │◀──│ fornecedores  │
   │ comercial  │   │ unidades, promoções  │   │ movimentos   │   │ encomendas,   │
   └─────┬──────┘   └───────────┬──────────┘   └──────▲───────┘   │ recepções     │
         │                      │                     │           └───────────────┘
   ┌─────▼──────────────────────▼─────────────────────┴──────┐
   │ POS / Vendas: posto, sessão de caixa, venda, pagamentos, │──▶ Equipamentos (portas)
   │ suspensão, devolução                                      │    leitor · balança · impressora
   └─────────────────────────┬─────────────────────────────────┘    gaveta · TPA
                             │ venda finalizada
   ┌─────────────────────────▼─────────────────────────────────┐
   │ Documentos fiscais (AO): séries, numeração, assinatura,   │──▶ Adaptador AGT (futuro, sem
   │ rectificação, anulação, contingência, SAF-T               │    endpoints presumidos)
   └─────────────────────────┬─────────────────────────────────┘
                             │ eventos de domínio
   ┌─────────────────────────▼──────────┐   ┌───────────────────────────────┐
   │ Contabilidade (fase própria)       │   │ Relatórios e reconciliação    │
   └────────────────────────────────────┘   └───────────────────────────────┘
```

| Contexto | Pertence a | Responsabilidade | Fora |
| --- | --- | --- | --- |
| Marca e cadastro comercial | Núcleo | Dados comerciais da empresa e do estabelecimento, logotipo, contactos, morada, instantâneo usado na emissão | Identidade KIL; licenciamento |
| Catálogo e preços | Núcleo (com extensões SM) | Produtos, SKU, códigos de barras, categorias, variantes, embalagens, unidades e conversões, preços, promoções, classificação fiscal | Custos (Stock/Compras) |
| Stock | Núcleo | Locais, movimentos, saldos, inventários, ajustes, quebras, lotes e validade, valorização | Preço de venda |
| Compras e fornecedores | Núcleo | Fornecedores, encomendas, recepção, custos de aquisição | Pagamentos a fornecedores (contabilidade) |
| POS / Vendas | Módulo SM sobre o núcleo | Postos, sessões de caixa, vendas, pagamentos, suspensão, devoluções, supervisão | Emissão fiscal (delegada) |
| Documentos fiscais (AO) | Núcleo, por jurisdição | Séries, numeração, imutabilidade, rectificação, anulação, contingência, exportação SAF-T, comunicação à AGT por adaptador | Regras de outras jurisdições |
| Equipamentos | Infraestrutura, com portas no domínio | Interfaces substituíveis e adaptadores por modelo/protocolo aprovado | Regras de negócio |
| Relatórios | Núcleo | Leituras de caixa, vendas, stock, reconciliação | Indicadores do Monitor (E1.09/sincronização) |
| Contabilidade | `packages/accounting` (fase própria) | Lançamentos a partir de eventos | Fora do primeiro MVP |

Regra de dependência (proposta, alinhada com `AGENTS.md`): domínio puro em pacotes partilhados sem infraestrutura; persistência em `packages/database`; operações no serviço local; equipamentos e AGT só por portas injectadas. O nome e a localização dos pacotes (por exemplo um pacote `commerce` e um `retail-supermarket`) são a DP-SM0-02.

## 6. Entidades e agregados (proposta)

Todas as entidades empresariais têm `tenantId` e `companyId`; as do estabelecimento têm `branchId`. Identificadores são UUID canónicos com marca de tipo, como `TenantId`/`BranchId` (E1.03). Nenhuma é eliminada fisicamente depois de usada (D-027, D-060, D-222).

| Agregado (raiz) | Entidades internas | Identidade e unicidade | Notas |
| --- | --- | --- | --- |
| `CommercialProfile` (por empresa) | logotipo (referência), nome comercial, contactos, morada | 1 por empresa | Extensão de `Company` ou agregado próprio: DP-SM0-03. Versionado; a emissão grava um instantâneo. |
| `BranchProfile` | contactos, morada, geolocalização opcional | 1 por estabelecimento | Herda da empresa quando ausente. |
| `Product` | `ProductVariant`, `Packaging` (unidade de embalagem com factor), `Barcode` (n por variante/embalagem), classificação fiscal | SKU único por tenant; código de barras activo único por tenant | Descrição imutável depois de usada em documentos (proposta AGT 2018, n.º 28, §12.4); alteração → novo produto ou nova versão (DP-SM0-10). |
| `ProductCategory` | hierarquia | código único por tenant | Sem regras fiscais implícitas. |
| `UnitOfMeasure` e `UnitConversion` | — | catálogo aprovado (DP-SM0-09) | `UN`, `KG` (e `G`), `L`; outras só aprovadas. |
| `PriceList` | `PriceEntry` (produto/variante/embalagem, vigência) | por tenant, aplicável a estabelecimentos | Preço com ou sem IVA: DP-SM0-08. |
| `Promotion` | regras e condições | por tenant e âmbito | Tipos admitidos no MVP: DP-SM0-11. |
| `Terminal` (posto) | equipamentos associados | código único por estabelecimento | Necessário mesmo no modo A (missão §5). |
| `CashSession` | contagens, movimentos de caixa (sangria/reforço) | ≤ 1 aberta por posto | Ver estados §7.1. |
| `Sale` | `SaleLine`, `PaymentLine`, `PayerShare`, referências de autorização | por posto e sessão | Mutável até finalizar; depois só leitura. |
| `CommercialDocument` | linhas, totais por taxa, pagamentos, instantâneos do emitente e do adquirente | série + número únicos por tenant e tipo | Imutável; assinatura e comunicação à AGT só quando certificado (§12). |
| `Customer` | NIF, nome, contactos | por tenant | NIF não alterável depois de documentos emitidos, salvo «em falta» ou genérico (proposta AGT 2018, n.º 26). |
| `CustomerAccount` (crédito) | movimentos a receber | por cliente | Fora do primeiro MVP (§16). |
| `StockLocation` | — | código por estabelecimento | Inclui «trânsito» e «quebras». |
| `StockMovement` | linhas por produto/lote | imutável, com origem tipada | Saldos são projecção (§10). |
| `StockCount` (inventário) | contagens | por local e data | Gera ajustes aprovados. |
| `Lot` | validade | por produto e fornecedor | Só para produtos marcados «com lote». |
| `Supplier` | contactos, NIF | por tenant | — |
| `PurchaseOrder` | linhas | número por tenant | Estados §7.6. |
| `GoodsReceipt` | linhas, lotes, custos | por estabelecimento | Gera entradas de stock. |
| `EquipmentProfile` | modelo, protocolo, parâmetros | por posto | Só modelos/protocolos aprovados (DP-SM0-13). |
| `FiscalSeries` | estado, intervalo, tipo, modo (normal/contingência) | por estabelecimento/programa e tipo | Gerada pela AGT (DE 683/25, art. 4.º). |

## 7. Estados e transições (proposta)

### 7.1 Sessão de caixa

```text
(nenhuma) ──abrir(fundo, operador)──▶ ABERTA ──iniciar fecho──▶ EM_FECHO ──confirmar contagem──▶ FECHADA
                                         │                         │
                                         └─(reinício do serviço)───┴─▶ ABERTA (retomada; sessão de autenticação nova, PD-41)
FECHADA ──reabrir──▶ ✗ (proibido; correcções por movimento de ajuste auditado)
```

- Abrir exige posto activo, estabelecimento activo, empresa `ACTIVE` (D-159) e nenhuma sessão aberta no posto.
- `EM_FECHO` bloqueia novas vendas; vendas suspensas têm de ser retomadas, transferidas ou anuladas antes de confirmar (DP-SM0-17).
- O reinício do serviço revoga as sessões de autenticação (D-114, PD-41) mas **não** fecha a sessão de caixa: o operador volta a autenticar-se e retoma.

### 7.2 Venda

```text
EM_CURSO ──suspender──▶ SUSPENSA ──retomar──▶ EM_CURSO
   │   ╲──anular (autorizado)──▶ ANULADA (sem documento fiscal)
   │──iniciar pagamento──▶ EM_PAGAMENTO ──voltar──▶ EM_CURSO
                              │──pago integralmente (ou saldo autorizado)──▶ FINALIZADA ──▶ documento emitido
                              └──falha de emissão──▶ EM_PAGAMENTO (nada emitido; pagamentos registados preservados)
SUSPENSA ──expirar (política)──▶ ANULADA
```

### 7.3 Documento comercial

```text
EMITIDO ─(nota de crédito total)─▶ EMITIDO + RECTIFICADO_TOTAL
EMITIDO ─(nota de crédito parcial)▶ EMITIDO + RECTIFICADO_PARCIAL
EMITIDO ─(anulação: motivo I ou N, DP 71/25 art. 8.º n.os 8–9; sem rectificativo activo)─▶ ANULADO
Comunicação AGT (futura): PENDENTE ─▶ REGISTADO ─▶ VÁLIDO | VÁLIDO_COM_PENALIZAÇÃO | INVÁLIDO
```

Um documento nunca muda de conteúdo. Um documento **inválido** na AGT é corrigido por um novo documento com estado `C` que refere `rejectedDocumentNo` (DE 683/25, Anexo I) — fluxo da fase fiscal, não do MVP.

### 7.4 Devolução

`PEDIDA → AUTORIZADA → CONCLUÍDA` (gera nota de crédito e, se aplicável, movimento de entrada em stock ou em «quebras»), ou `PEDIDA → RECUSADA`. Autorização por supervisor com motivo.

### 7.5 Produto

`ACTIVO ⇄ INACTIVO`. Nunca eliminado depois de referido por movimento, preço ou documento. Inactivo não é vendável nem importável como novo com o mesmo SKU.

### 7.6 Encomenda e recepção

`RASCUNHO → ENVIADA → PARCIALMENTE_RECEBIDA → RECEBIDA` ou `→ CANCELADA` (sem recepções). Recepção: `EM_CONFERÊNCIA → CONFIRMADA` (gera movimentos) ou `→ DESCARTADA`.

### 7.7 Inventário

`ABERTO → EM_CONTAGEM → EM_REVISÃO → APROVADO` (gera ajustes) ou `→ CANCELADO`. A política de vendas durante a contagem é a DP-SM0-21.

### 7.8 Série fiscal

Estados da AGT: `A` aberta, `U` em utilização, `F` fechada (após expirar o ano de emissão) (DE 683/25, Anexo I, `listarSeries`, verificado). Localmente: série descontinuada fica bloqueada, nunca apagada (proposta AGT 2018, n.º 4 j).

## 8. Invariantes de negócio (proposta)

| ID | Invariante |
| --- | --- |
| INV-01 | Toda a leitura e escrita empresarial é filtrada pelo tenant do `TenantContext` derivado da sessão (D4); nenhum identificador de tenant vindo do cliente é aceite (AGENTS.md). |
| INV-02 | Nenhuma relação entre registos de tenants diferentes (FK compostas com `tenant_id`, como em E1.04). |
| INV-03 | Valores monetários e quantidades nunca são binary64 em domínio, persistência ou transporte interno (D-010; §11). |
| INV-04 | Um documento finalizado é imutável; correcções só por nota de crédito/débito ou anulação admitida, auditadas (D-010; DP 71/25 art. 8.º). |
| INV-05 | Números de documento são sequenciais, sem lacunas nem reutilização, por série e tipo; a data/hora de emissão não recua dentro da série (proposta AGT 2018, n.os 4 g, 15, 33 b–c). |
| INV-06 | Uma venda só é finalizada se `Σ pagamentos líquidos de troco = total`, ou com saldo pendente autorizado para cliente identificado (mecanismo 4). |
| INV-07 | Troco só sai de numerário e nunca excede o numerário entregue (DP-SM0-14). |
| INV-08 | No máximo uma sessão de caixa aberta por posto; uma venda pertence a uma sessão aberta. |
| INV-09 | Movimentos de stock são imutáveis; o saldo é a soma dos movimentos (ou uma projecção verificável contra ela). |
| INV-10 | Stock negativo só se a política do estabelecimento o admitir (DP-SM0-20). |
| INV-11 | Descontos entre 0 % e 100 % (proposta AGT 2018, n.º 21); acima do limite do operador exigem autorização de supervisor. |
| INV-12 | Uma nota de crédito não excede, por linha, a quantidade e o valor ainda não rectificados do documento de origem; nada sobre documentos anulados ou totalmente rectificados (proposta AGT 2018, n.os 20 e 30). |
| INV-13 | Os documentos identificam o emitente pelo instantâneo do cadastro da empresa cliente no momento da emissão; a identidade KIL só aparece como produtor do software (§12.6). |
| INV-14 | Qualquer documento de demonstração tem «SEM VALOR FISCAL» e uma série própria de demonstração, nunca uma série AGT (missão §3; DP-SM0-04). |
| INV-15 | Operações `OPERATION` só com empresa `ACTIVE`, estabelecimento `ACTIVE` e permissão concedida no estabelecimento (D-154, D-159). |
| INV-16 | Uma mesma intenção de venda, pagamento ou movimento aplicada duas vezes produz um só efeito (chave de idempotência por operação, §15). |

## 9. Operações e permissões (proposta)

O catálogo actual só tem permissões `ADMINISTRATION` (24). As operações POS exigem uma nova versão do catálogo oficial (D-148, D-149), com categoria `OPERATION`, correspondência explícita operação → permissão (D-161) e validação funcional (PD-60). Os códigos abaixo respeitam a gramática verificada (2–4 segmentos `[a-z][a-z0-9]*(_[a-z0-9]+)*`, sem `all`/`any`); são **candidatos**, não aprovados (DP-SM0-26).

| Permissão candidata | Âmbito | Operação | Autorização adicional |
| --- | --- | --- | --- |
| `company.branding.update` | COMPANY | Alterar logotipo, nome comercial, contactos, morada | ou reutilizar `company.update` (DP-SM0-26) |
| `branches.profile.update` | COMPANY | Contactos e morada do estabelecimento | ou reutilizar `branches.update` |
| `catalog.products.read` | BRANCH | Consultar produtos | — |
| `catalog.products.manage` | COMPANY | Criar, alterar, activar/inactivar produtos, códigos, embalagens | — |
| `catalog.prices.manage` | COMPANY | Alterar preços e listas | — |
| `catalog.promotions.manage` | COMPANY | Promoções | — |
| `catalog.import` / `catalog.export` | COMPANY | Importar XLSX/CSV; exportar Excel/CSV/PDF | importação com pré-visualização e confirmação |
| `pos.cash_sessions.open` / `.close` | BRANCH | Abrir/fechar caixa | fecho com divergência acima do limite → supervisor |
| `pos.sales.create` | BRANCH | Registar vendas | — |
| `pos.sales.discount` | BRANCH | Desconto até ao limite do perfil | acima → `pos.sales.discount_override` |
| `pos.sales.suspend` | BRANCH | Suspender/retomar | retomar venda de outro operador → supervisor (DP-SM0-17) |
| `pos.sales.void` | BRANCH | Anular venda em curso ou linha já registada | supervisor |
| `pos.returns.create` / `pos.returns.authorize` | BRANCH | Pedir / autorizar devolução | segregação: quem pede não autoriza (DP-SM0-18) |
| `pos.drawer.open` | BRANCH | Abrir gaveta sem venda | motivo obrigatório |
| `pos.cash.movements` | BRANCH | Sangria e reforço | motivo; contagem |
| `pos.payments.credit` | BRANCH | Finalizar com saldo pendente | fase seguinte |
| `pos.reports.read` | BRANCH | Leituras e relatórios | — |
| `fiscal.documents.cancel` | BRANCH | Anular documento (motivos I/N) | supervisor; só sem rectificativo activo |
| `fiscal.series.manage` | COMPANY | Pedir/registar séries | fase fiscal |
| `fiscal.saft.export` | COMPANY | Exportar SAF-T (AO) | fase fiscal |
| `stock.movements.create` | BRANCH | Entradas/saídas manuais | — |
| `stock.transfers.manage` | BRANCH | Transferências | — |
| `stock.counts.manage` / `stock.adjustments.approve` | BRANCH | Inventários / aprovar ajustes | segregação contagem/aprovação |
| `stock.losses.create` | BRANCH | Perdas e quebras | motivo |
| `purchases.suppliers.manage` / `purchases.orders.manage` / `purchases.receipts.create` | COMPANY/BRANCH | Fornecedores, encomendas, recepções | — |
| `equipment.configure` | BRANCH | Configurar equipamentos de um posto | — |

Perfis predefinidos (Operador, Supervisor, Gestor de loja, Gestor de stock) são **propostos** como modelos sem privilégios automáticos: D-147 e D-150 proíbem perfis com privilégio pelo nome, e PD-60 deixa os perfis predefinidos por decidir.

## 10. Eventos de domínio e movimentos de stock (proposta)

Eventos registados na mesma transacção da operação, imutáveis, com `tenantId`, `branchId`, actor, sessão e correlação (actor e sessão dependem de E1.07-E). Servem a auditoria, os relatórios, a futura contabilidade e a futura sincronização (modo C).

| Evento | Origem | Efeito em stock |
| --- | --- | --- |
| `CashSessionOpened` / `CashSessionClosed` | Caixa | — |
| `CashMovementRecorded` (sangria/reforço) | Caixa | — |
| `SaleFinalized` | POS | `SALE_ISSUE` (saída) por linha, do local de venda do estabelecimento |
| `SaleVoided` | POS | — (não houve saída) |
| `ReturnCompleted` | POS | `RETURN_RECEIPT` para o local de venda ou `RETURN_TO_DAMAGED` (quebras), conforme o estado do artigo |
| `DocumentIssued` / `DocumentCancelled` / `CreditNoteIssued` | Fiscal | anulação com motivo `N` (não enviado ao adquirente) repõe stock por movimento compensatório |
| `GoodsReceived` | Compras | `PURCHASE_RECEIPT` (entrada) com custo e lote |
| `StockTransferDispatched` / `StockTransferReceived` | Stock | `TRANSFER_OUT` para «trânsito» e `TRANSFER_IN` no destino |
| `StockCountApproved` | Stock | `COUNT_ADJUSTMENT` (+/−) |
| `StockLossRecorded` | Stock | `LOSS` (quebra, validade, furto, consumo interno) com motivo |
| `PriceChanged` / `PromotionActivated` | Catálogo | — |

Movimento de stock: `{id, tenantId, branchId, locationId, productId, variantId?, lotId?, kind, quantity (decimal exacto, unidade base), unitCost?, sourceType, sourceId, occurredAt, recordedAt}`. Nunca alterado; um erro corrige-se com movimento inverso que referencia o original.

## 11. Representação monetária, quantidades e arredondamento (proposta — não codificar sem decisão)

**Requisito firme:** D-010 (decimal seguro, nunca binary64).

**Proposta (DP-SM0-05 a DP-SM0-07):**
1. **Montantes monetários em AOA** guardados como inteiros de cêntimos (`INTEGER` SQLite, 64 bits) com a moeda explícita (ISO 4217 `AOA`). A AGT exige totais com duas casas decimais (proposta AGT 2018, n.º 10 f; DE 683/25, `taxContribution`).
2. **Preços unitários e cálculos intermédios** com escala maior (proposta: 4 casas para preço unitário por kg ou por unidade) e cálculo em aritmética decimal exacta (inteiros grandes ou biblioteca decimal aprovada). A proposta AGT 2018, n.º 17, pede «valor com mais do que 2 casas decimais» nos cálculos «para evitar erros de arredondamento».
3. **Quantidades** em decimal exacto com escala por unidade: `UN` inteiro; `KG` com 3 casas (grama). Peso lido da balança arredondado só pela regra aprovada (DP-SM0-12/13).
4. **Arredondamento do imposto por linha:** o DE 683/25, Anexo I (campo `taxContribution`), diz que o valor «deverá ser arredondado por excesso para o cêntimo seguinte», com exemplos `23,144 → 23,15`, `0,001844 → 0,01`, `5,9999999 → 6,00` (verificado na imagem do DR). É a única regra de arredondamento encontrada num diploma oficial. Os arredondamentos do total da linha, do total do documento, dos descontos globais e do troco **não** foram encontrados em fonte oficial: DP-SM0-06.
5. **Transporte:** decimais como texto canónico (por exemplo `"1200.00"`) nos contratos internos; a conversão para os números JSON exigidos pela AGT faz-se no adaptador, a partir do decimal exacto, nunca por `Number`.
6. **Moeda estrangeira:** fora do primeiro MVP; o documento leva contravalor em AOA e câmbio (DE 683/25, objecto `currency`).
7. **Biblioteca:** sem dependência nova até decisão (AGENTS.md: justificação, versão, licença, manutenção). Alternativa sem dependência: `bigint` com escala fixa.

## 12. Fiscalidade — Angola (investigação; nada implementado)

### 12.1 Fontes consultadas

| ID | Fonte | Versão/vigência | Como foi lida | Estatuto |
| --- | --- | --- | --- | --- |
| F1 | **Decreto Executivo n.º 683/25, de 22 de Agosto** — «Define a estrutura de dados de *software*, modelo de facturação electrónica e respectivas especificações técnicas e procedimentais». Diário da República, I Série, n.º 159, de 22-08-2025, pp. 19164–19227. Assinado a 15-08-2025. | Em vigor 30 dias após a publicação (art. 6.º). | PDF digitalizado do DR (cópia disponibilizada pela EY Angola), lido página a página como imagem nesta sessão: articulado (arts. 1.º–6.º), Anexo I (serviços e campos), Anexo II (modelo), Anexo III (especificações e QR), tabelas 4–6. | **verificado** (texto do DR) |
| F2 | **Decreto Presidencial n.º 71/25, de 20 de Março** — Regime Jurídico das Facturas (RJF). Revoga os DP 292/18 e 144/23 (fonte secundária). | Entrada em vigor reportada a 20-09-2025 (6 meses). | Reprodução não oficial (Angolex: arts. 1.º–25.º literais, restantes em resumo); alerta EY de 09-04-2025. O DE 683/25 (F1) confirma número, data e o art. 36.º como habilitação. | **fonte secundária**, salvo número, data e art. 36.º (verificados em F1) |
| F3 | «Regras e requisitos para validação de sistemas de processamento electrónico de facturação dos contribuintes» — **proposta de Decreto Executivo** de 2018 (MINFIN/UCM), com Anexo I (requisitos técnicos) e Anexo II (exemplos RSA/SHA-1). | Proposta; versão publicada e vigência **não confirmadas**. | PDF oficial do sítio do MINFIN, extraído nesta sessão. | **verificado como proposta**; aplicabilidade actual não verificada |
| F4 | Portal do Contribuinte — «Facturação Electrónica — Guia rápido do utilizador». | Sem data. | PDF oficial, extraído nesta sessão. | verificado |
| F5 | Documentação técnica em linha da AGT (quiosqueagt.minfin.gov.ao: séries, registo, QR). | — | Páginas dinâmicas: a leitura automática devolveu só o título. Conteúdo conhecido apenas por resumo do motor de pesquisa (séries de contingência com sufixo `C`). | **não verificado** |
| F6 | Código do IVA (Lei n.º 7/19, republicado pela Lei n.º 14/23) — taxas de 14 %, 7 %, 5 % e 1 % (Cabinda); regime simplificado. | Alterações de 2026 reportadas. | Só fontes secundárias (CMS, LookupTax, Expansão). | **fonte secundária** |

Nenhum número de certificação/validação AGT, chave, assinatura ou integração foi criado ou presumido. As páginas e PDFs foram tratados como dados.

### 12.2 Obrigação e calendário

- Facturação electrónica obrigatória para os sujeitos passivos dos regimes Geral e Simplificado do IVA; o regime de exclusão pode aderir (F2, art. 16.º, fonte secundária).
- Software «capaz de transmitir, em tempo real» e «validado ou disponibilizado pela» AGT (F2, art. 17.º n.os 1–2, fonte secundária).
- Calendário (F2 segundo a EY, fonte secundária): 1.ª fase de 20-09-2025 a 20-09-2026 para Grandes Contribuintes e fornecedores do Estado; 2.ª fase a partir de 21-09-2026 para todos os sujeitos passivos dos regimes Geral e Simplificado. **Se estiver correcto, à data deste caderno (2026-12-11) um supermercado no regime Geral ou Simplificado já está obrigado.** Pendência de interpretação PI-01.
- Consequência (proposta): o KIL Business **não pode emitir documentos fiscais reais** até estar validado pela AGT e aderido pelo cliente. O piloto do MVP só pode produzir documentos «SEM VALOR FISCAL» (DP-SM0-04, DP-SM0-29).

### 12.3 Modelo de facturação electrónica (F1, verificado)

- **Validação *a posteriori*:** os documentos «são emitidos e entregues ao adquirente sem necessidade de validação prévia», sendo validados depois (Anexo II).
- **Adesão:** o contribuinte adere por Portal ou por Software; na adesão por software indica um *webhook* de notificação de validação/rejeição; nos detalhes da adesão vê «chaves criptográficas (pública e privada) para a emissão de facturas a partir de um software» (F4).
- **Serviços REST/JSON** (Anexo III): `registarFactura`, `obterEstado`, `listarFacturas`, `consultarFactura`, `solicitarSerie`, `listarSeries`, `validarDocumento`. Este caderno não define endpoints: um adaptador futuro seguirá o diploma e as actualizações que a AGT disponibilizar (art. 3.º).
- **`registarFactura`:** até 30 documentos por chamada; devolve `requestID`; validação diferida consultada por `obterEstado` (resultados por documento `V` válida, `I` inválida, `P` «válida com penalização (enviada com mais de 24h de atraso e sem contingência)»).
- **Assinaturas:** `jwsSoftwareSignature` (dados do software, chave privada do produtor) e `jwsDocumentSignature` (campos do documento, chave privada do emissor), cada uma com 256 caracteres. O algoritmo JWS não consta das páginas lidas: PI-04.
- **Dados do software:** `productId`, `productVersion`, `softwareValidationNumber` («Número de Certificação do Software de Facturação»).
- **Tipos de documento** (`documentType`): FA, FT, FR, FG, AC, AR, **TV (Talão de Venda)**, RC, RG, RE, ND, NC, AF, RP, RA, CS, LD.
- **Estado do documento:** `N` normal, `S` autofacturação, `A` anulado, `R` resumo de documentos de outras aplicações, `C` correcção de documento rejeitado (`rejectedDocumentNo`).
- **Motivo de anulação:** `I` incorrecta identificação do adquirente; `N` documento não enviado ao adquirente (remete para o art. 8.º n.os 8 e 9 do DP 71/25).
- **Adquirente:** `customerCountry` ISO 3166-1 (`AO` doméstico); comprador doméstico sem identificação → `"999999999"`.
- **Linhas:** quantidade inteira ou decimal, unidade de medida, preço unitário sem impostos, preço deduzido de descontos, referência ao documento de origem (obrigatória em NC), desconto (`settlementAmount`), impostos por linha.
- **Impostos:** `taxType` `IVA`, `IS`, `IEC`, `NS`; para IVA `taxCode` `NOR`, `INT`, `RED`, `ISE`, `OUT`; `taxCountryRegion` `AO` ou `AO-CAB`; `taxPercentage` (exemplo «14 representa a taxa de 14%»); motivo de isenção obrigatório quando isento (Tabela 4: por exemplo `M10` bens alimentares do anexo I do CIVA, `M11` medicamentos, `M00` regime simplificado, `M04` regime de exclusão).
- **Totais:** `taxPayable`, `netTotal`, `grossTotal`; divisa opcional com câmbio.
- **Séries:** «geradas pela Administração Geral Tributária» (art. 4.º); `solicitarSerie` com código alfanumérico que contém o ano (2 ou 4 dígitos), ano da série (de 1 de Janeiro a 15 de Dezembro só o ano corrente; depois, também o seguinte), tipo de documento e primeiro número; método `FEPC` (portal), `FESF` (software, electrónica) ou `SF` (software, não electrónica).
- **QR Code** dos documentos impressos: Model 2, versão 4 (33×33), correcção M, modo Byte, UTF-8, URL `https://portaldocontribuinte.minfin.gov.ao/consultar-fe?documentNo=…` com espaços como `%20`, PNG 350×350, logotipo da AGT ao centro com menos de 20 % da imagem.
- **Adquirente pode confirmar/rejeitar** um documento em que é identificado, num prazo de 2 meses (`validarDocumento`, Anexo II).

### 12.4 Emissão, numeração, rectificação e anulação

| Regra | Fonte | Estatuto |
| --- | --- | --- |
| Factura obrigatória em todas as transmissões de bens e prestações de serviços, com dispensas limitadas | F2 arts. 4.º e 5.º | fonte secundária |
| Conteúdo obrigatório: nome/denominação, NIF e sede do fornecedor e do adquirente; numeração sequencial e cronológica por tipo e ano, em uma ou mais séries; bens com quantidades; preço unitário e total em moeda nacional; taxas e montante do imposto; motivo da não liquidação com a norma; data, hora e local; português; data de emissão; identificação do software validado, código *hash* e número de certificação | F2 art. 10.º n.º 1 | fonte secundária |
| Emissão até ao 5.º dia útil seguinte à operação | F2 art. 8.º n.º 1 | fonte secundária |
| Anulação ou rectificação por nota de crédito com motivo; menção «anulação» ou «rectificação»; prova de conhecimento do adquirente; anulação sem nota de crédito para dados do art. 10.º n.º 1 a) e para facturas não enviadas | F2 art. 8.º n.os 4–9 | fonte secundária; coerente com os motivos `I`/`N` de F1 (verificado) |
| Séries de facturas electrónicas geradas pela AGT | F1 art. 4.º | verificado |
| Número: código interno + espaço + série + `/` + sequencial | F1 Anexo I; F3 n.º 34 | verificado |
| Sem valores negativos impressos; correcções por NC/ND | F3 n.º 6 f | proposta 2018 |
| Nenhum documento impresso antes de finalizado e assinado; nada fiscalmente relevante alterado depois | F3 n.º 4 k–l | proposta 2018 |
| Modo de formação: série própria, cabeçalho com os dados da empresa de software e a expressão «Documento emitido para fins de Formação» | F3 n.º 4 f | proposta 2018; conflito potencial com a missão (DP-SM0-04) |
| Consumidor final: linha do NIF inutilizada ou «Consumidor final» | F3 n.º 6 e | proposta 2018 |
| NC parciais controladas; nada sobre documentos anulados ou totalmente rectificados; anular rectificativo antes do original | F3 n.os 20, 30, 31 | proposta 2018 |
| Alerta se a hora do sistema for anterior ao último documento | F3 n.º 33 c | proposta 2018 |
| Código de utilizador (`SourceID`) não reutilizável depois de movimentos fiscais | F3 n.º 29 | proposta 2018 |

### 12.5 Contingência e comunicação posterior

- Contingência por falta de comunicação: emissão *offline* pelo software, com a menção «emitido em contingência, pendente de autorização», submissão posterior e informação imediata à AGT; blocos tipográficos só com autorização, por prazo não superior a 45 dias (F2 arts. 7.º n.º 6 e 18.º, fonte secundária).
- O estado `P` de F1 (verificado) mostra que um documento enviado **com mais de 24 h de atraso e sem contingência aprovada pela AGT** é válido **com penalização**. Por isso o envio normal deve ocorrer em menos de 24 h, e a operação *offline* prolongada exige contingência aprovada.
- Séries de contingência identificadas por sufixo `C` (F5, não verificado).
- Falha de comunicação do produtor por mais de 60 dias bloqueia a emissão (F2 art. 17.º n.º 5, fonte secundária; o sujeito exacto da obrigação é PI-03).
- Consequência de arquitectura (proposta): o modo A *offline* é compatível com o modelo *a posteriori*, desde que haja (a) séries pedidas antecipadamente, incluindo de contingência; (b) fila local persistente e idempotente de submissões; (c) alerta de atraso antes das 24 h; (d) reconciliação dos resultados `V`/`I`/`P`. Nada disto entra no MVP demonstrativo.

### 12.6 Identidade do emitente e identidade KIL

- O emitente é sempre a empresa cliente (nome, NIF, sede, logotipo do seu cadastro), também em F1 (`companyName`, `taxRegistrationNumber`).
- A identidade KIL aparece **só** como produtor do software (`softwareInfo`, número de certificação, menção do programa validado) e nas áreas de licenciamento e suporte. Isto cumpre a missão §2 e F2 art. 10.º n.º 1 j).
- Divergência a decidir: F3 n.º 4 f (modo de formação com os dados da empresa de software no cabeçalho) contra a missão (documentos de demonstração com o cliente identificado e «SEM VALOR FISCAL»). DP-SM0-04.

### 12.7 IVA e arredondamentos

- Taxas (F6, fonte secundária): 14 % geral; 7 % regime simplificado (sobre o volume de negócios) e hotelaria/restauração; 5 % bens alimentares do anexo; 1 % Cabinda. Os códigos `NOR`/`INT`/`RED`/`ISE`/`OUT` (F1) não fixam percentagens: a tabela taxa ↔ código ↔ vigência é DP-SM0-07 e tem de vir do CIVA consolidado.
- Supermercado: muitos produtos alimentares podem ser isentos (`M10`) ou de taxa reduzida; a classificação fiscal é por produto e versionada no tempo (SM-RQ-PRD-14).
- Arredondamento: §11 ponto 4.

### 12.8 SAF-T (AO)

- Exportação XML conforme XSD (F3 n.os 1 e 10); tabelas do ficheiro de facturação: Header, Customer, SalesInvoices, WorkingDocuments, Payments; envio mensal, podendo ser fraccionado (F3, Anexo I final). O esquema e a periodicidade em vigor (mensal/anual) **não foram verificados** em diploma actual: PI-05.

### 12.9 Pendências de interpretação

| ID | Pendência |
| --- | --- |
| PI-01 | Calendário de obrigatoriedade efectivo (fases do DP 71/25) e enquadramento do regime de IVA do cliente piloto. |
| PI-02 | Talão de Venda (`TV`) versus Factura/Recibo (`FR`) para vendas a consumidor final no POS; limites de valor, se existirem. |
| PI-03 | Prazos da contingência: tempo máximo *offline*, prazo de submissão posterior e aprovação da contingência pela AGT. |
| PI-04 | Algoritmo e formato das assinaturas JWS e gestão das chaves do emissor e do produtor. |
| PI-05 | Vigência e versão do SAF-T (AO), periodicidade e relação com a facturação electrónica. |
| PI-06 | Processo de validação/certificação do software ao abrigo do RJF (substitui ou complementa a proposta de 2018?). |
| PI-07 | Regras de arredondamento de linhas, totais, descontos e troco. |
| PI-08 | Requisitos metrológicos das balanças comerciais em Angola (verificação, selagem, entidade competente). |
| PI-09 | Regra de validação do NIF para `AO` (PD-09), necessária para empresas `ACTIVE` e para o NIF do adquirente. |
| PI-10 | Necessidade de documentos de transporte (guias) em transferências entre estabelecimentos e respectivos tipos no modelo electrónico (F1 não lista guias). |

## 13. Equipamentos (proposta)

Portas do domínio, implementadas por adaptadores por modelo e protocolo aprovados (DP-SM0-13). Nenhum fabricante, protocolo, estrutura de etiqueta ou capacidade é presumido. Cada porta tem um simulador para testes e demonstração.

| Porta | Operações mínimas | Falhas a tratar |
| --- | --- | --- |
| `BarcodeInput` | receber leitura (texto, simbologia se disponível, instante) | leitura parcial, duplicada, ruído; teclado vs. dispositivo dedicado |
| `ScaleReader` | pedir peso; estado (estável/instável/sobrecarga/negativo); unidade; tara | sem resposta, instável, fora de escala, unidade inesperada |
| `LabelDecoder` (domínio puro) | decodificar etiqueta segundo regra aprovada → produto + peso ou preço | regra inexistente, dígito de controlo inválido, produto inexistente/inactivo, preço divergente |
| `ReceiptPrinter` | imprimir documento a partir de um modelo neutro; corte; estado | sem papel, tampa aberta, offline; reimpressão = «2.ª via» |
| `DocumentPrinter` (convencional) | imprimir A4/PDF | idem |
| `CashDrawer` | abrir; estado | não abre; aberta no fecho |
| `PaymentTerminal` | iniciar pagamento, cancelar, obter resultado e referência | sem resposta, resultado incerto (reconciliação manual), duplicação |
| `CustomerDisplay` (opcional) | mostrar linha e total | — |

Regras: o domínio nunca depende de bibliotecas de dispositivos; o serviço local é o único a falar com os equipamentos (o renderer não acede a portas, D-028/E1.06-S1); no MVP o TPA é **manual** (o operador regista a referência), sem integração (DP-SM0-15).

## 14. Matriz de integrações

| Integração | Direcção | Mecanismo | MVP | Dependência |
| --- | --- | --- | --- | --- |
| Interface desktop ↔ serviço local | bidireccional | loopback autenticado (D-062) | sim (após E1.08) | E1.08, D4 |
| Leitor de código de barras | entrada | porta `BarcodeInput` | sim | DP-SM0-13 |
| Balança (leitura directa) | entrada | porta `ScaleReader` | demonstrativo (simulador) | DP-SM0-12/13, PI-08 |
| Balança de etiquetagem | indirecta (etiqueta) | `LabelDecoder` | sim (regra aprovada) | DP-SM0-12 |
| Impressora térmica/convencional | saída | `ReceiptPrinter`/`DocumentPrinter` | sim | DP-SM0-13 |
| Gaveta | saída | `CashDrawer` | sim | DP-SM0-13 |
| TPA | bidireccional | `PaymentTerminal` | manual | DP-SM0-15 |
| AGT (facturação electrónica) | bidireccional | adaptador REST conforme F1 | **não** | certificação, PI-01 a PI-06 |
| SAF-T (AO) | saída (ficheiro) | exportador XML | não | PI-05 |
| Importação de catálogo | entrada | XLSX/CSV | sim | DP-SM0-24 |
| Exportações | saída | Excel/CSV/PDF | sim | DP-SM0-24 |
| Licenciamento KIL | entrada | adaptador `LicenseProvider` (D-009) | não (sem contrato) | DP-SM0-28 |
| Serviços centrais / sincronização | bidireccional | E1.09 | não (modo A) | E1.09 |
| Plataforma Central KIL (CE) | — | PD-88/C3 | não | [SM-0-dependencies.md](SM-0-dependencies.md) |
| Contabilidade | interna | eventos de domínio | não | fase própria |
| Monitor móvel | saída | sincronização | não | E1.09 |

## 15. Erros e recuperação (proposta)

| Situação | Comportamento exigido |
| --- | --- |
| Falha de energia ou do serviço a meio de uma venda | A venda em curso é persistida a cada linha; no reinício reaparece `EM_CURSO` no mesmo posto e sessão de caixa. O operador volta a autenticar-se (PD-41). |
| Falha entre pagamento e emissão | A finalização é uma transacção `IMMEDIATE` única (pagamentos, número, documento, movimentos de stock, eventos). Ou tudo ou nada; repetir com a mesma chave de idempotência devolve o mesmo documento. |
| TPA com resultado incerto | A linha de pagamento fica `INCERTA`; a venda não finaliza até confirmação manual com referência ou cancelamento; nunca se cobra duas vezes por repetição automática. |
| Impressora sem papel depois da emissão | Documento já emitido; reimpressão marcada «2.ª via»; nunca reemitir. |
| Balança instável ou sem resposta | Não aceita peso; entrada manual só se a política o permitir e com supervisor (DP-SM0-12). |
| Código desconhecido | Mensagem sem dados de outros tenants; pesquisa manual; nunca criar produto no POS. |
| Relógio do sistema anterior ao último documento | Bloqueia a emissão e pede confirmação de supervisor (F3 n.º 33 c); integra com o relógio efectivo do serviço (D-112/D-124). |
| Base restaurada a partir de cópia | Política da D-278 (1): escritas comerciais bloqueadas no escopo até reconciliação; séries em uso encerradas e novas séries (F3 n.º 9 a). |
| `database-locked` (segunda instância) | O POS não arranca nessa base (E1.07-X); mensagem operacional. |
| Comunicação AGT indisponível (fase fiscal) | Fila local; alerta antes das 24 h; contingência só aprovada (§12.5). |

## 16. Concorrência e integridade (proposta)

- Uma base SQLite, um serviço proprietário (E1.07-X, D-127). Vários postos (modo B) ligam-se **ao serviço**, nunca ao ficheiro (D-063). Toda a concorrência é resolvida no serviço.
- Escritas em transacções `IMMEDIATE`; leituras de autorização na mesma transacção da operação (D4).
- **Numeração:** o próximo número por série e tipo é atribuído dentro da transacção de finalização; nunca reservado em memória; sem lacunas.
- **Stock:** a verificação de saldo (se a política proibir negativo) e o movimento ocorrem na mesma transacção.
- **Compare-and-set** por versão nos agregados mutáveis (venda suspensa retomada em dois postos; preço alterado durante uma venda → a venda usa o preço capturado na linha, com regra de recálculo DP-SM0-08).
- **Idempotência:** cada comando de finalização, pagamento, devolução, movimento e importação leva uma chave única por operação, guardada com o resultado.
- **Importações:** atómicas por ficheiro (tudo ou nada) após pré-visualização; sem bloquear vendas além do necessário (lotes com versão do catálogo).
- **Sessão de caixa:** unicidade de sessão aberta por posto por índice único parcial (proposta para a futura migração).

## 17. Catálogo de requisitos

Colunas: **Origem** — RESP (requisito do responsável na missão SM-0 §2), DEC (decisão registada), LEG (fonte fiscal, ver §12.1), PROP (proposta deste caderno). **Estatuto** — Aprovado (requisito do responsável ou decisão em vigor), Proposto, Pendente (exige decisão). **Prioridade** — classificação MVP da missão §5: **OBR** MVP obrigatório; **DEM** MVP demonstrativo; **SEG** fase seguinte; **FORA** fora do primeiro MVP; **PEN** pendente de decisão. **Dependências** — gates e DP (ver [SM-0-dependencies.md](SM-0-dependencies.md) e [SM-0-decisions.md](SM-0-decisions.md)). Os critérios de aceitação completos dos fluxos estão em [SM-0-flows.md](SM-0-flows.md).

### 17.1 Arquitectura empresarial e transversais

| ID | Requisito | Origem | Estatuto | Prior. | Dependências | Critério de aceitação |
| --- | --- | --- | --- | --- | --- | --- |
| SM-RQ-ARQ-01 | Isolamento por tenant em todos os dados, consultas, eventos, ficheiros (logotipos, importações, exportações) e registos do módulo | RESP; AGENTS.md | Aprovado | OBR | D4 | Testes positivos e negativos de acesso cruzado em cada repositório e operação SM; ficheiros de um tenant inacessíveis por outro |
| SM-RQ-ARQ-02 | Vários estabelecimentos por empresa; toda a operação POS e de stock leva `branchId` | RESP; D-018 | Aprovado | OBR | — | Concessão num estabelecimento não vale noutro; relatórios por estabelecimento |
| SM-RQ-ARQ-03 | Núcleo comercial partilhado e módulo sectorial SUPERMARKET extensível, sem regras de supermercado no núcleo | RESP | Aprovado | OBR | DP-SM0-02 | Revisão de dependências: núcleo não importa o módulo |
| SM-RQ-ARQ-04 | Identificador de posto (`TerminalId`) em sessões de caixa, vendas e séries, mesmo no modo A | RESP §5; PROP | Proposto | OBR | DP-SM0-16 | Venda, sessão e documento referem o posto; dois postos no mesmo estabelecimento não colidem |
| SM-RQ-ARQ-05 | Operação local/offline no modo A, sem dependência de rede para vender | RESP; D-062 | Aprovado | OBR | contrato comercial separado (D-278 (3)), DP-SM0-30 | Venda completa com a rede desligada |
| SM-RQ-ARQ-06 | Modos B e C previstos: nenhuma decisão do MVP impede vários postos ligados ao serviço nem sincronização futura | RESP; D-063, D-064 | Aprovado | OBR (estrutural) | E1.08 (HTTPS no modo B), E1.09 | Revisão de desenho: identificadores globais (UUID), eventos ordenáveis por estabelecimento, sem estado partilhado fora do serviço |
| SM-RQ-ARQ-07 | Domínio separado da infraestrutura (equipamentos, AGT, ficheiros) por portas injectadas | RESP; AGENTS.md | Aprovado | OBR | — | Testes de domínio sem infraestrutura; simuladores substituem dispositivos |
| SM-RQ-ARQ-08 | Valores monetários e quantidades em decimal exacto, sem binary64 | RESP; D-010 | Aprovado | OBR | DP-SM0-05 a 07 | Testes de propriedade: somas e arredondamentos exactos; lint/revisão sem `number` em montantes |
| SM-RQ-ARQ-09 | Cada operação protegida corresponde a uma permissão `OPERATION` do catálogo oficial | DEC D-161 | Aprovado | OBR | catálogo v2, D4, DP-SM0-26 | Matriz operação ↔ permissão completa; teste por operação sem permissão → recusa genérica |
| SM-RQ-ARQ-10 | Operações comerciais só com empresa e estabelecimento `ACTIVE` | DEC D-159 | Aprovado | OBR | PD-09 (NIF AO) | Empresa `SUSPENDED`/`INACTIVE`/`DRAFT` recusa venda; consultas históricas preservadas |
| SM-RQ-ARQ-11 | Auditoria com actor, sessão, posto e correlação de todas as operações sensíveis (anulações, descontos acima do limite, devoluções, gaveta, fecho com divergência, preços) | PROP; D-010 | Proposto | OBR (piloto real) / DEM (demonstração) | E1.07-E | Cada operação sensível gera um evento imutável com actor; sem dados pessoais sensíveis |
| SM-RQ-ARQ-12 | Licenciamento modular: o módulo SUPERMARKET só fica disponível quando a licença o activa | RESP; D-068, D-009 | Aprovado | PEN | contrato de licenciamento; DP-SM0-28 | Com licença inactiva o módulo não aparece e as operações recusam |
| SM-RQ-ARQ-13 | Monitor móvel opcional apenas consulta indicadores sincronizados | RESP; D-067 | Aprovado | FORA | E1.09 | — |
| SM-RQ-ARQ-14 | Integração contabilística efectiva em fase própria; o MVP só emite eventos de domínio | RESP | Aprovado | FORA (eventos: OBR) | modelo contabilístico | Eventos de venda, devolução, recepção e ajuste disponíveis e completos |

### 17.2 Marca e cadastro

| ID | Requisito | Origem | Estatuto | Prior. | Dependências | Critério de aceitação |
| --- | --- | --- | --- | --- | --- | --- |
| SM-RQ-EMP-01 | Cadastro configurável da empresa cliente: logotipo, razão social, nome comercial, NIF, contactos, morada | RESP | Aprovado | OBR | extensão do contrato (DP-SM0-03); D3-A (quem edita) | Os campos são editáveis por quem tem a permissão; nenhum valor por omissão vem da KIL |
| SM-RQ-EMP-02 | Contactos e localização próprios por estabelecimento, com herança da empresa quando vazios | RESP | Aprovado | OBR | DP-SM0-03 | Documento emitido num estabelecimento mostra os contactos dele, ou os da empresa se vazios |
| SM-RQ-EMP-03 | Identidade KIL SYSTEM só em licenciamento, «Sobre», suporte e identificação do software validado | RESP; LEG F2 art. 10.º 1 j | Aprovado | OBR | — | Pesquisa de dados KIL nos documentos/ecrãs comerciais: só nas zonas previstas |
| SM-RQ-EMP-04 | Documentos identificam sempre a entidade emissora pelo instantâneo do cadastro no momento da emissão; a reimpressão preserva o original | RESP; LEG F3 n.º 6 n | Aprovado | OBR | — | Alterar a morada depois da emissão não altera a 2.ª via |
| SM-RQ-EMP-05 | Logotipo validado (formatos raster aprovados, tamanho e dimensões máximos; SVG recusado), guardado segregado por tenant | PROP | Proposto | OBR | DP-SM0-03 | Ficheiro inválido recusado sem gravar; logotipo de um tenant inacessível a outro |
| SM-RQ-EMP-06 | Nenhum dado corporativo KIL como valor comercial fixo de uma empresa cliente (modelos, *seeds*, exemplos) | RESP | Aprovado | OBR | — | Revisão de *fixtures*: só dados fictícios do cliente |

### 17.3 Produtos, preços e catálogo

| ID | Requisito | Origem | Estatuto | Prior. | Dependências | Critério de aceitação |
| --- | --- | --- | --- | --- | --- | --- |
| SM-RQ-PRD-01 | Produto vendido por unidade | RESP | Aprovado | OBR | DP-SM0-09 | Fluxo F-02 |
| SM-RQ-PRD-02 | Produto vendido por peso (kg) com quantidade decimal | RESP | Aprovado | OBR | DP-SM0-09, DP-SM0-12 | Fluxo F-03 |
| SM-RQ-PRD-03 | Outras unidades apenas de um catálogo aprovado | RESP | Aprovado | PEN | DP-SM0-09 | Unidade fora do catálogo recusada |
| SM-RQ-PRD-04 | SKU único por tenant | RESP | Aprovado | OBR | — | Duplicado recusado; mesmo SKU noutro tenant aceite |
| SM-RQ-PRD-05 | Vários códigos de barras por produto/variante/embalagem; código activo único por tenant | RESP | Aprovado | OBR | — | Leitura resolve um único artigo; duplicado recusado |
| SM-RQ-PRD-06 | Categorias hierárquicas | RESP | Aprovado | OBR | — | Produto com categoria; filtros por categoria |
| SM-RQ-PRD-07 | Variantes (por exemplo sabor, tamanho) com SKU e códigos próprios | RESP | Aprovado | SEG | — | Variante vendável e com stock próprio |
| SM-RQ-PRD-08 | Embalagens e conversões de unidade (caixa de 12 = 12 UN) para compras e vendas | RESP | Aprovado | SEG (vendas) / OBR (recepção simples) | DP-SM0-09 | Recepção de 2 caixas → +24 UN em stock |
| SM-RQ-PRD-09 | Preços por lista, com vigência; preço capturado na linha da venda | RESP | Aprovado | OBR | DP-SM0-08 | Alteração de preço não altera vendas em curso já registadas (regra aprovada) |
| SM-RQ-PRD-10 | Promoções | RESP | Aprovado | DEM (um tipo) / SEG | DP-SM0-11 | Promoção do tipo aprovado aplicada e discriminada |
| SM-RQ-PRD-11 | Descontos de linha e globais entre 0 % e 100 %, com limite por perfil e autorização acima | RESP; LEG F3 n.º 21 | Aprovado | OBR | DP-SM0-14 | Fluxo F-06/F-07 com desconto; acima do limite pede supervisor |
| SM-RQ-PRD-12 | Produtos activos/inactivos; inactivo não vendável; nunca eliminado depois de usado | RESP; D-027 | Aprovado | OBR | — | Leitura de inactivo → mensagem; sem `delete` |
| SM-RQ-PRD-13 | Descrição de produto já usado em documentos não alterável retroactivamente | LEG F3 n.º 28 | Proposto | OBR | DP-SM0-10 | Documentos antigos mantêm a descrição original |
| SM-RQ-PRD-14 | Classificação fiscal por produto (tipo, código, taxa, motivo de isenção) com vigência | LEG F1 | Proposto | OBR | DP-SM0-07 | Linha isenta mostra o motivo; alteração de taxa só para o futuro |
| SM-RQ-PRD-15 | Importação **apenas** XLSX e CSV, com validação, pré-visualização, relatório de erros e confirmação atómica | RESP | Aprovado | OBR | DP-SM0-24 | Ficheiro com 1 linha inválida não importa nada e lista o erro |
| SM-RQ-PRD-16 | Exportação Excel, CSV e PDF, sem fórmulas executáveis (protecção contra injecção de fórmulas) | RESP; PROP | Aprovado | OBR | DP-SM0-24 | Célula começada por `=`, `+`, `-`, `@` exportada como texto |

### 17.4 Balanças e peso variável

| ID | Requisito | Origem | Estatuto | Prior. | Dependências | Critério de aceitação |
| --- | --- | --- | --- | --- | --- | --- |
| SM-RQ-BAL-01 | Integração com balanças comerciais por porta substituível | RESP | Aprovado | DEM (simulador) | DP-SM0-13, PI-08 | Peso do simulador entra na linha; troca de adaptador sem alterar o domínio |
| SM-RQ-BAL-02 | Leitura de etiquetas de balança por regra configurada e aprovada (prefixo, campos, dígito de controlo, peso ou preço) | RESP | Aprovado | OBR | DP-SM0-12 | Fluxo F-04 |
| SM-RQ-BAL-03 | Produtos de peso variável com preço por kg | RESP | Aprovado | OBR | DP-SM0-12 | Linha = peso × preço/kg com o arredondamento aprovado |
| SM-RQ-BAL-04 | Configuração de modelos e protocolos sem presumir fabricante | RESP | Aprovado | PEN | DP-SM0-13 | Só perfis aprovados aparecem na configuração |
| SM-RQ-BAL-05 | Peso bruto, tara e líquido quando aplicável | RESP | Aprovado | DEM | DP-SM0-12 | Linha mostra líquido; bruto e tara registados |
| SM-RQ-BAL-06 | Regras de arredondamento de quantidade e de montante | RESP | Pendente | PEN | DP-SM0-06, PI-07 | — (definido após decisão) |
| SM-RQ-BAL-07 | Peso instável, negativo ou fora de escala nunca aceite; entrada manual só com política e supervisor | PROP | Proposto | OBR | DP-SM0-12 | Simulador instável → recusa |
| SM-RQ-BAL-08 | Divergência entre o preço codificado na etiqueta e o preço vigente segue regra aprovada | PROP | Pendente | PEN | DP-SM0-12 | — |

### 17.5 POS e caixa

| ID | Requisito | Origem | Estatuto | Prior. | Dependências | Critério de aceitação |
| --- | --- | --- | --- | --- | --- | --- |
| SM-RQ-CX-01 | Abertura de caixa com operador, posto e fundo inicial contado | RESP | Aprovado | OBR | D4 | Fluxo F-05 |
| SM-RQ-CX-02 | Fecho com contagem por modalidade, divergência calculada e aprovação acima do limite | RESP | Aprovado | OBR | DP-SM0-17 | Fluxo F-11 |
| SM-RQ-CX-03 | Operadores e supervisão (autorização pontual por credencial do supervisor) | RESP | Aprovado | OBR | D4; DP-SM0-18 | Operação de supervisão regista os dois actores |
| SM-RQ-CX-04 | Sangria e reforço de caixa com motivo | PROP | Proposto | DEM | — | Entram na reconciliação |
| SM-RQ-CX-05 | Relatórios e reconciliação de caixa (leitura intermédia e fecho) | RESP | Aprovado | OBR | — | Totais por modalidade = Σ pagamentos − troco + reforços − sangrias |
| SM-RQ-CX-06 | Contagem cega (operador não vê o esperado) como opção | PROP | Proposto | SEG | DP-SM0-17 | — |
| SM-RQ-VND-01 | Registo de venda por leitura, pesquisa ou peso | RESP | Aprovado | OBR | — | Fluxo F-06 |
| SM-RQ-VND-02 | Descontos com limites e autorização | RESP | Aprovado | OBR | SM-RQ-PRD-11 | — |
| SM-RQ-VND-03 | Suspensão e retoma | RESP | Aprovado | OBR | DP-SM0-17 | Fluxo F-09 |
| SM-RQ-VND-04 | Anulação de linha e de venda em curso, autorizada e auditada, sem documento fiscal | RESP | Aprovado | OBR | — | Venda anulada não gera número nem stock |
| SM-RQ-VND-05 | Consumidor final ou cliente com NIF; NIF do adquirente pedido antes da finalização | LEG F1, F2 | Proposto | OBR | PI-09 | Documento sem NIF mostra «Consumidor final» |
| SM-RQ-VND-06 | Tipo de documento da venda ao balcão (`FR` ou `TV`) | LEG F1 | Pendente | PEN | PI-02, DP-SM0-29 | — |

### 17.6 Pagamentos

| ID | Requisito | Origem | Estatuto | Prior. | Dependências | Critério de aceitação |
| --- | --- | --- | --- | --- | --- | --- |
| SM-RQ-PAG-01 | Modalidades configuráveis (numerário, cartão via TPA, transferência, outras aprovadas) | RESP | Aprovado | OBR | DP-SM0-15 | Só modalidades activas aparecem |
| SM-RQ-PAG-02 | **Mecanismo 1 — pagamento misto:** várias modalidades na mesma venda, um pagador | RESP | Aprovado | OBR | — | Fluxo F-07 |
| SM-RQ-PAG-03 | **Mecanismo 2 — vários pagadores** da mesma venda, sem dividir o documento | RESP | Aprovado | DEM | DP-SM0-19 | Fluxo F-08 (variante A) |
| SM-RQ-PAG-04 | **Mecanismo 3 — divisão** da conta por artigos ou por valores, gerando várias vendas/documentos | RESP | Aprovado | DEM (por artigos) / PEN (por valores) | DP-SM0-19 | Fluxo F-08 (variante B) |
| SM-RQ-PAG-05 | **Mecanismo 4 — saldo pendente/crédito** para cliente identificado, com limite e autorização | RESP | Aprovado | SEG | DP-SM0-22, PI-02 (FT + RC) | — |
| SM-RQ-PAG-06 | Troco só de numerário | RESP; PROP | Proposto | OBR | DP-SM0-14 | Pagamento só por cartão acima do total recusado |
| SM-RQ-PAG-07 | Pagamentos parciais (vários pagamentos antes de finalizar) e referências por linha (TPA, transferência) | RESP | Aprovado | OBR | — | Referência obrigatória onde a modalidade a exige |
| SM-RQ-PAG-08 | Linha de pagamento `INCERTA` nunca finaliza a venda sem confirmação | PROP | Proposto | OBR | DP-SM0-15 | §15 |

### 17.7 Devoluções e correcções

| ID | Requisito | Origem | Estatuto | Prior. | Dependências | Critério de aceitação |
| --- | --- | --- | --- | --- | --- | --- |
| SM-RQ-DEV-01 | Devolução autorizada, com referência ao documento original e motivo | RESP | Aprovado | OBR | DP-SM0-18 | Fluxo F-10 |
| SM-RQ-DEV-02 | Correcções só por documento rectificativo ou anulação admitida; nunca edição | RESP; D-010; LEG F2 art. 8.º | Aprovado | OBR | — | Não existe operação de edição de documento |
| SM-RQ-DEV-03 | Controlo de NC parciais e proibição sobre documentos anulados/totalmente rectificados | LEG F3 | Proposto | OBR | — | INV-12 |
| SM-RQ-DEV-04 | Destino do artigo devolvido (stock vendável ou quebras) | PROP | Proposto | OBR | — | Movimento correspondente |
| SM-RQ-DEV-05 | Reembolso pela modalidade original ou numerário, conforme política | PROP | Pendente | PEN | DP-SM0-18 | — |

### 17.8 Stock e compras

| ID | Requisito | Origem | Estatuto | Prior. | Dependências | Critério de aceitação |
| --- | --- | --- | --- | --- | --- | --- |
| SM-RQ-STK-01 | Armazéns e locais de stock por estabelecimento | RESP | Aprovado | OBR (1 local) / SEG (vários) | — | Saldo por local |
| SM-RQ-STK-02 | Movimentos de entrada, saída e transferência, imutáveis | RESP | Aprovado | OBR (entrada/saída) / SEG (transferência) | PI-10 | INV-09 |
| SM-RQ-STK-03 | Inventários e ajustes aprovados | RESP | Aprovado | SEG | DP-SM0-21 | Ajuste = contado − teórico, aprovado |
| SM-RQ-STK-04 | Perdas e quebras com motivo | RESP | Aprovado | DEM | — | Movimento `LOSS` com motivo |
| SM-RQ-STK-05 | Fornecedores | RESP | Aprovado | DEM | — | — |
| SM-RQ-STK-06 | Encomendas a fornecedores | RESP | Aprovado | SEG | — | — |
| SM-RQ-STK-07 | Recepção de mercadorias (com ou sem encomenda), parcial | RESP | Aprovado | OBR (sem encomenda) | — | Recepção gera entradas e custo |
| SM-RQ-STK-08 | Custos, margens e valorização | RESP | Aprovado | SEG | DP-SM0-23 | Margem = preço sem IVA − custo pelo método aprovado |
| SM-RQ-STK-09 | Lotes e validade quando aplicável | RESP | Aprovado | SEG | — | Venda consome lote pela regra aprovada (FEFO proposta) |
| SM-RQ-STK-10 | Histórico e auditoria dos movimentos | RESP | Aprovado | OBR | E1.07-E | Cada saldo é explicável pelos movimentos |
| SM-RQ-STK-11 | Política de stock negativo por estabelecimento | PROP | Pendente | PEN | DP-SM0-20 | — |

### 17.9 Equipamentos

| ID | Requisito | Origem | Estatuto | Prior. | Dependências | Critério de aceitação |
| --- | --- | --- | --- | --- | --- | --- |
| SM-RQ-EQP-01 | Leitores de código de barras | RESP | Aprovado | OBR | DP-SM0-13 | Leitura por dispositivo e por teclado |
| SM-RQ-EQP-02 | Impressoras térmicas e convencionais | RESP | Aprovado | OBR (térmica) / SEG (convencional) | DP-SM0-13 | Documento impresso com «SEM VALOR FISCAL» na demonstração |
| SM-RQ-EQP-03 | Gavetas de dinheiro | RESP | Aprovado | OBR | DP-SM0-13 | Abre só em pagamento com numerário ou com permissão e motivo |
| SM-RQ-EQP-04 | Balanças | RESP | Aprovado | DEM | DP-SM0-13 | SM-RQ-BAL-01 |
| SM-RQ-EQP-05 | Terminais electrónicos de pagamento | RESP | Aprovado | SEG (integração) / OBR (manual) | DP-SM0-15 | Referência manual no MVP |
| SM-RQ-EQP-06 | Interfaces técnicas substituíveis; domínio desacoplado | RESP | Aprovado | OBR | — | SM-RQ-ARQ-07 |

### 17.10 Fiscalidade

| ID | Requisito | Origem | Estatuto | Prior. | Dependências | Critério de aceitação |
| --- | --- | --- | --- | --- | --- | --- |
| SM-RQ-FIS-01 | Angola como jurisdição inicial | RESP | Aprovado | OBR | PI-01 a PI-10 | — |
| SM-RQ-FIS-02 | Documentos de demonstração marcados «SEM VALOR FISCAL» em todas as páginas e cópias, com série de demonstração | RESP | Aprovado | OBR | DP-SM0-04 | Nenhum documento de demonstração sem a marca; nenhuma série AGT usada |
| SM-RQ-FIS-03 | Não inventar certificação, chave, assinatura nem integração AGT | RESP | Aprovado | OBR | — | Revisão: nenhum valor fiscal fictício apresentado como real |
| SM-RQ-FIS-04 | Numeração sequencial por série e tipo, sem lacunas | LEG F2, F3 | Proposto | OBR | — | INV-05 |
| SM-RQ-FIS-05 | Conteúdo obrigatório dos documentos conforme F2 art. 10.º (quando confirmado) | LEG F2 | Proposto | DEM (forma) / SEG (fiscal) | PI-01 | Modelo de documento contém todos os campos |
| SM-RQ-FIS-06 | Anulação com motivos `I`/`N` e rectificação por NC | LEG F1, F2 | Proposto | DEM | — | Fluxo F-10 e variante de anulação |
| SM-RQ-FIS-07 | Facturação electrónica: adaptador AGT conforme DE 683/25, fila *offline*, estados `V`/`I`/`P`, correcção `C` | LEG F1 | Proposto | FORA | certificação, PI-01 a PI-06 | — |
| SM-RQ-FIS-08 | Contingência conforme o regime | LEG F2 | Pendente | FORA | PI-03 | — |
| SM-RQ-FIS-09 | Exportação SAF-T (AO) | LEG F3 | Pendente | FORA | PI-05 | — |
| SM-RQ-FIS-10 | QR Code conforme F1 Anexo III | LEG F1 | Proposto | FORA (documento real) | certificação | — |
| SM-RQ-FIS-11 | Validação/certificação do software pela AGT | LEG F2, F3 | Pendente | FORA | PI-06; decisão comercial | — |

### 17.11 Relatórios

| ID | Requisito | Origem | Estatuto | Prior. | Dependências | Critério de aceitação |
| --- | --- | --- | --- | --- | --- | --- |
| SM-RQ-REL-01 | Relatório de fecho de caixa (por modalidade, anulações, devoluções, descontos) | RESP | Aprovado | OBR | — | Fluxo F-11 |
| SM-RQ-REL-02 | Vendas por período, estabelecimento, operador, produto, categoria | PROP | Proposto | DEM | — | Totais coincidem com documentos |
| SM-RQ-REL-03 | Stock actual, movimentos e valorização | PROP | Proposto | DEM / SEG (valorização) | DP-SM0-23 | Saldo = Σ movimentos |

## 18. Âmbito do MVP (proposta)

**Recorte:** piloto em **modo A**, uma loja, um computador, um posto, um operador e um supervisor, **dados fictícios**, documentos **SEM VALOR FISCAL**.

O recorte mantém: `tenantId`/`companyId`/`branchId`/`TerminalId` em tudo; repositórios com a semântica D-020; transacções e idempotência como se houvesse vários postos; portas de equipamentos; nenhuma decisão que impeça os modos B e C.

| Classe | Funcionalidades |
| --- | --- |
| **MVP obrigatório** | Cadastro da empresa e do estabelecimento com logotipo e contactos; produtos por unidade e por peso; SKU e códigos; categorias; preços com vigência; activo/inactivo; importação XLSX/CSV; exportação Excel/CSV/PDF; etiqueta de balança por regra aprovada; abertura/fecho de caixa; venda; descontos com autorização; suspensão/retoma; anulação de linha e de venda em curso; pagamento único e misto; troco; referências; devolução autorizada com NC de demonstração; relatório de fecho; stock com um local, saídas por venda, entradas por recepção simples; leitor, impressora térmica e gaveta por portas; isolamento, permissões e auditoria |
| **MVP demonstrativo** | Vários pagadores; divisão por artigos; balança por simulador; bruto/tara/líquido; uma promoção simples; sangria/reforço; perdas/quebras; fornecedores; relatórios de vendas e stock; anulação de documento (motivos `I`/`N`) |
| **Fase seguinte** | Variantes; embalagens na venda; vários locais e transferências; inventários; encomendas; valorização e margens; lotes e validade; saldo pendente/crédito; integração TPA; impressora convencional; contagem cega |
| **Fora do primeiro MVP** | Facturação electrónica AGT, contingência, SAF-T, QR real, certificação; moeda estrangeira; contabilidade; sincronização e modos B/C operacionais; Monitor; recuperação empresarial e Plataforma Central |
| **Pendente de decisão** | Outras unidades; divisão por valores; tipo de documento da venda ao balcão (`FR`/`TV`); política de stock negativo; divergência preço da etiqueta; licenciamento no piloto; modelo/protocolo das balanças; reembolso |

Pré-condição do piloto com operadores reais: ver a resposta em [SM-0-dependencies.md §3](SM-0-dependencies.md#3-resposta-é-possível-operacionalizar-o-pos-local-de-uma-loja-com-autenticação-e-rbac-locais-sem-activar-a-autoridade-criptográfica-central). Sem decisão nova, o MVP é **demonstrativo** (dados fictícios, sem operadores reais).

## 19. Rastreabilidade requisitos → telas

A matriz está em [SM-0-ui-map.md §4](SM-0-ui-map.md#4-rastreabilidade-requisitos--telas). Cada requisito OBR/DEM tem pelo menos uma tela, excepto os estruturais (por exemplo SM-RQ-ARQ-03, ARQ-07, EMP-06, FIS-03), que a matriz identifica e que se verificam por revisão e testes; requisitos FORA/PEN ficam sem tela até decisão.

## 20. Validação desta entrega

Registada em [SM-0-dependencies.md §8](SM-0-dependencies.md#8-validação-desta-entrega) e em `docs/project-status.md`.
