# Fix Update V3 Issues Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix all issues listed in update-v3.md including accounting entry editor bugs, period reopen form, vacation management, cash register, and payments page issues.

**Architecture:** The fixes span multiple components in the ERP system. Each issue is isolated to specific components and can be fixed independently. The main areas are: 1) LancamentoContabilEditor/LinhasEditor for accounting entries, 2) FechoPeriodoManager for period reopen, 3) RegraContabilizacaoManager for account keys, 4) RhFeriasManager for vacations, 5) SessaoCaixaManager for cash register, 6) RhPagamentosManager for payments.

**Tech Stack:** React, TypeScript, Electron, react-hook-form, Zod, Sonner (toasts), Radix UI primitives, Tailwind CSS

**Spec:** `docs/updates/update-v3.md`

## Global Constraints

- Maintain existing code style and patterns
- All form validations must use Zod schemas
- Use existing UI components (SearchSelect, FormDialog, etc.)
- Preserve Portuguese (pt-PT/pt-AO) localization
- Currency handling uses existing `currency.ts` utilities
- All API calls go through existing api modules

## Review Focus

1. **Debit/Credit field editing**: Users must be able to delete/clear values completely and type naturally without regex interference
2. **SearchSelect scrolling**: Dropdown must be scrollable with mouse wheel in all contexts (tables, dialogs, portals)
3. **Alert persistence**: Validation errors must clear immediately when user enters valid data
4. **Vacation filtering**: REJEITADA and CANCELADA statuses must be excluded from lists by default
5. **Payment detail view**: "Ver" button must open payment detail dialog with employee info
6. **Period reopen motive**: Textarea must accept and preserve user input

---

### Task 1: Fix Debit/Credit Fields in LinhasEditor - Allow Clearing Values and Remove Regex Issues

**Files:**
- Modify: `src/renderer/src/components/erp/LinhasEditor.tsx:60-170`

**Interfaces:**
- Consumes: `parseCurrencyInput`, `formatCurrencyInput` from `currency.ts`
- Produces: Fixed `CampoValor` component that handles empty values correctly

- [ ] **Step 1: Write failing test for CampoValor clearing behavior**

```typescript
// Test that CampoValor allows empty string and clears properly
test('CampoValor allows user to clear value completely', () => {
  render(<CampoValor value="100" onValueChange={fn} onFieldBlur={fn} />);
  // Simulate user clearing the field
  // Expect onValueChange called with ''
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- LinhasEditor.test.tsx`
Expected: FAIL

- [ ] **Step 3: Fix CampoValor component**

