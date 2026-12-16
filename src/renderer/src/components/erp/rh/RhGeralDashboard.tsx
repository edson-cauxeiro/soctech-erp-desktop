import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, CalendarClock, Loader2, RefreshCw, ShieldAlert, Users } from 'lucide-react';
import { toast } from 'sonner';

import { rhApi } from '@/api/rh.api';
import type { RhV4DashboardDto } from '@/@types/electron';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

function formatDate(value: string | Date | null | undefined): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('pt-AO');
}

function formatNumber(value: number): string {
  return Number(value || 0).toLocaleString('pt-AO');
}

function formatPercent(value: number): string {
  return `${Number(value || 0).toLocaleString('pt-AO', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}%`;
}

function alertLabel(tipo: string): string {
  return tipo === 'CONTRATO' ? 'Contrato' : 'Documento';
}

export default function RhGeralDashboard() {
  const [data, setData] = useState<RhV4DashboardDto | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const resp = await rhApi.v4.dashboard();
      if (resp.success) {
        setData(resp.data);
      } else {
        const message = resp.error?.message || 'Não foi possível carregar o dashboard de RH.';
        setError(message);
        toast.error('Erro ao carregar dashboard', { description: message });
      }
    } catch {
      const message = 'Erro inesperado ao carregar o dashboard de RH.';
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  if (loading && !data) {
    return (
      <div className="flex items-center justify-center py-16 text-muted-foreground" data-testid="rh-v4-dashboard-loading">
        <Loader2 className="mr-2 h-5 w-5 animate-spin" />
        A carregar indicadores de RH...
      </div>
    );
  }

  if (error && !data) {
    return (
      <Card className="border-destructive/30">
        <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
          <AlertTriangle className="h-8 w-8 text-destructive" />
          <div>
            <p className="font-medium">Não foi possível carregar o dashboard</p>
            <p className="text-sm text-muted-foreground">{error}</p>
          </div>
          <Button variant="outline" onClick={() => void carregar()}>
            <RefreshCw className="mr-2 h-4 w-4" />
            Tentar novamente
          </Button>
        </CardContent>
      </Card>
    );
  }

  if (!data) {
    return (
      <Card>
        <CardContent className="py-10 text-center text-sm text-muted-foreground">
          Sem dados de dashboard para apresentar.
        </CardContent>
      </Card>
    );
  }

  const kpis = [
    { label: 'Total de funcionários', value: formatNumber(data.totalFuncionarios), icon: Users },
    { label: 'Ativos', value: formatNumber(data.ativos), icon: Users },
    { label: 'Inativos', value: formatNumber(data.inativos), icon: Users },
    { label: 'Masculinos', value: formatNumber(data.masculinos), icon: Users },
    { label: 'Femininos', value: formatNumber(data.femininos), icon: Users },
    { label: 'Contratos a vencer', value: formatNumber(data.contratosAVencer), icon: CalendarClock },
    { label: 'BI a vencer', value: formatNumber(data.documentosAVencer), icon: CalendarClock },
    {
      label: 'Acidentes de trabalho',
      value: formatNumber(data.acidentes),
      icon: ShieldAlert,
      highlight: data.acidentesPeriodo > 0,
      hint: `${formatNumber(data.acidentesPeriodo)} no período`,
    },
    {
      label: 'Taxa de absentismo',
      value: formatPercent(data.taxaAbsentismo),
      icon: AlertTriangle,
      hint: `${formatNumber(data.diasAusencia)} dia(s) de ausência / ${formatNumber(data.diasTeoricos)} dia(s) teóricos`,
    },
  ];

  return (
    <div className="space-y-6" data-testid="rh-v4-dashboard">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">Dashboard de Recursos Humanos</h2>
          <p className="text-sm text-muted-foreground">Indicadores gerais e alertas operacionais.</p>
        </div>
        <Button variant="outline" size="sm" onClick={() => void carregar()} disabled={loading}>
          {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-2 h-4 w-4" />}
          Atualizar
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <Card key={kpi.label} className={kpi.highlight ? 'border-amber-300 bg-amber-50/40' : undefined}>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">{kpi.label}</CardTitle>
                <Icon className={kpi.highlight ? 'h-4 w-4 text-amber-600' : 'h-4 w-4 text-muted-foreground'} />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-semibold">{kpi.value}</div>
                {kpi.hint ? <p className="mt-1 text-xs text-muted-foreground">{kpi.hint}</p> : null}
              </CardContent>
            </Card>
          );
        })}
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Formulários por departamentos</CardTitle>
          </CardHeader>
          <CardContent>
            {data.porDepartamento.length === 0 ? (
              <p className="text-sm text-muted-foreground">Sem dados por departamento.</p>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Departamento</TableHead>
                      <TableHead className="text-right">Total</TableHead>
                      <TableHead className="text-right">Ativos</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.porDepartamento.map((item) => (
                      <TableRow key={`${item.departamentoId ?? 'sem'}-${item.nome}`}>
                        <TableCell className="font-medium">{item.nome}</TableCell>
                        <TableCell className="text-right">{formatNumber(item.total)}</TableCell>
                        <TableCell className="text-right">{formatNumber(item.ativos)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Alertas</CardTitle>
          </CardHeader>
          <CardContent>
            {data.alertas.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Sem alertas nos próximos {formatNumber(data.diasAntecedencia)} dias.
              </p>
            ) : (
              <div className="space-y-3">
                {data.alertas.map((alerta) => (
                  <div key={`${alerta.tipo}-${alerta.id}`} className="rounded-md border border-border p-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <Badge variant={alerta.tipo === 'CONTRATO' ? 'default' : 'secondary'}>
                            {alertLabel(alerta.tipo)}
                          </Badge>
                          <span className="font-medium truncate">{alerta.nome}</span>
                        </div>
                        <p className="mt-1 text-sm text-muted-foreground">{alerta.descricao}</p>
                      </div>
                      <div className="text-right whitespace-nowrap">
                        <p className="text-xs text-muted-foreground">{formatDate(alerta.data)}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
