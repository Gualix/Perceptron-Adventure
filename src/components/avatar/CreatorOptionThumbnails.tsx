import type {
  AccessoryId,
  BackGearId,
  EyebrowStyleId,
  FacialFeatureId,
  FootwearId,
  HairstyleId,
  MaterialFinishId,
  OutfitId,
  OutfitPatternId,
  ResolvedAccessoryPalette,
} from '../../content/avatarCatalog';

function LowPolyHairBackLayer({
  id,
  hairHex,
  shadeHex,
}: {
  readonly id: HairstyleId;
  readonly hairHex: string;
  readonly shadeHex: string;
}) {
  switch (id) {
    case 'mito-spiky':
      return (
        <g>
          <polygon points="18,38 22,22 58,22 62,38 56,44 24,44" fill={shadeHex} />
          <polygon points="15,28 24,18 28,28" fill={shadeHex} />
          <polygon points="65,28 56,18 52,28" fill={shadeHex} />
        </g>
      );
    case 'short-curly':
      return (
        <g>
          <polygon
            points="16,35 19,21 29,15 51,15 61,21 64,35 58,43 22,43"
            fill={shadeHex}
          />
        </g>
      );
    case 'wavy-shoulder':
      return (
        <g>
          {/* Flowing shoulder-length rear waves behind neck & ears */}
          <polygon
            points="14,66 17,44 16,26 25,13 55,13 64,26 63,44 66,66 54,68 48,60 32,60 26,68"
            fill={shadeHex}
          />
          <polygon points="14,66 19,48 25,52 24,67" fill={hairHex} opacity="0.65" />
          <polygon points="66,66 61,48 55,52 56,67" fill={hairHex} opacity="0.55" />
        </g>
      );
    case 'braided-crown':
      return (
        <g>
          <polygon points="20,42 22,22 58,22 60,42 54,48 26,48" fill={shadeHex} />
        </g>
      );
    case 'cropped-fade':
      return (
        <g>
          <polygon points="22,38 24,20 56,20 58,38 55,42 25,42" fill={shadeHex} />
        </g>
      );
    case 'high-ponytail':
      return (
        <g>
          {/* High arched ponytail cascading cleanly behind the right side */}
          <polygon
            points="44,11 58,10 68,22 69,46 61,56 54,49 57,30 48,20"
            fill={shadeHex}
          />
          <polygon
            points="48,14 58,15 64,26 64,43 58,48 58,28"
            fill={hairHex}
            opacity="0.72"
          />
          {/* Gold ribbon tie */}
          <polygon points="45,10 53,12 51,18 43,16" fill="#e6b84c" />
        </g>
      );
    case 'side-part-bob':
      return (
        <g>
          {/* Sleek chin-length angled bob behind jaw */}
          <polygon
            points="17,55 18,26 26,13 54,13 62,26 63,55 54,58 26,58"
            fill={shadeHex}
          />
          <polygon points="17,55 21,36 26,38 25,57" fill={hairHex} opacity="0.55" />
          <polygon points="63,55 59,36 54,38 55,57" fill={hairHex} opacity="0.45" />
        </g>
      );
    case 'twin-buns':
      return (
        <g>
          {/* Left & right high faceted buns with golden ties */}
          <polygon points="10,21 17,11 26,14 26,25 17,28 11,25" fill={hairHex} />
          <polygon
            points="11,25 17,28 26,25 22,19 13,20"
            fill={shadeHex}
            opacity="0.45"
          />
          <polygon points="70,21 63,11 54,14 54,25 63,28 69,25" fill={hairHex} />
          <polygon
            points="69,25 63,28 54,25 58,19 67,20"
            fill={shadeHex}
            opacity="0.55"
          />
          <rect x="20" y="21" width="6" height="4" rx="1.5" fill="#e6b84c" />
          <rect x="54" y="21" width="6" height="4" rx="1.5" fill="#e6b84c" />
          <polygon points="21,40 23,20 57,20 59,40 54,44 26,44" fill={shadeHex} />
        </g>
      );
    case 'layered-wolf':
      return (
        <g>
          {/* Feathered flared wolf-cut nape & mullet layers strictly BEHIND neck & jaw */}
          <polygon
            points="11,62 18,46 15,34 22,16 58,16 65,34 62,46 69,62 56,64 51,58 29,58 24,64"
            fill={shadeHex}
          />
          {/* Subtle flared outer feather tips */}
          <polygon points="11,62 17,48 24,54 20,63" fill={hairHex} opacity="0.65" />
          <polygon points="69,62 63,48 56,54 60,63" fill={hairHex} opacity="0.55" />
        </g>
      );
    case 'twin-braids':
      return (
        <g>
          {/* Back cap + twin woven side braids behind shoulders */}
          <polygon points="20,42 23,18 57,18 60,42" fill={shadeHex} />
          {/* Left braid */}
          <polygon points="16,38 24,38 22,68 15,66" fill={shadeHex} />
          <polygon points="16,42 23,40 23,46 16,48" fill={hairHex} />
          <polygon points="16,50 23,48 22,54 15,56" fill={hairHex} />
          <polygon points="15,58 22,56 21,62 15,63" fill={hairHex} opacity="0.85" />
          <rect x="15.5" y="61.5" width="6.5" height="3" rx="1" fill="#e6b84c" />
          {/* Right braid */}
          <polygon points="56,38 64,38 65,66 58,68" fill={shadeHex} />
          <polygon points="57,40 64,42 64,48 57,46" fill={hairHex} />
          <polygon points="57,48 64,50 65,56 58,54" fill={hairHex} />
          <polygon points="58,56 65,58 65,63 59,62" fill={hairHex} opacity="0.85" />
          <rect x="58" y="61.5" width="6.5" height="3" rx="1" fill="#e6b84c" />
        </g>
      );
    case 'curtain-bangs':
      return (
        <g>
          <polygon points="18,45 21,18 59,18 62,45 55,49 25,49" fill={shadeHex} />
        </g>
      );
    case 'explorer-locs':
      return (
        <g>
          {/* Bundled shoulder-length locs behind jaw & shoulders */}
          <rect x="13" y="28" width="6.5" height="37" rx="3" fill={shadeHex} />
          <rect x="19" y="25" width="6.5" height="36" rx="3" fill={hairHex} />
          <rect x="60.5" y="28" width="6.5" height="37" rx="3" fill={shadeHex} />
          <rect x="54.5" y="25" width="6.5" height="36" rx="3" fill={hairHex} />
          {/* Golden loc bead cuffs */}
          <rect x="13" y="49" width="6.5" height="3.5" rx="1" fill="#e6b84c" />
          <rect x="19" y="53" width="6.5" height="3.2" rx="1" fill="#e6b84c" />
          <rect x="60.5" y="49" width="6.5" height="3.5" rx="1" fill="#e6b84c" />
          <rect x="54.5" y="53" width="6.5" height="3.2" rx="1" fill="#e6b84c" />
        </g>
      );
    case 'half-up-braid':
      return (
        <g>
          {/* Loose lower shoulder hair flowing cleanly behind shoulders */}
          <polygon
            points="16,64 19,30 61,30 64,64 53,66 49,58 31,58 27,66"
            fill={shadeHex}
          />
          <polygon points="16,64 21,42 26,44 25,65" fill={hairHex} opacity="0.52" />
          <polygon points="64,64 59,42 54,44 55,65" fill={hairHex} opacity="0.44" />
        </g>
      );
    case 'windswept-waves':
      return (
        <g>
          {/* Dramatic wind-swept trailing waves flowing right behind head */}
          <polygon
            points="22,38 24,14 55,12 71,22 68,36 72,49 58,52 54,38"
            fill={shadeHex}
          />
          <polygon points="54,22 69,24 66,35 55,34" fill={hairHex} opacity="0.7" />
          <polygon points="55,37 70,39 66,49 56,47" fill={hairHex} opacity="0.55" />
        </g>
      );
    case 'sculpted-pompadour':
      return (
        <g>
          <polygon points="21,36 22,12 44,8 61,16 59,36" fill={shadeHex} />
          <polygon points="24,18 42,10 58,18 54,28 26,28" fill={hairHex} opacity="0.6" />
        </g>
      );
    case 'messy-curly-bun':
      return (
        <g>
          <circle cx="40" cy="11" r="10" fill={shadeHex} />
          <circle cx="33" cy="13" r="6" fill={hairHex} opacity="0.72" />
          <circle cx="47" cy="13" r="6" fill={hairHex} opacity="0.62" />
          <polygon points="18,46 21,22 59,22 62,46 56,50 24,50" fill={shadeHex} />
        </g>
      );
    case 'wavy-low-bun':
      return (
        <g>
          <circle cx="40" cy="52" r="10" fill={shadeHex} />
          <polygon points="17,44 20,16 60,16 63,44 55,50 25,50" fill={shadeHex} />
          <polygon points="20,24 26,46 18,48" fill={hairHex} opacity="0.6" />
          <polygon points="60,24 54,46 62,48" fill={hairHex} opacity="0.52" />
        </g>
      );
  }
}

