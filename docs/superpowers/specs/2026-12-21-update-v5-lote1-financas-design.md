# Update v5 — Lote 1 (Finanças): Balancetes e remoção de Alterações no Capital Próprio — Design Spec

**Date:** 2026-12-21
**Source:** `docs/updates/update-v5.md`, itens 1 e 2 (primeira parte)
**Status:** Aguardando revisão do utilizador

## Contexto

O `update-v5.md` pede, para o módulo de Finanças:

1. trocar o nome da página "Relatórios e Contas" por "Balancetes";
2. remover da página de Demonstrações financeiras o item "Alterações no Capital Próprio" da lista e as suas funcionalidades, por não serem importantes para o ERP.

O plano completo tem quatro frentes; por decisão do utilizador, este spec cobre apenas o **Lote 1**. A verificação PGC/Decreto 82/01 (lote 2) e a página de upload de extratos (lote 3) ficam para specs próprios.

Estado actual confirmado no código:

- O rótulo "Relatórios e Contas" existe em apenas dois literais em `src/renderer/src/pages/financas.tsx` (`ROTULO.relatorios` e a action do ribbon). A chave interna `relatorios` é usada por `tabKey`, `data-testid` E2E e pelo próprio `ROTULO` para o breadcrumb; não existe i18n.
- "Alterações no capital próprio" é um valor do enum `TipoEstruturaRelatorio`, uma opção derivada de `ROTULO_TIPO` em `DemonstracoesManager.tsx`, a 4.ª estrutura criada pelo seed (`CAPITAL_PROPRIO`), um ramo exclusivo do cálculo em `demonstracoes.service.ts` (`saldosAbertura` → `valorInicial/valorPeriodo/valorFinal`) e um teste unitário.
- A linha `capitalProprio` do Balanço (contas 51–54) e a validação `Ativo = Passivo + Capital Próprio` são independentes da demonstração removida e devem permanecer.
- Já existem bases com estruturas persistidas: o seed não apaga nada quando `existentes > 0`, pelo que editar o seed só não basta.

## Objectivo

Renomear a página sem alterar o seu conteúdo e remover por completo a demonstração "Alterações no capital próprio" — incluindo dados persistidos e código derivado — sem tocar no Balanço, nas outras demonstrações, nos contratos IPC ou em funcionalidades vizinhas.

## Decisões aprovadas

1. **Renomeação apenas visual:** mudam os dois textos visíveis; a chave `relatorios`, o `tabKey`, o componente `RelatoriosContabilidadeManager` e os relatórios existentes (balancete, razão, diários, conta corrente, demonstrações) mantêm-se.
2. **Remoção total com limpeza:** removem-se a opção da UI, a especificação do seed, o valor do enum Prisma, os tipos do renderer e o cálculo associado; uma migration apaga as estruturas persistidas desse tipo.
3. **Abordagem A (com limpeza dos derivados):** como `valorInicial/valorPeriodo/valorFinal` e o parâmetro `antesDoPeriodo` só servem a demonstração removida, também são eliminados. Visualização e exportação passam a usar sempre `linha.valor`.
4. **Preservar o Balanço:** a linha `capitalProprio`, o total `CAPITAL_PROPRIO` e o aviso de desequilíbrio não são alterados.
5. **Documentação:** actualizar apenas o guia funcional que descreve as estruturas padrão. `docs/updates/*` e o registo histórico da Fase 9 em `docs/financas/plan-financa.md` não são alterados.

## Arquitectura e fluxo de dados

### Renomeação

```
financas.tsx: ROTULO.relatorios = "Balancetes"
            + action do ribbon: label = "Balancetes"
→ breadcrumb usa ROTULO[tab] (automático)
→ tabKey "relatorios" e <RelatoriosContabilidadeManager /> inalterados
```

Nenhum contrato, rota, permissão ou teste existente depende do texto do rótulo.

### Remoção da demonstração

