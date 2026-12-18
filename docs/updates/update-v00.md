# Update v00 — Análise de conformidade (Decreto Presidencial n.º 71/25, arts. 1.º–22.º)

**Data da análise:** 2026-12-18  
**Base legal:** `docs/updates/DECRETO-71-25.md` (Decreto Presidencial n.º 71/25, de 20 de Março)  
**Âmbito:** auditoria documental/técnica estática do repositório (sem alteração de código, sem execução de testes destrutivos, sem transmissão à AGT).  
**Estado:** NÃO IMPLEMENTA alterações; documento de diagnóstico e plano.

---

## 1. Resumo executivo

O ERP (Electron + React + TypeScript + Prisma/PostgreSQL, desktop/offline-first — `package.json`, `PRODUCT.md`, `prisma/schema.prisma`) já possui uma base útil para facturação: numeração sequencial por série/tipo, documentos de venda/recibo com snapshot fiscal, anulação com motivo (sem delete físico), controlo de imputações de recibos, QR AGT no modelo de impressão, módulo SAF-T com validação/hash, auditoria append-only com hash de integridade, RBAC e registo de submissões AGT como cadeia de custódia.

**Conclusão objetiva:** o sistema **não está pronto para ser declarado conforme** com os arts. 1.º–22.º do Decreto 71/25. Existem lacunas críticas/altas sobretudo em: assinatura/hash AGT efetivamente gerado e persistido no momento da emissão; requisitos formais de impressão (original/2.ª via, menções obrigatórias completas); facturação eletrónica/tempo real/contingência (arts. 16.º–18.º); bloqueio por falha de comunicação; cobertura documental (talão, factura global, aviso de cobrança, auto-facturação, adiantamento como fluxo próprio); evidência de validação AGT do software; backup/recuperação verificável; e trilha de auditoria aplicada de forma consistente aos fluxos de venda/recibo.

**Dependências externas (não verificáveis por código):** validação/certificação do software pela AGT; especificação técnica oficial AGT (campos/ordem da assinatura, ATCUD, formato de transmissão); credenciais/ambiente/plataforma AGT; enquadramento fiscal real do contribuinte; parecer jurídico para casos ambíguos.

---

## 2. Metodologia e evidências

- Inspeção de: `prisma/schema.prisma` (modelos EmpresaConfig, SerieDocumento, FaturaVenda, LinhaFaturaVenda, ReciboVenda, ImputacaoRecibo, ProformaVenda, GuiaEntrega, AuditLog, SubmissaoAgt, etc.), `src/main/services/vendas.service.ts`, `recibo.service.ts`, `documento-numero.service.ts`, `documento-calculos.ts` (referenciado), `fiscal/fiscal-agt.service.ts`, `saft/*`, `audit.service.ts`, `relatorio-pdf.service.ts`, `utils/agt-qr.ts`, `controllers/vendas.controller.ts`, `controllers/fiscal.controller.ts`, `validators/vendas.validator.ts`, routers/controllers de impressão.
- Pesquisa por padrões: `hashAssinatura/atcud`, `contingenc/offline`, `Original/2.ª via`, `backup/restore`, `auto-facturação/talão/factura global`.
- **Limitações:** não foi executada a aplicação, não foram corridos testes, não foi validada a BD real/migrations em runtime, não foi confirmada integração AGT real. Itens dependentes destes pontos ficam como **NÃO VERIFICÁVEL**.

---

## 3. Inventário técnico (síntese)

