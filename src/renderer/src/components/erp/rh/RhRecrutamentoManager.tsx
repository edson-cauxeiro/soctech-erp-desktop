import { useEffect, useState } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Label } from '@/components/ui/label';
import { SearchSelect } from '@/components/ui/SearchSelect';
import { cn } from '@/lib/utils';
import { formatarDataV4, type RhV4CampoDef, type RhV4ColunaDef } from './RhV4Manager';
import RhV4Manager from './RhV4Manager';
import { rhApi } from '@/api/rh.api';
import type { RhCandidaturaDto, RhVagaDto } from '@/@types/electron';

const ESTADO_LABEL: Record<string, string> = {
  ABERTA: 'Aberta',
  EM_ANALISE: 'Em análise',
  FECHADA: 'Fechada',
  CANCELADA: 'Cancelada',
  RECEBIDA: 'Recebida',
  ENTREVISTA: 'Entrevista',
  APROVADA: 'Aprovada',
  REJEITADA: 'Rejeitada',
};

const ESTADO_BADGE: Record<string, string> = {
  ABERTA: 'bg-green-100 text-green-800',
  EM_ANALISE: 'bg-blue-100 text-blue-800',
  FECHADA: 'bg-muted text-muted-foreground',
  CANCELADA: 'bg-muted text-muted-foreground',
  RECEBIDA: 'bg-amber-100 text-amber-800',
  ENTREVISTA: 'bg-blue-100 text-blue-800',
  APROVADA: 'bg-green-100 text-green-800',
  REJEITADA: 'bg-red-100 text-red-800',
};

const estadoOpcoes = Object.entries(ESTADO_LABEL).map(([value, label]) => ({ value, label }));

function badge(estado: string) {
  return (
    <span className={cn('inline-flex items-center px-2 py-1 rounded-full text-xs font-medium', ESTADO_BADGE[estado] ?? 'bg-muted text-muted-foreground')}>
      {ESTADO_LABEL[estado] ?? estado}
    </span>
  );
}

const colunasVagas: RhV4ColunaDef[] = [
  { chave: 'titulo', titulo: 'Vaga' },
  { chave: 'descricao', titulo: 'Descrição' },
  { chave: 'requisitos', titulo: 'Requisitos' },
  {
    chave: 'departamentoNome',
    titulo: 'Departamento',
    render: (row: RhVagaDto) => row.departamentoNome ?? '—',
  },
  {
    chave: 'dataAbertura',
    titulo: 'Abertura',
    render: (row: RhVagaDto) => formatarDataV4(row.dataAbertura),
  },
  {
    chave: 'dataFecho',
    titulo: 'Fecho',
    render: (row: RhVagaDto) => formatarDataV4(row.dataFecho),
  },
  {
    chave: 'estado',
    titulo: 'Estado',
    render: (row: RhVagaDto) => badge(row.estado),
  },
  {
    chave: 'totalCandidaturas',
    titulo: 'Candidaturas',
    render: (row: RhVagaDto) => String(row.totalCandidaturas ?? 0),
  },
];

const camposVagas: RhV4CampoDef[] = [
  { nome: 'titulo', label: 'Título da vaga', tipo: 'texto', obrigatorio: true },
  { nome: 'descricao', label: 'Descrição', tipo: 'textarea' },
  { nome: 'requisitos', label: 'Requisitos', tipo: 'textarea' },
  { nome: 'departamentoId', label: 'Departamento', tipo: 'select', origem: 'departamentos' },
  { nome: 'dataAbertura', label: 'Data de abertura', tipo: 'data', obrigatorio: true },
  { nome: 'dataFecho', label: 'Data de fecho', tipo: 'data' },
  { nome: 'estado', label: 'Estado', tipo: 'select', opcoes: estadoOpcoes, valorInicial: 'ABERTA' },
];

