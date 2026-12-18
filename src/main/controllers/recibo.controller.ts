/**
 * @file recibo.controller.ts
 * @description Controlador IPC para Recibos de Venda (RC) com RBAC.
 */

import { reciboService, ReciboService } from '../services/recibo.service';
import { authService, AuthService } from '../services/auth.service';
import { IpcResponse, ok, err } from '../utils/ipc-response';
import { AppError } from '../utils/errors';
import { requirePermission } from '../middlewares/rbac.middleware';
import { auditService, type AuditService } from '../services/audit.service';

export class ReciboController {
  private reciboService: ReciboService;
  private auth: AuthService;
  private audit: AuditService;

  constructor(
    svc: ReciboService = reciboService,
    auth: AuthService = authService,
    audit: AuditService = auditService
  ) {
    this.reciboService = svc;
    this.auth = auth;
    this.audit = audit;
  }

  async list(filters?: unknown): Promise<IpcResponse<unknown>> {
    try {
      const session = this.auth.getCurrentSession();
      requirePermission(session, 'vendas', 'read');
      const result = await this.reciboService.list(filters);
      return ok(result);
    } catch (error) {
      if (error instanceof AppError) return err(error.code, error.message, error.details);
      return err('INTERNAL_ERROR', (error as Error)?.message || 'Erro ao listar recibos de venda.');
    }
  }

  async get(id: string): Promise<IpcResponse<unknown>> {
    try {
      const session = this.auth.getCurrentSession();
      requirePermission(session, 'vendas', 'read');
      const result = await this.reciboService.get(id);
      return ok(result);
    } catch (error) {
      if (error instanceof AppError) return err(error.code, error.message, error.details);
      return err('INTERNAL_ERROR', (error as Error)?.message || 'Erro ao obter recibo de venda.');
    }
  }

  async criar(payload: unknown): Promise<IpcResponse<unknown>> {
    try {
      const session = this.auth.getCurrentSession();
      requirePermission(session, 'vendas', 'write');
      const s = session!;
      const result = await this.reciboService.criar(payload) as any;
      if (s.empresaConfigId) {
        await this.audit.registar({
          empresaId: s.empresaConfigId,
          utilizadorId: s.id,
          acao: 'criar',
          entidade: 'ReciboVenda',
          entidadeId: result?.id,
          modulo: 'vendas',
          descricao: `Recibo emitido ${result?.numero ?? ''}.`,
          dadosNovos: {
            numero: result?.numero,
            clienteId: result?.clienteId,
            valorRecebido: result?.valorRecebido,
            estadoDocumento: result?.estadoDocumento,
          },
        });
      }
      return ok(result);
    } catch (error) {
      if (error instanceof AppError) return err(error.code, error.message, error.details);
      return err('INTERNAL_ERROR', (error as Error)?.message || 'Erro ao criar recibo de venda.');
    }
  }

  async imputarFaturas(id: string, imputacoes: Array<{ faturaId: string; valorImputado: number }>): Promise<IpcResponse<unknown>> {
    try {
      const session = this.auth.getCurrentSession();
      requirePermission(session, 'vendas', 'write');
      const s = session!;
      const result = await this.reciboService.imputarFaturas(id, imputacoes) as any;
      if (s.empresaConfigId) {
        await this.audit.registar({
          empresaId: s.empresaConfigId,
          utilizadorId: s.id,
          acao: 'actualizar',
          entidade: 'ReciboVenda',
          entidadeId: id,
          modulo: 'vendas',
          descricao: `Imputações atualizadas no recibo ${result?.numero ?? id}.`,
          dadosNovos: { numero: result?.numero, imputacoes: imputacoes?.length ?? 0 },
        });
      }
      return ok(result);
    } catch (error) {
      if (error instanceof AppError) return err(error.code, error.message, error.details);
      return err('INTERNAL_ERROR', (error as Error)?.message || 'Erro ao imputar faturas ao recibo.');
    }
  }

  async anular(id: string, motivo: string): Promise<IpcResponse<unknown>> {
    try {
      const session = this.auth.getCurrentSession();
      requirePermission(session, 'vendas', 'write');
      const s = session!;
      const result = await this.reciboService.anular(id, motivo) as any;
      if (s.empresaConfigId) {
        await this.audit.registar({
          empresaId: s.empresaConfigId,
          utilizadorId: s.id,
          acao: 'anular',
          entidade: 'ReciboVenda',
          entidadeId: result?.id ?? id,
          modulo: 'vendas',
          descricao: `Recibo anulado ${result?.numero ?? id}.`,
          severidade: 'critico',
          dadosNovos: {
            numero: result?.numero,
            motivoAnulacao: result?.motivoAnulacao ?? motivo,
            estadoDocumento: result?.estadoDocumento,
          },
        });
      }
      return ok(result);
    } catch (error) {
      if (error instanceof AppError) return err(error.code, error.message, error.details);
      return err('INTERNAL_ERROR', (error as Error)?.message || 'Erro ao anular recibo de venda.');
    }
  }

  async getDocumentoImprimivel(id: string): Promise<IpcResponse<unknown>> {
    try {
      const session = this.auth.getCurrentSession();
      requirePermission(session, 'vendas', 'read');
      const s = session!;
      const result = await this.reciboService.getDocumentoImprimivel(id) as any;
      if (s.empresaConfigId) {
        await this.audit.registar({
          empresaId: s.empresaConfigId,
          utilizadorId: s.id,
          acao: 'imprimir',
          entidade: 'ReciboVenda',
          entidadeId: id,
          modulo: 'vendas',
          descricao: `Recibo preparado para impressão ${result?.numero ?? id}.`,
          dadosNovos: { numero: result?.numero, tipoDocumento: result?.tipoDocumento },
        });
      }
      return ok(result);
    } catch (error) {
      if (error instanceof AppError) return err(error.code, error.message, error.details);
      return err('INTERNAL_ERROR', (error as Error)?.message || 'Erro ao obter modelo de impressão do recibo.');
    }
  }
}

export const reciboController = new ReciboController();
