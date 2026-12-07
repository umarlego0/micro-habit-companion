/**
 * petEngine.js
 * Renders the companion as inline SVG (both in the HUD card and inside
 * the isometric room stage) and drives the animation state machine
 * (idle / happy / focus / sleepy) via CSS classes + rAF blinking.
 */

(function () {
  const BODY_COLORS = {
    egg:    { base: '#E8DCC8', shade: '#CBB98F' },
    hatch:  { base: '#F2A65A', shade: '#C97F36' },
    sprout: { base: '#8FA998', shade: '#5E7F6C' },
    adept:  { base: '#7C8FD8', shade: '#515FA6' },
    elder:  { base: '#D88C8C', shade: '#A95757' },
  };

  function svgFor(stageId, mood, isFocus = false) {
    const c = BODY_COLORS[stageId] || BODY_COLORS.egg;
    const isEgg = stageId === 'egg';
    const happy = mood > 0.6;
    const sleepy = mood < 0.35 && !isFocus;

    const eyes = isEgg
      ? ''
      : sleepy
        ? `<path d="M -10 -4 Q -6 -1 -2 -4" stroke="#2B2B36" stroke-width="2.2" fill="none" stroke-linecap="round"/>
           <path d="M 2 -4 Q 6 -1 10 -4" stroke="#2B2B36" stroke-width="2.2" fill="none" stroke-linecap="round"/>`
        : `<circle class="mhc-eye" cx="-7" cy="-4" r="2.8" fill="#2B2B36"/>
           <circle class="mhc-eye" cx="7" cy="-4" r="2.8" fill="#2B2B36"/>
           <circle cx="-6" cy="-5" r="0.9" fill="#FFF"/>
           <circle cx="8" cy="-5" r="0.9" fill="#FFF"/>`;

    const mouth = isEgg
      ? ''
      : happy
        ? `<path d="M -5 4 Q 0 10 5 4" stroke="#2B2B36" stroke-width="2.2" fill="none" stroke-linecap="round"/>`
        : `<path d="M -4 5 Q 0 7 4 5" stroke="#2B2B36" stroke-width="2" fill="none" stroke-linecap="round"/>`;

    const cheeks = (happy && !isEgg)
      ? `<circle cx="-13" cy="2" r="3.2" fill="#F28B82" opacity="0.55"/>
         <circle cx="13" cy="2" r="3.2" fill="#F28B82" opacity="0.55"/>`
      : '';

    const crackLines = isEgg
      ? `<path d="M -6 -14 L -2 -6 L 4 -10 L 7 -3" stroke="${c.shade}" stroke-width="1.8" fill="none" stroke-linecap="round" opacity="0.7"/>`
      : '';

    const limbs = isEgg
      ? ''
      : `<ellipse class="mhc-limb mhc-limb-l" cx="-16" cy="18" rx="5.5" ry="7" fill="${c.shade}"/>
         <ellipse class="mhc-limb mhc-limb-r" cx="16" cy="18" rx="5.5" ry="7" fill="${c.shade}"/>`;

    let headgear = '';
    if (stageId === 'sprout') {
      headgear = `<path d="M 0 -24 Q -10 -34 -16 -27 Q -8 -21 0 -24 Z" fill="#6D9E7B" stroke="#4D7759" stroke-width="1.2"/>
                  <path d="M 0 -24 Q 10 -34 16 -27 Q 8 -21 0 -24 Z" fill="#8FA998" stroke="#4D7759" stroke-width="1.2"/>`;
    } else if (stageId === 'adept') {
      headgear = `<path d="M -14 -21 L 0 -38 L 14 -21 Z" fill="#515FA6" stroke="#39447D" stroke-width="1.5" stroke-linejoin="round"/>
                  <ellipse cx="0" cy="-21" rx="18" ry="4" fill="#6676C4" stroke="#39447D" stroke-width="1.5"/>
                  <circle cx="0" cy="-29" r="2.2" fill="#F2A65A"/>`;
    } else if (stageId === 'elder') {
      headgear = `<path d="M -11 -22 L -7 -33 L 0 -26 L 7 -33 L 11 -22 Z" fill="#E7C96B" stroke="#B89640" stroke-width="1.4" stroke-linejoin="round"/>`;
    }

    const focusProp = (isFocus && !isEgg)
      ? `<g transform="translate(0, 14)">
           <rect x="-14" y="0" width="28" height="14" rx="2" fill="#EDE6DA" stroke="#8D8AA0" stroke-width="1.2"/>
           <line x1="0" y1="0" x2="0" y2="14" stroke="#8D8AA0" stroke-width="1.2"/>
         </g>`
      : '';

    return `
    <svg class="mhc-pet-svg" viewBox="-42 -44 84 82" aria-hidden="true">
      <ellipse cx="0" cy="26" rx="20" ry="5.5" fill="#000" opacity="0.22"/>
      ${limbs}
      <ellipse class="mhc-body" cx="0" cy="0" rx="22" ry="24" fill="${c.base}" stroke="${c.shade}" stroke-width="2"/>
      ${crackLines}
      ${headgear}
      <g class="mhc-face">${eyes}${cheeks}${mouth}</g>
      ${focusProp}
    </svg>`;
  }

  class PetEngine {
    constructor(mountEl) {
      this.mountEl = mountEl;
      this.state = 'idle'; // idle | happy | focus | sleepy
      this.blinkTimer = 0;
      this._tick = this._tick.bind(this);
      requestAnimationFrame(this._tick);
    }

    _getTargets() {
      const roomPet = document.getElementById('room-pet-mount');
      return roomPet ? [this.mountEl, roomPet] : [this.mountEl];
    }

    render(store) {
      const stage = store.stage;
      const mood = store.data.mood;
      const isFocus = this.state === 'focus';
      const markup = svgFor(stage.id, mood, isFocus);

      for (const el of this._getTargets()) {
        el.innerHTML = markup;
        el.dataset.stage = stage.id;
        el.classList.toggle('mhc-pet--sleepy', mood < 0.35 && !isFocus);
        el.classList.toggle('mhc-pet--focus', isFocus);
      }
    }

    setState(state, durationMs) {
      this.state = state;
      if (window.MHC && window.MHC.store) {
        this.render(window.MHC.store);
      }
      for (const el of this._getTargets()) {
        el.classList.add('mhc-pet--pulse');
        setTimeout(() => el.classList.remove('mhc-pet--pulse'), 600);
      }
      if (durationMs) {
        setTimeout(() => {
          if (this.state === state) {
            this.state = 'idle';
            if (window.MHC && window.MHC.store) this.render(window.MHC.store);
          }
        }, durationMs);
      }
    }

    celebrate() {
      for (const el of this._getTargets()) {
        el.classList.add('mhc-pet--celebrate');
        setTimeout(() => el.classList.remove('mhc-pet--celebrate'), 900);
      }
    }

    _tick() {
      this.blinkTimer -= 16.6;
      if (this.blinkTimer <= 0) {
        for (const el of this._getTargets()) {
          el.classList.add('mhc-pet--blink');
          setTimeout(() => el.classList.remove('mhc-pet--blink'), 140);
        }
        this.blinkTimer = 2600 + Math.random() * 3000;
      }
      requestAnimationFrame(this._tick);
    }
  }

  window.MHC = window.MHC || {};
  window.MHC.PetEngine = PetEngine;
  window.MHC.petSvgFor = svgFor;
})();