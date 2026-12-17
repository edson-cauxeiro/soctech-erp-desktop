import { useState } from "react";
import {
  Building2,
  Calculator,
  Calendar,
  Coins,
  CreditCard,
  Edit3,
  FileText,
  Gavel,
  GraduationCap,
  History,
  LayoutDashboard,
  ListTodo,
  Package,
  Settings2,
  ShieldAlert,
  Sun,
  UserPlus,
  UserRound,
  Wallet,
} from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ErpShell } from "../components/erp/ErpShell";
import { RhAuditoriaTimeline } from "../components/erp/rh/RhAuditoriaTimeline";
import { RhConfiguracao } from "../components/erp/rh/RhConfiguracao";
import { RhFuncionariosManager } from "../components/erp/rh/RhFuncionariosManager";
import { RhAlteracoesMensaisManager } from "../components/erp/rh/RhAlteracoesMensaisManager";
import { RhProcessamentoManager } from "../components/erp/rh/RhProcessamentoManager";
// import { RhProcessamentosHistorico } from "../components/erp/rh/RhProcessamentosHistorico";
import { RhRecibosManager } from "../components/erp/rh/RhRecibosManager";
import { RhPagamentosManager } from "../components/erp/rh/RhPagamentosManager";
import { RhAusenciasManager } from "../components/erp/rh/RhAusenciasManager";
import { RhHorasExtraManager } from "../components/erp/rh/RhHorasExtraManager";
import { RhFeriasManager } from "../components/erp/rh/RhFeriasManager";
import { RhFeriasCalendarioManager } from "../components/erp/rh/RhFeriasCalendarioManager";
import { RhAfetacoesManager } from "../components/erp/rh/RhAfetacoesManager";
import { RhDividasManager } from "../components/erp/rh/RhDividasManager";
import { RhRetroativosManager } from "../components/erp/rh/RhRetroativosManager";
import RhGeralDashboard from "../components/erp/rh/RhGeralDashboard";
import RhIndependentesWrapper from "../components/erp/rh/RhIndependentesWrapper";
import RhSaudeSegurancaManager from "../components/erp/rh/RhSaudeSegurancaManager";
import RhTarefasManager from "../components/erp/rh/RhTarefasManager";
import RhDeclaracoesManager from "../components/erp/rh/RhDeclaracoesManager";
import RhPatrimonioManager from "../components/erp/rh/RhPatrimonioManager";
import RhFormacaoMissoesManager from "../components/erp/rh/RhFormacaoMissoesManager";
import RhProcessosManager from "../components/erp/rh/RhProcessosManager";
import RhRecrutamentoManager from "../components/erp/rh/RhRecrutamentoManager";

type Tab =
  | "geral"
  | "funcionarios"
  | "alteracoes-mensais"
  | "salarios"
  | "simulacao"
  | "processamentos"
  | "recibos"
  | "pagamentos"
  | "ausencias"
  | "ferias"
  | "remuneracoes"
  | "afetacoes"
  | "dividas"
  | "independentes"
  | "saude"
  | "tarefas"
  | "declaracoes"
  | "patrimonio"
  | "formacaoMissoes"
  | "processos"
  | "recrutamento"
  | "configuracao"
  | "auditoria";

const ROTULO: Record<Tab, string> = {
  geral: "Geral",
  funcionarios: "Funcionários",
  "alteracoes-mensais": "Alterações Mensais",
  salarios: "Salários e Honorários",
  simulacao: "Simulação",
  processamentos: "Processamentos",
  recibos: "Recibos",
  pagamentos: "Pagamentos",
  ausencias: "Ausências",
  ferias: "Férias",
  remuneracoes: "Remunerações",
  afetacoes: "Afetações",
  dividas: "Dívidas / Penhora",
  independentes: "Independentes",
  saude: "Saúde e Segurança",
  tarefas: "Tarefas",
  declaracoes: "Declarações",
  patrimonio: "Património",
  formacaoMissoes: "Formação/Missões",
  processos: "Processos",
  recrutamento: "Recrutamento",
  configuracao: "Configuração",
  auditoria: "Auditoria",
};

// Wrapper para Férias (Lista + Calendário)
function FeriasWrapper() {
  return (
    <Tabs defaultValue="lista" className="h-full">
      <TabsList className="mb-4">
        <TabsTrigger value="lista">Lista</TabsTrigger>
        <TabsTrigger value="calendario">Calendário</TabsTrigger>
      </TabsList>
      <TabsContent value="lista" className="h-[calc(100%-48px)]">
        <RhFeriasManager />
      </TabsContent>
      <TabsContent value="calendario" className="h-[calc(100%-48px)]">
        <RhFeriasCalendarioManager />
      </TabsContent>
    </Tabs>
  );
}

// Wrapper para Remunerações (Horas Extra + Retroativos)
function RemuneracoesWrapper() {
  return (
    <Tabs defaultValue="horas-extra" className="h-full">
      <TabsList className="mb-4">
        <TabsTrigger value="horas-extra">Horas Extra</TabsTrigger>
        <TabsTrigger value="retroativos">Retroactivos</TabsTrigger>
      </TabsList>
      <TabsContent value="horas-extra" className="h-[calc(100%-48px)]">
        <RhHorasExtraManager />
      </TabsContent>
      <TabsContent value="retroativos" className="h-[calc(100%-48px)]">
        <RhRetroativosManager />
      </TabsContent>
    </Tabs>
  );
}