```
Antes:
  OPCOES_TIPO_ESTRUTURA ← Object.entries(ROTULO_TIPO)  (4 opções)
  gerar(): saldosPeriodo + saldosAbertura (quando tipo = alteracoesCapitalProprio)
           → linhas com valor/valorInicial/valorPeriodo/valorFinal
  renderer/CSV: valorFinal ?? valor
  seed: 4 especificações (BALANCO, DR, FLUXOS_CAIXA, CAPITAL_PROPRIO)

Depois:
  OPCOES_TIPO_ESTRUTURA ← 3 opções
  gerar(): só saldosPeriodo → linhas com valor
  renderer/CSV: valor
  seed: 3 especificações
  Prisma: enum com 3 valores + migration de limpeza
```

O cálculo do Balanço continua com `acumulado = true`, `operacao()` e a validação de equilíbrio; apenas a ramificação de abertura é removida.

## Mudanças detalhadas

### 1. `src/renderer/src/pages/financas.tsx`

- `:78` — `relatorios: "Relatórios e Contas"` → `relatorios: "Balancetes"`.
- `:183` — `label: "Relatórios e Contas"` → `label: "Balancetes"`.
- Nada mais neste ficheiro.

### 2. `src/renderer/src/components/erp/DemonstracoesManager.tsx`

- Remover `alteracoesCapitalProprio` de `ICONES_TIPO` (`:47`) e `ROTULO_TIPO` (`:54`); `OPCOES_TIPO_ESTRUTURA` (`:70`) passa a ter 3 opções sem edição adicional.
- Ajustar a descrição do `WorkspaceFrame` (`:399`) para mencionar apenas Balanço, Demonstração de resultados e Fluxos de caixa.
- Em `LinhaDemonstracaoRow` (`:864-865`) usar `linha.valor` directamente (deixa de existir `valorFinal`).
- Manter `ROTULO_TIPO_LINHA.capitalProprio`, o ícone `FolderOpen` (ainda usado em `:567` e `:788`) e todas as acções de Nova estrutura/Editar/Visualizar/Exportar.

### 3. `src/renderer/src/@types/electron.d.ts`

- `:643` — `TipoEstruturaRelatorio` passa a `'balanco' | 'demonstracaoResultados' | 'fluxosCaixa'`.
- `:688-690` — remover `valorInicial`, `valorPeriodo` e `valorFinal` de `LinhaDemonstracaoDto`.
- Manter `TipoLinhaRelatorio` com `capitalProprio`.

### 4. `src/main/services/demonstracoes.service.ts`

- Remover os três campos derivados de `LinhaDemonstracaoDto` (`:63-65`).
- Em `gerar()`: eliminar `saldosAbertura` (`:395-398`), os blocos que alimentam/consomem `valorInicial`/`valorPeriodo` (`:430-439`, `:448-451`, `:470-476`) e atribuir `valor` directamente; `totais` (`:488-491`) passa a usar `linha.valor`.
- Em `carregarSaldos()` (`:546-553`): remover o parâmetro `antesDoPeriodo` e o ramo `lt: dataInicio`, mantendo `lte: dataFim` para `acumulado` e `gte/lte` para o período normal.
- Não alterar `guardarEstrutura`, `removerEstrutura`, `listarEstruturas`, `obterEstrutura`, `operacao()` nem o bloco de equilíbrio do Balanço (`:493-514`).

### 5. `src/main/controllers/contabilidade.controller.ts`

- Em `achatarLinhasDemonstracao()` (`:127`), `valor: linha.valorFinal ?? linha.valor` → `valor: linha.valor`.
- Nenhuma alteração a canais, validadores, RBAC ou ao fluxo de `exportarRelatorio`.

### 6. `src/main/services/contabilidade-seed.service.ts`

- `:357` — comentário "quatro demonstrações padrão" → "três demonstrações padrão".
- `:367` — `const total = 4` → `const total = 3`.
- Remover a especificação `CAPITAL_PROPRIO` (`:614-663`). **Não remover** a linha com `codigo: 'CAPITAL_PROPRIO'` e `parentCodigo: 'CAPITAL_PROPRIO'` (`:435`, `:444`) do Balanço.

