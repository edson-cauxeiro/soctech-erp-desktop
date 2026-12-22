/**
 * @file extratos.validator.ts
 * @description Validadores Zod do upload de extratos de caixas e bancos.
 */

import { z } from 'zod';

const idObrigatorio = (campo: string) =>
  z.string({ required_error: `${campo} é obrigatório.` }).trim().min(1, `${campo} é obrigatório.`);

export const FORMATOS_EXTRATO = ['xlsx', 'pdf'] as const;
export type FormatoExtrato = (typeof FORMATOS_EXTRATO)[number];

export const analisarExtratoSchema = z.object({
  empresaId: idObrigatorio('A empresa'),
  contaBancariaId: idObrigatorio('A conta bancária'),
  nomeArquivo: z.string().trim().min(1, 'O nome do ficheiro é obrigatório.').max(255),
  conteudoBase64: z.string().min(1, 'O ficheiro está vazio.').max(15_000_000, 'Ficheiro demasiado grande.'),
});

export const linhaExtratoSchema = z.object({
  data: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Data inválida.'),
  descricao: z.string().trim().min(1, 'A descrição é obrigatória.').max(240),
  tipo: z.enum(['entrada', 'saida']),
  valor: z.coerce.number().positive('O valor deve ser superior a zero.').max(1_000_000_000),
  saldo: z.coerce.number().optional(),
  referencia: z.string().trim().max(60).optional(),
});

export const importarExtratoSchema = z.object({
  empresaId: idObrigatorio('A empresa'),
  contaBancariaId: idObrigatorio('A conta bancária'),
  nomeArquivo: z.string().trim().min(1, 'O nome do ficheiro é obrigatório.').max(255),
  formato: z.enum(FORMATOS_EXTRATO),
  linhas: z.array(linhaExtratoSchema).min(1, 'Não há movimentos para importar.').max(5000),
});

export const listarImportacoesExtratoSchema = z.object({
  empresaId: idObrigatorio('A empresa'),
  contaBancariaId: z.string().trim().optional(),
});

export type AnalisarExtratoInput = z.infer<typeof analisarExtratoSchema>;
export type LinhaExtratoInput = z.infer<typeof linhaExtratoSchema>;
export type ImportarExtratoInput = z.infer<typeof importarExtratoSchema>;
export type ListarImportacoesExtratoInput = z.infer<typeof listarImportacoesExtratoSchema>;
