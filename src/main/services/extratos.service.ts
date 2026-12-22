/**
 * @file extratos.service.ts
 * @description Upload, análise e importação de extratos de caixas e bancos
 * (Excel .xlsx ou PDF) para movimentos de tesouraria.
 *
 * O ficheiro é enviado do renderer em base64 e processado em memória no
 * processo principal — não é escrito em disco nem sai da aplicação. A análise
 * devolve uma pré-visualização; a importação só cria movimentos depois de o
 * utilizador confirmar, reutilizando `TesourariaService.criar` para que todas
 * as regras de contas, sessão de caixa, numeração e integração contabilística
 * se apliquem. Duplicados (mesma conta, data, tipo, valor e descrição) são
 * ignorados, o que torna reimportar o mesmo extrato idempotente.
 */

import { PDFParse } from 'pdf-parse';
import type { PrismaClient } from '@prisma/client';
import { prisma as defaultPrisma } from '../database/prisma';
import { BusinessRuleError, NotFoundError, ValidationError } from '../utils/errors';
import {
  analisarExtratoSchema,
  importarExtratoSchema,
  listarImportacoesExtratoSchema,
} from '../validators/extratos.validator';
import type {
  AnalisarExtratoInput,
  ImportarExtratoInput,
  ListarImportacoesExtratoInput,
  FormatoExtrato,
} from '../validators/extratos.validator';
import { parsearExtratoExcel, parsearLinhasTexto } from './extratos.parser';
import type { LinhaExtratoAnalisada } from './extratos.parser';
import { tesourariaService } from './tesouraria.service';
import type { TesourariaService } from './tesouraria.service';

const TAMANHO_MAXIMO = 10 * 1024 * 1024;

export interface ResultadoAnalise {
  nomeArquivo: string;
  formato: FormatoExtrato;
  contaBancariaId: string;
  linhas: LinhaExtratoAnalisada[];
  ignoradas: number;
  totais: { entradas: number; saidas: number; quantidade: number };
}

export interface ResultadoImportacao {
  importacaoId: string;
  totalLinhas: number;
  importados: number;
  duplicados: number;
}

export interface ExtratoImportadoDto {
  id: string;
  empresaId: string;
  contaBancariaId: string;
  contaCodigo: string;
  contaDesignacao: string;
  nomeArquivo: string;
  formato: string;
  totalLinhas: number;
  importados: number;
  duplicados: number;
  utilizadorNome?: string | null;
  criadoEm: string;
}

function normalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

function detetarFormato(nomeArquivo: string): FormatoExtrato {
  const extensao = nomeArquivo.split('.').pop()?.toLowerCase();
  if (extensao === 'xlsx') return 'xlsx';
  if (extensao === 'pdf') return 'pdf';
  throw new ValidationError(
    'Formato não suportado. Envie um extrato em Excel (.xlsx) ou PDF.'
  );
}

function chaveMovimento(data: string, tipo: string, valor: number, descricao: string): string {
  return `${data}|${tipo}|${valor.toFixed(4)}|${normalizar(descricao)}`;
}

/** Remove o prefixo `<nome do ficheiro> — ` guardado em `observacaoExtrato`. */
function descricaoDoExtrato(observacao: string | null): string | null {
  if (!observacao) return null;
  const idx = observacao.indexOf(' — ');
  return idx === -1 ? null : observacao.slice(idx + 3);
}

export class ExtratosService {
  private prisma: PrismaClient;
  private tesouraria: TesourariaService;

  constructor(prismaClient: PrismaClient = defaultPrisma, tesourariaSvc: TesourariaService = tesourariaService) {
    this.prisma = prismaClient;
    this.tesouraria = tesourariaSvc;
  }

