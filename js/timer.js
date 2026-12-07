/**
 * timer.js
 * Drift-free countdown: stores an absolute target end-time instead of
 * decrementing a counter each tick, so background-tab throttling never
 * causes the displayed time to lag reality. Syncs document.title and
 * fires a Web Notification (if permitted) on completion.
 */

(function () {
  class FocusTimer extends EventTarget {
    constructor() {
      super();
      this.mode = 'focus';       // 'focus' | 'break'
      this.endAt = null;         // epoch ms, null when stopped
      this.remainingMsAtPause = null;
      this.rafId = null;
      this.baseTitle = document.title;
      this._tick = this._tick.bind(this);
    }

    get durations() {
      const s = window.MHC.store.data.settings;
      return { focus: s.focusLen * 60000, break: s.breakLen * 60000 };
    }

    get isRunning() { return this.endAt !== null; }

    start(mode = this.mode) {
      this.mode = mode;
      const ms = this.remainingMsAtPause ?? this.durations[mode];
      this.endAt = Date.now() + ms;
      this.remainingMsAtPause = null;
      this._tick();
      this.dispatchEvent(new CustomEvent('start', { detail: { mode } }));
    }

    pause() {
      if (!this.isRunning) return;
      this.remainingMsAtPause = Math.max(0, this.endAt - Date.now());
      this.endAt = null;
      cancelAnimationFrame(this.rafId);
      document.title = this.baseTitle;
      this.dispatchEvent(new CustomEvent('pause'));
    }

    reset() {
      this.endAt = null;
      this.remainingMsAtPause = null;
      cancelAnimationFrame(this.rafId);
      document.title = this.baseTitle;
      this.dispatchEvent(new CustomEvent('tick', { detail: { remainingMs: this.durations[this.mode] } }));
    }

    skip() { this._complete(true); }

    _tick() {
      if (!this.isRunning) return;
      const remainingMs = this.endAt - Date.now();
      if (remainingMs <= 0) {
        this._complete(false);
        return;
      }
      document.title = `${this._fmt(remainingMs)} · ${this.mode === 'focus' ? 'Focusing' : 'Break'}`;
      this.dispatchEvent(new CustomEvent('tick', { detail: { remainingMs } }));
      this.rafId = requestAnimationFrame(this._tick);
    }

    _complete(skipped) {
      cancelAnimationFrame(this.rafId);
      const finishedMode = this.mode;
      this.endAt = null;
      this.remainingMsAtPause = null;
      document.title = this.baseTitle;

      if (finishedMode === 'focus' && !skipped) {
        const minutes = window.MHC.store.data.settings.focusLen;
        window.MHC.store.recordFocusSession(minutes);
      }
      this._notify(finishedMode);
      this.dispatchEvent(new CustomEvent('complete', { detail: { mode: finishedMode, skipped } }));

      // auto-queue the opposite mode, paused, ready for the user to start
      this.mode = finishedMode === 'focus' ? 'break' : 'focus';
      this.remainingMsAtPause = this.durations[this.mode];
      this.dispatchEvent(new CustomEvent('tick', { detail: { remainingMs: this.remainingMsAtPause } }));
    }

    _notify(finishedMode) {
      const s = window.MHC.store.data.settings;
      if (!s.notifications || !('Notification' in window) || Notification.permission !== 'granted') return;
      const title = finishedMode === 'focus' ? 'Focus session complete 🌱' : 'Break finished';
      const body = finishedMode === 'focus' ? 'Your companion grew a little. Time for a break?' : 'Ready for another sprint?';
      try { new Notification(title, { body }); } catch (e) { /* ignore */ }
    }

    _fmt(ms) {
      const total = Math.ceil(ms / 1000);
      const m = Math.floor(total / 60).toString().padStart(2, '0');
      const s = (total % 60).toString().padStart(2, '0');
      return `${m}:${s}`;
    }

    currentRemainingMs() {
      if (this.isRunning) return Math.max(0, this.endAt - Date.now());
      return this.remainingMsAtPause ?? this.durations[this.mode];
    }
  }

  window.MHC = window.MHC || {};
  window.MHC.FocusTimer = FocusTimer;
})();
