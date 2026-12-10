import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Flame,
  MessageCircle,
  Share2,
  Sparkles,
  X,
} from 'lucide-react';

export interface ShareCardPayload {
  playerName: string;
  score: number;
  bestScore: number;
  level: number;
  goodDrops: number;
  bestCombo: number;
  streakCount: number;
  streakLabel: string;
  playerCode?: string | null;
  photoURL?: string | null;
  topRankLabel?: string | null;
}

interface ShareCardModalProps {
  isOpen: boolean;
  onClose: () => void;
  payload: ShareCardPayload | null;
}

function drawStarShape(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number
) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const angle = (Math.PI / 5) * i - Math.PI / 2;
    const r = i % 2 === 0 ? outerR : innerR;
    const x = cx + Math.cos(angle) * r;
    const y = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function loadCorsImage(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const timer = window.setTimeout(() => resolve(null), 2200);
    img.onload = () => {
      window.clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      resolve(null);
    };
    img.src = url;
  });
}

async function renderShareCardPng(
  payload: ShareCardPayload,
  appUrl: string
): Promise<{ dataUrl: string; blob: Blob | null }> {
  const W = 900;
  const H = 1140;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return { dataUrl: '', blob: null };
  }

  // 1. Royal Night Sky Background
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#070D1F');
  bg.addColorStop(0.5, '#0F1B3A');
  bg.addColorStop(1, '#17254C');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Ambient Radial Glows
  const goldGlow = ctx.createRadialGradient(W / 2, 460, 40, W / 2, 460, 390);
  goldGlow.addColorStop(0, 'rgba(245, 158, 11, 0.24)');
  goldGlow.addColorStop(1, 'rgba(245, 158, 11, 0)');
  ctx.fillStyle = goldGlow;
  ctx.fillRect(0, 0, W, H);

  const skyGlow = ctx.createRadialGradient(W * 0.2, 180, 20, W * 0.2, 180, 320);
  skyGlow.addColorStop(0, 'rgba(56, 189, 248, 0.16)');
  skyGlow.addColorStop(1, 'rgba(56, 189, 248, 0)');
  ctx.fillStyle = skyGlow;
  ctx.fillRect(0, 0, W, H);

  // Twinkling background stars (deterministic pattern)
  for (let i = 0; i < 64; i++) {
    const sx = ((i * 173 + 47) % (W - 60)) + 30;
    const sy = ((i * 251 + 83) % (H - 60)) + 30;
    const sr = 1.2 + (i % 3) * 0.9;
    ctx.fillStyle =
      i % 5 === 0
        ? 'rgba(251, 191, 36, 0.55)'
        : 'rgba(226, 232, 240, 0.35)';
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }

  // Outer Glowing Frame
  const frameGrad = ctx.createLinearGradient(32, 32, W - 32, H - 32);
  frameGrad.addColorStop(0, '#F59E0B');
  frameGrad.addColorStop(0.5, '#38BDF8');
  frameGrad.addColorStop(1, '#10B981');
  ctx.strokeStyle = frameGrad;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(28, 28, W - 56, H - 56, 36);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(248, 250, 252, 0.12)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(42, 42, W - 84, H - 84, 28);
  ctx.stroke();

  // Top Brand Pill
  ctx.fillStyle = 'rgba(23, 33, 62, 0.92)';
  ctx.strokeStyle = 'rgba(245, 158, 11, 0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(W / 2 - 170, 74, 340, 56, 28);
  ctx.fill();
  ctx.stroke();

  ctx.save();
  ctx.fillStyle = '#FBBF24';
  drawStarShape(ctx, W / 2 - 122, 102, 13, 5.5);
  ctx.fill();
  drawStarShape(ctx, W / 2 + 122, 102, 13, 5.5);
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = '#F8FAFC';
  ctx.font = '700 26px "Outfit", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('WASIF GAME', W / 2, 103);

  ctx.fillStyle = '#94A3B8';
  ctx.font = '600 17px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('OFFICIAL VICTORY & SCORE CARD', W / 2, 158);

  // Player Avatar
  const avatarY = 258;
  const avatarR = 66;
  const avatarImg = payload.photoURL
    ? await loadCorsImage(payload.photoURL)
    : null;

  ctx.save();
  ctx.beginPath();
  ctx.arc(W / 2, avatarY, avatarR + 6, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(245, 158, 11, 0.25)';
  ctx.fill();

  ctx.beginPath();
  ctx.arc(W / 2, avatarY, avatarR, 0, Math.PI * 2);
  ctx.clip();
  if (avatarImg) {
    ctx.drawImage(
      avatarImg,
      W / 2 - avatarR,
      avatarY - avatarR,
      avatarR * 2,
      avatarR * 2
    );
  } else {
    const avGrad = ctx.createLinearGradient(
      W / 2 - avatarR,
      avatarY - avatarR,
      W / 2 + avatarR,
      avatarY + avatarR
    );
    avGrad.addColorStop(0, '#F59E0B');
    avGrad.addColorStop(1, '#0EA5E9');
    ctx.fillStyle = avGrad;
    ctx.fillRect(W / 2 - avatarR, avatarY - avatarR, avatarR * 2, avatarR * 2);

    ctx.fillStyle = '#091024';
    ctx.font = '700 54px "Outfit", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const initial = (payload.playerName.trim().charAt(0) || 'W').toUpperCase();
    ctx.fillText(initial, W / 2, avatarY + 2);
  }
  ctx.restore();

  ctx.strokeStyle = '#FBBF24';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(W / 2, avatarY, avatarR, 0, Math.PI * 2);
  ctx.stroke();

  // Player Name & ID
  ctx.fillStyle = '#F8FAFC';
  ctx.font = '700 42px "Outfit", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(payload.playerName, W / 2, 366, W - 120);

  const subTags: string[] = [];
  if (payload.playerCode) subTags.push(`ID: ${payload.playerCode}`);
  if (payload.topRankLabel) subTags.push(payload.topRankLabel);
  if (payload.streakCount > 0) {
    subTags.push(
      `${payload.streakCount} Day Streak · ${payload.streakLabel}`
    );
  }
  if (subTags.length > 0) {
    ctx.fillStyle = '#7DD3FC';
    ctx.font = '600 20px "JetBrains Mono", monospace';
    ctx.fillText(subTags.join('  •  '), W / 2, 410, W - 120);
  }

  // Hero Score Panel
  const scoreBoxX = 82;
  const scoreBoxY = 456;
  const scoreBoxW = W - 164;
  const scoreBoxH = 264;

  const panelGrad = ctx.createLinearGradient(
    scoreBoxX,
    scoreBoxY,
    scoreBoxX,
    scoreBoxY + scoreBoxH
  );
  panelGrad.addColorStop(0, 'rgba(23, 33, 62, 0.96)');
  panelGrad.addColorStop(1, 'rgba(13, 21, 46, 0.96)');
  ctx.fillStyle = panelGrad;
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.5)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(scoreBoxX, scoreBoxY, scoreBoxW, scoreBoxH, 28);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#CBD5E1';
  ctx.font = '700 22px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('SCORE ACHIEVED', W / 2, scoreBoxY + 54);

  ctx.save();
  ctx.shadowColor = 'rgba(245, 158, 11, 0.45)';
  ctx.shadowBlur = 24;
  ctx.fillStyle = '#FBBF24';
  ctx.font = '700 108px "JetBrains Mono", monospace';
  ctx.fillText(payload.score.toLocaleString(), W / 2, scoreBoxY + 148);
  ctx.restore();

  ctx.fillStyle = '#6EE7B7';
  ctx.font = '600 21px "JetBrains Mono", monospace';
  ctx.fillText(
    `Personal Best: ${payload.bestScore.toLocaleString()} pts`,
    W / 2,
    scoreBoxY + 224
  );

  // 3 Stat Tiles
  const tileY = 754;
  const tileH = 148;
  const tileGap = 20;
  const tileW = (scoreBoxW - tileGap * 2) / 3;
  const statsList = [
    {
      label: 'LEVEL REACHED',
      value: `Stage ${payload.level}`,
      accent: '#34D399',
    },
    {
      label: 'GOOD DROPS',
      value: `${payload.goodDrops}`,
      accent: '#38BDF8',
    },
    {
      label: 'BEST COMBO',
      value: `${payload.bestCombo}x`,
      accent: '#FBBF24',
    },
  ];

  statsList.forEach((st, idx) => {
    const tx = scoreBoxX + idx * (tileW + tileGap);
    ctx.fillStyle = 'rgba(23, 33, 62, 0.9)';
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(tx, tileY, tileW, tileH, 22);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#94A3B8';
    ctx.font = '700 16px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(st.label, tx + tileW / 2, tileY + 46);

    ctx.fillStyle = st.accent;
    ctx.font = '700 34px "JetBrains Mono", monospace';
    ctx.fillText(st.value, tx + tileW / 2, tileY + 98);
  });

  // Challenge Footer CTA
  ctx.fillStyle = 'rgba(16, 185, 129, 0.14)';
  ctx.strokeStyle = 'rgba(16, 185, 129, 0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(scoreBoxX, 940, scoreBoxW, 124, 24);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#F8FAFC';
  ctx.font = '700 26px "Outfit", system-ui, sans-serif';
  ctx.fillText('Can you beat my score in Wasif Game?', W / 2, 984);

  const cleanHost = appUrl.replace(/^https?:\/\//, '');
  ctx.fillStyle = '#FDE68A';
  ctx.font = '600 20px "JetBrains Mono", monospace';
  ctx.fillText(`Play Now: ${cleanHost}`, W / 2, 1028, scoreBoxW - 40);

  const dataUrl = canvas.toDataURL('image/png');
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), 'image/png')
  );
  return { dataUrl, blob };
}

