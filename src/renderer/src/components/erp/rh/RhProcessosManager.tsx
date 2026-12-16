import { cn } from '@/lib/utils';
import { formatarDataV4, type RhV4CampoDef, type RhV4ColunaDef } from './RhV4Manager';
import RhV4Manager from './RhV4Manager';
import type { RhProcessoDisciplinarDto } from '@/@types/electron';

const TIPO_PROCESSO_OPCOES = [
  { value: 'PROCESSO_DISCIPLINAR', label: 'Processo disciplinar' },
  { value: 'ADVERTENCIA', label: 'Advertência' },
  { value: 'SANCAO', label: 'Sanção' },
] as const;

const ESTADO_LABEL: Record<string, string> = {
  ABERTO: 'Aberto',
  EM_ANALISE: 'Em análise',
  DECISIONADO: 'Decidido',
  ARQUIVADO: 'Arquivado',
};

const ESTADO_BADGE: Record<string, string> = {
  ABERTO: 'bg-amber-100 text-amber-800',
  EM_ANALISE: 'bg-blue-100 text-blue-800',
  DECISIONADO: 'bg-green-100 text-green-800',
  ARQUIVADO: 'bg-muted text-muted-foreground',
};

const colunas: RhV4ColunaDef[] = [
  {
    chave: 'funcionarioNome',
    titulo: 'Funcionário',
    render: (row: RhProcessoDisciplinarDto) => row.funcionarioNome ?? row.funcionarioId,
  },
  { chave: 'tipo', titulo: 'Tipo' },
  { chave: 'descricao', titulo: 'Descrição' },
  {
    chave: 'dataOcorrencia',
    titulo: 'Data ocorrência',
    render: (row: RhProcessoDisciplinarDto) => formatarDataV4(row.dataOcorrencia),
  },
  { chave: 'decisao', titulo: 'Decisão' },
  {
    chave: 'estado',
    titulo: 'Estado',
    render: (row: RhProcessoDisciplinarDto) => (
      <span className={cn('inline-flex items-center px-2 py-1 rounded-full text-xs font-medium', ESTADO_BADGE[row.estado] ?? 'bg-muted text-muted-foreground')}>
        {ESTADO_LABEL[row.estado] ?? row.estado}
      </span>
    ),
  },
  {
    chave: 'documentoPath',
    titulo: 'Documento',
    render: (row: RhProcessoDisciplinarDto) =>
      row.documentoPath ? '📎 Anexado' : '—',
  },
];

const campos: RhV4CampoDef[] = [
  {
    nome: 'funcionarioId',
    label: 'Funcionário',
    tipo: 'select',
    obrigatorio: true,
    origem: 'funcionarios',
  },
  {
    nome: 'tipo',
    label: 'Tipo de processo',
    tipo: 'select',
    obrigatorio: true,
    opcoes: TIPO_PROCESSO_OPCOES.map((opcao) => ({ value: opcao.value, label: opcao.label })),
    valorInicial: 'PROCESSO_DISCIPLINAR',
  },
  { nome: 'descricao', label: 'Descrição', tipo: 'textarea', obrigatorio: true },
  { nome: 'dataOcorrencia', label: 'Data da ocorrência', tipo: 'data', obrigatorio: true },
  { nome: 'decisao', label: 'Decisão', tipo: 'textarea' },
  {
    nome: 'estado',
    label: 'Estado',
    tipo: 'select',
    opcoes: Object.entries(ESTADO_LABEL).map(([value, label]) => ({ value, label })),
    valorInicial: 'ABERTO',
  },
  {
    nome: 'documentoPath',
    label: 'Documento anexo',
    tipo: 'texto',
    arquivo: true,
    placeholder: 'Selecione o ficheiro do processo',
  },
];

export default function RhProcessosManager() {
  return (
    <div className="space-y-4" data-testid="rh-v4-processos">
      <RhV4Manager
        entidade="processo"
        titulo="Processo disciplinar"
        descricao="Processos disciplinares, advertências e sanções, com documento de suporte."
        botaoCriarLabel="Novo processo"
        searchPlaceholder="Pesquisar processos…"
        colunas={colunas}
        campos={campos}
      />
    </div>
  );
}