function LowPolyHairFrontLayer({
  id,
  hairHex,
  shadeHex,
}: {
  readonly id: HairstyleId;
  readonly hairHex: string;
  readonly shadeHex: string;
}) {
  switch (id) {
    case 'mito-spiky':
      return (
        <g>
          {/* Sculpted beveled adventurer crest — organic facets, zero sharp needles */}
          <polygon
            points="19,34 20,21 28,13 38,10 50,12 59,19 61,34 55,33 53,27 46,31 39,26 32,31 26,27 24,33"
            fill={hairHex}
          />
          <polygon
            points="26,21 38,13 51,16 56,24 46,27 38,23 30,27"
            fill={shadeHex}
            opacity="0.34"
          />
          <polygon points="29,19 39,12 48,16 42,22 33,21" fill="#ffffff" opacity="0.16" />
        </g>
      );
    case 'short-curly':
      return (
        <g>
          {/* Layered faceted curly puffs framing crown & temples */}
          <polygon points="18,32 20,20 29,15 35,23 28,31" fill={hairHex} />
          <polygon points="28,22 36,11 46,11 52,22 45,29 35,29" fill={hairHex} />
          <polygon points="45,23 51,15 60,20 62,32 52,31" fill={hairHex} />
          <polygon
            points="22,29 30,23 40,28 50,23 58,29 55,33 48,30 40,33 32,30 25,33"
            fill={shadeHex}
            opacity="0.42"
          />
          <polygon points="34,16 40,12 46,16 43,21 37,21" fill="#ffffff" opacity="0.16" />
        </g>
      );
    case 'wavy-shoulder':
      return (
        <g>
          {/* Soft parted crown + gentle cheek-framing waves */}
          <polygon
            points="18,46 19,24 27,13 40,11 53,13 61,24 62,46 56,43 55,29 45,24 40,21 35,24 25,29 24,43"
            fill={hairHex}
          />
          <polygon
            points="25,23 40,14 55,23 52,28 40,20 28,28"
            fill={shadeHex}
            opacity="0.32"
          />
        </g>
      );
    case 'braided-crown':
      return (
        <g>
          {/* Distinct woven halo crown braid across forehead */}
          <polygon points="21,32 23,18 40,14 57,18 59,32 54,29 26,29" fill={hairHex} />
          {/* Woven crown braid links */}
          <polygon points="20,26 26,18 32,20 27,28" fill={shadeHex} />
          <polygon
            points="28,20 35,14 42,17 35,23"
            fill={hairHex}
            stroke={shadeHex}
            strokeWidth="1"
          />
          <polygon points="38,16 45,14 52,20 45,23" fill={shadeHex} />
          <polygon
            points="48,20 54,18 60,26 53,28"
            fill={hairHex}
            stroke={shadeHex}
            strokeWidth="1"
          />
          {/* Golden pin accent */}
          <circle cx="51" cy="21" r="2.6" fill="#e6b84c" />
          {/* Delicate temple wisps */}
          <polygon points="21,31 25,30 23,41 19,38" fill={hairHex} />
          <polygon points="59,31 55,30 57,41 61,38" fill={hairHex} />
        </g>
      );
    case 'cropped-fade':
      return (
        <g>
          {/* Short faded temple taper + crisp flat-topped cropped deck */}
          <polygon points="22,34 23,24 27,25 26,34" fill={shadeHex} opacity="0.55" />
          <polygon points="58,34 57,24 53,25 54,34" fill={shadeHex} opacity="0.55" />
          <polygon points="24,27 25,16 40,13 55,16 56,27 52,26 28,26" fill={hairHex} />
          <polygon points="27,19 40,15 53,19 51,24 29,24" fill="#ffffff" opacity="0.14" />
        </g>
      );
    case 'high-ponytail':
      return (
        <g>
          {/* Neat pulled-back crown hairline */}
          <polygon
            points="21,34 23,18 40,13 57,18 59,34 54,29 40,26 26,29"
            fill={hairHex}
          />
          <polygon
            points="27,20 40,15 53,20 49,25 31,25"
            fill={shadeHex}
            opacity="0.28"
          />
        </g>
      );
    case 'side-part-bob':
      return (
        <g>
          {/* Asymmetric 70/30 swept bob crown + cheek tuck */}
          <polygon
            points="19,44 20,23 27,13 42,12 55,15 61,25 60,44 55,42 54,29 36,24 26,32 25,42"
            fill={hairHex}
          />
          {/* Deep side-part sweep */}
          <polygon
            points="24,28 32,16 55,21 53,28 35,24"
            fill={shadeHex}
            opacity="0.34"
          />
        </g>
      );
    case 'twin-buns':
      return (
        <g>
          {/* Center-parted neat fringe framing brow */}
          <polygon
            points="21,34 23,18 40,15 57,18 59,34 54,29 41,25 39,25 26,29"
            fill={hairHex}
          />
          <line x1="40" y1="15" x2="40" y2="25" stroke={shadeHex} strokeWidth="1.6" />
        </g>
      );
    case 'layered-wolf':
      return (
        <g>
          {/* Choppy textured crown + wispy cheek-framing bangs — face stays 100% clear */}
          <polygon
            points="18,41 20,22 29,12 40,14 51,12 60,22 62,41 56,39 54,28 47,31 40,25 33,31 26,28 24,39"
            fill={hairHex}
          />
          <polygon
            points="24,23 33,16 40,21 47,16 56,23 52,27 40,23 28,27"
            fill={shadeHex}
            opacity="0.34"
          />
        </g>
      );
    case 'twin-braids':
      return (
        <g>
          {/* Tidy center-parted crown hairline */}
          <polygon
            points="21,35 23,17 40,14 57,17 59,35 54,29 41,25 39,25 26,29"
            fill={hairHex}
          />
          <line x1="40" y1="14" x2="40" y2="25" stroke={shadeHex} strokeWidth="1.6" />
        </g>
      );
    case 'curtain-bangs':
      return (
        <g>
          {/* Voluminous crown + iconic curved 50/50 parted curtain fringes */}
          <polygon points="20,33 23,15 40,12 57,15 60,33 54,28 26,28" fill={hairHex} />
          <polygon points="19,37 22,22 39,14 39,22 28,33 22,39" fill={shadeHex} />
          <polygon points="61,37 58,22 41,14 41,22 52,33 58,39" fill={hairHex} />
          <polygon points="22,34 25,23 38,16 37,22 27,31" fill={hairHex} opacity="0.85" />
        </g>
      );
    case 'explorer-locs':
      return (
        <g>
          {/* Sculpted loc crown ridges */}
          <polygon points="21,31 24,15 40,12 56,15 59,31 53,27 27,27" fill={hairHex} />
          <line x1="30" y1="15" x2="29" y2="27" stroke={shadeHex} strokeWidth="2.2" />
          <line x1="40" y1="13" x2="40" y2="26" stroke={shadeHex} strokeWidth="2.2" />
          <line x1="50" y1="15" x2="51" y2="27" stroke={shadeHex} strokeWidth="2.2" />
        </g>
      );
    case 'half-up-braid':
      return (
        <g>
          {/* Distinct sculpted top-knot bun + golden band + swept hairline */}
          <polygon points="31,14 36,6 44,6 49,14 46,19 34,19" fill={hairHex} />
          <polygon points="36,7 44,7 47,13 38,13" fill="#ffffff" opacity="0.16" />
          <rect x="33" y="16" width="14" height="3.5" rx="1.5" fill="#e6b84c" />
          <polygon
            points="21,34 23,18 40,16 57,18 59,34 54,29 40,26 26,29"
            fill={hairHex}
          />
        </g>
      );
    case 'windswept-waves':
      return (
        <g>
          {/* Dynamic wind-lifted forehead wave sweeping cleanly right */}
          <polygon
            points="19,35 20,20 34,11 54,11 64,20 58,28 45,25 32,27 24,34"
            fill={hairHex}
          />
          <polygon
            points="25,23 41,14 58,19 54,25 31,26"
            fill={shadeHex}
            opacity="0.34"
          />
        </g>
      );
    case 'sculpted-pompadour':
      return (
        <g>
          <polygon
            points="20,33 21,17 34,9 54,10 61,19 58,31 46,24 31,25"
            fill={hairHex}
          />
          <polygon
            points="26,20 42,12 56,17 50,23 30,23"
            fill={shadeHex}
            opacity="0.34"
          />
        </g>
      );
    case 'messy-curly-bun':
      return (
        <g>
          <polygon
            points="20,34 22,19 40,15 58,19 60,34 52,27 40,24 28,27"
            fill={hairHex}
          />
          <polygon points="20,33 24,47 19,50 17,37" fill={hairHex} opacity="0.88" />
          <polygon points="60,33 56,47 61,50 63,37" fill={hairHex} opacity="0.88" />
        </g>
      );
    case 'wavy-low-bun':
      return (
        <g>
          <polygon
            points="18,36 21,17 38,13 58,18 61,35 53,27 36,24 24,31"
            fill={hairHex}
          />
          <polygon points="19,35 23,48 18,49" fill={shadeHex} opacity="0.5" />
          <polygon points="61,34 57,47 62,48" fill={shadeHex} opacity="0.45" />
        </g>
      );
  }
}

