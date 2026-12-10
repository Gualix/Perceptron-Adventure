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

function LowPolyHairShape({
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
          <polygon
            points="19,33 21,21 26,17 31,18 35,14 43,14 48,17 55,16 60,21 62,31 57,35 23,35"
            fill={hairHex}
          />
          <polygon
            points="23,29 29,21 38,23 47,19 57,24 56,32 24,32"
            fill={shadeHex}
            opacity="0.44"
          />
          <polygon points="27,27 34,19 42,22 50,19 55,26 54,30 28,30" fill={hairHex} />
        </g>
      );
    case 'short-curly':
      return (
        <g>
          <polygon points="21,28 24,18 33,16 36,26 28,32" fill={hairHex} />
          <polygon points="31,22 40,12 49,22 46,30 34,30" fill={hairHex} />
          <polygon points="44,26 47,16 56,18 59,28 52,32" fill={shadeHex} />
          <polygon points="22,26 30,22 39,27 48,22 58,26 55,33 25,33" fill={hairHex} />
          <polygon points="29,21 38,16 44,23 36,26" fill={shadeHex} opacity="0.38" />
        </g>
      );
    case 'wavy-shoulder':
      return (
        <g>
          <polygon
            points="18,62 17,28 24,14 40,11 56,14 63,28 62,62 53,58 54,32 40,26 26,32 27,58"
            fill={hairHex}
          />
          <polygon
            points="21,30 34,20 40,25 46,20 59,30 55,35 40,29 25,35"
            fill={shadeHex}
            opacity="0.45"
          />
          <polygon points="54,34 62,34 62,62 53,58" fill={shadeHex} opacity="0.35" />
        </g>
      );
    case 'braided-crown':
      return (
        <g>
          {/* Halo braid segments */}
          <polygon
            points="21,28 28,15 40,12 52,15 59,28 54,28 40,20 26,28"
            fill={shadeHex}
          />
          <polygon points="24,25 32,16 40,15 48,16 56,25 52,30 28,30" fill={hairHex} />
          <circle cx="29" cy="20" r="3.2" fill={hairHex} />
          <circle cx="40" cy="17" r="3.4" fill={shadeHex} />
          <circle cx="51" cy="20" r="3.2" fill={hairHex} />
          {/* Side wisps */}
          <polygon points="22,28 27,28 25,38 21,36" fill={shadeHex} />
          <polygon points="53,28 58,28 59,36 55,38" fill={shadeHex} />
        </g>
      );
    case 'cropped-fade':
      return (
        <g>
          <polygon points="23,31 24,18 40,14 56,18 57,31 53,27 27,27" fill={hairHex} />
          <polygon
            points="26,20 34,15 41,20 48,15 54,20 54,28 26,28"
            fill={shadeHex}
            opacity="0.48"
          />
        </g>
      );
    case 'high-ponytail':
      return (
        <g>
          <polygon points="48,14 64,20 68,42 57,44 53,24" fill={shadeHex} />
          <polygon points="51,18 62,24 64,38 56,37" fill={hairHex} opacity="0.7" />
          <polygon points="22,33 23,18 40,14 57,18 58,33 53,29 27,29" fill={hairHex} />
          <circle cx="48" cy="15" r="4" fill="#e6b84c" />
        </g>
      );
    case 'side-part-bob':
      return (
        <g>
          <polygon
            points="19,50 19,25 26,13 42,12 56,15 61,26 60,50 53,48 54,30 33,26 26,33 27,48"
            fill={hairHex}
          />
          <polygon points="24,25 44,17 58,28 54,33 24,31" fill={shadeHex} opacity="0.4" />
        </g>
      );
    case 'twin-buns':
      return (
        <g>
          <polygon points="14,19 20,12 27,17 25,26 16,26" fill={hairHex} />
          <polygon points="53,17 60,12 66,19 64,26 55,26" fill={shadeHex} />
          <circle cx="23" cy="23" r="3" fill="#e6b84c" />
          <circle cx="57" cy="23" r="3" fill="#e6b84c" />
          <polygon
            points="22,33 24,18 40,16 56,18 58,33 53,29 40,26 27,29"
            fill={hairHex}
          />
        </g>
      );
    case 'layered-wolf':
      return (
        <g>
          {/* Back feathered nape */}
          <polygon points="15,58 20,38 60,38 65,58 55,54 40,60 25,54" fill={shadeHex} />
          {/* Crown + choppy fringe + cheek flares */}
          <polygon
            points="16,44 20,24 28,12 40,15 52,12 60,24 64,44 54,42 54,30 46,34 40,27 34,34 26,30 26,42"
            fill={hairHex}
          />
          <polygon
            points="22,26 32,18 40,24 48,18 58,26 54,31 26,31"
            fill={shadeHex}
            opacity="0.4"
          />
        </g>
      );
    case 'twin-braids':
      return (
        <g>
          {/* Twin braided side tails */}
          <polygon points="17,34 24,34 23,64 16,62" fill={shadeHex} />
          <polygon points="56,34 63,34 64,62 57,64" fill={shadeHex} />
          <circle cx="20" cy="42" r="3.4" fill={hairHex} />
          <circle cx="20" cy="51" r="3.2" fill={hairHex} />
          <circle cx="60" cy="42" r="3.4" fill={hairHex} />
          <circle cx="60" cy="51" r="3.2" fill={hairHex} />
          <rect x="17" y="57" width="6" height="3" rx="1" fill="#e6b84c" />
          <rect x="57" y="57" width="6" height="3" rx="1" fill="#e6b84c" />
          {/* Parted crown */}
          <polygon
            points="22,34 24,16 40,14 56,16 58,34 53,29 40,25 27,29"
            fill={hairHex}
          />
        </g>
      );
    case 'curtain-bangs':
      return (
        <g>
          {/* Soft voluminous crown */}
          <polygon points="20,34 23,16 40,12 57,16 60,34 54,32 26,32" fill={hairHex} />
          {/* Iconic parted 60/40 swept curtain fringes */}
          <polygon points="20,28 38,16 39,24 29,36 21,38" fill={shadeHex} />
          <polygon points="60,28 42,16 41,24 51,36 59,38" fill={hairHex} />
          <polygon points="24,22 39,14 40,21 26,28" fill={hairHex} opacity="0.7" />
        </g>
      );
    case 'explorer-locs':
      return (
        <g>
          {/* Shoulder-length bundled locs */}
          <rect x="16" y="26" width="6" height="34" rx="2.5" fill={shadeHex} />
          <rect x="22" y="24" width="5.5" height="32" rx="2.5" fill={hairHex} />
          <rect x="58" y="26" width="6" height="34" rx="2.5" fill={shadeHex} />
          <rect x="52.5" y="24" width="5.5" height="32" rx="2.5" fill={hairHex} />
          {/* Golden bead cuffs */}
          <rect x="16" y="45" width="6" height="3.5" rx="1" fill="#e6b84c" />
          <rect x="58" y="45" width="6" height="3.5" rx="1" fill="#e6b84c" />
          {/* Top swept locs */}
          <polygon points="22,30 25,14 40,12 55,14 58,30 52,27 28,27" fill={hairHex} />
          <line x1="32" y1="15" x2="31" y2="27" stroke={shadeHex} strokeWidth="2.2" />
          <line x1="40" y1="13" x2="40" y2="27" stroke={shadeHex} strokeWidth="2.2" />
          <line x1="48" y1="15" x2="49" y2="27" stroke={shadeHex} strokeWidth="2.2" />
        </g>
      );
    case 'half-up-braid':
      return (
        <g>
          {/* Loose lower shoulder hair */}
          <polygon
            points="18,58 19,28 61,28 62,58 54,56 54,32 26,32 26,56"
            fill={shadeHex}
          />
          {/* Gathered top crown bun + golden clasp */}
          <polygon points="32,14 40,7 48,14 46,20 34,20" fill={hairHex} />
          <rect x="34" y="17" width="12" height="3.5" rx="1.5" fill="#e6b84c" />
          <polygon
            points="22,33 24,18 40,16 56,18 58,33 53,29 40,26 27,29"
            fill={hairHex}
          />
        </g>
      );
    case 'windswept-waves':
      return (
        <g>
          {/* Wind-blown heroic sweep to the right */}
          <polygon
            points="19,35 20,18 35,11 55,11 67,19 63,31 66,44 55,44 55,30 30,27 23,35"
            fill={hairHex}
          />
          <polygon
            points="24,25 42,15 62,21 57,29 30,28"
            fill={shadeHex}
            opacity="0.45"
          />
          <polygon points="56,28 67,29 64,45 55,41" fill={shadeHex} opacity="0.5" />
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
      {/* Shoulders & neck */}
      <polygon points="22,78 28,62 52,62 58,78" fill="#325882" />
      <rect x="34" y="55" width="12" height="10" rx="2" fill={skinShadeHex} />
      {/* Low poly head */}
      <rect x="24" y="25" width="32" height="33" rx="6" fill={skinHex} />
      <polygon points="48,25 56,25 56,58 48,58" fill={skinShadeHex} opacity="0.35" />
      {/* Ears */}
      <rect x="21" y="38" width="4" height="8" rx="1.5" fill={skinShadeHex} />
      <rect x="55" y="38" width="4" height="8" rx="1.5" fill={skinShadeHex} />
      {/* Eyes & brows */}
      <rect x="30" y="39" width="5" height="6" rx="1.2" fill="#182230" />
      <rect x="45" y="39" width="5" height="6" rx="1.2" fill="#182230" />
      <rect x="31" y="40" width="2.2" height="2.4" rx="0.5" fill={eyeHex} />
      <rect x="46" y="40" width="2.2" height="2.4" rx="0.5" fill={eyeHex} />
      <rect x="29" y="35" width="8" height="2.6" rx="1" fill={hairShadeHex} />
      <rect x="43" y="35" width="8" height="2.6" rx="1" fill={hairShadeHex} />
      {/* Nose & calm mouth */}
      <rect x="38.5" y="44" width="3" height="4" rx="1" fill={skinShadeHex} />
      <rect x="36" y="51" width="8" height="2" rx="1" fill="#7a4c38" opacity="0.7" />
      {/* Hair silhouette */}
      <LowPolyHairShape id={id} hairHex={hairHex} shadeHex={hairShadeHex} />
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
