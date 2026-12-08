import React from 'react';
import type { RhDocumentoPrintDto } from '@/@types/electron';
import '../../styles/documentos-print.css';

interface DocumentoRhA4Props {
  documento: RhDocumentoPrintDto;
}

/**
 * Modelo A4 para Recibos de Vencimento e outros documentos de Recursos Humanos,
 * adaptado diretamente da estrutura visual e tipográfica de `DocumentoA4` (faturas).
 */
export const DocumentoRhA4: React.FC<DocumentoRhA4Props> = ({ documento }) => {
  const ocultarValores = Boolean(documento.totais?.ocultarValores);

  const formatCurrency = (val: number | null | undefined) => {
    if (ocultarValores) return '—';
    const num = Number(val ?? 0);
    return new Intl.NumberFormat('pt-AO', {
      style: 'currency',
      currency: documento.moeda || 'AOA',
    }).format(Number.isFinite(num) ? num : 0);
  };

  const formatDate = (d: string | Date | null | undefined) => {
    if (!d) return '—';
    const dt = new Date(d);
    if (Number.isNaN(dt.getTime())) return '—';
    return dt.toLocaleDateString('pt-PT');
  };

  const linhas = documento.linhas ?? [];
  const remuneracoes = linhas.filter((l) => l.tipo === 'REMUNERACAO');
  const descontos = linhas.filter((l) => l.tipo === 'DESCONTO');
  const encargos = linhas.filter((l) => l.tipo === 'ENCARGO_PATRONAL');

  const isReciboOuProc =
    documento.tipoDocumento === 'RECIBO_VENCIMENTO' ||
    documento.tipoDocumento === 'PROCESSAMENTO_RH';
  const isOrdem = documento.tipoDocumento === 'ORDEM_PAGAMENTO_RH';
  const isComprovativoPag = documento.tipoDocumento === 'COMPROVATIVO_PAGAMENTO_RH';
  const isFerias = documento.tipoDocumento === 'MARCACAO_FERIAS_RH';

  return (
    <div
      data-document-print
      className="a4-document-page shadow-lg rounded-sm border border-slate-200 text-slate-800 text-xs"
    >
      {/* Marca de água para documentos anulados/cancelados */}
      {documento.anulado && <div className="watermark-anulado">DOCUMENTO ANULADO</div>}

      {/* CABEÇALHO (igual ao modelo de faturas) */}
      <div className="flex justify-between items-start border-b border-slate-300 pb-4 mb-4">
        {/* Lado Esquerdo: Logotipo e Dados da Empresa Emissora */}
        <div className="flex gap-4 items-center max-w-[55%]">
          {documento.emissor.logotipoUrl ? (
            <img
              src={documento.emissor.logotipoUrl}
              alt={documento.emissor.nome}
              className="max-h-20 max-w-[140px] object-contain rounded"
            />
          ) : (
            <div className="w-16 h-16 rounded bg-slate-900 text-white flex items-center justify-center font-bold text-xl uppercase tracking-wider shrink-0">
              {documento.emissor.nome.substring(0, 2)}
            </div>
          )}
          <div>
            <h1 className="text-base font-bold text-slate-950 uppercase leading-tight">
              {documento.emissor.nome}
            </h1>
            <p className="text-slate-600 mt-1">
              <span className="font-semibold text-slate-800">NIF:</span> {documento.emissor.nif}
            </p>
            {documento.emissor.endereco && (
              <p className="text-slate-600">{documento.emissor.endereco}</p>
            )}
            <div className="flex gap-3 text-slate-600 mt-0.5">
              {documento.emissor.telefone && <span>Tel: {documento.emissor.telefone}</span>}
              {documento.emissor.email && <span>Email: {documento.emissor.email}</span>}
            </div>
          </div>
        </div>

        {/* Lado Direito: Identificação do Documento */}
        <div className="text-right max-w-[42%]">
          <div className="inline-block bg-slate-900 text-white px-3 py-1 rounded text-sm font-bold uppercase tracking-wide">
            {documento.tituloDocumento}
          </div>
          {documento.subtituloDocumento && (
            <div className="text-[11px] font-medium text-slate-600 mt-1">
              {documento.subtituloDocumento}
            </div>
          )}
          <div className="mt-1.5 text-sm font-bold text-slate-950 font-mono">{documento.numero}</div>
          <div className="text-slate-600 mt-1 space-y-0.5">
            <div>
              <span className="font-medium">Data de Emissão:</span> {formatDate(documento.dataEmissao)}
            </div>
            <div>
              <span className="font-medium">Estado:</span>{' '}
              <span className="font-semibold text-slate-800">{documento.estado}</span>
            </div>
            {documento.metadados.map((m, idx) => (
              <div key={idx}>
                <span className="font-medium">{m.rotulo}:</span> {m.valor}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* IDENTIFICAÇÃO DO COLABORADOR (equivalente ao bloco Destinatário das faturas) */}
      {documento.colaborador && (
        <div className="bg-slate-50 border border-slate-200 rounded p-3 mb-4">
          <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
            Colaborador / Beneficiário
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <div className="text-sm font-bold text-slate-950">
              {documento.colaborador.nome}
            </div>
            <div className="text-[11px] font-mono font-semibold text-slate-700">
              Cód. {documento.colaborador.codigo}
            </div>
          </div>
          <div className="grid grid-cols-3 gap-x-4 gap-y-1 mt-1.5 text-[11px] text-slate-700">
            <div>
              <span className="font-medium text-slate-900">NIF:</span>{' '}
              {documento.colaborador.nif || '—'}
            </div>
            <div>
              <span className="font-medium text-slate-900">BI / Doc.:</span>{' '}
              {documento.colaborador.documentoNumero || '—'}
            </div>
            <div>
              <span className="font-medium text-slate-900">NISS:</span>{' '}
              {documento.colaborador.niss || '—'}
            </div>
            <div>
              <span className="font-medium text-slate-900">Departamento:</span>{' '}
              {documento.colaborador.departamento || '—'}
            </div>
            <div>
              <span className="font-medium text-slate-900">Cargo:</span>{' '}
              {documento.colaborador.cargo || documento.colaborador.categoria || '—'}
            </div>
            <div>
              <span className="font-medium text-slate-900">Admissão:</span>{' '}
              {formatDate(documento.colaborador.dataAdmissao)}
            </div>
            {documento.colaborador.formaPagamento && (
              <div>
                <span className="font-medium text-slate-900">Pagamento:</span>{' '}
                {documento.colaborador.formaPagamento}
              </div>
            )}
            {(documento.colaborador.banco || documento.colaborador.iban) && (
              <div className="col-span-2">
                <span className="font-medium text-slate-900">Banco / IBAN:</span>{' '}
                <span className="font-mono">
                  {[documento.colaborador.banco, documento.colaborador.iban].filter(Boolean).join(' · ') || '—'}
                </span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* CONTEÚDO: RECIBO DE VENCIMENTO / PROCESSAMENTO SALARIAL */}
      {isReciboOuProc && (
        <>
          <div className="mb-4">
            <table className="w-full border-collapse">
              <thead>
                <tr className="bg-slate-900 text-white text-[11px]">
                  <th className="py-2 px-2 text-left w-20">Código</th>
                  <th className="py-2 px-2 text-left">Descrição da Rubrica</th>
                  <th className="py-2 px-2 text-left w-24">Origem</th>
                  <th className="py-2 px-2 text-right w-14">Qtd.</th>
                  <th className="py-2 px-2 text-right w-24">Valor Unit.</th>
                  <th className="py-2 px-2 text-right w-24">Remuneração</th>
                  <th className="py-2 px-2 text-right w-24">Desconto</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-[11px]">
                {[...remuneracoes, ...descontos].length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-4 px-2 text-center text-slate-500">
                      Sem rubricas de remuneração ou desconto registadas.
                    </td>
                  </tr>
                ) : (
                  [...remuneracoes, ...descontos].map((linha, idx) => (
                    <tr key={`${linha.codigo}-${idx}`} className={idx % 2 === 1 ? 'bg-slate-50/60' : 'bg-white'}>
                      <td className="py-2 px-2 font-mono text-slate-700">{linha.codigo}</td>
                      <td className="py-2 px-2 text-slate-900 font-medium">
                        {linha.descricao}
                        {(linha.incideIRT || linha.incideINSS) && (
                          <span className="ml-2 text-[9px] text-slate-500 font-normal">
                            [{[linha.incideINSS ? 'INSS' : '', linha.incideIRT ? 'IRT' : ''].filter(Boolean).join(' / ')}]
                          </span>
                        )}
                      </td>
                      <td className="py-2 px-2 text-slate-600">{linha.origem || '—'}</td>
                      <td className="py-2 px-2 text-right text-slate-700 tabular-nums">
                        {linha.quantidade !== null && linha.quantidade !== undefined
                          ? Number(linha.quantidade).toLocaleString('pt-AO')
                          : '—'}
                      </td>
                      <td className="py-2 px-2 text-right text-slate-700 tabular-nums">
                        {linha.valorUnitario !== null && linha.valorUnitario !== undefined
                          ? formatCurrency(linha.valorUnitario)
                          : '—'}
                      </td>
                      <td className="py-2 px-2 text-right font-semibold text-slate-900 tabular-nums">
                        {linha.tipo === 'REMUNERACAO' ? formatCurrency(linha.valor) : '—'}
                      </td>
                      <td className="py-2 px-2 text-right font-semibold text-rose-700 tabular-nums">
                        {linha.tipo === 'DESCONTO' ? formatCurrency(linha.valor) : '—'}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Encargos Patronais (se existirem) */}
          {encargos.length > 0 && (
            <div className="border border-slate-200 rounded overflow-hidden mb-4">
              <div className="bg-slate-100 px-2.5 py-1 text-[10px] font-bold text-slate-700 uppercase">
                Encargos da Entidade Empregadora (Informativo)
              </div>
              <table className="w-full text-[10px] text-slate-700">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 font-medium">
                    <th className="py-1 px-2 text-left w-24">Código</th>
                    <th className="py-1 px-2 text-left">Descrição</th>
                    <th className="py-1 px-2 text-right w-28">Valor</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {encargos.map((enc, idx) => (
                    <tr key={`${enc.codigo}-${idx}`}>
                      <td className="py-1 px-2 font-mono">{enc.codigo}</td>
                      <td className="py-1 px-2">{enc.descricao}</td>
                      <td className="py-1 px-2 text-right font-semibold tabular-nums">
                        {formatCurrency(enc.valor)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* QUADRO DE BASES/IMPOSTOS + TOTAIS (mesma grelha 12-colunas das faturas) */}
          <div className="grid grid-cols-12 gap-4 mb-4 items-start">
            <div className="col-span-7">
              {documento.impostos && (
                <div className="border border-slate-200 rounded overflow-hidden">
                  <div className="bg-slate-100 px-2.5 py-1 text-[10px] font-bold text-slate-700 uppercase">
                    Bases de Incidência e Retenções Legais
                  </div>
                  <table className="w-full text-[10px] text-slate-700">
                    <tbody className="divide-y divide-slate-200">
                      <tr>
                        <td className="py-1 px-2 font-medium text-slate-600">Base de Incidência INSS</td>
                        <td className="py-1 px-2 text-right font-semibold tabular-nums">
                          {formatCurrency(documento.impostos.baseINSS)}
                        </td>
                        <td className="py-1 px-2 font-medium text-slate-600">INSS Trabalhador</td>
                        <td className="py-1 px-2 text-right font-semibold tabular-nums">
                          {formatCurrency(documento.impostos.inssTrabalhador)}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-1 px-2 font-medium text-slate-600">Base Tributável IRT</td>
                        <td className="py-1 px-2 text-right font-semibold tabular-nums">
                          {formatCurrency(documento.impostos.baseIRT)}
                        </td>
                        <td className="py-1 px-2 font-medium text-slate-600">IRT Retido</td>
                        <td className="py-1 px-2 text-right font-semibold tabular-nums">
                          {formatCurrency(documento.impostos.irt)}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-1 px-2 font-medium text-slate-600">INSS Entidade Patronal</td>
                        <td className="py-1 px-2 text-right font-semibold tabular-nums">
                          {formatCurrency(documento.impostos.inssPatronal)}
                        </td>
                        <td className="py-1 px-2 font-medium text-slate-600">Escalão IRT</td>
                        <td className="py-1 px-2 text-right tabular-nums">
                          {documento.impostos.escalaoIrt
                            ? `${documento.impostos.escalaoIrt.ordem}º (${documento.impostos.escalaoIrt.taxa}%)`
                            : 'Isento / N/A'}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                  {documento.impostos.escalaoIrt && (
                    <div className="px-2.5 py-1.5 bg-slate-50 border-t border-slate-200 text-[9px] text-slate-500">
                      Faixa IRT: {formatCurrency(documento.impostos.escalaoIrt.rendimentoDe)}
                      {documento.impostos.escalaoIrt.rendimentoAte
                        ? ` a ${formatCurrency(documento.impostos.escalaoIrt.rendimentoAte)}`
                        : '+'}
                      {' · '}Parcela fixa {formatCurrency(documento.impostos.escalaoIrt.parcelaFixa)} +{' '}
                      {documento.impostos.escalaoIrt.taxa}% s/ excesso de{' '}
                      {formatCurrency(documento.impostos.escalaoIrt.excessoDe)}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="col-span-5 bg-slate-50 border border-slate-200 rounded p-3 space-y-1.5 text-right">
              <div className="flex justify-between text-slate-600">
                <span>Total Remunerações:</span>
                <span className="font-medium text-slate-800 tabular-nums">
                  {formatCurrency(documento.totais?.totalRemuneracoes)}
                </span>
              </div>
              <div className="flex justify-between text-rose-700">
                <span>Total Descontos:</span>
                <span className="font-medium tabular-nums">
                  -{formatCurrency(documento.totais?.totalDescontos)}
                </span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Encargos Patronais:</span>
                <span className="font-medium text-slate-800 tabular-nums">
                  {formatCurrency(documento.totais?.totalEncargos)}
                </span>
              </div>
              <div className="flex justify-between border-t border-slate-300 pt-2 text-sm font-bold text-slate-950">
                <span>Líquido a Receber:</span>
                <span className="text-base text-slate-900 tabular-nums">
                  {formatCurrency(documento.totais?.liquido)}
                </span>
              </div>
            </div>
          </div>
        </>
      )}

      {/* CONTEÚDO: COMPROVATIVO DE PAGAMENTO AO FUNCIONÁRIO */}
      {isComprovativoPag && documento.pagamentoInfo && (
        <div className="space-y-4 mb-4">
          <table className="w-full border-collapse">
            <thead>
              <tr className="bg-slate-900 text-white text-[11px]">
                <th className="py-2 px-2 text-left">Referência do Processamento</th>
                <th className="py-2 px-2 text-left w-36">Meio de Pagamento</th>
                <th className="py-2 px-2 text-right w-28">Valor Total</th>
                <th className="py-2 px-2 text-right w-28">Valor Pago</th>
                <th className="py-2 px-2 text-right w-28">Pendente</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-[11px]">
              <tr>
                <td className="py-2.5 px-2 font-medium text-slate-900">
                  {documento.pagamentoInfo.processamentoRef || '—'}
                </td>
                <td className="py-2.5 px-2 text-slate-700">
                  {documento.pagamentoInfo.formaPagamento}
                </td>
                <td className="py-2.5 px-2 text-right tabular-nums">
                  {formatCurrency(documento.totais?.valorTotal)}
                </td>
                <td className="py-2.5 px-2 text-right font-semibold text-emerald-700 tabular-nums">
                  {formatCurrency(documento.totais?.valorPago)}
                </td>
                <td className="py-2.5 px-2 text-right tabular-nums">
                  {formatCurrency(documento.totais?.valorPendente)}
                </td>
              </tr>
            </tbody>
          </table>

          <div className="grid grid-cols-12 gap-4 items-start">
            <div className="col-span-7 border border-slate-200 rounded p-3 space-y-1 text-[11px]">
              <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                Detalhe da Liquidação
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Data de Pagamento:</span>
                <span className="font-medium text-slate-900">
                  {formatDate(documento.pagamentoInfo.dataPagamento)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Referência Bancária / Doc.:</span>
                <span className="font-mono text-slate-900">
                  {documento.pagamentoInfo.referencia || '—'}
                </span>
              </div>
              {documento.pagamentoInfo.ordemNumero != null && (
                <div className="flex justify-between">
                  <span className="text-slate-500">Ordem de Pagamento:</span>
                  <span className="font-mono font-semibold text-slate-900">
                    #{documento.pagamentoInfo.ordemNumero}
                  </span>
                </div>
              )}
            </div>
            <div className="col-span-5 bg-slate-50 border border-slate-200 rounded p-3 space-y-1.5 text-right">
              <div className="flex justify-between text-slate-600">
                <span>Valor Processado:</span>
                <span className="font-medium tabular-nums">{formatCurrency(documento.totais?.valorTotal)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Saldo Pendente:</span>
                <span className="font-medium tabular-nums">{formatCurrency(documento.totais?.valorPendente)}</span>
              </div>
              <div className="flex justify-between border-t border-slate-300 pt-2 text-sm font-bold text-slate-950">
                <span>Total Pago:</span>
                <span className="text-base tabular-nums">{formatCurrency(documento.totais?.valorPago)}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* CONTEÚDO: ORDEM DE PAGAMENTO */}
      {isOrdem && (
        <div className="space-y-4 mb-4">
          <table className="w-full border-collapse">
            <thead>
              <tr className="bg-slate-900 text-white text-[11px]">
                <th className="py-2 px-2 text-left w-20">Cód.</th>
                <th className="py-2 px-2 text-left">Colaborador</th>
                <th className="py-2 px-2 text-left">Banco / IBAN</th>
                <th className="py-2 px-2 text-left w-24">Estado</th>
                <th className="py-2 px-2 text-right w-28">Valor</th>
                <th className="py-2 px-2 text-right w-28">Pago</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-[11px]">
              {(documento.itensOrdem ?? []).map((item, idx) => (
                <tr key={item.pagamentoId} className={idx % 2 === 1 ? 'bg-slate-50/60' : 'bg-white'}>
                  <td className="py-2 px-2 font-mono text-slate-700">{item.funcionarioCodigo}</td>
                  <td className="py-2 px-2 font-medium text-slate-900">{item.funcionarioNome}</td>
                  <td className="py-2 px-2 font-mono text-[10px] text-slate-600">
                    {[item.banco, item.iban].filter(Boolean).join(' · ') || '—'}
                  </td>
                  <td className="py-2 px-2 text-slate-700">{item.estado}</td>
                  <td className="py-2 px-2 text-right font-semibold tabular-nums">
                    {formatCurrency(item.valor)}
                  </td>
                  <td className="py-2 px-2 text-right tabular-nums">
                    {formatCurrency(item.valorPago)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="flex justify-end">
            <div className="w-72 bg-slate-50 border border-slate-200 rounded p-3 space-y-1.5 text-right">
              <div className="flex justify-between text-slate-600">
                <span>Total Liquidado:</span>
                <span className="font-medium tabular-nums">{formatCurrency(documento.totais?.valorPago)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Pendente:</span>
                <span className="font-medium tabular-nums">{formatCurrency(documento.totais?.valorPendente)}</span>
              </div>
              <div className="flex justify-between border-t border-slate-300 pt-2 text-sm font-bold text-slate-950">
                <span>Total da Ordem:</span>
                <span className="text-base tabular-nums">{formatCurrency(documento.totais?.valorTotal)}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* CONTEÚDO: DECLARAÇÃO / MARCAÇÃO DE FÉRIAS */}
      {isFerias && documento.ferias && (
        <div className="space-y-4 mb-4">
          <table className="w-full border-collapse">
            <thead>
              <tr className="bg-slate-900 text-white text-[11px]">
                <th className="py-2 px-2 text-center w-24">Ano</th>
                <th className="py-2 px-2 text-left">Data de Início</th>
                <th className="py-2 px-2 text-left">Data de Fim</th>
                <th className="py-2 px-2 text-right w-28">Duração (Dias)</th>
                <th className="py-2 px-2 text-left w-32">Estado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-[11px]">
              <tr>
                <td className="py-3 px-2 text-center font-mono font-semibold">{documento.ferias.ano}</td>
                <td className="py-3 px-2 font-medium text-slate-900">{formatDate(documento.ferias.dataInicio)}</td>
                <td className="py-3 px-2 font-medium text-slate-900">{formatDate(documento.ferias.dataFim)}</td>
                <td className="py-3 px-2 text-right font-bold text-slate-950 tabular-nums">
                  {documento.ferias.dias} dia(s)
                </td>
                <td className="py-3 px-2 font-semibold text-slate-800">{documento.ferias.estado}</td>
              </tr>
            </tbody>
          </table>

          <div className="border border-slate-200 rounded p-3 bg-slate-50/70 text-[11px] text-slate-700 leading-relaxed">
            Para os devidos efeitos, declara-se que o colaborador acima identificado tem o período de férias
            registado de <strong className="text-slate-900">{formatDate(documento.ferias.dataInicio)}</strong> a{' '}
            <strong className="text-slate-900">{formatDate(documento.ferias.dataFim)}</strong>, perfazendo um total de{' '}
            <strong className="text-slate-900">{documento.ferias.dias} dia(s)</strong> referentes ao exercício de{' '}
            <strong className="text-slate-900">{documento.ferias.ano}</strong>.
          </div>
        </div>
      )}

      {/* OBSERVAÇÕES */}
      {documento.observacoes && (
        <div className="border border-slate-200 rounded p-2.5 mb-4 text-[11px] text-slate-700 bg-slate-50/50">
          <span className="font-bold text-slate-800">Observações:</span> {documento.observacoes}
        </div>
      )}

      {/* AVISO */}
      {documento.notice && (
        <div className="border-2 border-amber-500 bg-amber-50 rounded p-2.5 mb-4 text-[11px] font-bold uppercase tracking-wide text-amber-900 text-center">
          {documento.notice}
        </div>
      )}

      {/* ASSINATURAS E RODAPÉ */}
      <div className="mt-auto pt-6 space-y-5">
        <div className="grid grid-cols-2 gap-12 pt-4 text-center text-[11px] text-slate-700">
          <div>
            <div className="border-t border-slate-400 pt-1.5 font-medium">
              {documento.assinaturaEsquerda || 'Entidade Empregadora'}
            </div>
          </div>
          <div>
            <div className="border-t border-slate-400 pt-1.5 font-medium">
              {documento.assinaturaDireita || 'Assinatura do Colaborador'}
            </div>
          </div>
        </div>

        <div className="border-t border-slate-300 pt-3 flex justify-between items-center text-[10px] text-slate-500">
          <div>
            <p className="font-medium text-slate-700">
              {documento.rodapeNota || 'Processado por programa — SOC TECHNO Desktop · Módulo de Recursos Humanos'}
            </p>
            <p>Moeda base do documento: {documento.moeda || 'AOA'}</p>
          </div>
          <div className="text-right font-mono text-[10px] text-slate-500">
            {documento.numero}
          </div>
        </div>
      </div>
    </div>
  );
};
