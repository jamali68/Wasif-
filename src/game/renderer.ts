import { FallingItem, GameWorld } from './types';

function drawStarShape(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  spikes: number,
  outerRadius: number,
  innerRadius: number
): void {
  let rot = (Math.PI / 2) * 3;
  const step = Math.PI / spikes;
  ctx.beginPath();
  ctx.moveTo(cx, cy - outerRadius);
  for (let i = 0; i < spikes; i++) {
    ctx.lineTo(
      cx + Math.cos(rot) * outerRadius,
      cy + Math.sin(rot) * outerRadius
    );
    rot += step;
    ctx.lineTo(
      cx + Math.cos(rot) * innerRadius,
      cy + Math.sin(rot) * innerRadius
    );
    rot += step;
  }
  ctx.lineTo(cx, cy - outerRadius);
  ctx.closePath();
}

function drawItem(
  ctx: CanvasRenderingContext2D,
  item: FallingItem,
  elapsed: number
): void {
  ctx.save();
  ctx.translate(item.x, item.y);

  // Soft ambient glow behind item for crisp contrast against dark sky
  const glowColor =
    item.kind === 'hazard'
      ? 'rgba(239, 68, 68, 0.22)'
      : item.kind === 'gem'
        ? 'rgba(16, 185, 129, 0.22)'
        : item.kind === 'crown'
          ? 'rgba(251, 191, 36, 0.28)'
          : 'rgba(245, 158, 11, 0.2)';
  const pulse =
    item.kind === 'hazard'
      ? 1 + 0.14 * Math.sin(elapsed * 8 + item.id)
      : 1 + 0.08 * Math.sin(elapsed * 4 + item.id);
  const glowGrad = ctx.createRadialGradient(
    0,
    0,
    item.radius * 0.2,
    0,
    0,
    item.radius * 1.85 * pulse
  );
  glowGrad.addColorStop(0, glowColor);
  glowGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = glowGrad;
  ctx.beginPath();
  ctx.arc(0, 0, item.radius * 1.85 * pulse, 0, Math.PI * 2);
  ctx.fill();

  ctx.rotate(item.rotation);

  if (item.kind === 'star') {
    const grad = ctx.createLinearGradient(-item.radius, -item.radius, item.radius, item.radius);
    grad.addColorStop(0, '#FCD34D');
    grad.addColorStop(1, '#D97706');
    ctx.fillStyle = grad;
    ctx.strokeStyle = '#FEF3C7';
    ctx.lineWidth = 1.8;
    drawStarShape(ctx, 0, 0, 5, item.radius, item.radius * 0.48);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#FFFBEB';
    ctx.beginPath();
    ctx.arc(-2.5, -2.5, 2.8, 0, Math.PI * 2);
    ctx.fill();
  } else if (item.kind === 'gem') {
    const r = item.radius;
    const grad = ctx.createLinearGradient(-r, -r, r, r);
    grad.addColorStop(0, '#34D399');
    grad.addColorStop(1, '#059669');
    ctx.fillStyle = grad;
    ctx.strokeStyle = '#A7F3D0';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.lineTo(r * 0.78, 0);
    ctx.lineTo(0, r);
    ctx.lineTo(-r * 0.78, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner crystal facet
    ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.65);
    ctx.lineTo(r * 0.38, -r * 0.04);
    ctx.lineTo(0, r * 0.32);
    ctx.lineTo(-r * 0.38, -r * 0.04);
    ctx.closePath();
    ctx.fill();
  } else if (item.kind === 'crown') {
    const r = item.radius;
    const grad = ctx.createLinearGradient(0, -r, 0, r);
    grad.addColorStop(0, '#FEF08A');
    grad.addColorStop(1, '#F59E0B');
    ctx.fillStyle = grad;
    ctx.strokeStyle = '#FFFBEB';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-r * 0.85, r * 0.55);
    ctx.lineTo(-r * 0.95, -r * 0.45);
    ctx.lineTo(-r * 0.42, r * 0.05);
    ctx.lineTo(0, -r * 0.82);
    ctx.lineTo(r * 0.42, r * 0.05);
    ctx.lineTo(r * 0.95, -r * 0.45);
    ctx.lineTo(r * 0.85, r * 0.55);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#EF4444';
    ctx.beginPath();
    ctx.arc(0, r * 0.16, 3.2, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Hazard: spiked mine with inner warning X
    const r = item.radius;
    ctx.fillStyle = '#1E293B';
    ctx.strokeStyle = '#EF4444';
    ctx.lineWidth = 2.4;

    const spikes = 8;
    ctx.beginPath();
    for (let i = 0; i < spikes * 2; i++) {
      const angle = (Math.PI * i) / spikes;
      const rad = i % 2 === 0 ? r * 1.08 : r * 0.68;
      const px = Math.cos(angle) * rad;
      const py = Math.sin(angle) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = '#FCA5A5';
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-5, -5);
    ctx.lineTo(5, 5);
    ctx.moveTo(5, -5);
    ctx.lineTo(-5, 5);
    ctx.stroke();
  }

  ctx.restore();
}

