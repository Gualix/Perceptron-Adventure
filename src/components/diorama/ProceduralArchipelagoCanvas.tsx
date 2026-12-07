import { useEffect, useMemo, useRef } from 'react';
import type { DioramaPalette, UiThemeMode } from '../../core/settings';
import {
  DEFAULT_BACKDROP_SEED,
  generateArchipelagoBlueprint,
  getBackdropColorProfile,
  type BackdropColorProfile,
  type ProceduralArchipelagoBlueprint,
  type Vec2,
} from '../../core/proceduralBackdrop';

interface ProceduralArchipelagoCanvasProps {
  readonly palette: DioramaPalette;
  readonly uiTheme: UiThemeMode;
  readonly reducedMotion: boolean;
  readonly ariaLabel: string;
  readonly seed?: number;
}

function drawPolygon(
  ctx: CanvasRenderingContext2D,
  points: readonly Vec2[],
  fillStyle: string
) {
  if (points.length < 3) return;
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i += 1) {
    ctx.lineTo(points[i].x, points[i].y);
  }
  ctx.closePath();
  ctx.fillStyle = fillStyle;
  ctx.fill();
}

function drawFacetedCloud(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  lobes: readonly { dx: number; dy: number; rx: number; ry: number }[],
  colors: BackdropColorProfile
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  // Flat underside shadow band
  ctx.fillStyle = colors.cloudShadow;
  ctx.beginPath();
  ctx.moveTo(-78, 12);
  ctx.lineTo(78, 12);
  ctx.lineTo(60, 24);
  ctx.lineTo(-56, 24);
  ctx.closePath();
  ctx.fill();

  // Faceted hexagonal cloud puffs
  for (const lobe of lobes) {
    const pts: Vec2[] = [
      { x: lobe.dx - lobe.rx, y: lobe.dy + lobe.ry * 0.45 },
      { x: lobe.dx - lobe.rx * 0.55, y: lobe.dy - lobe.ry * 0.85 },
      { x: lobe.dx + lobe.rx * 0.12, y: lobe.dy - lobe.ry },
      { x: lobe.dx + lobe.rx * 0.72, y: lobe.dy - lobe.ry * 0.52 },
      { x: lobe.dx + lobe.rx, y: lobe.dy + lobe.ry * 0.45 },
      { x: lobe.dx, y: lobe.dy + lobe.ry * 0.65 },
    ];
    drawPolygon(ctx, pts, colors.cloudTop);

    // Subtle shaded bottom facet
    drawPolygon(
      ctx,
      [
        { x: lobe.dx - lobe.rx, y: lobe.dy + lobe.ry * 0.45 },
        { x: lobe.dx + lobe.rx, y: lobe.dy + lobe.ry * 0.45 },
        { x: lobe.dx + lobe.rx * 0.4, y: lobe.dy + lobe.ry * 0.78 },
        { x: lobe.dx - lobe.rx * 0.5, y: lobe.dy + lobe.ry * 0.72 },
      ],
      colors.cloudShadow
    );
  }
  ctx.restore();
}

function drawLowPolyTree(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  kind: 'pine' | 'broadleaf',
  color: string,
  shade: string,
  timber: string
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // Trunk
  ctx.fillStyle = timber;
  ctx.fillRect(-2.5, -12, 5, 14);

  if (kind === 'pine') {
    // 2 stacked faceted pine cones with sunlit left / shaded right
    drawPolygon(
      ctx,
      [
        { x: 0, y: -38 },
        { x: -13, y: -18 },
        { x: 0, y: -15 },
      ],
      color
    );
    drawPolygon(
      ctx,
      [
        { x: 0, y: -38 },
        { x: 13, y: -18 },
        { x: 0, y: -15 },
      ],
      shade
    );
    drawPolygon(
      ctx,
      [
        { x: 0, y: -28 },
        { x: -16, y: -9 },
        { x: 0, y: -6 },
      ],
      color
    );
    drawPolygon(
      ctx,
      [
        { x: 0, y: -28 },
        { x: 16, y: -9 },
        { x: 0, y: -6 },
      ],
      shade
    );
  } else {
    // Faceted octahedral crown
    drawPolygon(
      ctx,
      [
        { x: 0, y: -36 },
        { x: -14, y: -24 },
        { x: -10, y: -11 },
        { x: 0, y: -10 },
      ],
      color
    );
    drawPolygon(
      ctx,
      [
        { x: 0, y: -36 },
        { x: 14, y: -24 },
        { x: 10, y: -11 },
        { x: 0, y: -10 },
      ],
      shade
    );
  }

  ctx.restore();
}

