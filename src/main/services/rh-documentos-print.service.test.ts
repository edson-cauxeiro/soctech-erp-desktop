import { describe, expect, it, vi } from 'vitest';
import type { PrismaClient } from '@prisma/client';
import { RhDocumentosPrintService } from './rh-documentos-print.service';
import { RhBusinessRuleError, RhNotFoundError } from '../utils/rh-errors';

function criarPrismaMock(overrides?: Partial<Record<string, unknown>>) {
  const empresaMock = {
    id: 'emp-1',
    nome: 'Sociedade Exemplo Angola, Lda.',
    nif: '5000123456',
    endereco: 'Rua da Missão, 42, Luanda',
    pais: 'AO',
    telefone: '+244 923 000 000',
    email: 'geral@exemplo.ao',
    logotipoUrl: 'https://exemplo.ao/logo.png',
  };

  const funcionarioMock = {
    codigo: '001',
    nome: 'Ana Maria Neto',
    nif: '001234567LA041',
    documentoNumero: '001234567LA041',
    niss: '11223344',
    categoria: 'Técnica Sénior',
    dataAdmissao: new Date('2023-02-01'),
    formaPagamento: 'TRANSFERENCIA',
    banco: 'BAI',
    iban: 'AO06004000001234567890123',
    telefone: '923111222',
    email: 'ana@exemplo.ao',
    morada: 'Talatona, Luanda',
    departamento: { nome: 'Financeiro' },
    cargo: { nome: 'Contabilista' },
  };

  const processamentoMock = {
    id: 'proc-1',
    tipo: 'VENCIMENTO',
    sequencia: 1,
    modo: 'INDIVIDUAL',
    manual: false,
    estado: 'PROCESSADO',
    dataProcessamento: new Date('2026-03-28'),
    dataLimiteFaltasHE: null,
    diasProcessados: 22,
    moeda: 'AOA',
    totalRemuneracoes: '250000.0000',
    totalDescontos: '25000.0000',
    totalEncargos: '20000.0000',
    liquido: '225000.0000',
    baseINSS: '250000.0000',
    baseIRT: '242500.0000',
    inssTrabalhador: '7500.0000',
    inssPatronal: '20000.0000',
    irt: '17500.0000',
    irtEscalaoId: 'esc-1',
    motivoAnulacao: null,
    periodo: { codigo: 'P03', ano: 2026, mes: 3 },
    funcionario: funcionarioMock,
    itens: [
      {
        codigo: 'R001',
        descricao: 'Salário Base',
        tipo: 'REMUNERACAO',
        origem: 'AUTOMATICO',
        quantidade: 22,
        valorUnitario: '11363.6364',
        valor: '250000.0000',
        incideIRT: true,
        incideINSS: true,
      },
      {
        codigo: 'D001',
        descricao: 'INSS Trabalhador (3%)',
        tipo: 'DESCONTO',
        origem: 'AUTOMATICO',
        quantidade: null,
        valorUnitario: null,
        valor: '7500.0000',
        incideIRT: false,
        incideINSS: false,
      },
    ],
    recibo: null,
  };

  const base = {
    empresaConfig: {
      findUnique: vi.fn().mockResolvedValue(empresaMock),
    },
    rhRecibo: {
      findFirst: vi.fn().mockResolvedValue({
        id: 'rec-1',
        serie: 'REC',
        ano: 2026,
        numero: 7,
        estado: 'EMITIDO',
        emitidoEm: new Date('2026-03-28'),
        impressoes: 1,
        anuladoEm: null,
        processamento: processamentoMock,
      }),
    },
    rhProcessamento: {
      findFirst: vi.fn().mockResolvedValue(processamentoMock),
    },
    rhEscalaoIRT: {
      findUnique: vi.fn().mockResolvedValue({
        ordem: 3,
        rendimentoDe: '150001',
        rendimentoAte: '300000',
        parcelaFixa: '12500',
        taxa: '16',
        excessoDe: '150000',
      }),
    },
    rhPagamento: {
      findFirst: vi.fn().mockResolvedValue({
        id: 'pag-1',
        formaPagamento: 'TRANSFERENCIA',
        valor: '225000.0000',
        valorPago: '225000.0000',
        estado: 'PAGO',
        dataPagamento: new Date('2026-03-30'),
        createdAt: new Date('2026-03-28'),
        referencia: 'TRF-2026-009',
        motivoEstorno: null,
        funcionario: funcionarioMock,
        processamento: {
          tipo: 'VENCIMENTO',
          sequencia: 1,
          moeda: 'AOA',
          periodo: { codigo: 'P03', ano: 2026 },
        },
        ordem: { numero: 12, banco: 'BAI' },
      }),
    },
    rhOrdemPagamento: {
      findFirst: vi.fn().mockResolvedValue({
        id: 'ord-1',
        numero: 12,
        banco: 'BAI',
        formaPagamento: 'TRANSFERENCIA',
        estado: 'ENVIADA',
        totalValor: '450000.0000',
        createdAt: new Date('2026-03-29'),
        pagamentos: [
          {
            id: 'pag-1',
            valor: '225000.0000',
            valorPago: '225000.0000',
            estado: 'PAGO',
            referencia: 'TRF-1',
            funcionario: { codigo: '001', nome: 'Ana Maria Neto', banco: 'BAI', iban: 'AO06...' },
          },
        ],
      }),
    },
    rhMarcacaoFerias: {
      findFirst: vi.fn().mockResolvedValue({
        id: 'fer-1',
        ano: 2026,
        dataInicio: new Date('2026-08-03'),
        dataFim: new Date('2026-08-24'),
        dias: 22,
        estado: 'APROVADA',
        observacao: 'Férias anuais',
        createdAt: new Date('2026-03-10'),
        funcionario: funcionarioMock,
      }),
    },
    ...overrides,
  };

  return base as unknown as PrismaClient;
}

