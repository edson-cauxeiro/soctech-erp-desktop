import { useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SearchSelect } from '@/components/ui/SearchSelect';
import { FormDialog } from '@/components/erp/FormDialog';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { rhApi } from '@/api/rh.api';
import { formatarDataV4, type RhV4CampoDef, type RhV4ColunaDef } from './RhV4Manager';
import RhV4Manager from './RhV4Manager';
import type { RhTarefaDto, RhTarefaExecucaoDto } from '@/@types/electron';

const ESTADO_LABEL: Record<string, string> = {
  PENDENTE: 'Pendente',
  EM_CURSO: 'Em curso',
  CONCLUIDA: 'Concluída',
  CANCELADA: 'Cancelada',
};

const ESTADO_BADGE: Record<string, string> = {
  PENDENTE: 'bg-amber-100 text-amber-800',
  EM_CURSO: 'bg-blue-100 text-blue-800',
  CONCLUIDA: 'bg-green-100 text-green-800',
  CANCELADA: 'bg-muted text-muted-foreground',
};

const colunas: RhV4ColunaDef[] = [
  { chave: 'titulo', titulo: 'Tarefa' },
  { chave: 'descricao', titulo: 'Descrição' },
  {
    chave: 'departamentoNome',
    titulo: 'Departamento',
    render: (row: RhTarefaDto) => row.departamentoNome ?? '—',
  },
  {
    chave: 'dataPrevista',
    titulo: 'Data prevista',
    render: (row: RhTarefaDto) => formatarDataV4(row.dataPrevista),
  },
  {
    chave: 'estado',
    titulo: 'Estado',
    render: (row: RhTarefaDto) => (
      <span className={cn('inline-flex items-center px-2 py-1 rounded-full text-xs font-medium', ESTADO_BADGE[row.estado] ?? 'bg-muted text-muted-foreground')}>
        {ESTADO_LABEL[row.estado] ?? row.estado}
      </span>
    ),
  },
  {
    chave: 'execucoes',
    titulo: 'Execuções (desempenho)',
    render: (row: RhTarefaDto) => <ResumoExecucoes execucoes={row.execucoes ?? []} />,
  },
];

const campos: RhV4CampoDef[] = [
  { nome: 'titulo', label: 'Título', tipo: 'texto', obrigatorio: true },
  { nome: 'descricao', label: 'Descrição', tipo: 'textarea' },
  { nome: 'departamentoId', label: 'Departamento', tipo: 'select', origem: 'departamentos' },
  { nome: 'dataPrevista', label: 'Data prevista', tipo: 'data' },
  {
    nome: 'estado',
    label: 'Estado',
    tipo: 'select',
    opcoes: Object.entries(ESTADO_LABEL).map(([value, label]) => ({ value, label })),
    valorInicial: 'PENDENTE',
  },
];

function ResumoExecucoes({ execucoes }: { execucoes: RhTarefaExecucaoDto[] }) {
  if (execucoes.length === 0) {
    return <span className="text-xs text-muted-foreground">Sem execuções registadas</span>;
  }
  const realizadas = execucoes.filter((execucao) => execucao.realizada).length;
  const naoRealizadas = execucoes.length - realizadas;

  return (
    <div className="space-y-1.5 max-w-[300px]">
      <div className="flex flex-wrap gap-1">
        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-green-100 text-green-800">
          {realizadas} realizadas
        </span>
        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-amber-100 text-amber-800">
          {naoRealizadas} não realizadas
        </span>
      </div>
      {execucoes.map((execucao) => (
        <div key={execucao.id} className="text-[11px] leading-snug text-muted-foreground">
          <span className="font-medium text-foreground">
            {execucao.funcionarioNome ?? execucao.funcionarioId}
          </span>
          <span className={cn('ml-1', execucao.realizada ? 'text-green-700' : 'text-amber-700')}>
            · {execucao.realizada ? 'Realizada' : 'Não realizada'}
          </span>
          <span> · {formatarDataV4(execucao.dataExecucao)}</span>
          {execucao.motivo && <div>Motivo: {execucao.motivo}</div>}
          {execucao.observacao && <div>Obs.: {execucao.observacao}</div>}
        </div>
      ))}
    </div>
  );
}

interface ExecucaoForm {
  funcionarioId: string;
  realizada: boolean;
  motivo: string;
  observacao: string;
  dataExecucao: string;
}

function formularioVazio(): ExecucaoForm {
  return {
    funcionarioId: '',
    realizada: true,
    motivo: '',
    observacao: '',
    dataExecucao: new Date().toISOString().slice(0, 10),
  };
}

