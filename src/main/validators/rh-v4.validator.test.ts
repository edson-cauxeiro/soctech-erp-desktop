import { describe, it, expect } from 'vitest';
import {
  criarRhDependenteSchema,
  criarRhFuncionarioDocumentoSchema,
  criarRhAusenciaSchema,
  rhV4CriarSchema,
  rhV4AtualizarSchema,
  rhV4ListarSchema,
  rhV4DashboardSchema,
  rhV4RemoverSchema,
  RH_V4_ENTIDADES,
} from './rh.validator';

describe('rh.validator — Update v4', () => {
  describe('campos adicionados em entidades existentes', () => {
    it('aceita contacto de emergência no dependente', () => {
      const parsed = criarRhDependenteSchema.parse({
        nome: 'Maria',
        parentesco: 'Filha',
        contactoEmergencia: '+244 923 000 111',
      });
      expect(parsed.contactoEmergencia).toBe('+244 923 000 111');
    });

    it('aceita validade no documento do funcionário', () => {
      const parsed = criarRhFuncionarioDocumentoSchema.parse({
        tipo: 'BI',
        caminho: 'C:/docs/bi.pdf',
        dataValidade: '2030-05-20',
      });
      expect(parsed.dataValidade).toBeInstanceOf(Date);
    });

    it('aceita motivo na ausência e converte datas', () => {
      const parsed = criarRhAusenciaSchema.parse({
        funcionarioId: 'f1',
        tipoId: 'ta1',
        dataInicio: '2026-06-01',
        dataFim: '2026-06-02',
        dias: 2,
        motivo: 'Doença',
        justificativoPath: 'C:/docs/justificativo.pdf',
      });
      expect(parsed.motivo).toBe('Doença');
      expect(parsed.justificativoPath).toBe('C:/docs/justificativo.pdf');
    });
  });

  describe('rhV4CriarSchema', () => {
    it('valida e discrimina criação de sinistralidade', () => {
      const parsed = rhV4CriarSchema.parse({
        entidade: 'sinistralidade',
        dados: {
          dataOcorrencia: '2026-06-10',
          tipo: 'Queda',
          descricao: 'Queda no armazém',
          diasPerdidos: 2,
        },
      });
      expect(parsed.entidade).toBe('sinistralidade');
      if (parsed.entidade === 'sinistralidade') {
        expect(parsed.dados.estado).toBe('REGISTADO');
        expect(parsed.dados.dataOcorrencia).toBeInstanceOf(Date);
      }
    });

    it('valida missão com tipo de local e valores numéricos', () => {
      const parsed = rhV4CriarSchema.parse({
        entidade: 'missao',
        dados: {
          descricao: 'Auditoria filial',
          local: 'Luanda',
          tipoLocal: 'EXTERIOR',
          valorDeslocacao: 150000,
          valorAlojamento: 80000,
          tipoServico: 'Auditoria',
        },
      });
      expect(parsed.entidade).toBe('missao');
      if (parsed.entidade === 'missao') {
        expect(parsed.dados.tipoLocal).toBe('EXTERIOR');
        expect(parsed.dados.valorDeslocacao).toBe(150000);
      }
    });

    it('rejeita tipo de declaração desconhecido', () => {
      const resultado = rhV4CriarSchema.safeParse({
        entidade: 'declaracao',
        dados: { tipo: 'VISTO_DUPLICADO' },
      });
      expect(resultado.success).toBe(false);
    });

    it('rejeita dados em falta para a entidade declarada', () => {
      const resultado = rhV4CriarSchema.safeParse({
        entidade: 'patrimonio',
        dados: { nome: 'Veículo' },
      });
      expect(resultado.success).toBe(false);
    });

    it('cobre todas as entidades do catálogo', () => {
      expect(RH_V4_ENTIDADES).toHaveLength(11);
    });
  });

  describe('rhV4AtualizarSchema', () => {
    it('exige id e aceita dados parciais', () => {
      const parsed = rhV4AtualizarSchema.parse({
        entidade: 'tarefa',
        id: 't1',
        dados: { estado: 'CONCLUIDA' },
      });
      expect(parsed.entidade).toBe('tarefa');
      if (parsed.entidade === 'tarefa') expect(parsed.dados.estado).toBe('CONCLUIDA');
    });

    it('rejeita atualização sem id', () => {
      expect(
        rhV4AtualizarSchema.safeParse({ entidade: 'tarefa', dados: { titulo: 'X' } }).success
      ).toBe(false);
    });
  });

  describe('esquemas de listagem/dashboard/remoção', () => {
    it('aplica paginação por defeito na listagem', () => {
      const parsed = rhV4ListarSchema.parse({ entidade: 'vaga' });
      expect(parsed.skip).toBe(0);
      expect(parsed.take).toBe(50);
    });

    it('usa 30 dias por defeito no dashboard e respeita override', () => {
      expect(rhV4DashboardSchema.parse({}).diasAntecedencia).toBe(30);
      expect(rhV4DashboardSchema.parse({ diasAntecedencia: 60 }).diasAntecedencia).toBe(60);
      expect(rhV4DashboardSchema.safeParse({ diasAntecedencia: 0 }).success).toBe(false);
    });

    it('valida remoção por entidade e id', () => {
      expect(rhV4RemoverSchema.safeParse({ entidade: 'processo', id: 'p1' }).success).toBe(true);
      expect(rhV4RemoverSchema.safeParse({ entidade: 'processo' }).success).toBe(false);
    });
  });
});
