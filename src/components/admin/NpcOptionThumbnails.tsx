import type { CustomNpcDefinition } from '../../../packages/contracts/src/index';

type Palette = CustomNpcDefinition['palette'];

export function NpcHairThumbnail({
  hairStyle,
  palette,
}: {
  readonly hairStyle: Palette['hairStyle'];
  readonly palette: Palette;
}) {
  return (
    <svg viewBox="0 0 64 64" className="h-14 w-14 select-none" aria-hidden="true">
      {/* Shoulders */}
      <path d="M16 62 L20 48 L44 48 L48 62 Z" fill={palette.tunicHex} />
      <rect x="28" y="42" width="8" height="8" rx="2" fill={palette.skinHex} />
      {/* Low Poly Head */}
      <rect x="20" y="18" width="24" height="26" rx="5" fill={palette.skinHex} />
      {/* Eyes */}
      <rect x="25" y="29" width="3.5" height="3.5" rx="1" fill="#1e293b" />
      <rect x="35.5" y="29" width="3.5" height="3.5" rx="1" fill="#1e293b" />
      {/* Hair styles */}
      {hairStyle === 'bun' ? (
        <>
          <circle cx="32" cy="11" r="6" fill={palette.hairHex} />
          <path
            d="M19 26 Q20 14 32 14 Q44 14 45 26 L43 22 L21 22 Z"
            fill={palette.hairHex}
          />
        </>
      ) : null}
      {hairStyle === 'bob' ? (
        <>
          <path
            d="M17 36 L18 19 Q20 12 32 12 Q44 12 46 19 L47 36 L43 35 L43 22 L21 22 L21 35 Z"
            fill={palette.hairHex}
          />
        </>
      ) : null}
      {hairStyle === 'short_silver_crop' ? (
        <path
          d="M19 25 L20 16 L32 13 L44 16 L45 25 L42 21 L22 21 Z"
          fill={palette.hairHex}
        />
      ) : null}
      {hairStyle === 'braid' ? (
        <>
          <path
            d="M19 26 Q20 13 32 13 Q44 13 45 26 L43 21 L21 21 Z"
            fill={palette.hairHex}
          />
          <rect x="42" y="26" width="5" height="22" rx="2.5" fill={palette.hairHex} />
          <circle cx="44.5" cy="48" r="2.2" fill={palette.trimHex} />
        </>
      ) : null}
      {hairStyle === 'spiky' ? (
        <polygon
          points="18,24 21,12 27,16 32,9 37,16 43,12 46,24 42,21 22,21"
          fill={palette.hairHex}
        />
      ) : null}
    </svg>
  );
}

export function NpcOutfitThumbnail({
  outfitStyle,
  palette,
}: {
  readonly outfitStyle: Palette['outfitStyle'];
  readonly palette: Palette;
}) {
  return (
    <svg viewBox="0 0 64 64" className="h-14 w-14 select-none" aria-hidden="true">
      {/* Head reference */}
      <circle cx="32" cy="14" r="7" fill={palette.skinHex} />
      {/* Base torso */}
      <path d="M18 24 L46 24 L48 56 L16 56 Z" fill={palette.tunicHex} />
      {/* Sleeves */}
      <path d="M18 24 L10 40 L16 42 L21 30 Z" fill={palette.tunicHex} />
      <path d="M46 24 L54 40 L48 42 L43 30 Z" fill={palette.tunicHex} />
      {outfitStyle === 'artisan_tunic' ? (
        <>
          <path d="M24 24 L32 34 L40 24 Z" fill={palette.accentHex} />
          <rect x="17" y="42" width="30" height="4" fill={palette.trimHex} />
        </>
      ) : null}
      {outfitStyle === 'cardigan_blouse' ? (
        <>
          <rect x="27" y="24" width="10" height="32" fill={palette.accentHex} />
          <rect x="26" y="24" width="2" height="32" fill={palette.trimHex} />
          <rect x="36" y="24" width="2" height="32" fill={palette.trimHex} />
        </>
      ) : null}
      {outfitStyle === 'coat' ? (
        <>
          <polygon
            points="22,24 32,36 42,24 39,24 32,31 25,24"
            fill={palette.accentHex}
          />
          <rect x="31" y="34" width="2" height="22" fill={palette.trimHex} />
          <rect x="16" y="44" width="32" height="3.5" fill={palette.bootHex} />
        </>
      ) : null}
      {outfitStyle === 'vest' ? (
        <>
          <path d="M18 24 L10 40 L16 42 L21 30 Z" fill={palette.accentHex} />
          <path d="M46 24 L54 40 L48 42 L43 30 Z" fill={palette.accentHex} />
          <rect
            x="29"
            y="24"
            width="6"
            height="32"
            fill={palette.trimHex}
            opacity="0.7"
          />
        </>
      ) : null}
    </svg>
  );
}

