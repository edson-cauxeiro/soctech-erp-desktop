/**
 * @file vendas.controller.ts
 * @description Controlador IPC para Vendas e Faturação Fiscal (FT/FR/NC/ND) com RBAC e modelo de impressão.
 */

import { vendasService, VendasService } from '../services/vendas.service';
import { authService, AuthService } from '../services/auth.service';
import { IpcResponse, ok, err } from '../utils/ipc-response';
import { AppError } from '../utils/errors';
import { requirePermission } from '../middlewares/rbac.middleware';
import { auditService, type AuditService } from '../services/audit.service';

export class VendasController {
  private vendasService: VendasService;
  private auth: AuthService;
  private audit: AuditService;

  constructor(
    svc: VendasService = vendasService,
    auth: AuthService = authService,
    audit: AuditService = auditService
  ) {
    this.vendasService = svc;
    this.auth = auth;
    this.audit = audit;
  }

  async listFaturas(filters?: unknown): Promise<IpcResponse<unknown>> {
    try {
      const session = this.auth.getCurrentSession();
      requirePermission(session, 'vendas', 'read');

      const result = await this.vendasService.listFaturas(filters);
      return ok(result);
    } catch (error) {
      if (error instanceof AppError) {
        return err(error.code, error.message, error.details);
      }
      return err('INTERNAL_ERROR', (error as Error)?.message || 'Erro ao listar faturas de venda.');
    }
  }

  async getFatura(id: string): Promise<IpcResponse<unknown>> {
    try {
      const session = this.auth.getCurrentSession();
      requirePermission(session, 'vendas', 'read');

      const result = await this.vendasService.getFatura(id);
      return ok(result);
    } catch (error) {
      if (error instanceof AppError) {
        return err(error.code, error.message, error.details);
      }
      return err('INTERNAL_ERROR', (error as Error)?.message || 'Erro ao obter fatura de venda.');
    }
  }

  async emitirFatura(payload: unknown): Promise<IpcResponse<unknown>> {
    try {
      const session = this.auth.getCurrentSession();
      requirePermission(session, 'vendas', 'write');
      const s = session!;

      const result = await this.vendasService.emitirFatura(payload) as any;
      if (s.empresaConfigId) {
        await this.audit.registar({
          empresaId: s.empresaConfigId,
          utilizadorId: s.id,
          acao: 'criar',
          entidade: 'FaturaVenda',
          entidadeId: result?.id,
          modulo: 'vendas',
          descricao: `Fatura emitida ${result?.numero ?? ''} (${result?.tipo ?? ''}).`,
          dadosNovos: {
            numero: result?.numero,
            tipo: result?.tipo,
            clienteId: result?.clienteId,
            totalLiquido: result?.totalLiquido,
            estadoDocumento: result?.estadoDocumento,
          },
        });
      }
      return ok(result);
    } catch (error) {
      if (error instanceof AppError) {
        return err(error.code, error.message, error.details);
      }
      return err('INTERNAL_ERROR', (error as Error)?.message || 'Erro ao emitir fatura de venda.');
    }
  }

  async anularFatura(id: string, motivo: string): Promise<IpcResponse<unknown>> {
    try {
      const session = this.auth.getCurrentSession();
      requirePermission(session, 'vendas', 'write');
      const s = session!;

      const result = await this.vendasService.anularFatura(id, motivo) as any;
      if (s.empresaConfigId) {
        await this.audit.registar({
          empresaId: s.empresaConfigId,
          utilizadorId: s.id,
          acao: 'anular',
          entidade: 'FaturaVenda',
          entidadeId: result?.id ?? id,
          modulo: 'vendas',
          descricao: `Fatura anulada ${result?.numero ?? id}.`,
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
      if (error instanceof AppError) {
        return err(error.code, error.message, error.details);
      }
      return err('INTERNAL_ERROR', (error as Error)?.message || 'Erro ao anular fatura de venda.');
    }
  }

  async getDocumentoImprimivel(id: string): Promise<IpcResponse<unknown>> {
    try {
      const session = this.auth.getCurrentSession();
      requirePermission(session, 'vendas', 'read');
      const s = session!;

      const result = await this.vendasService.getDocumentoImprimivel(id) as any;
      if (s.empresaConfigId) {
        await this.audit.registar({
          empresaId: s.empresaConfigId,
          utilizadorId: s.id,
          acao: 'imprimir',
          entidade: 'FaturaVenda',
          entidadeId: id,
          modulo: 'vendas',
          descricao: `Documento de venda preparado para impressão ${result?.numero ?? id}.`,
          dadosNovos: { numero: result?.numero, tipoDocumento: result?.tipoDocumento },
        });
      }
      return ok(result);
    } catch (error) {
      if (error instanceof AppError) {
        return err(error.code, error.message, error.details);
      }
      return err('INTERNAL_ERROR', (error as Error)?.message || 'Erro ao obter modelo de impressão da fatura.');
    }
  }
}

export const vendasController = new VendasController();
