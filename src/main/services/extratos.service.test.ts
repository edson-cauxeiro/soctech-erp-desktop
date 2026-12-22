import { describe, it, expect, vi, beforeEach } from 'vitest';
import ExcelJS from 'exceljs';
import PDFDocument from 'pdfkit';
import { ExtratosService } from './extratos.service';
import { BusinessRuleError, ValidationError } from '../utils/errors';

async function criarExcel(linhas: unknown[][]): Promise<string> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Extrato');
  for (const linha of linhas) ws.addRow(linha);
  return Buffer.from(await wb.xlsx.writeBuffer()).toString('base64');
}

async function criarPdf(texto: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument();
    const pedacos: Buffer[] = [];
    doc.on('data', (p: Buffer) => pedacos.push(p));
    doc.on('end', () => resolve(Buffer.concat(pedacos).toString('base64')));
    doc.on('error', reject);
    doc.fontSize(10).text(texto);
    doc.end();
  });
}

describe('ExtratosService', () => {
  let mockPrisma: any;
  let mockTesouraria: any;
  let service: ExtratosService;

  const contaBanco = { id: 'c-banco', codigo: 'BANC-01', tipo: 'banco', ativo: true, empresaId: 'emp-1' };
  const contaCaixa = { id: 'c-caixa', codigo: 'CAIXA-01', tipo: 'caixa', ativo: true, empresaId: 'emp-1' };

  beforeEach(() => {
    mockPrisma = {
      contaBancaria: { findFirst: vi.fn().mockResolvedValue(contaBanco) },
      sessaoCaixa: { findFirst: vi.fn().mockResolvedValue(null) },
      movimentoTesouraria: { findMany: vi.fn().mockResolvedValue([]) },
      extratoImportado: {
        create: vi.fn().mockImplementation(({ data }) => ({ id: 'imp-1', ...data })),
        findMany: vi.fn().mockResolvedValue([]),
      },
    };
    mockTesouraria = { criar: vi.fn().mockResolvedValue({ id: 'mov-1' }) };
    service = new ExtratosService(mockPrisma, mockTesouraria);
  });

  const linhas = [
    { data: '2026-03-12', descricao: 'Transferência recebida', tipo: 'entrada' as const, valor: 150000 },
    { data: '2026-03-13', descricao: 'Pagamento fornecedor', tipo: 'saida' as const, valor: 32500.5 },
  ];

  describe('analisar', () => {
    it('analisa um Excel .xlsx e devolve pré-visualização com totais', async () => {
      const conteudoBase64 = await criarExcel([
        ['Data', 'Descrição', 'Débito', 'Crédito', 'Saldo'],
        ['12/03/2026', 'Transferência recebida', '', '150.000,00', '250.000,00'],
        ['13/03/2026', 'Pagamento fornecedor', '32.500,50', '', '217.499,50'],
      ]);

      const res = await service.analisar({
        empresaId: 'emp-1',
        contaBancariaId: 'c-banco',
        nomeArquivo: 'extrato-marco.xlsx',
        conteudoBase64,
      });

      expect(res.formato).toBe('xlsx');
      expect(res.linhas).toHaveLength(2);
      expect(res.totais).toEqual({ entradas: 150000, saidas: 32500.5, quantidade: 2 });
      expect(mockPrisma.contaBancaria.findFirst).toHaveBeenCalledWith({
        where: { id: 'c-banco', empresaId: 'emp-1' },
      });
    });

    it('analisa um PDF .pdf com texto de extrato', async () => {
      const conteudoBase64 = await criarPdf(
        [
          'EXTRATO BANCARIO',
          'Data Descricao Valor Saldo',
          '12/03/2026 TRANSFERENCIA RECEBIDA 150.000,00 250.000,00',
          '13/03/2026 PAGAMENTO FORNECEDOR -32.500,50 217.499,50',
        ].join('\n')
      );

      const res = await service.analisar({
        empresaId: 'emp-1',
        contaBancariaId: 'c-banco',
        nomeArquivo: 'extrato-marco.pdf',
        conteudoBase64,
      });

      expect(res.formato).toBe('pdf');
      expect(res.linhas).toHaveLength(2);
      expect(res.linhas[0]).toMatchObject({ data: '2026-03-12', tipo: 'entrada', valor: 150000 });
      expect(res.linhas[1]).toMatchObject({ data: '2026-03-13', tipo: 'saida', valor: 32500.5 });
    });

    it('rejeita formatos não suportados e ficheiros inválidos', async () => {
      await expect(
        service.analisar({
          empresaId: 'emp-1',
          contaBancariaId: 'c-banco',
          nomeArquivo: 'extrato.xls',
          conteudoBase64: Buffer.from('qualquer').toString('base64'),
        })
      ).rejects.toThrow(ValidationError);

      await expect(
        service.analisar({
          empresaId: 'emp-1',
          contaBancariaId: 'c-banco',
          nomeArquivo: 'extrato.xlsx',
          conteudoBase64: Buffer.from('não é zip').toString('base64'),
        })
      ).rejects.toThrow(/Excel válido/);
    });

    it('recusa contas inactivas ou de outra empresa', async () => {
      mockPrisma.contaBancaria.findFirst.mockResolvedValue(null);
      const conteudoBase64 = await criarExcel([
        ['Data', 'Descrição', 'Valor'],
        ['12/03/2026', 'Entrada', 100],
      ]);
      await expect(
        service.analisar({ empresaId: 'emp-1', contaBancariaId: 'c-banco', nomeArquivo: 'a.xlsx', conteudoBase64 })
      ).rejects.toThrow(/não encontrada/);
    });
  });

  describe('importar', () => {
    const payload = {
      empresaId: 'emp-1',
      contaBancariaId: 'c-banco',
      nomeArquivo: 'extrato-marco.xlsx',
      formato: 'xlsx' as const,
      linhas,
    };

    it('cria movimentos de tesouraria e regista o upload', async () => {
      const res = await service.importar(payload, 'u-1');

      expect(res).toEqual({ importacaoId: 'imp-1', totalLinhas: 2, importados: 2, duplicados: 0 });
      expect(mockTesouraria.criar).toHaveBeenCalledTimes(2);
      expect(mockTesouraria.criar).toHaveBeenNthCalledWith(1, expect.objectContaining({
        empresaId: 'emp-1',
        contaDestinoId: 'c-banco',
        contaOrigemId: null,
        tipo: 'entrada',
        valor: 150000,
        observacaoExtrato: 'extrato-marco.xlsx — Transferência recebida',
        conciliado: false,
      }));
      expect(mockTesouraria.criar).toHaveBeenNthCalledWith(2, expect.objectContaining({
        contaOrigemId: 'c-banco',
        contaDestinoId: null,
        tipo: 'saida',
        valor: 32500.5,
      }));
      expect(mockPrisma.extratoImportado.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          empresaId: 'emp-1',
          contaBancariaId: 'c-banco',
          nomeArquivo: 'extrato-marco.xlsx',
          formato: 'xlsx',
          totalLinhas: 2,
          importados: 2,
          duplicados: 0,
          utilizadorId: 'u-1',
        }),
      });
    });

    it('ignora movimentos já existentes e duplicados no próprio ficheiro', async () => {
      mockPrisma.movimentoTesouraria.findMany.mockResolvedValue([
        {
          data: new Date('2026-03-12T00:00:00Z'),
          tipo: 'entrada',
          valor: 150000,
          descricao: 'Transferência recebida',
          observacaoExtrato: 'outro-ficheiro.xlsx — Transferência recebida',
          contaOrigemId: null,
          contaDestinoId: 'c-banco',
        },
      ]);

      const res = await service.importar({ ...payload, linhas: [linhas[0], linhas[0], linhas[1]] });

      expect(res).toEqual({ importacaoId: 'imp-1', totalLinhas: 3, importados: 1, duplicados: 2 });
      expect(mockTesouraria.criar).toHaveBeenCalledTimes(1);
      expect(mockTesouraria.criar).toHaveBeenCalledWith(expect.objectContaining({
        descricao: 'Pagamento fornecedor',
      }));
    });

    it('exige sessão aberta antes de importar extrato de caixa', async () => {
      mockPrisma.contaBancaria.findFirst.mockResolvedValue(contaCaixa);
      await expect(service.importar({ ...payload, contaBancariaId: 'c-caixa' })).rejects.toThrow(
        BusinessRuleError
      );
      expect(mockTesouraria.criar).not.toHaveBeenCalled();
      expect(mockPrisma.extratoImportado.create).not.toHaveBeenCalled();
    });

    it('reporta a linha que falhou ao criar movimento', async () => {
      mockTesouraria.criar.mockRejectedValueOnce(new Error('Conta inactiva'));
      await expect(service.importar(payload)).rejects.toThrow(/Linha 1/);
      expect(mockPrisma.extratoImportado.create).not.toHaveBeenCalled();
    });
  });

  describe('listarImportacoes', () => {
    it('devolve o histórico enriquecido com a conta', async () => {
      mockPrisma.extratoImportado.findMany.mockResolvedValue([
        {
          id: 'imp-1',
          empresaId: 'emp-1',
          contaBancariaId: 'c-banco',
          nomeArquivo: 'extrato.xlsx',
          formato: 'xlsx',
          totalLinhas: 3,
          importados: 2,
          duplicados: 1,
          criadoEm: new Date('2026-03-14T10:00:00Z'),
          contaBancaria: { codigo: 'BANC-01', designacao: 'Conta principal' },
          utilizador: { nomeCompleto: 'Administrador' },
        },
      ]);

      const res = await service.listarImportacoes({ empresaId: 'emp-1' });
      expect(res).toEqual([
        expect.objectContaining({
          id: 'imp-1',
          contaCodigo: 'BANC-01',
          formato: 'XLSX',
          importados: 2,
          duplicados: 1,
          utilizadorNome: 'Administrador',
        }),
      ]);
    });
  });
});
