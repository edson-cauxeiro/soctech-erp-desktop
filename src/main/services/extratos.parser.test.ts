import { describe, it, expect } from 'vitest';
import ExcelJS from 'exceljs';
import {
  parsearData,
  parsearValor,
  parsearExtratoExcel,
  parsearLinhasTexto,
} from './extratos.parser';

async function criarExcel(linhas: unknown[][]): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Extrato');
  for (const linha of linhas) ws.addRow(linha);
  const buffer = await wb.xlsx.writeBuffer();
  return Buffer.from(buffer);
}

describe('extratos.parser — datas e valores', () => {
  it('normaliza datas portuguesas, ISO e Excel', () => {
    expect(parsearData('12/03/2026')).toBe('2026-03-12');
    expect(parsearData('5-3-26')).toBe('2026-03-05');
    expect(parsearData('2026-03-12')).toBe('2026-03-12');
    expect(parsearData('12.03.2026 10:22')).toBe('2026-03-12');
    expect(parsearData(new Date('2026-03-12T00:00:00Z'))).toBe('2026-03-12');
    expect(parsearData(46093)).toBe('2026-03-12');
    expect(parsearData('31/02/2026')).toBeNull();
    expect(parsearData('não é data')).toBeNull();
  });

  it('interpreta valores portugueses, ingleses e sinais', () => {
    expect(parsearValor('1.234.567,89')).toBe(1234567.89);
    expect(parsearValor('1,234.56')).toBe(1234.56);
    expect(parsearValor('1 250,50 AOA')).toBe(1250.5);
    expect(parsearValor('-250,00')).toBe(-250);
    expect(parsearValor('(250,00)')).toBe(-250);
    expect(parsearValor('250,00-')).toBe(-250);
    expect(parsearValor('D 75,40')).toBe(-75.4);
    expect(parsearValor('CR 75,40')).toBe(75.4);
    expect(parsearValor('abc')).toBeNull();
  });
});

describe('extratos.parser — Excel', () => {
  it('lê colunas Data/Descrição/Débito/Crédito/Saldo/Referência', async () => {
    const buffer = await criarExcel([
      ['Extrato Bancário — Conta Corrente'],
      ['Data', 'Descrição', 'Débito', 'Crédito', 'Saldo', 'Referência'],
      ['12/03/2026', 'Transferência recebida', '', '150.000,00', '250.000,00', 'TRF-001'],
      ['13/03/2026', 'Pagamento fornecedor', '32.500,50', '', '217.499,50', 'PAG-002'],
      ['14/03/2026', 'Linha sem movimento', '', '', '217.499,50', ''],
      ['', 'TOTAL', '32.500,50', '150.000,00', '', ''],
    ]);

    const res = await parsearExtratoExcel(buffer);
    expect(res.linhas).toEqual([
      {
        data: '2026-03-12',
        descricao: 'Transferência recebida',
        tipo: 'entrada',
        valor: 150000,
        saldo: 250000,
        referencia: 'TRF-001',
      },
      {
        data: '2026-03-13',
        descricao: 'Pagamento fornecedor',
        tipo: 'saida',
        valor: 32500.5,
        saldo: 217499.5,
        referencia: 'PAG-002',
      },
    ]);
    expect(res.ignoradas).toBeGreaterThanOrEqual(1);
  });

  it('lê coluna Valor assinada e ignora linhas inválidas', async () => {
    const buffer = await criarExcel([
      ['Data', 'Conceito', 'Valor', 'Saldo'],
      ['2026-04-01', 'Depósito em numerário', 5000, 12000],
      ['2026-04-02', 'Levantamento Multicaixa', -1500.75, 10499.25],
      ['2026-04-03', 'Sem valor', null, 10499.25],
    ]);

    const res = await parsearExtratoExcel(buffer);
    expect(res.linhas).toHaveLength(2);
    expect(res.linhas[0]).toMatchObject({ tipo: 'entrada', valor: 5000, saldo: 12000 });
    expect(res.linhas[1]).toMatchObject({ tipo: 'saida', valor: 1500.75, saldo: 10499.25 });
    expect(res.ignoradas).toBeGreaterThanOrEqual(1);
  });

  it('usa o parser de texto quando não reconhece cabeçalho', async () => {
    const buffer = await criarExcel([
      ['12/03/2026 Transferência recebida 150.000,00'],
      ['13/03/2026 Pagamento fornecedor -32.500,50'],
    ]);

    const res = await parsearExtratoExcel(buffer);
    expect(res.linhas).toHaveLength(2);
    expect(res.linhas[0]).toMatchObject({ data: '2026-03-12', tipo: 'entrada', valor: 150000 });
    expect(res.linhas[1]).toMatchObject({ data: '2026-03-13', tipo: 'saida', valor: 32500.5 });
  });
});

describe('extratos.parser — PDF (texto extraído)', () => {
  it('lê linhas Data Descrição Valor Saldo e ignora rodapés', () => {
    const texto = [
      'EXTRATO DE CONTA CORRENTE',
      'Data Descrição Valor Saldo',
      '12/03/2026 TRANSFERENCIA RECEBIDA 150.000,00 250.000,00',
      '13/03/2026 PAGAMENTO FORNECEDOR -32.500,50 217.499,50',
      'TOTAL 117.499,50',
      '-- 1 of 1 --',
    ].join('\n');

    const res = parsearLinhasTexto(texto);
    expect(res.linhas).toHaveLength(2);
    expect(res.linhas[0]).toMatchObject({
      data: '2026-03-12',
      descricao: 'TRANSFERENCIA RECEBIDA',
      tipo: 'entrada',
      valor: 150000,
      saldo: 250000,
    });
    expect(res.linhas[1]).toMatchObject({
      data: '2026-03-13',
      descricao: 'PAGAMENTO FORNECEDOR',
      tipo: 'saida',
      valor: 32500.5,
      saldo: 217499.5,
    });
  });

  it('lê colunas Débito e Crédito em texto de PDF', () => {
    const texto = [
      'Data Descrição Débito Crédito Saldo',
      '01/04/2026 DEPÓSITO 0,00 5.000,00 12.000,00',
      '02/04/2026 LEVANTAMENTO 1.500,75 0,00 10.499,25',
    ].join('\n');

    const res = parsearLinhasTexto(texto);
    expect(res.linhas).toHaveLength(2);
    expect(res.linhas[0]).toMatchObject({ tipo: 'entrada', valor: 5000, saldo: 12000 });
    expect(res.linhas[1]).toMatchObject({ tipo: 'saida', valor: 1500.75, saldo: 10499.25 });
  });
});
