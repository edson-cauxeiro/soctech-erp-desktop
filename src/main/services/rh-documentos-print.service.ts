/**
 * @file rh-documentos-print.service.ts
 * @description Constrói modelos A4 (`RhDocumentoPrintDto`) para recibos e
 * restantes documentos imprimíveis do módulo de Recursos Humanos, seguindo o
 * padrão visual dos documentos comerciais/fiscais (`DocumentoA4`).
 */

import type { PrismaClient } from '@prisma/client';
import { prisma as defaultPrisma } from '../database/prisma';
import { RhBusinessRuleError, RhNotFoundError } from '../utils/rh-errors';
import type {
  RhDocumentoColaboradorDto,
  RhDocumentoEmissorDto,
  RhDocumentoImpostosDto,
  RhDocumentoPrintDto,
  RhDocumentoRubricaLinhaDto,
} from '../../shared/rh/documentos-print.types';

const TITULO_TIPO_PROCESSAMENTO: Record<string, string> = {
  VENCIMENTO: 'RECIBO DE VENCIMENTO',
  SUBSIDIO_FERIAS: 'RECIBO — SUBSÍDIO DE FÉRIAS',
  SUBSIDIO_NATAL: 'RECIBO — SUBSÍDIO DE NATAL',
  EXTRAORDINARIO: 'RECIBO — REMUNERAÇÃO EXTRAORDINÁRIA',
  FIM_CONTRATO: 'RECIBO — ACERTO DE FIM DE CONTRATO',
};

const ROTULO_TIPO_PROCESSAMENTO: Record<string, string> = {
  VENCIMENTO: 'Vencimento',
  SUBSIDIO_FERIAS: 'Subsídio de Férias',
  SUBSIDIO_NATAL: 'Subsídio de Natal',
  EXTRAORDINARIO: 'Extraordinário',
  FIM_CONTRATO: 'Fim de Contrato',
};

const ROTULO_ORIGEM_ITEM: Record<string, string> = {
  AUTOMATICO: 'Automático',
  MANUAL: 'Manual',
  ALTERACAO_MENSAL: 'Alteração Mensal',
  AUSENCIA: 'Ausência',
  HORA_EXTRA: 'Hora Extra',
  PRESTACAO: 'Prestação',
  RETROATIVO: 'Retroactivo',
  FERIAS: 'Férias',
};

const ROTULO_FORMA_PAGAMENTO: Record<string, string> = {
  TRANSFERENCIA: 'Transferência Bancária',
  NUMERARIO: 'Numerário',
  CHEQUE: 'Cheque',
};

const ROTULO_ESTADO_FERIAS: Record<string, string> = {
  PLANEADA: 'Planeada',
  APROVADA: 'Aprovada',
  GOZADA: 'Gozada',
  REJEITADA: 'Rejeitada',
  CANCELADA: 'Cancelada',
};

const ROTULO_ESTADO_PAGAMENTO: Record<string, string> = {
  PENDENTE: 'Pendente',
  PARCIAL: 'Parcial',
  PAGO: 'Pago',
  ESTORNADO: 'Estornado',
  CANCELADO: 'Cancelado',
};

const ROTULO_ESTADO_ORDEM: Record<string, string> = {
  ABERTA: 'Aberta',
  ENVIADA: 'Enviada',
  CONCLUIDA: 'Concluída',
  CANCELADA: 'Cancelada',
};

function formatarDataCurta(d: Date | string | null | undefined): string {
  if (!d) return '—';
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return '—';
  return dt.toLocaleDateString('pt-PT');
}

export class RhDocumentosPrintService {
  constructor(private readonly prisma: PrismaClient = defaultPrisma) {}

  async obterReciboImprimivel(
    reciboId: string,
    empresaId: string | null | undefined,
    podeVerSalarios = false
  ): Promise<RhDocumentoPrintDto> {
    const empId = this.exigirEmpresa(empresaId);
    const recibo = await this.prisma.rhRecibo.findFirst({
      where: {
        id: reciboId,
        processamento: { periodo: { empresaId: empId } },
      },
      include: {
        processamento: {
          include: {
            periodo: true,
            funcionario: {
              include: {
                departamento: { select: { nome: true } },
                cargo: { select: { nome: true } },
              },
            },
            itens: { orderBy: [{ ordem: 'asc' }, { id: 'asc' }] },
          },
        },
      },
    });

    if (!recibo) {
      throw new RhNotFoundError('Recibo não encontrado.');
    }

    const emissor = await this.obterEmissor(empId);
    const escalao = recibo.processamento.irtEscalaoId
      ? await this.prisma.rhEscalaoIRT.findUnique({ where: { id: recibo.processamento.irtEscalaoId } })
      : null;

    return this.montarDocumentoProcessamento({
      emissor,
      processamento: recibo.processamento,
      recibo: {
        serie: recibo.serie,
        ano: recibo.ano,
        numero: recibo.numero,
        estado: recibo.estado,
        emitidoEm: recibo.emitidoEm,
        impressoes: recibo.impressoes,
        anuladoEm: recibo.anuladoEm,
      },
      escalao,
      podeVerSalarios,
    });
  }

