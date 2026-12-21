# Update v5 Lote 1 (Finanças) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Renomear a página "Relatórios e Contas" para "Balancetes" e remover por completo a demonstração "Alterações no capital próprio", incluindo estruturas persistidas, sem alterar o Balanço nem as outras funcionalidades de Finanças.

**Architecture:** Mudança cirúrgica em duas frentes independentes: (1) dois literais em `financas.tsx`, com a chave interna `relatorios` preservada; (2) remoção do tipo `alteracoesCapitalProprio` desde a UI até ao enum Prisma, passando por seed, serviço de cálculo, DTOs e controller, acompanhada de uma migration que apaga as linhas/estruturas antes de remover o valor do enum. O Balanço e a sua linha `capitalProprio` ficam intactos.

**Tech Stack:** Electron 39 + React 19 + TypeScript, React Router, Prisma 7/PostgreSQL, Vitest 4, Playwright 1.63, Conventional Commits.

**Spec:** `docs/superpowers/specs/2026-12-21-update-v5-lote1-financas-design.md`

## Global Constraints

- O texto visível da aba passa a ser exactamente `Balancetes`; a chave interna continua `relatorios`.
- O número de estruturas padrão do seed passa a ser exactamente 3 (`total = 3`).
- O enum `TipoEstruturaRelatorio` passa a ter exactamente 3 valores: `balanco`, `demonstracaoResultados`, `fluxosCaixa`.
- O enum `TipoLinhaRelatorio` **mantém** `capitalProprio`; o total `CAPITAL_PROPRIO` e a validação `Ativo = Passivo + Capital Próprio` no Balanço permanecem.
- A migration chama-se `20261221000000_remover_alteracoes_capital_proprio` e elimina primeiro as estruturas com `tipo = 'alteracoesCapitalProprio'`.
- Não alterar `docs/updates/*`, `docs/financas/plan-financa.md`, chaves/`data-testid`, rotas, canais IPC, RBAC, seed de contas/PGC, nem páginas fora das duas mudanças.
- Os testes E2E são read-only: abrem diálogos e cancelam, sem gravar dados.
- Convenção de commit: `tipo(escopo): descrição em inglês, minúscula` (ex.: `fix(financas): ...`).
- O plano usa 5 commits atómicos em vez dos 3 previstos no spec, para que cada task seja reversível de forma independente; a cobertura de testes e mudanças é a mesma.

## Review Focus

1. **Base já com estruturas `alteracoesCapitalProprio`** — a migration deve apagar o `DELETE` em cascata antes de remover o valor do enum; teste: Task 4, verificação do SQL gerado e `npx prisma validate`.
2. **Balanço com capital próprio** — a remoção não pode atingir a linha `capitalProprio`, o total `CAPITAL_PROPRIO` nem o aviso de desequilíbrio; teste: Task 2, asserções existentes em `demonstracoes.service.test.ts:153-177`.
3. **Seed idempotente com estruturas já existentes** — deve devolver `{ criadas: 0, total: 3 }` sem criar nada; teste: Task 2, novo caso em `contabilidade-seed.service.test.ts`.
4. **Select de tipos no editor** — a opção "Alterações no capital próprio" desaparece, mas "Capital próprio" continua como tipo de linha; teste: Task 3, E2E no diálogo "Nova estrutura" e manutenção de `ROTULO_TIPO_LINHA.capitalProprio`.
5. **Exportação/visualização após remover os campos derivados** — devem usar `linha.valor` e não quebrar o CSV; teste: Task 2, `contabilidade.controller.demonstracoes.test.ts` e `npm run typecheck`.

---

### Task 1: Renomear a aba para Balancetes

**Files:**
- Modify: `src/renderer/src/pages/financas.tsx:78`, `src/renderer/src/pages/financas.tsx:183`
- Create: `tests/e2e/financas-lote1.e2e.mts`

**Interfaces:**
- Consumes: `data-testid="ribbon-tab-relatorios"` de `ErpShell.tsx:330`; convenção de login de `tests/e2e/financas-periodos.e2e.mts:1-76`.
- Produces: ficheiro E2E com `beforeAll`/`afterAll`, `autenticar()` e o primeiro teste; as tasks 3 e 4 acrescentam testes ao mesmo ficheiro.

- [ ] **Step 1: Criar o teste E2E que falha com o rótulo antigo**

Criar `tests/e2e/financas-lote1.e2e.mts` com os imports, `RAIZ`, `MAIN_BUILD`, `ADMIN`, `TIMEOUT`, `app`, `janela`, `beforeAll`, `afterAll` e `autenticar()` copiados de `tests/e2e/financas-periodos.e2e.mts:1-35,68-76`, mais:

