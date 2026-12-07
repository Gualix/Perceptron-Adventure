import type { IntroSceneId } from '../../core/intro';
import { SEVEN_DOMAINS_EMBLEM } from '../../content/prototypeData';

interface IntroSceneArtworkProps {
  readonly sceneId: IntroSceneId;
  readonly ariaLabel: string;
}

export function IntroSceneArtwork({ sceneId, ariaLabel }: IntroSceneArtworkProps) {
  return (
    <div className="frame-stone-outer chamfer-md w-full overflow-hidden">
      <div className="chamfer-sm relative w-full aspect-[16/7] min-h-[200px] max-h-[340px] bg-[#1e2d3b] overflow-hidden">
        <svg
          viewBox="0 0 960 420"
          preserveAspectRatio="xMidYMid slice"
          className="w-full h-full block"
          role="img"
          aria-label={ariaLabel}
        >
          {sceneId === 'archipelago' ? <ArchipelagoScene /> : null}
          {sceneId === 'seven-domains' ? <SevenDomainsScene /> : null}
          {sceneId === 'storm-of-noise' ? <StormOfNoiseScene /> : null}
          {sceneId === 'dario-expedition' ? <DarioExpeditionScene /> : null}
          {sceneId === 'first-signal' ? <FirstSignalScene /> : null}
        </svg>
      </div>
    </div>
  );
}

function ArchipelagoScene() {
  return (
    <g>
      <defs>
        <linearGradient id="intro-sky-1" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#4da3e3" />
          <stop offset="60%" stopColor="#8ed3fb" />
          <stop offset="100%" stopColor="#e5f6fd" />
        </linearGradient>
      </defs>
      <rect width="960" height="420" fill="url(#intro-sky-1)" />
      {/* Distant low-poly clouds */}
      <polygon points="60,82 140,56 225,78 175,100 84,98" fill="#ffffff" opacity="0.88" />
      <polygon
        points="710,72 800,44 892,68 836,92 732,90"
        fill="#ffffff"
        opacity="0.85"
      />
      {/* Glowing light bridges connecting islands */}
      <path
        d="M 278 214 Q 382 184 446 196"
        fill="none"
        stroke="#20d3c2"
        strokeWidth="4"
        strokeDasharray="10 6"
        opacity="0.85"
      />
      <path
        d="M 594 196 Q 662 178 722 206"
        fill="none"
        stroke="#20d3c2"
        strokeWidth="4"
        strokeDasharray="10 6"
        opacity="0.85"
      />

      {/* Left island */}
      <g className="anim-island-bob-alt">
        <polygon points="105,222 195,186 285,214 205,244" fill="#6cc437" />
        <polygon points="105,222 205,244 176,326" fill="#d98e32" />
        <polygon points="205,244 285,214 176,326" fill="#9c5e23" />
        <polygon points="170,322 178,314 176,348" fill="#20d3c2" />
        <polygon points="168,196 194,166 220,196" fill="#c25b3f" />
        <polygon points="174,196 214,196 214,220 174,220" fill="#faf4e6" />
      </g>

      {/* Center hero island */}
      <g className="anim-island-bob">
        <polygon points="352,208 486,158 622,196 518,244 398,236" fill="#7cd644" />
        <polygon points="486,158 622,196 518,244" fill="#55a82b" />
        <polygon points="352,208 518,244 476,368" fill="#d98e32" />
        <polygon points="518,244 622,196 476,368" fill="#7c481e" />
        <polygon points="468,364 478,352 476,396" fill="#20d3c2" />
        <polygon points="478,352 488,364 476,396" fill="#13827c" />
        {/* Observatory spire */}
        <polygon points="468,186 488,118 508,186" fill="#faf4e6" />
        <polygon points="488,118 508,186 520,182" fill="#d4c6ab" />
        <polygon points="476,130 488,108 500,130" fill="#20d3c2" />
      </g>

      {/* Right island */}
      <g className="anim-island-bob-alt">
        <polygon points="694,218 784,186 864,210 792,238" fill="#6cc437" />
        <polygon points="694,218 792,238 766,316" fill="#d98e32" />
        <polygon points="792,238 864,210 766,316" fill="#8b5221" />
        <polygon points="752,206 764,174 776,206" fill="#4e9e2d" />
        <polygon points="786,210 800,178 814,210" fill="#2f6e20" />
      </g>

      {/* Bottom cloud mist */}
      <polygon
        points="0,378 240,352 500,382 740,356 960,376 960,420 0,420"
        fill="#f3fbfe"
        opacity="0.92"
      />
    </g>
  );
}

