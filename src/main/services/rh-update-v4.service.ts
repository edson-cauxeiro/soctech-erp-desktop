/**
 * @file rh-update-v4.service.ts
 * @description Serviços do RH Update v4 (dashboard + novos submódulos).
 *
 * Cobre: dashboard, sinistralidade, tarefas (com execução), património
 * (com atribuição), formação, missões, processos disciplinares,
 * recrutamento (vagas/candidaturas), declarações emitidas e ficha extra
 * (formação académica / experiência profissional).
 *
 * Regras transversais:
 *  - isolamento por empresa (ADR-009);
 *  - auditoria append-only em cada escrita;
 *  - validação Zod feita aqui (fronteira de serviço).
 */

import { Prisma } from '@prisma/client';
import type { PrismaClient } from '@prisma/client';
import { prisma as defaultPrisma } from '../database/prisma';
import { auditService, type AuditService } from './audit.service';
import { RhBusinessRuleError, RhNotFoundError } from '../utils/rh-errors';
import {
  criarRhDeclaracaoSchema,
  rhPatrimonioAtribuirSchema,
  rhTarefaExecucaoSchema,
  rhV4AtualizarSchema,
  rhV4CriarSchema,
  rhV4DashboardSchema,
  rhV4ListarSchema,
  rhV4RemoverSchema,
  type RhV4AtualizarInput,
  type RhV4CriarInput,
  type RhV4ListarInput,
  type RhV4RemoverInput,
} from '../validators/rh.validator';

interface NomeRef {
  id: string;
  nome: string;
}

function inicioDia(data: Date): Date {
  const d = new Date(data);
  d.setHours(0, 0, 0, 0);
  return d;
}

function fimDia(data: Date): Date {
  const d = new Date(data);
  d.setHours(23, 59, 59, 999);
  return d;
}

function addDias(data: Date, dias: number): Date {
  const d = new Date(data);
  d.setDate(d.getDate() + dias);
  return d;
}

function inicioMes(data: Date): Date {
  return new Date(data.getFullYear(), data.getMonth(), 1, 0, 0, 0, 0);
}

function fimMes(data: Date): Date {
  return new Date(data.getFullYear(), data.getMonth() + 1, 0, 23, 59, 59, 999);
}

function diasUteisMes(data: Date): number {
  const ano = data.getFullYear();
  const mes = data.getMonth();
  const ultimo = new Date(ano, mes + 1, 0).getDate();
  let total = 0;
  for (let dia = 1; dia <= ultimo; dia += 1) {
    const dow = new Date(ano, mes, dia).getDay();
    if (dow !== 0 && dow !== 6) total += 1;
  }
  return total;
}