```ts
test("a página de relatórios chama-se Balancetes", async () => {
  await janela.getByRole("link", { name: "Finanças", exact: true }).click();
  const aba = janela.getByTestId("ribbon-tab-relatorios");
  await aba.click();
  await expect(aba).toContainText("Balancetes", { timeout: TIMEOUT });
  await expect(janela.getByText("Relatórios e Contas", { exact: true })).toHaveCount(0);
});
```

- [ ] **Step 2: Verificar que o teste falha**

Run: `npm run build && npx playwright test tests/e2e/financas-lote1.e2e.mts -g "Balancetes"`
Expected: FAIL — o botão contém "Relatórios e Contas".

- [ ] **Step 3: Alterar os dois literais em `financas.tsx`**

`ROTULO.relatorios` (`:78`) e o `label` da action com `tabKey: "relatorios"` (`:183`) passam a `"Balancetes"`. Não alterar a chave, o `onClick`, o ícone nem o render de `<RelatoriosContabilidadeManager />` (`:204`).

- [ ] **Step 4: Verificar que o teste passa**

Run: `npm run build && npx playwright test tests/e2e/financas-lote1.e2e.mts -g "Balancetes"`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/renderer/src/pages/financas.tsx tests/e2e/financas-lote1.e2e.mts
git commit -m "fix(financas): rename relatórios e contas page to balancetes"
```

---

### Task 2: Remover o seed e o cálculo de Alterações no Capital Próprio

**Files:**
- Modify: `src/main/services/contabilidade-seed.service.ts:357,367,614-663`
- Modify: `src/main/services/demonstracoes.service.ts:55-67,393-398,421-476,488-491,546-562`
- Modify: `src/main/controllers/contabilidade.controller.ts:118-134`
- Test: `src/main/services/demonstracoes.service.test.ts:180-219`, `src/main/services/contabilidade-seed.service.test.ts:205-228`, `src/main/controllers/contabilidade.controller.demonstracoes.test.ts`

**Interfaces:**
- Consumes: `DemonstracoesService.gerar(estruturaId: string, dataInicio: Date | string, dataFim: Date | string): Promise<DemonstracaoDto>` e `LinhaDemonstracaoDto` (sem os três campos derivados após esta task).
- Produces: `LinhaDemonstracaoDto.valor: string` como único campo de valor; `carregarSaldos(empresaId: string, contaIds: string[], dataInicio: Date, dataFim: Date, acumulado: boolean): Promise<MapaSaldos>`; seed com `total = 3`.

- [ ] **Step 1: Escrever os testes que falham**

(a) Em `src/main/services/contabilidade-seed.service.test.ts`, dentro de `describe('semearTudo')`, trocar o mock `{ criadas: 4, total: 4 }` e o resultado esperado `estruturasCriadas: 4, estruturasTotal: 4` por `{ criadas: 3, total: 3 }` / `3` / `3`, e acrescentar:

```ts
it('devolve total 3 e não cria estruturas quando já existem', async () => {
  mockPrisma.estruturaRelatorio = { count: vi.fn().mockResolvedValue(2) };
  await expect(service.semearEstruturasPadrao('emp-1')).resolves.toEqual({ criadas: 0, total: 3 });
});
```

O `mockPrisma` é a variável existente do `beforeEach` do ficheiro; não acrescentar spies ao próprio método testado e não alterar os outros passos do seed.

(b) Em `src/main/services/demonstracoes.service.test.ts`, acrescentar a `describe('gerar')` um teste que pinqe o filtro de datas do Balanço:

```ts
it('usa apenas saldos até dataFim para o balanço acumulado', async () => {
  prismaMock.estruturaRelatorio.findUnique.mockResolvedValue(
    estrutura([linha({
      id: 'l-cap', codigo: 'CP', designacao: 'Capital Próprio', parentId: null,
      ordem: 1, nivel: 1, tipo: 'capitalProprio', operacao: 'saldo', sinal: -1,
      contas: [associacao('c-cap', 1, '51', 'l-cap')],
    })])
  );
  prismaMock.linhaLancamentoContabil.groupBy.mockResolvedValueOnce([saldo('c-cap', 100, 900)]);

  const resultado = await service.gerar('estrutura-1', '2026-01-01', '2026-12-31');

  expect(prismaMock.linhaLancamentoContabil.groupBy).toHaveBeenCalledTimes(2);
  expect(prismaMock.linhaLancamentoContabil.groupBy.mock.calls[0][0].where.lancamento.dataContabilistica)
    .toEqual({ lte: expect.any(Date) });
  expect(resultado.totais.CAPITAL_PROPRIO).toBe('800.0000');
  expect(resultado.linhas[0]).not.toHaveProperty('valorInicial');
});
```

- [ ] **Step 2: Verificar que os testes falham**

Run: `npx vitest run src/main/services/contabilidade-seed.service.test.ts src/main/services/demonstracoes.service.test.ts`
Expected: FAIL — o seed devolve 4 e o Balanço ainda expõe `valorInicial`.

- [ ] **Step 3: Alterar o seed**

`contabilidade-seed.service.ts`: comentário `:357` → "três demonstrações padrão"; `const total = 4` → `const total = 3`; remover a 4.ª especificação completa (`:614-663`). Manter intactas as linhas `codigo: 'CAPITAL_PROPRIO'` / `parentCodigo: 'CAPITAL_PROPRIO'` (`:435`, `:444`) do Balanço.

- [ ] **Step 4: Alterar o serviço e o controller**

Em `demonstracoes.service.ts`: remover `valorInicial?`, `valorPeriodo?`, `valorFinal?` de `LinhaDemonstracaoDto`; em `gerar()`, remover `saldosAbertura`, todos os ramos `if (saldosAbertura)` e o bloco que escreve os três campos; `totais` passa a usar `linha.valor`; `carregarSaldos()` perde o parâmetro `antesDoPeriodo` e o ramo `{ lt: dataInicio }`. Em `contabilidade.controller.ts`, `achatarLinhasDemonstracao` passa a `valor: linha.valor`.Não alterar `operacao()`, a validação de equilíbrio (`:493-514`) nem os canais IPC.

- [ ] **Step 5: Remover o teste obsoleto**

Apagar o teste "devolve valorInicial, valorPeriodo e valorFinal para alterações no capital próprio" (`demonstracoes.service.test.ts:180-219`) e os `mockResolvedValueOnce` de abertura que só ele usa.

- [ ] **Step 6: Verificar que os testes passam**

Run: `npx vitest run src/main/services/contabilidade-seed.service.test.ts src/main/services/demonstracoes.service.test.ts src/main/controllers/contabilidade.controller.demonstracoes.test.ts`
Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add src/main/services/contabilidade-seed.service.ts src/main/services/contabilidade-seed.service.test.ts src/main/services/demonstracoes.service.ts src/main/services/demonstracoes.service.test.ts src/main/controllers/contabilidade.controller.ts
git commit -m "refactor(financas): remove capital próprio seed and calculation"
```