| Área | Evidência | Observação |
|---|---|---|
| Stack | `package.json` | Electron 39, React 19, TS 5.9, Prisma 7, PostgreSQL (`pg`), Zod, pdfkit/qrcode/xmlbuilder/exceljs. |
| Domínio fiscal/vendas | `schema.prisma` | `FaturaVenda` (FT/FR/NC/ND), `ReciboVenda`, `ImputacaoRecibo`, `ProformaVenda`, `GuiaEntrega`, `SerieDocumento`, `EmpresaConfig`, `AuditLog`, `SubmissaoAgt`. |
| Numeração | `documento-numero.service.ts` | Reserva atómica por `updateMany` + incremento `ultimoLancamento`; prefixo por tipo; formato `TIPO SERIE/0000`. |
| Emissão venda | `vendas.service.ts` | Valida empresa/cliente/origem/stock; calcula totais; cria fatura e linhas em transação; cria movimento tesouraria para FR; integra contabilidade pós-commit. |
| Anulação venda | `vendas.service.ts` | Bloqueia se já anulada ou com imputações; marca `anulado` + motivo + data; não apaga; estorna contabilidade pós-commit. |
| Recibos | `recibo.service.ts` | Exige conta bancária ativa; exige sessão de caixa para numerário/multicaixa em caixa; valida imputações/saldo; cria movimento tesouraria; reconcilia estado da fatura. |
| AGT/QR | `utils/agt-qr.ts`, `vendas.service.ts#getDocumentoImprimivel` | QR gerado só quando `empresa.pais === 'AO'` e NIF+número existem; payload URL de consulta AGT. |
| Fiscal AGT (local) | `services/fiscal/fiscal-agt.service.ts` | Validação de conformidade, cálculo de assinatura (Base64 SHA-256), validação NIF AO/PT, registo/listagem submissões; **não submete**. |
| SAF-T | `services/saft/*` | Geração XML, hash body/header/ficheiro, validação estrutural, gravação em `userData/fiscal` (controller). |
| Auditoria | `audit.service.ts`, `fiscal.controller.ts` | Append-only, SHA-256 por registo, sanitização; fiscal controller regista ações SAF-T/AGT; vendas/recibos não registam auditoria no serviço/controller. |
| Backup | pesquisa `backup/restore` | **Não encontrado** serviço/controlador/rota de backup/restore dedicado. |
| Impressão | `vendas.service.ts#getDocumentoImprimivel`, `relatorio-pdf.service.ts` | Modelo de impressão existe; PDF via HTML+`printToPDF`. Não há marcação "Original/2.ª via" no fluxo de fatura. |

---

## 4. Matriz de conformidade (arts. 1.º–22.º) — síntese

Legenda: **C**=Conforme, **PC**=Parcialmente conforme, **NC**=Não conforme, **NI**=Não implementado, **NA**=Não aplicável ao âmbito atual (com justificação), **NV**=Não verificável.