export function HairstyleThumbnail({
  id,
  skinHex,
  skinShadeHex,
  hairHex,
  hairShadeHex,
  eyeHex,
}: {
  readonly id: HairstyleId;
  readonly skinHex: string;
  readonly skinShadeHex: string;
  readonly hairHex: string;
  readonly hairShadeHex: string;
  readonly eyeHex: string;
}) {
  return (
    <svg viewBox="0 0 80 80" className="h-full w-full" aria-hidden="true">
      {/* 1. Rear hair volume (strictly BEHIND shoulders, neck, ears & face) */}
      <LowPolyHairBackLayer id={id} hairHex={hairHex} shadeHex={hairShadeHex} />
      {/* 2. Shoulders & neck */}
      <polygon points="21,78 27,62 53,62 59,78" fill="#325882" />
      <polygon points="34,62 40,68 46,62" fill="#234162" />
      <rect x="34" y="55" width="12" height="10" rx="2" fill={skinShadeHex} />
      {/* 3. Ears */}
      <polygon points="21,39 25,38 25,47 21,46" fill={skinShadeHex} />
      <polygon points="59,39 55,38 55,47 59,46" fill={skinShadeHex} />
      {/* 4. Faceted chamfered Low Poly head */}
      <polygon points="24,27 29,23 51,23 56,27 56,51 50,58 30,58 24,51" fill={skinHex} />
      <polygon
        points="47,23 51,23 56,27 56,51 50,58 46,58"
        fill={skinShadeHex}
        opacity="0.28"
      />
      {/* 5. Expressive eyes, brows, nose & gentle mouth */}
      <rect x="29.5" y="38.5" width="6" height="6" rx="1.2" fill="#f6f7f5" />
      <rect x="44.5" y="38.5" width="6" height="6" rx="1.2" fill="#f6f7f5" />
      <rect x="31" y="39.2" width="4" height="5" rx="0.9" fill={eyeHex} />
      <rect x="45" y="39.2" width="4" height="5" rx="0.9" fill={eyeHex} />
      <rect x="32.2" y="40.4" width="2" height="2.8" rx="0.5" fill="#182230" />
      <rect x="46.2" y="40.4" width="2" height="2.8" rx="0.5" fill="#182230" />
      <rect x="33.4" y="39.8" width="1.1" height="1.1" rx="0.3" fill="#ffffff" />
      <rect x="47.4" y="39.8" width="1.1" height="1.1" rx="0.3" fill="#ffffff" />
      <rect x="29" y="35" width="7.5" height="2.4" rx="1" fill={hairShadeHex} />
      <rect x="43.5" y="35" width="7.5" height="2.4" rx="1" fill={hairShadeHex} />
      <polygon points="38.5,44 41.5,44 42,48 38,48" fill={skinShadeHex} />
      <rect x="36" y="51.5" width="8" height="2" rx="1" fill="#8b5542" opacity="0.72" />
      {/* 6. Front hair crown, bangs & temple accents */}
      <LowPolyHairFrontLayer id={id} hairHex={hairHex} shadeHex={hairShadeHex} />
    </svg>
  );
}

export function EyebrowThumbnail({
  id,
  skinHex,
  skinShadeHex,
  hairShadeHex,
  eyeHex,
}: {
  readonly id: EyebrowStyleId;
  readonly skinHex: string;
  readonly skinShadeHex: string;
  readonly hairShadeHex: string;
  readonly eyeHex: string;
}) {
  return (
    <svg viewBox="0 0 96 52" className="h-full w-full" aria-hidden="true">
      <rect x="6" y="4" width="84" height="44" rx="8" fill={skinHex} />
      <polygon points="72,4 90,4 90,48 72,48" fill={skinShadeHex} opacity="0.35" />
      <rect x="23" y="26" width="12" height="12" rx="2" fill="#ffffff" />
      <rect x="61" y="26" width="12" height="12" rx="2" fill="#ffffff" />
      <rect x="26" y="27" width="8" height="10" rx="1.5" fill="#1a222e" />
      <rect x="64" y="27" width="8" height="10" rx="1.5" fill="#1a222e" />
      <rect x="28" y="29" width="3.5" height="4" rx="0.8" fill={eyeHex} />
      <rect x="66" y="29" width="3.5" height="4" rx="0.8" fill={eyeHex} />
      {id === 'classic' ? (
        <>
          <rect x="20" y="17" width="18" height="4.8" rx="1.8" fill={hairShadeHex} />
          <rect x="58" y="17" width="18" height="4.8" rx="1.8" fill={hairShadeHex} />
        </>
      ) : null}
      {id === 'determined' ? (
        <>
          <polygon points="19,14 39,19 38,24 18,19" fill={hairShadeHex} />
          <polygon points="77,14 57,19 58,24 78,19" fill={hairShadeHex} />
        </>
      ) : null}
      {id === 'arched' ? (
        <>
          <path
            d="M19,21 Q29,12 39,19"
            stroke={hairShadeHex}
            strokeWidth="4.6"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M57,19 Q67,12 77,21"
            stroke={hairShadeHex}
            strokeWidth="4.6"
            strokeLinecap="round"
            fill="none"
          />
        </>
      ) : null}
      {id === 'thick' ? (
        <>
          <rect x="18" y="14" width="21" height="7.5" rx="2.4" fill={hairShadeHex} />
          <rect x="57" y="14" width="21" height="7.5" rx="2.4" fill={hairShadeHex} />
        </>
      ) : null}
    </svg>
  );
}