---

### Task 3: Remover a opção da interface de Demonstrações

**Files:**
- Modify: `src/renderer/src/components/erp/DemonstracoesManager.tsx:43-70,399,864-865`
- Modify: `src/renderer/src/@types/electron.d.ts:643,688-690`
- Test: `tests/e2e/financas-lote1.e2e.mts`

**Interfaces:**
- Consumes: `OPCOES_TIPO_ESTRUTURA` derivado de `ROTULO_TIPO`; `LinhaDemonstracaoDto` da Task 2 (só `valor`).
- Produces: `TipoEstruturaRelatorio = 'balanco' | 'demonstracaoResultados' | 'fluxosCaixa'` no renderer; lista de tipos com 3 opções; descrição do `WorkspaceFrame` sem a demonstração removida.

- [ ] **Step 1: Acrescentar o teste E2E que falha**

Ao ficheiro da Task 1, adicionar:

```ts
test("o editor não oferece Alterações no capital próprio", async () => {
  await janela.getByRole("link", { name: "Finanças", exact: true }).click();
  await janela.getByTestId("ribbon-tab-demonstracoes").click();
  await janela.getByRole("button", { name: "Nova estrutura", exact: true }).click();
  const dialogo = janela.getByRole("dialog");
  await expect(dialogo).toBeVisible({ timeout: TIMEOUT });
  await expect(dialogo.getByText("Alterações no capital próprio", { exact: true })).toHaveCount(0);
  await dialogo.getByRole("button", { name: "Cancelar", exact: true }).click();
});
```

- [ ] **Step 2: Verificar que o teste falha**

Run: `npm run build && npx playwright test tests/e2e/financas-lote1.e2e.mts -g "editor não oferece"`
Expected: FAIL — a opção aparece no diálogo.

- [ ] **Step 3: Alterar o renderer e os tipos**

Em `DemonstracoesManager.tsx`: remover as entradas `alteracoesCapitalProprio` de `ICONES_TIPO` e `ROTULO_TIPO`; descrição de `:399` passa a mencionar apenas Balanço, Demonstração de resultados e Fluxos de caixa; `LinhaDemonstracaoRow` usa `linha.valor` nas duas ocorrências de `:864-865`. Em `electron.d.ts`: `TipoEstruturaRelatorio` com 3 valores e `LinhaDemonstracaoDto` sem os 3 campos derivados. Manter `ROTULO_TIPO_LINHA.capitalProprio`, `FolderOpen` (usado em `:567`, `:788`) e todas as acções existentes.

- [ ] **Step 4: Verificar que o teste e o typecheck passam**

Run: `npm run typecheck && npm run build && npx playwright test tests/e2e/financas-lote1.e2e.mts`
Expected: PASS (os dois testes do ficheiro).

