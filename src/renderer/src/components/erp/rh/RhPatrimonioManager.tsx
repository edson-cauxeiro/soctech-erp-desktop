import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Handshake, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SearchSelect } from '@/components/ui/SearchSelect';
import { FormDialog } from '@/components/erp/FormDialog';
import { cn } from '@/lib/utils';
import { formatCurrency } from '@/utils/currency';
import { toast } from 'sonner';
import { rhApi } from '@/api/rh.api';
import { formatarDataV4, type RhV4CampoDef, type RhV4ColunaDef } from './RhV4Manager';
import RhV4Manager from './RhV4Manager';
import type {
  RhPatrimonioAtribuicaoDto,
  RhPatrimonioDto,
} from '@/@types/electron';

const ESTADO_LABEL: Record<string, string> = {
  DISPONIVEL: 'Disponível',
  ATRIBUIDO: 'Atribuído',
  EM_MANUTENCAO: 'Em manutenção',
  AVARIADO: 'Avariado',
  DESATIVADO: 'Desativado',
};

const ESTADO_BADGE: Record<string, string> = {
  DISPONIVEL: 'bg-green-100 text-green-800',
  ATRIBUIDO: 'bg-blue-100 text-blue-800',
  EM_MANUTENCAO: 'bg-amber-100 text-amber-800',
  AVARIADO: 'bg-red-100 text-red-800',
  DESATIVADO: 'bg-muted text-muted-foreground',
};

const campos: RhV4CampoDef[] = [
  { nome: 'codigo', label: 'Código', tipo: 'texto', obrigatorio: true },
  { nome: 'nome', label: 'Nome', tipo: 'texto', obrigatorio: true },
  { nome: 'tipo', label: 'Tipo', tipo: 'texto', placeholder: 'Ex.: Computador, veículo…' },
  {
    nome: 'estado',
    label: 'Estado',
    tipo: 'select',
    opcoes: Object.entries(ESTADO_LABEL).map(([value, label]) => ({ value, label })),
    valorInicial: 'DISPONIVEL',
  },
  { nome: 'valor', label: 'Valor (AOA)', tipo: 'moeda' },
  { nome: 'dataAquisicao', label: 'Data de aquisição', tipo: 'data' },
  { nome: 'descricao', label: 'Descrição', tipo: 'textarea' },
];

interface OpcoesPessoas {
  funcionarios: { value: string; label: string }[];
  departamentos: { value: string; label: string }[];
  nomesFuncionarios: Record<string, string>;
  nomesDepartamentos: Record<string, string>;
}

function listaAtribuicoes(
  atribuicoes: RhPatrimonioAtribuicaoDto[] | undefined,
  opcoes: OpcoesPessoas
): ReactNode {
  if (!atribuicoes || atribuicoes.length === 0) {
    return <span className="text-xs text-muted-foreground">Sem atribuições</span>;
  }
  return (
    <div className="space-y-1 max-w-[260px]">
      {atribuicoes.map((atribuicao) => {
        const destinatario = atribuicao.funcionarioId
          ? opcoes.nomesFuncionarios[atribuicao.funcionarioId] ?? atribuicao.funcionarioId
          : atribuicao.departamentoId
            ? opcoes.nomesDepartamentos[atribuicao.departamentoId] ?? atribuicao.departamentoId
            : '—';
        return (
          <div key={atribuicao.id} className="text-[11px] leading-snug">
            <span className="font-medium text-foreground">{destinatario}</span>
            <span className="text-muted-foreground"> · {formatarDataV4(atribuicao.dataAtribuicao)}</span>
            {atribuicao.dataDevolucao && (
              <span className="text-muted-foreground"> → {formatarDataV4(atribuicao.dataDevolucao)}</span>
            )}
            {atribuicao.observacao && (
              <div className="text-muted-foreground">Obs.: {atribuicao.observacao}</div>
            )}
          </div>
        );
      })}
    </div>
  );
}

interface AtribuirForm {
  funcionarioId: string;
  departamentoId: string;
  dataAtribuicao: string;
  observacao: string;
}

function formularioVazio(): AtribuirForm {
  return {
    funcionarioId: '',
    departamentoId: '',
    dataAtribuicao: new Date().toISOString().slice(0, 10),
    observacao: '',
  };
}