export function NpcEyewearThumbnail({
  eyewear,
  palette,
}: {
  readonly eyewear: Palette['eyewear'];
  readonly palette: Palette;
}) {
  return (
    <svg viewBox="0 0 64 64" className="h-12 w-12 select-none" aria-hidden="true">
      <rect x="18" y="16" width="28" height="30" rx="6" fill={palette.skinHex} />
      <circle cx="26" cy="30" r="2.2" fill="#1e293b" />
      <circle cx="38" cy="30" r="2.2" fill="#1e293b" />
      {eyewear === 'half_rim_glasses' ? (
        <g stroke="#1e293b" strokeWidth="2.2" fill="none">
          <path d="M20 27 H31 M33 27 H44 M31 28 H33" />
          <rect
            x="21"
            y="27"
            width="9"
            height="6"
            rx="1.5"
            fill="#bae6fd"
            fillOpacity="0.35"
            strokeWidth="1.2"
          />
          <rect
            x="34"
            y="27"
            width="9"
            height="6"
            rx="1.5"
            fill="#bae6fd"
            fillOpacity="0.35"
            strokeWidth="1.2"
          />
        </g>
      ) : null}
      {eyewear === 'round_glasses' ? (
        <g stroke="#d4a64a" strokeWidth="2" fill="#bae6fd" fillOpacity="0.32">
          <circle cx="26" cy="30" r="5.5" />
          <circle cx="38" cy="30" r="5.5" />
          <line x1="31.5" y1="30" x2="32.5" y2="30" />
        </g>
      ) : null}
    </svg>
  );
}

export function NpcPropThumbnail({
  propKind,
  palette,
}: {
  readonly propKind: Palette['propKind'];
  readonly palette: Palette;
}) {
  return (
    <svg viewBox="0 0 64 64" className="h-12 w-12 select-none" aria-hidden="true">
      {propKind === 'none' ? (
        <circle
          cx="32"
          cy="32"
          r="14"
          fill="none"
          stroke="#64748b"
          strokeWidth="2.5"
          strokeDasharray="4 4"
        />
      ) : null}
      {propKind === 'lantern_charm' ? (
        <g>
          <path
            d="M26 16 Q32 10 38 16"
            fill="none"
            stroke={palette.trimHex}
            strokeWidth="2.5"
          />
          <rect x="23" y="16" width="18" height="4" rx="1" fill={palette.bootHex} />
          <rect
            x="25"
            y="20"
            width="14"
            height="22"
            rx="2"
            fill="#7dd3fc"
            stroke={palette.trimHex}
            strokeWidth="2"
          />
          <rect x="23" y="42" width="18" height="5" rx="1.5" fill={palette.bootHex} />
        </g>
      ) : null}
      {propKind === 'archivist_tablet' ? (
        <g>
          <rect
            x="18"
            y="14"
            width="28"
            height="36"
            rx="4"
            fill="#334155"
            stroke={palette.trimHex}
            strokeWidth="2.2"
          />
          <rect
            x="22"
            y="20"
            width="20"
            height="22"
            rx="2"
            fill="#38bdf8"
            opacity="0.65"
          />
          <line x1="25" y1="26" x2="39" y2="26" stroke="#f8fafc" strokeWidth="2" />
          <line x1="25" y1="32" x2="36" y2="32" stroke="#f8fafc" strokeWidth="2" />
        </g>
      ) : null}
    </svg>
  );
}