function drawCottage(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  roofColor: string,
  greenShutters: boolean,
  colors: BackdropColorProfile
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // Soft ground contact shadow
  ctx.fillStyle = 'rgba(10, 24, 20, 0.22)';
  ctx.beginPath();
  ctx.ellipse(0, 2, 22, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  // Left sunlit wall & right shaded wall
  drawPolygon(
    ctx,
    [
      { x: -17, y: -16 },
      { x: 2, y: -12 },
      { x: 2, y: 2 },
      { x: -17, y: -2 },
    ],
    colors.wallLight
  );
  drawPolygon(
    ctx,
    [
      { x: 2, y: -12 },
      { x: 18, y: -17 },
      { x: 18, y: -3 },
      { x: 2, y: 2 },
    ],
    colors.wallShade
  );

  // Pitched Low Poly roof
  drawPolygon(
    ctx,
    [
      { x: -21, y: -15 },
      { x: -7, y: -29 },
      { x: 5, y: -11 },
    ],
    roofColor
  );
  drawPolygon(
    ctx,
    [
      { x: -7, y: -29 },
      { x: 11, y: -32 },
      { x: 22, y: -17 },
      { x: 5, y: -11 },
    ],
    colors.timber
  );
  drawPolygon(
    ctx,
    [
      { x: -7, y: -29 },
      { x: 11, y: -32 },
      { x: 19, y: -18 },
      { x: 5, y: -13 },
    ],
    roofColor
  );

  // Glowing window & optional green shutters (Casa de las Ventanas Verdes)
  if (greenShutters) {
    ctx.fillStyle = colors.shutterGreen;
    ctx.fillRect(-13, -12, 10, 7);
  }
  ctx.fillStyle = colors.windowGlow;
  ctx.fillRect(-11, -11, 6, 5);
  ctx.fillRect(8, -11, 5, 5);

  ctx.restore();
}

function drawWindmill(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  angle: number,
  colors: BackdropColorProfile
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // Faceted stone-and-timber tapered tower
  drawPolygon(
    ctx,
    [
      { x: -9, y: 0 },
      { x: -5, y: -44 },
      { x: 1, y: -44 },
      { x: 2, y: 0 },
    ],
    colors.wallLight
  );
  drawPolygon(
    ctx,
    [
      { x: 1, y: -44 },
      { x: 6, y: -44 },
      { x: 10, y: 0 },
      { x: 2, y: 0 },
    ],
    colors.wallShade
  );
  // Conical cap
  drawPolygon(
    ctx,
    [
      { x: -7, y: -44 },
      { x: 0, y: -55 },
      { x: 8, y: -44 },
    ],
    colors.roofPalette[0]
  );

  // Rotating 4-blade Low Poly sails
  ctx.save();
  ctx.translate(0, -40);
  ctx.rotate(angle);
  for (let i = 0; i < 4; i += 1) {
    ctx.rotate(Math.PI / 2);
    ctx.fillStyle = colors.timber;
    ctx.fillRect(-1.3, 0, 2.6, 30);
    drawPolygon(
      ctx,
      [
        { x: 1.5, y: 5 },
        { x: 10, y: 8 },
        { x: 8, y: 28 },
        { x: 1.5, y: 26 },
      ],
      colors.sailCloth
    );
  }
  // Glowing turquoise Root Network hub
  ctx.beginPath();
  ctx.arc(0, 0, 4.2, 0, Math.PI * 2);
  ctx.fillStyle = colors.crystalBright;
  ctx.fill();
  ctx.restore();

  ctx.restore();
}

function drawBeaconCrystal(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  time: number,
  colors: BackdropColorProfile
) {
  const floatOffset = Math.sin(time * 1.6) * 5;

  ctx.save();
  ctx.translate(x, y);

  // Stone dais pedestal
  drawPolygon(
    ctx,
    [
      { x: -24, y: 6 },
      { x: -16, y: -3 },
      { x: 16, y: -3 },
      { x: 24, y: 6 },
      { x: 0, y: 12 },
    ],
    colors.wallShade
  );
  drawPolygon(
    ctx,
    [
      { x: -16, y: -3 },
      { x: 0, y: -7 },
      { x: 16, y: -3 },
      { x: 0, y: 2 },
    ],
    colors.wallLight
  );

  // Orbiting discreet antique-gold ring (zero luminous halo)
  ctx.save();
  ctx.translate(0, -36 + floatOffset);
  ctx.rotate(Math.sin(time * 0.8) * 0.14);
  ctx.strokeStyle = colors.moteGold;
  ctx.globalAlpha = 0.62;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(0, 0, 26, 8.5, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Central faceted obelisk crystal
  const cy = -38 + floatOffset;
  drawPolygon(
    ctx,
    [
      { x: 0, y: cy - 30 },
      { x: -12, y: cy },
      { x: 0, y: cy + 22 },
    ],
    colors.crystalCore
  );
  drawPolygon(
    ctx,
    [
      { x: 0, y: cy - 30 },
      { x: 12, y: cy },
      { x: 0, y: cy + 22 },
    ],
    colors.crystalBright
  );

  ctx.restore();
}

function renderProceduralScene(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  time: number,
  pointerX: number,
  pointerY: number,
  blueprint: ProceduralArchipelagoBlueprint,
  colors: BackdropColorProfile
) {
  ctx.clearRect(0, 0, width, height);

  // 1. Multi-stop Atmospheric Sky Gradient
  const skyGrad = ctx.createLinearGradient(0, 0, 0, height);
  skyGrad.addColorStop(0, colors.skyTop);
  skyGrad.addColorStop(0.56, colors.skyMid);
  skyGrad.addColorStop(1, colors.skyHorizon);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, width, height);

  // 2. Twinkling Procedural Stars
  if (colors.starOpacity > 0.05) {
    for (const star of blueprint.stars) {
      const twinkle = 0.45 + 0.55 * Math.sin(time * star.twinkleSpeed + star.phase);
      ctx.globalAlpha = colors.starOpacity * twinkle;
      ctx.fillStyle = colors.starColor;
      ctx.beginPath();
      ctx.arc(star.x * width, star.y * height, star.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // 3. Matte Celestial Disc (strict Minimal Soft Neumorphism — zero radial glow halo)
  const sunX = width * 0.77 + pointerX * 8;
  const sunY = height * 0.2 + pointerY * 6;
  const orbRadius = Math.max(22, Math.min(width, height) * 0.04);

  ctx.fillStyle = colors.sunOrb;
  ctx.beginPath();
  ctx.arc(sunX, sunY, orbRadius, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.strokeStyle = colors.sunOrb;
  ctx.globalAlpha = 0.24;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(sunX, sunY, orbRadius * 1.38, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // 4. Distant Background Clouds (Depth 0)
  for (const cloud of blueprint.clouds) {
    if (cloud.depth !== 0) continue;
    const wrappedX = ((cloud.x + time * cloud.speed) % 1.24) - 0.12;
    drawFacetedCloud(
      ctx,
      wrappedX * width + pointerX * 10,
      cloud.y * height + pointerY * 5,
      cloud.scale * Math.min(1.15, width / 1280),
      cloud.lobes,
      colors
    );
  }

  // 5. Distant Floating Islets (Atmospheric Perspective Layer)
  for (const islet of blueprint.distantIslets) {
    const bob = Math.sin(time * 0.75 + islet.bobPhase) * 5;
    const cx = islet.cx * width + pointerX * 14;
    const cy = islet.cy * height + bob + pointerY * 8;
    const hw = (islet.width * width) / 2;
    const hh = islet.height * height;

    // Faceted rock cone
    drawPolygon(
      ctx,
      [
        { x: cx - hw, y: cy },
        { x: cx + hw, y: cy },
        { x: cx + hw * 0.28, y: cy + hh },
        { x: cx - hw * 0.32, y: cy + hh * 0.82 },
      ],
      colors.distantRock
    );
    // Grass cap
    drawPolygon(
      ctx,
      [
        { x: cx - hw * 1.04, y: cy },
        { x: cx - hw * 0.35, y: cy - hh * 0.28 },
        { x: cx + hw * 0.42, y: cy - hh * 0.22 },
        { x: cx + hw * 1.04, y: cy },
        { x: cx, y: cy + hh * 0.12 },
      ],
      colors.distantGrass
    );
    // Optional distant crystal spire
    if (islet.hasSpire) {
      drawPolygon(
        ctx,
        [
          { x: cx, y: cy - hh * 0.85 },
          { x: cx - 6, y: cy - hh * 0.2 },
          { x: cx + 6, y: cy - hh * 0.2 },
        ],
        colors.crystalBright
      );
    }
  }

  // 5b. Mid-Sky Drifting Clouds (Depth 1 — strictly behind foreground island & cottages)
  for (const cloud of blueprint.clouds) {
    if (cloud.depth !== 1) continue;
    const wrappedX = ((cloud.x + time * cloud.speed) % 1.28) - 0.14;
    drawFacetedCloud(
      ctx,
      wrappedX * width + pointerX * 16,
      cloud.y * height + pointerY * 7,
      cloud.scale * Math.min(1.12, width / 1280),
      cloud.lobes,
      colors
    );
  }

  // 6. Gliding Sky Birds
  ctx.strokeStyle = colors.birdColor;
  ctx.lineWidth = 1.8;
  for (const bird of blueprint.birds) {
    const bx = (((bird.x + time * bird.speed) % 1.16) - 0.08) * width;
    const by = bird.y * height + Math.sin(time * 1.4 + bird.flapPhase) * 6;
    const wing = Math.sin(time * 6.5 + bird.flapPhase) * 5.5 * bird.scale;
    const span = 9 * bird.scale;
    ctx.beginPath();
    ctx.moveTo(bx - span, by - wing);
    ctx.quadraticCurveTo(bx - span * 0.4, by - 4, bx, by);
    ctx.quadraticCurveTo(bx + span * 0.4, by - 4, bx + span, by - wing);
    ctx.stroke();
  }

  // 7. Hero Island (Aldea Brisa) & Companion Satellite Islet
  const scaleFactor = Math.max(0.68, Math.min(1.18, width / 1360));
  const heroBob = Math.sin(time * 0.9) * 6;
  const satBob = Math.sin(time * 0.82 + 1.8) * 7;

  const hx = blueprint.heroCenter.x * width + pointerX * 22;
  const hy = blueprint.heroCenter.y * height + heroBob + pointerY * 12;
  const sx = blueprint.satelliteCenter.x * width + pointerX * 18;
  const sy = blueprint.satelliteCenter.y * height + satBob + pointerY * 10;

  // 7a. Catenary Suspension Bridge linking Aldea Brisa to Satellite Islet
  const bridgeStart = { x: hx + width * 0.2, y: hy - height * 0.025 };
  const bridgeEnd = { x: sx - width * 0.068, y: sy - height * 0.01 };
  const bridgeMid = {
    x: (bridgeStart.x + bridgeEnd.x) / 2,
    y: Math.max(bridgeStart.y, bridgeEnd.y) + 26 * scaleFactor,
  };
  ctx.strokeStyle = colors.timber;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(bridgeStart.x, bridgeStart.y);
  ctx.quadraticCurveTo(bridgeMid.x, bridgeMid.y, bridgeEnd.x, bridgeEnd.y);
  ctx.stroke();

  // Golden bridge lantern dots
  for (let i = 1; i <= 5; i += 1) {
    const t = i / 6;
    const inv = 1 - t;
    const lx =
      inv * inv * bridgeStart.x + 2 * inv * t * bridgeMid.x + t * t * bridgeEnd.x;
    const ly =
      inv * inv * bridgeStart.y + 2 * inv * t * bridgeMid.y + t * t * bridgeEnd.y;
    ctx.fillStyle = colors.moteGold;
    ctx.beginPath();
    ctx.arc(lx, ly - 3, 2.3 * scaleFactor, 0, Math.PI * 2);
    ctx.fill();
  }

  // 7b. Companion Satellite Islet
  const satPts = blueprint.satelliteCliffProfile.map((p) => ({
    x: sx + p.x * width,
    y: sy + p.y * height,
  }));
  drawPolygon(ctx, satPts, colors.rockMid);
  // Shaded right cliff facet
  drawPolygon(ctx, [satPts[2], satPts[3], satPts[4], { x: sx, y: sy }], colors.rockDeep);
  // Satellite meadow top
  drawPolygon(
    ctx,
    [
      { x: sx - width * 0.088, y: sy + 2 },
      { x: sx - width * 0.03, y: sy - height * 0.032 },
      { x: sx + width * 0.035, y: sy - height * 0.028 },
      { x: sx + width * 0.085, y: sy + 2 },
      { x: sx, y: sy + height * 0.018 },
    ],
    colors.grassMid
  );
  drawLowPolyTree(
    ctx,
    sx + width * 0.028,
    sy - height * 0.012,
    0.9 * scaleFactor,
    'pine',
    colors.treePalette[0],
    colors.treeShade,
    colors.timber
  );
  drawCottage(
    ctx,
    sx - width * 0.018,
    sy - height * 0.008,
    0.72 * scaleFactor,
    colors.roofPalette[2],
    false,
    colors
  );

  // 7c. Hero Island Hanging Root Network Energy Crystals
  for (const shard of blueprint.underCrystals) {
    const cx = hx + shard.dx * width;
    const cy = hy + shard.dy * height;
    const w = shard.width * scaleFactor;
    const len = shard.length * scaleFactor;
    const alpha = 0.72 + 0.28 * Math.sin(time * 2.2 + shard.pulsePhase);

    ctx.save();
    ctx.globalAlpha = alpha;
    drawPolygon(
      ctx,
      [
        { x: cx - w * 0.5, y: cy },
        { x: cx, y: cy + len },
        { x: cx, y: cy - 4 },
      ],
      colors.crystalCore
    );
    drawPolygon(
      ctx,
      [
        { x: cx + w * 0.5, y: cy },
        { x: cx, y: cy + len },
        { x: cx, y: cy - 4 },
      ],
      colors.crystalBright
    );
    ctx.restore();
  }

  // 7d. Hero Island Multi-Strata Faceted Cliff Underside
  const cliffPts = blueprint.heroCliffProfile.map((p) => ({
    x: hx + p.x * width,
    y: hy + p.y * height,
  }));
  drawPolygon(ctx, cliffPts, colors.rockMid);

  // Faceted left sunlit rock strata
  drawPolygon(
    ctx,
    [
      cliffPts[0],
      cliffPts[1],
      cliffPts[2],
      { x: hx - width * 0.03, y: hy + height * 0.08 },
    ],
    colors.rockTop
  );
  // Faceted deep central keel
  drawPolygon(
    ctx,
    [
      cliffPts[2],
      cliffPts[3],
      cliffPts[4],
      { x: hx + width * 0.02, y: hy + height * 0.07 },
      { x: hx - width * 0.04, y: hy + height * 0.08 },
    ],
    colors.rockDeep
  );
  // Faceted right shadow cliff
  drawPolygon(
    ctx,
    [
      cliffPts[4],
      cliffPts[5],
      cliffPts[6],
      cliffPts[7],
      { x: hx + width * 0.06, y: hy + height * 0.05 },
    ],
    colors.rockDeep
  );

  // 7e. Hero Island Undulating Emerald Meadow & Terraces
  drawPolygon(
    ctx,
    [
      { x: hx - width * 0.24, y: hy + 4 },
      { x: hx - width * 0.16, y: hy - height * 0.075 },
      { x: hx - width * 0.04, y: hy - height * 0.095 },
      { x: hx + width * 0.08, y: hy - height * 0.082 },
      { x: hx + width * 0.18, y: hy - height * 0.055 },
      { x: hx + width * 0.245, y: hy + 4 },
      { x: hx + width * 0.12, y: hy + height * 0.036 },
      { x: hx - width * 0.06, y: hy + height * 0.044 },
    ],
    colors.grassMid
  );

  // Sunlit left highland facet
  drawPolygon(
    ctx,
    [
      { x: hx - width * 0.22, y: hy },
      { x: hx - width * 0.15, y: hy - height * 0.072 },
      { x: hx - width * 0.03, y: hy - height * 0.09 },
      { x: hx - width * 0.01, y: hy + height * 0.012 },
      { x: hx - width * 0.14, y: hy + height * 0.025 },
    ],
    colors.grassLight
  );

  // Shaded lower rim lip
  drawPolygon(
    ctx,
    [
      { x: hx - width * 0.23, y: hy + 2 },
      { x: hx - width * 0.06, y: hy + height * 0.032 },
      { x: hx + width * 0.12, y: hy + height * 0.026 },
      { x: hx + width * 0.24, y: hy + 2 },
      { x: hx + width * 0.12, y: hy + height * 0.044 },
      { x: hx - width * 0.06, y: hy + height * 0.05 },
    ],
    colors.grassDark
  );

  // Sandy village path curving around the plaza
  drawPolygon(
    ctx,
    [
      { x: hx - width * 0.12, y: hy - height * 0.012 },
      { x: hx - width * 0.02, y: hy - height * 0.026 },
      { x: hx + width * 0.11, y: hy - height * 0.014 },
      { x: hx + width * 0.13, y: hy + height * 0.004 },
      { x: hx - width * 0.01, y: hy - height * 0.008 },
      { x: hx - width * 0.11, y: hy + height * 0.006 },
    ],
    colors.pathSand
  );

  // 7f. Highland Lagoon & Animated Cascading Waterfall
  const wfX = hx + width * 0.045;
  const wfY = hy + height * 0.022;
  drawPolygon(
    ctx,
    [
      { x: hx - width * 0.02, y: hy - height * 0.008 },
      { x: hx + width * 0.055, y: hy - height * 0.016 },
      { x: hx + width * 0.088, y: hy + height * 0.01 },
      { x: hx + width * 0.03, y: hy + height * 0.026 },
    ],
    colors.waterTop
  );
  // Shimmering lagoon highlight
  drawPolygon(
    ctx,
    [
      { x: hx + width * 0.005, y: hy - height * 0.004 },
      { x: hx + width * 0.048, y: hy - height * 0.008 },
      { x: hx + width * 0.058, y: hy + height * 0.005 },
      { x: hx + width * 0.018, y: hy + height * 0.008 },
    ],
    colors.waterGlow
  );

  // Waterfall stream pouring off island edge
  const fallLen = height * 0.25;
  const wfGrad = ctx.createLinearGradient(wfX, wfY, wfX, wfY + fallLen);
  wfGrad.addColorStop(0, colors.waterTop);
  wfGrad.addColorStop(0.55, colors.waterGlow);
  wfGrad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = wfGrad;
  ctx.fillRect(wfX - 11 * scaleFactor, wfY, 22 * scaleFactor, fallLen);

  // Animated waterfall foam streaks
  ctx.fillStyle = colors.waterfallFoam;
  for (let i = 0; i < 6; i += 1) {
    const progress = (time * 0.55 + i / 6) % 1;
    const streakY = wfY + progress * fallLen * 0.85;
    const streakX = wfX + ((i % 3) - 1) * 5.5 * scaleFactor;
    ctx.globalAlpha = 1 - progress;
    ctx.fillRect(streakX - 1.5, streakY, 3 * scaleFactor, 18 * scaleFactor);
  }
  ctx.globalAlpha = 1;

  // 7g. Procedural Trees, Windmills, Cottages & Central Root Network Beacon (depth sorted)
  for (const tree of blueprint.trees) {
    if (tree.y < -0.02) {
      drawLowPolyTree(
        ctx,
        hx + tree.x * width,
        hy + tree.y * height,
        tree.scale * scaleFactor,
        tree.kind,
        colors.treePalette[tree.tintIndex],
        colors.treeShade,
        colors.timber
      );
    }
  }

  for (const mill of blueprint.windmills) {
    drawWindmill(
      ctx,
      hx + mill.x * width,
      hy + mill.y * height,
      mill.scale * scaleFactor,
      time * mill.speed + mill.phase,
      colors
    );
  }

  // Central Root Network Beacon Crystal on the village ridge
  drawBeaconCrystal(ctx, hx - width * 0.005, hy - height * 0.048, time, colors);

  for (const cottage of blueprint.cottages) {
    drawCottage(
      ctx,
      hx + cottage.x * width,
      hy + cottage.y * height,
      cottage.scale * scaleFactor,
      colors.roofPalette[cottage.roofTone],
      cottage.greenShutters,
      colors
    );
  }

  for (const tree of blueprint.trees) {
    if (tree.y >= -0.02) {
      drawLowPolyTree(
        ctx,
        hx + tree.x * width,
        hy + tree.y * height,
        tree.scale * scaleFactor,
        tree.kind,
        colors.treePalette[tree.tintIndex],
        colors.treeShade,
        colors.timber
      );
    }
  }

  // 8. Pooled Drifting Golden & Cyan Root Network Motes
  for (const mote of blueprint.motes) {
    const mx = (((mote.x + time * mote.speedX) % 1.08) - 0.04) * width;
    const my = (((mote.y + time * mote.speedY + 1) % 0.92) + 0.04) * height;
    const glowAlpha = 0.35 + 0.6 * (0.5 + 0.5 * Math.sin(time * 2.1 + mote.phase));
    ctx.globalAlpha = glowAlpha;
    ctx.fillStyle = mote.isCyan ? colors.moteCyan : colors.moteGold;
    ctx.beginPath();
    ctx.arc(mx, my, mote.radius * scaleFactor, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // 10. Soft Horizon Atmospheric Mist Band
  const mistGrad = ctx.createLinearGradient(0, height * 0.78, 0, height);
  mistGrad.addColorStop(0, 'rgba(0,0,0,0)');
  mistGrad.addColorStop(1, colors.horizonMist);
  ctx.fillStyle = mistGrad;
  ctx.fillRect(0, height * 0.78, width, height * 0.22);
}

/**
 * 100% Procedural HTML5 Canvas 2D Floating Archipelago Backdrop.
 * Zero Three.js or Babylon.js loaded on cold entry (< 10 KB gzip), full Dark & Light
 * Neumorphic palette harmony, deterministic world seed, and reduced-motion compliant.
 */
export function ProceduralArchipelagoCanvas({
  palette,
  uiTheme,
  reducedMotion,
  ariaLabel,
  seed = DEFAULT_BACKDROP_SEED,
}: ProceduralArchipelagoCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pointerRef = useRef({ targetX: 0, targetY: 0, x: 0, y: 0 });

  const blueprint = useMemo(() => generateArchipelagoBlueprint(seed), [seed]);
  const colors = useMemo(
    () => getBackdropColorProfile(palette, uiTheme),
    [palette, uiTheme]
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return;
    }

    let rafId = 0;
    let elapsed = 0;
    let lastTimestamp = performance.now();
    let logicalWidth = window.innerWidth;
    let logicalHeight = window.innerHeight;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      logicalWidth = Math.max(320, window.innerWidth);
      logicalHeight = Math.max(320, window.innerHeight);
      canvas.width = Math.round(logicalWidth * dpr);
      canvas.height = Math.round(logicalHeight * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      renderProceduralScene(
        ctx,
        logicalWidth,
        logicalHeight,
        elapsed,
        pointerRef.current.x,
        pointerRef.current.y,
        blueprint,
        colors
      );
    };

    const handlePointerMove = (event: PointerEvent) => {
      if (reducedMotion) return;
      pointerRef.current.targetX = (event.clientX / Math.max(1, logicalWidth) - 0.5) * 2;
      pointerRef.current.targetY = (event.clientY / Math.max(1, logicalHeight) - 0.5) * 2;
    };

    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', handlePointerMove, { passive: true });

    if (!reducedMotion) {
      const tick = (now: number) => {
        const dt = Math.min(0.05, Math.max(0, (now - lastTimestamp) / 1000));
        lastTimestamp = now;
        elapsed += dt;

        pointerRef.current.x +=
          (pointerRef.current.targetX - pointerRef.current.x) * Math.min(1, dt * 3.5);
        pointerRef.current.y +=
          (pointerRef.current.targetY - pointerRef.current.y) * Math.min(1, dt * 3.5);

        renderProceduralScene(
          ctx,
          logicalWidth,
          logicalHeight,
          elapsed,
          pointerRef.current.x,
          pointerRef.current.y,
          blueprint,
          colors
        );
        rafId = window.requestAnimationFrame(tick);
      };
      rafId = window.requestAnimationFrame(tick);
    }

    return () => {
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', handlePointerMove);
      if (rafId) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, [blueprint, colors, reducedMotion]);

  return (
    <div
      className="fixed inset-0 -z-10 overflow-hidden select-none pointer-events-none"
      aria-hidden="true"
    >
      <canvas
        ref={canvasRef}
        role="img"
        aria-label={ariaLabel}
        data-testid="procedural-backdrop-canvas"
        data-theme={uiTheme}
        data-palette={palette}
        data-finish="minimal-soft-matte"
        data-seed={seed}
        className="block h-full w-full"
      />
    </div>
  );
}