  /** Lê o ficheiro, valida o formato e devolve as linhas reconhecidas. */
  async analisar(rawInput: unknown): Promise<ResultadoAnalise> {
    const input: AnalisarExtratoInput = analisarExtratoSchema.parse(rawInput);
    const formato = detetarFormato(input.nomeArquivo);
    const buffer = Buffer.from(input.conteudoBase64, 'base64');

    if (buffer.length === 0) {
      throw new ValidationError('O ficheiro seleccionado está vazio.');
    }
    if (buffer.length > TAMANHO_MAXIMO) {
      throw new ValidationError('O ficheiro excede o limite de 10 MB.');
    }
    if (formato === 'xlsx' && buffer.subarray(0, 2).toString() !== 'PK') {
      throw new ValidationError(
        'O ficheiro não é um Excel válido (.xlsx). Ficheiros .xls antigos devem ser exportados em .xlsx ou PDF.'
      );
    }
    if (formato === 'pdf' && !buffer.subarray(0, 5).toString().startsWith('%PDF-')) {
      throw new ValidationError('O ficheiro não é um PDF válido.');
    }

    await this.verificarConta(input.empresaId, input.contaBancariaId);

    let resultado: { linhas: LinhaExtratoAnalisada[]; ignoradas: number };
    try {
      if (formato === 'xlsx') {
        resultado = await parsearExtratoExcel(buffer);
      } else {
        const parser = new PDFParse({ data: buffer });
        try {
          const texto = await parser.getText();
          resultado = parsearLinhasTexto(texto.text);
        } finally {
          await parser.destroy();
        }
      }
    } catch (erro) {
      if (erro instanceof ValidationError) throw erro;
      throw new ValidationError(
        `Não foi possível ler o extrato: ${erro instanceof Error ? erro.message : 'ficheiro inválido'}`
      );
    }

    if (resultado.linhas.length === 0) {
      throw new ValidationError(
        'Não foram encontrados movimentos no ficheiro. Confirme que o extrato contém data, descrição e valor.'
      );
    }

    const entradas = resultado.linhas
      .filter((l) => l.tipo === 'entrada')
      .reduce((s, l) => s + l.valor, 0);
    const saidas = resultado.linhas
      .filter((l) => l.tipo === 'saida')
      .reduce((s, l) => s + l.valor, 0);

    return {
      nomeArquivo: input.nomeArquivo,
      formato,
      contaBancariaId: input.contaBancariaId,
      linhas: resultado.linhas,
      ignoradas: resultado.ignoradas,
      totais: {
        entradas: Math.round(entradas * 10000) / 10000,
        saidas: Math.round(saidas * 10000) / 10000,
        quantidade: resultado.linhas.length,
      },
    };
  }