export const ShareCardModal: React.FC<ShareCardModalProps> = ({
  isOpen,
  onClose,
  payload,
}) => {
  const [cardDataUrl, setCardDataUrl] = useState<string>('');
  const [cardBlob, setCardBlob] = useState<Blob | null>(null);
  const [copied, setCopied] = useState(false);
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);

  const appUrl =
    typeof window !== 'undefined'
      ? window.location.origin
      : 'https://wasifgame.netlify.app';

  useEffect(() => {
    if (!isOpen || !payload) return;
    let active = true;
    setShareFeedback(null);
    void renderShareCardPng(payload, appUrl).then(({ dataUrl, blob }) => {
      if (!active) return;
      setCardDataUrl(dataUrl);
      setCardBlob(blob);
    });
    return () => {
      active = false;
    };
  }, [isOpen, payload, appUrl]);

  if (!isOpen || !payload) return null;

  const shareText = [
    `*Wasif Game — Victory Card*`,
    `Player: *${payload.playerName}*${payload.playerCode ? ` (${payload.playerCode})` : ''}`,
    `Score: *${payload.score}* pts (Stage ${payload.level})`,
    `Best Combo: *${payload.bestCombo}x* · Good Drops: *${payload.goodDrops}*`,
    payload.streakCount > 0
      ? `Daily Streak: *${payload.streakCount} Day${payload.streakCount > 1 ? 's' : ''}* (${payload.streakLabel})`
      : null,
    payload.topRankLabel ? `Badge: *${payload.topRankLabel}*` : null,
    ``,
    `Can you beat my score? Play now:`,
    appUrl,
  ]
    .filter(Boolean)
    .join('\n');

  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(shareText)}`;

  const handleNativeImageShare = async () => {
    setShareFeedback(null);
    try {
      if (cardBlob && typeof navigator !== 'undefined' && navigator.share) {
        const file = new File([cardBlob], 'wasif-game-score-card.png', {
          type: 'image/png',
        });
        const shareData: ShareData = {
          title: `${payload.playerName} scored ${payload.score} in Wasif Game!`,
          text: shareText,
          files: [file],
        };
        if (!navigator.canShare || navigator.canShare({ files: [file] })) {
          await navigator.share(shareData);
          setShareFeedback('Card shared!');
          return;
        }
        await navigator.share({
          title: `Wasif Game — ${payload.playerName}`,
          text: shareText,
          url: appUrl,
        });
        setShareFeedback('Shared!');
        return;
      }
    } catch {
      // User dismissed native share sheet cleanly
      return;
    }
    setShareFeedback('Tap WhatsApp button or Save PNG below to share!');
  };

  const handleCopyChallenge = async () => {
    try {
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setShareFeedback('Clipboard unavailable in this browser.');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Share Victory Card on WhatsApp"
      className="fixed inset-0 z-50 bg-[#091024]/92 backdrop-blur-md flex items-center justify-center p-3 sm:p-5"
    >
      <div className="w-full max-w-md max-h-[92dvh] bg-[#0F1B3A] border border-slate-700/80 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-4 py-3 border-b border-slate-700/70 bg-[#17213E] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-400" />
            <h2 className="font-display text-base font-bold text-slate-50">
              Share Victory Card
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close share card"
            className="w-8 h-8 inline-flex items-center justify-center rounded-lg bg-[#091024]/70 border border-slate-700/70 text-slate-300 hover:text-white transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Visual Card Preview */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 flex flex-col items-center gap-3">
          {cardDataUrl ? (
            <img
              src={cardDataUrl}
              alt={`${payload.playerName} Wasif Game Victory Card`}
              className="w-full max-w-[300px] rounded-2xl border border-amber-400/40 shadow-[0_14px_38px_rgba(0,0,0,0.55)]"
            />
          ) : (
            <div className="w-full max-w-[300px] aspect-[900/1140] rounded-2xl bg-[#17213E] border border-slate-700/70 flex items-center justify-center text-xs text-slate-400">
              Generating your Victory Card...
            </div>
          )}

          {payload.streakCount > 0 && (
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-amber-500/15 border border-amber-400/40 text-xs font-semibold text-amber-300">
              <Flame className="w-3.5 h-3.5 text-amber-400" />
              <span>
                {payload.streakCount} Day Streak · {payload.streakLabel}
              </span>
            </div>
          )}

          {shareFeedback && (
            <p className="text-xs text-emerald-300 font-medium text-center">
              {shareFeedback}
            </p>
          )}

          {/* Share Actions */}
          <div className="w-full space-y-2 pt-1">
            {typeof navigator !== 'undefined' && 'share' in navigator && (
              <button
                type="button"
                onClick={handleNativeImageShare}
                className="w-full h-10 inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm transition-colors"
              >
                <Share2 className="w-4 h-4" />
                <span>Share Card Image (WhatsApp / Apps)</span>
              </button>
            )}

            <div className="grid grid-cols-2 gap-2">
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="h-10 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#25D366] hover:bg-[#22c55e] text-slate-950 font-semibold text-xs sm:text-sm transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                <span>WhatsApp Invite</span>
              </a>

              <a
                href={cardDataUrl || '#'}
                download={`wasif-game-${payload.playerName.toLowerCase().replace(/\s+/g, '-')}-${payload.score}.png`}
                className={`h-10 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#17213E] border border-slate-600/80 hover:border-amber-400/70 text-slate-100 font-semibold text-xs sm:text-sm transition-colors ${
                  !cardDataUrl ? 'pointer-events-none opacity-40' : ''
                }`}
              >
                <Download className="w-4 h-4 text-amber-400" />
                <span>Save PNG</span>
              </a>
            </div>

            <button
              type="button"
              onClick={handleCopyChallenge}
              className="w-full h-9 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#091024]/70 border border-slate-700/80 hover:text-amber-300 text-xs font-medium text-slate-300 transition-colors"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  <span className="text-emerald-300">Challenge Text Copied!</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy Challenge Message</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
