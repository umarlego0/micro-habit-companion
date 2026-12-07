/**
 * shareCard.js
 * Composites a snapshot of the current room + pet + stats onto an
 * offscreen <canvas> and triggers a PNG download. Zero external
 * libraries — draws everything with canvas primitives, re-using the
 * same palette tokens as the live room so the export matches.
 */

(function () {
  const W = 800, H = 600;

  function roundedRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawPet(ctx, cx, cy, stageId, mood) {
    const colors = {
      egg:    ['#E8DCC8', '#CBB98F'],
      hatch:  ['#F2A65A', '#C97F36'],
      sprout: ['#8FA998', '#5E7F6C'],
      adept:  ['#7C8FD8', '#515FA6'],
      elder:  ['#D88C8C', '#A95757'],
    };
    const [base, shade] = colors[stageId] || colors.egg;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.globalAlpha = 0.14;
    ctx.fillStyle = '#000';
    ctx.beginPath(); ctx.ellipse(0, 46, 46, 10, 0, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;

    ctx.fillStyle = base;
    ctx.strokeStyle = shade;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(0, 0, 46, 50, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    if (stageId !== 'egg') {
      ctx.fillStyle = '#2B2B36';
      const happy = mood > 0.6;
      ctx.beginPath(); ctx.arc(-14, -8, 5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(14, -8, 5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath();
      ctx.lineWidth = 4; ctx.strokeStyle = '#2B2B36'; ctx.lineCap = 'round';
      if (happy) ctx.arc(0, 10, 14, 0.15 * Math.PI, 0.85 * Math.PI);
      else ctx.arc(0, 16, 10, 0.2 * Math.PI, 0.8 * Math.PI);
      ctx.stroke();
    }
    ctx.restore();
  }

  function build(store) {
    const canvas = document.createElement('canvas');
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext('2d');

    // background gradient — matches the app's twilight palette
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, '#242A42');
    grad.addColorStop(1, '#171A28');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // soft vignette card
    ctx.save();
    roundedRect(ctx, 24, 24, W - 48, H - 48, 28);
    ctx.clip();
    ctx.fillStyle = 'rgba(255,255,255,0.03)';
    ctx.fillRect(24, 24, W - 48, H - 48);
    ctx.restore();

    drawPet(ctx, W / 2, 230, store.stage.id, store.data.mood);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#EDE6DA';
    ctx.font = '600 30px system-ui, sans-serif';
    ctx.fillText(store.stage.label, W / 2, 340);

    ctx.font = '400 17px system-ui, sans-serif';
    ctx.fillStyle = '#C7C2D6';
    ctx.fillText(`${store.data.xp} XP  ·  ${store.data.streak}-day streak  ·  ${store.data.focusMinutesTotal} min focused`, W / 2, 372);

    ctx.font = '400 14px system-ui, sans-serif';
    ctx.fillStyle = '#8D8AA0';
    ctx.fillText('Micro-Habit Companion', W / 2, H - 48);

    return canvas;
  }

  function downloadSnapshot(store) {
    const canvas = build(store);
    canvas.toBlob((blob) => {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `micro-habit-${store.stage.id}-${Date.now()}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
    }, 'image/png');
  }

  window.MHC = window.MHC || {};
  window.MHC.downloadSnapshot = downloadSnapshot;
})();
