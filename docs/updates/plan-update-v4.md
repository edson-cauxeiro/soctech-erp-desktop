# Plano de Implementação — Update v4 (Módulo RH)

> Baseado em: `docs/updates/update-v4.md`  
> Estado: pronto para execução incremental  
> Regra: seguir padrões já existentes no projeto (Shell/Ribbon RH, managers em `src/renderer/src/components/erp/rh/*`, `FormDialog`/`FormPrimitives`/`SearchSelect`, `rh.api.ts`, handlers `rhHandler` + Zod, services Prisma, tipos em `src/renderer/src/@types/electron.d.ts`, auditoria e isolamento por `empresaId`).

## 1. Objetivo

Aplicar as alterações do update v4 no módulo de Recursos Humanos: dashboard geral, reorganização de menus/páginas, evolução da ficha de funcionário, melhorias em ausências e criação dos novos submódulos (Saúde e Segurança, Tarefas, Declarações, Património, Formação/Missões, Processos, Recrutamento), com testes e commits.

## 2. Mapa do código (padrões a seguir)

- Navegação/página RH: `src/renderer/src/pages/rh.tsx` (tabs + ribbon + wrappers).
- UI RH: `src/renderer/src/components/erp/rh/Rh*Manager.tsx`, `RhFuncionarioFicha.tsx`.
- Primitivos/formulários: `src/renderer/src/components/erp/FormPrimitives.tsx` (`CurrencyField`, `FormDialog`, etc.).
- API renderer: `src/renderer/src/api/rh.api.ts`.
- Tipos IPC/DTO: `src/renderer/src/@types/electron.d.ts`.
- Router IPC: `src/main/routers/rh.router.ts` (`rhHandler`, Zod, permissões).
- Validators: `src/main/validators/rh.validator.ts`.
- Services: `src/main/services/rh-*.service.ts` (Prisma + audit + `exigirEmpresa`).
- Schema BD: `prisma/schema.prisma`.
- Permissões: `src/main/constants/rh-permissions.constants.ts` + `src/renderer/src/config/rh-permissions.ts`.
- Testes: unitários `*.test.ts` (Vitest) e E2E `tests/e2e/rh-*.e2e.mts` (Playwright).

## 3. Assunções (defaults de implementação)

Estas assunções serão aplicadas para destravar a implementação; podem ser ajustadas depois.

1. **Dashboard Geral**
   - “Formulários por departamentos” = quantidade de funcionários (total/ativos) por departamento.
   - “Contratos/BI que vão expirar” = itens com vencimento nos próximos **30 dias** (configurável em constante). Contratos: `dataFim` de contratos ativos. BI: documentos do tipo BI com `dataValidade` definida.
   - “Taxa de absentismo” = `(dias de ausências aprovadas no período / (funcionários ativos * dias úteis de referência do período)) * 100` (período padrão: mês atual; mostrar fórmula/valor de forma clara).
   - “Acidentes de trabalho” = total de sinistralidades registadas (e destaque do período atual).
2. **BI com validade**: adicionar `dataValidade` (opcional) em `RhFuncionarioDocumento` para suportar alerta de expiração sem quebrar dados existentes.
3. **Experiência profissional / dados académicos**: modelados como registos estruturados na ficha (CRUD), não texto livre único.
4. **Contacto de emergência do dependente**: campo `contactoEmergencia` (string, opcional) no dependente.
5. **Input-file (documentos/justificativos)**: UI usa seletor de ficheiro; no desktop o caminho é obtido via diálogo IPC (padrão `dialog.showOpenDialog`) e gravado como caminho. Mantém compatibilidade com registos existentes.
6. **Novos módulos (MVP funcional)**
   - Saúde e Segurança: CRUD de sinistralidades (data, tipo, descrição, funcionário/departamento, gravidade, estado).
   - Tarefas: tarefas por departamento + atribuição/execução por colaborador (realizada/não realizada, motivo/descrição) e resumo para avaliação/desempenho.
   - Declarações: emissão de documento imprimível (padrão print existente) para os 5 tipos pedidos, com dados do funcionário/empresa.
   - Património: CRUD de ativos e atribuição a departamento/funcionário.
   - Formação/Missões: duas abas; CRUD básico em cada.
   - Processos: registo de processos disciplinares/advertências/sansões.
   - Recrutamento: gestão básica de vagas/candidaturas (MVP).
7. **Remoções de menu**: “Capital Humano” e “Obrigações Declarativas” saem do menu RH (código/rotas internas removidas do ribbon; componentes legados só removidos se não forem referenciados).

## 4. Fases de execução

### Fase A — Modelo de dados e contratos (base)
- [ ] Prisma: estender `RhFuncionarioDocumento` (`dataValidade`), `RhDependente` (`contactoEmergencia`), `RhAusencia` (`motivo`) e criar modelos MVP:
  - `RhFuncionarioFormacaoAcademica`, `RhFuncionarioExperienciaProfissional`
  - `RhSinistralidade`
  - `RhTarefa`, `RhTarefaExecucao` (ou equivalente)
  - `RhPatrimonio`, `RhPatrimonioAtribuicao`
  - `RhFormacao`, `RhMissao`
  - `RhProcessoDisciplinar`
  - `RhRecrutamentoVaga`, `RhRecrutamentoCandidato` (MVP)
  - (Declarações) `RhDeclaracaoEmitida` para histórico, se necessário para auditoria/listagem
- [ ] Criar migration Prisma e gerar client.
- [ ] Atualizar tipos DTO/input em `src/renderer/src/@types/electron.d.ts`.
- [ ] Atualizar validators Zod em `src/main/validators/rh.validator.ts`.
- [ ] Atualizar permissões (main + renderer config) para novos submódulos.
- [ ] Atualizar `rh.api.ts` (namespaces/métodos novos).