### 7. Prisma e migration

- `prisma/schema.prisma:3262-3267` — remover `alteracoesCapitalProprio` do enum `TipoEstruturaRelatorio`; manter `TipoLinhaRelatorio.capitalProprio`.
- Nova migration `prisma/migrations/20261221000000_remover_alteracoes_capital_proprio/migration.sql`:
  1. `DELETE FROM "estruturas_relatorio" WHERE "tipo" = 'alteracoesCapitalProprio';` — as FKs com `ON DELETE CASCADE` eliminam `linhas_estrutura_relatorio` e `contas_estrutura_relatorio` associadas;
  2. `ALTER TYPE "TipoEstruturaRelatorio" DROP VALUE 'alteracoesCapitalProprio';`.
- Se a combinação PostgreSQL/Prisma Migrate rejeitar `DROP VALUE` dentro da transação, aplicar o padrão já presente em `prisma/migrations/20260929140000_tesouraria_tipos_movimento`: criar enum novo com 3 valores, trocar o tipo da coluna `estruturas_relatorio.tipo` via `USING tipo::text::"TipoEstruturaRelatorio_new"`, remover o enum antigo e renomear o novo. A migration deve continuar a começar pelo `DELETE`.

### 8. Testes e documentação

- `src/main/services/demonstracoes.service.test.ts`: remover o teste "devolve valorInicial, valorPeriodo e valorFinal para alterações no capital próprio" (`:180-219`) e o mock extra de `groupBy` de saldos de abertura; manter os testes de Balanço/DR/Fluxos.
- `src/main/services/contabilidade-seed.service.test.ts`: `:206-223` passa a usar `{ criadas: 3, total: 3 }` em `semearEstruturasPadrao` e no resultado agregado. O título "agrega os quatro passos" continua correcto — continuam a ser quatro passos de seed (contas, diários, mapeamentos, estruturas).
- `docs/financas/guia-rh-financas.md`: actualizar §2.11 (`:367-388`) — objetivo com 3 demonstrações, tabela sem a linha `CAPITAL_PROPRIO`, "3 cards", remover a referência a valores inicial/período/final e manter a validação do Balanço; actualizar a árvore em `:803` de "4 demonstrações" para "3 demonstrações".
- Novo `tests/e2e/financas-lote1.e2e.mts` (read-only, padrão `financas-periodos.e2e.mts`):
  - abrir Finanças → `getByTestId("ribbon-tab-relatorios")` → assert que o texto "Balancetes" está visível e "Relatórios e Contas" não aparece;
  - abrir `ribbon-tab-demonstracoes` → "Nova estrutura" → assert que não existe opção/texto "Alterações no capital próprio" no diálogo → Cancelar.
  - A preservação da linha "Capital próprio" no Balanço é coberta pelos testes unitários do serviço, não pelo E2E (que não depende do estado da base de dados).

## Fora de escopo

- Verificação/ajustes PGC, Decreto 82/01 e AGT — Lote 2.
- Página "Caixas e Bancos" e upload de extratos — Lote 3.
- Chaves internas, `data-testid`, rotas, contratos IPC, RBAC, seed de contas/planilhas PGC e demais páginas de Finanças.
- `docs/updates/*` e `docs/financas/plan-financa.md` (registos históricos).
- Refactors não ligados às duas mudanças acima.

## Commits previstos

1. `fix(financas): rename relatórios e contas page to balancetes`
2. `refactor(financas): remove capital próprio demonstration`
3. `test(financas): cover balancetes label and demonstration removal`

O spec deste documento é commitado à parte, antes da implementação.

## Aceitação

- `npm test` e `npm run typecheck` passam.
- `npm run test:e2e` passa para o novo ficheiro E2E, sem gravar dados.
- Não existe qualquer ocorrência de `alteracoesCapitalProprio` ou de "Alterações no capital próprio" em código, tipos, schema ou guia funcional; a linha e o total `CAPITAL_PROPRIO` do Balanço permanecem.
- O texto "Balancetes" aparece no ribbon e no breadcrumb da página de relatórios.