export default function RhTarefasManager() {
  const [tarefaAlvo, setTarefaAlvo] = useState<RhTarefaDto | null>(null);
  const [form, setForm] = useState<ExecucaoForm>(formularioVazio);
  const [funcionarios, setFuncionarios] = useState<{ value: string; label: string }[]>([]);
  const [aSubmeter, setASubmeter] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let ativo = true;
    void rhApi.funcionarios.listar({ take: 500 }).then((resp) => {
      if (!ativo || !resp.success) return;
      setFuncionarios(
        resp.data.items.map((f) => ({ value: f.id, label: `${f.codigo} - ${f.nome}` }))
      );
    });
    return () => {
      ativo = false;
    };
  }, []);

  const abrirExecucao = (tarefa: RhTarefaDto) => {
    setTarefaAlvo(tarefa);
    setForm(formularioVazio());
  };

  const submeter = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!tarefaAlvo) return;
    if (!form.funcionarioId) {
      toast.error('Selecione o funcionário da execução.');
      return;
    }
    setASubmeter(true);
    try {
      const resp = await rhApi.v4.marcarTarefa({
        tarefaId: tarefaAlvo.id,
        funcionarioId: form.funcionarioId,
        realizada: form.realizada,
        motivo: form.motivo.trim() || null,
        observacao: form.observacao.trim() || null,
        dataExecucao: form.dataExecucao || null,
      });
      if (!resp.success) {
        toast.error('Erro ao marcar execução', { description: resp.error?.message });
        return;
      }
      toast.success(
        form.realizada ? 'Execução marcada como realizada.' : 'Execução marcada como não realizada.'
      );
      setTarefaAlvo(null);
      setRefreshKey((atual) => atual + 1);
    } catch {
      toast.error('Erro inesperado ao marcar execução.');
    } finally {
      setASubmeter(false);
    }
  };

  return (
    <div className="space-y-4" data-testid="rh-v4-tarefas">
      <RhV4Manager
        entidade="tarefa"
        titulo="Tarefas"
        descricao="Planeamento de tarefas e registo das execuções por funcionário."
        botaoCriarLabel="Nova tarefa"
        searchPlaceholder="Pesquisar tarefas…"
        colunas={colunas}
        campos={campos}
        refreshKey={refreshKey}
        extraActions={(row) => (
          <Button
            variant="ghost"
            size="icon"
            title="Marcar execução"
            onClick={() => abrirExecucao(row as RhTarefaDto)}
          >
            <CheckCircle2 className="w-4 h-4" />
          </Button>
        )}
      />

      <FormDialog
        open={tarefaAlvo !== null}
        onOpenChange={(aberto) => {
          if (!aberto) setTarefaAlvo(null);
        }}
        title="Marcar execução"
        description={tarefaAlvo?.titulo}
      >
        <form onSubmit={submeter} className="flex h-full min-h-0 flex-col">
          <div className="flex-1 min-h-0 overflow-y-auto px-6 py-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1 sm:col-span-2">
                <Label htmlFor="exec-funcionario">Funcionário *</Label>
                <SearchSelect
                  id="exec-funcionario"
                  options={funcionarios}
                  value={form.funcionarioId}
                  onChange={(valor) => setForm((anterior) => ({ ...anterior, funcionarioId: valor }))}
                  placeholder="Selecione o funcionário…"
                  required
                  portal
                />
              </div>
              <div className="flex items-start gap-2 pt-2 sm:col-span-2">
                <input
                  id="exec-realizada"
                  type="checkbox"
                  checked={form.realizada}
                  onChange={(event) =>
                    setForm((anterior) => ({ ...anterior, realizada: event.target.checked }))
                  }
                  className="w-4 h-4 mt-0.5 rounded border-input text-primary focus:ring-primary"
                />
                <div>
                  <Label htmlFor="exec-realizada" className="cursor-pointer">Realizada</Label>
                  <p className="text-[11px] text-muted-foreground">
                    Desmarque para registar uma execução não realizada (motivo obrigatório na prática).
                  </p>
                </div>
              </div>
              <div className="space-y-1">
                <Label htmlFor="exec-data">Data da execução</Label>
                <Input
                  id="exec-data"
                  type="date"
                  value={form.dataExecucao}
                  onChange={(event) =>
                    setForm((anterior) => ({ ...anterior, dataExecucao: event.target.value }))
                  }
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="exec-motivo">Motivo</Label>
                <Input
                  id="exec-motivo"
                  value={form.motivo}
                  onChange={(event) =>
                    setForm((anterior) => ({ ...anterior, motivo: event.target.value }))
                  }
                  placeholder="Motivo da não realização"
                />
              </div>
              <div className="space-y-1 sm:col-span-2">
                <Label htmlFor="exec-observacao">Observação</Label>
                <textarea
                  id="exec-observacao"
                  rows={3}
                  value={form.observacao}
                  onChange={(event) =>
                    setForm((anterior) => ({ ...anterior, observacao: event.target.value }))
                  }
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                />
              </div>
            </div>
          </div>
          <div className="shrink-0 border-t border-border bg-muted/20 px-6 py-3 flex items-center justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setTarefaAlvo(null)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={aSubmeter}>
              {aSubmeter && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Registar execução
            </Button>
          </div>
        </form>
      </FormDialog>
    </div>
  );
}