describe('RhDocumentosPrintService', () => {
  it('constrói modelo A4 completo para recibo de vencimento com dados reais da empresa', async () => {
    const svc = new RhDocumentosPrintService(criarPrismaMock());
    const doc = await svc.obterReciboImprimivel('rec-1', 'emp-1', true);

    expect(doc.tipoDocumento).toBe('RECIBO_VENCIMENTO');
    expect(doc.tituloDocumento).toBe('RECIBO DE VENCIMENTO');
    expect(doc.numero).toBe('REC/2026/0007');
    expect(doc.emissor.nome).toBe('Sociedade Exemplo Angola, Lda.');
    expect(doc.emissor.logotipoUrl).toBe('https://exemplo.ao/logo.png');
    expect(doc.colaborador?.nome).toBe('Ana Maria Neto');
    expect(doc.colaborador?.iban).toBe('AO06004000001234567890123');
    expect(doc.linhas).toHaveLength(2);
    expect(doc.impostos?.escalaoIrt?.ordem).toBe(3);
    expect(doc.totais?.liquido).toBe(225000);
    expect(doc.totais?.ocultarValores).toBe(false);
  });

  it('oculta valores salariais e PII quando podeVerSalarios é false', async () => {
    const svc = new RhDocumentosPrintService(criarPrismaMock());
    const doc = await svc.obterReciboImprimivel('rec-1', 'emp-1', false);

    expect(doc.totais?.ocultarValores).toBe(true);
    expect(doc.totais?.liquido).toBe(0);
    expect(doc.impostos).toBeNull();
    expect(doc.colaborador?.nif).toBeNull();
    expect(doc.colaborador?.iban).toBeNull();
    expect(doc.linhas?.[0].valor).toBe(0);
  });

  it('constrói lote de recibos na ordem pedida', async () => {
    const svc = new RhDocumentosPrintService(criarPrismaMock());
    const docs = await svc.obterRecibosLoteImprimiveis(['rec-1', 'rec-1'], 'emp-1', true);

    expect(docs).toHaveLength(2);
    expect(docs[0].numero).toBe('REC/2026/0007');
  });

  it('constrói demonstrativo de processamento salarial', async () => {
    const svc = new RhDocumentosPrintService(criarPrismaMock());
    const doc = await svc.obterProcessamentoImprimivel('proc-1', 'emp-1', true);

    expect(doc.tipoDocumento).toBe('PROCESSAMENTO_RH');
    expect(doc.numero).toBe('PROC-P03/2026-#1');
    expect(doc.totais?.totalRemuneracoes).toBe(250000);
  });

  it('constrói comprovativo de pagamento ao funcionário', async () => {
    const svc = new RhDocumentosPrintService(criarPrismaMock());
    const doc = await svc.obterPagamentoImprimivel('pag-1', 'emp-1', true);

    expect(doc.tipoDocumento).toBe('COMPROVATIVO_PAGAMENTO_RH');
    expect(doc.tituloDocumento).toBe('COMPROVATIVO DE PAGAMENTO');
    expect(doc.totais?.valorPago).toBe(225000);
    expect(doc.pagamentoInfo?.ordemNumero).toBe(12);
  });

  it('constrói ordem de pagamento em lote', async () => {
    const svc = new RhDocumentosPrintService(criarPrismaMock());
    const doc = await svc.obterOrdemPagamentoImprimivel('ord-1', 'emp-1', true);

    expect(doc.tipoDocumento).toBe('ORDEM_PAGAMENTO_RH');
    expect(doc.numero).toBe('OP-0012');
    expect(doc.itensOrdem).toHaveLength(1);
    expect(doc.totais?.valorTotal).toBe(450000);
  });

  it('constrói declaração de marcação de férias', async () => {
    const svc = new RhDocumentosPrintService(criarPrismaMock());
    const doc = await svc.obterFeriasMarcacaoImprimivel('fer-1', 'emp-1');

    expect(doc.tipoDocumento).toBe('MARCACAO_FERIAS_RH');
    expect(doc.tituloDocumento).toBe('DECLARAÇÃO DE MARCAÇÃO DE FÉRIAS');
    expect(doc.ferias?.dias).toBe(22);
    expect(doc.ferias?.estado).toBe('Aprovada');
  });

  it('lança erro quando o recibo não existe ou falta empresa na sessão', async () => {
    const prisma = criarPrismaMock({
      rhRecibo: { findFirst: vi.fn().mockResolvedValue(null) },
    });
    const svc = new RhDocumentosPrintService(prisma);

    await expect(svc.obterReciboImprimivel('inexistente', 'emp-1', true)).rejects.toThrow(RhNotFoundError);
    await expect(svc.obterReciboImprimivel('rec-1', null, true)).rejects.toThrow(RhBusinessRuleError);
  });
});