export function FacialFeatureThumbnail({
  id,
  skinHex,
  skinShadeHex,
  hairHex,
  hairShadeHex,
  eyeHex,
}: {
  readonly id: FacialFeatureId;
  readonly skinHex: string;
  readonly skinShadeHex: string;
  readonly hairHex: string;
  readonly hairShadeHex: string;
  readonly eyeHex: string;
}) {
  return (
    <svg viewBox="0 0 80 80" className="h-full w-full" aria-hidden="true">
      <rect x="20" y="20" width="40" height="44" rx="7" fill={skinHex} />
      <polygon points="48,20 60,20 60,64 48,64" fill={skinShadeHex} opacity="0.32" />
      <polygon
        points="18,26 22,16 29,15 38,13 48,13 56,16 62,25 57,29 23,29"
        fill={hairHex}
      />
      <rect x="28" y="34" width="6.5" height="7" rx="1.4" fill="#182230" />
      <rect x="45.5" y="34" width="6.5" height="7" rx="1.4" fill="#182230" />
      <rect x="29.5" y="35.5" width="2.8" height="3" rx="0.6" fill={eyeHex} />
      <rect x="47" y="35.5" width="2.8" height="3" rx="0.6" fill={eyeHex} />
      <rect x="27" y="30" width="9" height="2.6" rx="1" fill={hairShadeHex} />
      <rect x="44" y="30" width="9" height="2.6" rx="1" fill={hairShadeHex} />
      <rect x="38" y="42" width="4" height="5" rx="1.2" fill={skinShadeHex} />
      <rect x="35" y="52" width="10" height="2.4" rx="1" fill="#7a4c38" opacity="0.72" />
      {id === 'freckles' ? (
        <g fill="#8c5434" opacity="0.78">
          <circle cx="27" cy="46" r="1.4" />
          <circle cx="31" cy="48" r="1.3" />
          <circle cx="29" cy="50" r="1.2" />
          <circle cx="53" cy="46" r="1.4" />
          <circle cx="49" cy="48" r="1.3" />
          <circle cx="51" cy="50" r="1.2" />
        </g>
      ) : null}
      {id === 'bandaid' ? (
        <g transform="rotate(-14 31 47)">
          <rect
            x="23"
            y="44"
            width="14"
            height="6"
            rx="2"
            fill="#f1d7b5"
            stroke="#c79f72"
            strokeWidth="1"
          />
          <rect x="28" y="45" width="4" height="4" rx="0.6" fill="#e2be94" />
        </g>
      ) : null}
      {id === 'rosy-cheeks' ? (
        <g fill="#e57272" opacity="0.52">
          <ellipse cx="28" cy="47" rx="5.5" ry="3.2" />
          <ellipse cx="52" cy="47" rx="5.5" ry="3.2" />
        </g>
      ) : null}
      {id === 'wind-mark' ? (
        <g stroke="#2db8b8" strokeWidth="2.4" strokeLinecap="round">
          <line x1="23" y1="45" x2="32" y2="47" />
          <line x1="24" y1="49" x2="31" y2="50.5" />
          <line x1="48" y1="47" x2="57" y2="45" />
        </g>
      ) : null}
      {id === 'short-beard' ? (
        <path
          d="M21,49 L25,57 Q40,66 55,57 L59,49 L55,49 L52,55 Q40,61 28,55 L25,49 Z"
          fill={hairShadeHex}
          opacity="0.82"
        />
      ) : null}
      {id === 'full-beard' ? (
        <g fill={hairShadeHex} opacity="0.9">
          <path d="M19,44 L23,58 Q40,70 57,58 L61,44 L55,46 L52,54 Q40,60 28,54 L25,46 Z" />
          <path d="M31,49 Q40,45 49,49 L47,53 Q40,50 33,53 Z" />
        </g>
      ) : null}
    </svg>
  );
}

export function OutfitThumbnail({
  id,
  primaryHex,
  shadeHex,
  accentHex,
}: {
  readonly id: OutfitId;
  readonly primaryHex: string;
  readonly shadeHex: string;
  readonly accentHex: string;
}) {
  const shirtHex = '#e9e0cc';
  const sleeveColor =
    id === 'workshop-overalls' || id === 'sky-vest' || id === 'nomad-layered-vest'
      ? shirtHex
      : id === 'hills-poncho' || id === 'dawn-ceremonial-tunic'
        ? shadeHex
        : primaryHex;

  return (
    <svg viewBox="0 0 80 80" className="h-full w-full" aria-hidden="true">
      {/* Sleeves */}
      <polygon points="15,46 23,22 30,24 26,49" fill={sleeveColor} />
      <polygon points="65,46 57,22 50,24 54,49" fill={sleeveColor} />

      {/* Outfit-specific silhouettes matching 3D geometry */}
      {id === 'hills-poncho' ? (
        <>
          {/* Tailored pointed highland poncho clear of sleeves */}
          <polygon points="24,20 56,20 58,48 40,68 22,48" fill={primaryHex} />
          <polygon points="40,20 56,20 58,48 40,68" fill={shadeHex} opacity="0.32" />
          <polygon points="24,42 56,42 54,47 26,47" fill={accentHex} />
          <polygon points="30,54 50,54 46,59 34,59" fill={accentHex} />
          <polygon points="36,20 44,20 40,31" fill={shadeHex} />
          <line x1="37" y1="26" x2="43" y2="26" stroke="#7c4a26" strokeWidth="2.2" />
        </>
      ) : id === 'breeze-jacket' ? (
        <>
          <rect x="26" y="21" width="28" height="47" rx="3" fill={primaryHex} />
          <rect x="34" y="21" width="12" height="45" fill={accentHex} />
          <polygon points="26,20 35,20 35,68 24,68" fill={primaryHex} />
          <polygon points="45,20 54,20 56,68 45,68" fill={shadeHex} />
          <rect x="28" y="16" width="24" height="6" rx="2" fill={shadeHex} />
          <rect x="25" y="48" width="30" height="5" fill="#694024" />
          <rect x="37" y="47" width="6" height="7" rx="1" fill="#e6bd54" />
        </>
      ) : id === 'cartographer-tunic' ? (
        <>
          <polygon points="26,21 54,21 57,67 23,67" fill={primaryHex} />
          <polygon points="40,21 54,21 57,67 40,67" fill={shadeHex} opacity="0.35" />
          <polygon points="22,20 58,20 55,31 25,31" fill={accentHex} />
          <line x1="27" y1="22" x2="53" y2="52" stroke="#694024" strokeWidth="4.2" />
          <rect x="24" y="62" width="32" height="5" fill={accentHex} />
          <rect x="25" y="48" width="30" height="5" fill="#694024" />
          <rect x="37" y="47" width="6" height="7" rx="1" fill="#e6bd54" />
        </>
      ) : id === 'workshop-overalls' ? (
        <>
          <rect x="26" y="21" width="28" height="46" rx="3" fill={shirtHex} />
          <polygon points="27,45 53,45 54,67 26,67" fill={primaryHex} />
          <rect x="31" y="27" width="18" height="22" rx="2" fill={primaryHex} />
          <rect x="35" y="34" width="10" height="8" rx="1" fill={accentHex} />
          <rect x="31" y="20" width="4" height="12" fill={shadeHex} />
          <rect x="45" y="20" width="4" height="12" fill={shadeHex} />
          <circle cx="33" cy="29" r="2" fill="#e6bd54" />
          <circle cx="47" cy="29" r="2" fill="#e6bd54" />
          <rect x="26" y="48" width="28" height="5" fill="#694024" />
        </>
      ) : id === 'sky-vest' ? (
        <>
          <rect x="26" y="21" width="28" height="46" rx="3" fill={shirtHex} />
          <polygon points="26,21 37,21 37,60 25,60" fill={primaryHex} />
          <polygon points="43,21 54,21 55,60 43,60" fill={shadeHex} />
          <polygon points="27,17 53,17 56,25 24,25" fill={accentHex} />
          <rect x="25" y="49" width="30" height="5" fill="#694024" />
          <rect x="37" y="48" width="6" height="7" rx="1" fill="#e6bd54" />
        </>
      ) : id === 'guardian-coat' ? (
        <>
          <polygon points="26,21 54,21 57,70 43,70 40,56 37,70 23,70" fill={primaryHex} />
          <polygon
            points="40,21 54,21 57,70 43,70 40,56"
            fill={shadeHex}
            opacity="0.38"
          />
          <rect x="21" y="19" width="11" height="7" rx="2" fill={accentHex} />
          <rect x="48" y="19" width="11" height="7" rx="2" fill={accentHex} />
          <line x1="53" y1="22" x2="27" y2="50" stroke="#e6bd54" strokeWidth="4" />
          <rect x="23" y="65" width="14" height="4.5" fill="#e6bd54" />
          <rect x="43" y="65" width="14" height="4.5" fill="#e6bd54" />
          <rect x="25" y="48" width="30" height="5" fill="#694024" />
        </>
      ) : id === 'ranger-parka' ? (
        <>
          <polygon points="25,21 55,21 58,66 22,66" fill={primaryHex} />
          <rect x="36" y="21" width="8" height="44" fill={shadeHex} />
          <rect x="26" y="16" width="28" height="8" rx="3" fill={accentHex} />
          <rect x="22" y="61" width="36" height="6" rx="2" fill={accentHex} />
          <rect x="33" y="28" width="14" height="3" rx="1" fill="#694024" />
          <rect x="33" y="36" width="14" height="3" rx="1" fill="#694024" />
          <rect x="33" y="44" width="14" height="3" rx="1" fill="#694024" />
        </>
      ) : id === 'aero-pilot-jacket' ? (
        <>
          <rect x="25" y="21" width="30" height="36" rx="3" fill={primaryHex} />
          <polygon points="40,21 55,21 55,57 40,57" fill={shadeHex} opacity="0.35" />
          <polygon points="26,17 54,17 50,31 40,25 30,31" fill={accentHex} />
          <line x1="36" y1="26" x2="32" y2="54" stroke="#e6bd54" strokeWidth="2.8" />
          <rect x="44" y="35" width="8" height="3.2" rx="1" fill="#e6bd54" />
          <rect x="25" y="52" width="30" height="5.5" fill={shadeHex} />
        </>
      ) : id === 'scholar-robe' ? (
        <>
          <polygon points="26,21 54,21 58,71 22,71" fill={primaryHex} />
          <rect x="34" y="21" width="12" height="50" fill={accentHex} />
          <polygon points="26,17 54,17 50,27 30,27" fill={shadeHex} />
          <circle cx="40" cy="28" r="3.5" fill="#e6bd54" />
          <rect x="25" y="48" width="30" height="5" fill={accentHex} />
          <rect x="22" y="66" width="36" height="4.5" fill={accentHex} />
        </>
      ) : id === 'nomad-layered-vest' ? (
        <>
          <rect x="26" y="21" width="28" height="44" rx="3" fill={shirtHex} />
          <polygon points="26,21 38,21 38,56 26,56" fill={primaryHex} />
          <polygon points="42,21 54,21 54,56 42,56" fill={shadeHex} />
          <line x1="27" y1="22" x2="53" y2="50" stroke={accentHex} strokeWidth="5" />
          <polygon points="26,50 46,50 42,68 24,66" fill={accentHex} />
          <rect x="25" y="48" width="30" height="5" fill="#694024" />
        </>
      ) : id === 'dawn-ceremonial-tunic' ? (
        <>
          <polygon points="25,21 55,21 58,68 22,68" fill={primaryHex} />
          <polygon points="22,19 58,19 53,29 27,29" fill={accentHex} />
          <polygon points="40,28 45,35 40,42 35,35" fill="#e6bd54" />
          <rect x="25" y="48" width="30" height="5" fill={accentHex} />
          <rect x="22" y="62" width="36" height="5.5" fill={accentHex} />
        </>
      ) : (
        /* mechanic-field-coat */
        <>
          <polygon points="25,21 55,21 57,68 42,68 40,56 38,68 23,68" fill={primaryHex} />
          <rect x="30" y="25" width="20" height="28" rx="2" fill={shadeHex} />
          <rect x="33" y="37" width="14" height="10" rx="1.5" fill={accentHex} />
          <rect x="33" y="29" width="3" height="5" fill="#e6bd54" />
          <rect x="38.5" y="29" width="3" height="5" fill="#e6bd54" />
          <rect x="44" y="29" width="3" height="5" fill="#e6bd54" />
          <rect x="25" y="48" width="30" height="5" fill="#694024" />
        </>
      )}
    </svg>
  );
}

