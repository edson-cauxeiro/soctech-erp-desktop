/**
 * @file extratos.parser.ts
 * @description Parsing puro de extratos de caixas e bancos em Excel (.xlsx) ou
 * PDF. Não acede à base de dados nem ao sistema de ficheiros: recebe um buffer
 * ou o texto extraído do PDF e devolve linhas normalizadas para pré-visualização
 * e posterior importação como movimentos de tesouraria.
 *
 * Formatos suportados:
 *  - Excel com cabeçalho (Data, Descrição, Débito, Crédito | Valor, Saldo,
 *    Referência) ou sem cabeçalho (linhas no formato usado no PDF);
 *  - PDF com linhas `DD/MM/YYYY <descrição> <valor> [<saldo>]` ou
 *    `DD/MM/YYYY <descrição> <débito> <crédito>`, com vírgula ou ponto decimal
 *    e separadores de milhar ao estilo português ou inglês.
 */

import ExcelJS from 'exceljs';

export type TipoLinhaExtrato = 'entrada' | 'saida';

export interface LinhaExtratoAnalisada {
  /** Data ISO `YYYY-MM-DD`. */
  data: string;
  descricao: string;
  tipo: TipoLinhaExtrato;
  /** Sempre positivo; a direcção vem de `tipo`. */
  valor: number;
  saldo?: number;
  referencia?: string;
}

export interface ResultadoAnaliseExtrato {
  linhas: LinhaExtratoAnalisada[];
  ignoradas: number;
}

const DATA_ISO = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[T\s].*)?$/;
const DATA_PT = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})(?:[T\s].*)?$/;
const RE_DATA_LINHA = /(\d{4}[-/]\d{1,2}[-/]\d{1,2}|\d{1,2}[-/.]\d{1,2}[-/.]\d{2,4})/;
const RE_VALOR = /[(-]?\d{1,3}(?:[ .\u00a0]\d{3})+[.,]\d{2}[)-]?|[(-]?\d+[.,]\d{2}[)-]?/g;

const IGNORAR_LINHA =
  /^(?:total|sald[oa]\s+(?:final|inicial|anterior|aberto)|extrato|pagina|página|page|data\s+descri|n[ºo]\s+|resumo|movimentos\s+de)/i;

/** Normaliza diacríticos e espaços para comparar cabeçalhos. */
function normalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

function diasDoMes(ano: number, mes: number): number {
  return new Date(Date.UTC(ano, mes, 0)).getUTCDate();
}

