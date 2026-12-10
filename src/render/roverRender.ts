import type { MarsRoverState } from '../components/world/rover';

/**
 * Draws the procedurally-rendered Mars Apollo LRV Buggy onto the world canvas.
 * Reuses the silhouette language of the Moon chapter's LRV while adding daylight
 * photovoltaic charging cues and seated astronaut/NOVA silhouettes when driving.
 */
export function drawMarsRover(
  ctx: CanvasRenderingContext2D,
  rover: MarsRoverState,
  isNight: boolean,
  time: number,
): void {
  if (!rover.unlocked) return;

  ctx.save();
  const bounceY = rover.isDriving ? rover.bounceOffset : 0;
  ctx.translate(Math.round(rover.x), Math.round(rover.y - bounceY));
  ctx.rotate(rover.angle);

  // Soft ground shadow
  ctx.fillStyle = 'rgba(15, 23, 42, 0.5)';
  ctx.beginPath();
  ctx.ellipse(0, 2, 16, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  const wheelPositions = [
    { x: 9, y: -9, isFront: true },
    { x: 9, y: 9, isFront: true },
    { x: -9, y: -9, isFront: false },
    { x: -9, y: 9, isFront: false },
  ];

  for (const w of wheelPositions) {
    ctx.save();
    ctx.translate(w.x, w.y);
    if (w.isFront && rover.isDriving) {
      ctx.rotate(rover.steerAngle);
    }
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.roundRect(-4.5, -2, 9, 4, 1.5);
    ctx.fill();

    ctx.fillStyle = '#64748b';
    ctx.fillRect(-3, -1.5, 6, 3);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(-1, -1, 2, 2);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(-3.5, -2, 1, 4);
    ctx.fillRect(0, -2, 1, 4);
    ctx.fillRect(3.5, -2, 1, 4);

    // Titanium fender strip
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(-4.5, w.y < 0 ? -3 : 2, 9, 1.2);
    ctx.restore();
  }

  // Tubular aluminum deck
  ctx.fillStyle = '#e2e8f0';
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(-11, -7, 22, 14, 2.5);
  ctx.fill();
  ctx.stroke();

  // Front avionics/battery bay (Kapton thermal gold foil)
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(4, -5, 6, 10);
  ctx.fillStyle = '#d97706';
  ctx.fillRect(5, -4, 4, 8);

  // Rear solar recharge radiator cell (shimmers cyan-blue while charging in daylight)
  const isRecharging = !rover.isDriving && !isNight && rover.battery < 100;
  const solarPulse = isRecharging ? 0.65 + 0.35 * Math.sin(time * 0.008) : 0.9;
  ctx.fillStyle = isRecharging ? `rgba(56, 189, 248, ${solarPulse})` : '#1e3a5f';
  ctx.fillRect(-9, -4.5, 5, 9);
  ctx.strokeStyle = '#7dd3fc';
  ctx.lineWidth = 0.6;
  ctx.strokeRect(-9, -4.5, 5, 9);

  // Nose bumper & dual rover lamps
  ctx.fillStyle = '#64748b';
  ctx.fillRect(10, -5, 2, 10);
  ctx.fillStyle = rover.isDriving || isNight ? '#fde047' : '#94a3b8';
  ctx.fillRect(11.5, -4, 1.5, 2);
  ctx.fillRect(11.5, 2, 1.5, 2);

  // T-bar hand controller + high-gain umbrella antenna
  ctx.fillStyle = '#475569';
  ctx.fillRect(2, -1.5, 2, 3);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(6, 4);
  ctx.lineTo(8, 9);
  ctx.stroke();
  ctx.fillStyle = 'rgba(203, 213, 225, 0.78)';
  ctx.beginPath();
  ctx.ellipse(8, 10, 3.5, 2, -Math.PI / 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Seated Astronaut & NOVA co-pilot when driving, otherwise empty bucket seat
  if (rover.isDriving) {
    // Backpack & suit shoulders
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.roundRect(-4.5, -5.5, 7, 7, 2);
    ctx.fill();
    // Helmet dome + amber visor facing forward (+X)
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.arc(-0.5, -2, 3.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(1.2, -3.8, 2.2, 3.6);

    // NOVA rover cat co-pilot on port-rear pad
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.arc(-4.5, 3, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(-3.4, 2, 1.4, 2);
  } else {
    // Empty rover seat backrest
    ctx.fillStyle = '#334155';
    ctx.fillRect(-3, -5, 4, 10);
    ctx.fillStyle = '#475569';
    ctx.fillRect(-2, -4, 2.5, 8);
  }

  ctx.restore();
}
