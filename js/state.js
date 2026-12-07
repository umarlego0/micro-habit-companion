/**
 * state.js
 * Single source of truth for the companion's persistent data.
 * Everything lives in localStorage under one namespaced key so the
 * whole save can be exported/reset as one blob.
 */

const STORAGE_KEY = 'mhc.save.v1';

const EVOLUTION_STAGES = [
  { id: 'egg',    label: 'Egg',        minXP: 0 },
  { id: 'hatch',  label: 'Hatchling',  minXP: 40 },
  { id: 'sprout', label: 'Sprout',     minXP: 120 },
  { id: 'adept',  label: 'Adept',      minXP: 280 },
  { id: 'elder',  label: 'Elder',      minXP: 520 },
];

const DEFAULT_SAVE = {
  version: 1,
  createdAt: Date.now(),
  lastSeenDay: dayStamp(),
  coins: 20,
  xp: 0,
  streak: 0,
  longestStreak: 0,
  mood: 0.7,          // 0..1, decays slowly, boosted by sessions & habit checks
  focusMinutesToday: 0,
  focusMinutesTotal: 0,
  sessionsCompletedToday: 0,
  habits: [
    { id: 'water',   label: 'Drink water',  doneToday: false, icon: '💧' },
    { id: 'stretch', label: 'Stretch',       doneToday: false, icon: '🤸' },
    { id: 'tidy',    label: 'Tidy desk',     doneToday: false, icon: '🧹' },
  ],
  inventory: { 'plant-01': 1, 'rug-01': 1 },   // owned furniture ids -> count
  placed: [],          // [{ itemId, gx, gy }]
  shopUnlocked: ['plant-01', 'rug-01', 'lamp-01', 'shelf-01', 'crystal-01', 'cloud-01'],
  settings: { sound: true, notifications: false, focusLen: 25, breakLen: 5 },
};

function dayStamp(ts = Date.now()) {
  const d = new Date(ts);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

function clone(obj) { return JSON.parse(JSON.stringify(obj)); }

class StateStore {
  constructor() {
    this.listeners = new Set();
    this.data = this._load();
    this._applyDailyResetIfNeeded();
  }

  _load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return clone(DEFAULT_SAVE);
      const parsed = JSON.parse(raw);
      // shallow-merge against defaults so new fields added later don't crash old saves
      return { ...clone(DEFAULT_SAVE), ...parsed };
    } catch (e) {
      console.warn('[state] failed to load save, starting fresh', e);
      return clone(DEFAULT_SAVE);
    }
  }

  _save() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
    this.listeners.forEach((fn) => fn(this.data));
  }

  onChange(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }

  _applyDailyResetIfNeeded() {
    const today = dayStamp();
    if (this.data.lastSeenDay === today) return;

    const yesterday = dayStamp(Date.now() - 86400000);
    const allHabitsWereDone = this.data.habits.every((h) => h.doneToday);
    const hadFocusYesterday = this.data.focusMinutesToday > 0;
    const keptStreak = this.data.lastSeenDay === yesterday && (allHabitsWereDone || hadFocusYesterday);

    this.data.streak = keptStreak ? this.data.streak + 1 : (hadFocusYesterday || allHabitsWereDone ? 1 : 0);
    this.data.longestStreak = Math.max(this.data.longestStreak, this.data.streak);
    this.data.habits.forEach((h) => (h.doneToday = false));
    this.data.focusMinutesToday = 0;
    this.data.sessionsCompletedToday = 0;
    this.data.mood = Math.max(0.2, this.data.mood - 0.1); // a little homesick overnight
    this.data.lastSeenDay = today;
    this._save();
  }

  // ---- derived getters ----
  get stage() {
    let current = EVOLUTION_STAGES[0];
    for (const s of EVOLUTION_STAGES) if (this.data.xp >= s.minXP) current = s;
    return current;
  }

  get nextStage() {
    const idx = EVOLUTION_STAGES.findIndex((s) => s.id === this.stage.id);
    return EVOLUTION_STAGES[idx + 1] || null;
  }

  get stageProgress() {
    const next = this.nextStage;
    if (!next) return 1;
    const cur = this.stage.minXP;
    return (this.data.xp - cur) / (next.minXP - cur);
  }

  // ---- mutators ----
  addXP(amount) {
    this.data.xp += amount;
    this._save();
  }

  addCoins(amount) {
    this.data.coins = Math.max(0, this.data.coins + amount);
    this._save();
  }

  nudgeMood(delta) {
    this.data.mood = Math.min(1, Math.max(0, this.data.mood + delta));
    this._save();
  }

  completeHabit(id) {
    const h = this.data.habits.find((x) => x.id === id);
    if (!h || h.doneToday) return;
    h.doneToday = true;
    this.addXP(8);
    this.addCoins(3);
    this.nudgeMood(0.08);
    this._save();
  }

  recordFocusSession(minutes) {
    this.data.focusMinutesToday += minutes;
    this.data.focusMinutesTotal += minutes;
    this.data.sessionsCompletedToday += 1;
    this.addXP(Math.round(minutes * 2));
    this.addCoins(Math.round(minutes / 2) + 4);
    this.nudgeMood(0.12);
    this._save();
  }

  buyItem(itemId, price) {
    if (this.data.coins < price) return false;
    this.data.coins -= price;
    this.data.inventory[itemId] = (this.data.inventory[itemId] || 0) + 1;
    this._save();
    return true;
  }

  placeItem(itemId, gx, gy) {
    this.data.placed = this.data.placed.filter((p) => !(p.gx === gx && p.gy === gy));
    this.data.placed.push({ itemId, gx, gy });
    this._save();
  }

  removePlaced(gx, gy) {
    this.data.placed = this.data.placed.filter((p) => !(p.gx === gx && p.gy === gy));
    this._save();
  }

  setSetting(key, value) {
    this.data.settings[key] = value;
    this._save();
  }

  hardReset() {
    this.data = clone(DEFAULT_SAVE);
    this._save();
  }

  exportSave() { return JSON.stringify(this.data, null, 2); }

  importSave(json) {
    try {
      const parsed = JSON.parse(json);
      this.data = { ...clone(DEFAULT_SAVE), ...parsed };
      this._save();
      return true;
    } catch (e) {
      console.warn('[state] import failed', e);
      return false;
    }
  }
}

window.MHC = window.MHC || {};
window.MHC.EVOLUTION_STAGES = EVOLUTION_STAGES;
window.MHC.store = new StateStore();
