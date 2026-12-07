import { Globe } from 'lucide-react';
import type { LocaleCode } from '../../core/i18n';
import { SUPPORTED_LOCALES } from '../../core/i18n';

interface LanguageSelectorProps {
  readonly locale: LocaleCode;
  readonly onChange: (locale: LocaleCode) => void;
  readonly label: string;
  readonly ariaLabel: string;
  readonly variant?: 'compact' | 'full';
}

export function LanguageSelector({
  locale,
  onChange,
  label,
  ariaLabel,
  variant = 'full',
}: LanguageSelectorProps) {
  if (variant === 'full') {
    return (
      <div
        role="group"
        aria-label={ariaLabel}
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5"
      >
        {SUPPORTED_LOCALES.map((item) => {
          const isSelected = item.code === locale;
          return (
            <button
              key={item.code}
              type="button"
              lang={item.bcp47}
              aria-pressed={isSelected}
              onClick={() => onChange(item.code)}
              className={`btn-tactile min-h-[46px] px-4 py-2.5 text-sm font-semibold inline-flex items-center justify-between gap-3 whitespace-nowrap cursor-pointer ${
                isSelected ? 'pill-option pill-option-active' : 'pill-option'
              }`}
            >
              <span className="inline-flex items-center gap-2.5">
                <span
                  aria-hidden="true"
                  className={`h-2.5 w-2.5 rounded-full shrink-0 border ${
                    isSelected
                      ? 'bg-[var(--accent-gold)] border-[var(--pill-active-border)]'
                      : 'bg-[var(--panel-inset)] border-[var(--panel-border-strong)]'
                  }`}
                />
                <span>{item.nativeName}</span>
              </span>
              <span
                className={`text-xs font-bold tracking-wider shrink-0 ${
                  isSelected ? 'text-[var(--accent-gold)]' : 'text-[var(--ink-muted)]'
                }`}
              >
                {item.shortCode}
              </span>
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className="glass-panel glass-panel-solid inline-flex flex-wrap items-center gap-1 px-2.5 py-1.5"
    >
      <span className="inline-flex items-center gap-1.5 px-1.5 text-xs font-semibold text-[var(--ink-muted)] whitespace-nowrap">
        <Globe className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span className="sr-only sm:not-sr-only">{label}</span>
      </span>
      {SUPPORTED_LOCALES.map((item) => {
        const isSelected = item.code === locale;
        return (
          <button
            key={item.code}
            type="button"
            lang={item.bcp47}
            aria-pressed={isSelected}
            aria-label={`${item.nativeName} (${item.shortCode})`}
            onClick={() => onChange(item.code)}
            className={`btn-tactile segmented-item min-h-[34px] px-2.5 py-1 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer ${
              isSelected ? 'segmented-item-active' : 'segmented-item-idle'
            }`}
          >
            {item.shortCode}
          </button>
        );
      })}
    </div>
  );
}
