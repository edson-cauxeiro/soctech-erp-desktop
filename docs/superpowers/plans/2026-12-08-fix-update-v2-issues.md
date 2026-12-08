# Fix Update-v2 Issues Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix all issues reported in update-v2.md that weren't implemented: action buttons in lançamentos contabilísticos table, reconciliation "Conciliar" functionality, vendas recibo "Valor Recebido" field issues, and RH recibos "Ver/Imprimir" buttons.

**Architecture:** Fixes span 4 modules - Finanças (lancamentos, reconciliação), Vendas (recibos), RH (recibos, pagamentos). Each fix is independent but follows existing patterns in the codebase.

**Tech Stack:** React, TypeScript, Electron IPC, pdfkit, Prisma, shadcn/ui components

**Spec:** `docs/updates/update-v2.md`

## Global Constraints

- Keep changes minimal and focused on reported issues
- Follow existing code patterns and naming conventions
- Maintain type safety with existing TypeScript interfaces
- Preserve existing permission checks and API contracts
- Use existing utility functions (currency, formatting, etc.)

## Review Focus

1. **Currency input parsing** - User types partial values like "1", "12", "1.250" - must parse correctly without jumping cursor
2. **Action button states** - Buttons must enable/disable correctly based on document state (rascunho/validado/estornado)
3. **PDF generation IPC** - ArrayBuffer serialization between main/renderer must work for RH recibos
4. **Reconciliation "Conciliar"** - Must pair extrato/contabilidade items and persist via IPC
5. **SearchSelect width** - Funcionário selects must be wider for long names

---

### Task 1: Fix Valor Recebido Input in ReciboManager (Vendas)

**Files:**
- Modify: `src/renderer/src/components/erp/ReciboManager.tsx:496-515`
- Test: `src/renderer/src/utils/currency.test.ts` (add test cases)

**Interfaces:**
- Consumes: `parseCurrencyInput`, `formatCurrencyInput` from `src/renderer/src/utils/currency.ts`
- Produces: Fixed input behavior for valorRecebido field

- [ ] **Step 1: Add failing test cases for parseCurrencyInput edge cases**

```typescript
// Test partial input handling
expect(parseCurrencyInput("1")).toBe(1)
expect(parseCurrencyInput("12")).toBe(12)
expect(parseCurrencyInput("1.2")).toBe(1.2)
expect(parseCurrencyInput("1,2")).toBe(1.2)
expect(parseCurrencyInput("1.250")).toBe(1250)  // thousands separator
expect(parseCurrencyInput("1.250,50")).toBe(1250.50)
expect(parseCurrencyInput("")).toBe(0)
expect(parseCurrencyInput("abc")).toBe(0)
```

- [ ] **Step 2: Run test to verify failures**

Run: `npm test -- src/renderer/src/utils/currency.test.ts`

- [ ] **Step 3: Fix parseCurrencyInput to handle partial input better**

The issue: `parseCurrencyInput` treats "1.2" as 1.2 (decimal) but "1.250" as 1250 (thousands). For partial input during typing, we need to be more lenient. Modify the logic to treat single separator with 1-2 digits as decimal, 3+ digits as thousands only when followed by more digits.

- [ ] **Step 4: Fix ReciboManager valorRecebido input to use uncontrolled pattern with onBlur formatting**

Change the input to:
- Use `defaultValue` instead of `value` for initial render
- Keep internal `valorRecebido` state as number
- On blur, format the input display value
- Allow free typing without cursor jumping

- [ ] **Step 5: Run test to verify passes**

Run: `npm test -- src/renderer/src/utils/currency.test.ts`

- [ ] **Step 6: Commit**

```bash
git add src/renderer/src/utils/currency.ts src/renderer/src/components/erp/ReciboManager.tsx src/renderer/src/utils/currency.test.ts
git commit -m "fix(vendas): fix valor recebido input parsing and cursor jumping"
```

---

### Task 2: Enable Action Buttons in Lançamentos Contabilísticos Table

**Files:**
- Modify: `src/renderer/src/components/erp/LancamentoContabilManager.tsx:268-280`

**Interfaces:**
- Consumes: `abrirEditar`, `validar`, `estornar` functions
- Produces: Working action buttons (Editar, Validar, Estornar)

- [ ] **Step 1: Verify current button disabled logic**

Check that buttons are only disabled when:
- Edit/Validar: estado !== 'rascunho' OR busy
- Estornar: estado !== 'validado' OR busy

- [ ] **Step 2: Remove `void` from onClick handlers and ensure proper async handling**

The `void` keyword suppresses return value but doesn't affect execution. Ensure handlers are properly async.

- [ ] **Step 3: Add visual feedback for disabled state**

Ensure disabled buttons show tooltip or visual indication of why they're disabled.

- [ ] **Step 4: Test manually in app**

Navigate to Finanças > Lançamentos Contabilísticos, create a rascunho, verify Edit/Validar work. Create a validado, verify Estornar works.

- [ ] **Step 5: Commit**

```bash
git add src/renderer/src/components/erp/LancamentoContabilManager.tsx
git commit -m "fix(financas): enable action buttons in lancamentos contabilisticos table"
```

---

### Task 3: Verify Reconciliação Contabilística "Conciliar" Functionality

**Files:**
- Read: `src/renderer/src/components/erp/ReconciliacaoContabilManager.tsx` (verify implementation)
- Modify if needed: `src/renderer/src/components/erp/ReconciliacaoContabilManager.tsx`

