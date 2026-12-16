import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Edit,
  FileUp,
  Loader2,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { FormDialog } from '@/components/erp/FormDialog';
import { SearchSelect } from '@/components/ui/SearchSelect';
import { cn } from '@/lib/utils';
import { formatCurrencyInput, parseCurrencyInput } from '@/utils/currency';
import { toast } from 'sonner';
import { rhApi } from '@/api/rh.api';
import type {
  RhV4AtualizarInput,
  RhV4CriarInput,
  RhV4Entidade,
  RhV4EntidadeDto,
  RhV4PaginaDto,
} from '@/@types/electron';

const TAKE = 25;

export type RhV4TipoCampo = 'texto' | 'textarea' | 'numero' | 'data' | 'select' | 'moeda';

export interface RhV4CampoDef {
  nome: string;
  label: string;
  tipo: RhV4TipoCampo;
  opcoes?: { value: string; label: string }[];
  obrigatorio?: boolean;
  placeholder?: string;
  /** Valor inicial quando se abre o formulário de criação. */
  valorInicial?: string;
  /** Select alimentado por uma lista da API (em vez de `opcoes`). */
  origem?: 'funcionarios' | 'departamentos' | 'vagas';
  /** Botão de selecção de ficheiro via `rhApi.v4.selecionarFicheiro()`. */
  arquivo?: boolean;
}

export interface RhV4ColunaDef {
  chave: string;
  titulo: string;
  render?: (row: any) => ReactNode;
}

export interface RhV4Filtros {
  funcionarioId?: string;
  departamentoId?: string;
  vagaId?: string;
  estado?: string;
}

export interface RhV4ManagerProps {
  entidade: RhV4Entidade;
  titulo: string;
  descricao?: string;
  colunas: RhV4ColunaDef[];
  campos: RhV4CampoDef[];
  onCriar?: (dados: Record<string, unknown>) => void;
  onEditar?: (dados: Record<string, unknown>) => void;
  extraActions?: (row: any, recarregar: () => void) => ReactNode;
  filtros?: RhV4Filtros;
  botaoCriarLabel?: string;
  refreshKey?: number | string;
  searchPlaceholder?: string;
}

type V4Row = RhV4EntidadeDto & Record<string, unknown>;

export function formatarDataV4(valor: unknown): string {
  if (valor == null || valor === '') return '—';
  if (typeof valor === 'string' && /^\d{4}-\d{2}-\d{2}/.test(valor)) {
    const [ano, mes, dia] = valor.slice(0, 10).split('-');
    return `${dia}/${mes}/${ano}`;
  }
  const data = valor instanceof Date ? valor : new Date(String(valor));
  if (Number.isNaN(data.getTime())) return '—';
  return `${String(data.getDate()).padStart(2, '0')}/${String(data.getMonth() + 1).padStart(2, '0')}/${data.getFullYear()}`;
}

function paraInputData(valor: unknown): string {
  if (valor == null || valor === '') return '';
  if (typeof valor === 'string' && /^\d{4}-\d{2}-\d{2}/.test(valor)) return valor.slice(0, 10);
  const data = valor instanceof Date ? valor : new Date(String(valor));
  if (Number.isNaN(data.getTime())) return '';
  return `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, '0')}-${String(data.getDate()).padStart(2, '0')}`;
}

function celulaSimples(valor: unknown): ReactNode {
  if (valor == null || valor === '') return '—';
  if (typeof valor === 'boolean') return valor ? 'Sim' : 'Não';
  if (valor instanceof Date) return formatarDataV4(valor);
  if (typeof valor === 'object') return JSON.stringify(valor);
  return String(valor);
}

