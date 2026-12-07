/**
 * roomEngine.js
 * Renders a scaled-up isometric diorama room with architectural walls,
 * a starry/rainy window, the companion standing on the floor, and
 * custom inline SVG furniture items with drag-and-drop placement.
 */

(function () {
  const GRID_W = 5;
  const GRID_H = 5;
  const TILE_W = 96;
  const TILE_H = 48;
  const WALL_H = 148;

  const ITEM_SVGS = {
    'plant-01': `
      <svg viewBox="0 0 64 76" class="mhc-item-svg">
        <ellipse cx="32" cy="68" rx="16" ry="6" fill="rgba(0,0,0,0.32)"/>
        <path d="M21 48 L43 48 L39 67 Q32 70 25 67 Z" fill="#C47852" stroke="#8F5134" stroke-width="1.5"/>
        <ellipse cx="32" cy="48" rx="11" ry="3.5" fill="#5A3A29"/>
        <path d="M32 48 Q22 30 10 34 Q18 44 32 46 Z" fill="#5E8C6A" stroke="#3E6147" stroke-width="1.2"/>
        <path d="M32 48 Q42 28 54 33 Q46 43 32 46 Z" fill="#73A37F" stroke="#3E6147" stroke-width="1.2"/>
        <path d="M32 47 Q24 16 14 16 Q20 32 32 44 Z" fill="#85B591" stroke="#3E6147" stroke-width="1.2"/>
        <path d="M32 47 Q40 14 50 15 Q44 31 32 44 Z" fill="#6D9E79" stroke="#3E6147" stroke-width="1.2"/>
        <path d="M32 46 Q32 10 32 8 Q37 22 32 45 Z" fill="#94C4A0" stroke="#3E6147" stroke-width="1.2"/>
      </svg>`,
    'rug-01': `
      <svg viewBox="0 0 96 54" class="mhc-item-svg">
        <ellipse cx="48" cy="27" rx="42" ry="21" fill="#8C6D5E" stroke="#6B5044" stroke-width="1.8"/>
        <ellipse cx="48" cy="27" rx="34" ry="17" fill="none" stroke="#C9A88D" stroke-width="2" stroke-dasharray="4 3"/>
        <ellipse cx="48" cy="27" rx="22" ry="11" fill="#A68270" stroke="#D9BFA9" stroke-width="1.2"/>
      </svg>`,
    'lamp-01': `
      <svg viewBox="0 0 64 78" class="mhc-item-svg">
        <defs>
          <radialGradient id="mhc-lamp-glow" cx="50%" cy="42%" r="50%">
            <stop offset="0%" stop-color="#FFD28A" stop-opacity="0.65"/>
            <stop offset="100%" stop-color="#F2A65A" stop-opacity="0"/>
          </radialGradient>
        </defs>
        <circle cx="32" cy="34" r="30" fill="url(#mhc-lamp-glow)"/>
        <ellipse cx="32" cy="70" rx="14" ry="5" fill="rgba(0,0,0,0.32)"/>
        <line x1="26" y1="54" x2="22" y2="69" stroke="#5C4433" stroke-width="2.5" stroke-linecap="round"/>
        <line x1="38" y1="54" x2="42" y2="69" stroke="#5C4433" stroke-width="2.5" stroke-linecap="round"/>
        <rect x="20" y="18" width="24" height="36" rx="8" fill="#FFE7BA" stroke="#E0A960" stroke-width="1.8"/>
        <path d="M20 27 Q32 30 44 27 M20 36 Q32 39 44 36 M20 45 Q32 48 44 45" stroke="#E0A960" stroke-width="1" fill="none"/>
      </svg>`,
    'shelf-01': `
      <svg viewBox="0 0 74 88" class="mhc-item-svg">
        <polygon points="37,84 10,70 37,56 64,70" fill="rgba(0,0,0,0.32)"/>
        <polygon points="14,22 42,8 62,18 62,70 34,84 14,74" fill="#6E4E3A" stroke="#473022" stroke-width="1.6" stroke-linejoin="round"/>
        <polygon points="34,32 62,18 62,70 34,84" fill="#543929" stroke="#473022" stroke-width="1.6" stroke-linejoin="round"/>
        <polygon points="14,22 42,8 62,18 34,32" fill="#87624B" stroke="#473022" stroke-width="1.6" stroke-linejoin="round"/>
        <polygon points="37,35 59,24 59,38 37,49" fill="#322117"/>
        <polygon points="37,53 59,42 59,56 37,67" fill="#322117"/>
        <rect x="39" y="34" width="4" height="12" transform="skewY(-26)" fill="#8FA998"/>
        <rect x="44" y="34" width="4" height="12" transform="skewY(-26)" fill="#D88C8C"/>
        <rect x="49" y="34" width="4" height="12" transform="skewY(-26)" fill="#F2A65A"/>
        <rect x="41" y="52" width="5" height="12" transform="skewY(-26)" fill="#7C8FD8"/>
        <rect x="47" y="52" width="4" height="12" transform="skewY(-26)" fill="#EDE6DA"/>
      </svg>`,
    'crystal-01': `
      <svg viewBox="0 0 64 72" class="mhc-item-svg">
        <ellipse cx="32" cy="64" rx="16" ry="6" fill="rgba(0,0,0,0.32)"/>
        <ellipse cx="32" cy="61" rx="13" ry="5" fill="#4B4E6D" stroke="#2E3047" stroke-width="1.5"/>
        <polygon points="32,20 43,36 39,58 25,58 21,36" fill="#9B8CE8" stroke="#6859B8" stroke-width="1.5" stroke-linejoin="round"/>
        <polygon points="32,20 36,36 33,58 25,58 21,36" fill="#B9AEF5"/>
        <polygon points="21,42 26,48 24,59 17,59 16,49" fill="#7C8FD8" stroke="#515FA6" stroke-width="1.2"/>
        <circle cx="28" cy="31" r="2" fill="#FFF" opacity="0.8"/>
      </svg>`,
    'cloud-01': `
      <svg viewBox="0 0 74 78" class="mhc-item-svg">
        <ellipse cx="37" cy="70" rx="14" ry="5" fill="rgba(0,0,0,0.22)"/>
        <path d="M22 36 Q15 36 15 29 Q15 22 23 22 Q26 13 36 13 Q46 13 49 21 Q58 21 58 29 Q58 36 50 36 Z" fill="#F4F6FC" stroke="#B9C3E0" stroke-width="1.6"/>
        <line x1="26" y1="36" x2="26" y2="48" stroke="#B9C3E0" stroke-width="1.2"/>
        <line x1="37" y1="36" x2="37" y2="54" stroke="#B9C3E0" stroke-width="1.2"/>
        <line x1="48" y1="36" x2="48" y2="46" stroke="#B9C3E0" stroke-width="1.2"/>
        <circle cx="26" cy="50" r="2.5" fill="#FFE28A"/>
        <circle cx="37" cy="56" r="3" fill="#FFE28A"/>
        <circle cx="48" cy="48" r="2.5" fill="#FFE28A"/>
      </svg>`
  };

  const CATALOG = {
    'plant-01':   { label: 'Potted plant', price: 0,  emoji: '🪴', svg: ITEM_SVGS['plant-01'],   h: 50 },
    'rug-01':     { label: 'Round rug',    price: 0,  emoji: '🧶', svg: ITEM_SVGS['rug-01'],     h: 10, flat: true },
    'lamp-01':    { label: 'Paper lamp',   price: 25, emoji: '🏮', svg: ITEM_SVGS['lamp-01'],    h: 52 },
    'shelf-01':   { label: 'Bookshelf',    price: 45, emoji: '📚', svg: ITEM_SVGS['shelf-01'],   h: 62 },
    'crystal-01': { label: 'Crystal',      price: 60, emoji: '🔮', svg: ITEM_SVGS['crystal-01'], h: 46 },
    'cloud-01':   { label: 'Cloud lamp',   price: 80, emoji: '☁️', svg: ITEM_SVGS['cloud-01'],   h: 54 },
  };

  function isoPos(gx, gy) {
    const x = (gx - gy) * (TILE_W / 2);
    const y = (gx + gy) * (TILE_H / 2);
    return { x, y };
  }

  class RoomEngine {
    constructor(stageEl) {
      this.stageEl = stageEl;
      this.gridEl = stageEl.querySelector('.mhc-iso-grid');
      this.itemsEl = stageEl.querySelector('.mhc-iso-items');
      this.dragItemId = null;

      this._injectStarfield();
      this._buildArchitecture();
      this._buildGrid();
      this._mountRoomPet();
      this._wireDrop();
      this._wireRainToggle();
    }

    _injectStarfield() {
      const parent = this.stageEl.parentElement;
      if (!parent || parent.querySelector('.mhc-stars')) return;
      const stars = document.createElement('div');
      stars.className = 'mhc-stars';
      for (let i = 0; i < 36; i++) {
        const s = document.createElement('span');
        s.className = 'mhc-star';
        s.style.left = `${(i * 29 + 11) % 98}%`;
        s.style.top = `${(i * 43 + 7) % 85}%`;
        s.style.animationDelay = `${(i % 7) * 0.6}s`;
        stars.appendChild(s);
      }
      parent.insertBefore(stars, this.stageEl);
    }

    _buildArchitecture() {
      const oldWalls = this.stageEl.querySelector('.mhc-iso-walls');
      if (oldWalls) oldWalls.remove();

      const totalW = (GRID_W + GRID_H) * (TILE_W / 2);
      const totalH = (GRID_W + GRID_H) * (TILE_H / 2);
      const cx = totalW / 2;
      const topY = 0;
      const leftX = 0;
      const leftY = GRID_H * (TILE_H / 2);
      const rightX = totalW;
      const rightY = GRID_W * (TILE_H / 2);

      const wallsSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      wallsSvg.setAttribute('class', 'mhc-iso-walls');
      wallsSvg.setAttribute('viewBox', `0 ${-WALL_H - 12} ${totalW} ${totalH + WALL_H + 24}`);
      wallsSvg.style.width = `${totalW}px`;
      wallsSvg.style.height = `${totalH + WALL_H + 24}px`;
      wallsSvg.style.top = `${-WALL_H - 12}px`;

      wallsSvg.innerHTML = `
        <defs>
          <linearGradient id="mhc-wall-l" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#28304B"/>
            <stop offset="100%" stop-color="#1E243B"/>
          </linearGradient>
          <linearGradient id="mhc-wall-r" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#222940"/>
            <stop offset="100%" stop-color="#191F33"/>
          </linearGradient>
          <linearGradient id="mhc-win-light" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#9EB8E8" stop-opacity="0.16"/>
            <stop offset="100%" stop-color="#9EB8E8" stop-opacity="0"/>
          </linearGradient>
          <clipPath id="mhc-win-clip">
            <polygon points="${cx - 165},${leftY - 96} ${cx - 55},${topY - 41} ${cx - 55},${topY + 28} ${cx - 165},${leftY - 27}"/>
          </clipPath>
        </defs>

        <!-- Left Back Wall -->
        <polygon points="${leftX},${leftY} ${cx},${topY} ${cx},${topY - WALL_H} ${leftX},${leftY - WALL_H}"
                 fill="url(#mhc-wall-l)" stroke="#384366" stroke-width="1.5" stroke-linejoin="round"/>
        <!-- Left Baseboard -->
        <polygon points="${leftX},${leftY} ${cx},${topY} ${cx},${topY - 12} ${leftX},${leftY - 12}"
                 fill="#161B2B"/>

        <!-- Right Back Wall -->
        <polygon points="${cx},${topY} ${rightX},${rightY} ${rightX},${rightY - WALL_H} ${cx},${topY - WALL_H}"
                 fill="url(#mhc-wall-r)" stroke="#323C5C" stroke-width="1.5" stroke-linejoin="round"/>
        <!-- Right Baseboard -->
        <polygon points="${cx},${topY} ${rightX},${rightY} ${rightX},${rightY - 12} ${cx},${topY - 12}"
                 fill="#131726"/>

        <!-- Window Sky & Rain -->
        <polygon points="${cx - 165},${leftY - 96} ${cx - 55},${topY - 41} ${cx - 55},${topY + 28} ${cx - 165},${leftY - 27}"
                 fill="#121729"/>
        <g clip-path="url(#mhc-win-clip)">
          <circle cx="${cx - 82}" cy="${topY - 18}" r="7" fill="#EDE6DA" opacity="0.75"/>
          <circle cx="${cx - 135}" cy="${leftY - 68}" r="1.2" fill="#FFF" opacity="0.7"/>
          <circle cx="${cx - 110}" cy="${topY - 12}" r="1" fill="#FFF" opacity="0.6"/>
          <g class="mhc-win-rain">
            <line x1="${cx - 150}" y1="${leftY - 90}" x2="${cx - 162}" y2="${leftY - 50}" stroke="#8EB3E6" stroke-width="1.3"/>
            <line x1="${cx - 125}" y1="${leftY - 82}" x2="${cx - 137}" y2="${leftY - 42}" stroke="#8EB3E6" stroke-width="1.3"/>
            <line x1="${cx - 100}" y1="${topY - 35}" x2="${cx - 112}" y2="${topY + 5}" stroke="#8EB3E6" stroke-width="1.3"/>
            <line x1="${cx - 75}"  y1="${topY - 30}" x2="${cx - 87}"  y2="${topY + 10}" stroke="#8EB3E6" stroke-width="1.3"/>
            <line x1="${cx - 138}" y1="${leftY - 65}" x2="${cx - 150}" y2="${leftY - 25}" stroke="#8EB3E6" stroke-width="1.3"/>
            <line x1="${cx - 90}"  y1="${topY - 15}" x2="${cx - 102}" y2="${topY + 25}" stroke="#8EB3E6" stroke-width="1.3"/>
          </g>
        </g>

        <!-- Window Mullions & Frame -->
        <line x1="${cx - 110}" y1="${(leftY - 96 + topY - 41) / 2}" x2="${cx - 110}" y2="${(leftY - 27 + topY + 28) / 2}"
              stroke="#384366" stroke-width="4"/>
        <line x1="${cx - 165}" y1="${leftY - 61.5}" x2="${cx - 55}" y2="${topY - 6.5}"
              stroke="#384366" stroke-width="4"/>
        <polygon points="${cx - 165},${leftY - 96} ${cx - 55},${topY - 41} ${cx - 55},${topY + 28} ${cx - 165},${leftY - 27}"
                 fill="none" stroke="#45527A" stroke-width="4.5" stroke-linejoin="round"/>

        <!-- Soft Moonlight Cast onto Floor -->
        <polygon points="${cx - 165},${leftY - 27} ${cx - 55},${topY + 28} ${cx + 25},${topY + 85} ${cx - 85},${leftY + 30}"
                 fill="url(#mhc-win-light)" pointer-events="none"/>
      `;

      this.stageEl.insertBefore(wallsSvg, this.gridEl);
    }

    _buildGrid() {
      this.gridEl.innerHTML = '';
      this.gridEl.style.width = `${(GRID_W + GRID_H) * (TILE_W / 2)}px`;
      this.gridEl.style.height = `${(GRID_W + GRID_H) * (TILE_H / 2) + 24}px`;
      for (let gy = 0; gy < GRID_H; gy++) {
        for (let gx = 0; gx < GRID_W; gx++) {
          const { x, y } = isoPos(gx, gy);
          const tile = document.createElement('div');
          tile.className = 'mhc-tile';
          tile.dataset.gx = gx;
          tile.dataset.gy = gy;
          tile.style.transform = `translate(${x}px, ${y}px)`;
          this.gridEl.appendChild(tile);
        }
      }
    }

    _mountRoomPet() {
      if (this.stageEl.querySelector('#room-pet-mount')) return;
      const { x, y } = isoPos(2, 2);
      const petHolder = document.createElement('div');
      petHolder.id = 'room-pet-mount';
      petHolder.className = 'mhc-room-pet';
      petHolder.style.transform = `translate(${x}px, ${y - 24}px)`;
      this.stageEl.appendChild(petHolder);
    }

    _wireRainToggle() {
      const rainCheckbox = document.getElementById('toggle-rain');
      if (!rainCheckbox) return;
      const syncRain = () => {
        this.stageEl.classList.toggle('mhc-stage--raining', rainCheckbox.checked);
      };
      rainCheckbox.addEventListener('change', syncRain);
      syncRain();
    }

    _wireDrop() {
      this.gridEl.addEventListener('dragover', (e) => {
        const tile = e.target.closest('.mhc-tile');
        if (!tile) return;
        e.preventDefault();
        tile.classList.add('mhc-tile--hover');
      });
      this.gridEl.addEventListener('dragleave', (e) => {
        const tile = e.target.closest('.mhc-tile');
        if (tile) tile.classList.remove('mhc-tile--hover');
      });
      this.gridEl.addEventListener('drop', (e) => {
        const tile = e.target.closest('.mhc-tile');
        if (!tile) return;
        e.preventDefault();
        tile.classList.remove('mhc-tile--hover');
        const itemId = e.dataTransfer.getData('text/mhc-item') || this.dragItemId;
        if (!itemId) return;
        window.MHC.store.placeItem(itemId, Number(tile.dataset.gx), Number(tile.dataset.gy));
        this.dragItemId = null;
      });

      this.itemsEl.addEventListener('click', (e) => {
        const el = e.target.closest('.mhc-placed');
        if (!el) return;
        const gx = Number(el.dataset.gx), gy = Number(el.dataset.gy);
        window.MHC.store.removePlaced(gx, gy);
      });
    }

    _upgradeShopIcons() {
      document.querySelectorAll('#shop-list .mhc-shop-item').forEach((row) => {
        const info = row.querySelector('.mhc-shop-item__info');
        const iconSlot = row.querySelector('.mhc-shop-item__emoji');
        if (!info || !iconSlot || iconSlot.dataset.svgApplied) return;
        const label = info.firstChild ? info.firstChild.textContent.trim() : '';
        const entry = Object.values(CATALOG).find((c) => c.label === label);
        if (entry && entry.svg) {
          iconSlot.innerHTML = entry.svg;
          iconSlot.dataset.svgApplied = '1';
        }
      });
    }

    render(store) {
      this.itemsEl.innerHTML = '';
      const sorted = [...store.data.placed].sort((a, b) => (a.gx + a.gy) - (b.gx + b.gy));
      for (const p of sorted) {
        const def = CATALOG[p.itemId];
        if (!def) continue;
        const { x, y } = isoPos(p.gx, p.gy);
        const el = document.createElement('div');
        el.className = 'mhc-placed' + (def.flat ? ' mhc-placed--flat' : '');
        el.dataset.gx = p.gx;
        el.dataset.gy = p.gy;
        el.style.transform = `translate(${x}px, ${y - def.h}px)`;
        el.title = `${def.label} (click to pick up)`;
        el.innerHTML = def.svg || def.emoji;
        this.itemsEl.appendChild(el);
      }

      const hasLamp = store.data.placed.some((p) => p.itemId === 'lamp-01' || p.itemId === 'cloud-01');
      this.stageEl.classList.toggle('mhc-stage--warm', hasLamp);

      requestAnimationFrame(() => this._upgradeShopIcons());
    }

    setDragItem(itemId) { this.dragItemId = itemId; }
  }

  window.MHC = window.MHC || {};
  window.MHC.RoomEngine = RoomEngine;
  window.MHC.CATALOG = CATALOG;
})();