  async obterRecibosLoteImprimiveis(
    reciboIds: string[],
    empresaId: string | null | undefined,
    podeVerSalarios = false
  ): Promise<RhDocumentoPrintDto[]> {
    const docs: RhDocumentoPrintDto[] = [];
    for (const id of reciboIds) {
      docs.push(await this.obterReciboImprimivel(id, empresaId, podeVerSalarios));
    }
    return docs;
  }

  async obterProcessamentoImprimivel(
    processamentoId: string,
    empresaId: string | null | undefined,
    podeVerSalarios = false
  ): Promise<RhDocumentoPrintDto> {
    const empId = this.exigirEmpresa(empresaId);
    const proc = await this.prisma.rhProcessamento.findFirst({
      where: { id: processamentoId, periodo: { empresaId: empId } },
      include: {
        periodo: true,
        recibo: true,
        funcionario: {
          include: {
            departamento: { select: { nome: true } },
            cargo: { select: { nome: true } },
          },
        },
        itens: { orderBy: [{ ordem: 'asc' }, { id: 'asc' }] },
      },
    });

    if (!proc) {
      throw new RhNotFoundError('Processamento não encontrado.');
    }

    const emissor = await this.obterEmissor(empId);
    const escalao = proc.irtEscalaoId
      ? await this.prisma.rhEscalaoIRT.findUnique({ where: { id: proc.irtEscalaoId } })
      : null;

    return this.montarDocumentoProcessamento({
      emissor,
      processamento: proc,
      recibo: proc.recibo
        ? {
            serie: proc.recibo.serie,
            ano: proc.recibo.ano,
            numero: proc.recibo.numero,
            estado: proc.recibo.estado,
            emitidoEm: proc.recibo.emitidoEm,
            impressoes: proc.recibo.impressoes,
            anuladoEm: proc.recibo.anuladoEm,
          }
        : null,
      escalao,
      podeVerSalarios,
    });
  }

