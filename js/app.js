/**
 * app.js
 * Thin DOM/3D glue layer. Owns DOM lookups and event listeners only;
 * state.js / timer.js / audio.js / scene3d.js own their own logic.
 *
 * Loaded as a module (so it can `import` the scene engine + catalog),
 * after state.js, timer.js and audio.js have already run as classic
 * scripts and populated window.MHC.store / FocusTimer / audio.
 */

import { SceneEngine } from './scene3d.js';
import { CATALOG } from './assets3d.js';

const store = window.MHC.store;
const audio = window.MHC.audio;
const timer = new window.MHC.FocusTimer();

const scene = new SceneEngine(document.getElementById('webgl-canvas'));
window.MHC.scene = scene;      // so shareCard.js (a classic script) can reach it
window.MHC.CATALOG = CATALOG;  // kept for parity with earlier builds / debugging

// ---------- generic render pass ----------
function renderAll() {
  scene.render(store);

  document.getElementById('stage-label').textContent = store.stage.label;
  document.getElementById('stage-fill').style.width = `${Math.round(store.stageProgress * 100)}%`;
  document.getElementById('coin-count').textContent = store.data.coins;
  document.getElementById('streak-count').textContent = store.data.streak;
  document.getElementById('mood-pct').textContent = `${Math.round(store.data.mood * 100)}%`;

  renderHabits();
  renderShop();
}

function renderHabits() {
  const list = document.getElementById('habit-list');
  list.innerHTML = '';
  for (const h of store.data.habits) {
    const li = document.createElement('li');
    li.className = 'mhc-habit' + (h.doneToday ? ' mhc-habit--done' : '');
    li.innerHTML = `<span>${h.icon} ${h.label}</span><button aria-label="Mark ${h.label} done">${h.doneToday ? '✓' : ''}</button>`;
    li.querySelector('button').addEventListener('click', () => {
      if (h.doneToday) return;
      store.completeHabit(h.id);
      audio.chimeHabit();
      scene.setPetState('happy', 1200);
    });
    list.appendChild(li);
  }
}

function renderShop() {
  const listEl = document.getElementById('shop-list');
  listEl.innerHTML = '';
  for (const id of store.data.shopUnlocked) {
    const def = CATALOG[id];
    const owned = store.data.inventory[id] || 0;
    const locked = def.price > 0 && owned === 0 && store.data.coins < def.price;
    const item = document.createElement('div');
    item.className = 'mhc-shop-item' + (locked ? ' mhc-shop-item--locked' : '');
    item.draggable = owned > 0; // can only drag items you own onto the 3D room
    item.innerHTML = `
      <span class="mhc-shop-item__emoji">${def.emoji}</span>
      <span class="mhc-shop-item__info">${def.label}<br/><span class="mhc-shop-item__price">${owned > 0 ? `owned x${owned}` : `${def.price} coins`}</span></span>
      ${owned === 0 ? `<button class="mhc-btn mhc-btn--ghost" data-buy="${id}">Buy</button>` : ''}
    `;
    if (owned > 0) {
      item.addEventListener('dragstart', (e) => {
        e.dataTransfer.setData('text/mhc-item', id);
        scene.setDragItem(id);
      });
    }
    const buyBtn = item.querySelector('[data-buy]');
    if (buyBtn) {
      buyBtn.addEventListener('click', () => {
        const ok = store.buyItem(id, def.price);
        if (ok) { audio.chimePurchase(); scene.celebrate(); }
      });
    }
    listEl.appendChild(item);
  }
}

store.onChange(renderAll);
renderAll();

// ---------- timer wiring ----------
const timeEl = document.getElementById('timer-display');
const btnStart = document.getElementById('btn-start');
const btnPause = document.getElementById('btn-pause');
const btnSkip = document.getElementById('btn-skip');
const modeFocusBtn = document.getElementById('mode-focus');
const modeBreakBtn = document.getElementById('mode-break');