**Critério:** build/typecheck do domínio RH compila; contratos IPC coerentes.

### Fase B — Backend (services + router)
- [ ] `rh-funcionario.service.ts`: incluir formação/experiência no detalhe e CRUD; suportar contacto de emergência; suportar `dataValidade` do documento.
- [ ] `rh-ausencias.service.ts`: gravar/ler `motivo` e `justificativoPath`.
- [ ] Novo `rh-dashboard.service.ts`: agregados do dashboard Geral (cards, expirados, por departamento, absentismo, acidentes).
- [ ] Canal IPC para seleção de ficheiro (genérico RH) para documento/justificativo.
- [ ] Novos services MVP: sinistralidades, tarefas, declarações, património, formação/missões, processos, recrutamento.
- [ ] `rh.router.ts`: registar canais `rh:dashboard:*` e novos `rh:*` com permissões/validação.
- [ ] Declarações: serviço de montagem de dados + documento imprimível (reaproveitar padrão de print/PDF).

**Critério:** handlers validam input, respeitam `empresaId`, auditam escritas e retornam DTOs tipados.

### Fase C — Frontend (UI/UX RH)
- [ ] `src/renderer/src/pages/rh.tsx`:
  - tornar **Geral** o dashboard real (não placeholder);
  - unir **Independentes + Atividades** numa única página com abas;
  - remover **Capital Humano** e **Obrigações Declarativas**;
  - adicionar menus: Saúde e Segurança, Tarefas, Declarações, Património, Formação/Missões, Processos, Recrutamento.
- [ ] Criar `RhGeralDashboard.tsx` (cards KPI + alertas + tabela por departamento), seguindo padrão visual dos cards/tabelas existentes.
- [ ] `RhFuncionarioFicha.tsx`:
  - mostrar **tempo de trabalho** (data atual - data de admissão);
  - secções/abas para **Experiência profissional** e **Dados académicos** (CRUD);
  - dependente com **contacto de emergência**;
  - documento: campo ficheiro tipo input-file (seleção) + nome/caminho exibido;
  - novo contrato: salário base com **formatação de moeda** (`CurrencyField`/padrão AOA).
- [ ] `RhAusenciasManager.tsx`: adicionar **justificativo (input-file)** e **motivo/descrição**; exibir estado do justificativo na lista.
- [ ] Novos componentes manager (MVP): `RhSaudeSegurancaManager.tsx`, `RhTarefasManager.tsx`, `RhDeclaracoesManager.tsx`, `RhPatrimonioManager.tsx`, `RhFormacaoMissoesManager.tsx`, `RhProcessosManager.tsx`, `RhRecrutamentoManager.tsx`.
- [ ] Estados de loading/erro/empty consistentes; toasts e confirmação de ações destrutivas.

**Critério:** navegação conforme spec; fluxos principais utilizáveis; sem regressão visual gritante.

### Fase D — Testes, validação e commits
- [ ] Unitários (Vitest): validators novos, dashboard/absentismo/expiração, regras de ausência/documento/tarefas/sinistralidades.
- [ ] E2E (Playwright): atualizar/criar specs RH para cobrir fluxos alterados (dashboard, ficha funcionário com novos campos, ausência com justificativo/motivo, unificação independentes/atividades, smoke dos novos módulos).
- [ ] Validação técnica: `npm run test` (ou focado), `npm run typecheck`/build conforme scripts do projeto.
- [ ] Commits pequenos por fase/área (sem arquivos não relacionados). Mensagens claras.

**Critério:** testes relevantes passam; alterações commitadas.

## 5. Riscos / cuidados

- Migração Prisma em BD existente: campos novos devem ser opcionais/compatíveis.
- Não quebrar contratos IPC existentes usados por ecrãs atuais.
- `Capital Humano`/`Obrigações Declarativas`: confirmar ausência de dependências antes de apagar ficheiros.
- Upload de ficheiro no Electron: garantir que o caminho selecionado é válido no ambiente desktop; não assumir browser puro.
- Cálculo de absentismo depende de convenção de dias úteis; deixar fórmula explícita no código/tooltip.
- Escopo grande (7 novos módulos): priorizar MVP funcional conforme spec e iterar.

## 6. Ordem de implementação recomendada

1. Fase A (schema + tipos + validators + permissões + api)
2. Ajustes solicitados em ecrãs existentes (Geral dashboard, ficha funcionário, ausências, unificação independentes/atividades, remoções de menu)
3. Módulos novos (Saúde e Segurança, Processos, Património, Formação/Missões, Tarefas, Declarações, Recrutamento)
4. Testes + correções + commits

## 7. Checklist de aceitação (spec)

- [ ] Geral mostra dashboard com: total funcionários, ativos/inativos, masculinos/femininos, contratos e BI a vencer, formulários por departamentos, acidentes de trabalho, taxa de absentismo.
- [ ] Independentes e Atividades numa única página com abas.
- [ ] Capital Humano e Obrigações Declarativas removidos.
- [ ] Ficha funcionário: experiência profissional, dados académicos, tempo de trabalho; dependente com contacto de emergência; documento com input-file; salário base do contrato formatado por moeda.
- [ ] Ausências: input-file para justificativo + campo de motivo/descrição.
- [ ] Novas páginas: Saúde e Segurança, Tarefas, Declarações, Património, Formação/Missões, Processos, Recrutamento.
- [ ] Testes unitários/e2e das funcionalidades adicionadas e commits realizados.