function CampoMoeda({
  id,
  valor,
  onChange,
  placeholder,
}: {
  id: string;
  valor: string;
  onChange: (valor: string) => void;
  placeholder?: string;
}) {
  const [aEscrever, setAEscrever] = useState(false);
  const numero = parseCurrencyInput(valor);
  const mostra = aEscrever ? valor : numero > 0 ? formatCurrencyInput(numero) : '';

  return (
    <Input
      id={id}
      type="text"
      inputMode="decimal"
      className="tabular-nums"
      value={mostra}
      placeholder={placeholder ?? '0,00'}
      onFocus={() => setAEscrever(true)}
      onChange={(event) => onChange(event.target.value)}
      onBlur={() => {
        setAEscrever(false);
        onChange(numero > 0 ? formatCurrencyInput(numero) : '');
      }}
    />
  );
}

function CampoArquivo({
  id,
  valor,
  onChange,
  placeholder,
}: {
  id: string;
  valor: string;
  onChange: (valor: string) => void;
  placeholder?: string;
}) {
  const [aSelecionar, setASelecionar] = useState(false);

  const selecionar = async () => {
    setASelecionar(true);
    try {
      const resp = await rhApi.v4.selecionarFicheiro();
      if (!resp.success) {
        toast.error('Erro ao selecionar ficheiro', { description: resp.error?.message });
        return;
      }
      const ficheiro = resp.data?.[0];
      if (!ficheiro) {
        toast.info('Nenhum ficheiro selecionado.');
        return;
      }
      onChange(ficheiro.caminho);
      toast.success(`Ficheiro "${ficheiro.nome}" anexado.`);
    } catch {
      toast.error('Erro inesperado ao selecionar ficheiro.');
    } finally {
      setASelecionar(false);
    }
  };

  return (
    <div className="flex items-center gap-2">
      <Input
        id={id}
        value={valor}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder ?? 'Caminho do ficheiro'}
      />
      <Button
        type="button"
        variant="outline"
        className="shrink-0"
        disabled={aSelecionar}
        onClick={() => void selecionar()}
      >
        {aSelecionar ? (
          <Loader2 className="w-4 h-4 mr-1 animate-spin" />
        ) : (
          <FileUp className="w-4 h-4 mr-1" />
        )}
        Selecionar
      </Button>
    </div>
  );
}

/**
 * Gestor genérico dos submódulos "Update v4".
 *
 * Não é uma página: cada submódulo configura entidade, colunas da tabela e
 * campos do formulário. O resto (listagem, pesquisa, paginação, criar/editar,
 * apagar e notificações) é partilhado.
 */
