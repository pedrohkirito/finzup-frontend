'use client';

import type { ReactNode } from 'react';
import { CurrencyInput } from '@/components/ui/currency-input';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { cn } from '@/lib/utils';
import type { CltInputs } from '@/lib/clt-simulations';

type Props = { value: CltInputs; onChange: (next: CltInputs) => void };

function Field({ id, label, hint, children, className }: { id: string; label: string; hint?: string; children: ReactNode; className?: string }) {
  return (
    <div className={cn('space-y-1.5', className)}>
      <Label htmlFor={id}>{label}</Label>
      {children}
      {hint ? <p className="text-xs text-slate-500 dark:text-slate-400">{hint}</p> : null}
    </div>
  );
}

function Money({ id, label, hint, value, onChange }: { id: string; label: string; hint?: string; value?: number; onChange: (v: number) => void }) {
  return (
    <Field id={id} label={label} hint={hint}>
      <CurrencyInput id={id} className="h-11 md:h-10 [&>input]:self-stretch" value={value ?? 0} onChange={onChange} />
    </Field>
  );
}

function IntField({ id, label, hint, value, min, max, onChange }: { id: string; label: string; hint?: string; value?: number; min: number; max: number; onChange: (v: number) => void }) {
  return (
    <Field id={id} label={label} hint={hint}>
      <Input
        id={id}
        type="text"
        inputMode="numeric"
        pattern="[0-9]*"
        value={value ?? ''}
        onChange={(e) => {
          const digits = e.target.value.replace(/\D/g, '');
          const n = digits === '' ? min : Math.min(max, Math.max(min, parseInt(digits, 10)));
          onChange(n);
        }}
      />
    </Field>
  );
}