function fmt(ms) {
  const total = Math.ceil(ms / 1000);
  const m = Math.floor(total / 60).toString().padStart(2, '0');
  const s = (total % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
}

function syncModeButtons() {
  modeFocusBtn.classList.toggle('mhc-mode-btn--active', timer.mode === 'focus');
  modeBreakBtn.classList.toggle('mhc-mode-btn--active', timer.mode === 'break');
}

timer.addEventListener('tick', (e) => { timeEl.textContent = fmt(e.detail.remainingMs); });
timer.addEventListener('start', () => {
  btnStart.disabled = true; btnPause.disabled = false;
  scene.setPetState('focus');
  syncModeButtons();
});
timer.addEventListener('pause', () => { btnStart.disabled = false; btnPause.disabled = true; });
timer.addEventListener('complete', (e) => {
  btnStart.disabled = false; btnPause.disabled = true;
  syncModeButtons();
  timeEl.textContent = fmt(timer.currentRemainingMs());
  if (e.detail.mode === 'focus' && !e.detail.skipped) {
    audio.chimeSession();
    scene.celebrate();
  } else {
    scene.setPetState('idle');
  }
});

btnStart.addEventListener('click', () => timer.start());
btnPause.addEventListener('click', () => { timer.pause(); scene.setPetState('idle'); });
btnSkip.addEventListener('click', () => timer.skip());
modeFocusBtn.addEventListener('click', () => { if (!timer.isRunning) { timer.mode = 'focus'; timer.reset(); syncModeButtons(); } });
modeBreakBtn.addEventListener('click', () => { if (!timer.isRunning) { timer.mode = 'break'; timer.reset(); syncModeButtons(); } });

timeEl.textContent = fmt(timer.currentRemainingMs());

// ---------- sound + rain toggles ----------
const toggleSound = document.getElementById('toggle-sound');
const toggleRain = document.getElementById('toggle-rain');
toggleSound.addEventListener('change', () => {
  audio.setEnabled(toggleSound.checked);
  store.setSetting('sound', toggleSound.checked);
});
toggleRain.addEventListener('change', () => {
  audio.toggleRain(toggleRain.checked); // procedural rain SFX (audio.js, unchanged)
  scene.setRain(toggleRain.checked);    // matching rain particles in the 3D room
});
toggleSound.checked = store.data.settings.sound;
audio.setEnabled(store.data.settings.sound);

// ---------- shop drawer ----------
const drawer = document.getElementById('shop-drawer');
document.getElementById('btn-shop').addEventListener('click', () => {
  drawer.classList.add('mhc-drawer--open');
  drawer.setAttribute('aria-hidden', 'false');
});
document.getElementById('btn-close-shop').addEventListener('click', () => {
  drawer.classList.remove('mhc-drawer--open');
  drawer.setAttribute('aria-hidden', 'true');
});

// ---------- snapshot ----------
document.getElementById('btn-snapshot').addEventListener('click', () => window.MHC.downloadSnapshot(store));

// ---------- debug panel ----------
const debugPanel = document.getElementById('debug-panel');
document.getElementById('btn-debug').addEventListener('click', () => {
  debugPanel.hidden = !debugPanel.hidden;
});
document.getElementById('dbg-add-xp').addEventListener('click', () => store.addXP(50));
document.getElementById('dbg-add-coins').addEventListener('click', () => store.addCoins(100));
document.getElementById('dbg-finish-timer').addEventListener('click', () => {
  if (timer.isRunning) timer.endAt = Date.now() - 1;
  else { timer.start(); timer.endAt = Date.now() - 1; }
});
document.getElementById('dbg-next-day').addEventListener('click', () => {
  store.data.lastSeenDay = '1970-0-0';
  store._applyDailyResetIfNeeded();
});
document.getElementById('dbg-export').addEventListener('click', () => {
  const blob = new Blob([store.exportSave()], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = 'micro-habit-save.json';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
});
document.getElementById('dbg-reset').addEventListener('click', () => {
  if (confirm('Hard reset? This clears all progress.')) store.hardReset();
});

// request notification permission lazily, only on first user gesture
document.body.addEventListener('click', function reqNotif() {
  if ('Notification' in window && Notification.permission === 'default') {
    Notification.requestPermission().then((perm) => {
      store.setSetting('notifications', perm === 'granted');
    });
  }
  document.body.removeEventListener('click', reqNotif);
}, { once: true });
