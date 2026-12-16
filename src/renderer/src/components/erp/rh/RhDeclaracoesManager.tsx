import { formatarDataV4, type RhV4CampoDef, type RhV4ColunaDef } from './RhV4Manager';
import RhV4Manager from './RhV4Manager';
import type { RhDeclaracaoEmitidaDto } from '@/@types/electron';

const TIPO_DECLARACAO_OPCOES = [
  { value: 'SERVICO', label: 'Serviço' },
  { value: 'ABERTURA_CONTA_BANCARIA', label: 'Abertura de conta bancária' },
  { value: 'SOLICITACAO_VISTO', label: 'Solicitação de visto' },
  { value: 'CARTA_RECOMENDACAO', label: 'Carta de recomendação' },
] as const;

const TIPO_LABEL: Record<string, string> = Object.fromEntries(
  TIPO_DECLARACAO_OPCOES.map((opcao) => [opcao.value, opcao.label])
);

const colunas: RhV4ColunaDef[] = [
  {
    chave: 'funcionarioNome',
    titulo: 'Funcionário',
    render: (row: RhDeclaracaoEmitidaDto) => row.funcionarioNome ?? '—',
  },
  {
    chave: 'tipo',
    titulo: 'Tipo',
    render: (row: RhDeclaracaoEmitidaDto) => TIPO_LABEL[row.tipo] ?? row.tipo,
  },
  { chave: 'referencia', titulo: 'Referência' },
  { chave: 'destinatario', titulo: 'Destinatário' },
  {
    chave: 'emitidoEm',
    titulo: 'Emitida em',
    render: (row: RhDeclaracaoEmitidaDto) => formatarDataV4(row.emitidoEm),
  },
];

const campos: RhV4CampoDef[] = [
  { nome: 'funcionarioId', label: 'Funcionário', tipo: 'select', origem: 'funcionarios' },
  {
    nome: 'tipo',
    label: 'Tipo de declaração',
    tipo: 'select',
    obrigatorio: true,
    opcoes: TIPO_DECLARACAO_OPCOES.map((opcao) => ({ value: opcao.value, label: opcao.label })),
    valorInicial: 'SERVICO',
  },
  { nome: 'referencia', label: 'Referência', tipo: 'texto', placeholder: 'Ref. / processo' },
  { nome: 'destinatario', label: 'Destinatário', tipo: 'texto', placeholder: 'Entidade destinatária' },
  { nome: 'conteudo', label: 'Conteúdo', tipo: 'textarea', placeholder: 'Texto da declaração' },
];

export default function RhDeclaracoesManager() {
  return (
    <div className="space-y-4" data-testid="rh-v4-declaracoes">
      <RhV4Manager
        entidade="declaracao"
        titulo="Declaração"
        descricao="Emissão e histórico de declarações de serviço, conta bancária, visto e recomendação."
        botaoCriarLabel="Emitir declaração"
        searchPlaceholder="Pesquisar declarações…"
        colunas={colunas}
        campos={campos}
      />
    </div>
  );
}