export default function RhPage() {
  const [tab, setTab] = useState<Tab>("salarios");

  return (
    <ErpShell
      active="rh"
      activeTab={tab}
      title="Recursos Humanos"
      breadcrumb={["Recursos Humanos", ROTULO[tab]]}
      ribbon={[
        {
          label: "Funcionários",
          actions: [
            {
              label: "Geral",
              icon: <LayoutDashboard className="w-5 h-5" />,
              onClick: () => setTab("geral"),
              tabKey: "geral",
            },
            {
              label: "Funcionários",
              icon: <UserRound className="w-5 h-5" />,
              onClick: () => setTab("funcionarios"),
              tabKey: "funcionarios",
            },
            {
              label: "Alterações Mensais",
              icon: <Edit3 className="w-5 h-5" />,
              onClick: () => setTab("alteracoes-mensais"),
              tabKey: "alteracoes-mensais",
            },
            {
              label: "Ausências",
              icon: <Calendar className="w-5 h-5" />,
              onClick: () => setTab("ausencias"),
              tabKey: "ausencias",
            },
            {
              label: "Férias",
              icon: <Sun className="w-5 h-5" />,
              onClick: () => setTab("ferias"),
              tabKey: "ferias",
            },
            {
              label: "Remunerações",
              icon: <Coins className="w-5 h-5" />,
              onClick: () => setTab("remuneracoes"),
              tabKey: "remuneracoes",
            },
            {
              label: "Afetações",
              icon: <Building2 className="w-5 h-5" />,
              onClick: () => setTab("afetacoes"),
              tabKey: "afetacoes",
            },
            {
              label: "Dívidas / Penhora",
              icon: <CreditCard className="w-5 h-5" />,
              onClick: () => setTab("dividas"),
              tabKey: "dividas",
            },
            {
              label: "Independentes",
              icon: <Building2 className="w-5 h-5" />,
              onClick: () => setTab("independentes"),
              tabKey: "independentes",
            },
            {
              label: "Saúde e Segurança",
              icon: <ShieldAlert className="w-5 h-5" />,
              onClick: () => setTab("saude"),
              tabKey: "saude",
            },
            {
              label: "Tarefas",
              icon: <ListTodo className="w-5 h-5" />,
              onClick: () => setTab("tarefas"),
              tabKey: "tarefas",
            },
            {
              label: "Declarações",
              icon: <FileText className="w-5 h-5" />,
              onClick: () => setTab("declaracoes"),
              tabKey: "declaracoes",
            },
            {
              label: "Património",
              icon: <Package className="w-5 h-5" />,
              onClick: () => setTab("patrimonio"),
              tabKey: "patrimonio",
            },
            {
              label: "Formação/Missões",
              icon: <GraduationCap className="w-5 h-5" />,
              onClick: () => setTab("formacaoMissoes"),
              tabKey: "formacaoMissoes",
            },
            {
              label: "Processos",
              icon: <Gavel className="w-5 h-5" />,
              onClick: () => setTab("processos"),
              tabKey: "processos",
            },
            {
              label: "Recrutamento",
              icon: <UserPlus className="w-5 h-5" />,
              onClick: () => setTab("recrutamento"),
              tabKey: "recrutamento",
            },
            {
              label: "Configuração",
              icon: <Settings2 className="w-5 h-5" />,
              onClick: () => setTab("configuracao"),
              tabKey: "configuracao",
            },
            {
              label: "Auditoria",
              icon: <History className="w-5 h-5" />,
              onClick: () => setTab("auditoria"),
              tabKey: "auditoria",
            },
          ],
        },
        {
          label: "Salários",
          actions: [
            {
              label: "Salários",
              icon: <Calculator className="w-5 h-5" />,
              onClick: () => setTab("salarios"),
              tabKey: "salarios",
            },
            {
              label: "Simulação",
              icon: <Calculator className="w-5 h-5" />,
              onClick: () => setTab("simulacao"),
              tabKey: "simulacao",
            },
            {
              label: "Processamentos",
              icon: <Calculator className="w-5 h-5" />,
              onClick: () => setTab("processamentos"),
              tabKey: "processamentos",
            },
            {
              label: "Recibos",
              icon: <FileText className="w-5 h-5" />,
              onClick: () => setTab("recibos"),
              tabKey: "recibos",
            },
            {
              label: "Pagamentos",
              icon: <Wallet className="w-5 h-5" />,
              onClick: () => setTab("pagamentos"),
              tabKey: "pagamentos",
            },
          ],
        },
      ]}
    >
      {tab === "geral" && <RhGeralDashboard />}
      {tab === "funcionarios" && <RhFuncionariosManager />}
      {tab === "alteracoes-mensais" && <RhAlteracoesMensaisManager />}
      {tab === "salarios" && <div className="h-full">Salários (placeholder)</div>}
      {tab === "simulacao" && <div className="h-full">Simulação (placeholder)</div>}
      {tab === "processamentos" && <RhProcessamentoManager />}
      {tab === "recibos" && <RhRecibosManager />}
      {tab === "pagamentos" && <RhPagamentosManager />}
      {tab === "ausencias" && <RhAusenciasManager />}
      {tab === "ferias" && <FeriasWrapper />}
      {tab === "remuneracoes" && <RemuneracoesWrapper />}
      {tab === "afetacoes" && <RhAfetacoesManager />}
      {tab === "dividas" && <RhDividasManager />}
      {tab === "independentes" && <RhIndependentesWrapper />}
      {tab === "saude" && <RhSaudeSegurancaManager />}
      {tab === "tarefas" && <RhTarefasManager />}
      {tab === "declaracoes" && <RhDeclaracoesManager />}
      {tab === "patrimonio" && <RhPatrimonioManager />}
      {tab === "formacaoMissoes" && <RhFormacaoMissoesManager />}
      {tab === "processos" && <RhProcessosManager />}
      {tab === "recrutamento" && <RhRecrutamentoManager />}
      {tab === "configuracao" && <RhConfiguracao />}
      {tab === "auditoria" && <RhAuditoriaTimeline />}
    </ErpShell>
  );
}