function SevenDomainsScene() {
  const cx = 480;
  const cy = 210;
  const r = 132;

  return (
    <g>
      <rect width="960" height="420" fill="#1e2a36" />
      <polygon points="0,0 480,0 240,210 0,140" fill="#293948" opacity="0.65" />
      <polygon points="960,0 480,0 720,210 960,150" fill="#16212b" opacity="0.7" />
      {/* Outer dashed convergence ring */}
      <circle
        cx={cx}
        cy={cy}
        r={r}
        fill="none"
        stroke="#8ea4b5"
        strokeWidth="2"
        strokeDasharray="6 8"
        opacity="0.55"
      />
      <circle
        cx={cx}
        cy={cy}
        r={66}
        fill="#263746"
        stroke="#20d3c2"
        strokeWidth="2.5"
        opacity="0.9"
      />

      {/* Seven Primary Domain nodes */}
      {SEVEN_DOMAINS_EMBLEM.map((d, i) => {
        const angle = -Math.PI / 2 + (i * Math.PI * 2) / 7;
        const x = cx + Math.cos(angle) * r;
        const y = cy + Math.sin(angle) * r;
        return (
          <g key={d.id}>
            <line
              x1={cx}
              y1={cy}
              x2={x}
              y2={y}
              stroke={d.colorHex}
              strokeWidth="3"
              opacity="0.82"
            />
            <polygon
              points={`${x},${y - 26} ${x + 26},${y} ${x},${y + 26} ${x - 26},${y}`}
              fill="#232e38"
              stroke={d.colorHex}
              strokeWidth="3"
            />
            <polygon
              points={`${x},${y - 14} ${x + 14},${y} ${x},${y + 14} ${x - 14},${y}`}
              fill={d.colorHex}
            />
            <text
              x={x}
              y={y + 42}
              textAnchor="middle"
              fill="#f7f0e0"
              fontSize="13"
              fontWeight="700"
            >
              {d.agentName}
            </text>
          </g>
        );
      })}

      {/* Central NEXO diamond */}
      <polygon
        points={`${cx},${cy - 28} ${cx + 28},${cy} ${cx},${cy + 28} ${cx - 28},${cy}`}
        fill="#20d3c2"
      />
      <polygon
        points={`${cx},${cy - 14} ${cx + 14},${cy} ${cx},${cy + 14} ${cx - 14},${cy}`}
        fill="#fcf7eb"
      />
      <text
        x={cx}
        y={cy + 50}
        textAnchor="middle"
        fill="#fcf7eb"
        fontSize="15"
        fontWeight="800"
        letterSpacing="3"
      >
        NEXO
      </text>
    </g>
  );
}

function StormOfNoiseScene() {
  return (
    <g>
      <defs>
        <linearGradient id="storm-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#261c2e" />
          <stop offset="55%" stopColor="#5e3645" />
          <stop offset="100%" stopColor="#b85a3a" />
        </linearGradient>
      </defs>
      <rect width="960" height="420" fill="url(#storm-bg)" />
      {/* Fractured sky shards */}
      <polygon points="120,0 410,0 280,190" fill="#1b1424" opacity="0.45" />
      <polygon points="560,0 880,0 690,220" fill="#3a2138" opacity="0.45" />

      {/* Shattered Root Network ring */}
      <path
        d="M 380 190 L 445 140 L 502 182"
        fill="none"
        stroke="#e2a0ff"
        strokeWidth="3.5"
        opacity="0.85"
      />
      <path
        d="M 524 206 L 605 244 L 664 198"
        fill="none"
        stroke="#ff9d5c"
        strokeWidth="3.5"
        opacity="0.85"
      />
      <path
        d="M 290 250 L 368 214 L 418 266"
        fill="none"
        stroke="#e2a0ff"
        strokeWidth="3"
        strokeDasharray="8 6"
        opacity="0.8"
      />

      {/* Central fractured island splitting into pieces */}
      <polygon points="384,226 474,196 462,254 398,258" fill="#543828" />
      <polygon points="498,192 586,218 552,268 486,250" fill="#3e281d" />
      <polygon points="402,258 462,254 434,336" fill="#2d1c14" />
      <polygon points="486,250 552,268 518,348" fill="#4d3224" />

      {/* Scattered 7 Primary crystal shards drifting outward */}
      {SEVEN_DOMAINS_EMBLEM.map((d, idx) => {
        const coords = [
          [165, 130],
          [285, 86],
          [710, 96],
          [815, 168],
          [740, 305],
          [235, 310],
          [480, 74],
        ][idx];
        return (
          <g key={d.id} className="anim-mote">
            <polygon
              points={`${coords[0]},${coords[1] - 14} ${coords[0] + 10},${coords[1]} ${coords[0]},${coords[1] + 14} ${coords[0] - 10},${coords[1]}`}
              fill={d.colorHex}
            />
          </g>
        );
      })}
    </g>
  );
}