Key changes in `LinhasEditor.tsx`:
- Modify `parseValor` to return `''` for empty/whitespace input (already does)
- Fix `formatarMoeda` to return `''` instead of `'0,00'` when value is empty/zero
- Ensure `CampoValor` initial state handles empty values correctly
- Remove any regex that prevents deletion

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- LinhasEditor.test.tsx`
Expected: PASS

- [ ] **Step 5: Test manually in browser**

Open accounting entry editor, add line, verify can type/delete in Debit/Credit

- [ ] **Step 6: Commit**

```bash
git add src/renderer/src/components/erp/LinhasEditor.tsx
git commit -m "fix: allow clearing debit/credit values in accounting entry lines"
```

---

### Task 2: Fix SearchSelect Scroll Issue in Portal Mode

**Files:**
- Modify: `src/renderer/src/components/ui/SearchSelect.tsx:135-145, 342-395`

**Interfaces:**
- Consumes: `portal` prop, `listRef`
- Produces: Fixed scroll behavior for dropdown in portal mode

- [ ] **Step 1: Identify root cause**

The `stopPropagation` on wheel/touchmove (lines 135-145) prevents scrolling when the dropdown is in a portal because the events don't reach the list element properly.

- [ ] **Step 2: Fix scroll event handling**

Modify the event listeners to allow scrolling within the dropdown while still preventing document-level scroll blocking:
- Only stopPropagation for events that originate outside the dropdown
- Or use a different approach: check if target is inside listRef before stopping

- [ ] **Step 3: Test in multiple contexts**

Test SearchSelect in:
- LinhasEditor (table with portal=true)
- RegraContabilizacaoManager (table with portal=true)
- FechoPeriodoManager (toolbar without portal)
- RhFeriasManager (dialog without portal)

- [ ] **Step 4: Commit**

```bash
git add src/renderer/src/components/ui/SearchSelect.tsx
git commit -m "fix: SearchSelect scroll in portal mode"
```

---

### Task 3: Fix Validation Alerts Persistence in LinhasEditor

**Files:**
- Modify: `src/renderer/src/components/erp/LinhasEditor.tsx:250-290`

**Interfaces:**
- Consumes: `clearErrors`, `trigger` from react-hook-form
- Produces: Immediate error clearing when user types valid values

- [ ] **Step 1: Analyze current onValorChange/onValorBlur logic**

Current code clears errors on change but re-triggers validation on blur if both debit and credit > 0.

- [ ] **Step 2: Fix alert clearing behavior**

Modify `onValorChange` to clear errors immediately when user starts typing.
Modify `onValorBlur` to only validate when form is submitted or both fields have values.

- [ ] **Step 3: Test behavior**

- Enter invalid value → alert appears
- Correct value → alert disappears immediately
- Leave field empty → no alert unless submitted

- [ ] **Step 4: Commit**

```bash
git add src/renderer/src/components/erp/LinhasEditor.tsx
git commit -m "fix: clear debit/credit validation alerts immediately on correction"
```

---

### Task 4: Enable Validate and Save Draft in LancamentoContabilEditor

**Files:**
- Modify: `src/renderer/src/components/erp/LancamentoContabilEditor.tsx:185-247`
- Check: `src/main/validators/lancamento-contabil.validator.ts`

**Interfaces:**
- Consumes: `contabilidadeApi.validarLancamento`, `contabilidadeApi.criarLancamento`, `contabilidadeApi.atualizarLancamento`
- Produces: Working "Guardar rascunho" and "Validar" buttons

- [ ] **Step 1: Check backend validator**

Review `lancamento-contabil.validator.ts` for any validation preventing save/validate.

- [ ] **Step 2: Fix frontend button enabling logic**

In `LancamentoContabilEditor.tsx`, the `botoesBloqueados` condition (line 252-253) requires `fields.length < 1`. Check if this is correct.

- [ ] **Step 3: Verify API calls work**

Test creating a draft, saving it, then validating it.

- [ ] **Step 4: Commit**

```bash
git add src/renderer/src/components/erp/LancamentoContabilEditor.tsx
git commit -m "fix: enable validate and save draft for accounting entries"
```

---

### Task 5: Fix Period Reopen Motive Textarea in FechoPeriodoManager

**Files:**
- Modify: `src/renderer/src/components/erp/FechoPeriodoManager.tsx:411-422`

**Interfaces:**
- Consumes: `motivo` state, `setMotivo`
- Produces: Working textarea for reopen motive

- [ ] **Step 1: Test current behavior**

The textarea at line 413-421 should work. Verify if there's an issue with controlled input.

- [ ] **Step 2: Fix if needed**

Ensure `onChange` properly updates state and textarea isn't disabled.

- [ ] **Step 3: Commit**

```bash
git add src/renderer/src/components/erp/FechoPeriodoManager.tsx
git commit -m "fix: allow writing motive in reopen period form"
```

---

### Task 6: Fix SearchSelect Scroll for Account Keys in RegraContabilizacaoManager

**Files:**
- Modify: `src/renderer/src/components/erp/RegraContabilizacaoManager.tsx:688-702`

**Interfaces:**
- Consumes: `SearchSelect` with `portal=true`
- Produces: Scrollable dropdown for CHAVES_CONTA

- [ ] **Step 1: Verify issue**

The SearchSelect at lines 688-702 uses `portal=true`. This should be fixed by Task 2.

- [ ] **Step 2: Add Portuguese labels to CHAVES_CONTA**

The CHAVES_CONTA array (lines 47-68) already has Portuguese labels. Verify they display correctly.

- [ ] **Step 3: Commit**

```bash
git add src/renderer/src/components/erp/RegraContabilizacaoManager.tsx
git commit -m "fix: account keys show Portuguese names and scroll works"
```

---

### Task 7: Remove Example Lines in New Accounting Entries

**Files:**
- Modify: `src/renderer/src/components/erp/LinhasEditor.tsx:207-211`

**Interfaces:**
- Consumes: `fields` array from react-hook-form
- Produces: Empty state without example lines

- [ ] **Step 1: Verify current behavior**

The message "Adicione pelo menos uma linha" appears when `fields.length === 0`. This is correct - no example lines are shown.

- [ ] **Step 2: Check LancamentoContabilEditor initial values**

In `LancamentoContabilEditor.tsx` lines 36-45, `criarValoresVazios` returns `linhas: []`. This is correct.

- [ ] **Step 3: Verify no seed data is added**

Check that when creating new entry, no default lines are appended.

- [ ] **Step 4: Commit if changes needed**

```bash
git add src/renderer/src/components/erp/LancamentoContabilEditor.tsx
git commit -m "fix: remove example lines from new accounting entries"
```

---

### Task 8: Fix Vacation Days Field - Integer Only, Positive, No Commas

**Files:**
- Modify: `src/renderer/src/components/erp/rh/RhFeriasManager.tsx:497-508`

**Interfaces:**
- Consumes: `Input` component, Zod schema validation
- Produces: Input that only accepts positive integers

- [ ] **Step 1: Fix Input component for days field**

Change `type="number"` to use `step="1"` and `min="1"` (already done at line 504).
Add `inputMode="numeric"` and pattern to prevent decimal/comma entry.

- [ ] **Step 2: Add client-side formatting**

Prevent typing non-integer characters in the input.

- [ ] **Step 3: Test**

Verify user cannot enter decimals, commas, or negative numbers.

- [ ] **Step 4: Commit**

```bash
git add src/renderer/src/components/erp/rh/RhFeriasManager.tsx
git commit -m "fix: vacation days field accepts only positive integers"
```

---

### Task 9: Hide Rejected/Cancelled Vacations from List

**Files:**
- Modify: `src/renderer/src/components/erp/rh/RhFeriasManager.tsx:114-117, 149-161`

**Interfaces:**
- Consumes: `filtrosMarcacoes` state, API filter parameters
- Produces: Default filter excluding REJEITADA and CANCELADA

- [ ] **Step 1: Update default filters**

Change initial `filtrosMarcacoes` to exclude REJEITADA and CANCELADA by default.

- [ ] **Step 2: Update filter UI**

Modify the estado Select to not show REJEITADA/CANCELADA options, or add a "show all" option.

- [ ] **Step 3: Update API call**

Ensure the filter is passed to the backend correctly.

- [ ] **Step 4: Commit**

```bash
git add src/renderer/src/components/erp/rh/RhFeriasManager.tsx
git commit -m "fix: hide rejected/cancelled vacations from list by default"
```

---

### Task 10: Fix Cash Register (SessaoCaixaManager) Issues and Add View/Hide Toggle

**Files:**
- Modify: `src/renderer/src/components/erp/SessaoCaixaManager.tsx`

**Interfaces:**
- Consumes: Existing toggle at line 212-221
- Produces: Fixed errors and working view/hide toggle

- [ ] **Step 1: Review for errors**

Check for any console errors or TypeScript issues in the component.

- [ ] **Step 2: Verify toggle works**

The toggle at lines 212-221 already exists. Test it works correctly.

- [ ] **Step 3: Fix any issues found**

- [ ] **Step 4: Commit**

```bash
git add src/renderer/src/components/erp/SessaoCaixaManager.tsx
git commit -m "fix: cash register issues and verify view/hide toggle"
```

---

### Task 11: Fix Payment Detail View in RhPagamentosManager

**Files:**
- Modify: `src/renderer/src/components/erp/rh/RhPagamentosManager.tsx:691-723`

**Interfaces:**
- Consumes: `detalhePagamento` state, `abrirDocumentoPagamento`
- Produces: Working "Ver" button showing employee payment details

- [ ] **Step 1: Test "Ver" button**

The button at line 594-596 calls `setDetalhePagamento(p)` and `setDetalhePagamentoAberto(true)`. Verify the dialog opens with correct data.

- [ ] **Step 2: Fix if dialog doesn't show employee info**

The dialog at lines 691-723 should show funcionario info. Verify `detalhePagamento.funcionario` is populated.

- [ ] **Step 3: Commit**

```bash
git add src/renderer/src/components/erp/rh/RhPagamentosManager.tsx
git commit -m "fix: payment detail view shows employee information"
```

---

### Task 12: Run Tests and Final Verification

**Files:**
- Run: All unit tests and E2E tests

**Interfaces:**
- Consumes: All modified components
- Produces: Verified working system

- [ ] **Step 1: Run unit tests**

```bash
npm test
```

- [ ] **Step 2: Run E2E tests if available**

```bash
npm run test:e2e
```

- [ ] **Step 3: Manual verification of all fixes**

Test each issue from update-v3.md manually in the running application.

- [ ] **Step 4: Final commit**

```bash
git add -A
git commit -m "chore: complete all update-v3 fixes"
```