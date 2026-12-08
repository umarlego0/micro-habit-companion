/**
 * shareCard.js
 * Captures the *live* Three.js WebGL canvas (scene3d.js's renderer was
 * created with `preserveDrawingBuffer: true` specifically so this
 * works) and composites it with a small stats overlay onto an
 * offscreen 2D canvas, then downloads the result as a PNG.
 *
 * Classic (non-module) script — it only reaches into window.MHC.scene
 * / window.MHC.store at call time, by which point app.js's module
 * code has already run and populated both.
 */

(function () {
  function roundedRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function build(store, scene) {
    // Force one fresh frame so the buffer we're about to read reflects
    // the current camera angle / pet pose, not a stale paint.
    scene.renderNow();
    const glCanvas = scene.renderer.domElement;

    const W = 900, H = 680;
    const canvas = document.createElement('canvas');
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext('2d');

    // backdrop (matches the room's twilight tone, in case the WebGL
    // canvas is a different aspect ratio than the export card)
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, '#242A42');
    grad.addColorStop(1, '#10131F');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // the 3D room screenshot, letterboxed into the top ~70% of the card
    const sceneH = Math.round(H * 0.66);
    const glAspect = glCanvas.width / glCanvas.height;
    let drawW = W - 48, drawH = drawW / glAspect;
    if (drawH > sceneH) { drawH = sceneH; drawW = drawH * glAspect; }
    const drawX = (W - drawW) / 2;
    const drawY = 24;

    ctx.save();
    roundedRect(ctx, drawX, drawY, drawW, drawH, 20);
    ctx.clip();
    ctx.drawImage(glCanvas, drawX, drawY, drawW, drawH);
    ctx.restore();

    // stats overlay beneath the screenshot
    const textTop = drawY + drawH + 44;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#EDE6DA';
    ctx.font = '600 28px system-ui, sans-serif';
    ctx.fillText(store.stage.label, W / 2, textTop);

    ctx.font = '400 16px system-ui, sans-serif';
    ctx.fillStyle = '#C7C2D6';
    ctx.fillText(
      `${store.data.xp} XP  ·  ${store.data.streak}-day streak  ·  ${store.data.focusMinutesTotal} min focused`,
      W / 2, textTop + 30
    );

    ctx.font = '400 13px system-ui, sans-serif';
    ctx.fillStyle = '#8D8AA0';
    ctx.fillText('Micro-Habit Companion', W / 2, H - 28);

    return canvas;
  }

  function downloadSnapshot(store) {
    const scene = window.MHC.scene;
    if (!scene) { console.warn('[shareCard] scene not ready yet'); return; }
    const canvas = build(store, scene);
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
