import { Calendar, IndianRupee, Clock, Gift, Ban, CheckCircle2, Sparkles } from 'lucide-react';

// Redesign 2026-12-26 (Pearl): the scheme reads like a product tile — a warm gold
// header with the name and the monthly amount, small detail tiles, and the rules as
// a ticked list. Same fields as before.
export default function SchemeCard({ scheme }) {
  const {
    scheme_code,
    scheme_type,
    tenure,
    scheme_amount,
    max_installment_amount,
    grace_period,
    bonus_value,
    bonus_type,
    allow_cancellation,
    schemes_rules,
  } = scheme;

  const money = (n) => `₹${Number(n).toLocaleString('en-IN')}`;

  return (
    <div className="app-card flex flex-col overflow-hidden rounded-3xl">
      <div className="relative bg-[linear-gradient(135deg,#FFFCF6,#F6E9D0)] p-5 shadow-[inset_0_-1px_0_rgba(201,162,107,0.3)]">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="brand-coin flex size-9 shrink-0 items-center justify-center rounded-full">
              <Sparkles size={15} aria-hidden="true" />
            </span>
            <h3 className="truncate text-base font-semibold leading-tight text-foreground">
              {scheme_code ?? '—'}
            </h3>
          </div>
          {scheme_type != null && (
            <span className="shrink-0 rounded-full bg-white/80 px-2.5 py-1 text-[11px] font-semibold text-[#6E4A1C] shadow-[inset_0_0_0_1px_rgba(201,162,107,0.35)]">
              Type {scheme_type}
            </span>
          )}
        </div>

        <div className="mt-4 flex items-end justify-between gap-3">
          <div>
            <p className="text-[11px] font-medium text-[#8A6430]">Monthly amount</p>
            <p className="text-2xl font-semibold tracking-tight tabular-nums text-primary">
              {scheme_amount != null ? money(scheme_amount) : '—'}
            </p>
          </div>
          {tenure != null && (
            <span className="flex items-center gap-1.5 rounded-full bg-white/80 px-3 py-1 text-xs font-semibold text-foreground shadow-[inset_0_0_0_1px_rgba(201,162,107,0.3)]">
              <Calendar size={13} className="text-[#8A6430]" aria-hidden="true" />
              {tenure} months
            </span>
          )}
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-4 p-4 md:p-5">
        <div className="grid grid-cols-2 gap-2">
          {max_installment_amount != null && (
            <Metric icon={IndianRupee} label="Max instalment" value={money(max_installment_amount)} />
          )}
          {grace_period != null && (
            <Metric icon={Clock} label="Grace period" value={`${grace_period} days`} />
          )}
          {bonus_value != null && (
            <Metric icon={Gift} label={bonus_type != null ? `Bonus (Type ${bonus_type})` : 'Bonus'} value={bonus_value} />
          )}
          {allow_cancellation != null && (
            <Metric icon={Ban} label="Cancellation" value={allow_cancellation ? 'Allowed' : 'Not allowed'} />
          )}
        </div>

        {Array.isArray(schemes_rules) && schemes_rules.length > 0 && (
          <div className="flex flex-col gap-2">
            <p className="text-xs font-semibold text-foreground">Scheme rules</p>
            <ul className="flex flex-col gap-1.5">
              {schemes_rules.map((rule, idx) => (
                <li key={rule.rule_id ?? idx} className="flex items-start gap-2 text-xs text-foreground/80">
                  <CheckCircle2 size={14} className="mt-px shrink-0 text-[#1F9D5B]" aria-hidden="true" />
                  <span>{rule.rule_description ?? rule.rule_name ?? `Rule ${idx + 1}`}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}

function Metric({ icon: Icon, label, value }) {
  return (
    <div className="flex flex-col gap-1 rounded-2xl bg-[#FAF7F5] px-3 py-2.5 shadow-[inset_0_0_0_1px_var(--pearl-edge)]">
      <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
        <Icon size={12} aria-hidden="true" />
        {label}
      </span>
      <span className="text-sm font-semibold text-foreground">{value}</span>
    </div>
  );
}
