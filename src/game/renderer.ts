import { getPaddleSkin } from './paddleSkins';
import { getSkyTheme } from './themes';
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
    item.kind === 'wasif_power'
      ? 'rgba(56, 189, 248, 0.34)'
      : item.kind === 'wasif_super_power'
        ? 'rgba(192, 132, 252, 0.38)'
        : item.kind === 'hazard'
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
  } else if (item.kind === 'wasif_power') {
    const r = item.radius;
    // Outer pulsing ring
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.65)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.12, 0, Math.PI * 2);
    ctx.stroke();

    // Cyan shield emblem
    const grad = ctx.createLinearGradient(0, -r, 0, r);
    grad.addColorStop(0, '#38BDF8');
    grad.addColorStop(1, '#0369A1');
    ctx.fillStyle = grad;
    ctx.strokeStyle = '#E0F2FE';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.92);
    ctx.lineTo(r * 0.82, -r * 0.52);
    ctx.lineTo(r * 0.82, r * 0.08);
    ctx.quadraticCurveTo(r * 0.72, r * 0.7, 0, r * 0.98);
    ctx.quadraticCurveTo(-r * 0.72, r * 0.7, -r * 0.82, r * 0.08);
    ctx.lineTo(-r * 0.82, -r * 0.52);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Crisp "W" monogram
    ctx.strokeStyle = '#FEF3C7';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(-r * 0.42, -r * 0.26);
    ctx.lineTo(-r * 0.2, r * 0.34);
    ctx.lineTo(0, -r * 0.06);
    ctx.lineTo(r * 0.2, r * 0.34);
    ctx.lineTo(r * 0.42, -r * 0.26);
    ctx.stroke();
  } else if (item.kind === 'wasif_super_power') {
    const r = item.radius;
    // Rotating golden orbit sparks
    for (let i = 0; i < 4; i++) {
      const a = elapsed * 3.6 + (Math.PI / 2) * i;
      const sx = Math.cos(a) * (r * 1.18);
      const sy = Math.sin(a) * (r * 1.18);
      ctx.fillStyle = '#FDE68A';
      ctx.beginPath();
      ctx.arc(sx, sy, 2.3, 0, Math.PI * 2);
      ctx.fill();
    }

    const grad = ctx.createRadialGradient(0, -r * 0.25, 2, 0, 0, r);
    grad.addColorStop(0, '#A855F7');
    grad.addColorStop(1, '#4C1D95');
    ctx.fillStyle = grad;
    ctx.strokeStyle = '#FBBF24';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.92, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // U-Magnet icon
    ctx.strokeStyle = '#FDE68A';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-r * 0.38, -r * 0.34);
    ctx.lineTo(-r * 0.38, r * 0.08);
    ctx.arc(0, r * 0.08, r * 0.38, Math.PI, 0, true);
    ctx.lineTo(r * 0.38, -r * 0.34);
    ctx.stroke();

    ctx.strokeStyle = '#F8FAFC';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-r * 0.48, -r * 0.34);
    ctx.lineTo(-r * 0.28, -r * 0.34);
    ctx.moveTo(r * 0.28, -r * 0.34);
    ctx.lineTo(r * 0.48, -r * 0.34);
    ctx.stroke();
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

  const theme = getSkyTheme(world.skyTheme);

  // Night Sky Arena Background based on selected Sky Theme
  const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
  bgGrad.addColorStop(0, theme.skyStops[0]);
  bgGrad.addColorStop(0.65, theme.skyStops[1]);
  bgGrad.addColorStop(1, theme.skyStops[2]);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // Subtle aurora / nebula shimmer band for themed skies (single lightweight fill)
  if (theme.auroraBandColor) {
    const bandGrad = ctx.createLinearGradient(0, height * 0.12, width, height * 0.55);
    bandGrad.addColorStop(0, 'rgba(0,0,0,0)');
    bandGrad.addColorStop(0.5, theme.auroraBandColor);
    bandGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = bandGrad;
    ctx.fillRect(0, height * 0.1, width, height * 0.48);
  }

  // Subtle golden zenith shimmer during 5-second Bonus Star Rain
  if (world.bonusRainTimer > 0) {
    const rainAlpha = Math.min(0.18, 0.1 + 0.06 * Math.sin(world.elapsed * 8));
    const rainGrad = ctx.createLinearGradient(0, 0, 0, height * 0.55);
    rainGrad.addColorStop(0, `rgba(251, 191, 36, ${rainAlpha.toFixed(3)})`);
    rainGrad.addColorStop(1, 'rgba(251, 191, 36, 0)');
    ctx.fillStyle = rainGrad;
    ctx.fillRect(0, 0, width, height * 0.55);
  }

  // Subtle horizon atmospheric glow behind catcher track
  const horizonGlow = ctx.createRadialGradient(
    world.catcher.x,
    world.catcher.y + 10,
    20,
    world.catcher.x,
    world.catcher.y + 10,
    260
  );
  horizonGlow.addColorStop(0, theme.horizonColor);
  horizonGlow.addColorStop(1, 'rgba(15, 27, 58, 0)');
  ctx.fillStyle = horizonGlow;
  const glowTop = Math.max(0, world.catcher.y - 260);
  ctx.fillRect(0, glowTop, width, height - glowTop);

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
    ctx.fillStyle = `rgba(${theme.starRgb}, ${(s.alpha * twinkle).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
    ctx.fill();
  }

  // Wasif Super Power magnetic tractor beams toward good drops
  if (world.wasifSuperPowerTimer > 0) {
    ctx.save();
    for (const item of world.items) {
      if (item.kind === 'star' || item.kind === 'gem' || item.kind === 'crown') {
        const beamGrad = ctx.createLinearGradient(
          item.x,
          item.y,
          world.catcher.x,
          world.catcher.y
        );
        beamGrad.addColorStop(0, 'rgba(251, 191, 36, 0.08)');
        beamGrad.addColorStop(1, 'rgba(192, 132, 252, 0.34)');
        ctx.strokeStyle = beamGrad;
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 6]);
        ctx.lineDashOffset = -world.elapsed * 45;
        ctx.beginPath();
        ctx.moveTo(item.x, item.y);
        ctx.lineTo(world.catcher.x, world.catcher.y - 6);
        ctx.stroke();
      }
    }
    ctx.restore();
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

  // Wasif Super Power magnetic halo waves around the catcher
  if (world.wasifSuperPowerTimer > 0) {
    ctx.save();
    const fade =
      world.wasifSuperPowerTimer < 2
        ? 0.45 + 0.45 * Math.sin(world.elapsed * 14)
        : 1;
    ctx.globalAlpha = fade;
    for (let ring = 0; ring < 2; ring++) {
      const phase = ((world.elapsed * 1.3 + ring * 0.5) % 1);
      const pad = 10 + (1 - phase) * 28;
      ctx.strokeStyle =
        ring === 0
          ? `rgba(192, 132, 252, ${(0.55 * phase).toFixed(2)})`
          : `rgba(251, 191, 36, ${(0.45 * phase).toFixed(2)})`;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.roundRect(
        cx - pad,
        cy - pad * 0.45,
        catcher.width + pad * 2,
        catcher.height + pad * 0.9,
        20
      );
      ctx.stroke();
    }
    ctx.restore();
  }

  // Back ribbons behind catcher when Wasif Power is active
  if (world.wasifPowerTimer > 0) {
    ctx.save();
    const shieldFade =
      world.wasifPowerTimer < 2
        ? 0.45 + 0.45 * Math.sin(world.elapsed * 16)
        : 1;
    ctx.globalAlpha = shieldFade;
    const span = catcher.width / 2 + 24;
    const t = world.elapsed * 5.2;

    // Soft shield aura glow
    const shieldGrad = ctx.createRadialGradient(
      catcher.x,
      catcher.y,
      catcher.width * 0.2,
      catcher.x,
      catcher.y,
      span + 12
    );
    shieldGrad.addColorStop(0, 'rgba(56, 189, 248, 0.24)');
    shieldGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = shieldGrad;
    ctx.beginPath();
    ctx.ellipse(catcher.x, catcher.y, span + 10, 32, 0, 0, Math.PI * 2);
    ctx.fill();

    // Flowing upper ribbon wave behind tray
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i <= 28; i++) {
      const u = (i / 28) * 2 - 1;
      const rx = catcher.x + u * span;
      const ry =
        catcher.y - 16 + Math.sin(u * Math.PI * 2.2 - t) * 7 * (1 - u * u * 0.35);
      if (i === 0) ctx.moveTo(rx, ry);
      else ctx.lineTo(rx, ry);
    }
    ctx.stroke();
    ctx.restore();
  }

  ctx.save();
  const skin = getPaddleSkin(world.paddleSkin);
  const isFlashing = catcher.flashTimer > 0;
  const paddleGrad = ctx.createLinearGradient(0, cy, 0, cy + catcher.height);
  if (isFlashing) {
    paddleGrad.addColorStop(0, catcher.flashColor);
    paddleGrad.addColorStop(1, skin.bodyStops[1]);
  } else {
    paddleGrad.addColorStop(0, skin.bodyStops[0]);
    paddleGrad.addColorStop(1, skin.bodyStops[1]);
  }
  ctx.fillStyle = paddleGrad;
  ctx.strokeStyle = isFlashing
    ? '#F8FAFC'
    : world.wasifPowerTimer > 0
      ? '#38BDF8'
      : world.wasifSuperPowerTimer > 0
        ? '#E879F9'
        : skin.borderColor;
  ctx.lineWidth = 2.5;

  ctx.beginPath();
  ctx.roundRect(cx, cy, catcher.width, catcher.height, radius);
  ctx.fill();
  ctx.stroke();

  // Inner catch rim & side bumper accents
  ctx.fillStyle = isFlashing
    ? 'rgba(255,255,255,0.5)'
    : world.wasifPowerTimer > 0
      ? 'rgba(56, 189, 248, 0.45)'
      : skin.trimColor;
  ctx.beginPath();
  ctx.roundRect(cx + 10, cy + 3.5, catcher.width - 20, 4, 2);
  ctx.fill();

  ctx.fillStyle = isFlashing
    ? '#F8FAFC'
    : world.wasifPowerTimer > 0
      ? '#7DD3FC'
      : skin.bumperColor;
  ctx.beginPath();
  ctx.arc(cx + 9, catcher.y, 2.5, 0, Math.PI * 2);
  ctx.arc(cx + catcher.width - 9, catcher.y, 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Front intertwining ribbons around catcher when Wasif Power is active
  if (world.wasifPowerTimer > 0) {
    ctx.save();
    const shieldFade =
      world.wasifPowerTimer < 2
        ? 0.45 + 0.45 * Math.sin(world.elapsed * 16)
        : 1;
    ctx.globalAlpha = shieldFade;
    const span = catcher.width / 2 + 26;
    const t = world.elapsed * 5.2;

    // Ribbon 1: Bright golden-amber ribbon looping across front & sides
    ctx.strokeStyle = '#FDE68A';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.shadowColor = 'rgba(251, 191, 36, 0.65)';
    ctx.shadowBlur = 8;
    ctx.beginPath();
    for (let i = 0; i <= 32; i++) {
      const u = (i / 32) * 2 - 1;
      const rx = catcher.x + u * span;
      const ry =
        catcher.y +
        14 * Math.cos(u * Math.PI * 1.5 + t) +
        Math.sin(t + u * 4) * 4;
      if (i === 0) ctx.moveTo(rx, ry);
      else ctx.lineTo(rx, ry);
    }
    ctx.stroke();

    // Ribbon 2: Luminous sky-cyan ribbon weaving opposite phase
    ctx.strokeStyle = '#7DD3FC';
    ctx.lineWidth = 2.6;
    ctx.shadowColor = 'rgba(56, 189, 248, 0.7)';
    ctx.shadowBlur = 8;
    ctx.beginPath();
    for (let i = 0; i <= 32; i++) {
      const u = (i / 32) * 2 - 1;
      const rx = catcher.x + u * (span - 4);
      const ry =
        catcher.y -
        14 * Math.cos(u * Math.PI * 1.5 - t) +
        Math.cos(t * 1.2 + u * 3) * 3;
      if (i === 0) ctx.moveTo(rx, ry);
      else ctx.lineTo(rx, ry);
    }
    ctx.stroke();

    // Trailing ribbon curls at both ends of moving paddle
    for (const dir of [-1, 1]) {
      const endX = catcher.x + dir * (span - 2);
      ctx.strokeStyle = dir === -1 ? '#38BDF8' : '#FDE68A';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(endX, catcher.y - 6);
      ctx.quadraticCurveTo(
        endX + dir * 14,
        catcher.y + Math.sin(t * 1.4 + dir) * 12,
        endX + dir * 20,
        catcher.y + 8 + Math.cos(t * 1.8) * 6
      );
      ctx.stroke();
    }
    ctx.restore();
  }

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
