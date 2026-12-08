/**
 * @file documentos-print.types.ts
 * @description Tipos partilhados para visualização, impressão e exportação PDF
 * de documentos do módulo de Recursos Humanos (adaptados do modelo A4 das faturas).
 */

export type TipoDocumentoRhPrint =
  | 'RECIBO_VENCIMENTO'
  | 'PROCESSAMENTO_RH'
  | 'COMPROVATIVO_PAGAMENTO_RH'
  | 'ORDEM_PAGAMENTO_RH'
  | 'MARCACAO_FERIAS_RH';

export interface RhDocumentoEmissorDto {
  nome: string;
  nif: string;
  endereco: string;
  pais: string;
  telefone?: string | null;
  email?: string | null;
  logotipoUrl?: string | null;
}

export interface RhDocumentoColaboradorDto {
  codigo: string;
  nome: string;
  nif?: string | null;
  documentoNumero?: string | null;
  niss?: string | null;
  departamento?: string | null;
  cargo?: string | null;
  categoria?: string | null;
  dataAdmissao?: string | Date | null;
  formaPagamento?: string | null;
  banco?: string | null;
  iban?: string | null;
  telefone?: string | null;
  email?: string | null;
  endereco?: string | null;
}

export interface RhDocumentoRubricaLinhaDto {
  codigo: string;
  descricao: string;
  tipo: 'REMUNERACAO' | 'DESCONTO' | 'ENCARGO_PATRONAL';
  origem?: string | null;
  quantidade?: number | null;
  valorUnitario?: number | null;
  valor: number;
  incideIRT?: boolean;
  incideINSS?: boolean;
}

export interface RhDocumentoImpostosDto {
  baseINSS: number;
  baseIRT: number;
  inssTrabalhador: number;
  inssPatronal: number;
  irt: number;
  escalaoIrt?: {
    ordem: number;
    rendimentoDe: number;
    rendimentoAte: number | null;
    parcelaFixa: number;
    taxa: number;
    excessoDe: number;
  } | null;
}

export interface RhDocumentoOrdemItemDto {
  pagamentoId: string;
  funcionarioCodigo: string;
  funcionarioNome: string;
  banco?: string | null;
  iban?: string | null;
  valor: number;
  valorPago: number;
  estado: string;
  referencia?: string | null;
}

export interface RhDocumentoPrintDto {
  tipoDocumento: TipoDocumentoRhPrint;
  tituloDocumento: string;
  subtituloDocumento?: string | null;
  numero: string;
  serie?: string | null;
  dataEmissao: string | Date;
  estado: string;
  anulado: boolean;
  moeda: string;
  emissor: RhDocumentoEmissorDto;
  colaborador?: RhDocumentoColaboradorDto | null;
  metadados: Array<{ rotulo: string; valor: string }>;
  linhas?: RhDocumentoRubricaLinhaDto[];
  impostos?: RhDocumentoImpostosDto | null;
  totais?: {
    totalRemuneracoes?: number;
    totalDescontos?: number;
    totalEncargos?: number;
    liquido?: number;
    valorTotal?: number;
    valorPago?: number;
    valorPendente?: number;
    ocultarValores?: boolean;
  } | null;
  itensOrdem?: RhDocumentoOrdemItemDto[];
  ferias?: {
    ano: number;
    dataInicio: string | Date;
    dataFim: string | Date;
    dias: number;
    estado: string;
    observacao?: string | null;
  } | null;
  pagamentoInfo?: {
    formaPagamento: string;
    dataPagamento?: string | Date | null;
    referencia?: string | null;
    banco?: string | null;
    ordemNumero?: number | null;
    processamentoRef?: string | null;
    pagamentosCount?: number;
  } | null;
  observacoes?: string | null;
  notice?: string | null;
  rodapeNota?: string | null;
  assinaturaEsquerda?: string;
  assinaturaDireita?: string;
}