function num(v: unknown): number | null {
  if (v === null || v === undefined) return null;
  if (typeof v === 'number') return v;
  if (typeof (v as { toNumber?: () => number }).toNumber === 'function') {
    return (v as { toNumber: () => number }).toNumber();
  }
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function normalizarDecimal<T extends Record<string, unknown>>(
  row: T,
  campos: string[],
): T {
  const out = { ...row } as Record<string, unknown>;
  for (const campo of campos) {
    if (campo in out) out[campo] = num(out[campo]);
  }
  return out as T;
}

function contemBI(tipo: string): boolean {
  return tipo.toLowerCase().includes('bi');
}

function fmtData(data: Date | null | undefined): string {
  if (!data) return '—';
  return new Date(data).toLocaleDateString('pt-PT');
}

export class RhUpdateV4Service {
  private prisma: PrismaClient;
  private audit: AuditService;

  constructor(prismaClient: PrismaClient = defaultPrisma, audit: AuditService = auditService) {
    this.prisma = prismaClient;
    this.audit = audit;
  }

  private exigirEmpresa(empresaId: string | null): string {
    if (!empresaId) {
      throw new RhBusinessRuleError('A sessão não está associada a uma empresa.');
    }
    return empresaId;
  }

  // ── Dashboard ────────────────────────────────────────────────────────────

  public async dashboard(empresaId: string | null, diasAntecedencia = 30) {
    const empresa = this.exigirEmpresa(empresaId);
    const opts = rhV4DashboardSchema.parse({ diasAntecedencia });
    const dias = opts.diasAntecedencia;

    const hoje = inicioDia(new Date());
    const limite = fimDia(addDias(hoje, dias));
    const mesInicio = inicioMes(hoje);
    const mesFim = fimMes(hoje);

    const [
      totalFuncionarios,
      ativos,
      inativos,
      masculinos,
      femininos,
      contratos,
      documentos,
      acidentes,
      acidentesPeriodo,
      ausenciasMes,
      funcionariosPorDepto,
      departamentos,
    ] = await Promise.all([
      this.prisma.rhFuncionario.count({ where: { empresaId: empresa } }),
      this.prisma.rhFuncionario.count({ where: { empresaId: empresa, estado: 'ATIVO' } }),
      this.prisma.rhFuncionario.count({
        where: { empresaId: empresa, estado: { in: ['INATIVO', 'CESSADO'] } },
      }),
      this.prisma.rhFuncionario.count({ where: { empresaId: empresa, genero: 'MASCULINO' } }),
      this.prisma.rhFuncionario.count({ where: { empresaId: empresa, genero: 'FEMININO' } }),
      this.prisma.rhContrato.findMany({
        where: {
          funcionario: { empresaId: empresa },
          estado: 'ATIVO',
          dataFim: { not: null, gte: hoje, lte: limite },
        },
        select: {
          id: true,
          dataFim: true,
          funcionario: { select: { nome: true } },
        },
        orderBy: { dataFim: 'asc' },
      }),
      this.prisma.rhFuncionarioDocumento.findMany({
        where: {
          funcionario: { empresaId: empresa },
          dataValidade: { not: null, gte: hoje, lte: limite },
        },
        select: {
          id: true,
          tipo: true,
          dataValidade: true,
          funcionario: { select: { nome: true } },
        },
        orderBy: { dataValidade: 'asc' },
      }),
      this.prisma.rhSinistralidade.count({ where: { empresaId: empresa } }),
      this.prisma.rhSinistralidade.count({
        where: { empresaId: empresa, dataOcorrencia: { gte: mesInicio, lte: mesFim } },
      }),
      this.prisma.rhAusencia.findMany({
        where: {
          funcionario: { empresaId: empresa },
          estado: 'APROVADO',
          dataInicio: { lte: mesFim },
          dataFim: { gte: mesInicio },
        },
        select: { dias: true },
      }),
      this.prisma.rhFuncionario.groupBy({
        by: ['departamentoId'],
        where: { empresaId: empresa },
        _count: { _all: true },
      }),
      this.prisma.rhDepartamento.findMany({
        where: { empresaId: empresa },
        select: { id: true, nome: true },
      }),
    ]);

    const ativosPorDepto = await this.prisma.rhFuncionario.groupBy({
      by: ['departamentoId'],
      where: { empresaId: empresa, estado: 'ATIVO' },
      _count: { _all: true },
    });

    const deptoNome = new Map<string, string>(departamentos.map((d) => [d.id, d.nome]));
    const ativosMap = new Map<string, number>(
      ativosPorDepto.map((r) => [r.departamentoId ?? '__null__', r._count._all]),
    );

    const porDepartamento = funcionariosPorDepto.map((r) => {
      const key = r.departamentoId ?? '__null__';
      return {
        departamentoId: r.departamentoId,
        nome: r.departamentoId
          ? deptoNome.get(r.departamentoId) ?? 'Sem departamento'
          : 'Sem departamento',
        total: r._count._all,
        ativos: ativosMap.get(key) ?? 0,
      };
    });

    const diasAusencia = ausenciasMes.reduce((acc, a) => acc + (num(a.dias) ?? 0), 0);
    const diasTeoricos = ativos * diasUteisMes(hoje);
    const taxaAbsentismo =
      diasTeoricos > 0 ? Math.round((diasAusencia / diasTeoricos) * 100 * 100) / 100 : 0;

    const alertasContratos = contratos.map((c) => ({
      tipo: 'CONTRATO' as const,
      id: c.id,
      nome: c.funcionario.nome,
      descricao: `Contrato a terminar em ${fmtData(c.dataFim)}`,
      data: c.dataFim as Date,
    }));

    const alertasDocumentos = documentos
      .filter((d) => contemBI(d.tipo))
      .map((d) => ({
        tipo: 'DOCUMENTO' as const,
        id: d.id,
        nome: d.funcionario.nome,
        descricao: `${d.tipo} a expirar em ${fmtData(d.dataValidade)}`,
        data: d.dataValidade as Date,
      }));

    const alertas = [...alertasContratos, ...alertasDocumentos].sort(
      (a, b) => new Date(a.data).getTime() - new Date(b.data).getTime(),
    );

    return {
      totalFuncionarios,
      ativos,
      inativos,
      masculinos,
      femininos,
      contratosAVencer: contratos.length,
      documentosAVencer: alertasDocumentos.length,
      acidentes,
      acidentesPeriodo,
      taxaAbsentismo,
      diasAusencia,
      diasTeoricos,
      porDepartamento,
      alertas,
      diasAntecedencia: dias,
    };
  }

  // ── Helpers de isolamento / resolução ────────────────────────────────────

  private async idsFuncionariosEmpresa(empresaId: string): Promise<string[]> {
    const rows = await this.prisma.rhFuncionario.findMany({
      where: { empresaId },
      select: { id: true },
    });
    return rows.map((r) => r.id);
  }

  private async exigirFuncionarioDaEmpresa(funcionarioId: string, empresaId: string): Promise<NomeRef> {
    const row = await this.prisma.rhFuncionario.findFirst({
      where: { id: funcionarioId, empresaId },
      select: { id: true, nome: true },
    });
    if (!row) throw new RhNotFoundError('Funcionário não encontrado nesta empresa.');
    return row;
  }

  private async exigirDepartamentoDaEmpresa(departamentoId: string, empresaId: string): Promise<NomeRef> {
    const row = await this.prisma.rhDepartamento.findFirst({
      where: { id: departamentoId, empresaId },
      select: { id: true, nome: true },
    });
    if (!row) throw new RhNotFoundError('Departamento não encontrado nesta empresa.');
    return row;
  }

  private async exigirVagaDaEmpresa(vagaId: string, empresaId: string): Promise<{ id: string; titulo: string }> {
    const row = await this.prisma.rhRecrutamentoVaga.findFirst({
      where: { id: vagaId, empresaId },
      select: { id: true, titulo: true },
    });
    if (!row) throw new RhNotFoundError('Vaga não encontrada nesta empresa.');
    return row;
  }

  private async exigirPatrimonioDaEmpresa(patrimonioId: string, empresaId: string): Promise<{ id: string; nome: string }> {
    const row = await this.prisma.rhPatrimonio.findFirst({
      where: { id: patrimonioId, empresaId },
      select: { id: true, nome: true },
    });
    if (!row) throw new RhNotFoundError('Património não encontrado nesta empresa.');
    return row;
  }

  private async exigirTarefaDaEmpresa(tarefaId: string, empresaId: string): Promise<{ id: string; titulo: string; estado: string }> {
    const row = await this.prisma.rhTarefa.findFirst({
      where: { id: tarefaId, empresaId },
      select: { id: true, titulo: true, estado: true },
    });
    if (!row) throw new RhNotFoundError('Tarefa não encontrada nesta empresa.');
    return row;
  }

  private async nomesFuncionarios(ids: string[]): Promise<Map<string, string>> {
    const uniq = Array.from(new Set(ids.filter(Boolean)));
    if (uniq.length === 0) return new Map();
    const rows = await this.prisma.rhFuncionario.findMany({ where: { id: { in: uniq } }, select: { id: true, nome: true } });
    return new Map(rows.map((r) => [r.id, r.nome]));
  }

  private async nomesDepartamentos(ids: string[]): Promise<Map<string, string>> {
    const uniq = Array.from(new Set(ids.filter(Boolean)));
    if (uniq.length === 0) return new Map();
    const rows = await this.prisma.rhDepartamento.findMany({ where: { id: { in: uniq } }, select: { id: true, nome: true } });
    return new Map(rows.map((r) => [r.id, r.nome]));
  }

  private async titulosVagas(ids: string[]): Promise<Map<string, string>> {
    const uniq = Array.from(new Set(ids.filter(Boolean)));
    if (uniq.length === 0) return new Map();
    const rows = await this.prisma.rhRecrutamentoVaga.findMany({ where: { id: { in: uniq } }, select: { id: true, titulo: true } });
    return new Map(rows.map((r) => [r.id, r.titulo]));
  }

  private async obterEmpresaNome(empresaId: string): Promise<string | null> {
    const row = await this.prisma.empresaConfig.findUnique({ where: { id: empresaId }, select: { nome: true } });
    return row?.nome ?? null;
  }

  // ── Listar (genérico) ────────────────────────────────────────────────────

  public async listar(empresaId: string | null, input: RhV4ListarInput): Promise<{ total: number; items: unknown[] }> {
    const empresa = this.exigirEmpresa(empresaId);
    const f = rhV4ListarSchema.parse(input);
    const skip = f.skip ?? 0;
    const take = f.take ?? 50;

    switch (f.entidade) {
      case 'sinistralidade': {
        const where: Prisma.RhSinistralidadeWhereInput = {
          empresaId: empresa,
          ...(f.funcionarioId ? { funcionarioId: f.funcionarioId } : {}),
          ...(f.departamentoId ? { departamentoId: f.departamentoId } : {}),
          ...(f.estado ? { estado: f.estado } : {}),
          ...(f.search
            ? {
                OR: [
                  { tipo: { contains: f.search, mode: 'insensitive' } },
                  { descricao: { contains: f.search, mode: 'insensitive' } },
                  { local: { contains: f.search, mode: 'insensitive' } },
                ],
              }
            : {}),
        };
        const [total, items] = await this.prisma.$transaction([
          this.prisma.rhSinistralidade.count({ where }),
          this.prisma.rhSinistralidade.findMany({ where, orderBy: { dataOcorrencia: 'desc' }, skip, take }),
        ]);
        const nomes = await this.nomesFuncionarios(items.map((i) => i.funcionarioId ?? '').filter(Boolean));
        const deps = await this.nomesDepartamentos(items.map((i) => i.departamentoId ?? '').filter(Boolean));
        return {
          total,
          items: items.map((i) => ({
            ...i,
            funcionarioNome: i.funcionarioId ? nomes.get(i.funcionarioId) ?? null : null,
            departamentoNome: i.departamentoId ? deps.get(i.departamentoId) ?? null : null,
          })),
        };
      }
      case 'tarefa': {
        const where: Prisma.RhTarefaWhereInput = {
          empresaId: empresa,
          ...(f.departamentoId ? { departamentoId: f.departamentoId } : {}),
          ...(f.estado ? { estado: f.estado } : {}),
          ...(f.search
            ? {
                OR: [
                  { titulo: { contains: f.search, mode: 'insensitive' } },
                  { descricao: { contains: f.search, mode: 'insensitive' } },
                ],
              }
            : {}),
        };
        const [total, items] = await this.prisma.$transaction([
          this.prisma.rhTarefa.count({ where }),
          this.prisma.rhTarefa.findMany({
            where,
            orderBy: [{ dataPrevista: 'asc' }, { createdAt: 'desc' }],
            skip,
            take,
            include: { execucoes: true },
          }),
        ]);
        const deps = await this.nomesDepartamentos(items.map((i) => i.departamentoId ?? '').filter(Boolean));
        const execFuncIds = items.flatMap((i) => i.execucoes.map((e) => e.funcionarioId));
        const nomes = await this.nomesFuncionarios(execFuncIds);
        return {
          total,
          items: items.map((i) => ({
            ...i,
            departamentoNome: i.departamentoId ? deps.get(i.departamentoId) ?? null : null,
            execucoes: i.execucoes.map((e) => ({
              ...e,
              funcionarioNome: nomes.get(e.funcionarioId) ?? null,
            })),
          })),
        };
      }
      case 'patrimonio': {
        const where: Prisma.RhPatrimonioWhereInput = {
          empresaId: empresa,
          ...(f.estado ? { estado: f.estado } : {}),
          ...(f.search
            ? {
                OR: [
                  { codigo: { contains: f.search, mode: 'insensitive' } },
                  { nome: { contains: f.search, mode: 'insensitive' } },
                  { tipo: { contains: f.search, mode: 'insensitive' } },
                ],
              }
            : {}),
        };
        const [total, items] = await this.prisma.$transaction([
          this.prisma.rhPatrimonio.count({ where }),
          this.prisma.rhPatrimonio.findMany({
            where,
            orderBy: { createdAt: 'desc' },
            skip,
            take,
            include: { atribuicoes: { orderBy: { dataAtribuicao: 'desc' } } },
          }),
        ]);
        const funcIds = items.flatMap((i) => i.atribuicoes.map((a) => a.funcionarioId ?? '').filter(Boolean));
        const depIds = items.flatMap((i) => i.atribuicoes.map((a) => a.departamentoId ?? '').filter(Boolean));
        const nomes = await this.nomesFuncionarios(funcIds);
        const deps = await this.nomesDepartamentos(depIds);
        return {
          total,
          items: items.map((i) => ({
            ...normalizarDecimal(i as unknown as Record<string, unknown>, ['valor']),
            atribuicoes: i.atribuicoes.map((a) => ({
              ...a,
              funcionarioNome: a.funcionarioId ? nomes.get(a.funcionarioId) ?? null : null,
              departamentoNome: a.departamentoId ? deps.get(a.departamentoId) ?? null : null,
            })),
          })),
        };
      }
      case 'formacao': {
        const where: Prisma.RhFormacaoWhereInput = {
          empresaId: empresa,
          ...(f.departamentoId ? { departamentoId: f.departamentoId } : {}),
          ...(f.estado ? { estado: f.estado } : {}),
          ...(f.search
            ? {
                OR: [
                  { titulo: { contains: f.search, mode: 'insensitive' } },
                  { descricao: { contains: f.search, mode: 'insensitive' } },
                ],
              }
            : {}),
        };
        const [total, items] = await this.prisma.$transaction([
          this.prisma.rhFormacao.count({ where }),
          this.prisma.rhFormacao.findMany({ where, orderBy: { dataInicio: 'desc' }, skip, take }),
        ]);
        const deps = await this.nomesDepartamentos(items.map((i) => i.departamentoId ?? '').filter(Boolean));
        return {
          total,
          items: items.map((i) => ({
            ...i,
            departamentoNome: i.departamentoId ? deps.get(i.departamentoId) ?? null : null,
          })),
        };
      }
      case 'missao': {
        const where: Prisma.RhMissaoWhereInput = {
          empresaId: empresa,
          ...(f.funcionarioId ? { funcionarioId: f.funcionarioId } : {}),
          ...(f.estado ? { estado: f.estado } : {}),
          ...(f.search
            ? {
                OR: [
                  { descricao: { contains: f.search, mode: 'insensitive' } },
                  { local: { contains: f.search, mode: 'insensitive' } },
                  { tipoServico: { contains: f.search, mode: 'insensitive' } },
                ],
              }
            : {}),
        };
        const [total, items] = await this.prisma.$transaction([
          this.prisma.rhMissao.count({ where }),
          this.prisma.rhMissao.findMany({ where, orderBy: { dataInicio: 'desc' }, skip, take }),
        ]);
        const nomes = await this.nomesFuncionarios(items.map((i) => i.funcionarioId ?? '').filter(Boolean));
        return {
          total,
          items: items.map((i) => ({
            ...normalizarDecimal(i as unknown as Record<string, unknown>, ['valorDeslocacao', 'valorAlojamento']),
            funcionarioNome: i.funcionarioId ? nomes.get(i.funcionarioId) ?? null : null,
          })),
        };
      }
      case 'processo': {
        const where: Prisma.RhProcessoDisciplinarWhereInput = {
          empresaId: empresa,
          ...(f.funcionarioId ? { funcionarioId: f.funcionarioId } : {}),
          ...(f.estado ? { estado: f.estado } : {}),
          ...(f.search
            ? {
                OR: [
                  { tipo: { contains: f.search, mode: 'insensitive' } },
                  { descricao: { contains: f.search, mode: 'insensitive' } },
                  { decisao: { contains: f.search, mode: 'insensitive' } },
                ],
              }
            : {}),
        };
        const [total, items] = await this.prisma.$transaction([
          this.prisma.rhProcessoDisciplinar.count({ where }),
          this.prisma.rhProcessoDisciplinar.findMany({ where, orderBy: { dataOcorrencia: 'desc' }, skip, take }),
        ]);
        const nomes = await this.nomesFuncionarios(items.map((i) => i.funcionarioId));
        return { total, items: items.map((i) => ({ ...i, funcionarioNome: nomes.get(i.funcionarioId) ?? null })) };
      }
      case 'vaga': {
        const where: Prisma.RhRecrutamentoVagaWhereInput = {
          empresaId: empresa,
          ...(f.departamentoId ? { departamentoId: f.departamentoId } : {}),
          ...(f.estado ? { estado: f.estado } : {}),
          ...(f.search
            ? {
                OR: [
                  { titulo: { contains: f.search, mode: 'insensitive' } },
                  { descricao: { contains: f.search, mode: 'insensitive' } },
                ],
              }
            : {}),
        };
        const [total, items] = await this.prisma.$transaction([
          this.prisma.rhRecrutamentoVaga.count({ where }),
          this.prisma.rhRecrutamentoVaga.findMany({
            where,
            orderBy: { dataAbertura: 'desc' },
            skip,
            take,
            include: { _count: { select: { candidaturas: true } } },
          }),
        ]);
        const deps = await this.nomesDepartamentos(items.map((i) => i.departamentoId ?? '').filter(Boolean));
        return {
          total,
          items: items.map((i) => ({
            ...i,
            departamentoNome: i.departamentoId ? deps.get(i.departamentoId) ?? null : null,
            totalCandidaturas: i._count.candidaturas,
          })),
        };
      }
      case 'candidatura': {
        const where: Prisma.RhRecrutamentoCandidaturaWhereInput = {
          vaga: { empresaId: empresa },
          ...(f.vagaId ? { vagaId: f.vagaId } : {}),
          ...(f.estado ? { estado: f.estado } : {}),
          ...(f.search
            ? {
                OR: [
                  { nome: { contains: f.search, mode: 'insensitive' } },
                  { email: { contains: f.search, mode: 'insensitive' } },
                  { telefone: { contains: f.search, mode: 'insensitive' } },
                ],
              }
            : {}),
        };
        const [total, items] = await this.prisma.$transaction([
          this.prisma.rhRecrutamentoCandidatura.count({ where }),
          this.prisma.rhRecrutamentoCandidatura.findMany({ where, orderBy: { createdAt: 'desc' }, skip, take }),
        ]);
        const vagas = await this.titulosVagas(items.map((i) => i.vagaId));
        return { total, items: items.map((i) => ({ ...i, vagaTitulo: vagas.get(i.vagaId) ?? null })) };
      }
      case 'declaracao': {
        const where: Prisma.RhDeclaracaoEmitidaWhereInput = {
          empresaId: empresa,
          ...(f.funcionarioId ? { funcionarioId: f.funcionarioId } : {}),
          ...(f.search
            ? {
                OR: [
                  { tipo: { contains: f.search, mode: 'insensitive' } },
                  { referencia: { contains: f.search, mode: 'insensitive' } },
                  { destinatario: { contains: f.search, mode: 'insensitive' } },
                ],
              }
            : {}),
        };
        const [total, items] = await this.prisma.$transaction([
          this.prisma.rhDeclaracaoEmitida.count({ where }),
          this.prisma.rhDeclaracaoEmitida.findMany({ where, orderBy: { createdAt: 'desc' }, skip, take }),
        ]);
        const nomes = await this.nomesFuncionarios(items.map((i) => i.funcionarioId ?? '').filter(Boolean));
        return {
          total,
          items: items.map((i) => ({
            ...i,
            funcionarioNome: i.funcionarioId ? nomes.get(i.funcionarioId) ?? null : null,
          })),
        };
      }
      case 'formacaoAcademica': {
        const ids = await this.idsFuncionariosEmpresa(empresa);
        if (f.funcionarioId) await this.exigirFuncionarioDaEmpresa(f.funcionarioId, empresa);
        const where: Prisma.RhFuncionarioFormacaoAcademicaWhereInput = {
          funcionarioId: f.funcionarioId ? f.funcionarioId : { in: ids },
          ...(f.search
            ? {
                OR: [
                  { instituicao: { contains: f.search, mode: 'insensitive' } },
                  { curso: { contains: f.search, mode: 'insensitive' } },
                  { grau: { contains: f.search, mode: 'insensitive' } },
                ],
              }
            : {}),
        };
        const [total, items] = await this.prisma.$transaction([
          this.prisma.rhFuncionarioFormacaoAcademica.count({ where }),
          this.prisma.rhFuncionarioFormacaoAcademica.findMany({ where, orderBy: { dataInicio: 'desc' }, skip, take }),
        ]);
        const nomes = await this.nomesFuncionarios(items.map((i) => i.funcionarioId));
        return { total, items: items.map((i) => ({ ...i, funcionarioNome: nomes.get(i.funcionarioId) ?? null })) };
      }
      case 'experienciaProfissional': {
        const ids = await this.idsFuncionariosEmpresa(empresa);
        if (f.funcionarioId) await this.exigirFuncionarioDaEmpresa(f.funcionarioId, empresa);
        const where: Prisma.RhFuncionarioExperienciaProfissionalWhereInput = {
          funcionarioId: f.funcionarioId ? f.funcionarioId : { in: ids },
          ...(f.search
            ? {
                OR: [
                  { empresa: { contains: f.search, mode: 'insensitive' } },
                  { cargo: { contains: f.search, mode: 'insensitive' } },
                  { descricao: { contains: f.search, mode: 'insensitive' } },
                ],
              }
            : {}),
        };
        const [total, items] = await this.prisma.$transaction([
          this.prisma.rhFuncionarioExperienciaProfissional.count({ where }),
          this.prisma.rhFuncionarioExperienciaProfissional.findMany({ where, orderBy: { dataInicio: 'desc' }, skip, take }),
        ]);
        const nomes = await this.nomesFuncionarios(items.map((i) => i.funcionarioId));
        return { total, items: items.map((i) => ({ ...i, funcionarioNome: nomes.get(i.funcionarioId) ?? null })) };
      }
      default:
        throw new RhBusinessRuleError(`Entidade não suportada: ${String(f.entidade)}`);
    }
  }

  // ── Criar ────────────────────────────────────────────────────────────────

  public async criar(empresaId: string | null, input: RhV4CriarInput, utilizadorId: string) {
    const empresa = this.exigirEmpresa(empresaId);
    const parsed = rhV4CriarSchema.parse(input);
    const entidadeCriar = parsed.entidade;

    switch (parsed.entidade) {
      case 'sinistralidade': {
        const d = parsed.dados;
        if (d.funcionarioId) await this.exigirFuncionarioDaEmpresa(d.funcionarioId, empresa);
        if (d.departamentoId) await this.exigirDepartamentoDaEmpresa(d.departamentoId, empresa);
        const criado = await this.prisma.rhSinistralidade.create({
          data: {
            empresaId: empresa,
            funcionarioId: d.funcionarioId ?? null,
            departamentoId: d.departamentoId ?? null,
            dataOcorrencia: new Date(d.dataOcorrencia),
            tipo: d.tipo,
            local: d.local ?? null,
            descricao: d.descricao,
            gravidade: d.gravidade ?? null,
            estado: d.estado ?? 'REGISTADO',
            diasPerdidos: d.diasPerdidos ?? null,
            observacoes: d.observacoes ?? null,
          },
        });
        await this.audit.registarOperacao({ empresaId: empresa, utilizadorId, acao: 'criar', entidade: 'RhSinistralidade', entidadeId: criado.id, modulo: 'rh', descricao: `Sinistralidade registada (${criado.tipo}).`, dadosNovos: criado });
        return criado;
      }
      case 'tarefa': {
        const d = parsed.dados;
        if (d.departamentoId) await this.exigirDepartamentoDaEmpresa(d.departamentoId, empresa);
        const criado = await this.prisma.rhTarefa.create({
          data: { empresaId: empresa, departamentoId: d.departamentoId ?? null, titulo: d.titulo, descricao: d.descricao ?? null, dataPrevista: d.dataPrevista ? new Date(d.dataPrevista) : null, estado: d.estado ?? 'PENDENTE' },
        });
        await this.audit.registarOperacao({ empresaId: empresa, utilizadorId, acao: 'criar', entidade: 'RhTarefa', entidadeId: criado.id, modulo: 'rh', descricao: `Tarefa criada: ${criado.titulo}.`, dadosNovos: criado });
        return criado;
      }
      case 'patrimonio': {
        const d = parsed.dados;
        const criado = await this.prisma.rhPatrimonio.create({
          data: { empresaId: empresa, codigo: d.codigo, nome: d.nome, tipo: d.tipo, estado: d.estado ?? 'ATIVO', valor: d.valor != null ? new Prisma.Decimal(d.valor) : null, dataAquisicao: d.dataAquisicao ? new Date(d.dataAquisicao) : null, descricao: d.descricao ?? null },
        });
        await this.audit.registarOperacao({ empresaId: empresa, utilizadorId, acao: 'criar', entidade: 'RhPatrimonio', entidadeId: criado.id, modulo: 'rh', descricao: `Património criado: ${criado.codigo} — ${criado.nome}.`, dadosNovos: normalizarDecimal(criado as unknown as Record<string, unknown>, ['valor']) });
        return normalizarDecimal(criado as unknown as Record<string, unknown>, ['valor']);
      }
      case 'formacao': {
        const d = parsed.dados;
        if (d.departamentoId) await this.exigirDepartamentoDaEmpresa(d.departamentoId, empresa);
        const criado = await this.prisma.rhFormacao.create({
          data: { empresaId: empresa, departamentoId: d.departamentoId ?? null, titulo: d.titulo, descricao: d.descricao ?? null, dataInicio: d.dataInicio ? new Date(d.dataInicio) : null, dataFim: d.dataFim ? new Date(d.dataFim) : null, estado: d.estado ?? 'PLANEADA' },
        });
        await this.audit.registarOperacao({ empresaId: empresa, utilizadorId, acao: 'criar', entidade: 'RhFormacao', entidadeId: criado.id, modulo: 'rh', descricao: `Formação criada: ${criado.titulo}.`, dadosNovos: criado });
        return criado;
      }
      case 'missao': {
        const d = parsed.dados;
        if (d.funcionarioId) await this.exigirFuncionarioDaEmpresa(d.funcionarioId, empresa);
        const criado = await this.prisma.rhMissao.create({
          data: { empresaId: empresa, funcionarioId: d.funcionarioId ?? null, descricao: d.descricao, local: d.local, tipoLocal: d.tipoLocal ?? 'INTERIOR', valorDeslocacao: new Prisma.Decimal(d.valorDeslocacao ?? 0), valorAlojamento: new Prisma.Decimal(d.valorAlojamento ?? 0), tipoServico: d.tipoServico, dataInicio: d.dataInicio ? new Date(d.dataInicio) : null, dataFim: d.dataFim ? new Date(d.dataFim) : null, estado: d.estado ?? 'PLANEADA' },
        });
        await this.audit.registarOperacao({ empresaId: empresa, utilizadorId, acao: 'criar', entidade: 'RhMissao', entidadeId: criado.id, modulo: 'rh', descricao: `Missão criada: ${criado.local}.`, dadosNovos: normalizarDecimal(criado as unknown as Record<string, unknown>, ['valorDeslocacao', 'valorAlojamento']) });
        return normalizarDecimal(criado as unknown as Record<string, unknown>, ['valorDeslocacao', 'valorAlojamento']);
      }
      case 'processo': {
        const d = parsed.dados;
        await this.exigirFuncionarioDaEmpresa(d.funcionarioId, empresa);
        const criado = await this.prisma.rhProcessoDisciplinar.create({
          data: { empresaId: empresa, funcionarioId: d.funcionarioId, tipo: d.tipo, descricao: d.descricao, dataOcorrencia: new Date(d.dataOcorrencia), decisao: d.decisao ?? null, estado: d.estado ?? 'ABERTO', documentoPath: d.documentoPath ?? null },
        });
        await this.audit.registarOperacao({ empresaId: empresa, utilizadorId, acao: 'criar', entidade: 'RhProcessoDisciplinar', entidadeId: criado.id, modulo: 'rh', descricao: `Processo disciplinar criado (${criado.tipo}).`, dadosNovos: criado });
        return criado;
      }
      case 'vaga': {
        const d = parsed.dados;
        if (d.departamentoId) await this.exigirDepartamentoDaEmpresa(d.departamentoId, empresa);
        const criado = await this.prisma.rhRecrutamentoVaga.create({
          data: { empresaId: empresa, departamentoId: d.departamentoId ?? null, titulo: d.titulo, descricao: d.descricao ?? null, requisitos: d.requisitos ?? null, estado: d.estado ?? 'ABERTA', dataAbertura: new Date(d.dataAbertura), dataFecho: d.dataFecho ? new Date(d.dataFecho) : null },
        });
        await this.audit.registarOperacao({ empresaId: empresa, utilizadorId, acao: 'criar', entidade: 'RhRecrutamentoVaga', entidadeId: criado.id, modulo: 'rh', descricao: `Vaga criada: ${criado.titulo}.`, dadosNovos: criado });
        return criado;
      }
      case 'candidatura': {
        const d = parsed.dados;
        await this.exigirVagaDaEmpresa(d.vagaId, empresa);
        const criado = await this.prisma.rhRecrutamentoCandidatura.create({
          data: { vagaId: d.vagaId, nome: d.nome, email: d.email ?? null, telefone: d.telefone ?? null, origem: d.origem ?? null, estado: d.estado ?? 'RECEBIDA', observacoes: d.observacoes ?? null, cvPath: d.cvPath ?? null },
        });
        await this.audit.registarOperacao({ empresaId: empresa, utilizadorId, acao: 'criar', entidade: 'RhRecrutamentoCandidatura', entidadeId: criado.id, modulo: 'rh', descricao: `Candidatura registada: ${criado.nome}.`, dadosNovos: criado });
        return criado;
      }
      case 'declaracao': {
        const d = criarRhDeclaracaoSchema.parse(parsed.dados);
        let funcionarioNome: string | null = null;
        if (d.funcionarioId) {
          const func = await this.exigirFuncionarioDaEmpresa(d.funcionarioId, empresa);
          funcionarioNome = func.nome;
        }
        const empresaNome = (await this.obterEmpresaNome(empresa)) ?? 'a empresa';
        const conteudo = d.conteudo && d.conteudo.trim().length > 0
          ? d.conteudo
          : this.gerarConteudoDeclaracao(d.tipo, funcionarioNome, empresaNome, d.destinatario ?? null);
        const criado = await this.prisma.rhDeclaracaoEmitida.create({
          data: { empresaId: empresa, funcionarioId: d.funcionarioId ?? null, tipo: d.tipo, referencia: d.referencia ?? null, destinatario: d.destinatario ?? null, conteudo, emitidoPorId: utilizadorId },
        });
        await this.audit.registarOperacao({ empresaId: empresa, utilizadorId, acao: 'criar', entidade: 'RhDeclaracaoEmitida', entidadeId: criado.id, modulo: 'rh', descricao: `Declaração emitida (${criado.tipo}).`, dadosNovos: criado });
        return criado;
      }
      case 'formacaoAcademica': {
        const d = parsed.dados;
        await this.exigirFuncionarioDaEmpresa(d.funcionarioId, empresa);
        const criado = await this.prisma.rhFuncionarioFormacaoAcademica.create({
          data: { funcionarioId: d.funcionarioId, instituicao: d.instituicao, curso: d.curso, grau: d.grau ?? null, dataInicio: d.dataInicio ? new Date(d.dataInicio) : null, dataFim: d.dataFim ? new Date(d.dataFim) : null, concluido: d.concluido ?? false, observacoes: d.observacoes ?? null },
        });
        await this.audit.registarOperacao({ empresaId: empresa, utilizadorId, acao: 'criar', entidade: 'RhFuncionarioFormacaoAcademica', entidadeId: criado.id, modulo: 'rh', descricao: `Formação académica adicionada: ${criado.curso} em ${criado.instituicao}.`, dadosNovos: criado });
        return criado;
      }
      case 'experienciaProfissional': {
        const d = parsed.dados;
        await this.exigirFuncionarioDaEmpresa(d.funcionarioId, empresa);
        const criado = await this.prisma.rhFuncionarioExperienciaProfissional.create({
          data: { funcionarioId: d.funcionarioId, empresa: d.empresa, cargo: d.cargo, dataInicio: d.dataInicio ? new Date(d.dataInicio) : null, dataFim: d.dataFim ? new Date(d.dataFim) : null, atual: d.atual ?? false, descricao: d.descricao ?? null },
        });
        await this.audit.registarOperacao({ empresaId: empresa, utilizadorId, acao: 'criar', entidade: 'RhFuncionarioExperienciaProfissional', entidadeId: criado.id, modulo: 'rh', descricao: `Experiência profissional adicionada: ${criado.cargo} em ${criado.empresa}.`, dadosNovos: criado });
        return criado;
      }
      default:
        throw new RhBusinessRuleError(`Entidade não suportada: ${String(entidadeCriar)}`);
    }
  }

  // ── Atualizar ────────────────────────────────────────────────────────────

  public async atualizar(empresaId: string | null, input: RhV4AtualizarInput, utilizadorId: string) {
    const empresa = this.exigirEmpresa(empresaId);
    const parsed = rhV4AtualizarSchema.parse(input);
    const { id } = parsed;
    const entidadeAtualizar = parsed.entidade;

    const mustNullableDate = (v: unknown) => (v === null ? null : v ? new Date(v as string | Date) : undefined);

    switch (parsed.entidade) {
      case 'sinistralidade': {
        const d = parsed.dados;
        const anterior = await this.prisma.rhSinistralidade.findFirst({ where: { id, empresaId: empresa } });
        if (!anterior) throw new RhNotFoundError('Registo não encontrado.');
        if (d.funcionarioId) await this.exigirFuncionarioDaEmpresa(d.funcionarioId, empresa);
        if (d.departamentoId) await this.exigirDepartamentoDaEmpresa(d.departamentoId, empresa);
        const atualizado = await this.prisma.rhSinistralidade.update({
          where: { id },
          data: {
            ...(d.funcionarioId !== undefined ? { funcionarioId: d.funcionarioId ?? null } : {}),
            ...(d.departamentoId !== undefined ? { departamentoId: d.departamentoId ?? null } : {}),
            ...(d.dataOcorrencia !== undefined ? { dataOcorrencia: new Date(d.dataOcorrencia) } : {}),
            ...(d.tipo !== undefined ? { tipo: d.tipo } : {}),
            ...(d.local !== undefined ? { local: d.local ?? null } : {}),
            ...(d.descricao !== undefined ? { descricao: d.descricao } : {}),
            ...(d.gravidade !== undefined ? { gravidade: d.gravidade ?? null } : {}),
            ...(d.estado !== undefined ? { estado: d.estado } : {}),
            ...(d.diasPerdidos !== undefined ? { diasPerdidos: d.diasPerdidos ?? null } : {}),
            ...(d.observacoes !== undefined ? { observacoes: d.observacoes ?? null } : {}),
          },
        });
        await this.audit.registarOperacao({ empresaId: empresa, utilizadorId, acao: 'actualizar', entidade: 'RhSinistralidade', entidadeId: id, modulo: 'rh', descricao: 'Sinistralidade atualizada.', dadosAnteriores: anterior, dadosNovos: atualizado });
        return atualizado;
      }
      case 'tarefa': {
        const d = parsed.dados;
        const anterior = await this.prisma.rhTarefa.findFirst({ where: { id, empresaId: empresa } });
        if (!anterior) throw new RhNotFoundError('Registo não encontrado.');
        if (d.departamentoId) await this.exigirDepartamentoDaEmpresa(d.departamentoId, empresa);
        const atualizado = await this.prisma.rhTarefa.update({
          where: { id },
          data: {
            ...(d.departamentoId !== undefined ? { departamentoId: d.departamentoId ?? null } : {}),
            ...(d.titulo !== undefined ? { titulo: d.titulo } : {}),
            ...(d.descricao !== undefined ? { descricao: d.descricao ?? null } : {}),
            ...(d.dataPrevista !== undefined ? { dataPrevista: mustNullableDate(d.dataPrevista) ?? null } : {}),
            ...(d.estado !== undefined ? { estado: d.estado } : {}),
          },
        });
        await this.audit.registarOperacao({ empresaId: empresa, utilizadorId, acao: 'actualizar', entidade: 'RhTarefa', entidadeId: id, modulo: 'rh', descricao: 'Tarefa atualizada.', dadosAnteriores: anterior, dadosNovos: atualizado });
        return atualizado;
      }
      case 'patrimonio': {
        const d = parsed.dados;
        const anterior = await this.prisma.rhPatrimonio.findFirst({ where: { id, empresaId: empresa } });
        if (!anterior) throw new RhNotFoundError('Registo não encontrado.');
        const atualizado = await this.prisma.rhPatrimonio.update({
          where: { id },
          data: {
            ...(d.codigo !== undefined ? { codigo: d.codigo } : {}),
            ...(d.nome !== undefined ? { nome: d.nome } : {}),
            ...(d.tipo !== undefined ? { tipo: d.tipo } : {}),
            ...(d.estado !== undefined ? { estado: d.estado } : {}),
            ...(d.valor !== undefined ? { valor: d.valor == null ? null : new Prisma.Decimal(d.valor) } : {}),
            ...(d.dataAquisicao !== undefined ? { dataAquisicao: mustNullableDate(d.dataAquisicao) ?? null } : {}),
            ...(d.descricao !== undefined ? { descricao: d.descricao ?? null } : {}),
          },
        });
        await this.audit.registarOperacao({ empresaId: empresa, utilizadorId, acao: 'actualizar', entidade: 'RhPatrimonio', entidadeId: id, modulo: 'rh', descricao: 'Património atualizado.', dadosAnteriores: normalizarDecimal(anterior as unknown as Record<string, unknown>, ['valor']), dadosNovos: normalizarDecimal(atualizado as unknown as Record<string, unknown>, ['valor']) });
        return normalizarDecimal(atualizado as unknown as Record<string, unknown>, ['valor']);
      }
      case 'formacao': {
        const d = parsed.dados;
        const anterior = await this.prisma.rhFormacao.findFirst({ where: { id, empresaId: empresa } });
        if (!anterior) throw new RhNotFoundError('Registo não encontrado.');
        if (d.departamentoId) await this.exigirDepartamentoDaEmpresa(d.departamentoId, empresa);
        const atualizado = await this.prisma.rhFormacao.update({
          where: { id },
          data: {
            ...(d.departamentoId !== undefined ? { departamentoId: d.departamentoId ?? null } : {}),
            ...(d.titulo !== undefined ? { titulo: d.titulo } : {}),
            ...(d.descricao !== undefined ? { descricao: d.descricao ?? null } : {}),
            ...(d.dataInicio !== undefined ? { dataInicio: mustNullableDate(d.dataInicio) ?? null } : {}),
            ...(d.dataFim !== undefined ? { dataFim: mustNullableDate(d.dataFim) ?? null } : {}),
            ...(d.estado !== undefined ? { estado: d.estado } : {}),
          },
        });
        await this.audit.registarOperacao({ empresaId: empresa, utilizadorId, acao: 'actualizar', entidade: 'RhFormacao', entidadeId: id, modulo: 'rh', descricao: 'Formação atualizada.', dadosAnteriores: anterior, dadosNovos: atualizado });
        return atualizado;
      }
      case 'missao': {
        const d = parsed.dados;
        const anterior = await this.prisma.rhMissao.findFirst({ where: { id, empresaId: empresa } });
        if (!anterior) throw new RhNotFoundError('Registo não encontrado.');
        if (d.funcionarioId) await this.exigirFuncionarioDaEmpresa(d.funcionarioId, empresa);
        const atualizado = await this.prisma.rhMissao.update({
          where: { id },
          data: {
            ...(d.funcionarioId !== undefined ? { funcionarioId: d.funcionarioId ?? null } : {}),
            ...(d.descricao !== undefined ? { descricao: d.descricao } : {}),
            ...(d.local !== undefined ? { local: d.local } : {}),
            ...(d.tipoLocal !== undefined ? { tipoLocal: d.tipoLocal } : {}),
            ...(d.valorDeslocacao !== undefined ? { valorDeslocacao: new Prisma.Decimal(d.valorDeslocacao) } : {}),
            ...(d.valorAlojamento !== undefined ? { valorAlojamento: new Prisma.Decimal(d.valorAlojamento) } : {}),
            ...(d.tipoServico !== undefined ? { tipoServico: d.tipoServico } : {}),
            ...(d.dataInicio !== undefined ? { dataInicio: mustNullableDate(d.dataInicio) ?? null } : {}),
            ...(d.dataFim !== undefined ? { dataFim: mustNullableDate(d.dataFim) ?? null } : {}),
            ...(d.estado !== undefined ? { estado: d.estado } : {}),
          },
        });
        await this.audit.registarOperacao({ empresaId: empresa, utilizadorId, acao: 'actualizar', entidade: 'RhMissao', entidadeId: id, modulo: 'rh', descricao: 'Missão atualizada.', dadosAnteriores: normalizarDecimal(anterior as unknown as Record<string, unknown>, ['valorDeslocacao', 'valorAlojamento']), dadosNovos: normalizarDecimal(atualizado as unknown as Record<string, unknown>, ['valorDeslocacao', 'valorAlojamento']) });
        return normalizarDecimal(atualizado as unknown as Record<string, unknown>, ['valorDeslocacao', 'valorAlojamento']);
      }
      case 'processo': {
        const d = parsed.dados;
        const anterior = await this.prisma.rhProcessoDisciplinar.findFirst({ where: { id, empresaId: empresa } });
        if (!anterior) throw new RhNotFoundError('Registo não encontrado.');
        if (d.funcionarioId) await this.exigirFuncionarioDaEmpresa(d.funcionarioId, empresa);
        const atualizado = await this.prisma.rhProcessoDisciplinar.update({
          where: { id },
          data: {
            ...(d.funcionarioId !== undefined ? { funcionarioId: d.funcionarioId } : {}),
            ...(d.tipo !== undefined ? { tipo: d.tipo } : {}),
            ...(d.descricao !== undefined ? { descricao: d.descricao } : {}),
            ...(d.dataOcorrencia !== undefined ? { dataOcorrencia: new Date(d.dataOcorrencia) } : {}),
            ...(d.decisao !== undefined ? { decisao: d.decisao ?? null } : {}),
            ...(d.estado !== undefined ? { estado: d.estado } : {}),
            ...(d.documentoPath !== undefined ? { documentoPath: d.documentoPath ?? null } : {}),
          },
        });
        await this.audit.registarOperacao({ empresaId: empresa, utilizadorId, acao: 'actualizar', entidade: 'RhProcessoDisciplinar', entidadeId: id, modulo: 'rh', descricao: 'Processo disciplinar atualizado.', dadosAnteriores: anterior, dadosNovos: atualizado });
        return atualizado;
      }
      case 'vaga': {
        const d = parsed.dados;
        const anterior = await this.prisma.rhRecrutamentoVaga.findFirst({ where: { id, empresaId: empresa } });
        if (!anterior) throw new RhNotFoundError('Registo não encontrado.');
        if (d.departamentoId) await this.exigirDepartamentoDaEmpresa(d.departamentoId, empresa);
        const atualizado = await this.prisma.rhRecrutamentoVaga.update({
          where: { id },
          data: {
            ...(d.departamentoId !== undefined ? { departamentoId: d.departamentoId ?? null } : {}),
            ...(d.titulo !== undefined ? { titulo: d.titulo } : {}),
            ...(d.descricao !== undefined ? { descricao: d.descricao ?? null } : {}),
            ...(d.requisitos !== undefined ? { requisitos: d.requisitos ?? null } : {}),
            ...(d.estado !== undefined ? { estado: d.estado } : {}),
            ...(d.dataAbertura !== undefined ? { dataAbertura: new Date(d.dataAbertura) } : {}),
            ...(d.dataFecho !== undefined ? { dataFecho: mustNullableDate(d.dataFecho) ?? null } : {}),
          },
        });
        await this.audit.registarOperacao({ empresaId: empresa, utilizadorId, acao: 'actualizar', entidade: 'RhRecrutamentoVaga', entidadeId: id, modulo: 'rh', descricao: 'Vaga atualizada.', dadosAnteriores: anterior, dadosNovos: atualizado });
        return atualizado;
      }
      case 'candidatura': {
        const d = parsed.dados;
        const anterior = await this.prisma.rhRecrutamentoCandidatura.findFirst({ where: { id, vaga: { empresaId: empresa } } });
        if (!anterior) throw new RhNotFoundError('Registo não encontrado.');
        if (d.vagaId) await this.exigirVagaDaEmpresa(d.vagaId, empresa);
        const atualizado = await this.prisma.rhRecrutamentoCandidatura.update({
          where: { id },
          data: {
            ...(d.vagaId !== undefined ? { vagaId: d.vagaId } : {}),
            ...(d.nome !== undefined ? { nome: d.nome } : {}),
            ...(d.email !== undefined ? { email: d.email ?? null } : {}),
            ...(d.telefone !== undefined ? { telefone: d.telefone ?? null } : {}),
            ...(d.origem !== undefined ? { origem: d.origem ?? null } : {}),
            ...(d.estado !== undefined ? { estado: d.estado } : {}),
            ...(d.observacoes !== undefined ? { observacoes: d.observacoes ?? null } : {}),
            ...(d.cvPath !== undefined ? { cvPath: d.cvPath ?? null } : {}),
          },
        });
        await this.audit.registarOperacao({ empresaId: empresa, utilizadorId, acao: 'actualizar', entidade: 'RhRecrutamentoCandidatura', entidadeId: id, modulo: 'rh', descricao: 'Candidatura atualizada.', dadosAnteriores: anterior, dadosNovos: atualizado });
        return atualizado;
      }
      case 'declaracao': {
        const d = parsed.dados;
        const anterior = await this.prisma.rhDeclaracaoEmitida.findFirst({ where: { id, empresaId: empresa } });
        if (!anterior) throw new RhNotFoundError('Registo não encontrado.');
        if (d.funcionarioId) await this.exigirFuncionarioDaEmpresa(d.funcionarioId, empresa);
        const atualizado = await this.prisma.rhDeclaracaoEmitida.update({
          where: { id },
          data: {
            ...(d.funcionarioId !== undefined ? { funcionarioId: d.funcionarioId ?? null } : {}),
            ...(d.tipo !== undefined ? { tipo: d.tipo } : {}),
            ...(d.referencia !== undefined ? { referencia: d.referencia ?? null } : {}),
            ...(d.destinatario !== undefined ? { destinatario: d.destinatario ?? null } : {}),
            ...(d.conteudo !== undefined ? { conteudo: d.conteudo } : {}),
          },
        });
        await this.audit.registarOperacao({ empresaId: empresa, utilizadorId, acao: 'actualizar', entidade: 'RhDeclaracaoEmitida', entidadeId: id, modulo: 'rh', descricao: 'Declaração atualizada.', dadosAnteriores: anterior, dadosNovos: atualizado });
        return atualizado;
      }
      case 'formacaoAcademica': {
        const d = parsed.dados;
        const anterior = await this.prisma.rhFuncionarioFormacaoAcademica.findFirst({ where: { id, funcionario: { empresaId: empresa } } });
        if (!anterior) throw new RhNotFoundError('Registo não encontrado.');
        if (d.funcionarioId) await this.exigirFuncionarioDaEmpresa(d.funcionarioId, empresa);
        const atualizado = await this.prisma.rhFuncionarioFormacaoAcademica.update({
          where: { id },
          data: {
            ...(d.funcionarioId !== undefined ? { funcionarioId: d.funcionarioId } : {}),
            ...(d.instituicao !== undefined ? { instituicao: d.instituicao } : {}),
            ...(d.curso !== undefined ? { curso: d.curso } : {}),
            ...(d.grau !== undefined ? { grau: d.grau ?? null } : {}),
            ...(d.dataInicio !== undefined ? { dataInicio: mustNullableDate(d.dataInicio) ?? null } : {}),
            ...(d.dataFim !== undefined ? { dataFim: mustNullableDate(d.dataFim) ?? null } : {}),
            ...(d.concluido !== undefined ? { concluido: d.concluido } : {}),
            ...(d.observacoes !== undefined ? { observacoes: d.observacoes ?? null } : {}),
          },
        });
        await this.audit.registarOperacao({ empresaId: empresa, utilizadorId, acao: 'actualizar', entidade: 'RhFuncionarioFormacaoAcademica', entidadeId: id, modulo: 'rh', descricao: 'Formação académica atualizada.', dadosAnteriores: anterior, dadosNovos: atualizado });
        return atualizado;
      }
      case 'experienciaProfissional': {
        const d = parsed.dados;
        const anterior = await this.prisma.rhFuncionarioExperienciaProfissional.findFirst({ where: { id, funcionario: { empresaId: empresa } } });
        if (!anterior) throw new RhNotFoundError('Registo não encontrado.');
        if (d.funcionarioId) await this.exigirFuncionarioDaEmpresa(d.funcionarioId, empresa);
        const atualizado = await this.prisma.rhFuncionarioExperienciaProfissional.update({
          where: { id },
          data: {
            ...(d.funcionarioId !== undefined ? { funcionarioId: d.funcionarioId } : {}),
            ...(d.empresa !== undefined ? { empresa: d.empresa } : {}),
            ...(d.cargo !== undefined ? { cargo: d.cargo } : {}),
            ...(d.dataInicio !== undefined ? { dataInicio: mustNullableDate(d.dataInicio) ?? null } : {}),
            ...(d.dataFim !== undefined ? { dataFim: mustNullableDate(d.dataFim) ?? null } : {}),
            ...(d.atual !== undefined ? { atual: d.atual } : {}),
            ...(d.descricao !== undefined ? { descricao: d.descricao ?? null } : {}),
          },
        });
        await this.audit.registarOperacao({ empresaId: empresa, utilizadorId, acao: 'actualizar', entidade: 'RhFuncionarioExperienciaProfissional', entidadeId: id, modulo: 'rh', descricao: 'Experiência profissional atualizada.', dadosAnteriores: anterior, dadosNovos: atualizado });
        return atualizado;
      }
      default:
        throw new RhBusinessRuleError(`Entidade não suportada: ${String(entidadeAtualizar)}`);
    }
  }

  // ── Remover ──────────────────────────────────────────────────────────────

  public async remover(empresaId: string | null, input: RhV4RemoverInput, utilizadorId: string): Promise<{ id: string }> {
    const empresa = this.exigirEmpresa(empresaId);
    const parsed = rhV4RemoverSchema.parse(input);
    const { id, entidade } = parsed;

    const map: Record<string, { model: string; find: (id: string) => Promise<unknown>; delete: (id: string) => Promise<unknown> }> = {
      sinistralidade: {
        model: 'RhSinistralidade',
        find: (id) => this.prisma.rhSinistralidade.findFirst({ where: { id, empresaId: empresa } }),
        delete: (id) => this.prisma.rhSinistralidade.delete({ where: { id } }),
      },
      tarefa: {
        model: 'RhTarefa',
        find: (id) => this.prisma.rhTarefa.findFirst({ where: { id, empresaId: empresa } }),
        delete: (id) => this.prisma.rhTarefa.delete({ where: { id } }),
      },
      patrimonio: {
        model: 'RhPatrimonio',
        find: (id) => this.prisma.rhPatrimonio.findFirst({ where: { id, empresaId: empresa } }),
        delete: (id) => this.prisma.rhPatrimonio.delete({ where: { id } }),
      },
      formacao: {
        model: 'RhFormacao',
        find: (id) => this.prisma.rhFormacao.findFirst({ where: { id, empresaId: empresa } }),
        delete: (id) => this.prisma.rhFormacao.delete({ where: { id } }),
      },
      missao: {
        model: 'RhMissao',
        find: (id) => this.prisma.rhMissao.findFirst({ where: { id, empresaId: empresa } }),
        delete: (id) => this.prisma.rhMissao.delete({ where: { id } }),
      },
      processo: {
        model: 'RhProcessoDisciplinar',
        find: (id) => this.prisma.rhProcessoDisciplinar.findFirst({ where: { id, empresaId: empresa } }),
        delete: (id) => this.prisma.rhProcessoDisciplinar.delete({ where: { id } }),
      },
      vaga: {
        model: 'RhRecrutamentoVaga',
        find: (id) => this.prisma.rhRecrutamentoVaga.findFirst({ where: { id, empresaId: empresa } }),
        delete: (id) => this.prisma.rhRecrutamentoVaga.delete({ where: { id } }),
      },
      candidatura: {
        model: 'RhRecrutamentoCandidatura',
        find: (id) => this.prisma.rhRecrutamentoCandidatura.findFirst({ where: { id, vaga: { empresaId: empresa } } }),
        delete: (id) => this.prisma.rhRecrutamentoCandidatura.delete({ where: { id } }),
      },
      declaracao: {
        model: 'RhDeclaracaoEmitida',
        find: (id) => this.prisma.rhDeclaracaoEmitida.findFirst({ where: { id, empresaId: empresa } }),
        delete: (id) => this.prisma.rhDeclaracaoEmitida.delete({ where: { id } }),
      },
      formacaoAcademica: {
        model: 'RhFuncionarioFormacaoAcademica',
        find: (id) => this.prisma.rhFuncionarioFormacaoAcademica.findFirst({ where: { id, funcionario: { empresaId: empresa } } }),
        delete: (id) => this.prisma.rhFuncionarioFormacaoAcademica.delete({ where: { id } }),
      },
      experienciaProfissional: {
        model: 'RhFuncionarioExperienciaProfissional',
        find: (id) => this.prisma.rhFuncionarioExperienciaProfissional.findFirst({ where: { id, funcionario: { empresaId: empresa } } }),
        delete: (id) => this.prisma.rhFuncionarioExperienciaProfissional.delete({ where: { id } }),
      },
    };

    const m = map[entidade];
    if (!m) throw new RhBusinessRuleError(`Remoção não suportada para entidade: ${entidade}`);

    const anterior = await m.find(id);
    if (!anterior) throw new RhNotFoundError('Registo não encontrado.');

    await m.delete(id);

    await this.audit.registarOperacao({ empresaId: empresa, utilizadorId, acao: 'eliminar', entidade: m.model, entidadeId: id, modulo: 'rh', descricao: `${m.model} eliminado.`, dadosAnteriores: anterior });

    return { id };
  }

  // ── Tarefa: marcar execução ──────────────────────────────────────────────

  public async marcarTarefa(empresaId: string | null, input: unknown, utilizadorId: string) {
    const empresa = this.exigirEmpresa(empresaId);
    const dados = rhTarefaExecucaoSchema.parse(input);

    await this.exigirTarefaDaEmpresa(dados.tarefaId, empresa);
    await this.exigirFuncionarioDaEmpresa(dados.funcionarioId, empresa);

    const execucao = await this.prisma.rhTarefaExecucao.upsert({
      where: { tarefaId_funcionarioId: { tarefaId: dados.tarefaId, funcionarioId: dados.funcionarioId } },
      update: {
        realizada: dados.realizada,
        motivo: dados.motivo ?? null,
        observacao: dados.observacao ?? null,
        dataExecucao: dados.dataExecucao ? new Date(dados.dataExecucao) : null,
      },
      create: {
        tarefaId: dados.tarefaId,
        funcionarioId: dados.funcionarioId,
        realizada: dados.realizada,
        motivo: dados.motivo ?? null,
        observacao: dados.observacao ?? null,
        dataExecucao: dados.dataExecucao ? new Date(dados.dataExecucao) : null,
      },
    });

    const tarefa = await this.prisma.rhTarefa.findUnique({ where: { id: dados.tarefaId }, include: { execucoes: true } });
    if (tarefa) {
      const todasRealizadas = tarefa.execucoes.every((e) => e.realizada);
      await this.prisma.rhTarefa.update({
        where: { id: dados.tarefaId },
        data: { estado: todasRealizadas ? 'CONCLUIDA' : 'PENDENTE' },
      });
    }

    await this.audit.registarOperacao({
      empresaId: empresa,
      utilizadorId,
      acao: 'actualizar',
      entidade: 'RhTarefaExecucao',
      entidadeId: execucao.id,
      modulo: 'rh',
      descricao: dados.realizada ? 'Tarefa marcada como realizada.' : 'Tarefa marcada como não realizada.',
      dadosNovos: execucao,
    });

    return execucao;
  }

  // ── Património: atribuir ─────────────────────────────────────────────────

  public async atribuirPatrimonio(empresaId: string | null, input: unknown, utilizadorId: string) {
    const empresa = this.exigirEmpresa(empresaId);
    const dados = rhPatrimonioAtribuirSchema.parse(input);
    await this.exigirPatrimonioDaEmpresa(dados.patrimonioId, empresa);
    if (dados.funcionarioId) await this.exigirFuncionarioDaEmpresa(dados.funcionarioId, empresa);
    if (dados.departamentoId) await this.exigirDepartamentoDaEmpresa(dados.departamentoId, empresa);
    if (!dados.funcionarioId && !dados.departamentoId) {
      throw new RhBusinessRuleError('Indique um funcionário ou departamento para a atribuição.');
    }

    const criado = await this.prisma.rhPatrimonioAtribuicao.create({
      data: {
        patrimonioId: dados.patrimonioId,
        funcionarioId: dados.funcionarioId ?? null,
        departamentoId: dados.departamentoId ?? null,
        dataAtribuicao: new Date(dados.dataAtribuicao),
        observacao: dados.observacao ?? null,
      },
    });

    await this.audit.registarOperacao({
      empresaId: empresa,
      utilizadorId,
      acao: 'criar',
      entidade: 'RhPatrimonioAtribuicao',
      entidadeId: criado.id,
      modulo: 'rh',
      descricao: 'Património atribuído.',
      dadosNovos: criado,
    });

    return criado;
  }

  // ── Helper: gerar conteúdo de declarações ────────────────────────────────

  private gerarConteudoDeclaracao(
    tipo: string,
    funcionarioNome: string | null,
    empresaNome: string,
    destinatario: string | null,
  ): string {
    const hoje = new Date().toLocaleDateString('pt-PT');
    const saudacao = destinatario ? `Ao cuidado de ${destinatario},\n\n` : '';
    const base = `${saudacao}Por este meio, a ${empresaNome} declara que ${funcionarioNome ?? 'o funcionário em causa'} `;

    switch (tipo) {
      case 'SERVICO':
        return `${base}exerce funções nesta empresa, estando ao serviço da mesma desde a data de admissão. A presente declaração é emitida para os devidos efeitos legais.\n\n${hoje}`;
      case 'ABERTURA_CONTA_BANCARIA':
        return `${base}encontra-se a exercer funções nesta empresa, sendo-lhe devida a remuneração acordada. Esta declaração destina-se exclusivamente à abertura de conta bancária para depósito de vencimentos.\n\n${hoje}`;
      case 'SOLICITACAO_VISTO':
        return `${base}encontra-se a exercer funções nesta empresa, com vínculo laboral válido e remuneração compatível. A presente declaração é emitida para efeitos de solicitação de visto junto das autoridades competentes.\n\n${hoje}`;
      case 'CARTA_RECOMENDACAO':
        return `${base}exerceu funções nesta empresa com zelo, dedicação e profissionalismo, recomendando-se para futuras oportunidades profissionais. A presente declaração é emitida a pedido do interessado.\n\n${hoje}`;
      default:
        return `${base}encontra-se vinculado a esta empresa. A presente declaração é emitida para os devidos efeitos.\n\n${hoje}`;
    }
  }
}

export const rhUpdateV4Service = new RhUpdateV4Service();
