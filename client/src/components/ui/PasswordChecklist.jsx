import { evaluatePasswordRules } from '../../utils/passwordRules';

export function PasswordChecklist({ password = '' }) {
  const { rules } = evaluatePasswordRules(password);

  return (
    <ul className="grid gap-1 rounded-xl border border-glass-border bg-white/[0.03] p-3 text-xs sm:grid-cols-2" aria-label="Password requirements">
      {rules.map((rule) => (
        <li
          key={rule.id}
          className={`flex items-center gap-2 transition-colors duration-subtle ${
            rule.passed ? 'text-emerald-200' : 'text-muted'
          }`}
        >
          <span
            className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border text-[10px] font-bold ${
              rule.passed
                ? 'border-success/60 bg-success/20 text-emerald-200'
                : 'border-glass-border bg-white/5 text-muted'
            }`}
            aria-hidden="true"
          >
            {rule.passed ? '✓' : '·'}
          </span>
          <span>{rule.label}</span>
        </li>
      ))}
    </ul>
  );
}
