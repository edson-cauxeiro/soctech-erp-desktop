import { useState } from "react";
import {
  BookText,
  Calculator,
  CalendarClock,
  FileSpreadsheet,
  FolderTree,
  Landmark,
  Link2,
  Receipt,
  Scale,
  Settings2,
  Wallet,
  Zap,
} from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ErpShell } from "../components/erp/ErpShell";
import { ContasBancariasManager } from "../components/erp/ContasBancariasManager";
import { CaixasEBancosManager } from "../components/erp/CaixasEBancosManager";
import { PlanoContasManager } from "../components/erp/PlanoContasManager";
import { DiarioContabilManager } from "../components/erp/DiarioContabilManager";
import { PeriodoContabilManager } from "../components/erp/PeriodoContabilManager";
import { ReconciliacaoContabilManager } from "../components/erp/ReconciliacaoContabilManager";
import { LancamentoContabilManager } from "../components/erp/LancamentoContabilManager";
import { RelatoriosContabilidadeManager } from "../components/erp/RelatoriosContabilidadeManager";
import { FechoPeriodoManager } from "../components/erp/FechoPeriodoManager";
import { ApuramentoIvaManager } from "../components/erp/ApuramentoIvaManager";
import { FechoAnualManager } from "../components/erp/FechoAnualManager";
import { DemonstracoesManager } from "../components/erp/DemonstracoesManager";
import { RegraContabilizacaoManager } from "../components/erp/RegraContabilizacaoManager";
import { IntegracaoContabilManager } from "../components/erp/IntegracaoContabilManager";
import { MapeamentoContaManager } from "../components/erp/MapeamentoContaManager";

// Wrapper que combina Períodos e Fecho de Período em abas
function PeriodosFechoWrapper() {
  return (
    <Tabs defaultValue="periodos" className="h-full">
      <TabsList className="mb-4">
        <TabsTrigger value="periodos">Períodos Contabilísticos</TabsTrigger>
        <TabsTrigger value="fecho">Fecho de Período</TabsTrigger>
      </TabsList>
      <TabsContent value="periodos" className="h-[calc(100%-48px)]">
        <PeriodoContabilManager />
      </TabsContent>
      <TabsContent value="fecho" className="h-[calc(100%-48px)]">
        <FechoPeriodoManager />
      </TabsContent>
    </Tabs>
  );
}

type Tab =
  | "conta"
  | "plano"
  | "diarios"
  | "regras"
  | "integracoes"
  | "mapeamentos"
  | "periodos"
  | "contabilistico"
  | "reconciliacaoContabil"
  | "iva"
  | "resultados"
  | "demonstracoes"
  | "relatorios"
  | "caixas-bancos";

const ROTULO: Record<Tab, string> = {
  conta: "Contas",
  plano: "Plano de contas",
  diarios: "Diários",
  regras: "Regras de contabilização",
  integracoes: "Integração contabilística",
  mapeamentos: "Mapeamento de contas",
  periodos: "Períodos",
  contabilistico: "Lançamentos contabilísticos",
  reconciliacaoContabil: "Reconciliação contabilística",
  iva: "Apuramento de IVA",
  resultados: "Resultados e fecho anual",
  demonstracoes: "Demonstrações financeiras",
  relatorios: "Balancetes",
  "caixas-bancos": "Caixas e Bancos",
};

const ABAS_CONTABILIDADE: Tab[] = [
  "plano",
  "diarios",
  "regras",
  "integracoes",
  "mapeamentos",
  "periodos",
  "contabilistico",
  "reconciliacaoContabil",
  "iva",
  "resultados",
  "demonstracoes",
  "relatorios",
  "caixas-bancos",
];