export function PatternThumbnail({
  id,
  primaryHex,
  shadeHex,
  accentHex,
}: {
  readonly id: OutfitPatternId;
  readonly primaryHex: string;
  readonly shadeHex: string;
  readonly accentHex: string;
}) {
  return (
    <svg viewBox="0 0 80 80" className="h-full w-full" aria-hidden="true">
      <rect x="6" y="6" width="68" height="68" rx="12" fill={primaryHex} />
      {id === 'solid' ? (
        <>
          <polygon points="40,6 74,6 74,74 40,74" fill={shadeHex} opacity="0.24" />
          <polygon points="10,14 40,14 10,44" fill="#ffffff" opacity="0.1" />
        </>
      ) : id === 'breeze-stripes' ? (
        <g>
          <rect x="14" y="6" width="9" height="68" fill={shadeHex} opacity="0.72" />
          <rect x="34" y="6" width="9" height="68" fill={shadeHex} opacity="0.72" />
          <rect x="54" y="6" width="9" height="68" fill={shadeHex} opacity="0.72" />
          <rect x="27" y="6" width="3" height="68" fill={accentHex} opacity="0.88" />
          <rect x="47" y="6" width="3" height="68" fill={accentHex} opacity="0.88" />
        </g>
      ) : id === 'hills-diamond' ? (
        <g>
          <polygon points="24,10 38,24 24,38 10,24" fill={shadeHex} opacity="0.75" />
          <polygon points="56,10 70,24 56,38 42,24" fill={shadeHex} opacity="0.75" />
          <polygon points="40,26 54,40 40,54 26,40" fill={accentHex} opacity="0.9" />
          <polygon points="24,42 38,56 24,70 10,56" fill={shadeHex} opacity="0.75" />
          <polygon points="56,42 70,56 56,70 42,56" fill={shadeHex} opacity="0.75" />
          <polygon points="40,33 47,40 40,47 33,40" fill={primaryHex} opacity="0.85" />
        </g>
      ) : id === 'chevron-trail' ? (
        <g fill="none" strokeLinecap="square" strokeLinejoin="miter">
          <polyline
            points="8,24 24,12 40,24 56,12 72,24"
            stroke={shadeHex}
            strokeWidth="7"
          />
          <polyline
            points="8,44 24,32 40,44 56,32 72,44"
            stroke={accentHex}
            strokeWidth="6.5"
          />
          <polyline
            points="8,64 24,52 40,64 56,52 72,64"
            stroke={shadeHex}
            strokeWidth="7"
          />
        </g>
      ) : id === 'grid-tartan' ? (
        <g>
          <rect x="18" y="6" width="12" height="68" fill={shadeHex} opacity="0.58" />
          <rect x="50" y="6" width="12" height="68" fill={shadeHex} opacity="0.58" />
          <rect x="6" y="18" width="68" height="12" fill={shadeHex} opacity="0.58" />
          <rect x="6" y="50" width="68" height="12" fill={shadeHex} opacity="0.58" />
          <line x1="39" y1="6" x2="39" y2="74" stroke={accentHex} strokeWidth="3" />
          <line x1="6" y1="39" x2="74" y2="39" stroke={accentHex} strokeWidth="3" />
        </g>
      ) : id === 'wind-bands' ? (
        <g>
          <polygon points="6,30 30,6 46,6 6,46" fill={shadeHex} opacity="0.78" />
          <polygon points="6,56 56,6 68,6 6,68" fill={accentHex} opacity="0.88" />
          <polygon points="24,74 74,24 74,40 40,74" fill={shadeHex} opacity="0.78" />
          <polygon points="50,74 74,50 74,62 62,74" fill={accentHex} opacity="0.82" />
        </g>
      ) : id === 'quilted-stitch' ? (
        <g>
          <g stroke={shadeHex} strokeWidth="3.2" opacity="0.72">
            <line x1="6" y1="40" x2="40" y2="6" />
            <line x1="6" y1="74" x2="74" y2="6" />
            <line x1="40" y1="74" x2="74" y2="40" />
            <line x1="40" y1="6" x2="74" y2="40" />
            <line x1="6" y1="6" x2="74" y2="74" />
            <line x1="6" y1="40" x2="40" y2="74" />
          </g>
          <circle cx="40" cy="40" r="3.5" fill={accentHex} />
          <circle cx="23" cy="23" r="3" fill={accentHex} />
          <circle cx="57" cy="23" r="3" fill={accentHex} />
          <circle cx="23" cy="57" r="3" fill={accentHex} />
          <circle cx="57" cy="57" r="3" fill={accentHex} />
        </g>
      ) : (
        /* botanical-dots */
        <g>
          <polygon
            points="24,14 28,22 36,24 28,28 24,36 20,28 12,24 20,22"
            fill={accentHex}
          />
          <polygon
            points="56,14 60,22 68,24 60,28 56,36 52,28 44,24 52,22"
            fill={shadeHex}
          />
          <polygon
            points="40,34 45,42 53,44 45,48 40,56 35,48 27,44 35,42"
            fill={accentHex}
          />
          <circle cx="22" cy="58" r="5" fill={shadeHex} opacity="0.82" />
          <circle cx="58" cy="58" r="5" fill={accentHex} opacity="0.88" />
        </g>
      )}
      <rect
        x="6"
        y="6"
        width="68"
        height="68"
        rx="12"
        fill="none"
        stroke="#0f172a"
        strokeOpacity="0.16"
        strokeWidth="2"
      />
    </svg>
  );
}

