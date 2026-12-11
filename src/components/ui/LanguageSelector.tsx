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

export function LocaleFlagIcon({
  code,
  size = 20,
}: {
  readonly code: LocaleCode;
  readonly size?: number;
}) {
  const clipId = `flag-clip-${code}-${size}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="shrink-0 rounded-full ring-1 ring-white/25"
    >
      <defs>
        <clipPath id={clipId}>
          <circle cx="12" cy="12" r="11.2" />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clipId})`}>
        {code === 'es' ? (
          <>
            <rect x="0" y="0" width="24" height="6" fill="#c62828" />
            <rect x="0" y="6" width="24" height="12" fill="#f6c431" />
            <rect x="0" y="18" width="24" height="6" fill="#c62828" />
            <rect
              x="6.5"
              y="9.2"
              width="3.2"
              height="5.4"
              rx="1"
              fill="#b71c1c"
              opacity="0.82"
            />
          </>
        ) : null}

        {code === 'en' ? (
          <>
            <rect x="0" y="0" width="24" height="24" fill="#1a3b82" />
            <path d="M0 0 L24 24 M24 0 L0 24" stroke="#ffffff" strokeWidth="4.2" />
            <path d="M0 0 L24 24 M24 0 L0 24" stroke="#d32f2f" strokeWidth="1.9" />
            <path d="M12 0 V24 M0 12 H24" stroke="#ffffff" strokeWidth="6.2" />
            <path d="M12 0 V24 M0 12 H24" stroke="#d32f2f" strokeWidth="3.2" />
          </>
        ) : null}

        {code === 'pt-BR' ? (
          <>
            <rect x="0" y="0" width="24" height="24" fill="#1e8e49" />
            <polygon points="12,3.5 21,12 12,20.5 3,12" fill="#f7d12e" />
            <circle cx="12" cy="12" r="4.3" fill="#1d4496" />
            <path
              d="M8.3 11.4 Q12 10.2 15.8 12.6"
              fill="none"
              stroke="#ffffff"
              strokeWidth="1.15"
            />
          </>
        ) : null}

        {code === 'ja' ? (
          <>
            <rect x="0" y="0" width="24" height="24" fill="#f8fafc" />
            <circle cx="12" cy="12" r="5.4" fill="#cf2338" />
          </>
        ) : null}

        {code === 'hi' ? (
          <>
            <rect x="0" y="0" width="24" height="8" fill="#f28c28" />
            <rect x="0" y="8" width="24" height="8" fill="#f8fafc" />
            <rect x="0" y="16" width="24" height="8" fill="#1f8a4c" />
            <circle
              cx="12"
              cy="12"
              r="2.7"
              fill="none"
              stroke="#1b3f8b"
              strokeWidth="1.2"
            />
            <circle cx="12" cy="12" r="0.9" fill="#1b3f8b" />
          </>
        ) : null}
      </g>
    </svg>
  );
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
        className="flex flex-wrap items-center gap-2"
      >
        {SUPPORTED_LOCALES.map((item) => {
          const isSelected = item.code === locale;
          return (
            <button
              key={item.code}
              type="button"
              lang={item.bcp47}
              aria-pressed={isSelected}
              data-testid={`lang-option-${item.code}`}
              onClick={() => onChange(item.code)}
              className={`settings-pill min-h-[42px] px-3.5 py-2 text-xs sm:text-sm font-semibold inline-flex items-center gap-2.5 whitespace-nowrap cursor-pointer ${
                isSelected ? 'settings-pill-active' : ''
              }`}
            >
              <LocaleFlagIcon code={item.code} size={20} />
              <span>{item.nativeName}</span>
              <span
                className={`text-[10.5px] font-bold tracking-wider uppercase ${
                  isSelected ? 'text-[var(--settings-accent-sky)]' : 'opacity-60'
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
            className={`btn-tactile segmented-item min-h-[34px] px-2.5 py-1 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
              isSelected ? 'segmented-item-active' : 'segmented-item-idle'
            }`}
          >
            <LocaleFlagIcon code={item.code} size={15} />
            <span>{item.shortCode}</span>
          </button>
        );
      })}
    </div>
  );
}