export default function FinancasPage() {
  const [tab, setTab] = useState<Tab>("conta");
  const emContabilidade = ABAS_CONTABILIDADE.includes(tab);

  return (
    <ErpShell
      active="financas"
      activeTab={tab}
      title={emContabilidade ? "Finanças — Contabilidade" : "Finanças — Tesouraria"}
      breadcrumb={["Finanças", ROTULO[tab]]}
      ribbon={[
        {
          label: "Contabilidade",
          actions: [
            {
              label: "Plano de contas",
              icon: <FolderTree className="w-5 h-5" />,
              onClick: () => setTab("plano"),
              tabKey: "plano",
            },
            {
              label: "Diários",
              icon: <BookText className="w-5 h-5" />,
              onClick: () => setTab("diarios"),
              tabKey: "diarios",
            },
            {
              label: "Regras de contabilização",
              icon: <Settings2 className="w-5 h-5" />,
              onClick: () => setTab("regras"),
              tabKey: "regras",
            },
            {
              label: "Integração contabilística",
              icon: <Zap className="w-5 h-5" />,
              onClick: () => setTab("integracoes"),
              tabKey: "integracoes",
            },
            {
              label: "Mapeamento de contas",
              icon: <Link2 className="w-5 h-5" />,
              onClick: () => setTab("mapeamentos"),
              tabKey: "mapeamentos",
            },
            {
              label: "Períodos",
              icon: <CalendarClock className="w-5 h-5" />,
              onClick: () => setTab("periodos"),
              tabKey: "periodos",
            },
            {
              label: "Lançamentos contabilísticos",
              icon: <FileSpreadsheet className="w-5 h-5" />,
              onClick: () => setTab("contabilistico"),
              tabKey: "contabilistico",
            },
            {
              label: "Reconciliação contabilística",
              icon: <Link2 className="w-5 h-5" />,
              onClick: () => setTab("reconciliacaoContabil"),
              tabKey: "reconciliacaoContabil",
            },
            {
              label: "Apuramento de IVA",
              icon: <Receipt className="w-5 h-5" />,
              onClick: () => setTab("iva"),
              tabKey: "iva",
            },
            {
              label: "Resultados e fecho anual",
              icon: <Scale className="w-5 h-5" />,
              onClick: () => setTab("resultados"),
              tabKey: "resultados",
            },
            {
              label: "Demonstrações financeiras",
              icon: <FileSpreadsheet className="w-5 h-5" />,
              onClick: () => setTab("demonstracoes"),
              tabKey: "demonstracoes",
            },
            {
              label: "Contas Bancárias",
              icon: <Landmark className="w-5 h-5" />,
              onClick: () => setTab("conta"),
              tabKey: "conta",
            },
            {
              label: "Caixas e Bancos",
              icon: <Wallet className="w-5 h-5" />,
              onClick: () => setTab("caixas-bancos"),
              tabKey: "caixas-bancos",
            },
            {
              label: "Balancetes",
              icon: <Calculator className="w-5 h-5" />,
              onClick: () => setTab("relatorios"),
              tabKey: "relatorios",
            },
          ],
        },
      ]}
    >
      {tab === "conta" && <ContasBancariasManager />}
      {tab === "caixas-bancos" && <CaixasEBancosManager />}
      {tab === "plano" && <PlanoContasManager />}
      {tab === "diarios" && <DiarioContabilManager />}
      {tab === "regras" && <RegraContabilizacaoManager />}
      {tab === "integracoes" && <IntegracaoContabilManager />}
      {tab === "mapeamentos" && <MapeamentoContaManager />}
      {tab === "periodos" && <PeriodosFechoWrapper />}
      {tab === "contabilistico" && <LancamentoContabilManager />}
      {tab === "reconciliacaoContabil" && <ReconciliacaoContabilManager />}
      {tab === "iva" && <ApuramentoIvaManager />}
      {tab === "resultados" && <FechoAnualManager />}
      {tab === "demonstracoes" && <DemonstracoesManager />}
      {tab === "relatorios" && <RelatoriosContabilidadeManager />}
    </ErpShell>
  );
}
