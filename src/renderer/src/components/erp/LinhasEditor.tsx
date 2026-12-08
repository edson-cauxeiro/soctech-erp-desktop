import { useEffect, useRef, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type { UseFormReturn } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import { SearchSelect } from '@/components/ui/SearchSelect';
import { formatCurrencyInput, parseCurrencyInput } from '@/utils/currency';
import type { LancamentoDraftValues, LinhaDraftValues } from '@/hooks/useLancamentoDraft';

interface ContaOpcao {
  id: string;
  codigo: string;
  designacao: string;
  aceitaMovimento: boolean;
  activa: boolean;
}

interface LinhasEditorProps {
  form: UseFormReturn<LancamentoDraftValues>;
  fields: { id: string }[];
  append: (linha?: Partial<LinhaDraftValues>) => void;
  remove: (index: number) => void;
  contas: ContaOpcao[];
  disabled?: boolean;
}

const inputCls =
  'w-full h-9 px-3 rounded-md border border-input bg-background text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-colors';

function formatarMoeda(valor: string | number | undefined): string {
  const num = typeof valor === 'number' ? valor : parseCurrencyInput(String(valor ?? ''));
  return num > 0 ? formatCurrencyInput(num, 'AOA') : '0,00';
}

/**
 * Normaliza o texto do utilizador para o valor do formulário.
 * - Texto vazio → '' (string vazia, aceite pelo schema opcional)
 * - Texto com dígitos → número normalizado em string ('1234.56')
 */
function parseValor(valor: string): string {
  if (!valor || valor.trim() === '') return '';
  const num = parseCurrencyInput(valor);
  return num.toString();
}

interface CampoValorProps {
  valor: string | undefined;
  disabled?: boolean;
  onValorChange: (valor: string) => void;
  onValorBlur: () => void;
}

/**
 * Campo monetário com estado de texto próprio.
 *
 * O valor do formulário é sempre um número em notação interna (`1234.56`). O
 * que o utilizador vê enquanto escreve é livre — não há formatação a cada
 * tecla, por isso consegue apagar, seleccionar e voltar a escrever. A
 * formatação (`1 234,56`) só é aplicada ao sair do campo.
 */
function CampoValor({ valor, disabled, onValorChange, onValorBlur }: CampoValorProps) {
  const [texto, setTexto] = useState(() => formatarMoeda(valor));
  const focado = useRef(false);

  // Sincroniza o texto quando o valor muda por fora (carregar um lançamento,
  // reset do formulário). Com o campo em foco, o texto é do utilizador.
  useEffect(() => {
    if (!focado.current) setTexto(formatarMoeda(valor));
  }, [valor]);

  return (
    <input
      className={`${inputCls} text-right font-mono tabular-nums`}
      inputMode="decimal"
      disabled={disabled}
      value={texto}
      onChange={(e) => {
        setTexto(e.target.value);
        // Guarda o valor normalizado, sem validar a cada tecla: o erro
        // reapareceria a meio da escrita de um número válido.
        onValorChange(parseValor(e.target.value));
      }}
      onFocus={(e) => {
        focado.current = true;
        // Com o campo a zero (mostra `0,00`) o cursor cai no meio do texto e
        // escrever inseria dígitos no meio do zero («500» tornava-se
        // «5000,00»). Limpar o zero ao entrar no campo faz com que a escrita
        // substitua o valor. Se já houver um valor real, selecciona-o todo
        // para ser substituído pela primeira tecla (comportamento de campo
        // monetário de folha de cálculo).
        if (parseValor(texto) === '') {
          setTexto('');
        } else {
          e.currentTarget.select();
        }
      }}
      onBlur={() => {
        focado.current = false;
        const normalizado = parseValor(texto);
        setTexto(formatarMoeda(normalizado));
        onValorChange(normalizado);
        onValorBlur();
      }}
    />
  );
}

export function LinhasEditor({ form, fields, append, remove, contas, disabled }: LinhasEditorProps) {
  const { register, setValue, clearErrors, trigger, watch, formState } = form;
  const linhas = watch('linhas');

  const opcoesConta = contas
    .filter((c) => c.activa && c.aceitaMovimento)
    .map((c) => ({
      value: c.id,
      label: `${c.codigo} — ${c.designacao}`,
    }));

  // O erro de array pode chegar em `errors.linhas.message` (submit) ou em
  // `errors.linhas.root.message` (revalidação da field array). Tratar os dois.
  const erroLinhas = formState.errors.linhas;
  const erroGeral =
    erroLinhas && !Array.isArray(erroLinhas)
      ? erroLinhas.root?.message ?? erroLinhas.message
      : undefined;

  return (
    <div className="flex flex-col gap-3 min-h-0">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-semibold">Linhas</h3>
          <p className="text-xs text-muted-foreground">Cada linha tem débito ou crédito (nunca ambos).</p>
        </div>
        <Button type="button" size="sm" variant="outline" onClick={() => append()} disabled={disabled}>
          <Plus className="w-4 h-4" />
          Adicionar linha
        </Button>
      </div>

      {erroGeral && <p className="text-xs text-destructive">{erroGeral}</p>}

      {fields.length === 0 && (
        <div className="border border-dashed border-border rounded-md p-6 text-center text-sm text-muted-foreground">
          Adicione pelo menos uma linha.
        </div>
      )}

      <div className="border border-border rounded-md overflow-auto min-h-0">
        <table className="w-full text-sm min-w-[860px]">
          <thead className="bg-muted/40 text-xs uppercase tracking-wide text-muted-foreground sticky top-0 z-10">
            <tr>
              <th className="px-3 py-2 text-left font-medium w-[320px]">Conta</th>
              <th className="px-3 py-2 text-left font-medium">Descrição</th>
              <th className="px-3 py-2 text-right font-medium w-[140px]">Débito</th>
              <th className="px-3 py-2 text-right font-medium w-[140px]">Crédito</th>
              <th className="px-3 py-2 w-[48px]" />
            </tr>
          </thead>
          <tbody>
            {fields.map((field, index) => {
              const erros = (formState.errors.linhas?.[index] ?? {}) as Record<string, { message?: string } | undefined>;
              const contaId = linhas?.[index]?.contaId ?? '';
              return (
                <tr key={field.id} className="border-t border-border align-top">
                  <td className="px-3 py-2">
                    <SearchSelect
                      portal
                      value={contaId}
                      onChange={(v) => setValue(`linhas.${index}.contaId`, v, { shouldDirty: true, shouldValidate: true })}
                      options={opcoesConta}
                      placeholder="Escolher conta..."
                      disabled={disabled}
                      hasError={Boolean(erros.contaId)}
                    />
                    {erros.contaId?.message && <p className="text-xs text-destructive mt-1">{erros.contaId.message}</p>}
                  </td>
                  <td className="px-3 py-2">
                    <input
                      className={inputCls}
                      placeholder="Descrição da linha"
                      disabled={disabled}
                      {...register(`linhas.${index}.descricao`)}
                    />
                  </td>
                  <td className="px-3 py-2">
                    <CampoValor
                      valor={linhas?.[index]?.debito}
                      disabled={disabled}
                      onValorChange={(valor) => {
                        setValue(`linhas.${index}.debito`, valor, { shouldDirty: true });
                        // Um valor novo invalida o erro anterior; a validação
                        // volta a correr quando o campo perde o foco.
                        clearErrors([`linhas.${index}.debito`, `linhas.${index}.credito`]);
                      }}
                      onValorBlur={() => {
                        void trigger([`linhas.${index}.debito`, `linhas.${index}.credito`]);
                      }}
                    />
                    {erros.debito?.message && <p className="text-xs text-destructive mt-1 text-left">{erros.debito.message}</p>}
                  </td>
                  <td className="px-3 py-2">
                    <CampoValor
                      valor={linhas?.[index]?.credito}
                      disabled={disabled}
                      onValorChange={(valor) => {
                        setValue(`linhas.${index}.credito`, valor, { shouldDirty: true });
                        clearErrors([`linhas.${index}.debito`, `linhas.${index}.credito`]);
                      }}
                      onValorBlur={() => {
                        void trigger([`linhas.${index}.debito`, `linhas.${index}.credito`]);
                      }}
                    />
                    {erros.credito?.message && <p className="text-xs text-destructive mt-1 text-left">{erros.credito.message}</p>}
                  </td>
                  <td className="px-3 py-2 text-center">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => remove(index)}
                      disabled={disabled}
                      title="Remover linha"
                      className="text-destructive hover:bg-destructive/10"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