  async obterPagamentoImprimivel(
    pagamentoId: string,
    empresaId: string | null | undefined,
    podeVerSalarios = false
  ): Promise<RhDocumentoPrintDto> {
    const empId = this.exigirEmpresa(empresaId);
    const pag = await this.prisma.rhPagamento.findFirst({
      where: {
        id: pagamentoId,
        processamento: { periodo: { empresaId: empId } },
      },
      include: {
        funcionario: {
          include: {
            departamento: { select: { nome: true } },
            cargo: { select: { nome: true } },
          },
        },
        processamento: {
          include: { periodo: true },
        },
        ordem: { select: { numero: true, banco: true } },
      },
    });

    if (!pag) {
      throw new RhNotFoundError('Pagamento não encontrado.');
    }

    const emissor = await this.obterEmissor(empId);
    const ocultar = !podeVerSalarios;
    const valorTotal = ocultar ? 0 : Number(pag.valor) || 0;
    const valorPago = ocultar ? 0 : Number(pag.valorPago) || 0;
    const valorPendente = ocultar ? 0 : Math.max(0, valorTotal - valorPago);
    const procRef = `${ROTULO_TIPO_PROCESSAMENTO[pag.processamento.tipo] ?? pag.processamento.tipo}${
      pag.processamento.sequencia > 1 ? ` #${pag.processamento.sequencia}` : ''
    } · ${pag.processamento.periodo.codigo}/${pag.processamento.periodo.ano}`;

    return {
      tipoDocumento: 'COMPROVATIVO_PAGAMENTO_RH',
      tituloDocumento: 'COMPROVATIVO DE PAGAMENTO',
      subtituloDocumento: 'Liquidação de Remuneração',
      numero: `PAG-${pag.id.slice(0, 8).toUpperCase()}`,
      dataEmissao: pag.dataPagamento ?? pag.createdAt,
      estado: ROTULO_ESTADO_PAGAMENTO[pag.estado] ?? pag.estado,
      anulado: pag.estado === 'ESTORNADO' || pag.estado === 'CANCELADO',
      moeda: pag.processamento.moeda || 'AOA',
      emissor,
      colaborador: this.mapearColaborador(pag.funcionario, ocultar),
      metadados: [
        { rotulo: 'Processamento', valor: procRef },
        {
          rotulo: 'Forma de Pagamento',
          valor: ROTULO_FORMA_PAGAMENTO[pag.formaPagamento] ?? pag.formaPagamento,
        },
        { rotulo: 'Data Pagamento', valor: pag.dataPagamento ? formatarDataCurta(pag.dataPagamento) : '—' },
        ...(pag.ordem ? [{ rotulo: 'Ordem de Pagamento', valor: `#${pag.ordem.numero}` }] : []),
        ...(pag.referencia ? [{ rotulo: 'Referência', valor: pag.referencia }] : []),
      ],
      totais: {
        valorTotal,
        valorPago,
        valorPendente,
        ocultarValores: ocultar,
      },
      pagamentoInfo: {
        formaPagamento: ROTULO_FORMA_PAGAMENTO[pag.formaPagamento] ?? pag.formaPagamento,
        dataPagamento: pag.dataPagamento,
        referencia: pag.referencia,
        banco: ocultar ? null : pag.ordem?.banco ?? pag.funcionario.banco,
        ordemNumero: pag.ordem?.numero ?? null,
        processamentoRef: procRef,
      },
      observacoes: pag.motivoEstorno ? `Motivo de estorno: ${pag.motivoEstorno}` : null,
      notice:
        pag.estado === 'ESTORNADO'
          ? 'Pagamento Estornado — movimento revertido em tesouraria'
          : pag.estado === 'PENDENTE'
            ? 'Documento informativo — pagamento ainda pendente de liquidação'
            : null,
      rodapeNota: 'Documento emitido pelo módulo de Recursos Humanos — SOC TECHNO Desktop.',
      assinaturaEsquerda: 'Entidade Empregadora / Tesouraria',
      assinaturaDireita: 'Beneficiário (Colaborador)',
    };
  }

  async obterOrdemPagamentoImprimivel(
    ordemId: string,
    empresaId: string | null | undefined,
    podeVerSalarios = false
  ): Promise<RhDocumentoPrintDto> {
    const empId = this.exigirEmpresa(empresaId);
    const ordem = await this.prisma.rhOrdemPagamento.findFirst({
      where: { id: ordemId, empresaId: empId },
      include: {
        pagamentos: {
          include: {
            funcionario: {
              select: {
                codigo: true,
                nome: true,
                banco: true,
                iban: true,
              },
            },
          },
          orderBy: { funcionario: { codigo: 'asc' } },
        },
      },
    });

    if (!ordem) {
      throw new RhNotFoundError('Ordem de pagamento não encontrada.');
    }

    const emissor = await this.obterEmissor(empId);
    const ocultar = !podeVerSalarios;
    const valorTotal = ocultar ? 0 : Number(ordem.totalValor) || 0;
    const valorPago = ocultar
      ? 0
      : ordem.pagamentos.reduce((acc, p) => acc + (Number(p.valorPago) || 0), 0);

    return {
      tipoDocumento: 'ORDEM_PAGAMENTO_RH',
      tituloDocumento: 'ORDEM DE PAGAMENTO DE SALÁRIOS',
      subtituloDocumento: ROTULO_FORMA_PAGAMENTO[ordem.formaPagamento] ?? ordem.formaPagamento,
      numero: `OP-${String(ordem.numero).padStart(4, '0')}`,
      dataEmissao: ordem.createdAt,
      estado: ROTULO_ESTADO_ORDEM[ordem.estado] ?? ordem.estado,
      anulado: ordem.estado === 'CANCELADA',
      moeda: 'AOA',
      emissor,
      colaborador: null,
      metadados: [
        { rotulo: 'Forma de Pagamento', valor: ROTULO_FORMA_PAGAMENTO[ordem.formaPagamento] ?? ordem.formaPagamento },
        { rotulo: 'Banco', valor: ordem.banco || '—' },
        { rotulo: 'Pagamentos', valor: String(ordem.pagamentos.length) },
        { rotulo: 'Estado', valor: ROTULO_ESTADO_ORDEM[ordem.estado] ?? ordem.estado },
      ],
      itensOrdem: ordem.pagamentos.map((p) => ({
        pagamentoId: p.id,
        funcionarioCodigo: p.funcionario.codigo,
        funcionarioNome: p.funcionario.nome,
        banco: ocultar ? null : p.funcionario.banco,
        iban: ocultar ? null : p.funcionario.iban,
        valor: ocultar ? 0 : Number(p.valor) || 0,
        valorPago: ocultar ? 0 : Number(p.valorPago) || 0,
        estado: ROTULO_ESTADO_PAGAMENTO[p.estado] ?? p.estado,
        referencia: p.referencia,
      })),
      totais: {
        valorTotal,
        valorPago,
        valorPendente: ocultar ? 0 : Math.max(0, valorTotal - valorPago),
        ocultarValores: ocultar,
      },
      pagamentoInfo: {
        formaPagamento: ROTULO_FORMA_PAGAMENTO[ordem.formaPagamento] ?? ordem.formaPagamento,
        banco: ordem.banco,
        ordemNumero: ordem.numero,
        pagamentosCount: ordem.pagamentos.length,
      },
      rodapeNota: 'Ordem de pagamento gerada pelo módulo de Recursos Humanos — SOC TECHNO Desktop.',
      assinaturaEsquerda: 'Elaborado por (RH)',
      assinaturaDireita: 'Autorizado por (Administração / Finanças)',
    };
  }

  async obterFeriasMarcacaoImprimivel(
    marcacaoId: string,
    empresaId: string | null | undefined
  ): Promise<RhDocumentoPrintDto> {
    const empId = this.exigirEmpresa(empresaId);
    const marcacao = await this.prisma.rhMarcacaoFerias.findFirst({
      where: {
        id: marcacaoId,
        funcionario: { empresaId: empId },
      },
      include: {
        funcionario: {
          include: {
            departamento: { select: { nome: true } },
            cargo: { select: { nome: true } },
          },
        },
      },
    });

    if (!marcacao) {
      throw new RhNotFoundError('Marcação de férias não encontrada.');
    }

    const emissor = await this.obterEmissor(empId);
    const estadoLabel = ROTULO_ESTADO_FERIAS[marcacao.estado] ?? marcacao.estado;

    return {
      tipoDocumento: 'MARCACAO_FERIAS_RH',
      tituloDocumento: 'DECLARAÇÃO DE MARCAÇÃO DE FÉRIAS',
      subtituloDocumento: `Exercício ${marcacao.ano}`,
      numero: `FER-${marcacao.ano}-${marcacao.id.slice(0, 6).toUpperCase()}`,
      dataEmissao: marcacao.createdAt,
      estado: estadoLabel,
      anulado: marcacao.estado === 'CANCELADA',
      moeda: 'AOA',
      emissor,
      colaborador: this.mapearColaborador(marcacao.funcionario, false),
      metadados: [
        { rotulo: 'Ano de Referência', valor: String(marcacao.ano) },
        { rotulo: 'Início', valor: formatarDataCurta(marcacao.dataInicio) },
        { rotulo: 'Fim', valor: formatarDataCurta(marcacao.dataFim) },
        { rotulo: 'Dias', valor: String(Math.round(Number(marcacao.dias) || 0)) },
        { rotulo: 'Estado', valor: estadoLabel },
      ],
      ferias: {
        ano: marcacao.ano,
        dataInicio: marcacao.dataInicio,
        dataFim: marcacao.dataFim,
        dias: Math.round(Number(marcacao.dias) || 0),
        estado: estadoLabel,
        observacao: marcacao.observacao,
      },
      observacoes: marcacao.observacao || null,
      rodapeNota: 'Comprovativo de marcação de férias emitido pelo módulo de Recursos Humanos — SOC TECHNO Desktop.',
      assinaturaEsquerda: 'Assinatura do Colaborador',
      assinaturaDireita: 'Aprovação / Recursos Humanos',
    };
  }

  private montarDocumentoProcessamento(args: {
    emissor: RhDocumentoEmissorDto;
    processamento: {
      id: string;
      tipo: string;
      sequencia: number;
      modo: string;
      manual: boolean;
      estado: string;
      dataProcessamento: Date;
      dataLimiteFaltasHE: Date | null;
      diasProcessados: number;
      moeda: string;
      totalRemuneracoes: unknown;
      totalDescontos: unknown;
      totalEncargos: unknown;
      liquido: unknown;
      baseINSS: unknown;
      baseIRT: unknown;
      inssTrabalhador: unknown;
      inssPatronal: unknown;
      irt: unknown;
      motivoAnulacao: string | null;
      periodo: { codigo: string; ano: number; mes: number; descricao?: string | null };
      funcionario: {
        codigo: string;
        nome: string;
        nif: string | null;
        documentoNumero: string | null;
        niss: string | null;
        categoria: string | null;
        dataAdmissao: Date;
        formaPagamento: string;
        banco: string | null;
        iban: string | null;
        telefone: string | null;
        email: string | null;
        morada: string | null;
        departamento: { nome: string } | null;
        cargo: { nome: string } | null;
      };
      itens: Array<{
        codigo: string;
        descricao: string;
        tipo: string;
        origem: string;
        quantidade: unknown;
        valorUnitario: unknown;
        valor: unknown;
        incideIRT: boolean;
        incideINSS: boolean;
      }>;
    };
    recibo: {
      serie: string;
      ano: number;
      numero: number;
      estado: string;
      emitidoEm: Date;
      impressoes: number;
      anuladoEm: Date | null;
    } | null;
    escalao: {
      ordem: number;
      rendimentoDe: unknown;
      rendimentoAte: unknown;
      parcelaFixa: unknown;
      taxa: unknown;
      excessoDe: unknown;
    } | null;
    podeVerSalarios: boolean;
  }): RhDocumentoPrintDto {
    const { emissor, processamento: p, recibo, escalao, podeVerSalarios } = args;
    const ocultar = !podeVerSalarios;
    const isRecibo = Boolean(recibo);
    const anulado = recibo ? recibo.estado === 'ANULADO' : p.estado === 'ANULADO';

    const numero = recibo
      ? `${recibo.serie}/${recibo.ano}/${String(recibo.numero).padStart(4, '0')}`
      : `PROC-${p.periodo.codigo}/${p.periodo.ano}-#${p.sequencia}`;

    const tituloDocumento = isRecibo
      ? TITULO_TIPO_PROCESSAMENTO[p.tipo] ?? 'RECIBO DE VENCIMENTO'
      : `DEMONSTRATIVO — ${ROTULO_TIPO_PROCESSAMENTO[p.tipo]?.toUpperCase() ?? p.tipo}`;

    const linhas: RhDocumentoRubricaLinhaDto[] = p.itens.map((item) => ({
      codigo: item.codigo,
      descricao: item.descricao,
      tipo: item.tipo as RhDocumentoRubricaLinhaDto['tipo'],
      origem: ROTULO_ORIGEM_ITEM[item.origem] ?? item.origem,
      quantidade: item.quantidade !== null && item.quantidade !== undefined ? Number(item.quantidade) : null,
      valorUnitario: ocultar
        ? null
        : item.valorUnitario !== null && item.valorUnitario !== undefined
          ? Number(item.valorUnitario)
          : null,
      valor: ocultar ? 0 : Number(item.valor) || 0,
      incideIRT: item.incideIRT,
      incideINSS: item.incideINSS,
    }));

    const impostos: RhDocumentoImpostosDto | null = ocultar
      ? null
      : {
          baseINSS: Number(p.baseINSS) || 0,
          baseIRT: Number(p.baseIRT) || 0,
          inssTrabalhador: Number(p.inssTrabalhador) || 0,
          inssPatronal: Number(p.inssPatronal) || 0,
          irt: Number(p.irt) || 0,
          escalaoIrt: escalao
            ? {
                ordem: escalao.ordem,
                rendimentoDe: Number(escalao.rendimentoDe) || 0,
                rendimentoAte:
                  escalao.rendimentoAte !== null && escalao.rendimentoAte !== undefined
                    ? Number(escalao.rendimentoAte)
                    : null,
                parcelaFixa: Number(escalao.parcelaFixa) || 0,
                taxa: Number(escalao.taxa) || 0,
                excessoDe: Number(escalao.excessoDe) || 0,
              }
            : null,
        };

    return {
      tipoDocumento: isRecibo ? 'RECIBO_VENCIMENTO' : 'PROCESSAMENTO_RH',
      tituloDocumento,
      subtituloDocumento: `${ROTULO_TIPO_PROCESSAMENTO[p.tipo] ?? p.tipo}${p.sequencia > 1 ? ` #${p.sequencia}` : ''}`,
      numero,
      serie: recibo?.serie ?? null,
      dataEmissao: recibo?.emitidoEm ?? p.dataProcessamento,
      estado: recibo ? (recibo.estado === 'EMITIDO' ? 'Emitido' : 'Anulado') : p.estado === 'ANULADO' ? 'Anulado' : 'Processado',
      anulado,
      moeda: p.moeda || 'AOA',
      emissor,
      colaborador: this.mapearColaborador(p.funcionario, ocultar),
      metadados: [
        { rotulo: 'Período', valor: `${p.periodo.codigo}/${p.periodo.ano}` },
        { rotulo: 'Data Processamento', valor: formatarDataCurta(p.dataProcessamento) },
        { rotulo: 'Dias Processados', valor: String(p.diasProcessados) },
        { rotulo: 'Modo', valor: p.modo === 'INDIVIDUAL' ? 'Individual' : 'Em Lote' },
        ...(recibo ? [{ rotulo: 'Impressões', valor: String(recibo.impressoes + 1) }] : []),
      ],
      linhas,
      impostos,
      totais: {
        totalRemuneracoes: ocultar ? 0 : Number(p.totalRemuneracoes) || 0,
        totalDescontos: ocultar ? 0 : Number(p.totalDescontos) || 0,
        totalEncargos: ocultar ? 0 : Number(p.totalEncargos) || 0,
        liquido: ocultar ? 0 : Number(p.liquido) || 0,
        ocultarValores: ocultar,
      },
      observacoes: p.motivoAnulacao ? `Motivo de anulação: ${p.motivoAnulacao}` : null,
      notice: p.manual ? 'Processamento com ajustes manuais de rubricas' : null,
      rodapeNota: 'Processado por programa — SOC TECHNO Desktop · Módulo de Recursos Humanos.',
      assinaturaEsquerda: 'Entidade Empregadora',
      assinaturaDireita: 'Assinatura do Funcionário',
    };
  }

  private mapearColaborador(
    f: {
      codigo: string;
      nome: string;
      nif?: string | null;
      documentoNumero?: string | null;
      niss?: string | null;
      categoria?: string | null;
      dataAdmissao?: Date | null;
      formaPagamento?: string | null;
      banco?: string | null;
      iban?: string | null;
      telefone?: string | null;
      email?: string | null;
      morada?: string | null;
      departamento?: { nome: string } | null;
      cargo?: { nome: string } | null;
    },
    ocultarPii: boolean
  ): RhDocumentoColaboradorDto {
    return {
      codigo: f.codigo,
      nome: f.nome,
      nif: ocultarPii ? null : f.nif ?? null,
      documentoNumero: ocultarPii ? null : f.documentoNumero ?? null,
      niss: ocultarPii ? null : f.niss ?? null,
      departamento: f.departamento?.nome ?? null,
      cargo: f.cargo?.nome ?? null,
      categoria: f.categoria ?? null,
      dataAdmissao: f.dataAdmissao ?? null,
      formaPagamento: f.formaPagamento
        ? ROTULO_FORMA_PAGAMENTO[f.formaPagamento] ?? f.formaPagamento
        : null,
      banco: ocultarPii ? null : f.banco ?? null,
      iban: ocultarPii ? null : f.iban ?? null,
      telefone: ocultarPii ? null : f.telefone ?? null,
      email: ocultarPii ? null : f.email ?? null,
      endereco: ocultarPii ? null : f.morada ?? null,
    };
  }

  private async obterEmissor(empresaId: string): Promise<RhDocumentoEmissorDto> {
    const empresa = await this.prisma.empresaConfig.findUnique({ where: { id: empresaId } });
    if (!empresa) {
      throw new RhBusinessRuleError('Empresa emissora não configurada.');
    }
    return {
      nome: empresa.nome,
      nif: empresa.nif,
      endereco: empresa.endereco,
      pais: empresa.pais,
      telefone: empresa.telefone ?? null,
      email: empresa.email ?? null,
      logotipoUrl: empresa.logotipoUrl ?? null,
    };
  }

  private exigirEmpresa(empresaId: string | null | undefined): string {
    if (!empresaId) throw new RhBusinessRuleError('Empresa não identificada na sessão.');
    return empresaId;
  }
}

export const rhDocumentosPrintService = new RhDocumentosPrintService();
