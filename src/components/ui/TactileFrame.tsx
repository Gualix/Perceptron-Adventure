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
  const ringRadius = 29;
  const outerNodes = SEVEN_DOMAINS_EMBLEM.slice(0, 6);

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <linearGradient id="redRaizGoldFrame" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#fbe39c" />
          <stop offset="52%" stopColor="#e5b95b" />
          <stop offset="100%" stopColor="#c78e34" />
        </linearGradient>
        <radialGradient id="redRaizCoreGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#8ef8ff" stopOpacity="0.9" />
          <stop offset="55%" stopColor="#28b8e6" stopOpacity="0.32" />
          <stop offset="100%" stopColor="#28b8e6" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Crisp golden hexagonal medallion matching reference artwork */}
      <polygon
        points="50,5 89,27.5 89,72.5 50,95 11,72.5 11,27.5"
        fill="#0c1b33"
        stroke="url(#redRaizGoldFrame)"
        strokeWidth="3.6"
        strokeLinejoin="round"
      />
      <polygon
        points="50,12 83,31 83,69 50,88 17,69 17,31"
        fill="none"
        stroke="#f3d485"
        strokeOpacity="0.28"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />

      {/* Soft cyan center aura */}
      <circle cx={cx} cy={cy} r="22" fill="url(#redRaizCoreGlow)" />

      {/* Outer perimeter ring connecting the 6 outer domain nodes */}
      {outerNodes.map((domain, index) => {
        const angle = -Math.PI / 2 + (index * Math.PI * 2) / 6;
        const nextAngle = -Math.PI / 2 + (((index + 1) % 6) * Math.PI * 2) / 6;
        const x1 = cx + Math.cos(angle) * ringRadius;
        const y1 = cy + Math.sin(angle) * ringRadius;
        const x2 = cx + Math.cos(nextAngle) * ringRadius;
        const y2 = cy + Math.sin(nextAngle) * ringRadius;
        return (
          <line
            key={`${domain.id}-ring`}
            x1={x1}
            y1={y1}
            x2={x2}
            y2={y2}
            stroke={domain.colorHex}
            strokeOpacity="0.45"
            strokeWidth="1.2"
          />
        );
      })}

      {/* Neural spokes & vibrant domain nodes converging on the 7th center crystal */}
      {outerNodes.map((domain, index) => {
        const angle = -Math.PI / 2 + (index * Math.PI * 2) / 6;
        const nx = cx + Math.cos(angle) * ringRadius;
        const ny = cy + Math.sin(angle) * ringRadius;
        return (
          <g key={domain.id}>
            <line
              x1={cx}
              y1={cy}
              x2={nx}
              y2={ny}
              stroke={domain.colorHex}
              strokeWidth="1.6"
              strokeOpacity="0.82"
            />
            <circle
              cx={nx}
              cy={ny}
              r="5.2"
              fill={domain.colorHex}
              stroke="#0a1629"
              strokeWidth="1.4"
            />
            <circle
              cx={nx - 1.2}
              cy={ny - 1.2}
              r="1.6"
              fill="#ffffff"
              fillOpacity="0.72"
            />
          </g>
        );
      })}

      {/* 7th Domain: Faceted cyan center crystal core */}
      <polygon
        points="50,35 62,50 50,65 38,50"
        fill="#39d2f5"
        stroke="#e8fcff"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <polygon points="50,35 58,50 50,50 42,50" fill="#a8f7ff" />
      <polygon points="50,42 56,50 50,58 44,50" fill="#ffffff" fillOpacity="0.88" />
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