/** Converte Date, número serial do Excel ou texto para `YYYY-MM-DD`. */
export function parsearData(valor: unknown): string | null {
  if (valor instanceof Date && !Number.isNaN(valor.getTime())) {
    return valor.toISOString().slice(0, 10);
  }
  if (typeof valor === 'number' && Number.isFinite(valor) && valor > 20000 && valor < 80000) {
    return new Date(Math.round((valor - 25569) * 86400 * 1000)).toISOString().slice(0, 10);
  }
  if (typeof valor !== 'string') return null;

  const texto = valor.trim();
  let ano: number;
  let mes: number;
  let dia: number;

  const iso = DATA_ISO.exec(texto);
  if (iso) {
    [ano, mes, dia] = iso.slice(1, 4).map(Number);
  } else {
    const pt = DATA_PT.exec(texto);
    if (!pt) return null;
    const a = Number(pt[1]);
    const b = Number(pt[2]);
    const c = Number(pt[3]);
    // A ambiguidade DD/MM vs MM/DD resolve-se a favor do formato português,
    // salvo quando o primeiro campo é impossível como dia.
    if (a > 12 && b <= 12) {
      dia = a;
      mes = b;
    } else if (b > 12 && a <= 12) {
      mes = a;
      dia = b;
    } else {
      dia = a;
      mes = b;
    }
    ano = c < 100 ? 2000 + c : c;
  }

  if (ano < 1990 || ano > 2100 || mes < 1 || mes > 12 || dia < 1 || dia > diasDoMes(ano, mes)) {
    return null;
  }
  return `${String(ano).padStart(4, '0')}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
}

/**
 * Converte valores monetários em número assinado. Aceita `1.234,56`,
 * `1,234.56`, `1 234,56`, `(123,45)`, `-123,45`, `123,45-` e `D 123,45`.
 * Devolve `null` quando não há um valor válido.
 */
export function parsearValor(valor: unknown): number | null {
  if (typeof valor === 'number') return Number.isFinite(valor) ? valor : null;
  if (typeof valor !== 'string') return null;

  let texto = valor
    .trim()
    .replace(/[\u00a0\s]/g, '')
    .replace(/AOA|KZ|EUR|USD|MZN/gi, '')
    .toUpperCase();

  if (!texto) return null;

  let sinal = 1;
  if (/^\(.*\)$/.test(texto)) {
    sinal = -1;
    texto = texto.slice(1, -1);
  }
  if (/^[+-]/.test(texto) || /[+-]$/.test(texto)) {
    if (texto.startsWith('-') || texto.endsWith('-')) sinal = -1;
    texto = texto.replace(/^[+-]/, '').replace(/[+-]$/, '');
  }
  // Marcadores de débito/crédito antes ou depois do montante.
  if (/^(?:DR|DB|D)(?=\d)/.test(texto)) {
    sinal = -1;
    texto = texto.replace(/^(?:DR|DB|D)(?=\d)/, '');
  } else if (/^(?:CR|C)(?=\d)/.test(texto)) {
    texto = texto.replace(/^(?:CR|C)(?=\d)/, '');
  }
  texto = texto.replace(/(?:DR|DB|D|CR|C)$/, '');

  if (!/^\d[\d.,]*$/.test(texto)) return null;

  const ultimaVirgula = texto.lastIndexOf(',');
  const ultimoPonto = texto.lastIndexOf('.');
  let normalizado: string;

  if (ultimaVirgula !== -1 && ultimoPonto !== -1) {
    const decimal = Math.max(ultimaVirgula, ultimoPonto);
    normalizado = texto.slice(0, decimal).replace(/[.,]/g, '') + '.' + texto.slice(decimal + 1);
  } else if (ultimaVirgula !== -1) {
    normalizado = texto.replace(/\./g, '').replace(/,/g, '.');
  } else if (/^\d{1,3}(\.\d{3})+$/.test(texto)) {
    normalizado = texto.replace(/\./g, '');
  } else {
    normalizado = texto;
  }

  const numero = Number(normalizado);
  return Number.isFinite(numero) ? sinal * numero : null;
}

interface ColunasExcel {
  data: number;
  descricao: number;
  debito: number;
  credito: number;
  valor: number;
  saldo: number;
  referencia: number;
  tipo: number;
}

function classificarColuna(cabecalho: string): keyof ColunasExcel | null {
  const c = normalizar(cabecalho);
  if (!c) return null;
  if (/^data/.test(c)) return 'data';
  if (/^(?:ref|referencia|documento|numero|id|codigo)/.test(c)) return 'referencia';
  if (/^(?:tipo|natureza|sinal)/.test(c)) return 'tipo';
  if (/^(?:debito|saida|retirada)/.test(c)) return 'debito';
  if (/^(?:credito|entrada|deposito)/.test(c)) return 'credito';
  if (/^(?:saldo|balance)/.test(c)) return 'saldo';
  if (/^(?:valor|montante|quantia|amount)/.test(c)) return 'valor';
  if (/descri|historico|conceito|detalhe|observa|beneficiario|entidade|conta|nome/.test(c)) {
    return 'descricao';
  }
  return null;
}

function localizarCabecalho(rows: ExcelJS.Row[]): { index: number; colunas: ColunasExcel } | null {
  const limite = Math.min(rows.length, 20);
  for (let i = 0; i < limite; i++) {
    const colunas: ColunasExcel = {
      data: -1,
      descricao: -1,
      debito: -1,
      credito: -1,
      valor: -1,
      saldo: -1,
      referencia: -1,
      tipo: -1,
    };
    let encontrados = 0;

    rows[i].eachCell({ includeEmpty: false }, (cell, numero) => {
      const campo = classificarColuna(valorTexto(cell.value));
      if (campo && colunas[campo] === -1) {
        colunas[campo] = numero - 1;
        encontrados++;
      }
    });

    if (colunas.data !== -1 && encontrados >= 2) {
      return { index: i, colunas };
    }
  }
  return null;
}

function celula(row: ExcelJS.Row, indice: number): unknown {
  return indice >= 0 ? row.getCell(indice + 1).value : undefined;
}

function textoSeguro(valor: unknown): string {
  if (typeof valor === 'string' || typeof valor === 'number' || typeof valor === 'boolean') {
    return String(valor);
  }
  return '';
}

function valorTexto(valor: unknown): string {
  if (valor == null) return '';
  if (valor instanceof Date) return valor.toISOString().slice(0, 10);
  if (typeof valor === 'object') {
    if ('richText' in valor && Array.isArray(valor.richText)) {
      return valor.richText
        .map((p) => (typeof p === 'object' && p !== null && 'text' in p ? textoSeguro(p.text) : ''))
        .join('');
    }
    if ('text' in valor) return textoSeguro(valor.text);
    if ('result' in valor) return textoSeguro(valor.result);
    if ('hyperlink' in valor) return textoSeguro(valor.hyperlink);
    return '';
  }
  return textoSeguro(valor);
}

function direcaoPorTipo(texto: string): TipoLinhaExtrato | null {
  const t = normalizar(texto);
  if (/^(?:entrada|credito|cred|cr|c|recebimento|deposito)$/.test(t)) return 'entrada';
  if (/^(?:saida|debito|deb|db|d|pagamento|retirada)$/.test(t)) return 'saida';
  return null;
}

function limparDescricao(texto: string): string {
  return texto
    .replace(/[\s;|]+/g, ' ')
    .replace(/^\s*[-–]\s*/, '')
    .trim()
    .slice(0, 240);
}

/** Parsing de um ficheiro Excel (.xlsx) carregado em memória. */
export async function parsearExtratoExcel(buffer: Buffer): Promise<ResultadoAnaliseExtrato> {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer as unknown as ArrayBuffer);

  const folha = workbook.worksheets.find((ws) => ws.rowCount > 0);
  if (!folha) return { linhas: [], ignoradas: 0 };

  const rows: ExcelJS.Row[] = [];
  folha.eachRow({ includeEmpty: false }, (row) => rows.push(row));

  const cabecalho = localizarCabecalho(rows);
  if (!cabecalho) {
    // Sem cabeçalho reconhecível: tenta o parser de linhas sobre o texto das
    // células, tal como nos extratos PDF.
    return parsearLinhasTexto(
      rows
        .map((r) => (Array.isArray(r.values) ? r.values : Object.values(r.values)))
        .map((valores) => valores.map((v) => valorTexto(v)).join(' | '))
        .join('\n')
    );
  }

  const { index, colunas } = cabecalho;
  const linhas: LinhaExtratoAnalisada[] = [];
  let ignoradas = 0;
  let saldoAnterior: number | undefined;

  for (let i = index + 1; i < rows.length; i++) {
    const row = rows[i];
    const valores = row.values;
    if (!Array.isArray(valores) || valores.length <= 1) continue;

    const data = parsearData(celula(row, colunas.data));
    const bruto = [colunas.descricao, colunas.referencia, colunas.debito, colunas.credito, colunas.valor, colunas.saldo]
      .map((idx) => valorTexto(celula(row, idx)))
      .join(' ');
    if (!data) {
      if (normalizar(bruto) && !IGNORAR_LINHA.test(bruto.trim())) ignoradas++;
      continue;
    }

    const saldo = parsearValor(celula(row, colunas.saldo)) ?? undefined;
    const tipoExplicito = direcaoPorTipo(valorTexto(celula(row, colunas.tipo)));
    let valor = 0;
    let tipo: TipoLinhaExtrato | null = null;

    if (colunas.debito !== -1 || colunas.credito !== -1) {
      const debito = Math.abs(parsearValor(celula(row, colunas.debito)) ?? 0);
      const credito = Math.abs(parsearValor(celula(row, colunas.credito)) ?? 0);
      if (credito > 0 && debito === 0) {
        valor = credito;
        tipo = 'entrada';
      } else if (debito > 0 && credito === 0) {
        valor = debito;
        tipo = 'saida';
      } else if (debito > 0 && credito > 0) {
        ignoradas++;
        continue;
      }
    } else if (colunas.valor !== -1) {
      const v = parsearValor(celula(row, colunas.valor));
      if (v != null && v !== 0) {
        valor = Math.abs(v);
        tipo = v < 0 ? 'saida' : 'entrada';
      }
    } else if (saldo != null && saldoAnterior != null && saldo !== saldoAnterior) {
      valor = Math.abs(saldo - saldoAnterior);
      tipo = saldo > saldoAnterior ? 'entrada' : 'saida';
    }

    if (tipoExplicito) tipo = tipoExplicito;
    if (!tipo || valor <= 0) {
      ignoradas++;
      continue;
    }

    const descricao =
      limparDescricao(valorTexto(celula(row, colunas.descricao))) ||
      limparDescricao(valorTexto(celula(row, colunas.referencia))) ||
      'Movimento de extrato';

    linhas.push({
      data,
      descricao,
      tipo,
      valor: Math.round(valor * 10000) / 10000,
      ...(saldo != null ? { saldo } : {}),
      ...(colunas.referencia !== -1 && valorTexto(celula(row, colunas.referencia))
        ? { referencia: valorTexto(celula(row, colunas.referencia)).slice(0, 60) }
        : {}),
    });
    if (saldo != null) saldoAnterior = saldo;
  }

  return { linhas, ignoradas };
}

interface LinhaTexto {
  data: string;
  descricao: string;
  valores: number[];
}

function extrairCamposTexto(linha: string, limiteValores = 2): LinhaTexto | null {
  const matchData = RE_DATA_LINHA.exec(linha);
  if (!matchData) return null;

  const data = parsearData(matchData[1]);
  if (!data) return null;

  const antes = linha.slice(0, matchData.index).trim();
  const depois = linha.slice(matchData.index + matchData[0].length);

  const valores: number[] = [];
  const posicoes: Array<{ valor: number; inicio: number }> = [];
  RE_VALOR.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = RE_VALOR.exec(depois)) !== null) {
    const valor = parsearValor(m[0]);
    if (valor != null) posicoes.push({ valor, inicio: m.index });
  }
  if (posicoes.length === 0) return null;

  // Os últimos montantes da linha são os relevantes; o resto faz parte
  // da descrição (por exemplo uma referência com dígitos e vírgula).
  const relevantes = posicoes.slice(-limiteValores);
  for (const p of relevantes) valores.push(p.valor);
  const corte = relevantes[0].inicio;

  const descricao = limparDescricao(
    [antes, depois.slice(0, corte)].filter(Boolean).join(' ') || depois.slice(0, corte)
  );

  return { data, descricao, valores };
}

/** Parsing do texto extraído de um extrato PDF. */
export function parsearLinhasTexto(texto: string): ResultadoAnaliseExtrato {
  const linhasTexto = texto
    .replace(/\u00a0/g, ' ')
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter(Boolean);

  const temColunasDebitoCredito = /d[ée]bito\s+cr[ée]dito|debito\s+credito/i.test(texto);
  const linhas: LinhaExtratoAnalisada[] = [];
  let ignoradas = 0;
  let saldoAnterior: number | undefined;

  for (const linha of linhasTexto) {
    if (/^--\s*\d+\s+of\s+\d+\s*--$/i.test(linha)) continue;
    if (IGNORAR_LINHA.test(linha)) continue;

    const campos = extrairCamposTexto(linha, temColunasDebitoCredito ? 3 : 2);
    if (!campos) {
      if (RE_DATA_LINHA.test(linha)) ignoradas++;
      continue;
    }

    let tipo: TipoLinhaExtrato | null = null;
    let valor = 0;
    let saldo: number | undefined;

    const descNormalizada = normalizar(campos.descricao);
    const marcaEntrada = /\b(?:credito|entrada|recebimento|deposito|cr)\b/.test(descNormalizada);
    const marcaSaida = /\b(?:debito|saida|pagamento|retirada|db)\b/.test(descNormalizada);

    if (campos.valores.length >= 2 && temColunasDebitoCredito) {
      const [primeiro, segundo] = campos.valores;
      const debito = Math.abs(primeiro);
      const credito = Math.abs(segundo);
      saldo = campos.valores.length >= 3 ? Math.abs(campos.valores[2]) : undefined;
      if (credito > 0 && debito === 0) {
        tipo = 'entrada';
        valor = credito;
      } else if (debito > 0 && credito === 0) {
        tipo = 'saida';
        valor = debito;
      }
    } else if (campos.valores.length >= 2) {
      valor = Math.abs(campos.valores[0]);
      saldo = campos.valores[1];
      tipo = campos.valores[0] < 0 || marcaSaida ? 'saida' : campos.valores[0] > 0 || marcaEntrada ? 'entrada' : null;
      // Quando o sinal não é explícito e existe saldo, a variação do saldo
      // confirma a direcção do movimento.
      if (saldoAnterior != null && saldo !== saldoAnterior && !marcaSaida && !marcaEntrada) {
        tipo = saldo > saldoAnterior ? 'entrada' : 'saida';
      }
    } else if (campos.valores.length === 1) {
      valor = Math.abs(campos.valores[0]);
      tipo = campos.valores[0] < 0 || marcaSaida ? 'saida' : 'entrada';
    }

    if (!tipo || valor <= 0) {
      ignoradas++;
      continue;
    }

    linhas.push({
      data: campos.data,
      descricao: campos.descricao || 'Movimento de extrato',
      tipo,
      valor: Math.round(valor * 10000) / 10000,
      ...(saldo != null ? { saldo } : {}),
    });
    if (saldo != null) saldoAnterior = saldo;
  }

  return { linhas, ignoradas };
}