export function renderWorld(
  ctx: CanvasRenderingContext2D,
  world: GameWorld
): void {
  const { width, height } = world;
  ctx.save();

  // Subtle screen shake on hazard impact
  if (world.shakeTimer > 0) {
    const magnitude = world.shakeIntensity * (world.shakeTimer / 0.24);
    const dx = (Math.random() - 0.5) * 2 * magnitude;
    const dy = (Math.random() - 0.5) * 2 * magnitude;
    ctx.translate(dx, dy);
  }

  // Deep Velvet Night Sky Arena Background
  const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
  bgGrad.addColorStop(0, '#091024');
  bgGrad.addColorStop(0.65, '#0F1B3A');
  bgGrad.addColorStop(1, '#17254C');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // Subtle horizon atmospheric glow behind catcher track
  const horizonGlow = ctx.createRadialGradient(
    world.catcher.x,
    world.catcher.y + 10,
    20,
    world.catcher.x,
    world.catcher.y + 10,
    260
  );
  horizonGlow.addColorStop(0, 'rgba(245, 158, 11, 0.12)');
  horizonGlow.addColorStop(1, 'rgba(15, 27, 58, 0)');
  ctx.fillStyle = horizonGlow;
  ctx.fillRect(0, height - 220, width, 220);

  // Subtle catch lane guide line
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.1)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(20, world.catcher.y + 18);
  ctx.lineTo(width - 20, world.catcher.y + 18);
  ctx.stroke();

  // Thick Stage Progress Bar along top of arena
  const stageRatio = Math.max(0, Math.min(1, world.stageCatches / world.stageTarget));
  const barX = 16;
  const barY = 12;
  const barW = width - 32;
  const barH = 20;
  const barR = 10;

  ctx.save();
  ctx.fillStyle = 'rgba(23, 33, 62, 0.9)';
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(barX, barY, barW, barH, barR);
  ctx.fill();
  ctx.stroke();

  if (stageRatio > 0) {
    const fillW = Math.max(barH, barW * stageRatio);
    const barGrad = ctx.createLinearGradient(barX, 0, barX + barW, 0);
    barGrad.addColorStop(0, '#F59E0B');
    barGrad.addColorStop(1, '#10B981');
    ctx.fillStyle = barGrad;
    ctx.beginPath();
    ctx.roundRect(barX, barY, fillW, barH, barR);
    ctx.fill();

    // Subtle top sheen
    ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.beginPath();
    ctx.roundRect(barX + 4, barY + 2, Math.max(0, fillW - 8), 5, 3);
    ctx.fill();
  }

  ctx.fillStyle = '#F8FAFC';
  ctx.font = '700 12px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(9, 16, 36, 0.85)';
  ctx.shadowBlur = 4;
  ctx.fillText(
    `STAGE ${world.level}  ·  ${world.stageCatches} / ${world.stageTarget}`,
    width / 2,
    barY + barH / 2 + 0.5
  );
  ctx.restore();

  // Ambient twinkling background stars
  for (const s of world.ambientStars) {
    const twinkle =
      0.55 + 0.45 * Math.sin(world.elapsed * s.twinkleSpeed + s.x);
    ctx.fillStyle = `rgba(226, 232, 240, ${(s.alpha * twinkle).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
    ctx.fill();
  }

  // Falling items
  for (const item of world.items) {
    drawItem(ctx, item, world.elapsed);
  }

  // Catcher tray (tactile beveled slate + glowing amber rim)
  const { catcher } = world;
  const cx = catcher.x - catcher.width / 2;
  const cy = catcher.y - catcher.height / 2;
  const radius = 11;

  ctx.save();
  const isFlashing = catcher.flashTimer > 0;
  const paddleGrad = ctx.createLinearGradient(0, cy, 0, cy + catcher.height);
  if (isFlashing) {
    paddleGrad.addColorStop(0, catcher.flashColor);
    paddleGrad.addColorStop(1, '#1E293B');
  } else {
    paddleGrad.addColorStop(0, '#334155');
    paddleGrad.addColorStop(1, '#1E293B');
  }
  ctx.fillStyle = paddleGrad;
  ctx.strokeStyle = isFlashing ? '#F8FAFC' : '#F59E0B';
  ctx.lineWidth = 2.5;

  ctx.beginPath();
  ctx.roundRect(cx, cy, catcher.width, catcher.height, radius);
  ctx.fill();
  ctx.stroke();

  // Inner catch rim & side bumper accents
  ctx.fillStyle = isFlashing
    ? 'rgba(255,255,255,0.5)'
    : 'rgba(245, 158, 11, 0.35)';
  ctx.beginPath();
  ctx.roundRect(cx + 10, cy + 3.5, catcher.width - 20, 4, 2);
  ctx.fill();

  ctx.fillStyle = isFlashing ? '#F8FAFC' : '#FBBF24';
  ctx.beginPath();
  ctx.arc(cx + 9, catcher.y, 2.5, 0, Math.PI * 2);
  ctx.arc(cx + catcher.width - 9, catcher.y, 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Particle bursts
  for (const p of world.particles) {
    ctx.save();
    ctx.globalAlpha = p.alpha;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Floating score & big player reaction popups
  for (const ft of world.floatingTexts) {
    ctx.save();
    ctx.globalAlpha = ft.alpha;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    if (ft.isBigBanner) {
      const size = ft.fontSize ?? 38;
      const elapsedRatio = 1 - ft.life / ft.maxLife;
      const popScale =
        elapsedRatio < 0.15 ? 0.8 + (elapsedRatio / 0.15) * 0.28 : 1.0;
      ctx.translate(ft.x, ft.y);
      ctx.scale(popScale, popScale);
      ctx.font = `700 ${size}px "Outfit", "Noto Sans Arabic", system-ui, sans-serif`;
      ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
      ctx.shadowBlur = 12;
      ctx.lineWidth = 6.5;
      ctx.lineJoin = 'round';
      ctx.strokeStyle = 'rgba(9, 16, 36, 0.95)';
      ctx.strokeText(ft.text, 0, 0, width - 44);
      ctx.shadowBlur = 0;
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, 0, 0, width - 44);
    } else {
      ctx.fillStyle = ft.color;
      ctx.font = `700 ${ft.fontSize ?? 16}px "JetBrains Mono", monospace`;
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.restore();
  }

  ctx.restore();
}
