# SM-0 — Caderno de requisitos funcionais do Supermercado/POS

- Estado: **proposta documental, corrigida pela [SM-0-R1](SM-0-R1.md) depois da revisão independente [SM-0-M](https://github.com/SilveiraGomes/kilsystem-business/blob/docs/sm-0-m-review/docs/tasks/SM-0-M.md) (branch `docs/sm-0-m-review`).** A [D-285](../decisions.md) aprova **só** a DP-SM0-01, com alteração (três entregas, §18), e a DP-SM0-29 (a) (piloto apenas demonstrativo). As outras 28 DP-SM0 continuam propostas. Nada foi implementado: sem tabelas, migrações, código POS, endpoints, alterações ao parser criptográfico nem à interface desktop. **Aprovar um documento não autoriza implementar:** cada incremento SM exige autorização própria ([SM-0-dependencies §4](SM-0-dependencies.md#4-sequência-técnica-recomendada-proposta)).
- Autorização: missão do responsável «KIL BUSINESS — SM-0 — Caderno de Requisitos Funcionais do Supermercado/POS» (2026-12-11). Autoriza só análise e documentação, numa branch documental, sem merge.
- Base: `main` = `origin/main` = `9030e6e889b4823f2e8a85794d7caa6693707bf4` (merge do PR #77, D-284), actualizada por *fast-forward* a partir de `307d1d1`. Branch: `docs/sm-0-supermarket-requirements`.
- Documentos do conjunto:
  - este ficheiro — especificação principal (modelo, requisitos, fiscalidade, MVP);
  - [SM-0-decisions.md](SM-0-decisions.md) — decisões pendentes (DP-SM0-01 a DP-SM0-30) e alternativas;
  - [SM-0-flows.md](SM-0-flows.md) — fluxos de negócio, cenários de demonstração e critérios de aceitação;
  - [SM-0-ui-map.md](SM-0-ui-map.md) — mapa de telas, sem implementação visual;
  - [SM-0-dependencies.md](SM-0-dependencies.md) — gates de segurança, resposta à pergunta da missão §6, sequência técnica e GO/NO-GO.
- Regra de leitura: **(verificado)** = lido no repositório, num diploma oficial ou executado nesta sessão; **(fonte secundária)** = lido em texto não oficial (escritório, consultora, reprodução de diploma), por confirmar no Diário da República; **(proposta)** = só vigora depois de aprovado; **(não verificado)** = não confirmado, com o motivo.
- Gate seguinte: conferência independente das correcções da SM-0-R1 ([SM-0-R1 §6](SM-0-R1.md#6-revisão-incremental-independente)); depois, autorização própria da SM-UX e decisões do responsável sobre as DP-SM0 de cada incremento ([SM-0-decisions.md §1](SM-0-decisions.md#1-decisões-que-bloqueiam-implementação)).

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
| Conta dividida | Divisão de uma venda em várias vendas/documentos antes da finalização: por artigos (mecanismo 3, SM-RQ-PAG-04) ou por valores (mecanismo 4, SM-RQ-PAG-09, produto final). |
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
| INV-06 | Uma venda só é finalizada se `Σ pagamentos líquidos de troco = total`, ou com saldo pendente autorizado para cliente identificado (crédito, SM-RQ-PAG-05, produto final). Na SM-0-R1 a numeração dos mecanismos passou a seguir a revisão SM-0-M: 1 misto, 2 vários pagadores, 3 divisão por artigos, 4 divisão por valores. O crédito deixou de ser o «mecanismo 4». |
| INV-07 | Troco só sai de numerário e nunca excede o numerário entregue. Cada pagamento em modalidade que não seja numerário é ≤ ao valor em falta no momento em que é registado; o excesso só pode vir do numerário (DP-SM0-14; §11.1 passo 8). |
| INV-08 | No máximo uma sessão de caixa aberta por posto; uma venda pertence a uma sessão aberta. |
| INV-09 | Movimentos de stock são imutáveis; o saldo é a soma dos movimentos (ou uma projecção verificável contra ela). |
| INV-10 | Por omissão, uma saída que deixaria o saldo negativo é **recusada** na mesma transacção do movimento. Excepções só explícitas, autorizadas e auditadas; o stock negativo nunca substitui o saldo inicial (proposta da DP-SM0-20, revista na SM-0-R1; não ratificada). |
| INV-11 | Descontos entre 0 % e 100 % (proposta AGT 2018, n.º 21); acima do limite do operador exigem autorização de supervisor. |
| INV-12 | Uma nota de crédito não excede, por linha, a quantidade e o valor ainda não rectificados do documento de origem; nada sobre documentos anulados ou totalmente rectificados (proposta AGT 2018, n.os 20 e 30). |
| INV-13 | Os documentos identificam o emitente pelo instantâneo do cadastro da empresa cliente no momento da emissão; a identidade KIL só aparece como produtor do software (§12.6). |
| INV-14 | Qualquer documento de demonstração tem «SEM VALOR FISCAL» e uma série própria de demonstração, nunca uma série AGT (missão §3; DP-SM0-04). |
| INV-15 | Operações `OPERATION` só com empresa `ACTIVE`, estabelecimento `ACTIVE` e permissão concedida no estabelecimento (D-154, D-159). |
| INV-16 | Uma mesma intenção de venda, pagamento ou movimento aplicada duas vezes produz um só efeito. A chave de idempotência tem escopo (tenant, estabelecimento, posto, operação) e fica ligada ao *digest* do conteúdo do pedido; a mesma chave com outro conteúdo é um **conflito** e nunca devolve o resultado anterior (§16). |
| INV-17 | Toda a repartição de um montante (desconto de documento, vários pagadores, divisão por valores) soma **exactamente** o montante repartido; o resto em cêntimos é atribuído pelo método do maior resto, com desempate determinístico. As devoluções parciais de uma linha nunca excedem a linha e, quando a esgotam, somam exactamente o seu valor (arredondamento do acumulado). Ver §11.1. |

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
| `pos.sales.discount` | BRANCH | Desconto até ao limite configurado | acima → `pos.sales.discount_override`, por autorização de segundo actor |
| `pos.limits.manage` | COMPANY | Definir limites de desconto, de divergência de caixa e de reembolso em numerário | permissão própria: quem altera preços (`catalog.prices.manage`) ou concede descontos não altera os próprios limites (C-07) |
| `pos.sales.suspend` | BRANCH | Suspender/retomar | retomar venda de outro operador → supervisor (DP-SM0-17) |
| `pos.sales.void` | BRANCH | Anular venda em curso ou linha já registada | supervisor |
| `pos.returns.create` / `pos.returns.authorize` | BRANCH | Pedir / autorizar devolução | segregação: quem pede não autoriza (DP-SM0-18) |
| `pos.drawer.open` | BRANCH | Abrir gaveta sem venda | motivo obrigatório e autorização de segundo actor (proposta; ver abaixo) |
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
| `stock.opening_balances.create` | BRANCH | Registar o saldo inicial (`OPENING_BALANCE`) de um local | motivo; aprovação por `stock.adjustments.approve` (segregação) |
| `stock.negative_policy.manage` | COMPANY | Conceder ou retirar uma excepção à política `BLOQUEAR` (DP-SM0-20) | motivo, prazo e auditoria; nunca em produtos com lote e validade |
| `purchases.suppliers.manage` | COMPANY | Fornecedores | — |
| `purchases.orders.manage` | BRANCH | Encomendas | — |
| `purchases.receipts.create` | BRANCH | Recepções | — |
| `equipment.configure` | BRANCH | Configurar equipamentos de um posto | — |

**Âmbito (C-07).** Cada permissão tem **um só** `authorityScope` (`Permission`, `packages/shared-types/src/permission.ts`; D-149): a tabela não usa valores compostos. Uma permissão `COMPANY` (por exemplo `catalog.products.manage`) só produz efeito com uma atribuição `COMPANY_WIDE` (D-153), ou seja, dá poder sobre o catálogo de toda a empresa e não só de uma loja. Permissões independentes como `pos.sales.discount` e `pos.sales.discount_override` não formam hierarquia (D-151).

**Autorização por segundo actor (C-07; proposta, mecanismo pendente).** Operações acima do limite (desconto, anulação, devolução, divergência de caixa, gaveta sem venda) exigem um segundo actor com a permissão correspondente. Requisitos mínimos, sem decidir o mecanismo:
1. o supervisor autentica-se **para aquela operação**, sem substituir nem encerrar a sessão do operador (E1.07-C: uma sessão por actor);
2. o serviço produz uma autorização de **uso único**, de validade curta, ligada a (tenant, estabelecimento, posto, operação, *digest* do pedido, sessão do operador);
3. a autorização revalida identidade, associação e permissão do supervisor no momento do uso (D-157) e nunca vale para outra operação;
4. o evento de auditoria regista os **dois** actores, a operação, o motivo e a correlação (SM-RQ-ARQ-11);
5. quem pede não autoriza a própria operação (segregação, DP-SM0-18);
6. tentativas falhadas contam para a protecção contra tentativas repetidas (E1.07-E).

Alternativas em aberto para a DP-SM0-26: (a) credencial do supervisor introduzida no posto e verificada pelo serviço numa operação própria; (b) aprovação pelo supervisor noutra sessão (outro posto); (c) ambas. Nenhuma está decidida; o mecanismo depende de E1.07-C/E, D4 e E1.08.

Perfis predefinidos (Operador, Supervisor, Gestor comercial da empresa, Gestor de stock da loja) são **propostos** como modelos sem privilégios automáticos: D-147 e D-150 proíbem perfis com privilégio pelo nome, e PD-60 deixa os perfis predefinidos por decidir. O antigo «Gestor de loja» dava a entender um âmbito de loja, mas reunia permissões `COMPANY` (catálogo e preços); o perfil comercial passa a dizer que actua sobre a empresa, e os perfis de loja só reúnem permissões `BRANCH`.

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
| `OpeningBalanceRecorded` | Stock | `OPENING_BALANCE` (entrada), uma vez por produto e local antes da primeira saída, aprovado com segregação (SM-RQ-STK-12) |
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
8. **Escalas (C-08):** montante 2 casas (cêntimos); preço unitário 4 casas; quantidade 3 casas em `KG`, inteira em `UN`; percentagens de desconto e de imposto com 4 casas. Os produtos intermédios (quantidade × preço, montante × taxa) ficam **exactos**, sem arredondar, até ao passo da §11.1 em que a regra manda arredondar.
9. **Leitura de inteiros de 64 bits (C-08):** em JavaScript, `number` só representa inteiros exactos até 2^53 − 1. A persistência actual usa `better-sqlite3` (`packages/database`); os montantes `INTEGER` lêem-se com o modo de inteiros seguros do controlador (`safeIntegers`, que devolve `bigint`), ou o adaptador recusa qualquer valor fora de `Number.MAX_SAFE_INTEGER`. Nunca há conversão silenciosa para `number`. O critério de SM-RQ-ARQ-08 inclui um teste com um valor acima de 2^53.

### 11.1 Política aritmética provisória de demonstração (proposta `ARIT-DEMO-1`, C-04)

**Natureza.** Política **provisória**, só para a demonstração e para os testes de domínio. É um objecto **injectado e versionado** (identificador `ARIT-DEMO-1`), registado em cada documento de demonstração. **Não é regra fiscal**: a regra fiscal fica dependente de confirmação oficial (§11.2, PI-07). Trocar a política não exige mudar o domínio. Não está ratificada (DP-SM0-06 e DP-SM0-08).

**Ordem das operações** (sempre esta, por linha e depois por documento):

| Passo | Operação | Regra proposta |
| --- | --- | --- |
| 1 | Montante bruto da linha (preço com IVA incluído, DP-SM0-08 (a)) | `quantidade × preço unitário`, exacto; arredondado ao cêntimo **metade para cima** (*half-up*) |
| 2 | Promoção (DP-SM0-11) | aplicada à linha antes de qualquer desconto. Um **preço promocional** substitui o preço unitário **no passo 1**, que se calcula já com esse preço. Uma **promoção percentual** calcula-se sobre o montante do passo 1 e arredonda-se *half-up* |
| 3 | Desconto de linha (0 % a 100 %, ou valor) | sobre o resultado do passo 2; o valor do desconto é arredondado *half-up*; nunca excede o montante da linha |
| 4 | Desconto de documento | repartido pelas linhas proporcionalmente ao seu montante depois do passo 3, pelo **método do maior resto** (abaixo); a soma das parcelas é exactamente o desconto |
| 5 | Base tributável e imposto por linha | extraídos do montante final da linha (com IVA incluído) por uma das variantes da §11.2; a demonstração usa a variante **A** marcada como provisória |
| 6 | Totais do documento | **soma** das linhas: total = Σ montantes finais, imposto = Σ impostos das linhas, base = Σ bases; resumo por taxa = somas por taxa. Nada é recalculado ao nível do documento |
| 7 | Repartição por pagadores ou partes (mecanismos 2 e 4) | método do maior resto sobre o total do documento |
| 8 | Pagamento e troco | cada pagamento que não seja numerário ≤ valor em falta; troco = numerário entregue − valor em falta antes do numerário; troco ≤ numerário entregue (INV-07) |

**Método do maior resto.** Para repartir um montante `M` (em cêntimos) por pesos `p₁…pₙ`: (1) calcular as quotas exactas `M × pᵢ / Σp`; (2) truncar cada quota ao cêntimo; (3) distribuir os cêntimos em falta, um a um, pelas quotas com **maior parte fraccionária**; (4) **desempate determinístico:** em restos iguais, ganha a linha (ou o pagador, ou a parte) de **menor posição** na venda. Linhas com peso zero não recebem parcela. A soma é sempre exactamente `M` (INV-17).

**Fusão de linhas.** Ler de novo um artigo `UN` com o mesmo produto, preço, promoção e desconto **incrementa a quantidade da linha existente** (uma linha por combinação). Artigos de peso variável **nunca** se fundem: cada leitura ou etiqueta é uma linha (CA-04.4). A fusão muda o imposto em cêntimos (vector V-08), por isso a regra é fixa e declarada na política.

**Devolução parcial (arredondamento do acumulado).** Seja uma linha de `n` unidades com montante final `L`, da qual já se devolveram `K` unidades no valor `R`. Uma devolução de `k` unidades vale `arred(L × (K + k) / n) − R`, com *half-up*. A fórmula aplica-se ao **montante final**. A base e o imposto de cada devolução **não** se obtêm aplicando a mesma fórmula a cada componente de forma independente. Isso pode dar base + imposto ≠ montante devolvido: numa linha de 700,00 (base 614,03, imposto 85,97), devolver 1 de 2 daria 307,02 + 42,99 = 350,01. A reconciliação simultânea de montante, base e imposto pertence à SM-3, com especificação, testes e decisão próprias (SM-1-D-R1, C-05). Consequências:
- a soma das devoluções nunca excede `L` e nenhuma devolução é negativa, porque o acumulado arredondado nunca diminui;
- quando a linha se esgota (`K + k = n`), a soma é exactamente `L`.

Vectores: V-12; e, para uma linha muito descontada, 0,03 em 5 unidades devolvidas uma a uma dá 0,01 + 0,00 + 0,01 + 0,00 + 0,01. Corrigido depois da conferência independente (RV-R1-02). A regra anterior, `L × k / n` por devolução com resíduo só na última, podia exceder `L`: 4 × 0,01 > 0,03.

### 11.2 Base tributável, imposto e o que depende de regra fiscal (C-04)

A única regra oficial encontrada é o arredondamento **por excesso** do imposto da linha (DE 683/25, `taxContribution`, §11 ponto 4). Para um preço com IVA incluído há três variantes, nenhuma confirmada pela AGT:

| Variante | Regra | Propriedade | Falha conhecida (taxa ilustrativa de 14 %, preços de 0,01 a 1 000,00) |
| --- | --- | --- | --- |
| **A** (provisória da demonstração) | imposto = ⌈L × t / (1 + t)⌉ ao cêntimo (por excesso); base = L − imposto | base + imposto = L sempre; usa a regra oficial do imposto | o imposto recalculado sobre a base, ⌈base × t⌉, difere do extraído em **12 281** de 100 000 preços |
| B | base = L / (1 + t) arredondada *half-up*; imposto = L − base | base + imposto = L sempre | o imposto não é ⌈base × t⌉ em **49 124** de 100 000 preços |
| C | preço definido **sem** IVA (DP-SM0-08 (b)); imposto = ⌈base × t⌉; total = base + imposto | coerente com `taxContribution` | o preço ao público deixa de ser um valor redondo escolhido pela loja |

Arredondar a base *half-up* **e** o imposto por excesso, sem fechar por subtracção, dá base + imposto ≠ L em 49 124 de 100 000 preços (no exemplo da água, 307,02 + 42,99 = 350,01): esta combinação fica **proibida** em qualquer variante.

**Dependente de confirmação oficial (PI-07; não codificar como regra fiscal):** qual relação entre preço, base e imposto a validação da AGT exige ou tolera; se o imposto se arredonda por linha ou por taxa no total; o arredondamento do total da linha, dos descontos e do troco. Até haver fonte, a fase fiscal (SM-F) não usa a `ARIT-DEMO-1`.

### 11.3 Vectores de teste (casos da SM-0-M, Anexo A, recalculados)

Recalculados na SM-0-R1 com `decimal` do Python (precisão 60), fora do repositório. Ficam como **vectores futuros** de teste da SM-1, com a política `ARIT-DEMO-1`. A taxa de 14 % é **ilustrativa** (DP-SM0-07). ME = metade para cima; PE = por excesso; MR = maior resto.

| ID | Caso | Resultado esperado | O que detecta |
| --- | --- | --- | --- |
| V-01 | 3 × 0,3333 numa linha vs 3 linhas de 1 | 1 linha: 0,9999 → **1,00**; 3 linhas: **0,99** | fusão de linhas muda o total |
| V-02 | 0,755 kg × 1 299,9900 Kz/kg | exacto 981,4924500; ME **981,49** (PE daria 981,50) | arredondamento do total da linha declarado |
| V-03 | Desconto de documento 10,00 por 3 linhas de 10,00 | MR: **3,34 + 3,33 + 3,33 = 10,00** (ME simples: 9,99) | cêntimo perdido |
| V-04 | Desconto 10,01 por linhas de 100,00 / 200,00 / 300,00 | MR: **1,67 + 3,34 + 5,00 = 10,01** (ME simples: 10,02) | desconto acima do concedido |
| V-05 | Desconto 0,01 por 3 linhas iguais | MR: **0,01 + 0,00 + 0,00** (ME simples: 0,00) | desempate por posição |
| V-06 | 100,00 por 3 pagadores | MR: **33,34 + 33,33 + 33,33** | soma exacta |
| V-07 | 100,00 por 7 pagadores | MR: 4 × 14,29 + 3 × 14,28 = **100,00** (ME simples: 100,03) | excesso por arredondamento |
| V-08 | Água 350,00 em 3 linhas vs 1 linha de 3 (variante A) | imposto 3 × 42,99 = **128,97** vs **128,95** | regra de fusão |
| V-09 | Água 350,00 com IVA incluído | A: base **307,01**, imposto **42,99**; B: base 307,02, imposto 42,98; ME + PE sem fecho: 350,01 (proibido) | RV-SM0M-01 |
| V-10 | 3 linhas de 0,99 | imposto PE por linha × 3 = **0,39**; PE sobre o total = 0,37 | imposto por linha vs por documento |
| V-11 | 1 590,40 por 3 pagadores | MR: **530,14 + 530,13 + 530,13** | soma exacta |
| V-12 | Linha de 3 un. que vale 1,00, devolvida unidade a unidade | acumulado arredondado 0,33 / 0,67 / 1,00 → **0,33 + 0,34 + 0,33 = 1,00**; 2 + 1: 0,67 + 0,33; linha de 5 un. que vale 0,03, uma a uma: 0,01 + 0,00 + 0,01 + 0,00 + 0,01 = 0,03 (nunca excede a linha) | devolução parcial |
| V-13 | Total 1 590,40; cartão 1 000,00 e depois numerário 700,00 | em falta para o numerário 590,40; troco **109,60** | INV-07 |
| V-14 | Total 1 590,40; numerário 600,00 e depois cartão 1 000,00 | cartão **recusado** (em falta 990,40); cartão 990,40 aceite, troco 0 | cartão ≤ valor em falta |
| V-15 | Varrimento de 0,01 a 1 000,00 | ME + PE sem fecho falha em **49 124**; variante A: ⌈base × t⌉ ≠ imposto em **12 281** | escolha obrigatória da variante |
| V-16 | Fluxo F-17 (desconto) | ver [SM-0-flows F-17](SM-0-flows.md#f-17--descontos-de-linha-e-de-documento) | ordem das operações |
| V-17 | 1 000 parcelas de 0,10 em `binary64` | 99,9999999999986 (decimal: 100,00) | proibição de binary64 (D-010) |
| V-18 | 10 linhas de 1,99 | imposto PE por linha × 10 = **2,50**; PE sobre o total = **2,45** | imposto por linha vs por documento (5 cêntimos) |
| V-19 | Empate exacto: 0,125 × 1,0000 | ME **0,13**; metade para par 0,12; `round` em `binary64` 0,12 | distingue *half-up* de *half-even* (alternativas da DP-SM0-06) |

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
| F7 | Comunicado da AGT de **26-02-2026** sobre a facturação electrónica (adesões, tolerância sem penalização até 15 de Março, SAF-T de inventário). | 2026-02-26 | Cópia no sítio da KPMG Angola (<https://assets.kpmg.com/content/dam/kpmgsites/ao/pdf/AGT-ComunicadoFE26.02.pdf.coredownload.inline.pdf>), lida pela SM-0-M por extracção própria do PDF (consulta de 2026-12-11). | **documento da AGT reproduzido por terceiro**; não fixa a data de 2027 |
| F8 | Comunicado da AGT «Sobre a preparação para a adesão à facturação electrónica», notícia n.º 15373 do Portal da AGT (agt.minfin.gov.ao). Datado de **01-10-2026** pela maior parte das fontes e de **02-10-2026** pela nota da RVA/PLMJ (F9). | Outubro de 2026 | <https://agt.minfin.gov.ao/PortalAGT/?index=1#!/sala-de-imprensa/noticias/15373/sobre-a-preparacao-para-a-adesao-a-facturacao-electronica>. O portal devolveu uma página vazia à leitura automática (2026-12-11). O conteúdo conhecido vem de F9 e de resumos de pesquisa. | **comunicado oficial reproduzido por terceiros; texto oficial não lido** (não verificado). Data exacta por confirmar |
| F9 | PLMJ Colab Angola – RVA Advogados, nota informativa «Facturação Electrónica: AGT recomenda preparação antecipada para a adesão obrigatória», 13-10-2026 (rvaangola.com). | 2026-10-13 | <https://www.rvaangola.com/pt/conhecimento/notas-informativas/Facturacao-Electronica-AGT-recomenda-preparacao-antecipada-para-a-adesao-obrigatoria/40471/>, lida na SM-0-R1 (2026-12-11). Resume o comunicado F8. | **fonte secundária** (escritório de advogados) |
| F10 | Rádio Nacional de Angola, «Facturação electrónica passa a ser obrigatória em Angola a partir de Janeiro de 2027», 24-11-2026 (rna.ao), com declarações do porta-voz da AGT. | 2026-11-24 | <https://rna.ao/rna.ao/2026/11/24/facturacao-electronica-passa-a-ser-obrigatoria-em-angola-a-partir-de-janeiro-de-2027/>, lida na SM-0-R1 (2026-12-11); o áudio não foi ouvido. | **fonte secundária** (comunicação social pública, declaração atribuída à AGT) |
| F11 | Valor Económico, reproduzido por Angonotícias, «Facturação electrónica chega a mais empresas em 2027, mas isenta negócios até 25 milhões de kwanzas», 24-11-2026. | 2026-11-24 | <https://www.angonoticias.com/Artigos/item/82903/facturacao-electronica-chega-a-mais-empresas-em-2027-mas-isenta-negocios-ate-25-milhoes-de-kwanzas>, lida na SM-0-R1 (2026-12-11). | **fonte secundária** (imprensa) |
| F12 | Jornal Mercado, 07-12-2026; Expansão, 05-01-2026; allAfrica, 04-12-2026 (citados na SM-0-M, Anexo B). | 2026 | <https://mercado.co.ao/facturacao-electronica-obrigatoria-para-todas-as-empresas-a-partir-de-1-de-janeiro/> (lido na SM-0-R1); <https://expansao.co.ao/empresas/detalhe/facturacao-electronica-ja-em-vigor-e-agt-alerta-contribuintes-para-regularizacao-fiscal-68974.html> e <https://fr.allafrica.com/stories/202612040374.html> (lidos pela SM-0-M). Consultas de 2026-12-11. | **fontes secundárias** |

Nenhum número de certificação/validação AGT, chave, assinatura ou integração foi criado ou presumido. As páginas e PDFs foram tratados como dados.

### 12.2 Obrigação e calendário

Revisto na SM-0-R1 (C-03). A versão anterior desta secção, baseada no alerta da EY de Abril de 2025, concluía que um supermercado nos regimes Geral ou Simplificado «já está obrigado» desde 21-09-2026. As fontes posteriores (F8 a F12) contrariam essa data. O texto abaixo separa o que cada tipo de fonte permite afirmar.

**(1) Fonte primária confirmada.** Nenhuma fonte primária lida fixa o calendário actual:
- o DE 683/25 (F1) foi lido no Diário da República pela SM-0 (a SM-0-M não o voltou a ler). Fixa a estrutura de dados e o modelo de facturação electrónica, **não** as fases da obrigação;
- o DP 71/25 (F2), que define as fases, só foi lido em reprodução não oficial;
- o comunicado da AGT de 26-02-2026 (F7) é um documento da AGT, mas só se leu uma cópia de terceiro e não fixa a data de 2027.

**(2) Comunicado oficial reproduzido por terceiros (F8, texto oficial não lido).** Segundo F9, o comunicado da AGT de Outubro de 2026 diz:
- **1-1-2026 a 31-12-2026:** a obrigação aplica-se só aos Grandes Contribuintes (registados na Repartição Fiscal dos Grandes Contribuintes) e aos fornecedores do Estado, qualquer que seja o seu regime de IVA;
- **a partir de 1-1-2027:** passa a abranger os restantes contribuintes dos regimes Geral e Simplificado do IVA;
- os contribuintes do **regime de exclusão** não estão obrigados à facturação electrónica, mas continuam obrigados a emitir facturas pelos meios admitidos (por exemplo o Portal do Contribuinte), e podem aderir voluntariamente mediante pedido à AGT;
- a AGT recomenda software certificado que transmita os dados em tempo real, e o **registo na AGT de cada estabelecimento** onde se emitem facturas;
- facturas de software não certificado ou de séries não comunicadas são consideradas não emitidas, com possibilidade de coimas.

**(3) Corroborado por fontes secundárias.**
- F10 (RNA, 24-11-2026, porta-voz da AGT): obrigação a partir de 1-1-2027 para os regimes Geral e Simplificado; facturas por programas validados ou disponibilizados pela AGT.
- F11 e F12 confirmam a mesma data e a fase de 2026 só para Grandes Contribuintes e fornecedores do Estado.
- A SM-0-M (Anexo B) regista ainda a inscrição automática a 31-12-2026 e a lista pública de software validado (allAfrica; Expansão).

**(4) Por verificar (não verificado).**
- O texto oficial e a data exacta do comunicado F8: 01-10-2026 ou 02-10-2026.
- **Limiar de 25 milhões de kwanzas: as fontes não dizem a mesma coisa.**
  - F9 e o Jornal Mercado descrevem uma regra **por operação**: vendas de valor igual ou superior a 25 milhões Kz são documentadas por factura electrónica ou pelo Portal, qualquer que seja a fase.
  - F11 descreve uma **exclusão por contribuinte**: ficariam de fora os contribuintes com volume de negócios ou importações do ano anterior igual ou inferior a 25 milhões Kz, e a medida aplicar-se-ia só a quem já comunica por SAF-T.
  - A Expansão (SM-0-M) refere o regime simplificado acima de 25 milhões Kz a partir de 2027.
  - A conferência independente da SM-0-R1 ([SM-0-R1 §6](SM-0-R1.md#6-revisão-incremental-independente)) encontrou ainda uma leitura da Edicom: o regime simplificado iria de 25 a 350 milhões Kz. A SM-0-R1 não a leu.
  - Não se escolhe nenhuma leitura: PI-01.
- A inscrição automática e os seus efeitos.
- O regime de contingência em vigor (PI-03).
- O procedimento de validação do software (PI-06).

**Obrigações que não são iguais para todas as empresas.** Pela leitura acima, a obrigação depende do **enquadramento fiscal** do cliente:
- Grandes Contribuintes e fornecedores do Estado: obrigados desde 2026;
- regimes Geral e Simplificado: a partir de 1-1-2027, com a eventual excepção ligada ao limiar de 25 milhões Kz;
- regime de exclusão: não obrigado, mas pode aderir voluntariamente.

O enquadramento do supermercado cliente tem de ser confirmado caso a caso (PI-01). Este caderno não declara que nenhum cliente esteja ou não esteja obrigado.

**Consequência (proposta, mantida e agravada).** O KIL Business **não emite documentos com valor fiscal** e **não declara conformidade AGT**: não está validado e não existe interface com a AGT. A obrigação para os regimes Geral e Simplificado começa a 1-1-2027, segundo as fontes secundárias (data desta revisão: 2026-12-11). Por isso um cliente obrigado precisa, entretanto, de outro software validado, e a validação do KIL (DP-SM0-29 (c)) é uma decisão comercial e jurídica **urgente**, fora deste caderno. O piloto aprovado (D-285, DP-SM0-29 (a)) só produz documentos «SEM VALOR FISCAL» (DP-SM0-04).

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
| PI-01 | Calendário efectivo da obrigação, a confirmar na fonte oficial: texto e data do comunicado F8 (01-10 ou 02-10-2026); fases do DP 71/25. Leitura do limiar de 25 milhões Kz: regra por operação ou exclusão por volume de negócios (§12.2 (4)). Inscrição automática. Enquadramento fiscal de cada cliente: Grande Contribuinte, fornecedor do Estado, regime Geral, Simplificado ou de exclusão. Actualizado na SM-0-R1 (C-03). |
| PI-02 | Talão de Venda (`TV`) versus Factura/Recibo (`FR`) para vendas a consumidor final no POS; limites de valor, se existirem. |
| PI-03 | Prazos da contingência: tempo máximo *offline*, prazo de submissão posterior e aprovação da contingência pela AGT. |
| PI-04 | Algoritmo e formato das assinaturas JWS e gestão das chaves do emissor e do produtor. |
| PI-05 | SAF-T (AO): distinguir o SAF-T de facturação do SAF-T de inventário. Vigência, versão do esquema, periodicidade e prazos: inventário a 15 de Fevereiro e SAF-T a 10 de Abril segundo a EY (fonte secundária); o comunicado F7 refere a tolerância para o SAF-T de inventário de 2025. Relação com a facturação electrónica: segundo F11, a obrigação de 2027 aplica-se a quem já comunica por SAF-T. Actualizado na SM-0-R1 (C-10). |
| PI-06 | Procedimento de validação/certificação do software ao abrigo do RJF. Sabe-se, por fontes secundárias, que o processo existe e produz uma **lista pública** de software validado (SM-0-M, Anexo B; F9). Falta obter o procedimento, os requisitos e os prazos junto da AGT, e saber se a proposta de 2018 (F3) ainda tem efeito. Actualizado na SM-0-R1 (C-10). |
| PI-07 | Regras de arredondamento de linhas, totais, descontos e troco. Relação entre preço com IVA, base e imposto que a validação da AGT exige ou tolera (variantes A, B e C da §11.2). Imposto arredondado por linha ou por taxa. Actualizado na SM-0-R1 (C-04). |
| PI-08 | Controlo metrológico das balanças comerciais em Angola. Em causa: primeira verificação e verificação periódica, selagem, entidade competente (nome actual do organismo de normalização e metrologia) e admissibilidade da **entrada manual de peso** na venda por peso. Só existem resumos de pesquisa (Lei n.º 17/02 e Regulamento Geral de Controlo Metrológico), não verificados. Enquanto a pendência estiver aberta, a entrada manual de peso fica proibida por omissão (DP-SM0-12). Actualizado na SM-0-R1 (C-10). |
| PI-09 | Regra de validação do NIF para `AO` (PD-09), necessária para empresas `ACTIVE` e para o NIF do adquirente. |
| PI-10 | Necessidade de documentos de transporte (guias) em transferências entre estabelecimentos e respectivos tipos no modelo electrónico (F1 não lista guias). |
| PI-11 | **Registo do estabelecimento na AGT.** F9 e o Jornal Mercado indicam que cada estabelecimento onde se emitem facturas tem de ser registado na AGT (fonte secundária). Falta saber que identificador resulta desse registo e se o `BranchProfile` o deve guardar para a fase fiscal. Nova na SM-0-R1 (C-10; RV-SM0M-21). |
| PI-12 | **Divisão por valores (mecanismo 4).** Que fonte fiscal admite vários documentos para um só consumo divididos por valor, e como se reparte o imposto por taxa entre eles. Condição de activação de SM-RQ-PAG-09. Nova na SM-0-R1 (C-02, C-10). |

As pendências PI são locais a este caderno. Convertê-las em pendências PD-xxx de `docs/project-status.md` cabe ao responsável; a SM-0-R1 não atribui números PD.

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

| Integração | Direcção | Mecanismo | Nas demonstrações (D1/D2) | Dependência |
| --- | --- | --- | --- | --- |
| Interface desktop ↔ serviço local | bidireccional | loopback autenticado (D-062) | não: protótipo isolado e testes (SM-0-dependencies §3.5); só no produto final, depois da E1.08 e da D4 | E1.08, D4 |
| Leitor de código de barras | entrada | porta `BarcodeInput` | D1 (simulador) | DP-SM0-13 |
| Balança (leitura directa) | entrada | porta `ScaleReader` | D1 (simulador) | DP-SM0-12/13, PI-08 |
| Balança de etiquetagem | indirecta (etiqueta) | `LabelDecoder` | D1 (regra fictícia `R-DEMO-01`) | DP-SM0-12 |
| Impressora térmica/convencional | saída | `ReceiptPrinter`/`DocumentPrinter` | D1 (térmica, simulador); convencional no produto final | DP-SM0-13 |
| Gaveta | saída | `CashDrawer` | D1 (simulador) | DP-SM0-13 |
| TPA | bidireccional | `PaymentTerminal` | manual | DP-SM0-15 |
| AGT (facturação electrónica) | bidireccional | adaptador REST conforme F1 | **não** | certificação, PI-01 a PI-06 |
| SAF-T (AO) | saída (ficheiro) | exportador XML | não | PI-05 |
| Importação de catálogo | entrada | XLSX/CSV | D2 | DP-SM0-24 |
| Exportações | saída | Excel/CSV/PDF | D2 | DP-SM0-24 |
| Licenciamento KIL | entrada | adaptador `LicenseProvider` (D-009) | não (sem contrato) | DP-SM0-28 |
| Serviços centrais / sincronização | bidireccional | E1.09 | não (modo A) | E1.09 |
| Plataforma Central KIL (CE) | — | PD-88/C3 | não | [SM-0-dependencies.md](SM-0-dependencies.md) |
| Contabilidade | interna | eventos de domínio | não | fase própria |
| Monitor móvel | saída | sincronização | não | E1.09 |

## 15. Erros e recuperação (proposta)

| Situação | Comportamento exigido |
| --- | --- |
| Falha de energia ou do serviço a meio de uma venda | A venda em curso é persistida a cada linha; no reinício reaparece `EM_CURSO` no mesmo posto e sessão de caixa. O operador volta a autenticar-se (PD-41). |
| Falha entre pagamento e emissão | A finalização é uma transacção `IMMEDIATE` única (pagamentos, número, documento, movimentos de stock, eventos). Ou tudo ou nada. Repetir com a mesma chave **e o mesmo *digest* do pedido** devolve o mesmo documento; a mesma chave com outro conteúdo é recusada como conflito (INV-16). |
| TPA com resultado incerto | A linha de pagamento fica `INCERTA`; a venda não finaliza até confirmação manual com referência ou cancelamento; nunca se cobra duas vezes por repetição automática. |
| Impressora sem papel depois da emissão | Documento já emitido; reimpressão marcada «2.ª via»; nunca reemitir. |
| Balança instável ou sem resposta | Não aceita peso. A entrada manual de peso está **proibida por omissão** enquanto a PI-08 estiver aberta; «permitida com supervisor» continua alternativa pendente (DP-SM0-12). |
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
- **Idempotência (C-08):** cada comando de finalização, pagamento, devolução, movimento e importação leva uma chave única. O registo guarda o escopo (tenant, estabelecimento, posto, operação), a chave, o *digest* canónico do pedido e o resultado. Repetição com o mesmo *digest* devolve o resultado guardado; com *digest* diferente é **conflito** e nada é executado. Uma chave de um tenant ou posto nunca é aceite noutro. O período de retenção das chaves fica por decidir na DP-SM0-30.
- **Importações (C-08):** a importação **não** corre numa única transacção longa, porque uma base SQLite com um escritor e transacções `IMMEDIATE` bloquearia todas as vendas durante a importação. Faz-se em três fases:
  1. leitura e validação fora de qualquer transacção de escrita;
  2. gravação numa **área de preparação** segregada por tenant, em lotes curtos, sem efeito no catálogo;
  3. **promoção** numa transacção final curta, que torna visível todo o conjunto ou nada (atomicidade lógica por ficheiro), verificada contra a versão do catálogo lida na fase 1. Se o catálogo tiver mudado, a promoção é recusada e a pré-visualização refeita.

  Critério de aceitação proposto: uma venda iniciada durante a promoção espera no máximo *X* ms. O valor de *X* fica pendente da DP-SM0-24, medido no equipamento de referência do piloto.
- **Sessão de caixa:** unicidade de sessão aberta por posto por índice único parcial (proposta para a futura migração).

## 17. Catálogo de requisitos

Colunas (revistas na SM-0-R1, C-01):

- **Origem:**
  - RESP: requisito do responsável na missão SM-0 §2;
  - DEC: decisão registada;
  - LEG: fonte fiscal (§12.1);
  - PROP: proposta deste caderno.

  «RESP; PROP» quer dizer que o «o quê» vem do responsável e a regra concreta é proposta. Por isso esses requisitos ficam «Proposto».
- **Estatuto:** diz respeito **só à funcionalidade pretendida** (o «o quê»).
  - Aprovado: requisito do responsável ou decisão em vigor;
  - Proposto;
  - Pendente: exige decisão.

  «Aprovado» **não** significa «na primeira entrega» nem «autorizado para implementação». Nenhum requisito aprovado é opcional: todos ficam no produto planeado.
- **Entrega:** prioridade de implementação, separada do estatuto. Atribui cada requisito a uma das três entregas aprovadas pela [D-285](../decisions.md) (DP-SM0-01 com alteração, §18):
  - **D1**: demonstração inicial;
  - **D2**: demonstração expandida;
  - **PF**: produto final.

  A atribuição de cada requisito a uma entrega é uma **proposta** da SM-0-R1 dentro desse enquadramento, sujeita a confirmação do responsável (a D-285 aprova as três entregas conforme a SM-0-M §5, não a distribuição linha a linha). A classificação anterior (OBR, DEM, SEG, FORA, PEN) foi substituída. A correspondência está em [SM-0-R1 §3](SM-0-R1.md#3-c-01--estatuto-e-prioridade). Um requisito ainda dependente de decisão continua a indicar a DP na coluna de dependências.
- **Dependências:** gates e DP ([SM-0-dependencies.md](SM-0-dependencies.md) e [SM-0-decisions.md](SM-0-decisions.md)).

Os critérios de aceitação completos dos fluxos estão em [SM-0-flows.md](SM-0-flows.md).

### 17.1 Arquitectura empresarial e transversais

| ID | Requisito | Origem | Estatuto | Entrega | Dependências | Critério de aceitação |
| --- | --- | --- | --- | --- | --- | --- |
| SM-RQ-ARQ-01 | Isolamento por tenant em todos os dados, consultas, eventos, ficheiros (logotipos, importações, exportações) e registos do módulo | RESP; AGENTS.md | Aprovado | D1 | D4 | Testes positivos e negativos de acesso cruzado em cada repositório e operação SM; ficheiros de um tenant inacessíveis por outro |
| SM-RQ-ARQ-02 | Vários estabelecimentos por empresa; toda a operação POS e de stock leva `branchId` | RESP; D-018 | Aprovado | D1 | — | Concessão num estabelecimento não vale noutro; relatórios por estabelecimento |
| SM-RQ-ARQ-03 | Núcleo comercial partilhado e módulo sectorial SUPERMARKET extensível, sem regras de supermercado no núcleo | RESP | Aprovado | D1 | DP-SM0-02 | Revisão de dependências: núcleo não importa o módulo |
| SM-RQ-ARQ-04 | Identificador de posto (`TerminalId`) em sessões de caixa, vendas e séries, mesmo no modo A | RESP §5; PROP | Proposto | D1 | DP-SM0-16 | Venda, sessão e documento referem o posto; dois postos no mesmo estabelecimento não colidem |
| SM-RQ-ARQ-05 | Operação local/offline no modo A, sem dependência de rede para vender | RESP; D-062 | Aprovado | PF | contrato comercial separado (D-278 (3)), DP-SM0-30 | Venda completa com a rede desligada |
| SM-RQ-ARQ-06 | Modos B e C previstos: nenhuma decisão do MVP impede vários postos ligados ao serviço nem sincronização futura | RESP; D-063, D-064 | Aprovado | D1 (restrição estrutural) / PF (operação) | E1.08 (HTTPS no modo B), E1.09 | Revisão de desenho: identificadores globais (UUID), eventos ordenáveis por estabelecimento, sem estado partilhado fora do serviço |
| SM-RQ-ARQ-07 | Domínio separado da infraestrutura (equipamentos, AGT, ficheiros) por portas injectadas | RESP; AGENTS.md | Aprovado | D1 | — | Testes de domínio sem infraestrutura; simuladores substituem dispositivos |
| SM-RQ-ARQ-08 | Valores monetários e quantidades em decimal exacto, sem binary64 | RESP; D-010 | Aprovado | D1 | DP-SM0-05 a 07 | Vectores V-01 a V-19 (§11.3) aprovados com a política injectada; testes de propriedade (Σ repartições = montante, INV-17); teste com montante > 2^53 lido sem perda (§11 ponto 9); os tipos de montante e quantidade não aceitam `number` (verificação pelo compilador, não só por revisão) |
| SM-RQ-ARQ-09 | Cada operação protegida corresponde a uma permissão `OPERATION` do catálogo oficial | DEC D-161 | Aprovado | D1 (catálogo de teste) / PF (catálogo oficial) | catálogo v2, D4, DP-SM0-26 | Matriz operação ↔ permissão completa; teste por operação sem permissão → recusa genérica |
| SM-RQ-ARQ-10 | Operações comerciais só com empresa e estabelecimento `ACTIVE` | DEC D-159 | Aprovado | D1 | PD-09 (NIF AO) | Empresa `SUSPENDED`/`INACTIVE`/`DRAFT` recusa venda; consultas históricas preservadas |
| SM-RQ-ARQ-11 | Auditoria com actor, sessão, posto e correlação de todas as operações sensíveis (anulações, descontos acima do limite, devoluções, gaveta, fecho com divergência, preços) | PROP; D-010 | Proposto | D1 (eventos de domínio) / PF (auditoria E1.07-E) | E1.07-E | Cada operação sensível gera um evento imutável com actor; sem dados pessoais sensíveis |
| SM-RQ-ARQ-12 | Licenciamento modular: o módulo SUPERMARKET só fica disponível quando a licença o activa | RESP; D-068, D-009 | Aprovado | PF | contrato de licenciamento; DP-SM0-28 | Com licença inactiva o módulo não aparece e as operações recusam |
| SM-RQ-ARQ-13 | Monitor móvel opcional apenas consulta indicadores sincronizados | RESP; D-067 | Aprovado | PF | E1.09 | — |
| SM-RQ-ARQ-14 | Integração contabilística efectiva em fase própria; o MVP só emite eventos de domínio | RESP | Aprovado | D1 (eventos) / PF (contabilidade) | modelo contabilístico | Eventos de venda, devolução, recepção e ajuste disponíveis e completos |

### 17.2 Marca e cadastro

| ID | Requisito | Origem | Estatuto | Entrega | Dependências | Critério de aceitação |
| --- | --- | --- | --- | --- | --- | --- |
| SM-RQ-EMP-01 | Cadastro configurável da empresa cliente: logotipo, razão social, nome comercial, NIF, contactos, morada | RESP | Aprovado | D1 | extensão do contrato (DP-SM0-03); D3-A (quem edita) | Os campos são editáveis por quem tem a permissão; nenhum valor por omissão vem da KIL |
| SM-RQ-EMP-02 | Contactos e localização próprios por estabelecimento, com herança da empresa quando vazios | RESP | Aprovado | D1 | DP-SM0-03 | Documento emitido num estabelecimento mostra os contactos dele, ou os da empresa se vazios |
| SM-RQ-EMP-03 | Identidade KIL SYSTEM só em licenciamento, «Sobre», suporte e identificação do software validado | RESP; LEG F2 art. 10.º 1 j | Aprovado | D1 | — | Pesquisa de dados KIL nos documentos/ecrãs comerciais: só nas zonas previstas |
| SM-RQ-EMP-04 | Documentos identificam sempre a entidade emissora pelo instantâneo do cadastro no momento da emissão; a reimpressão preserva o original | RESP; LEG F3 n.º 6 n | Aprovado | D1 | — | Alterar a morada depois da emissão não altera a 2.ª via |
| SM-RQ-EMP-05 | Logotipo validado (formatos raster aprovados, tamanho e dimensões máximos; SVG recusado), guardado segregado por tenant | PROP | Proposto | D1 | DP-SM0-03 | Ficheiro inválido recusado sem gravar; logotipo de um tenant inacessível a outro |
| SM-RQ-EMP-06 | Nenhum dado corporativo KIL como valor comercial fixo de uma empresa cliente (modelos, *seeds*, exemplos) | RESP | Aprovado | D1 | — | Revisão de *fixtures*: só dados fictícios do cliente |

### 17.3 Produtos, preços e catálogo

| ID | Requisito | Origem | Estatuto | Entrega | Dependências | Critério de aceitação |
| --- | --- | --- | --- | --- | --- | --- |
| SM-RQ-PRD-01 | Produto vendido por unidade | RESP | Aprovado | D1 | DP-SM0-09 | Fluxo F-02 |
| SM-RQ-PRD-02 | Produto vendido por peso (kg) com quantidade decimal | RESP | Aprovado | D1 | DP-SM0-09, DP-SM0-12 | Fluxo F-03 |
| SM-RQ-PRD-03 | Outras unidades apenas de um catálogo aprovado | RESP | Aprovado | D1 (recusa fora do catálogo) / PF (unidades novas) | DP-SM0-09 | Unidade fora do catálogo recusada |
| SM-RQ-PRD-04 | SKU único por tenant | RESP | Aprovado | D1 | — | Duplicado recusado; mesmo SKU noutro tenant aceite |
| SM-RQ-PRD-05 | Vários códigos de barras por produto/variante/embalagem; código activo único por tenant | RESP | Aprovado | D1 | — | Leitura resolve um único artigo; duplicado recusado |
| SM-RQ-PRD-06 | Categorias hierárquicas | RESP | Aprovado | D1 | — | Produto com categoria; filtros por categoria |
| SM-RQ-PRD-07 | Variantes (por exemplo sabor, tamanho) com SKU e códigos próprios | RESP | Aprovado | D2 | — | Variante vendável e com stock próprio |
| SM-RQ-PRD-08 | Embalagens e conversões de unidade (caixa de 12 = 12 UN) para compras e vendas | RESP | Aprovado | D2 | DP-SM0-09 | Recepção de 2 caixas → +24 UN em stock |
| SM-RQ-PRD-09 | Preços por lista, com vigência; preço capturado na linha da venda | RESP | Aprovado | D1 | DP-SM0-08 | Alteração de preço não altera vendas em curso já registadas (regra aprovada) |
| SM-RQ-PRD-10 | Promoções | RESP | Aprovado | D2 | DP-SM0-11 | Promoção do tipo aprovado aplicada e discriminada |
| SM-RQ-PRD-11 | Descontos de linha e globais entre 0 % e 100 %, com limite configurado e autorização acima | RESP; LEG F3 n.º 21 | Aprovado | D1 | DP-SM0-06, DP-SM0-14, DP-SM0-26; SM1-PEND-01 (desconto global percentual: regra de conversão em valor por especificar e decidir; SM-1-D §4.3) | Fluxo F-17: ordem promoção → desconto de linha → desconto de documento → imposto (§11.1); desconto de documento repartido pelo maior resto, com soma exacta (V-03 a V-05); desconto superior à linha ou fora de 0–100 % recusado; acima do limite exige autorização de segundo actor, com os dois actores no evento |
| SM-RQ-PRD-12 | Produtos activos/inactivos; inactivo não vendável; nunca eliminado depois de usado | RESP; D-027 | Aprovado | D1 | — | Leitura de inactivo → mensagem; sem `delete` |
| SM-RQ-PRD-13 | Descrição de produto já usado em documentos não alterável retroactivamente | LEG F3 n.º 28 | Proposto | D1 | DP-SM0-10 | Documentos antigos mantêm a descrição original |
| SM-RQ-PRD-14 | Classificação fiscal por produto (tipo, código, taxa, motivo de isenção) com vigência | LEG F1 | Proposto | D1 | DP-SM0-07 | Linha isenta mostra o motivo; alteração de taxa só para o futuro |
| SM-RQ-PRD-15 | Importação **apenas** XLSX e CSV, com validação, pré-visualização, relatório de erros e confirmação atómica | RESP | Aprovado | D2 | DP-SM0-24 | Ficheiro com 1 linha inválida não importa nada e lista o erro |
| SM-RQ-PRD-16 | Exportação Excel, CSV e PDF, sem fórmulas executáveis (protecção contra injecção de fórmulas) | RESP; PROP | Aprovado | D2 | DP-SM0-24 | Célula começada por `=`, `+`, `-`, `@` exportada como texto |

### 17.4 Balanças e peso variável

| ID | Requisito | Origem | Estatuto | Entrega | Dependências | Critério de aceitação |
| --- | --- | --- | --- | --- | --- | --- |
| SM-RQ-BAL-01 | Integração com balanças comerciais por porta substituível | RESP | Aprovado | D1 (simulador) | DP-SM0-13, PI-08 | Peso do simulador entra na linha; troca de adaptador sem alterar o domínio |
| SM-RQ-BAL-02 | Leitura de etiquetas de balança por regra configurada e aprovada (prefixo, campos, dígito de controlo, peso ou preço) | RESP | Aprovado | D1 (regra fictícia) / PF (regra real) | DP-SM0-12 | Fluxo F-04 |
| SM-RQ-BAL-03 | Produtos de peso variável com preço por kg | RESP | Aprovado | D1 | DP-SM0-12 | Linha = peso × preço/kg com o arredondamento aprovado |
| SM-RQ-BAL-04 | Configuração de modelos e protocolos sem presumir fabricante | RESP | Aprovado | PF | DP-SM0-13 | Só perfis aprovados aparecem na configuração |
| SM-RQ-BAL-05 | Peso bruto, tara e líquido quando aplicável | RESP | Aprovado | D1 | DP-SM0-12 | Linha mostra líquido; bruto e tara registados |
| SM-RQ-BAL-06 | Regras de arredondamento de quantidade e de montante | RESP | Pendente | D1 (política provisória) / PF (regra fiscal) | DP-SM0-06, PI-07 | Demonstração: política `ARIT-DEMO-1` (§11.1), vector V-02. Regra fiscal: definida só com fonte (PI-07) |
| SM-RQ-BAL-07 | Peso instável, negativo ou fora de escala nunca aceite; entrada manual proibida por omissão (PI-08), salvo decisão que a admita com supervisor (DP-SM0-12) | PROP | Proposto | D1 | DP-SM0-12 | Simulador instável → recusa |
| SM-RQ-BAL-08 | Divergência entre o preço codificado na etiqueta e o preço vigente segue regra aprovada | PROP | Pendente | D2 | DP-SM0-12 | — |

### 17.5 POS e caixa

| ID | Requisito | Origem | Estatuto | Entrega | Dependências | Critério de aceitação |
| --- | --- | --- | --- | --- | --- | --- |
| SM-RQ-CX-01 | Abertura de caixa com operador, posto e fundo inicial contado | RESP | Aprovado | D1 | D4 | Fluxo F-05 |
| SM-RQ-CX-02 | Fecho com contagem por modalidade, divergência calculada e aprovação acima do limite | RESP | Aprovado | D1 | DP-SM0-17 | Fluxo F-11 |
| SM-RQ-CX-03 | Operadores e supervisão (autorização pontual por segundo actor) | RESP | Aprovado | D1 | D4; E1.07-E; DP-SM0-18, DP-SM0-26 | Autorização de uso único, ligada à operação e ao pedido, sem substituir a sessão do operador (§9); o evento regista os dois actores; quem pede não autoriza; tentativas falhadas contam para a protecção E1.07-E |
| SM-RQ-CX-04 | Sangria e reforço de caixa com motivo | PROP | Proposto | D2 | — | Entram na reconciliação |
| SM-RQ-CX-05 | Relatórios e reconciliação de caixa (leitura intermédia e fecho) | RESP | Aprovado | D1 | — | Totais por modalidade = Σ pagamentos − troco + reforços − sangrias |
| SM-RQ-CX-06 | Contagem cega (operador não vê o esperado) como opção | PROP | Proposto | PF | DP-SM0-17 | — |
| SM-RQ-VND-01 | Registo de venda por leitura, pesquisa ou peso | RESP | Aprovado | D1 | — | Fluxo F-06 |
| SM-RQ-VND-02 | Descontos com limites e autorização | RESP | Aprovado | D1 | SM-RQ-PRD-11 | Fluxo F-17: no POS, desconto até ao limite aplicado pelo operador; acima, autorização de segundo actor; os limites só são alterados por `pos.limits.manage` (§9); o documento mostra o desconto por linha, sem valores negativos |
| SM-RQ-VND-03 | Suspensão e retoma | RESP | Aprovado | D2 | DP-SM0-17 | Fluxo F-09 |
| SM-RQ-VND-04 | Anulação de linha e de venda em curso, autorizada e auditada, sem documento fiscal | RESP | Aprovado | D2 | — | Venda anulada não gera número nem stock |
| SM-RQ-VND-05 | Consumidor final ou cliente com NIF; NIF do adquirente pedido antes da finalização | LEG F1, F2 | Proposto | D1 | PI-09 | Documento sem NIF mostra «Consumidor final» |
| SM-RQ-VND-06 | Tipo de documento da venda ao balcão (`FR` ou `TV`) | LEG F1 | Pendente | PF | PI-02, DP-SM0-29 | — |

### 17.6 Pagamentos

| ID | Requisito | Origem | Estatuto | Entrega | Dependências | Critério de aceitação |
| --- | --- | --- | --- | --- | --- | --- |
| SM-RQ-PAG-01 | Modalidades configuráveis (numerário, cartão via TPA, transferência, outras aprovadas) | RESP | Aprovado | D1 | DP-SM0-15 | Só modalidades activas aparecem |
| SM-RQ-PAG-02 | **Mecanismo 1 — pagamento misto, um pagador:** várias modalidades na mesma venda, um documento | RESP | Aprovado | D1 | — | Fluxo F-07 |
| SM-RQ-PAG-03 | **Mecanismo 2 — vários pagadores, um documento:** linhas de pagamento etiquetadas com o pagador (etiqueta livre, não fiscal); um só adquirente | RESP | Aprovado | D1 | DP-SM0-19 | Fluxo F-08 (variante A); a repartição sugerida de um total por pagadores usa o maior resto (V-06, V-07, V-11) |
| SM-RQ-PAG-04 | **Mecanismo 3 — divisão por artigos, vários documentos:** as linhas da venda são movidas para vendas novas antes do pagamento; cada venda gera o seu documento e adquirente | RESP | Aprovado | D1 | DP-SM0-19 | Fluxo F-08 (variante B): soma das quantidades conservada, soma dos totais = total original; descontos de documento e promoções repartidos antes da divisão (§11.1) |
| SM-RQ-PAG-05 | **Saldo pendente/crédito** para cliente identificado, com limite e autorização | RESP | Aprovado | PF | DP-SM0-22, PI-02 (FT + RC) | — |
| SM-RQ-PAG-06 | Troco só de numerário | RESP; PROP | Proposto | D1 | DP-SM0-14 | Pagamento só por cartão acima do total recusado |
| SM-RQ-PAG-07 | Pagamentos parciais (vários pagamentos antes de finalizar) e referências por linha (TPA, transferência) | RESP | Aprovado | D1 | — | Referência obrigatória onde a modalidade a exige |
| SM-RQ-PAG-08 | Linha de pagamento `INCERTA` nunca finaliza a venda sem confirmação | PROP | Proposto | D1 | DP-SM0-15 | §15 |
| SM-RQ-PAG-09 | **Mecanismo 4 — divisão por valores, vários documentos:** o total de uma venda é dividido em partes de valor, cada uma com documento, adquirente e pagamento próprios. **Fica no produto planeado**; não está disponível na demonstração inicial | RESP | Aprovado | PF | PI-12 (fonte fiscal); DP-SM0-19; DP-SM0-06 | Requisitos mínimos (SM-0-M, Anexo C): (1) Σ partes = total exacto, resto pelo maior resto; (2) cada parte ≥ 0,01 Kz e número de partes limitado por configuração; (3) um documento por parte, com adquirente (ou «Consumidor final»), pagamento e numeração próprios; (4) imposto de cada parte repartido por taxa segundo a fonte fiscal confirmada; **sem fonte, a função não é activada**; (5) stock baixado uma só vez, pelas linhas da venda original; (6) devoluções referem a venda original e a parte, e o INV-12 usa valores nestes documentos; (7) descontos e promoções aplicados antes da divisão; (8) ou todas as partes finalizam, ou a venda fica `EM_PAGAMENTO` sem documentos; (9) identificador de grupo nos eventos; (10) desligada por omissão e activada só por decisão do responsável depois da fonte fiscal |

### 17.7 Devoluções e correcções

| ID | Requisito | Origem | Estatuto | Entrega | Dependências | Critério de aceitação |
| --- | --- | --- | --- | --- | --- | --- |
| SM-RQ-DEV-01 | Devolução autorizada, com referência ao documento original e motivo | RESP | Aprovado | D2 | DP-SM0-18 | Fluxo F-10 |
| SM-RQ-DEV-02 | Correcções só por documento rectificativo ou anulação admitida; nunca edição | RESP; D-010; LEG F2 art. 8.º | Aprovado | D2 | — | Não existe operação de edição de documento |
| SM-RQ-DEV-03 | Controlo de NC parciais e proibição sobre documentos anulados/totalmente rectificados | LEG F3 | Proposto | D2 | DP-SM0-18 | INV-12; devolução parcial por arredondamento do acumulado do montante final (§11.1, V-12): Σ valores, bases e impostos devolvidos nunca excede a linha e, esgotada a linha, é igual aos valores originais; em cada devolução, base + imposto = montante devolvido, pela regra de reconciliação a decidir na SM-3 (nunca pela fórmula aplicada a cada componente de forma independente) |
| SM-RQ-DEV-04 | Destino do artigo devolvido (stock vendável ou quebras) | PROP | Proposto | D2 | — | Movimento correspondente |
| SM-RQ-DEV-05 | Reembolso pela modalidade original ou numerário, conforme política | PROP | Pendente | D2 | DP-SM0-18 | — |

### 17.8 Stock e compras

| ID | Requisito | Origem | Estatuto | Entrega | Dependências | Critério de aceitação |
| --- | --- | --- | --- | --- | --- | --- |
| SM-RQ-STK-01 | Armazéns e locais de stock por estabelecimento | RESP | Aprovado | D1 (1 local) / D2 (vários) | — | Saldo por local |
| SM-RQ-STK-02 | Movimentos de entrada, saída e transferência, imutáveis | RESP | Aprovado | D1 (entrada e saída) / D2 (transferência) | PI-10 | INV-09 |
| SM-RQ-STK-03 | Inventários e ajustes aprovados | RESP | Aprovado | D2 | DP-SM0-21 | Ajuste = contado − teórico, aprovado |
| SM-RQ-STK-04 | Perdas e quebras com motivo | RESP | Aprovado | D2 | — | Movimento `LOSS` com motivo |
| SM-RQ-STK-05 | Fornecedores | RESP | Aprovado | D2 | — | — |
| SM-RQ-STK-06 | Encomendas a fornecedores | RESP | Aprovado | D2 | — | — |
| SM-RQ-STK-07 | Recepção de mercadorias (com ou sem encomenda), parcial | RESP | Aprovado | D2 | — | Recepção gera entradas e custo |
| SM-RQ-STK-08 | Custos, margens e valorização | RESP | Aprovado | D2 | DP-SM0-23 | Margem = preço sem IVA − custo pelo método aprovado |
| SM-RQ-STK-09 | Lotes e validade quando aplicável | RESP | Aprovado | D2 | — | Venda consome lote pela regra aprovada (FEFO proposta) |
| SM-RQ-STK-10 | Histórico e auditoria dos movimentos | RESP | Aprovado | D1 | E1.07-E | Cada saldo é explicável pelos movimentos |
| SM-RQ-STK-11 | Política de stock negativo explícita | PROP | Pendente | D1 | DP-SM0-20 | Proposta (não ratificada): `BLOQUEAR` por omissão, também na demonstração; a saída que deixaria o saldo negativo é recusada na mesma transacção. Excepção `PERMITIR_COM_ALERTA` por estabelecimento ou produto, só por `stock.negative_policy.manage`, com motivo, prazo, auditoria e relatório diário de negativos; nunca para produtos com lote e validade. Saída com saldo negativo não gera custo médio até à regularização |
| SM-RQ-STK-12 | Saldo inicial por movimento `OPENING_BALANCE`, por produto e local, antes da primeira saída; o stock negativo nunca substitui o saldo inicial | PROP (SM-0-M, O-01) | Proposto | D1 | DP-SM0-20 | Fluxo F-18: (1) saldo inicial registado com motivo e aprovado por outro actor; (2) só um `OPENING_BALANCE` por produto e local: correcções posteriores por ajuste de inventário; (3) sem saldo inicial, a venda do produto é recusada com `BLOQUEAR`; (4) o histórico mostra a origem; (5) repetição com a mesma chave não duplica |

### 17.9 Equipamentos

| ID | Requisito | Origem | Estatuto | Entrega | Dependências | Critério de aceitação |
| --- | --- | --- | --- | --- | --- | --- |
| SM-RQ-EQP-01 | Leitores de código de barras | RESP | Aprovado | D1 (simulador) | DP-SM0-13 | Leitura por dispositivo e por teclado |
| SM-RQ-EQP-02 | Impressoras térmicas e convencionais | RESP | Aprovado | D1 (térmica, simulador) / PF (convencional) | DP-SM0-13 | Documento impresso com «SEM VALOR FISCAL» na demonstração |
| SM-RQ-EQP-03 | Gavetas de dinheiro | RESP | Aprovado | D1 (simulador) | DP-SM0-13 | Abre só em pagamento com numerário ou com permissão e motivo |
| SM-RQ-EQP-04 | Balanças | RESP | Aprovado | D1 (simulador) | DP-SM0-13 | SM-RQ-BAL-01 |
| SM-RQ-EQP-05 | Terminais electrónicos de pagamento | RESP | Aprovado | D1 (manual) / PF (integração) | DP-SM0-15 | Referência manual no MVP |
| SM-RQ-EQP-06 | Interfaces técnicas substituíveis; domínio desacoplado | RESP | Aprovado | D1 | — | SM-RQ-ARQ-07 |

### 17.10 Fiscalidade

| ID | Requisito | Origem | Estatuto | Entrega | Dependências | Critério de aceitação |
| --- | --- | --- | --- | --- | --- | --- |
| SM-RQ-FIS-01 | Angola como jurisdição inicial | RESP | Aprovado | D1 | PI-01 a PI-10 | — |
| SM-RQ-FIS-02 | Documentos de demonstração marcados «SEM VALOR FISCAL» em todas as páginas e cópias, com série de demonstração | RESP | Aprovado | D1 | DP-SM0-04 | Nenhum documento de demonstração sem a marca; nenhuma série AGT usada |
| SM-RQ-FIS-03 | Não inventar certificação, chave, assinatura nem integração AGT | RESP | Aprovado | D1 | — | Revisão: nenhum valor fiscal fictício apresentado como real |
| SM-RQ-FIS-04 | Numeração sequencial por série e tipo, sem lacunas | LEG F2, F3 | Proposto | D1 (série de demonstração) | — | INV-05 |
| SM-RQ-FIS-05 | Conteúdo obrigatório dos documentos conforme F2 art. 10.º (quando confirmado) | LEG F2 | Proposto | D2 (forma) / PF (fiscal) | PI-01 | Modelo de documento contém todos os campos |
| SM-RQ-FIS-06 | Anulação com motivos `I`/`N` e rectificação por NC | LEG F1, F2 | Proposto | D2 | — | Fluxo F-10 e variante de anulação |
| SM-RQ-FIS-07 | Facturação electrónica: adaptador AGT conforme DE 683/25, fila *offline*, estados `V`/`I`/`P`, correcção `C` | LEG F1 | Proposto | PF | certificação, PI-01 a PI-06 | — |
| SM-RQ-FIS-08 | Contingência conforme o regime | LEG F2 | Pendente | PF | PI-03 | — |
| SM-RQ-FIS-09 | Exportação SAF-T (AO) | LEG F3 | Pendente | PF | PI-05 | — |
| SM-RQ-FIS-10 | QR Code conforme F1 Anexo III | LEG F1 | Proposto | PF | certificação | — |
| SM-RQ-FIS-11 | Validação/certificação do software pela AGT | LEG F2, F3 | Pendente | PF | PI-06; decisão comercial | — |

### 17.11 Relatórios

| ID | Requisito | Origem | Estatuto | Entrega | Dependências | Critério de aceitação |
| --- | --- | --- | --- | --- | --- | --- |
| SM-RQ-REL-01 | Relatório de fecho de caixa (por modalidade, anulações, devoluções, descontos) | RESP | Aprovado | D1 | — | Fluxo F-11 |
| SM-RQ-REL-02 | Vendas por período, estabelecimento, operador, produto, categoria | PROP | Proposto | D2 | — | Totais coincidem com documentos |
| SM-RQ-REL-03 | Stock actual, movimentos e valorização | PROP | Proposto | D2 / PF (valorização) | DP-SM0-23 | Saldo = Σ movimentos |

## 18. Entregas (recorte aprovado pela D-285)

**Decisão em vigor.** A [D-285](../decisions.md) aprova a DP-SM0-01 **com alteração**: o produto organiza-se em **três entregas**, conforme a SM-0-M §5. A mesma decisão aprova a DP-SM0-29 (a): o piloto é **apenas demonstrativo**, com dados fictícios e documentos sem valor fiscal. **Nenhum requisito é removido:** os que não cabem nas demonstrações ficam no produto final. A distribuição requisito a requisito (coluna «Entrega» da §17) é uma proposta dentro deste enquadramento. A aprovação não autoriza nenhum incremento: cada um exige autorização própria ([SM-0-dependencies §4](SM-0-dependencies.md#4-sequência-técnica-recomendada-proposta)).

**Pressupostos comuns às duas demonstrações:**
- modo A: uma loja, um computador, um posto;
- **dados fictícios** e documentos **«SEM VALOR FISCAL»** em série de demonstração;
- `tenantId`, `companyId`, `branchId` e `TerminalId` em tudo; repositórios com a semântica D-020;
- transacções e idempotência como se houvesse vários postos;
- portas de equipamentos com simuladores;
- nenhuma decisão que impeça os modos B e C;
- fronteira entre demonstração, testes e operação conforme [SM-0-dependencies §3.5](SM-0-dependencies.md#35-fronteira-entre-protótipo-demonstrativo-testes-e-autorização-operacional).

| Entrega | Funcionalidades | Fluxos |
| --- | --- | --- |
| **D1 — Demonstração inicial** | Cadastro fictício da empresa, logotipo e estabelecimento; produtos por unidade e por peso (categorias, SKU, códigos, preços com vigência, activo/inactivo, classificação fiscal ilustrativa); etiqueta de balança com regra fictícia `R-DEMO-01` e balança por simulador (bruto, tara e líquido); abertura de caixa; venda; **desconto de linha e de documento** com limite configurado e autorização de segundo actor; pagamento único e **misto** (mecanismo 1); **vários pagadores** (mecanismo 2) e **divisão por artigos** (mecanismo 3); talão «SEM VALOR FISCAL»; stock com um local, **saldo inicial** e saídas por venda, com stock negativo bloqueado; **fecho de caixa simulado** e relatório de fecho; leitor, impressora térmica e gaveta por simuladores; isolamento entre tenants | F-01 a F-08, F-11, F-16, F-17, F-18 |
| **D2 — Demonstração expandida** | Suspensão e retoma; anulação de linha, de venda e de documento (motivos `I`/`N`); devolução com nota de crédito de demonstração; sangria e reforço; perdas e quebras; fornecedores, recepção (também parcial) e encomendas; promoção simples; importação XLSX/CSV e exportação Excel/CSV/PDF; relatórios de vendas e de stock; inventários; gestão avançada em subetapas (vários locais e transferências, variantes, embalagens, lotes e validade, valorização e margens); divergência do preço da etiqueta; reembolso | F-09, F-10, F-12 a F-14 |
| **PF — Produto final** | **Divisão por valores** (mecanismo 4, SM-RQ-PAG-09, depois da fonte fiscal PI-12); saldo pendente e crédito; integração TPA; impressora convencional; contagem cega; modelos e protocolos reais de balança e regra real de etiqueta; outras unidades; tipo de documento da venda ao balcão (`FR`/`TV`); licenciamento; operação local real e continuidade *offline* (SM-C); modos B e C; fase fiscal AGT (validação, assinatura, comunicação, contingência, SAF-T, QR, certificação); regra fiscal de arredondamento; moeda estrangeira; contabilidade; Monitor; recuperação empresarial e Plataforma Central | F-15 (no serviço real) |

**Fora de qualquer demonstração** (D-285, DP-SM0-29 (a)): operadores reais, dados empresariais reais, piloto «sombra» numa loja real e documentos com valor fiscal. Para operadores reais é preciso, além dos gates, uma decisão nova: ver [SM-0-dependencies.md §3](SM-0-dependencies.md#3-resposta-é-possível-operacionalizar-o-pos-local-de-uma-loja-com-autenticação-e-rbac-locais-sem-activar-a-autoridade-criptográfica-central).

## 19. Rastreabilidade requisitos → telas

A matriz está em [SM-0-ui-map.md §4](SM-0-ui-map.md#4-rastreabilidade-requisitos--telas). Cada requisito das entregas D1 e D2 tem pelo menos uma tela, excepto os estruturais (por exemplo SM-RQ-ARQ-03, ARQ-07, EMP-06, FIS-03), que a matriz identifica e que se verificam por revisão e testes. Os requisitos só do produto final (PF) ficam sem tela até à sua entrega.

## 20. Validação desta entrega

Registada em [SM-0-dependencies.md §8](SM-0-dependencies.md#8-validação-desta-entrega) e em `docs/project-status.md`. A validação das correcções está em [SM-0-R1 §5](SM-0-R1.md#5-validação).
