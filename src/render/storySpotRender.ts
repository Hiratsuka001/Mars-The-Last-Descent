import type { PlacedStorySpot } from '../world/placement';

/**
 * Procedural pixel-art micro-scene renderer for the 8 Martian Story Spot types.
 * Each micro-scene spans roughly 3x2 to 3x3 tiles (48x32 to 48x48 px) in crisp retro pixel style.
 */
export function drawStorySpot(
  c: CanvasRenderingContext2D,
  spot: PlacedStorySpot,
  time: number,
  isDiscovered: boolean,
): void {
  c.save();
  const x = Math.round(spot.worldX);
  const y = Math.round(spot.worldY);

  switch (spot.kind) {
    case 'bedrock_patch':
      drawBedrockPatch(c, x, y);
      break;
    case 'fresh_crater':
      drawFreshCrater(c, x, y);
      break;
    case 'frost_edge':
      drawFrostEdge(c, x, y, time);
      break;
    case 'layered_sediment':
      drawLayeredSediment(c, x, y);
      break;
    case 'dust_devil_tracks':
      drawDustDevilTracks(c, x, y);
      break;
    case 'rsl_streak':
      drawRslStreak(c, x, y);
      break;
    case 'mineral_vein':
      drawMineralVein(c, x, y);
      break;
    case 'polygon_permafrost':
      drawPolygonPermafrost(c, x, y);
      break;
  }

  // Subtle ambient pulse ring when undiscovered so explorers notice the micro-scene
  if (!isDiscovered) {
    const pulse = (Math.sin(time * 0.005 + spot.tileX) + 1) * 0.5;
    c.strokeStyle = `rgba(251, 191, 36, ${0.18 + pulse * 0.28})`;
    c.lineWidth = 1;
    c.beginPath();
    c.ellipse(x, y - 4, 21 + pulse * 2, 11 + pulse, 0, 0, Math.PI * 2);
    c.stroke();
  }

  c.restore();
}

function drawBedrockPatch(c: CanvasRenderingContext2D, x: number, y: number): void {
  // Exposed dark grey-brown basalt slabs swept clean of red dust
  c.fillStyle = '#44403c';
  c.fillRect(x - 18, y - 12, 36, 18);
  c.fillStyle = '#57534e';
  c.fillRect(x - 15, y - 10, 14, 7);
  c.fillRect(x + 2, y - 8, 12, 8);
  c.fillRect(x - 10, y - 2, 18, 5);
  // Crisp wind-scoured parallel striations
  c.fillStyle = '#78716c';
  for (let i = -12; i <= 10; i += 5) {
    c.fillRect(x + i, y - 9, 4, 1);
    c.fillRect(x + i - 2, y - 4, 5, 1);
  }
  // Fracture dark cracks
  c.fillStyle = '#1c1917';
  c.fillRect(x - 1, y - 11, 1, 16);
  c.fillRect(x - 16, y - 3, 32, 1);
  // Highlight lip
  c.fillStyle = '#a8a29e';
  c.fillRect(x - 14, y - 10, 8, 1);
  c.fillRect(x + 3, y - 8, 7, 1);
}