const colunasCandidaturas: RhV4ColunaDef[] = [
  { chave: 'nome', titulo: 'Candidato' },
  {
    chave: 'vagaTitulo',
    titulo: 'Vaga',
    render: (row: RhCandidaturaDto) => row.vagaTitulo ?? row.vagaId,
  },
  { chave: 'email', titulo: 'Email' },
  { chave: 'telefone', titulo: 'Telefone' },
  { chave: 'origem', titulo: 'Origem' },
  {
    chave: 'estado',
    titulo: 'Estado',
    render: (row: RhCandidaturaDto) => badge(row.estado),
  },
  {
    chave: 'cvPath',
    titulo: 'CV',
    render: (row: RhCandidaturaDto) => (row.cvPath ? '📎 Anexado' : '—'),
  },
  { chave: 'observacoes', titulo: 'Observações' },
];

const camposCandidaturas: RhV4CampoDef[] = [
  { nome: 'vagaId', label: 'Vaga', tipo: 'select', origem: 'vagas', obrigatorio: true },
  { nome: 'nome', label: 'Nome do candidato', tipo: 'texto', obrigatorio: true },
  { nome: 'email', label: 'Email', tipo: 'texto', placeholder: 'nome@exemplo.com' },
  { nome: 'telefone', label: 'Telefone', tipo: 'texto' },
  { nome: 'origem', label: 'Origem', tipo: 'texto', placeholder: 'Ex.: Portal, indicação…' },
  { nome: 'estado', label: 'Estado', tipo: 'select', opcoes: estadoOpcoes, valorInicial: 'RECEBIDA' },
  { nome: 'observacoes', label: 'Observações', tipo: 'textarea' },
  {
    nome: 'cvPath',
    label: 'Curriculum vitae',
    tipo: 'texto',
    arquivo: true,
    placeholder: 'Selecione o ficheiro do CV',
  },
];

export default function RhRecrutamentoManager() {
  const [aba, setAba] = useState('vagas');
  const [vagaFiltro, setVagaFiltro] = useState('');
  const [opcoesVagas, setOpcoesVagas] = useState<{ value: string; label: string }[]>([]);

  useEffect(() => {
    let ativo = true;
    void rhApi.v4.listar({ entidade: 'vaga', take: 500 }).then((resp) => {
      if (!ativo || !resp.success) return;
      setOpcoesVagas(
        resp.data.items.map((item) => {
          const vaga = item as RhVagaDto;
          return { value: vaga.id, label: vaga.titulo ?? vaga.id };
        })
      );
    });
    return () => {
      ativo = false;
    };
  }, []);

  return (
    <div className="space-y-4" data-testid="rh-v4-recrutamento">
      <Tabs value={aba} onValueChange={setAba}>
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="vagas">Vagas</TabsTrigger>
          <TabsTrigger value="candidaturas">Candidaturas</TabsTrigger>
        </TabsList>
        <TabsContent value="vagas" className="mt-4">
          <RhV4Manager
            entidade="vaga"
            titulo="Vaga"
            descricao="Vagas abertas, requisitos e volume de candidaturas."
            botaoCriarLabel="Nova vaga"
            searchPlaceholder="Pesquisar vagas…"
            colunas={colunasVagas}
            campos={camposVagas}
          />
        </TabsContent>
        <TabsContent value="candidaturas" className="mt-4 space-y-4">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
            <Label htmlFor="filtro-vaga" className="shrink-0">Filtrar por vaga</Label>
            <div className="w-full sm:max-w-md">
              <SearchSelect
                id="filtro-vaga"
                options={opcoesVagas}
                value={vagaFiltro}
                onChange={setVagaFiltro}
                placeholder="Todas as vagas"
                allowClear
              />
            </div>
          </div>
          <RhV4Manager
            entidade="candidatura"
            titulo="Candidatura"
            descricao="Candidaturas recebidas, com CV e estado de seleção."
            botaoCriarLabel="Nova candidatura"
            searchPlaceholder="Pesquisar candidaturas…"
            colunas={colunasCandidaturas}
            campos={camposCandidaturas}
            filtros={{ vagaId: vagaFiltro || undefined }}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}