export default function RhPatrimonioManager() {
  const [alvo, setAlvo] = useState<RhPatrimonioDto | null>(null);
  const [form, setForm] = useState<AtribuirForm>(formularioVazio);
  const [aSubmeter, setASubmeter] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [opcoes, setOpcoes] = useState<OpcoesPessoas>({
    funcionarios: [],
    departamentos: [],
    nomesFuncionarios: {},
    nomesDepartamentos: {},
  });

  useEffect(() => {
    let ativo = true;
    void (async () => {
      try {
        const [funcionariosResp, departamentosResp] = await Promise.all([
          rhApi.funcionarios.listar({ take: 500 }),
          rhApi.config.departamentos.listar({ take: 500, ativo: true }),
        ]);
        if (!ativo) return;
        const nomesFuncionarios: Record<string, string> = {};
        const nomesDepartamentos: Record<string, string> = {};
        const funcionarios: { value: string; label: string }[] = [];
        const departamentos: { value: string; label: string }[] = [];
        if (funcionariosResp.success) {
          funcionariosResp.data.items.forEach((f) => {
            const label = `${f.codigo} - ${f.nome}`;
            funcionarios.push({ value: f.id, label });
            nomesFuncionarios[f.id] = label;
          });
        }
        if (departamentosResp.success) {
          departamentosResp.data.items.forEach((d) => {
            departamentos.push({ value: d.id, label: d.nome });
            nomesDepartamentos[d.id] = d.nome;
          });
        }
        setOpcoes({ funcionarios, departamentos, nomesFuncionarios, nomesDepartamentos });
      } catch {
        // Listas auxiliares indisponíveis: os IDs continuam visíveis na tabela.
      }
    })();
    return () => {
      ativo = false;
    };
  }, []);

  const colunas: RhV4ColunaDef[] = [
    { chave: 'codigo', titulo: 'Código' },
    { chave: 'nome', titulo: 'Nome' },
    { chave: 'tipo', titulo: 'Tipo' },
    {
      chave: 'estado',
      titulo: 'Estado',
      render: (row: RhPatrimonioDto) => (
        <span className={cn('inline-flex items-center px-2 py-1 rounded-full text-xs font-medium', ESTADO_BADGE[row.estado] ?? 'bg-muted text-muted-foreground')}>
          {ESTADO_LABEL[row.estado] ?? row.estado}
        </span>
      ),
    },
    {
      chave: 'valor',
      titulo: 'Valor',
      render: (row: RhPatrimonioDto) =>
        row.valor != null ? formatCurrency(Number(row.valor)) : '—',
    },
    {
      chave: 'dataAquisicao',
      titulo: 'Aquisição',
      render: (row: RhPatrimonioDto) => formatarDataV4(row.dataAquisicao),
    },
    { chave: 'descricao', titulo: 'Descrição' },
    {
      chave: 'atribuicoes',
      titulo: 'Atribuições',
      render: (row: RhPatrimonioDto) => listaAtribuicoes(row.atribuicoes, opcoes),
    },
  ];

  const abrirAtribuir = (patrimonio: RhPatrimonioDto) => {
    setAlvo(patrimonio);
    setForm(formularioVazio());
  };

  const submeter = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!alvo) return;
    setASubmeter(true);
    try {
      const resp = await rhApi.v4.atribuirPatrimonio({
        patrimonioId: alvo.id,
        funcionarioId: form.funcionarioId || null,
        departamentoId: form.departamentoId || null,
        dataAtribuicao: form.dataAtribuicao,
        observacao: form.observacao.trim() || null,
      });
      if (!resp.success) {
        toast.error('Erro ao atribuir património', { description: resp.error?.message });
        return;
      }
      toast.success('Património atribuído.');
      setAlvo(null);
      setRefreshKey((atual) => atual + 1);
    } catch {
      toast.error('Erro inesperado ao atribuir património.');
    } finally {
      setASubmeter(false);
    }
  };

  return (
    <div className="space-y-4" data-testid="rh-v4-patrimonio">
      <RhV4Manager
        entidade="patrimonio"
        titulo="Património"
        descricao="Inventário de bens e atribuições a funcionários ou departamentos."
        botaoCriarLabel="Novo património"
        searchPlaceholder="Pesquisar património…"
        colunas={colunas}
        campos={campos}
        refreshKey={refreshKey}
        extraActions={(row) => (
          <Button
            variant="ghost"
            size="icon"
            title="Atribuir"
            onClick={() => abrirAtribuir(row as RhPatrimonioDto)}
          >
            <Handshake className="w-4 h-4" />
          </Button>
        )}
      />

      <FormDialog
        open={alvo !== null}
        onOpenChange={(aberto) => {
          if (!aberto) setAlvo(null);
        }}
        title="Atribuir património"
        description={alvo ? `${alvo.codigo} — ${alvo.nome}` : undefined}
      >
        <form onSubmit={submeter} className="flex h-full min-h-0 flex-col">
          <div className="flex-1 min-h-0 overflow-y-auto px-6 py-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="atrib-funcionario">Funcionário</Label>
                <SearchSelect
                  id="atrib-funcionario"
                  options={opcoes.funcionarios}
                  value={form.funcionarioId}
                  onChange={(valor) =>
                    setForm((anterior) => ({
                      ...anterior,
                      funcionarioId: valor,
                      departamentoId: valor ? '' : anterior.departamentoId,
                    }))
                  }
                  placeholder="Selecione o funcionário…"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="atrib-departamento">Departamento</Label>
                <SearchSelect
                  id="atrib-departamento"
                  options={opcoes.departamentos}
                  value={form.departamentoId}
                  onChange={(valor) =>
                    setForm((anterior) => ({
                      ...anterior,
                      departamentoId: valor,
                      funcionarioId: valor ? '' : anterior.funcionarioId,
                    }))
                  }
                  placeholder="Ou selecione o departamento…"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="atrib-data">Data de atribuição *</Label>
                <Input
                  id="atrib-data"
                  type="date"
                  value={form.dataAtribuicao}
                  onChange={(event) =>
                    setForm((anterior) => ({ ...anterior, dataAtribuicao: event.target.value }))
                  }
                />
              </div>
              <div className="space-y-1 sm:col-span-2">
                <Label htmlFor="atrib-observacao">Observação</Label>
                <textarea
                  id="atrib-observacao"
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
            <Button type="button" variant="outline" onClick={() => setAlvo(null)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={aSubmeter}>
              {aSubmeter && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Atribuir
            </Button>
          </div>
        </form>
      </FormDialog>
    </div>
  );
}