function DarioExpeditionScene() {
  return (
    <g>
      <defs>
        <linearGradient id="dusk-home" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#4c5c75" />
          <stop offset="55%" stopColor="#b57452" />
          <stop offset="100%" stopColor="#eac28a" />
        </linearGradient>
      </defs>
      <rect width="960" height="420" fill="url(#dusk-home)" />
      {/* Distant ridge */}
      <polygon
        points="0,330 220,256 440,308 690,248 960,318 960,420 0,420"
        fill="#3c5e3a"
      />
      <polygon points="0,356 260,310 580,342 960,304 960,420 0,420" fill="#2e4f32" />

      {/* La Casa de las Ventanas Verdes (Left-center) */}
      <g transform="translate(300 326)">
        <polygon points="-96,12 -96,-68 18,-68 18,12" fill="#f7efde" />
        <polygon points="18,12 18,-68 88,-50 88,24" fill="#d9c9ac" />
        <polygon points="-112,-66 -36,-126 26,-66" fill="#c25b3f" />
        <polygon points="-36,-126 42,-112 102,-46 26,-66" fill="#8f3c26" />
        {/* Warm door & signature green windows */}
        <polygon points="-46,12 -46,-30 -18,-30 -18,12" fill="#633c20" />
        <rect x="-82" y="-44" width="24" height="24" fill="#1f6e2d" />
        <rect x="-78" y="-40" width="16" height="16" fill="#f7d586" />
        <rect x="-10" y="-44" width="22" height="24" fill="#1f6e2d" />
        <rect x="-6" y="-40" width="14" height="16" fill="#f7d586" />
        <polygon points="38,-36 68,-28 68,-6 38,-14" fill="#1f6e2d" />
      </g>

      {/* Darío's Brass Compass & Map Emblem (Right focal inset) */}
      <g transform="translate(690 212)">
        <polygon
          points="-116,-82 116,-82 132,76 -102,88"
          fill="#f7f0e0"
          stroke="#7c5031"
          strokeWidth="5"
        />
        <path
          d="M -72 34 Q -10 -24 72 -18"
          fill="none"
          stroke="#b84a39"
          strokeWidth="3.5"
          strokeDasharray="8 6"
        />
        <circle cx="76" cy="-18" r="9" fill="none" stroke="#b84a39" strokeWidth="3" />
        {/* Brass compass rose */}
        <circle
          cx="-46"
          cy="-18"
          r="34"
          fill="#2e3842"
          stroke="#d9a441"
          strokeWidth="4"
        />
        <polygon points="-46,-46 -39,-18 -46,10 -53,-18" fill="#d9a441" />
        <polygon points="-74,-18 -46,-25 -18,-18 -46,-11" fill="#20d3c2" />
      </g>
    </g>
  );
}

function FirstSignalScene() {
  return (
    <g>
      <defs>
        <linearGradient id="morning-signal" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#56aeeb" />
          <stop offset="65%" stopColor="#9ed9fb" />
          <stop offset="100%" stopColor="#e8f7fc" />
        </linearGradient>
      </defs>
      <rect width="960" height="420" fill="url(#morning-signal)" />
      {/* Green Wind Hills */}
      <polygon
        points="0,310 240,224 510,278 760,218 960,282 960,420 0,420"
        fill="#6cc437"
      />
      <polygon points="0,350 320,286 640,322 960,282 960,420 0,420" fill="#529f29" />

      {/* Halted Windmills on the hills */}
      {[210, 320].map((mx, idx) => (
        <g key={mx} transform={`translate(${mx} ${idx === 0 ? 242 : 262})`}>
          <polygon points="-10,6 -5,-58 5,-58 10,6" fill="#faf4e6" />
          <polygon points="-8,-58 0,-70 8,-58" fill="#c25b3f" />
          <line x1="0" y1="-52" x2="-36" y2="-76" stroke="#fcf7eb" strokeWidth="5" />
          <line x1="0" y1="-52" x2="36" y2="-28" stroke="#fcf7eb" strokeWidth="5" />
          <line x1="0" y1="-52" x2="24" y2="-88" stroke="#d8cfc0" strokeWidth="5" />
          <line x1="0" y1="-52" x2="-24" y2="-16" stroke="#d8cfc0" strokeWidth="5" />
          <circle cx="0" cy="-52" r="5" fill="#e09242" />
        </g>
      ))}

      {/* Glowing Orange Crystal Trail Pulse (Nimbo's Signal) */}
      <g transform="translate(690 270)">
        <circle
          cx="0"
          cy="-24"
          r="76"
          fill="#f39c38"
          opacity="0.2"
          className="anim-water"
        />
        <circle
          cx="0"
          cy="-24"
          r="46"
          fill="#f39c38"
          opacity="0.34"
          className="anim-water"
        />
        {/* Faceted orange data crystals */}
        <polygon points="-46,16 -34,-18 -20,16" fill="#e09242" />
        <polygon points="-10,24 6,-44 24,24" fill="#f5a94c" />
        <polygon points="6,-44 24,24 34,12" fill="#c76e1f" />
        <polygon points="30,18 44,-14 58,18" fill="#e09242" />
        {/* Hint of Nimbo's warm cloud silhouette */}
        <g transform="translate(4 -54)" className="anim-mote">
          <polygon
            points="-18,4 -12,-14 0,-20 14,-14 20,4 10,14 -10,14"
            fill="#f5a94c"
            stroke="#a65214"
            strokeWidth="2"
          />
          <circle cx="-6" cy="-2" r="2.2" fill="#2c1b0e" />
          <circle cx="6" cy="-2" r="2.2" fill="#2c1b0e" />
        </g>
      </g>
    </g>
  );
}