  /** Importa as linhas confirmadas na pré-visualização como movimentos da conta. */
  async importar(rawInput: unknown, utilizadorId?: string): Promise<ResultadoImportacao> {
    const input: ImportarExtratoInput = importarExtratoSchema.parse(rawInput);
    const conta = await this.verificarConta(input.empresaId, input.contaBancariaId);

    // Uma caixa só aceita numerário com sessão aberta. Verificar antes de
    // criar qualquer movimento evita uma importação parcial.
    if (conta.tipo === 'caixa') {
      const sessao = await this.prisma.sessaoCaixa.findFirst({
        where: { contaCaixaId: conta.id, empresaId: input.empresaId, estado: 'aberta' },
        select: { id: true },
      });
      if (!sessao) {
        throw new BusinessRuleError(
          `A conta de caixa '${conta.codigo}' não tem sessão aberta. Abra a sessão de caixa antes de importar o extrato.`
        );
      }
    }

    const datas = [...new Set(input.linhas.map((l) => new Date(`${l.data}T00:00:00.000Z`)))];
    const existentes = await this.prisma.movimentoTesouraria.findMany({
      where: {
        empresaId: input.empresaId,
        estado: { not: 'estornado' },
        OR: [{ contaOrigemId: conta.id }, { contaDestinoId: conta.id }],
        data: { in: datas },
      },
      select: {
        data: true,
        tipo: true,
        valor: true,
        descricao: true,
        observacaoExtrato: true,
        contaOrigemId: true,
        contaDestinoId: true,
      },
    });

    const vistos = new Set<string>();
    for (const m of existentes) {
      // Só contabiliza o movimento se tocar a conta importada na direcção certa.
      if (m.tipo === 'saida' && m.contaOrigemId !== conta.id) continue;
      if (m.tipo === 'entrada' && m.contaDestinoId !== conta.id) continue;
      const data = m.data instanceof Date ? m.data.toISOString().slice(0, 10) : String(m.data).slice(0, 10);
      const valor = Number(m.valor);
      const descricoes = [m.descricao, descricaoDoExtrato(m.observacaoExtrato)].filter(
        (d): d is string => Boolean(d && d.trim())
      );
      for (const d of descricoes) {
        vistos.add(chaveMovimento(data, m.tipo, valor, d));
      }
    }

    let importados = 0;
    let duplicados = 0;

    for (let i = 0; i < input.linhas.length; i++) {
      const linha = input.linhas[i];
      const chave = chaveMovimento(linha.data, linha.tipo, linha.valor, linha.descricao);
      if (vistos.has(chave)) {
        duplicados++;
        continue;
      }

      const origemExtrato = `${input.nomeArquivo} — ${linha.descricao}${
        linha.referencia ? ` (${linha.referencia})` : ''
      }`.slice(0, 240);

      try {
        await this.tesouraria.criar({
          empresaId: input.empresaId,
          data: linha.data,
          tipo: linha.tipo,
          contaOrigemId: linha.tipo === 'saida' ? conta.id : null,
          contaDestinoId: linha.tipo === 'entrada' ? conta.id : null,
          valor: linha.valor,
          descricao: linha.descricao,
          observacaoExtrato: origemExtrato,
          conciliado: false,
        });
      } catch (erro) {
        throw new BusinessRuleError(
          `Linha ${i + 1} (${linha.data}): ${erro instanceof Error ? erro.message : 'falha ao criar movimento'}`,
          { linha: i + 1 }
        );
      }
      vistos.add(chave);
      importados++;
    }

    const registo = await this.prisma.extratoImportado.create({
      data: {
        empresaId: input.empresaId,
        contaBancariaId: conta.id,
        nomeArquivo: input.nomeArquivo,
        formato: input.formato,
        totalLinhas: input.linhas.length,
        importados,
        duplicados,
        utilizadorId: utilizadorId ?? null,
      },
    });

    return {
      importacaoId: registo.id,
      totalLinhas: input.linhas.length,
      importados,
      duplicados,
    };
  }

  /** Histórico dos uploads de extratos, para conferência na página. */
  async listarImportacoes(rawInput: unknown): Promise<ExtratoImportadoDto[]> {
    const input: ListarImportacoesExtratoInput = listarImportacoesExtratoSchema.parse(rawInput);
    const registos = await this.prisma.extratoImportado.findMany({
      where: {
        empresaId: input.empresaId,
        ...(input.contaBancariaId ? { contaBancariaId: input.contaBancariaId } : {}),
      },
      include: {
        contaBancaria: { select: { codigo: true, designacao: true } },
        utilizador: { select: { nomeCompleto: true } },
      },
      orderBy: { criadoEm: 'desc' },
      take: 50,
    });

    return registos.map((r) => ({
      id: r.id,
      empresaId: r.empresaId,
      contaBancariaId: r.contaBancariaId,
      contaCodigo: r.contaBancaria.codigo,
      contaDesignacao: r.contaBancaria.designacao,
      nomeArquivo: r.nomeArquivo,
      formato: r.formato.toUpperCase(),
      totalLinhas: r.totalLinhas,
      importados: r.importados,
      duplicados: r.duplicados,
      utilizadorNome: r.utilizador?.nomeCompleto ?? null,
      criadoEm: r.criadoEm.toISOString(),
    }));
  }

  private async verificarConta(empresaId: string, contaBancariaId: string) {
    const conta = await this.prisma.contaBancaria.findFirst({
      where: { id: contaBancariaId, empresaId },
    });
    if (!conta) {
      throw new NotFoundError('Conta bancária ou caixa não encontrada para esta empresa.');
    }
    if (!conta.ativo) {
      throw new BusinessRuleError(`A conta '${conta.codigo}' está inactiva e não pode receber extratos.`);
    }
    return conta;
  }
}

export const extratosService = new ExtratosService();