export function GearThumbnail({
  kind,
  id,
  primaryHex = '#526882',
  shadeHex = '#33445a',
  accessoryPalette,
}: {
  readonly kind: 'backGear' | 'accessory' | 'footwear' | 'finish';
  readonly id: BackGearId | AccessoryId | FootwearId | MaterialFinishId;
  readonly primaryHex?: string;
  readonly shadeHex?: string;
  readonly accessoryPalette?: ResolvedAccessoryPalette;
}) {
  if (kind === 'footwear') {
    if (id === 'ridge-sandals') {
      return (
        <svg viewBox="0 0 80 80" className="h-full w-full" aria-hidden="true">
          <rect x="18" y="56" width="44" height="8" rx="3" fill={shadeHex} />
          <rect x="20" y="51" width="40" height="6" rx="2" fill="#cfa97c" />
          <path
            d="M24,26 L36,26 L38,44 L56,47 L56,52 L22,52 Z"
            fill="#d9ad86"
            opacity="0.88"
          />
          <polygon points="21,31 32,31 33,53 20,53" fill={primaryHex} />
          <polygon points="33,42 54,47 52,53 33,49" fill={primaryHex} />
          <rect x="20" y="31" width="18" height="6" rx="2" fill={shadeHex} />
          <rect x="33" y="31" width="5" height="6" rx="1" fill="#e5b852" />
        </svg>
      );
    }
    if (id === 'high-explorer-boots') {
      return (
        <svg viewBox="0 0 80 80" className="h-full w-full" aria-hidden="true">
          <path d="M22,12 L43,12 L45,50 L61,54 L61,65 L20,65 Z" fill={primaryHex} />
          <rect x="20" y="60" width="41" height="6" rx="2" fill={shadeHex} />
          <rect x="20" y="12" width="25" height="8" rx="2" fill={shadeHex} />
          <rect x="22" y="28" width="22" height="5" fill={shadeHex} />
          <rect x="22" y="40" width="22" height="5" fill={shadeHex} />
          <rect x="36" y="27" width="6" height="7" rx="1" fill="#e5b852" />
          <rect x="36" y="39" width="6" height="7" rx="1" fill="#e5b852" />
          <polygon points="50,53 61,55 61,61 50,61" fill="#e5b852" />
        </svg>
      );
    }
    if (id === 'wind-sneakers') {
      return (
        <svg viewBox="0 0 80 80" className="h-full w-full" aria-hidden="true">
          <path d="M20,34 L40,34 L46,48 L62,52 L62,64 L18,64 Z" fill={primaryHex} />
          <rect x="18" y="58" width="44" height="7" rx="2.5" fill="#e6ded0" />
          <polygon points="24,48 54,52 52,56 24,53" fill="#e6ded0" />
        </svg>
      );
    }
    if (id === 'oxford-shoes') {
      return (
        <svg viewBox="0 0 80 80" className="h-full w-full" aria-hidden="true">
          <path d="M18,38 L36,38 L44,48 L64,52 L64,62 L18,62 Z" fill={primaryHex} />
          <rect x="17" y="58" width="47" height="6" rx="2" fill={shadeHex} />
          <rect x="18" y="61" width="16" height="5" rx="1.5" fill={shadeHex} />
          <line x1="39" y1="43" x2="45" y2="43" stroke={shadeHex} strokeWidth="2.5" />
          <line x1="41" y1="47" x2="47" y2="47" stroke={shadeHex} strokeWidth="2.5" />
        </svg>
      );
    }
    if (id === 'canvas-high-tops') {
      return (
        <svg viewBox="0 0 80 80" className="h-full w-full" aria-hidden="true">
          <path d="M20,22 L40,22 L45,46 L63,50 L63,63 L18,63 Z" fill={primaryHex} />
          <rect x="18" y="57" width="45" height="7" rx="2.5" fill="#f0ece4" />
          <path d="M51,50 L63,52 L63,58 L51,58 Z" fill="#f0ece4" />
          <rect x="20" y="22" width="21" height="6" rx="2" fill="#f0ece4" />
          <line x1="38" y1="33" x2="44" y2="33" stroke="#f0ece4" strokeWidth="2.5" />
          <line x1="40" y1="39" x2="46" y2="39" stroke="#f0ece4" strokeWidth="2.5" />
          <line x1="42" y1="45" x2="48" y2="45" stroke="#f0ece4" strokeWidth="2.5" />
        </svg>
      );
    }
    if (id === 'buckle-loafers') {
      return (
        <svg viewBox="0 0 80 80" className="h-full w-full" aria-hidden="true">
          <path d="M18,40 L37,40 L45,49 L63,53 L63,62 L18,62 Z" fill={primaryHex} />
          <rect x="17" y="58" width="46" height="6" rx="2" fill={shadeHex} />
          <rect x="35" y="45" width="14" height="5" rx="2" fill="#e5b852" />
        </svg>
      );
    }
    if (id === 'armored-striders') {
      return (
        <svg viewBox="0 0 80 80" className="h-full w-full" aria-hidden="true">
          <path d="M21,18 L42,18 L46,48 L62,53 L62,64 L19,64 Z" fill={primaryHex} />
          <rect x="19" y="59" width="43" height="6" rx="2" fill={shadeHex} />
          <polygon points="33,22 44,24 46,49 35,49" fill="#d4a84f" />
          <polygon points="50,52 62,54 62,60 50,60" fill="#d4a84f" />
          <rect x="21" y="34" width="22" height="4" fill={shadeHex} />
        </svg>
      );
    }
    if (id === 'workshop-greaves') {
      return (
        <svg viewBox="0 0 80 80" className="h-full w-full" aria-hidden="true">
          <path d="M22,20 L42,20 L44,50 L60,54 L60,64 L20,64 Z" fill={primaryHex} />
          <rect x="20" y="59" width="40" height="6" rx="2" fill={shadeHex} />
          <rect x="34" y="24" width="11" height="28" rx="2" fill="#d4a64a" />
          <rect x="21" y="26" width="23" height="5" fill={shadeHex} />
        </svg>
      );
    }
    if (id === 'ranger-moccasins') {
      return (
        <svg viewBox="0 0 80 80" className="h-full w-full" aria-hidden="true">
          <path d="M22,26 L42,26 L45,50 L60,54 L60,64 L20,64 Z" fill={primaryHex} />
          <rect x="20" y="59" width="40" height="6" rx="2" fill={shadeHex} />
          <rect x="21" y="25" width="22" height="7" rx="2" fill="#dfd4be" />
          <line x1="44" y1="53" x2="57" y2="55" stroke="#dfd4be" strokeWidth="3" />
        </svg>
      );
    }
    return (
      <svg viewBox="0 0 80 80" className="h-full w-full" aria-hidden="true">
        <path d="M22,22 L42,22 L44,50 L60,54 L60,64 L20,64 Z" fill={primaryHex} />
        <rect x="20" y="59" width="40" height="6" rx="2" fill={shadeHex} />
        <rect x="21" y="21" width="22" height="7" rx="2" fill={shadeHex} />
        <rect x="36" y="34" width="9" height="3.2" rx="1" fill="#e6ded0" />
        <rect x="36" y="42" width="9" height="3.2" rx="1" fill="#e6ded0" />
      </svg>
    );
  }
  if (kind === 'finish') {
    return (
      <svg viewBox="0 0 80 80" className="h-full w-full" aria-hidden="true">
        <polygon points="40,10 66,25 66,55 40,70 14,55 14,25" fill={primaryHex} />
        <polygon points="40,10 66,25 40,40 14,25" fill="#ffffff" opacity="0.2" />
        <polygon points="40,40 66,25 66,55 40,70" fill={shadeHex} opacity="0.52" />
        {id === 'woven-canvas' ? (
          <g stroke="#ffffff" strokeOpacity="0.28" strokeWidth="2">
            <line x1="22" y1="30" x2="58" y2="30" />
            <line x1="20" y1="40" x2="60" y2="40" />
            <line x1="22" y1="50" x2="58" y2="50" />
            <line x1="30" y1="20" x2="30" y2="60" />
            <line x1="40" y1="16" x2="40" y2="64" />
            <line x1="50" y1="20" x2="50" y2="60" />
          </g>
        ) : id === 'craft-leather' ? (
          <g>
            <line
              x1="40"
              y1="14"
              x2="40"
              y2="66"
              stroke="#f0d290"
              strokeWidth="2.2"
              strokeDasharray="4 4"
              opacity="0.72"
            />
            <polygon points="24,26 38,18 38,34" fill="#ffffff" opacity="0.16" />
          </g>
        ) : id === 'polished-trim' ? (
          <g stroke="#fff5d6" strokeOpacity="0.34" strokeWidth="1.8">
            <line x1="22" y1="26" x2="56" y2="26" />
            <line x1="18" y1="34" x2="60" y2="34" />
            <line x1="20" y1="44" x2="60" y2="44" />
            <line x1="24" y1="54" x2="56" y2="54" />
          </g>
        ) : id === 'mountain-wool' ? (
          <g
            fill="none"
            stroke="#ffffff"
            strokeOpacity="0.34"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <polyline points="20,30 30,24 40,30 50,24 60,30" />
            <polyline points="20,42 30,36 40,42 50,36 60,42" />
            <polyline points="20,54 30,48 40,54 50,48 60,54" />
          </g>
        ) : id === 'quilted-linen' ? (
          <g>
            <g stroke="#ffffff" strokeOpacity="0.3" strokeWidth="2">
              <line x1="22" y1="36" x2="46" y2="16" />
              <line x1="24" y1="56" x2="60" y2="26" />
              <line x1="34" y1="16" x2="58" y2="36" />
              <line x1="20" y1="26" x2="56" y2="56" />
            </g>
            <circle cx="40" cy="40" r="2.6" fill="#f2d68d" opacity="0.8" />
          </g>
        ) : id === 'aged-suede' ? (
          <g fill="#ffffff" opacity="0.28">
            <circle cx="28" cy="28" r="1.8" />
            <circle cx="38" cy="22" r="1.6" />
            <circle cx="48" cy="30" r="1.8" />
            <circle cx="24" cy="42" r="1.6" />
            <circle cx="36" cy="46" r="1.9" />
            <circle cx="52" cy="44" r="1.7" />
            <circle cx="42" cy="58" r="1.7" />
          </g>
        ) : null}
      </svg>
    );
  }
  if (id === 'none') {
    return (
      <svg viewBox="0 0 80 80" className="h-full w-full" aria-hidden="true">
        <circle cx="40" cy="40" r="20" fill="none" stroke="#64748b" strokeWidth="4" />
        <line
          x1="26"
          y1="26"
          x2="54"
          y2="54"
          stroke="#64748b"
          strokeWidth="4"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  const useCustom = Boolean(accessoryPalette?.isCustom);
  const customPrimary = accessoryPalette?.primaryHex ?? primaryHex;
  const customShade = accessoryPalette?.shadeHex ?? shadeHex;
  const customAccent = accessoryPalette?.accentHex ?? '#e5b852';

  if (kind === 'backGear') {
    if (id === 'travel-cape') {
      return (
        <svg viewBox="0 0 80 80" className="h-full w-full" aria-hidden="true">
          <polygon
            points="28,16 52,16 64,66 16,66"
            fill={useCustom ? customPrimary : '#3a6650'}
          />
          <polygon
            points="28,16 52,16 56,24 24,24"
            fill={useCustom ? customAccent : '#e5b852'}
          />
          <polygon
            points="18,60 62,60 64,66 16,66"
            fill={useCustom ? customAccent : '#e5b852'}
          />
        </svg>
      );
    }
    if (id === 'crystal-satchel') {
      return (
        <svg viewBox="0 0 80 80" className="h-full w-full" aria-hidden="true">
          <polygon
            points="30,14 35,28 25,28"
            fill={useCustom ? customAccent : '#46dcff'}
          />
          <polygon
            points="40,10 46,28 34,28"
            fill={useCustom ? customPrimary : '#3ea8a0'}
          />
          <polygon
            points="50,14 55,28 45,28"
            fill={useCustom ? customAccent : '#46dcff'}
          />
          <rect
            x="21"
            y="27"
            width="38"
            height="36"
            rx="6"
            fill={useCustom ? customShade : '#6b4428'}
          />
          <rect
            x="20"
            y="42"
            width="40"
            height="6"
            fill={useCustom ? customAccent : '#e5b852'}
          />
        </svg>
      );
    }
    if (id === 'wind-glider-pack') {
      return (
        <svg viewBox="0 0 80 80" className="h-full w-full" aria-hidden="true">
          <polygon
            points="8,36 38,24 38,44 12,50"
            fill={useCustom ? customAccent : '#e4d6b4'}
            stroke={useCustom ? customShade : '#8a6034'}
            strokeWidth="2"
          />
          <polygon
            points="72,36 42,24 42,44 68,50"
            fill={useCustom ? customAccent : '#e4d6b4'}
            stroke={useCustom ? customShade : '#8a6034'}
            strokeWidth="2"
          />
          <rect
            x="33"
            y="22"
            width="14"
            height="36"
            rx="4"
            fill={useCustom ? customPrimary : '#6e4526'}
          />
        </svg>
      );
    }
    if (id === 'cartographer-scroll-pack') {
      return (
        <svg viewBox="0 0 80 80" className="h-full w-full" aria-hidden="true">
          {/* Protruding scrolls & diagonal tube */}
          <rect x="22" y="12" width="8" height="22" rx="3" fill="#e4d6b4" />
          <rect x="16" y="18" width="7" height="18" rx="3" fill="#d8c49a" />
          <rect
            x="24"
            y="14"
            width="42"
            height="10"
            rx="4"
            transform="rotate(-24 45 19)"
            fill={useCustom ? customPrimary : '#6b4125'}
            stroke={useCustom ? customAccent : '#e5b852'}
            strokeWidth="2.5"
          />
          <rect
            x="20"
            y="28"
            width="40"
            height="36"
            rx="6"
            fill={useCustom ? customPrimary : '#6b4125'}
          />
          <rect
            x="20"
            y="28"
            width="40"
            height="13"
            rx="4"
            fill={useCustom ? customShade : '#4f2f1a'}
          />
          <rect
            x="28"
            y="38"
            width="5"
            height="6"
            fill={useCustom ? customAccent : '#e5b852'}
          />
          <rect
            x="47"
            y="38"
            width="5"
            height="6"
            fill={useCustom ? customAccent : '#e5b852'}
          />
        </svg>
      );
    }
    if (id === 'lantern-camp-pack') {
      return (
        <svg viewBox="0 0 80 80" className="h-full w-full" aria-hidden="true">
          <rect
            x="16"
            y="24"
            width="38"
            height="40"
            rx="6"
            fill={useCustom ? customPrimary : '#6c7a5c'}
          />
          <rect
            x="16"
            y="22"
            width="38"
            height="12"
            rx="4"
            fill={useCustom ? customShade : '#6b4125'}
          />
          <circle cx="35" cy="48" r="10" fill={useCustom ? customAccent : '#d8c49a'} />
          <circle cx="35" cy="48" r="5" fill={useCustom ? customShade : '#6b4125'} />
          {/* Hanging explorer camp lantern */}
          <line x1="52" y1="28" x2="64" y2="28" stroke="#37404a" strokeWidth="3.5" />
          <polygon points="57,34 71,34 64,28" fill="#37404a" />
          <rect x="58" y="34" width="12" height="14" rx="2" fill="#f0c052" />
          <rect
            x="57"
            y="48"
            width="14"
            height="5"
            rx="1.5"
            fill={useCustom ? customAccent : '#d4a64a'}
          />
        </svg>
      );
    }
    return (
      <svg viewBox="0 0 80 80" className="h-full w-full" aria-hidden="true">
        <rect
          x="20"
          y="16"
          width="40"
          height="11"
          rx="5"
          fill={useCustom ? customAccent : '#d8c49a'}
        />
        <rect
          x="20"
          y="26"
          width="40"
          height="38"
          rx="7"
          fill={useCustom ? customPrimary : '#6c7a5c'}
        />
        <rect
          x="19"
          y="25"
          width="42"
          height="12"
          rx="4"
          fill={useCustom ? customShade : '#6b4125'}
        />
        <rect
          x="27"
          y="32"
          width="5"
          height="24"
          fill={useCustom ? customShade : '#6b4125'}
        />
        <rect
          x="48"
          y="32"
          width="5"
          height="24"
          fill={useCustom ? customShade : '#6b4125'}
        />
        <rect
          x="26"
          y="40"
          width="7"
          height="6"
          fill={useCustom ? customAccent : '#e5b852'}
        />
        <rect
          x="47"
          y="40"
          width="7"
          height="6"
          fill={useCustom ? customAccent : '#e5b852'}
        />
      </svg>
    );
  }
  // Accessories
  if (id === 'wind-goggles') {
    return (
      <svg viewBox="0 0 80 80" className="h-full w-full" aria-hidden="true">
        <line
          x1="10"
          y1="40"
          x2="70"
          y2="40"
          stroke={useCustom ? customShade : '#5e3e22'}
          strokeWidth="6"
        />
        <circle
          cx="29"
          cy="40"
          r="12"
          fill={useCustom ? customAccent : '#4ab5aa'}
          stroke={useCustom ? customPrimary : '#d4a64a'}
          strokeWidth="4.5"
        />
        <circle
          cx="51"
          cy="40"
          r="12"
          fill={useCustom ? customAccent : '#4ab5aa'}
          stroke={useCustom ? customPrimary : '#d4a64a'}
          strokeWidth="4.5"
        />
      </svg>
    );
  }
  if (id === 'scholar-glasses') {
    const frameColor = useCustom ? customShade : '#2d3742';
    return (
      <svg viewBox="0 0 80 80" className="h-full w-full" aria-hidden="true">
        <rect
          x="14"
          y="31"
          width="21"
          height="18"
          rx="3"
          fill="#d8eef8"
          stroke={frameColor}
          strokeWidth="3.5"
        />
        <rect
          x="45"
          y="31"
          width="21"
          height="18"
          rx="3"
          fill="#d8eef8"
          stroke={frameColor}
          strokeWidth="3.5"
        />
        <line x1="35" y1="39" x2="45" y2="39" stroke={frameColor} strokeWidth="3.5" />
      </svg>
    );
  }
  if (id === 'green-scarf') {
    return (
      <svg viewBox="0 0 80 80" className="h-full w-full" aria-hidden="true">
        <rect
          x="18"
          y="26"
          width="44"
          height="16"
          rx="7"
          fill={useCustom ? customPrimary : '#3da34a'}
        />
        <polygon
          points="44,38 58,38 62,64 48,64"
          fill={useCustom ? customShade : '#2c8037'}
        />
      </svg>
    );
  }
  if (id === 'explorer-hat') {
    return (
      <svg viewBox="0 0 80 80" className="h-full w-full" aria-hidden="true">
        <ellipse
          cx="40"
          cy="50"
          rx="30"
          ry="8"
          fill={useCustom ? customShade : '#6b4428'}
        />
        <path
          d="M22,48 L27,24 Q40,18 53,24 L58,48 Z"
          fill={useCustom ? customPrimary : '#875632'}
        />
        <rect
          x="24"
          y="40"
          width="32"
          height="5"
          fill={useCustom ? customAccent : '#3a6e4c'}
        />
      </svg>
    );
  }
  if (id === 'workshop-beret') {
    return (
      <svg viewBox="0 0 80 80" className="h-full w-full" aria-hidden="true">
        <polygon
          points="14,44 26,24 58,24 68,42 54,54 22,54"
          fill={useCustom ? customPrimary : '#7d353c'}
        />
        <rect
          x="22"
          y="49"
          width="34"
          height="7"
          rx="3"
          fill={useCustom ? customShade : '#4f2025'}
        />
        <rect
          x="39"
          y="16"
          width="4"
          height="9"
          rx="1.5"
          fill={useCustom ? customShade : '#4f2025'}
        />
        <polygon
          points="27,36 32,41 27,46 22,41"
          fill={useCustom ? customAccent : '#e5b852'}
        />
      </svg>
    );
  }
  if (id === 'crystal-earrings') {
    return (
      <svg viewBox="0 0 80 80" className="h-full w-full" aria-hidden="true">
        <circle cx="27" cy="24" r="4.5" fill={useCustom ? customPrimary : '#e5b852'} />
        <polygon
          points="27,30 35,45 27,62 19,45"
          fill={useCustom ? customAccent : '#45bfb5'}
        />
        <circle cx="53" cy="24" r="4.5" fill={useCustom ? customPrimary : '#e5b852'} />
        <polygon
          points="53,30 61,45 53,62 45,45"
          fill={useCustom ? customAccent : '#45bfb5'}
        />
      </svg>
    );
  }
  if (id === 'bandana-neckerchief') {
    return (
      <svg viewBox="0 0 80 80" className="h-full w-full" aria-hidden="true">
        <rect
          x="18"
          y="24"
          width="44"
          height="12"
          rx="5"
          fill={useCustom ? customShade : '#9c372d'}
        />
        <polygon
          points="18,32 62,32 40,62"
          fill={useCustom ? customPrimary : '#b84539'}
        />
        <line
          x1="27"
          y1="40"
          x2="53"
          y2="40"
          stroke={useCustom ? customAccent : '#f0d8a8'}
          strokeWidth="3.5"
        />
      </svg>
    );
  }
  if (id === 'headband') {
    return (
      <svg viewBox="0 0 80 80" className="h-full w-full" aria-hidden="true">
        <rect
          x="14"
          y="32"
          width="52"
          height="14"
          rx="5"
          fill={useCustom ? customPrimary : '#c4583c'}
        />
        <polygon
          points="40,33 46,39 40,45 34,39"
          fill={useCustom ? customAccent : '#f0c85c'}
        />
      </svg>
    );
  }
  // Dario compass default
  return (
    <svg viewBox="0 0 80 80" className="h-full w-full" aria-hidden="true">
      <circle
        cx="40"
        cy="42"
        r="20"
        fill={useCustom ? customShade : '#183252'}
        stroke={useCustom ? customPrimary : '#e5b852'}
        strokeWidth="5"
      />
      <polygon
        points="40,26 45,42 40,46 35,42"
        fill={useCustom ? customAccent : '#4ce0ff'}
      />
      <polygon
        points="40,58 44,42 40,38 36,42"
        fill={useCustom ? customPrimary : '#e5b852'}
      />
    </svg>
  );
}