function drawFreshCrater(c: CanvasRenderingContext2D, x: number, y: number): void {
  // Pale radial ejecta rays
  c.fillStyle = 'rgba(254, 215, 170, 0.42)';
  const rays = [
    [-22, -14], [18, -12], [-20, 6], [19, 5], [0, -18], [-8, 8], [10, -16],
  ];
  for (const [rx, ry] of rays) {
    c.fillRect(x + Math.round(rx * 0.5), y - 4 + Math.round(ry * 0.5), 3, 2);
    c.fillRect(x + rx, y - 4 + ry, 4, 2);
  }
  // Raised ejecta rim
  c.fillStyle = '#9a3412';
  c.beginPath();
  c.ellipse(x, y - 4, 15, 9, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#ea580c';
  c.beginPath();
  c.ellipse(x, y - 5, 13, 7.5, 0, 0, Math.PI * 2);
  c.fill();
  // Deep shadow bowl
  c.fillStyle = '#431407';
  c.beginPath();
  c.ellipse(x, y - 4, 9, 5, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#1c0a04';
  c.beginPath();
  c.ellipse(x + 1, y - 3, 6, 3, 0, 0, Math.PI * 2);
  c.fill();
  // Rim glint
  c.fillStyle = '#fed7aa';
  c.fillRect(x - 8, y - 11, 10, 1);
}

function drawFrostEdge(c: CanvasRenderingContext2D, x: number, y: number, time: number): void {
  // Cold dark ground margin + white/cyan crystalline frost sheet
  c.fillStyle = 'rgba(15, 23, 42, 0.25)';
  c.beginPath();
  c.ellipse(x, y - 3, 18, 9, 0, 0, Math.PI * 2);
  c.fill();

  c.fillStyle = '#bae6fd';
  c.fillRect(x - 15, y - 10, 30, 11);
  c.fillStyle = '#e0f2fe';
  c.fillRect(x - 12, y - 9, 24, 8);
  c.fillStyle = '#ffffff';
  c.fillRect(x - 8, y - 7, 15, 4);
  // Frost crystals along edge
  c.fillStyle = '#7dd3fc';
  c.fillRect(x - 17, y - 6, 3, 2);
  c.fillRect(x + 14, y - 8, 3, 2);
  c.fillRect(x - 4, y + 1, 5, 2);

  const sparkle = (Math.sin(time * 0.008 + x) + 1) * 0.5;
  if (sparkle > 0.5) {
    c.fillStyle = '#ffffff';
    c.fillRect(x - 5, y - 8, 2, 2);
    c.fillRect(x + 6, y - 5, 2, 2);
  }
}

function drawLayeredSediment(c: CanvasRenderingContext2D, x: number, y: number): void {
  // Soft contact shadow
  c.fillStyle = 'rgba(0, 0, 0, 0.28)';
  c.beginPath();
  c.ellipse(x, y - 1, 20, 6, 0, 0, Math.PI * 2);
  c.fill();
  // Stepped sedimentary rock strata block (bottom to top)
  c.fillStyle = '#7c2d12';
  c.fillRect(x - 18, y - 12, 36, 10);
  c.fillStyle = '#9a3412';
  c.fillRect(x - 16, y - 16, 32, 6);
  c.fillStyle = '#c2410c';
  c.fillRect(x - 14, y - 20, 26, 5);
  c.fillStyle = '#ea580c';
  c.fillRect(x - 11, y - 23, 20, 4);
  // Pale sulfate/mudstone bedding laminae
  c.fillStyle = '#fed7aa';
  c.fillRect(x - 15, y - 14, 28, 1);
  c.fillRect(x - 12, y - 19, 22, 1);
  c.fillStyle = '#fdba74';
  c.fillRect(x - 17, y - 8, 32, 1);
  c.fillRect(x - 9, y - 23, 16, 1);
}

function drawDustDevilTracks(c: CanvasRenderingContext2D, x: number, y: number): void {
  // Dark criss-crossing wind ribbons where bright surface dust was stripped away
  c.strokeStyle = 'rgba(67, 20, 7, 0.65)';
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(x - 20, y - 10);
  c.quadraticCurveTo(x - 4, y - 2, x + 18, y - 12);
  c.stroke();

  c.strokeStyle = 'rgba(87, 30, 12, 0.58)';
  c.lineWidth = 2.5;
  c.beginPath();
  c.moveTo(x - 16, y + 4);
  c.quadraticCurveTo(x + 2, y - 12, x + 20, y + 2);
  c.stroke();

  c.strokeStyle = 'rgba(41, 12, 4, 0.45)';
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(x - 6, y - 16);
  c.quadraticCurveTo(x + 6, y - 4, x - 10, y + 6);
  c.stroke();
}

function drawRslStreak(c: CanvasRenderingContext2D, x: number, y: number): void {
  // Stepped rocky scarp with dark narrow downhill streaks
  c.fillStyle = 'rgba(0, 0, 0, 0.25)';
  c.beginPath();
  c.ellipse(x, y - 1, 20, 5, 0, 0, Math.PI * 2);
  c.fill();

  c.fillStyle = '#7c2d12';
  c.fillRect(x - 18, y - 18, 36, 16);
  c.fillStyle = '#9a3412';
  c.fillRect(x - 16, y - 22, 32, 7);
  c.fillStyle = '#c2410c';
  c.fillRect(x - 14, y - 24, 28, 3);
  c.fillStyle = '#fb923c';
  c.fillRect(x - 13, y - 24, 24, 1);

  // Dark narrow RSL streaks running vertically down the scarp face
  c.fillStyle = '#290d05';
  c.fillRect(x - 10, y - 21, 2, 16);
  c.fillRect(x - 9, y - 10, 1, 8);
  c.fillRect(x - 2, y - 22, 2, 19);
  c.fillRect(x + 6, y - 20, 2, 15);
  c.fillRect(x + 12, y - 19, 1, 13);
}

function drawMineralVein(c: CanvasRenderingContext2D, x: number, y: number): void {
  // Fractured dark mudstone base with bright gypsum/silica veins
  c.fillStyle = '#57534e';
  c.beginPath();
  c.ellipse(x, y - 4, 18, 9, 0, 0, Math.PI * 2);
  c.fill();

  c.strokeStyle = '#e0f2fe';
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(x - 14, y - 8);
  c.lineTo(x - 3, y - 4);
  c.lineTo(x + 12, y - 9);
  c.moveTo(x - 3, y - 4);
  c.lineTo(x + 5, y + 3);
  c.moveTo(x - 10, y + 2);
  c.lineTo(x + 10, y - 2);
  c.stroke();

  c.fillStyle = '#ffffff';
  c.fillRect(x - 4, y - 5, 3, 2);
  c.fillRect(x + 5, y - 7, 2, 2);
}

function drawPolygonPermafrost(c: CanvasRenderingContext2D, x: number, y: number): void {
  // Honeycomb thermal-contraction polygon cracks rimmed with frost
  c.strokeStyle = '#0284c7';
  c.lineWidth = 1.5;
  c.beginPath();
  // Central hexagon
  c.moveTo(x - 6, y - 9);
  c.lineTo(x + 5, y - 9);
  c.lineTo(x + 10, y - 3);
  c.lineTo(x + 5, y + 3);
  c.lineTo(x - 6, y + 3);
  c.lineTo(x - 11, y - 3);
  c.closePath();
  // Radiating polygon edges
  c.moveTo(x - 6, y - 9);
  c.lineTo(x - 13, y - 14);
  c.moveTo(x + 5, y - 9);
  c.lineTo(x + 13, y - 14);
  c.moveTo(x + 10, y - 3);
  c.lineTo(x + 18, y - 3);
  c.moveTo(x - 11, y - 3);
  c.lineTo(x - 19, y - 3);
  c.moveTo(x + 5, y + 3);
  c.lineTo(x + 12, y + 8);
  c.moveTo(x - 6, y + 3);
  c.lineTo(x - 13, y + 8);
  c.stroke();

  // Frost highlights along crack intersections
  c.fillStyle = '#e0f2fe';
  c.fillRect(x - 6, y - 9, 2, 2);
  c.fillRect(x + 5, y - 9, 2, 2);
  c.fillRect(x + 9, y - 4, 2, 2);
  c.fillRect(x - 11, y - 4, 2, 2);
}

/**
 * Renders the grounded Ares-IV Precursor Homing Beacon diorama on the Martian regolith.
 */
export function drawMysteryBeaconScene(
  c: CanvasRenderingContext2D,
  worldX: number,
  worldY: number,
  time: number,
  isDiscovered: boolean,
  reduceMotion: boolean,
): void {
  const x = Math.round(worldX);
  const y = Math.round(worldY);
  const pulse = reduceMotion ? 0.65 : (Math.sin(time * 0.007) + 1) * 0.5;

  c.save();

  // Retro-thruster scorched soil apron + protective parachute cover shroud
  c.fillStyle = 'rgba(28, 10, 6, 0.55)';
  c.beginPath();
  c.ellipse(x, y - 2, 22, 9, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = 'rgba(234, 88, 12, 0.7)';
  c.fillRect(x - 20, y - 2, 6, 3);
  c.fillStyle = '#f8fafc';
  c.fillRect(x - 18, y + 1, 4, 2);

  // Pulsing 401.5 MHz ground telemetry ring (or emerald decoded confirmation ring)
  c.strokeStyle = isDiscovered
    ? `rgba(52, 211, 153, ${0.3 + pulse * 0.35})`
    : `rgba(192, 132, 252, ${0.35 + pulse * 0.45})`;
  c.lineWidth = 1.2;
  c.beginPath();
  c.ellipse(x, y - 3, 18 + pulse * 5, 7.5 + pulse * 2, 0, 0, Math.PI * 2);
  c.stroke();

  // Deployed solar wing flaps (left & right)
  c.fillStyle = '#1e3a8a';
  c.strokeStyle = '#38bdf8';
  c.lineWidth = 1;
  c.fillRect(x - 17, y - 12, 10, 5);
  c.strokeRect(x - 17, y - 12, 10, 5);
  c.fillRect(x + 7, y - 12, 10, 5);
  c.strokeRect(x + 7, y - 12, 10, 5);

  // Three titanium landing legs + footpads
  c.strokeStyle = '#94a3b8';
  c.lineWidth = 1.5;
  c.beginPath();
  c.moveTo(x - 5, y - 10);
  c.lineTo(x - 12, y - 2);
  c.moveTo(x + 5, y - 10);
  c.lineTo(x + 12, y - 2);
  c.moveTo(x, y - 9);
  c.lineTo(x, y + 1);
  c.stroke();
  c.fillStyle = '#cbd5e1';
  c.fillRect(x - 14, y - 3, 4, 2);
  c.fillRect(x + 10, y - 3, 4, 2);
  c.fillRect(x - 2, y, 4, 2);

  // Hexagonal Kapton gold thermal core & chassis
  c.fillStyle = '#d97706';
  c.fillRect(x - 7, y - 15, 14, 7);
  c.fillStyle = '#fbbf24';
  c.fillRect(x - 5, y - 14, 10, 5);
  c.fillStyle = '#e2e8f0';
  c.fillRect(x - 6, y - 17, 12, 3);

  // Parabolic UHF telemetry dish & tall transceiver mast
  c.fillStyle = '#64748b';
  c.fillRect(x - 1, y - 28, 2, 11);
  c.fillStyle = '#f1f5f9';
  c.beginPath();
  c.arc(x + 3, y - 21, 4.5, Math.PI * 0.7, Math.PI * 1.9);
  c.fill();

  // Flashing 401.5 MHz transponder LED atop mast
  c.fillStyle = isDiscovered ? '#34d399' : pulse > 0.45 ? '#e879f9' : '#c084fc';
  c.beginPath();
  c.arc(x, y - 29, 2 + pulse * 1.2, 0, Math.PI * 2);
  c.fill();

  c.restore();
}
