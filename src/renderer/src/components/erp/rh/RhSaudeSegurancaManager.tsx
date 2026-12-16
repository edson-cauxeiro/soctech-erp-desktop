import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { formatarDataV4, type RhV4CampoDef, type RhV4ColunaDef } from './RhV4Manager';
import RhV4Manager from './RhV4Manager';
import type { RhSinistralidadeDto } from '@/@types/electron';

const GRAVIDADE_LABEL: Record<string, string> = {
  LEVE: 'Leve',
  MODERADA: 'Moderada',
  GRAVE: 'Grave',
  FATAL: 'Fatal',
};

const ESTADO_LABEL: Record<string, string> = {
  ABERTO: 'Aberto',
  EM_ANALISE: 'Em análise',
  INVESTIGACAO: 'Investigação',
  ENCERRADO: 'Encerrado',
  ARQUIVADO: 'Arquivado',
};

const ESTADO_BADGE: Record<string, string> = {
  ABERTO: 'bg-amber-100 text-amber-800',
  EM_ANALISE: 'bg-blue-100 text-blue-800',
  INVESTIGACAO: 'bg-orange-100 text-orange-800',
  ENCERRADO: 'bg-green-100 text-green-800',
  ARQUIVADO: 'bg-muted text-muted-foreground',
};

function badge(
  texto: string | null | undefined,
  rotulos: Record<string, string>,
  cores?: Record<string, string>
): ReactNode {
  if (!texto) return '—';
  return (
    <span className={cn('inline-flex items-center px-2 py-1 rounded-full text-xs font-medium', cores?.[texto] ?? 'bg-muted text-muted-foreground')}>
      {rotulos[texto] ?? texto}
    </span>
  );
}

const colunas: RhV4ColunaDef[] = [
  {
    chave: 'dataOcorrencia',
    titulo: 'Data',
    render: (row: RhSinistralidadeDto) => formatarDataV4(row.dataOcorrencia),
  },
  { chave: 'tipo', titulo: 'Tipo' },
  { chave: 'descricao', titulo: 'Descrição' },
  {
    chave: 'funcionarioNome',
    titulo: 'Funcionário / Departamento',
    render: (row: RhSinistralidadeDto) => row.funcionarioNome ?? row.departamentoNome ?? '—',
  },
  { chave: 'local', titulo: 'Local' },
  {
    chave: 'gravidade',
    titulo: 'Gravidade',
    render: (row: RhSinistralidadeDto) => badge(row.gravidade, GRAVIDADE_LABEL),
  },
  {
    chave: 'diasPerdidos',
    titulo: 'Dias perdidos',
    render: (row: RhSinistralidadeDto) =>
      row.diasPerdidos != null ? String(row.diasPerdidos) : '—',
  },
  {
    chave: 'estado',
    titulo: 'Estado',
    render: (row: RhSinistralidadeDto) => badge(row.estado, ESTADO_LABEL, ESTADO_BADGE),
  },
  { chave: 'observacoes', titulo: 'Observações' },
];

const campos: RhV4CampoDef[] = [
  { nome: 'dataOcorrencia', label: 'Data da ocorrência', tipo: 'data', obrigatorio: true },
  {
    nome: 'tipo',
    label: 'Tipo de sinistro',
    tipo: 'texto',
    obrigatorio: true,
    placeholder: 'Ex.: Acidente de trabalho',
  },
  { nome: 'descricao', label: 'Descrição', tipo: 'textarea', obrigatorio: true },
  { nome: 'funcionarioId', label: 'Funcionário', tipo: 'select', origem: 'funcionarios' },
  { nome: 'departamentoId', label: 'Departamento', tipo: 'select', origem: 'departamentos' },
  { nome: 'local', label: 'Local', tipo: 'texto', placeholder: 'Onde ocorreu' },
  {
    nome: 'gravidade',
    label: 'Gravidade',
    tipo: 'select',
    opcoes: Object.entries(GRAVIDADE_LABEL).map(([value, label]) => ({ value, label })),
  },
  { nome: 'diasPerdidos', label: 'Dias perdidos', tipo: 'numero', placeholder: '0' },
  {
    nome: 'estado',
    label: 'Estado',
    tipo: 'select',
    opcoes: Object.entries(ESTADO_LABEL).map(([value, label]) => ({ value, label })),
    valorInicial: 'ABERTO',
  },
  { nome: 'observacoes', label: 'Observações', tipo: 'textarea' },
];

export default function RhSaudeSegurancaManager() {
  return (
    <div className="space-y-4" data-testid="rh-v4-saude">
      <RhV4Manager
        entidade="sinistralidade"
        titulo="Sinistralidade"
        descricao="Registo de sinistros, acidentes e ocorrências de saúde e segurança no trabalho."
        botaoCriarLabel="Novo sinistro"
        searchPlaceholder="Pesquisar sinistros…"
        colunas={colunas}
        campos={campos}
      />
    </div>
  );
}
