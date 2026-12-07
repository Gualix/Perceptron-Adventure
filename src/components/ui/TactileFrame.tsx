import type { ReactNode } from 'react';
import { SEVEN_DOMAINS_EMBLEM } from '../../content/prototypeData';

interface ParchmentPanelProps {
  readonly children: ReactNode;
  readonly className?: string;
  readonly frame?: 'wood' | 'stone' | 'gold';
}

export function ParchmentPanel({
  children,
  className = '',
  frame = 'wood',
}: ParchmentPanelProps) {
  const surfaceClass = frame === 'gold' ? 'glass-panel glass-panel-gold' : 'glass-panel';
  return <div className={`${surfaceClass} relative ${className}`}>{children}</div>;
}

interface TactileButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  readonly variant?: 'primary' | 'wood' | 'stone' | 'parchment';
  readonly children: ReactNode;
}

export function TactileButton({
  variant = 'wood',
  className = '',
  children,
  type = 'button',
  ...props
}: TactileButtonProps) {
  const variantStyles: Record<NonNullable<TactileButtonProps['variant']>, string> = {
    primary: 'btn-lime-cta font-bold tracking-wide',
    wood: 'btn-neu-wood font-semibold',
    stone: 'btn-neu-stone font-semibold',
    parchment: 'btn-neu-parchment font-semibold',
  };

  return (
    <button
      type={type}
      className={`btn-tactile inline-flex items-center justify-center gap-2.5 px-5 py-2.5 min-h-[44px] tracking-wide cursor-pointer whitespace-nowrap ${variantStyles[variant]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

interface StoneHeaderProps {
  readonly title: string;
  readonly subtitle?: string;
  readonly kicker?: string;
}

export function StoneHeader({ title, subtitle, kicker }: StoneHeaderProps) {
  return (
    <div className="glass-panel glass-panel-gold px-6 py-4 sm:px-7 sm:py-5">
      {kicker ? (
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--accent-gold)]">
          {kicker}
        </p>
      ) : null}
      <h1
        className={`${kicker ? 'mt-1' : ''} font-display text-2xl sm:text-3xl font-bold tracking-wide text-[var(--ink-primary)] text-balance`}
      >
        {title}
      </h1>
      {subtitle ? (
        <p className="mt-1 text-sm text-[var(--ink-secondary)] leading-relaxed">
          {subtitle}
        </p>
      ) : null}
    </div>
  );
}

export function RedRaizEmblem({
  size = 54,
  className = '',
}: {
  readonly size?: number;
  readonly className?: string;
}) {
  const cx = 50;
  const cy = 50;
  const ringRadius = 34;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      aria-hidden="true"
      className={className}
    >
      {/* Faceted outer deep-navy octagon with discreet brushed gold trim */}
      <polygon
        points="32,6 68,6 94,32 94,68 68,94 32,94 6,68 6,32"
        fill="#142332"
        stroke="#d4b262"
        strokeWidth="2.6"
      />
      <polygon
        points="36,14 64,14 86,36 86,64 64,86 36,86 14,64 14,36"
        fill="none"
        stroke="#7cb3de"
        strokeOpacity="0.34"
        strokeWidth="1.4"
      />
      {/* Connecting spokes to NEXO center */}
      {SEVEN_DOMAINS_EMBLEM.map((domain, index) => {
        const angle = -Math.PI / 2 + (index * Math.PI * 2) / 7;
        const nx = cx + Math.cos(angle) * ringRadius;
        const ny = cy + Math.sin(angle) * ringRadius;
        return (
          <g key={domain.id}>
            <line
              x1={cx}
              y1={cy}
              x2={nx}
              y2={ny}
              stroke="#d4b262"
              strokeWidth="1.5"
              opacity="0.64"
            />
            <polygon
              points={`${nx},${ny - 6.5} ${nx + 6.5},${ny} ${nx},${ny + 6.5} ${nx - 6.5},${ny}`}
              fill={domain.colorHex}
              stroke="#0f1c29"
              strokeWidth="1.4"
            />
          </g>
        );
      })}
      {/* Center faceted crystal core */}
      <polygon
        points="50,39 61,50 50,61 39,50"
        fill="#4ab5aa"
        stroke="#e5edf4"
        strokeWidth="1.8"
      />
      <polygon points="50,44 56,50 50,56 44,50" fill="#e5edf4" />
    </svg>
  );
}

interface TitleLockupProps {
  readonly title: string;
  readonly subtitle: string;
  readonly kicker?: string;
  readonly compact?: boolean;
}

export function TitleLockup({
  title,
  subtitle,
  kicker,
  compact = false,
}: TitleLockupProps) {
  return (
    <div className="flex items-center gap-4">
      <RedRaizEmblem
        size={compact ? 52 : 68}
        className="shrink-0 drop-shadow-[0_2px_4px_rgba(6,14,24,0.24)]"
      />
      <div className="min-w-0">
        {kicker ? (
          <p
            className="text-[11px] font-bold uppercase tracking-[0.16em]"
            style={{
              color: 'var(--hero-kicker-ink)',
              textShadow: 'var(--hero-kicker-shadow)',
            }}
          >
            {kicker}
          </p>
        ) : null}
        <div
          className={`font-display font-extrabold tracking-[0.11em] leading-none ${
            compact ? 'text-2xl sm:text-3xl' : 'text-4xl sm:text-5xl lg:text-6xl'
          }`}
          style={{
            color: 'var(--hero-title-ink)',
            textShadow: 'var(--hero-shadow)',
          }}
        >
          {title}
        </div>
        <div
          className={`mt-1 font-semibold tracking-wide ${
            compact ? 'text-xs sm:text-sm' : 'text-sm sm:text-lg'
          }`}
          style={{
            color: 'var(--hero-subtitle-ink)',
            textShadow: 'var(--hero-kicker-shadow)',
          }}
        >
          {subtitle}
        </div>
      </div>
    </div>
  );
}
