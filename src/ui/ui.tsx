import { useEffect, type ReactNode } from 'react';

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="sheet-back" onClick={onClose} role="presentation">
      <div className="sheet" role="dialog" aria-label={title} onClick={(event) => event.stopPropagation()}>
        <header className="sheet-head">
          <h2>{title}</h2>
          <button type="button" className="btn ghost" onClick={onClose}>
            Close
          </button>
        </header>
        <div className="sheet-body">{children}</div>
      </div>
    </div>
  );
}

export function Switch({
  checked,
  onChange,
  label,
  detail,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: string;
  detail?: string;
}) {
  return (
    <button type="button" role="switch" aria-checked={checked} className={checked ? 'switch on' : 'switch'} onClick={() => onChange(!checked)}>
      <span>
        <span className="switch-label">{label}</span>
        {detail ? <span className="switch-detail">{detail}</span> : null}
      </span>
      <span className="switch-ui" aria-hidden="true" />
    </button>
  );
}

export function NumberStepper({
  label,
  value,
  step,
  suffix,
  integer,
  onChange,
}: {
  label: string;
  value: number | null;
  step: number;
  suffix?: string;
  integer?: boolean;
  onChange: (value: number | null) => void;
}) {
  const round = (next: number) => (integer ? Math.round(next) : Math.round(next * 10) / 10);
  return (
    <div className="stepper">
      <button
        type="button"
        aria-label={`Decrease ${label}`}
        onClick={() => onChange(Math.max(0, round((value ?? 0) - step)))}
      >
        −{step === 1 ? '' : step}
      </button>
      <label className="stepper-field">
        <span className="sr">{label}</span>
        <input
          inputMode="decimal"
          value={value ?? ''}
          placeholder="—"
          aria-label={label}
          onChange={(event) => {
            const raw = event.target.value;
            if (raw.trim() === '') {
              onChange(null);
              return;
            }
            const next = Number(raw);
            if (Number.isFinite(next) && next >= 0 && next < 5000) onChange(round(next));
          }}
        />
        {suffix ? <span className="suffix">{suffix}</span> : null}
      </label>
      <button
        type="button"
        aria-label={`Increase ${label}`}
        onClick={() => onChange(round((value ?? 0) + step || step))}
      >
        +{step === 1 ? '' : step}
      </button>
    </div>
  );
}
