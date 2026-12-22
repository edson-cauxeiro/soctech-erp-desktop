/**
 * @file CaixasEBancosManager.tsx
 * @description Página "Caixas e Bancos" do módulo de Finanças (update-v5):
 * saldos das contas de tesouraria e upload de extratos em Excel (.xlsx) ou
 * PDF, com pré-visualização dos movimentos reconhecidos, importação para a
 * tesouraria e histórico dos ficheiros importados.
 *
 * O saldo é sempre calculado pelo backend a partir dos movimentos confirmados.
 * O ficheiro é enviado em base64 para o processo principal, onde é analisado
 * sem ser gravado em disco; a importação só acontece depois de o utilizador
 * confirmar a pré-visualização.
 */

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  CheckCircle2,
  FileSpreadsheet,
  FileText,
  Landmark,
  Loader2,
  RefreshCw,
  Search,
  Upload,
  Wallet,
} from "lucide-react";
import type {
  ContaBancariaComSaldoDto,
  ExtratoImportadoDto,
  LinhaExtratoDto,
  ResultadoAnaliseExtratoDto,
} from "../../@types/electron";
import { tesourariaApi } from "../../api/tesouraria.api";
import { useAuth } from "../../hooks/useAuth";
import { SearchSelect } from "../ui/SearchSelect";
import { StatusBadge } from "./Primitives";
import { FormDialog } from "./FormDialog";
import { formatCurrency } from "@/utils/currency";
import { toast } from "sonner";

const inputCls =
  "w-full h-9 px-3 rounded-md border border-input bg-background text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-colors";
const rotuloCampo = "block text-xs font-medium text-muted-foreground mb-1";
const TAMANHO_MAXIMO = 10 * 1024 * 1024;

async function paraBase64(file: File): Promise<string> {
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  let binario = "";
  const bloco = 0x8000;
  for (let i = 0; i < bytes.length; i += bloco) {
    binario += String.fromCharCode(...bytes.subarray(i, i + bloco));
  }
  return btoa(binario);
}