- [ ] **Step 5: Commit**

```bash
git add src/renderer/src/components/erp/DemonstracoesManager.tsx src/renderer/src/@types/electron.d.ts tests/e2e/financas-lote1.e2e.mts
git commit -m "refactor(financas): remove capital próprio from demonstrações UI"
```

---

### Task 4: Remover o valor do enum e limpar os dados persistidos

**Files:**
- Modify: `prisma/schema.prisma:3262-3267`
- Create: `prisma/migrations/20261221000000_remover_alteracoes_capital_proprio/migration.sql`

**Interfaces:**
- Consumes: enum `TipoEstruturaRelatorio` com 4 valores no schema actual; tabela `estruturas_relatorio` com FKs `ON DELETE CASCADE` para `linhas_estrutura_relatorio` e `contas_estrutura_relatorio`.
- Produces: enum com os 3 valores do spec e nenhuma estrutura `alteracoesCapitalProprio` na base.

- [ ] **Step 1: Alterar o schema**

Remover a linha `alteracoesCapitalProprio` do enum `TipoEstruturaRelatorio`; manter `capitalProprio` em `TipoLinhaRelatorio`.

- [ ] **Step 2: Escrever a migration**

`migration.sql`, nesta ordem:

```sql
DELETE FROM "estruturas_relatorio" WHERE "tipo" = 'alteracoesCapitalProprio';

ALTER TYPE "TipoEstruturaRelatorio" DROP VALUE 'alteracoesCapitalProprio';
```

Se a versão de PostgreSQL usada pelo projecto rejeitar `DROP VALUE` dentro da transação do Prisma Migrate, substituir a segunda instrução pelo padrão de recriação de enum já usado em `prisma/migrations/20260929140000_tesouraria_tipos_movimento/migration.sql`: criar `"TipoEstruturaRelatorio_new"` com os 3 valores, `ALTER TABLE ... ALTER COLUMN "tipo" TYPE "TipoEstruturaRelatorio_new" USING "tipo"::text::"TipoEstruturaRelatorio_new"`, `DROP TYPE "TipoEstruturaRelatorio"` e renomear o novo. O `DELETE` continua em primeiro lugar.

- [ ] **Step 3: Verificar o schema e o cliente**

Run: `npx prisma validate && npx prisma generate`
Expected: PASS, sem avisos de enum inconsistente.

- [ ] **Step 4: Confirmar a aplicação da migration na base local de desenvolvimento**

Run: `npm run db:migrate` (com `docker-compose up -d` prévio se a base não estiver activa)
Expected: a migration é aplicada sem erro e `npx prisma migrate status` não reporta migrações pendentes. Não gravar dados de teste no repositório.

- [ ] **Step 5: Commit**

```bash
git add prisma/schema.prisma prisma/migrations/20261221000000_remover_alteracoes_capital_proprio/migration.sql
git commit -m "refactor(financas): drop capital próprio enum value"
```

---

### Task 5: Actualizar o guia e verificar a entrega completa

**Files:**
- Modify: `docs/financas/guia-rh-financas.md:369-386,803`

**Interfaces:**
- Consumes: todas as tasks anteriores.
- Produces: documentação funcional coerente com 3 estruturas padrão e sem campos de abertura; estado final do branch pronto para revisão.

- [ ] **Step 1: Actualizar o guia**

Em `docs/financas/guia-rh-financas.md`, §2.11: objetivo passa a listar apenas Balanço, Demonstração de resultados e Fluxos de caixa; remover a linha `CAPITAL_PROPRIO` da tabela de estruturas padrão; "mostra 4 cards" → "mostra 3 cards"; remover "(inicial/período/final para Capital Próprio)" da descrição da tabela; manter o aviso de equilíbrio do Balanço e a lista de tipos de linha com `capitalProprio`. Na árvore de chamadas (`:803`), "4 demonstrações" → "3 demonstrações".

- [ ] **Step 2: Verificar que não restam referências proibidas**

Run: `git grep -n -i -E "alteracoesCapitalProprio|Alterações no capital próprio" -- src prisma docs/financas || true`
Expected: nenhuma ocorrência. A linha/total `CAPITAL_PROPRIO` do Balanço **deve** continuar em `src` — confirmar com `git grep -n "CAPITAL_PROPRIO" -- src/main/services/demonstracoes.service.ts src/main/services/contabilidade-seed.service.ts`.

- [ ] **Step 3: Correr a suíte completa**

Run: `npm test && npm run typecheck && npm run build && npx playwright test tests/e2e/financas-lote1.e2e.mts`
Expected: PASS em todos os comandos.

- [ ] **Step 4: Commit**

```bash
git add docs/financas/guia-rh-financas.md
git commit -m "docs(financas): update demonstrations guide after capital próprio removal"
```