**Interfaces:**
- Consumes: `contabilidadeApi.conciliar`, `contabilidadeApi.sugerirParesReconciliacao`
- Produces: Working "Conciliar" button and janela de dias up to 30

- [ ] **Step 1: Verify janelaDias includes 30 days option**

Check line 235-243 in ReconciliacaoContabilManager.tsx - should have `{ value: "30", label: "30 dias" }`

- [ ] **Step 2: Verify handleConciliar function exists and calls API**

Check lines 180-198 - should call `contabilidadeApi.conciliar` with paresParaConciliar

- [ ] **Step 3: Verify "Conciliar" button appears when paresParaConciliar.length > 0**

Check lines 461-466 - button should be visible and enabled

- [ ] **Step 4: If any missing, implement**

- [ ] **Step 5: Test manually in app**

Navigate to Finanças > Reconciliação Contabilística, select conta, use "Sugerir pares", then "Conciliar"

- [ ] **Step 6: Commit**

```bash
git add src/renderer/src/components/erp/ReconciliacaoContabilManager.tsx
git commit -m "fix(financas): verify reconciliacao conciliar functionality and 30 days window"
```

---

### Task 4: Fix RH Recibos "Ver" and "Imprimir" Buttons

**Files:**
- Modify: `src/renderer/src/components/erp/rh/RhRecibosManager.tsx:142-157`
- Verify: `src/main/services/rh-recibos-pdf.service.ts` (PDF generation)
- Verify: `src/preload/index.ts:455` (IPC channel)

**Interfaces:**
- Consumes: `rhApi.recibos.gerarPdf` returning `ArrayBuffer[]`
- Produces: Working PDF preview/print for RH recibos

- [ ] **Step 1: Debug verPdf function - check ArrayBuffer to Blob conversion**

The issue: `new Blob([resp.data[0]], { type: "application/pdf" })` - resp.data[0] is ArrayBuffer, needs to be wrapped in Uint8Array or similar.

- [ ] **Step 2: Fix Blob creation from ArrayBuffer**

```typescript
const blob = new Blob([new Uint8Array(resp.data[0])], { type: "application/pdf" });
```

- [ ] **Step 3: Verify IPC channel returns ArrayBuffer correctly**

Check preload and main process - the service returns `ArrayBuffer[]` via `pdf.buffer.slice(...)`

- [ ] **Step 4: Test manually in app**

Navigate to RH > Recibos, click "Ver" on an emitido recibo - should open PDF in new tab

- [ ] **Step 5: Commit**

```bash
git add src/renderer/src/components/erp/rh/RhRecibosManager.tsx
git commit -m "fix(rh): fix ver/imprimir recibos buttons - ArrayBuffer to Blob conversion"
```

---

### Task 5: Fix RH Pagamentos "Ver Detalhe" Button

**Files:**
- Modify: `src/renderer/src/components/erp/rh/RhPagamentosManager.tsx:566-568`

**Interfaces:**
- Consumes: `detalhePagamento` state and `setDetalhePagamentoAberto`
- Produces: Working "Ver detalhe" dialog for pagamentos

- [ ] **Step 1: Verify the button click handler sets state correctly**

The button at line 566-568 should set `detalhePagamento(p)` and `setDetalhePagamentoAberto(true)`

- [ ] **Step 2: Verify Dialog component renders correctly**

Check lines 656-682 - Dialog should open with payment details

- [ ] **Step 3: Test manually in app**

Navigate to RH > Pagamentos, click "Ver detalhe" (Eye icon) - should open dialog

- [ ] **Step 4: Commit**

```bash
git add src/renderer/src/components/erp/rh/RhPagamentosManager.tsx
git commit -m "fix(rh): verify ver detalhe pagamento button functionality"
```

---

### Task 6: Make Funcionário SearchSelect Wider in RH Modules

**Files:**
- Modify: `src/renderer/src/components/erp/rh/RhRecibosManager.tsx:277-287`
- Modify: `src/renderer/src/components/erp/rh/RhPagamentosManager.tsx:482`
- Modify: `src/renderer/src/components/erp/rh/RhAusenciasManager.tsx` (if exists)
- Modify: `src/renderer/src/components/erp/rh/RhFeriasManager.tsx` (if exists)

**Interfaces:**
- Consumes: `SearchSelect` component with `className` prop
- Produces: Wider select dropdowns for funcionário fields

- [ ] **Step 1: Add `className="w-full min-w-[300px]"` or similar to funcionário SearchSelect components**

- [ ] **Step 2: Test manually in app**

Navigate to RH > Recibos, RH > Pagamentos - funcionário dropdown should be wider

- [ ] **Step 3: Commit**

```bash
git add src/renderer/src/components/erp/rh/RhRecibosManager.tsx src/renderer/src/components/erp/rh/RhPagamentosManager.tsx
git commit -m "fix(rh): widen funcionario searchselect for long names"
```

---

### Task 7: Remove Unused Filter Cards in RH Férias (if applicable)

**Files:**
- Read: `src/renderer/src/components/erp/rh/RhFeriasManager.tsx`
- Modify if needed

**Interfaces:**
- Produces: Cleaner Férias page without "Filtros Saldos e Saldos de Férias" cards

- [ ] **Step 1: Check RhFeriasManager for filter cards to remove**

- [ ] **Step 2: Remove the cards mentioned in update-v2.md**

- [ ] **Step 3: Move action buttons to the right (standard position)**

- [ ] **Step 4: Commit**

```bash
git add src/renderer/src/components/erp/rh/RhFeriasManager.tsx
git commit -m "fix(rh): remove unused filter cards in ferias and fix action buttons position"
```