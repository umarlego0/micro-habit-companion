/**
 * app.js
 * Wires state.js / petEngine.js / roomEngine.js / timer.js / audio.js
 * together with the DOM. Kept deliberately thin: this file owns DOM
 * lookups and event listeners; the modules own their own logic.
 */

(function () {
  const store = window.MHC.store;
  const pet = new window.MHC.PetEngine(document.getElementById('pet-mount'));
  const room = new window.MHC.RoomEngine(document.querySelector('.mhc-stage .mhc-iso-wrap'));
  const timer = new window.MHC.FocusTimer();
  const audio = window.MHC.audio;
  const CATALOG = window.MHC.CATALOG;

  // ---------- generic render pass ----------
  function renderAll() {
    pet.render(store);
    room.render(store);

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
        pet.setState('happy', 1200);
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
      item.draggable = owned > 0; // can only drag items you own
      item.innerHTML = `
        <span class="mhc-shop-item__emoji">${def.emoji}</span>
        <span class="mhc-shop-item__info">${def.label}<br/><span class="mhc-shop-item__price">${owned > 0 ? `owned x${owned}` : `${def.price} coins`}</span></span>
        ${owned === 0 ? `<button class="mhc-btn mhc-btn--ghost" data-buy="${id}">Buy</button>` : ''}
      `;
      if (owned > 0) {
        item.addEventListener('dragstart', (e) => {
          e.dataTransfer.setData('text/mhc-item', id);
          room.setDragItem(id);
        });
      }
      const buyBtn = item.querySelector('[data-buy]');
      if (buyBtn) {
        buyBtn.addEventListener('click', () => {
          const ok = store.buyItem(id, def.price);
          if (ok) { audio.chimePurchase(); pet.celebrate(); }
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
    pet.setState('focus');
    syncModeButtons();
  });
  timer.addEventListener('pause', () => { btnStart.disabled = false; btnPause.disabled = true; });
  timer.addEventListener('complete', (e) => {
    btnStart.disabled = false; btnPause.disabled = true;
    syncModeButtons();
    timeEl.textContent = fmt(timer.currentRemainingMs());
    if (e.detail.mode === 'focus' && !e.detail.skipped) {
      audio.chimeSession();
      pet.celebrate();
    }
  });

  btnStart.addEventListener('click', () => timer.start());
  btnPause.addEventListener('click', () => timer.pause());
  btnSkip.addEventListener('click', () => timer.skip());
  modeFocusBtn.addEventListener('click', () => { if (!timer.isRunning) { timer.mode = 'focus'; timer.reset(); syncModeButtons(); } });
  modeBreakBtn.addEventListener('click', () => { if (!timer.isRunning) { timer.mode = 'break'; timer.reset(); syncModeButtons(); } });

  timeEl.textContent = fmt(timer.currentRemainingMs());

  // ---------- sound toggles ----------
  const toggleSound = document.getElementById('toggle-sound');
  const toggleRain = document.getElementById('toggle-rain');
  toggleSound.addEventListener('change', () => {
    audio.setEnabled(toggleSound.checked);
    store.setSetting('sound', toggleSound.checked);
  });
  toggleRain.addEventListener('change', () => audio.toggleRain(toggleRain.checked));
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
})();
