import { useState } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { cn } from '@/lib/utils';
import { formatCurrency } from '@/utils/currency';
import { formatarDataV4, type RhV4CampoDef, type RhV4ColunaDef } from './RhV4Manager';
import RhV4Manager from './RhV4Manager';
import type { RhFormacaoDto, RhMissaoDto } from '@/@types/electron';

const ESTADO_LABEL: Record<string, string> = {
  PLANEADA: 'Planeada',
  EM_CURSO: 'Em curso',
  CONCLUIDA: 'Concluída',
  CANCELADA: 'Cancelada',
};

const ESTADO_BADGE: Record<string, string> = {
  PLANEADA: 'bg-amber-100 text-amber-800',
  EM_CURSO: 'bg-blue-100 text-blue-800',
  CONCLUIDA: 'bg-green-100 text-green-800',
  CANCELADA: 'bg-muted text-muted-foreground',
};

const estadoOpcoes = Object.entries(ESTADO_LABEL).map(([value, label]) => ({ value, label }));

const colunasFormacao: RhV4ColunaDef[] = [
  { chave: 'titulo', titulo: 'Título' },
  { chave: 'descricao', titulo: 'Descrição' },
  {
    chave: 'departamentoNome',
    titulo: 'Departamento',
    render: (row: RhFormacaoDto) => row.departamentoNome ?? '—',
  },
  {
    chave: 'dataInicio',
    titulo: 'Início',
    render: (row: RhFormacaoDto) => formatarDataV4(row.dataInicio),
  },
  {
    chave: 'dataFim',
    titulo: 'Fim',
    render: (row: RhFormacaoDto) => formatarDataV4(row.dataFim),
  },
  {
    chave: 'estado',
    titulo: 'Estado',
    render: (row: RhFormacaoDto) => (
      <span className={cn('inline-flex items-center px-2 py-1 rounded-full text-xs font-medium', ESTADO_BADGE[row.estado] ?? 'bg-muted text-muted-foreground')}>
        {ESTADO_LABEL[row.estado] ?? row.estado}
      </span>
    ),
  },
];

const camposFormacao: RhV4CampoDef[] = [
  { nome: 'titulo', label: 'Título', tipo: 'texto', obrigatorio: true },
  { nome: 'descricao', label: 'Descrição', tipo: 'textarea' },
  { nome: 'departamentoId', label: 'Departamento', tipo: 'select', origem: 'departamentos' },
  { nome: 'dataInicio', label: 'Data de início', tipo: 'data' },
  { nome: 'dataFim', label: 'Data de fim', tipo: 'data' },
  { nome: 'estado', label: 'Estado', tipo: 'select', opcoes: estadoOpcoes, valorInicial: 'PLANEADA' },
];

const colunasMissoes: RhV4ColunaDef[] = [
  { chave: 'descricao', titulo: 'Descrição' },
  {
    chave: 'funcionarioNome',
    titulo: 'Funcionário',
    render: (row: RhMissaoDto) => row.funcionarioNome ?? '—',
  },
  { chave: 'local', titulo: 'Local' },
  { chave: 'tipoLocal', titulo: 'Tipo de local' },
  { chave: 'tipoServico', titulo: 'Tipo de serviço' },
  {
    chave: 'valorDeslocacao',
    titulo: 'Deslocação',
    render: (row: RhMissaoDto) => formatCurrency(Number(row.valorDeslocacao ?? 0)),
  },
  {
    chave: 'valorAlojamento',
    titulo: 'Alojamento',
    render: (row: RhMissaoDto) => formatCurrency(Number(row.valorAlojamento ?? 0)),
  },
  {
    chave: 'dataInicio',
    titulo: 'Início',
    render: (row: RhMissaoDto) => formatarDataV4(row.dataInicio),
  },
  {
    chave: 'dataFim',
    titulo: 'Fim',
    render: (row: RhMissaoDto) => formatarDataV4(row.dataFim),
  },
  {
    chave: 'estado',
    titulo: 'Estado',
    render: (row: RhMissaoDto) => (
      <span className={cn('inline-flex items-center px-2 py-1 rounded-full text-xs font-medium', ESTADO_BADGE[row.estado] ?? 'bg-muted text-muted-foreground')}>
        {ESTADO_LABEL[row.estado] ?? row.estado}
      </span>
    ),
  },
];

const camposMissoes: RhV4CampoDef[] = [
  { nome: 'descricao', label: 'Descrição', tipo: 'textarea', obrigatorio: true },
  { nome: 'local', label: 'Local', tipo: 'texto', obrigatorio: true },
  {
    nome: 'tipoLocal',
    label: 'Tipo de local',
    tipo: 'select',
    opcoes: [
      { value: 'INTERIOR', label: 'Interior' },
      { value: 'EXTERIOR', label: 'Exterior' },
    ],
    valorInicial: 'INTERIOR',
  },
  { nome: 'valorDeslocacao', label: 'Valor de deslocação (AOA)', tipo: 'moeda' },
  { nome: 'valorAlojamento', label: 'Valor de alojamento (AOA)', tipo: 'moeda' },
  { nome: 'tipoServico', label: 'Tipo de serviço', tipo: 'texto', obrigatorio: true },
  { nome: 'funcionarioId', label: 'Funcionário', tipo: 'select', origem: 'funcionarios' },
  { nome: 'dataInicio', label: 'Data de início', tipo: 'data' },
  { nome: 'dataFim', label: 'Data de fim', tipo: 'data' },
  { nome: 'estado', label: 'Estado', tipo: 'select', opcoes: estadoOpcoes, valorInicial: 'PLANEADA' },
];

export default function RhFormacaoMissoesManager() {
  const [aba, setAba] = useState('formacao');

  return (
    <div className="space-y-4" data-testid="rh-v4-formacaoMissoes">
      <Tabs value={aba} onValueChange={setAba}>
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="formacao">Formação</TabsTrigger>
          <TabsTrigger value="missoes">Missões</TabsTrigger>
        </TabsList>
        <TabsContent value="formacao" className="mt-4">
          <RhV4Manager
            entidade="formacao"
            titulo="Formação"
            descricao="Ações de formação e capacitação por departamento."
            botaoCriarLabel="Nova formação"
            searchPlaceholder="Pesquisar formações…"
            colunas={colunasFormacao}
            campos={camposFormacao}
          />
        </TabsContent>
        <TabsContent value="missoes" className="mt-4">
          <RhV4Manager
            entidade="missao"
            titulo="Missão"
            descricao="Missões com deslocação, alojamento e tipo de serviço."
            botaoCriarLabel="Nova missão"
            searchPlaceholder="Pesquisar missões…"
            colunas={colunasMissoes}
            campos={camposMissoes}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}