export default function RhV4Manager({
  entidade,
  titulo,
  descricao,
  colunas,
  campos,
  onCriar,
  onEditar,
  extraActions,
  filtros,
  botaoCriarLabel = 'Novo registo',
  refreshKey,
  searchPlaceholder = 'Pesquisar…',
}: RhV4ManagerProps) {
  const [pagina, setPagina] = useState<RhV4PaginaDto>({ total: 0, items: [] });
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [skip, setSkip] = useState(0);
  const [busca, setBusca] = useState('');
  const [buscaAplicada, setBuscaAplicada] = useState('');
  const [dialogAberto, setDialogAberto] = useState(false);
  const [editando, setEditando] = useState<V4Row | null>(null);
  const [valores, setValores] = useState<Record<string, string>>({});
  const [aSubmeter, setASubmeter] = useState(false);
  const [opcoesDinamicas, setOpcoesDinamicas] = useState<
    Record<string, { value: string; label: string }[]>
  >({});

  const carregar = useCallback(async () => {
    setCarregando(true);
    setErro(null);
    try {
      const resp = await rhApi.v4.listar({
        entidade,
        funcionarioId: filtros?.funcionarioId || undefined,
        departamentoId: filtros?.departamentoId || undefined,
        vagaId: filtros?.vagaId || undefined,
        estado: filtros?.estado || undefined,
        search: buscaAplicada || undefined,
        skip,
        take: TAKE,
      });
      if (resp.success) {
        setPagina(resp.data);
      } else {
        setPagina({ total: 0, items: [] });
        setErro(resp.error?.message ?? 'Erro ao carregar registos.');
        toast.error('Erro ao carregar registos', { description: resp.error?.message });
      }
    } catch {
      setPagina({ total: 0, items: [] });
      setErro('Erro inesperado ao carregar registos.');
      toast.error('Erro inesperado ao carregar registos.');
    } finally {
      setCarregando(false);
    }
  }, [
    entidade,
    filtros?.funcionarioId,
    filtros?.departamentoId,
    filtros?.vagaId,
    filtros?.estado,
    buscaAplicada,
    skip,
  ]);

  useEffect(() => {
    void carregar();
  }, [carregar, refreshKey]);

  useEffect(() => {
    const origens = new Set(
      campos.filter((campo) => campo.origem).map((campo) => campo.origem)
    );
    if (origens.size === 0) return;

    let ativo = true;
    void (async () => {
      const mapa: Record<string, { value: string; label: string }[]> = {};
      try {
        if (origens.has('funcionarios')) {
          const resp = await rhApi.funcionarios.listar({ take: 500 });
          if (ativo && resp.success) {
            mapa.funcionarios = resp.data.items.map((f) => ({
              value: f.id,
              label: `${f.codigo} - ${f.nome}`,
            }));
          }
        }
        if (origens.has('departamentos')) {
          const resp = await rhApi.config.departamentos.listar({ take: 500, ativo: true });
          if (ativo && resp.success) {
            mapa.departamentos = resp.data.items.map((d) => ({
              value: d.id,
              label: d.nome,
            }));
          }
        }
        if (origens.has('vagas')) {
          const resp = await rhApi.v4.listar({ entidade: 'vaga', take: 500 });
          if (ativo && resp.success) {
            mapa.vagas = resp.data.items.map((v) => {
              const vaga = v as { id: string; titulo?: string };
              return { value: vaga.id, label: vaga.titulo ?? vaga.id };
            });
          }
        }
        if (ativo) setOpcoesDinamicas(mapa);
      } catch {
        if (ativo) setOpcoesDinamicas(mapa);
      }
    })();

    return () => {
      ativo = false;
    };
  }, [campos]);

  const iniciarValores = (row: V4Row | null): Record<string, string> => {
    const iniciais: Record<string, string> = {};
    campos.forEach((campo) => {
      if (row) {
        const bruto = row[campo.nome];
        if (campo.tipo === 'moeda') {
          const numero = Number(bruto);
          iniciais[campo.nome] =
            bruto != null && Number.isFinite(numero) && numero !== 0
              ? formatCurrencyInput(numero)
              : '';
        } else if (campo.tipo === 'data') {
          iniciais[campo.nome] = paraInputData(bruto);
        } else {
          iniciais[campo.nome] = bruto == null ? '' : String(bruto);
        }
      } else {
        iniciais[campo.nome] = campo.valorInicial ?? '';
      }
    });
    return iniciais;
  };

  const abrirParaCriar = () => {
    setEditando(null);
    setValores(iniciarValores(null));
    setDialogAberto(true);
  };

  const abrirParaEditar = (row: V4Row) => {
    setEditando(row);
    setValores(iniciarValores(row));
    setDialogAberto(true);
  };

  const submeter = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const dados: Record<string, unknown> = {};

    for (const campo of campos) {
      const texto = String(valores[campo.nome] ?? '').trim();
      if (campo.obrigatorio && !texto) {
        toast.error(`Preencha o campo "${campo.label}".`);
        return;
      }
      switch (campo.tipo) {
        case 'moeda':
          dados[campo.nome] = parseCurrencyInput(texto);
          break;
        case 'numero':
          dados[campo.nome] = texto === '' ? null : Number(texto);
          break;
        case 'data':
          dados[campo.nome] = texto || null;
          break;
        case 'select':
        case 'texto':
        case 'textarea':
          dados[campo.nome] = texto === '' ? null : texto;
          break;
      }
    }

    setASubmeter(true);
    try {
      if (editando) {
        const input = {
          entidade,
          id: String(editando.id),
          dados,
        } as unknown as RhV4AtualizarInput;
        const resp = await rhApi.v4.atualizar(input);
        if (!resp.success) {
          toast.error('Erro ao atualizar', { description: resp.error?.message });
          return;
        }
        toast.success(`${titulo} atualizado.`);
        onEditar?.(dados);
      } else {
        const input = { entidade, dados } as unknown as RhV4CriarInput;
        const resp = await rhApi.v4.criar(input);
        if (!resp.success) {
          toast.error('Erro ao criar', { description: resp.error?.message });
          return;
        }
        toast.success(`${titulo} criado.`);
        onCriar?.(dados);
      }
      setDialogAberto(false);
      setEditando(null);
      await carregar();
    } catch {
      toast.error('Erro inesperado ao guardar.');
    } finally {
      setASubmeter(false);
    }
  };

  const remover = async (row: V4Row) => {
    if (!confirm('Tem certeza que deseja remover este registo? Esta ação é irreversível.')) return;
    const id = String(row.id ?? '');
    if (!id) {
      toast.error('ID do registo inválido.');
      return;
    }
    try {
      const resp = await rhApi.v4.remover({ entidade, id });
      if (resp.success) {
        toast.success('Registo removido.');
        await carregar();
      } else {
        toast.error('Erro ao remover', { description: resp.error?.message });
      }
    } catch {
      toast.error('Erro inesperado ao remover.');
    }
  };

  const total = pagina.total;
  const inicio = total === 0 ? 0 : skip + 1;
  const fim = skip + pagina.items.length;
  const temAnterior = skip > 0;
  const temProximo = skip + TAKE < total;
  const colSpan = colunas.length + 1;

  return (
    <Card>
      <CardHeader className="pb-3 flex flex-row items-center justify-between gap-3">
        <div className="min-w-0">
          <CardTitle>{titulo}</CardTitle>
          {descricao && <p className="text-sm text-muted-foreground mt-1">{descricao}</p>}
        </div>
        <Button onClick={abrirParaCriar} className="shrink-0">
          <Plus className="w-4 h-4 mr-2" /> {botaoCriarLabel}
        </Button>
      </CardHeader>
      <CardContent className="space-y-4">
        <form
          className="flex flex-wrap items-center gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            setBuscaAplicada(busca.trim());
            setSkip(0);
          }}
        >
          <div className="relative min-w-[240px] flex-1">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              className="pl-9"
              value={busca}
              onChange={(event) => setBusca(event.target.value)}
              placeholder={searchPlaceholder}
            />
          </div>
          <Button type="submit" variant="outline" disabled={carregando}>
            Pesquisar
          </Button>
          {(busca || buscaAplicada) && (
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                setBusca('');
                setBuscaAplicada('');
                setSkip(0);
              }}
            >
              Limpar
            </Button>
          )}
        </form>

        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                {colunas.map((coluna) => (
                  <TableHead key={coluna.chave}>{coluna.titulo}</TableHead>
                ))}
                <TableHead className="w-[110px] text-right">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {carregando ? (
                <TableRow>
                  <TableCell colSpan={colSpan} className="text-center py-8">
                    <Loader2 className="w-6 h-6 animate-spin mx-auto text-muted-foreground" />
                  </TableCell>
                </TableRow>
              ) : erro ? (
                <TableRow>
                  <TableCell colSpan={colSpan} className="text-center py-8 text-destructive">
                    {erro}
                  </TableCell>
                </TableRow>
              ) : pagina.items.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={colSpan} className="text-center py-8 text-muted-foreground">
                    Nenhum registo encontrado.
                  </TableCell>
                </TableRow>
              ) : (
                pagina.items.map((item, indice) => {
                  const row = item as V4Row;
                  return (
                    <TableRow key={String(row.id ?? indice)}>
                      {colunas.map((coluna) => (
                        <TableCell key={coluna.chave}>
                          {coluna.render
                            ? coluna.render(row)
                            : celulaSimples(row[coluna.chave])}
                        </TableCell>
                      ))}
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          {extraActions?.(row, () => void carregar())}
                          <Button
                            variant="ghost"
                            size="icon"
                            title="Editar"
                            onClick={() => abrirParaEditar(row)}
                          >
                            <Edit className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            title="Remover"
                            className="text-destructive"
                            onClick={() => void remover(row)}
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>

        {total > 0 && (
          <div className="flex items-center justify-between">
            <span className="text-sm text-muted-foreground">
              Mostrando {inicio} a {fim} de {total}
            </span>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={!temAnterior}
                onClick={() => setSkip((atual) => Math.max(0, atual - TAKE))}
              >
                <ChevronLeft className="w-4 h-4" />
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={!temProximo}
                onClick={() => setSkip((atual) => atual + TAKE)}
              >
                <ChevronRight className="w-4 h-4" />
              </Button>
            </div>
          </div>
        )}
      </CardContent>

      <FormDialog
        open={dialogAberto}
        onOpenChange={(aberto) => {
          setDialogAberto(aberto);
          if (!aberto) setEditando(null);
        }}
        title={editando ? `Editar ${titulo}` : titulo}
        description={descricao}
      >
        <form onSubmit={submeter} className="flex h-full min-h-0 flex-col">
          <div className="flex-1 min-h-0 overflow-y-auto px-6 py-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {campos.map((campo) => {
                const id = `v4-${campo.nome}`;
                const valor = valores[campo.nome] ?? '';
                const alterar = (novo: string) =>
                  setValores((anteriores) => ({ ...anteriores, [campo.nome]: novo }));
                const larguraTotal =
                  campo.tipo === 'textarea' || campo.arquivo ? 'sm:col-span-2' : undefined;
                return (
                  <div key={campo.nome} className={cn('space-y-1', larguraTotal)}>
                    <Label htmlFor={id} className="block">
                      {campo.label}
                      {campo.obrigatorio && <span className="text-destructive"> *</span>}
                    </Label>
                    {campo.tipo === 'select' ? (
                      <SearchSelect
                        id={id}
                        value={valor}
                        onChange={alterar}
                        options={campo.opcoes ?? opcoesDinamicas[campo.origem ?? ''] ?? []}
                        placeholder={campo.placeholder ?? 'Selecionar…'}
                        required={campo.obrigatorio}
                        portal
                      />
                    ) : campo.tipo === 'textarea' ? (
                      <textarea
                        id={id}
                        rows={3}
                        value={valor}
                        onChange={(event) => alterar(event.target.value)}
                        placeholder={campo.placeholder}
                        className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                      />
                    ) : campo.arquivo ? (
                      <CampoArquivo
                        id={id}
                        valor={valor}
                        onChange={alterar}
                        placeholder={campo.placeholder}
                      />
                    ) : campo.tipo === 'moeda' ? (
                      <CampoMoeda
                        id={id}
                        valor={valor}
                        onChange={alterar}
                        placeholder={campo.placeholder}
                      />
                    ) : (
                      <Input
                        id={id}
                        type={campo.tipo === 'data' ? 'date' : campo.tipo === 'numero' ? 'number' : 'text'}
                        step={campo.tipo === 'numero' ? 'any' : undefined}
                        value={valor}
                        onChange={(event) => alterar(event.target.value)}
                        placeholder={campo.placeholder}
                      />
                    )}
                  </div>
                );
              })}
            </div>
          </div>
          <div className="shrink-0 border-t border-border bg-muted/20 px-6 py-3 flex items-center justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setDialogAberto(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={aSubmeter}>
              {aSubmeter && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              {editando ? 'Guardar' : 'Criar'}
            </Button>
          </div>
        </form>
      </FormDialog>
    </Card>
  );
}