| Artigo | Requisito (síntese) | Estado | Evidência / lacuna principal |
|---|---|---:|---|
| 1.º | Objeto: emissão/rectificação/anulação/conservação/arquivo | PC | Emissão FT/FR/NC/ND, anulação com motivo, arquivo em BD/SAF-T; faltam fluxos/documentos e prova de conservação legal completa. |
| 2.º | Âmbito: identificação fiscal/atividade/estabelecimento/operações nacionais | PC | `EmpresaConfig` tem NIF, endereço, país, regime, CAE; falta modelar estabelecimento/âmbito territorial e regras por regime de forma explícita. |
| 3.º | Definições/tipos de documento | PC | FT/FR/NC/ND/FP/GR/RC existem; **faltam** talão de venda/prestação, aviso de cobrança, factura global, factura de adiantamento (tipo próprio), auto-facturação, factura electrónica com atributos AGT completos. |
| 4.º | Emissão de facturas por operações | PC | Emissão de FT/FR/NC/ND; falta cobertura explícita para adiantamentos/pagamentos antecipados como factura de adiantamento, repasse de despesas com menção obrigatória, vales finalidade múltipla, casos societários específicos. |
| 5.º | Dispensa de factura / talão | NI | Não existe tipo "talão de venda/prestação" com campos mínimos legais; sem controlo de condições cumulativas de dispensa. |
| 6.º | Recibos (total/parcial, origem, meios, retenções) | PC | `ReciboVenda` + `ImputacaoRecibo`, valida saldo/cliente/estado; cria movimento tesouraria; impede imputação indevida. Falta referência documental mais rica (ex.: múltiplos tipos origem/aviso cobrança), comprovativo vs recibo bancário tratado explicitamente, campos de retenção/IVA no recibo conforme detalhe legal. |
| 7.º | Processamento: validação AGT, sequencial, não eliminar, triplicado/Original/2.ª via, contingência | PC/NC | Sequencial e sem delete físico: OK. **Sem** prova de validação AGT. **Sem** marca "Original/2.ª via" na impressão. **Sem** procedimento de contingência formal. |
| 8.º | Prazo emissão, factura global, NC para anulação/rectificação, referência e prova ao adquirente | PC | NC exige fatura origem e motivo; anulação marca estado/motivo/data. Falta controlo de prazo (5 dias úteis) e factura global mensal; falta fluxo de comunicação/prova de conhecimento ao adquirente; regularização de adiantamento não modelada. |
| 9.º | Emissão via Portal do Contribuinte | NA/NV | Sem integração Portal AGT. Produto é ERP desktop; tratar como dependência externa/fora do âmbito atual, salvo requisito de interoperabilidade futura. |
| 10.º | Requisitos obrigatórios das facturas/documentos | PC | Snapshots de cliente/empresa/linhas, NIF/endereço, série/número/data, quantidades/preços/IVA/motivo isenção, totais. Faltam: valor por extenso (quando exigido), hora/local disponibilização, data pagamento antecipado dedicada, identificação do software validado AGT no documento, ATCUD/hash preenchidos na emissão, nº certificação/validação, identificação gráfica/tipografia quando aplicável, regras específicas por tipo (factura genérica/global/aviso cobrança). |
| 11.º | Auto-facturação | NI | Sem modelo/fluxo de auto-facturação. |
| 12.º | Requisitos de auto-facturação | NI/NA | Depende do art. 11.º; não implementado. |
| 13.º | Limites da auto-facturação | NI/NA | Sem cálculo/controlo de limites 20%/40%. |
| 14.º | Retenção na fonte (auto-facturação) | PC/NI | Existem campos de retenção (`retencaoFonte`) em cliente/fornecedor/recibo, mas sem regras completas de auto-facturação/retenção por regime/cálculo fiscal comprovado. |
| 15.º | Dever de reporte | NI | Sem deteção de limiar Kz 25.000.000, sem recolha/exportação/transmissão do reporte. |
| 16.º | Sujeição à facturação electrónica | PC/NV | Há conceitos de ficheiro fiscal/AGT e campos (`atcud`, `hashAssinatura`), mas não há emissão eletrónica AGT em tempo real nem prova de adesão/obrigatoriedade por fase. PDF/QR não equivale a facturação eletrónica AGT. |
| 17.º | Regras de emissão electrónica (tempo real, software validado, bloqueio 60 dias) | NI/NC | `FiscalAgtService` declara explicitamente que não submete. Sem transmissão tempo real, sem controlo de falha de comunicação > 60 dias com bloqueio. |
| 18.º | Contingência | NI | Sem modo offline/contingência formal, sem menção "emitido em contingência, pendente de autorização", sem fila de documentos pendentes de submissão/reconciliação anti-duplicação. |
| 19.º | Autenticidade, integridade, legibilidade | PC | Audit log com hash, SAF-T com hashes, QR; dados persistidos em BD. Falta assinatura AGT efetiva por documento no fluxo de emissão, proteção/WORM equivalente, política de legibilidade/arquivo por período legal. |
| 20.º | Requisitos do processamento eletrónico | PC | Validação estrutural SAF-T antes de gravar; registo de submissões. Falta transmissão real, registo de rejeições/reenvios reais AGT, coerência garantida com payload AGT oficial. |
| 21.º | Manifestação do destinatário | NI | Sem mecanismo de tomada de conhecimento eletrónica para anulação/rectificação; sem evidência armazenada (data/identidade/prova). |
| 22.º | Integridade, acessos, backups, documentação, histórico, comunicação produtor | PC | RBAC/permissões, audit log, migrations versionadas, `SubmissaoAgt`. Falta: backup/restore testado, bloqueio por comprometimento de integridade, documentação técnica completa (dicionário/modelo/ciclos/controlo), acesso AGT, exportação cópia exata controlada, comunicação produtor (clientes/software ativo/blocos). |

---

## 5. Lacunas prioritárias (com evidência)

### Crítico
1. **Assinatura/ATCUD AGT não gerados nem persistidos na emissão.** `FaturaVenda` tem `atcud/hashAssinatura` (`schema.prisma`), mas `emitirFatura()` grava `data.atcud ?? null` e não calcula hash (`vendas.service.ts` ~314). `FiscalAgtService.calcularAssinatura()` existe mas não é usado na emissão; serviço indica necessidade de validar ordem/campos contra especificação AGT (`fiscal-agt.service.ts`).
2. **Sem transmissão/facturação eletrónica AGT e sem contingência.** `fiscal-agt.service.ts` afirma "não submete nada"; não há fila, reenvio, estado de comunicação, bloqueio por >60 dias (art. 17.º/18.º).
3. **Sem mecanismo de backup/restore verificável.** Não existe serviço/rota de backup (pesquisa `backup/restore`). Art. 22.º exige cópias de segurança acessíveis, íntegras e recuperáveis.
4. **Validação/certificação AGT do software não comprovada.** Sem evidência documental/técnica no repositório; campo/menção de software validado não é preenchido nos documentos.