function Choice<T extends string | number>({ label, options, value, onChange }: { label: string; options: { value: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="space-y-1.5">
      <span className="text-sm font-medium text-slate-700 dark:text-slate-300">{label}</span>
      <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label={label}>
        {options.map((o) => (
          <button
            key={String(o.value)}
            type="button"
            role="radio"
            aria-checked={value === o.value}
            onClick={() => onChange(o.value)}
            className={cn(
              'min-h-11 rounded-lg border px-3 text-sm font-medium transition-colors md:min-h-10',
              value === o.value
                ? 'border-emerald-500 bg-emerald-50 text-emerald-800 dark:border-emerald-400/60 dark:bg-emerald-500/15 dark:text-emerald-200'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:bg-white/[0.05] dark:text-slate-200',
            )}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

const MONTHS = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];

function MonthSelect({ id, label, hint, value, noneLabel, onChange }: { id: string; label: string; hint?: string; value?: number | null; noneLabel?: string; onChange: (v: number | null) => void }) {
  return (
    <Field id={id} label={label} hint={hint}>
      <Select value={value ? String(value) : 'none'} onValueChange={(v) => onChange(v === 'none' ? null : Number(v))}>
        <SelectTrigger id={id} aria-label={label}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent className="max-h-72">
          {noneLabel ? <SelectItem value="none">{noneLabel}</SelectItem> : null}
          {MONTHS.map((m, i) => (
            <SelectItem key={m} value={String(i + 1)}>
              {m}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Field>
  );
}

function FgtsFields({ value, set }: { value: CltInputs; set: (patch: Partial<CltInputs>) => void }) {
  return (
    <>
      <div className="border-t border-slate-100 pt-3 sm:col-span-2 dark:border-white/[0.06]">
        <p className="text-sm font-semibold text-slate-900 dark:text-white">Projeção do saldo</p>
        <p className="text-xs text-slate-500 dark:text-slate-400">8% do salário + adicionais por mês, mais o 13º em dezembro.</p>
      </div>
      <Money id="clt-fgts-balance" label="Saldo atual do FGTS" hint="Opcional. Veja no app FGTS." value={value.fgtsInitialBalance} onChange={(v) => set({ fgtsInitialBalance: v })} />
      <MonthSelect id="clt-fgts-start" label="Início da projeção" value={value.fgtsStartMonth} onChange={(v) => set({ fgtsStartMonth: v ?? 1 })} />
      <Field id="clt-fgts-months" label="Período">
        <Select value={String(value.fgtsMonths ?? 12)} onValueChange={(v) => set({ fgtsMonths: Number(v) })}>
          <SelectTrigger id="clt-fgts-months" aria-label="Período da projeção">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {[12, 24, 36, 60].map((m) => (
              <SelectItem key={m} value={String(m)}>
                {m} meses
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
      <MonthSelect
        id="clt-fgts-vacation"
        label="Mês das férias"
        hint="Opcional. O FGTS incide sobre o 1/3."
        value={value.fgtsVacationMonth}
        noneLabel="Não incluir"
        onChange={(v) => set({ fgtsVacationMonth: v })}
      />
      <MonthSelect
        id="clt-fgts-birth"
        label="Mês de aniversário"
        value={value.fgtsBirthMonth}
        noneLabel="Não informar"
        onChange={(v) => set({ fgtsBirthMonth: v })}
      />
      <div className="flex min-h-11 items-center justify-between gap-3 rounded-lg border border-slate-200 px-3 py-2 dark:border-white/10">
        <label htmlFor="clt-fgts-birthday" className="text-sm text-slate-700 dark:text-slate-300">
          Optei pelo saque-aniversário
        </label>
        <Switch id="clt-fgts-birthday" aria-label="Optei pelo saque-aniversário" checked={!!value.fgtsBirthdayWithdrawal} onCheckedChange={(c) => set({ fgtsBirthdayWithdrawal: c })} />
      </div>
    </>
  );
}

export function CltForm({ value, onChange }: Props) {
  const set = (patch: Partial<CltInputs>) => onChange({ ...value, ...patch });
  const common = (
    <>
      <IntField id="clt-dependents" label="Dependentes para o IR" value={value.dependents} min={0} max={20} onChange={(v) => set({ dependents: v })} />
      <Money id="clt-other" label="Outros descontos" hint="Plano de saúde, vale-transporte etc. Não reduzem o IR." value={value.otherDiscounts} onChange={(v) => set({ otherDiscounts: v })} />
    </>
  );

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      {value.kind === 'salary' && (
        <>
          <Money id="clt-salary" label="Salário bruto" value={value.grossSalary} onChange={(v) => set({ grossSalary: v })} />
          <Money id="clt-extras" label="Horas extras e adicionais do mês" hint="Com INSS, IR e FGTS." value={value.extras} onChange={(v) => set({ extras: v })} />
          <Money id="clt-untaxed" label="Adicionais sem desconto" hint="Somam direto no líquido, sem INSS, IR e FGTS." value={value.untaxedExtras} onChange={(v) => set({ untaxedExtras: v })} />
          <Money id="clt-meal" label="Vale-alimentação" hint="Benefício à parte: não entra no líquido nem nos descontos." value={value.mealAllowance} onChange={(v) => set({ mealAllowance: v })} />
          {common}
        </>
      )}

      {value.kind === 'fgts' && (
        <>
          <Money id="clt-salary" label="Salário bruto" value={value.grossSalary} onChange={(v) => set({ grossSalary: v })} />
          <Money id="clt-extras" label="Horas extras e adicionais" hint="Entram na base do FGTS." value={value.extras} onChange={(v) => set({ extras: v })} />
          <FgtsFields value={value} set={set} />
        </>
      )}

      {value.kind === 'vacation' && (
        <>
          <Money id="clt-salary" label="Salário bruto" value={value.grossSalary} onChange={(v) => set({ grossSalary: v })} />
          <Money id="clt-extras-avg" label="Média de horas extras e adicionais" hint="Média dos últimos 12 meses, se houver." value={value.extrasAverage} onChange={(v) => set({ extrasAverage: v })} />
          <IntField id="clt-days" label="Dias de férias" hint="De 1 a 30. Pode dividir em até 3 períodos." value={value.days} min={1} max={30} onChange={(v) => set({ days: v })} />
          <IntField id="clt-sold" label="Dias vendidos (abono)" hint="Até 1/3 do período: 10 dias em 30." value={value.soldDays} min={0} max={10} onChange={(v) => set({ soldDays: v })} />
          <div className="flex min-h-11 items-center justify-between gap-3 rounded-lg border border-slate-200 px-3 py-2 sm:col-span-2 dark:border-white/10">
            <label htmlFor="clt-advance" className="text-sm text-slate-700 dark:text-slate-300">
              Receber a 1ª parcela do 13º junto
            </label>
            <Switch id="clt-advance" aria-label="Receber a 1ª parcela do 13º junto" checked={!!value.advanceThirteenth} onCheckedChange={(c) => set({ advanceThirteenth: c })} />
          </div>
          {common}
        </>
      )}

      {value.kind === 'thirteenth' && (
        <>
          <Money id="clt-salary" label="Salário bruto" value={value.grossSalary} onChange={(v) => set({ grossSalary: v })} />
          <Money id="clt-extras-avg" label="Média de horas extras e adicionais" value={value.extrasAverage} onChange={(v) => set({ extrasAverage: v })} />
          <IntField id="clt-months" label="Meses trabalhados no ano" hint="Conta cada mês com 15 dias ou mais." value={value.monthsWorked} min={1} max={12} onChange={(v) => set({ monthsWorked: v })} />
          <Choice<1 | 2>
            label="Pagamento"
            value={value.installments ?? 2}
            onChange={(v) => set({ installments: v })}
            options={[
              { value: 2, label: '2 parcelas' },
              { value: 1, label: 'Parcela única' },
            ]}
          />
          {common}
        </>
      )}

      {value.kind === 'plr' && (
        <>
          <Money id="clt-plr" label="Valor da PLR" value={value.amount} onChange={(v) => set({ amount: v })} />
          <Money id="clt-plr-prev" label="PLR já recebida neste ano" hint="A tabela da PLR é anual e soma os pagamentos." value={value.previousPlrInYear} onChange={(v) => set({ previousPlrInYear: v })} />
          <Money id="clt-plr-prev-tax" label="IR já retido nessas PLRs" value={value.previousTaxWithheld} onChange={(v) => set({ previousTaxWithheld: v })} />
        </>
      )}
    </div>
  );
}