function formatarTamanho(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatarDataISO(data: string): string {
  const [ano, mes, dia] = data.split("-");
  return `${dia}/${mes}/${ano}`;
}

export function CaixasEBancosManager() {
  const empresaId = useAuth((s) => s.user?.empresaConfigId) || "";

  const [contas, setContas] = useState<ContaBancariaComSaldoDto[]>([]);
  const [historico, setHistorico] = useState<ExtratoImportadoDto[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [tipoFiltro, setTipoFiltro] = useState("");
  const [apenasAtivas, setApenasAtivas] = useState(true);
  const [dialogoAberto, setDialogoAberto] = useState(false);
  const [contaInicial, setContaInicial] = useState("");

  const fetchContas = useCallback(async () => {
    if (!empresaId) return;
    try {
      setIsLoading(true);
      const res = await tesourariaApi.listarContasComSaldos({
        empresaId,
        search: search.trim() || undefined,
        tipo: (tipoFiltro as "banco" | "caixa") || undefined,
        apenasAtivas: apenasAtivas ? true : undefined,
      });
      if (res.success) setContas(res.data.items);
      else toast.error("Erro ao carregar contas: " + res.error.message);
    } catch {
      toast.error("Falha ao comunicar com o processo principal.");
    } finally {
      setIsLoading(false);
    }
  }, [empresaId, search, tipoFiltro, apenasAtivas]);

  const fetchHistorico = useCallback(async () => {
    if (!empresaId) return;
    const res = await tesourariaApi.listarImportacoesExtrato({ empresaId });
    if (res.success) setHistorico(res.data);
  }, [empresaId]);

  useEffect(() => {
    let activo = true;
    const timer = setTimeout(() => {
      void (async () => {
        await fetchContas();
        if (activo) await fetchHistorico();
      })();
    }, 250);
    return () => {
      activo = false;
      clearTimeout(timer);
    };
  }, [fetchContas, fetchHistorico]);

  const totais = useMemo(() => {
    const bancos = contas.filter((c) => c.tipo === "banco");
    const caixas = contas.filter((c) => c.tipo === "caixa");
    return {
      bancos: bancos.reduce((s, c) => s + c.saldo, 0),
      caixas: caixas.reduce((s, c) => s + c.saldo, 0),
      total: contas.reduce((s, c) => s + c.saldo, 0),
    };
  }, [contas]);

  const abrirUpload = (contaId = "") => {
    setContaInicial(contaId);
    setDialogoAberto(true);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-wrap items-end gap-3">
          <div className="w-64">
            <label className={rotuloCampo}>Pesquisar</label>
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 w-3.5 h-3.5 -translate-y-1/2 text-muted-foreground pointer-events-none" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Código, designação ou IBAN"
                className={`${inputCls} pl-8`}
                data-testid="caixas-bancos-pesquisa"
              />
            </div>
          </div>
          <div className="w-40">
            <label className={rotuloCampo}>Tipo</label>
            <SearchSelect
              value={tipoFiltro}
              onChange={setTipoFiltro}
              options={[
                { value: "banco", label: "Banco" },
                { value: "caixa", label: "Caixa" },
              ]}
              placeholder="Todos"
            />
          </div>
          <label className="flex items-center gap-2 h-9 text-sm text-muted-foreground cursor-pointer">
            <input
              type="checkbox"
              checked={apenasAtivas}
              onChange={(e) => setApenasAtivas(e.target.checked)}
              className="w-4 h-4 rounded border-input accent-[hsl(var(--primary))]"
            />
            Só activas
          </label>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              void fetchContas();
              void fetchHistorico();
            }}
            disabled={isLoading}
            className="h-9 w-9 inline-flex items-center justify-center rounded-md border border-border hover:bg-muted transition-colors disabled:opacity-50"
            title="Actualizar"
          >
            {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => abrirUpload()}
            className="h-9 px-4 inline-flex items-center gap-2 rounded-md text-sm font-medium bg-primary text-primary-foreground hover:opacity-90 transition-opacity"
            data-testid="caixas-bancos-novo-upload"
          >
            <Upload className="w-4 h-4" />
            Importar extrato
          </button>
        </div>
      </div>

      {contas.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <ResumoSaldo rotulo="Bancos" valor={totais.bancos} icon={<Landmark className="w-4 h-4" />} />
          <ResumoSaldo rotulo="Caixas" valor={totais.caixas} icon={<Wallet className="w-4 h-4" />} />
          <ResumoSaldo rotulo="Tesouraria total" valor={totais.total} destaque />
        </div>
      )}

      <div className="bg-card border border-border rounded-md shadow-[var(--shadow-card)] overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left bg-muted/50 text-muted-foreground text-xs uppercase tracking-wider">
              <th className="px-4 py-2 font-medium">Conta</th>
              <th className="px-4 py-2 font-medium">Tipo</th>
              <th className="px-4 py-2 font-medium">IBAN / Nº de conta</th>
              <th className="px-4 py-2 font-medium text-right">Saldo inicial</th>
              <th className="px-4 py-2 font-medium text-right">Saldo actual</th>
              <th className="px-4 py-2 font-medium text-right">Acções</th>
            </tr>
          </thead>
          <tbody>
            {contas.map((c) => (
              <tr key={c.id} className="border-t border-border hover:bg-accent/40 transition-colors">
                <td className="px-4 py-2.5">
                  <div className="font-medium">{c.codigo}</div>
                  <div className="text-xs text-muted-foreground">{c.designacao}</div>
                </td>
                <td className="px-4 py-2.5">
                  {c.tipo === "caixa" ? (
                    <StatusBadge tone="warning">Caixa</StatusBadge>
                  ) : (
                    <StatusBadge tone="info">Banco</StatusBadge>
                  )}
                  {!c.ativo && (
                    <div className="mt-1">
                      <StatusBadge tone="neutral">Inactiva</StatusBadge>
                    </div>
                  )}
                </td>
                <td className="px-4 py-2.5 font-mono text-xs text-muted-foreground">{c.iban || "—"}</td>
                <td className="px-4 py-2.5 text-right tabular-nums text-muted-foreground">
                  {formatCurrency(c.saldoInicial, c.moeda)}
                </td>
                <td
                  className={[
                    "px-4 py-2.5 text-right font-semibold tabular-nums",
                    c.saldo < 0 ? "text-destructive" : "text-foreground",
                  ].join(" ")}
                >
                  {formatCurrency(c.saldo, c.moeda)}
                </td>
                <td className="px-4 py-2.5 text-right">
                  <button
                    type="button"
                    onClick={() => abrirUpload(c.id)}
                    disabled={!c.ativo}
                    className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-md border border-border text-xs font-medium hover:bg-muted transition-colors disabled:opacity-40"
                    title="Importar extrato desta conta"
                    data-testid={`caixas-bancos-importar-${c.id}`}
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    Extrato
                  </button>
                </td>
              </tr>
            ))}
            {contas.length === 0 && !isLoading && (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-sm text-muted-foreground">
                  {apenasAtivas ? "Nenhuma conta activa." : "Nenhuma conta corresponde aos filtros."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="space-y-2">
        <h3 className="text-sm font-semibold text-foreground">Extratos importados</h3>
        <div className="bg-card border border-border rounded-md shadow-[var(--shadow-card)] overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left bg-muted/50 text-muted-foreground text-xs uppercase tracking-wider">
                <th className="px-4 py-2 font-medium">Ficheiro</th>
                <th className="px-4 py-2 font-medium">Conta</th>
                <th className="px-4 py-2 font-medium">Formato</th>
                <th className="px-4 py-2 font-medium text-right">Linhas</th>
                <th className="px-4 py-2 font-medium text-right">Importados</th>
                <th className="px-4 py-2 font-medium text-right">Duplicados</th>
                <th className="px-4 py-2 font-medium text-right">Data</th>
              </tr>
            </thead>
            <tbody>
              {historico.map((h) => (
                <tr key={h.id} className="border-t border-border hover:bg-accent/40 transition-colors">
                  <td className="px-4 py-2.5 flex items-center gap-2 font-medium">
                    <FileText className="w-4 h-4 text-muted-foreground shrink-0" />
                    <span className="truncate max-w-xs" title={h.nomeArquivo}>{h.nomeArquivo}</span>
                  </td>
                  <td className="px-4 py-2.5">{h.contaCodigo} — {h.contaDesignacao}</td>
                  <td className="px-4 py-2.5">
                    <StatusBadge tone="neutral">{h.formato}</StatusBadge>
                  </td>
                  <td className="px-4 py-2.5 text-right tabular-nums">{h.totalLinhas}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums font-medium text-emerald-700 dark:text-emerald-400">
                    {h.importados}
                  </td>
                  <td className="px-4 py-2.5 text-right tabular-nums text-muted-foreground">{h.duplicados}</td>
                  <td className="px-4 py-2.5 text-right text-xs text-muted-foreground">
                    {new Date(h.criadoEm).toLocaleString("pt-PT")}
                  </td>
                </tr>
              ))}
              {historico.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-sm text-muted-foreground">
                    Ainda não foi importado nenhum extrato.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {dialogoAberto && (
        <UploadExtratoDialog
          empresaId={empresaId}
          contas={contas}
          contaInicial={contaInicial}
          onClose={() => setDialogoAberto(false)}
          onImportado={() => {
            void fetchContas();
            void fetchHistorico();
          }}
        />
      )}
    </div>
  );
}

function ResumoSaldo({
  rotulo,
  valor,
  icon,
  destaque,
}: {
  rotulo: string;
  valor: number;
  icon?: ReactNode;
  destaque?: boolean;
}) {
  return (
    <div
      className={[
        "rounded-md border p-4",
        destaque ? "bg-primary/5 border-primary/25" : "bg-card border-border shadow-[var(--shadow-card)]",
      ].join(" ")}
    >
      <div className="flex items-center justify-between">
        <span className="text-xs uppercase tracking-wider text-muted-foreground font-medium">{rotulo}</span>
        {icon && <span className="text-primary opacity-70">{icon}</span>}
      </div>
      <div
        className={[
          "mt-2 text-2xl font-semibold tracking-tight tabular-nums",
          valor < 0 ? "text-destructive" : "",
        ].join(" ")}
      >
        {formatCurrency(valor, "AOA")}
      </div>
    </div>
  );
}

function UploadExtratoDialog({
  empresaId,
  contas,
  contaInicial,
  onClose,
  onImportado,
}: {
  empresaId: string;
  contas: ContaBancariaComSaldoDto[];
  contaInicial: string;
  onClose: () => void;
  onImportado: () => void;
}) {
  const [contaId, setContaId] = useState(contaInicial);
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [analise, setAnalise] = useState<ResultadoAnaliseExtratoDto | null>(null);
  const [selecionadas, setSelecionadas] = useState<Set<number>>(new Set());
  const [aAnalisar, setAAnalisar] = useState(false);
  const [aImportar, setAImportar] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const opcoesContas = useMemo(
    () =>
      contas
        .filter((c) => c.ativo)
        .map((c) => ({ value: c.id, label: `${c.codigo} — ${c.designacao}` })),
    [contas]
  );

  const analisar = async (file: File) => {
    if (!contaId) {
      toast.error("Seleccione primeiro a conta bancária ou caixa do extrato.");
      return;
    }
    if (file.size > TAMANHO_MAXIMO) {
      toast.error("O ficheiro excede o limite de 10 MB.");
      return;
    }
    if (!/\.(xlsx|pdf)$/i.test(file.name)) {
      toast.error("Formato não suportado. Selecione um ficheiro Excel (.xlsx) ou PDF.");
      return;
    }

    setArquivo(file);
    setAnalise(null);
    setSelecionadas(new Set());
    setAAnalisar(true);
    try {
      const conteudoBase64 = await paraBase64(file);
      const res = await tesourariaApi.analisarExtrato({
        empresaId,
        contaBancariaId: contaId,
        nomeArquivo: file.name,
        conteudoBase64,
      });
      if (!res.success) {
        toast.error(res.error.message);
        return;
      }
      setAnalise(res.data);
      setSelecionadas(new Set(res.data.linhas.map((_, i) => i)));
    } catch {
      toast.error("Falha ao comunicar com o processo principal.");
    } finally {
      setAAnalisar(false);
    }
  };

  const linhasSelecionadas = useMemo(
    () => (analise ? analise.linhas.filter((_, i) => selecionadas.has(i)) : []),
    [analise, selecionadas]
  );

  const totaisSelecionados = useMemo(() => {
    return {
      entradas: linhasSelecionadas.filter((l) => l.tipo === "entrada").reduce((s, l) => s + l.valor, 0),
      saidas: linhasSelecionadas.filter((l) => l.tipo === "saida").reduce((s, l) => s + l.valor, 0),
    };
  }, [linhasSelecionadas]);

  const importar = async () => {
    if (!analise || !contaId || !arquivo || linhasSelecionadas.length === 0) return;
    setAImportar(true);
    try {
      const res = await tesourariaApi.importarExtrato({
        empresaId,
        contaBancariaId: contaId,
        nomeArquivo: analise.nomeArquivo,
        formato: analise.formato,
        linhas: linhasSelecionadas,
      });
      if (!res.success) {
        toast.error(res.error.message);
        return;
      }
      toast.success(
        `Extrato importado: ${res.data.importados} movimento(s) criado(s)${
          res.data.duplicados ? `, ${res.data.duplicados} duplicado(s) ignorado(s)` : ""
        }.`
      );
      onImportado();
      onClose();
    } catch {
      toast.error("Falha ao comunicar com o processo principal.");
    } finally {
      setAImportar(false);
    }
  };

  const alternar = (indice: number) => {
    setSelecionadas((antes) => {
      const proximo = new Set(antes);
      if (proximo.has(indice)) proximo.delete(indice);
      else proximo.add(indice);
      return proximo;
    });
  };

  return (
    <FormDialog
      open
      onOpenChange={(aberto) => {
        if (!aberto && !aImportar) onClose();
      }}
      title="Importar extrato de caixa ou banco"
      description="Envie o extrato em Excel (.xlsx) ou PDF. Confira os movimentos reconhecidos antes de os lançar na tesouraria."
      footer={
        <div className="flex items-center justify-between gap-3">
          <span className="text-xs text-muted-foreground">
            {analise
              ? `${linhasSelecionadas.length} de ${analise.linhas.length} linha(s) seleccionada(s)`
              : "Seleccione uma conta e um ficheiro para começar"}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={aImportar}
              className="h-9 px-4 rounded-md border border-border text-sm hover:bg-muted transition-colors"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={() => void importar()}
              disabled={!analise || linhasSelecionadas.length === 0 || aAnalisar || aImportar}
              className="h-9 px-4 inline-flex items-center gap-2 rounded-md text-sm font-medium bg-primary text-primary-foreground hover:opacity-90 transition-opacity disabled:opacity-50"
              data-testid="extrato-confirmar"
            >
              {aImportar ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
              Importar {linhasSelecionadas.length || ""} movimento(s)
            </button>
          </div>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className={rotuloCampo}>Conta</label>
            <SearchSelect
              value={contaId}
              onChange={(v) => {
                setContaId(v);
                setAnalise(null);
                setArquivo(null);
              }}
              options={opcoesContas}
              placeholder="Seleccione a conta do extrato"
              portal
            />
          </div>
          <div>
            <label className={rotuloCampo}>Ficheiro do extrato</label>
            <input
              ref={inputRef}
              type="file"
              accept=".xlsx,.pdf"
              className="hidden"
              data-testid="extrato-file-input"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void analisar(file);
                e.target.value = "";
              }}
            />
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              disabled={aAnalisar}
              className="w-full h-9 px-3 inline-flex items-center justify-center gap-2 rounded-md border border-dashed border-primary/50 text-sm font-medium text-primary hover:bg-primary/5 transition-colors disabled:opacity-50"
            >
              {aAnalisar ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
              {arquivo ? arquivo.name : "Seleccionar ficheiro Excel ou PDF"}
            </button>
            {arquivo && (
              <p className="text-[11px] text-muted-foreground mt-1">
                {formatarTamanho(arquivo.size)} · {arquivo.name.toLowerCase().endsWith(".pdf") ? "PDF" : "Excel"}
              </p>
            )}
          </div>
        </div>

        {analise && (
          <div className="space-y-3" data-testid="extrato-preview">
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <StatusBadge tone="info">{analise.totais.quantidade} movimento(s) encontrado(s)</StatusBadge>
              <span className="text-muted-foreground">
                Entradas: <strong className="text-emerald-700 dark:text-emerald-400">{formatCurrency(analise.totais.entradas)}</strong>
              </span>
              <span className="text-muted-foreground">
                Saídas: <strong className="text-destructive">{formatCurrency(analise.totais.saidas)}</strong>
              </span>
              {analise.ignoradas > 0 && (
                <span className="text-muted-foreground">{analise.ignoradas} linha(s) ignorada(s)</span>
              )}
            </div>
            <p className="text-[11px] text-muted-foreground">
              Selecione as linhas a importar. Os movimentos já registados na conta com a mesma data, valor, tipo e
              descrição são ignorados automaticamente.
            </p>
            <div className="border border-border rounded-md overflow-x-auto max-h-[42vh] overflow-y-auto">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-muted/80 text-muted-foreground text-xs uppercase tracking-wider">
                  <tr>
                    <th className="px-3 py-2 w-10" />
                    <th className="px-3 py-2 text-left font-medium">Data</th>
                    <th className="px-3 py-2 text-left font-medium">Descrição</th>
                    <th className="px-3 py-2 text-left font-medium">Tipo</th>
                    <th className="px-3 py-2 text-right font-medium">Valor</th>
                    <th className="px-3 py-2 text-right font-medium">Saldo</th>
                  </tr>
                </thead>
                <tbody>
                  {analise.linhas.map((linha: LinhaExtratoDto, i: number) => (
                    <tr
                      key={`${linha.data}-${i}`}
                      className="border-t border-border hover:bg-accent/40 transition-colors"
                    >
                      <td className="px-3 py-2">
                        <input
                          type="checkbox"
                          checked={selecionadas.has(i)}
                          onChange={() => alternar(i)}
                          className="w-4 h-4 accent-[hsl(var(--primary))]"
                          aria-label={`Seleccionar movimento ${i + 1}`}
                        />
                      </td>
                      <td className="px-3 py-2 tabular-nums whitespace-nowrap">{formatarDataISO(linha.data)}</td>
                      <td className="px-3 py-2 max-w-md truncate" title={linha.descricao}>{linha.descricao}</td>
                      <td className="px-3 py-2">
                        <StatusBadge tone={linha.tipo === "entrada" ? "success" : "danger"}>
                          {linha.tipo === "entrada" ? "Entrada" : "Saída"}
                        </StatusBadge>
                      </td>
                      <td
                        className={[
                          "px-3 py-2 text-right font-medium tabular-nums whitespace-nowrap",
                          linha.tipo === "entrada" ? "text-emerald-700 dark:text-emerald-400" : "text-destructive",
                        ].join(" ")}
                      >
                        {linha.tipo === "entrada" ? "+" : "−"} {formatCurrency(linha.valor)}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums text-muted-foreground whitespace-nowrap">
                        {linha.saldo != null ? formatCurrency(linha.saldo) : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
              <span>
                Total seleccionado — entradas: <strong>{formatCurrency(totaisSelecionados.entradas)}</strong>
              </span>
              <span>
                saídas: <strong>{formatCurrency(totaisSelecionados.saidas)}</strong>
              </span>
            </div>
          </div>
        )}
      </div>
    </FormDialog>
  );
}