### Alto
5. **Impressão sem "Original / 2.ª via" e sem regras de reimpressão controladas.** Não encontrado em `src/main`/`src/renderer` (`grep`). Art. 7.º/requisitos formais.
6. **Auditoria não aplicada aos fluxos de venda/recibo.** `vendas.service.ts` e `recibo.service.ts` não chamam `auditService.registar()`; `vendas.controller.ts` também não. Fiscal controller regista SAF-T/AGT.
7. **Cobertura documental incompleta.** Faltam talão (art. 5.º), aviso de cobrança, factura global, factura de adiantamento tipo próprio, auto-facturação (arts. 3.º/4.º/11.º–14.º).
8. **Regras de prazo/rectificação/manifestação do destinatário ausentes.** Sem controlo 5 dias úteis/factura global mensal (art. 8.º), sem prova de conhecimento do adquirente (arts. 8.º/21.º).
9. **Dados obrigatórios de documento incompletos/condicionais.** Falta valor por extenso (quando exigido), hora/local disponibilização, dados de pagamento antecipado, identificação gráfica/tipografia quando aplicável, nº certificação/validação AGT, menções específicas por tipo.

### Médio
10. **Numeração por série: formato e unicidade precisam alinhamento fino AGT.** `documento-numero.service.ts` gera `FT SERIE/0001` (sequencial por tipo/série) — bom ponto de partida; confirmar formato exigido AGT (incluindo série/ano/ATCUD) e regras de reinício por série/ano.
11. **QR AGT apenas URL de consulta.** `agt-qr.ts` usa endpoint de consulta; confirmar conteúdo exigido pela AGT para QR/código de verificação.
12. **Retenção na fonte/modelos fiscais parciais.** Campos existem, mas sem motor fiscal comprovado por regime/operação.
13. **Documentação técnica para auditoria AGT insuficiente.** README/PRODUCT existem, mas falta pacote técnico (dicionário de dados, ciclos, controlos, modelo de dados, versões, operações).

### Baixo
14. **NIF/validações fiscais precisam de cobertura por país/regime.** `fiscal-agt.service.ts` valida AO/PT; emissão de venda não valida NIF com regra fiscal contextual.
15. **Melhorar observabilidade de reconciliação fiscal/contabilística.** Existem integrações pós-commit; falta painel de pendências/reenvios/erros fiscais orientado a AGT.

---

## 6. Melhorias e novas implementações recomendadas (sem quebrar o existente)

### Fase 0 — Segurança de mudança (pré-requisito)
- Criar testes de regressão (unit/integration) para emissão/anulação/numeração/recibos/SAF-T antes de tocar fluxos fiscais.
- Não alterar schema sem migration compatível e backfill; não renomear campos fiscais existentes.
- Usar feature flags por capacidade (AGT assinatura, contingência, novos tipos doc).

### Fase 1 — Integridade documental (crítica)
- Implementar serviço único de **assinatura AGT por documento** no ponto de emissão (transação): calcular, persistir `hashAssinatura`/`atcud`/metadados de versão de chave/software; impedir emissão sem campos obrigatórios.
- Tornar explícita a política de imutabilidade: proibir update de campos fiscais após emissão (camada serviço + testes DB/trigger opcional avaliado).
- Adicionar auditoria (`auditService.registar`) em: emissão fatura, anulação fatura, emissão recibo, anulação recibo, reimpressão, exportações.
- Marcar reimpressões: `Original` na 1.ª emissão/impressão; `2.ª via` nas seguintes (com registo de evento).

### Fase 2 — Requisitos obrigatórios dos documentos (art. 10.º)
- Rever template de impressão A4: acrescentar campos exigidos por tipo (hora/local disponibilização, pagamento antecipado, valor por extenso quando aplicável, identificação software validado/certificação AGT, menção de isenção por linha/totais, dados gráfica quando aplicável).
- Validar pré-emissão: NIF, moradas, datas, motivo isenção, moeda, série ativa, cliente identificado quando exigido.
- Introduzir tipos/documentos em falta de forma incremental: **talão de venda/prestação** (art. 5.º), **factura de adiantamento** e regularização por NC, **factura global** mensal com referências a documentos de suporte, **aviso de cobrança** (se aplicável).

### Fase 3 — Contingência e comunicação (arts. 16.º–18.º/20.º)
- Modelar estado de comunicação AGT por documento (`pendente`, `enviado`, `aceite`, `rejeitado`, `contingencia`), com retries idempotentes.
- Modo contingência: permitir emissão local quando indisponível, marcar documento "emitido em contingência, pendente de autorização", fila local, reconciliação sem duplicação.
- Implementar bloqueio/configuração para regra de 60 dias (art. 17.º n.º 6) apenas quando integração real estiver ativa e parametrizada.
- Não simular submissão AGT; manter adaptador behind interface com ambiente de certificação.

### Fase 4 — Auto-facturação, retenções e reporte (arts. 11.º–15.º)
- Só iniciar após confirmação de âmbito comercial. Criar módulo separado: auto-facturação, menção "Auto-Facturação", retenções, limites 20%/40%, mapa de fornecedores, reporte eletrónico.
- Parametrizar taxas/regras por tabela fiscal versionada (sem hardcode).

### Fase 5 — Arquivo, backup e recuperação (art. 22.º)
- Implementar backup local assinado (BD + ficheiros fiscais/exportações) com manifesto de hash, retenção, restore testado e UI de verificação.
- Registar auditoria de backup/restore/exportação.
- Definir procedimento de recuperação e teste periódico (evidência armazenada).

### Fase 6 — Documentação e preparação para validação AGT
- Produzir pacote técnico: arquitetura, dicionário de dados, modelo ER, ciclo de vida documental, matriz de permissões, controlos de integridade, gestão de versões/migrations, procedimento de backup/contingência.
- Criar checklist de certificação AGT com evidências (capturas, testes, hashes, amostras XML/PDF).

---

## 7. Plano de ação (curto prazo)

| ID | Prioridade | Artigos | Ação | Critério de aceitação |
|---|---:|---|---|---|
| P0-01 | Crítica | 7,10,16,19,20 | Gerar/persistir assinatura AGT no ato de emissão; bloquear emissão se faltar. | Documento emitido tem hash/ATCUD/metadata válidos; teste automatizado; reimpressão mostra mesmo hash. |
| P0-02 | Crítica | 7,8,19,22 | Reforçar imutabilidade + auditoria em vendas/recibos/anulações/reimpressões. | Sem delete/update de campos fiscais; audit log com antes/depois/ator/motivo. |
| P0-03 | Crítica | 22 | Backup/restore com verificação de integridade. | Backup gera manifesto hash; restore em ambiente teste recupera documentos e sequência/auditoria. |
| P1-01 | Alta | 7,10 | Template impressão: Original/2.ª via e campos obrigatórios faltantes. | PDF contém menções/campos exigidos por tipo; teste de snapshot/PDF. |
| P1-02 | Alta | 3,5,8 | Modelar talão/factura global/adiantamento (MVP conforme âmbito). | Tipos e validações próprios; numeração e referências corretas. |
| P1-03 | Alta | 16–18,20 | Camada de estado de comunicação/contingência (sem submissão real). | Fila local, estados, reenvio idempotente, marcação de contingência. |
| P2-01 | Média | 11–15 | Auto-facturação/retenções/reporte (se aplicável). | Regras parametrizadas, cálculos testados, documentação de âmbito. |
| P2-02 | Média | 22 | Pacote de documentação técnica AGT. | Dicionário, ER, fluxos, controlos e evidências publicados em `docs/`. |

---

## 8. Itens que exigem validação externa (bloqueadores de “conformidade legal”)

- Confirmação oficial de que o software (ou versão) está validado/certificado pela AGT.
- Especificação técnica AGT vigente: estrutura ATCUD/hash, QR, campos obrigatórios, transmissão, códigos de erro, regras de contingência.
- Regras de enquadramento do contribuinte (regime, fase de obrigatoriedade art. 16.º/37.º, isenções).
- Confirmação jurídica sobre dispensa de factura/talão, repasse de despesas, auto-facturação e reporte.

---

## 9. Conclusão

**O ERP demonstra bases técnicas parciais** (numeração sequencial, anulação rastreável, recibos com imputação, SAF-T, auditoria append-only, RBAC). **Não demonstra conformidade legal plena** com os arts. 1.º–22.º. As correções devem começar por: **assinatura/hash/ATCUD na emissão + imutabilidade/auditoria completa + backup/restore comprovado + requisitos formais de impressão + desenho de contingência/comunicação AGT**. Qualquer declaração de conformidade deve aguardar validação técnica/jurídica externa e certificação AGT.
