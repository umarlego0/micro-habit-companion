/**
 * assets3d.js
 * Modular low-poly / primitive blockout factory for every 3D mesh in
 * the scene. Nothing here touches the renderer, camera, or raycaster —
 * this file only *builds* geometry so individual builders can later be
 * swapped for custom Blender .glb/.gltf imports without touching
 * scene3d.js.
 *
 * Convention: every builder returns a THREE.Group whose origin (0,0,0)
 * sits at the bottom-center of the object ("pivot at y = 0"), so
 * scene3d.js can position everything by simply setting .position on
 * the returned group — exactly how a swapped-in glTF export would be
 * rigged.
 */

import * as THREE from 'three';

// ---------------------------------------------------------------
// Companion (pet) stage palette — kept in lockstep with the ids and
// hex values state.js's EVOLUTION_STAGES produces, so a stage id is
// the only thing scene3d.js needs to pass in.
// ---------------------------------------------------------------
const STAGE_COLORS = {
  egg:    { base: 0xE8DCC8, shade: 0xCBB98F },
  hatch:  { base: 0xF2A65A, shade: 0xC97F36 },
  sprout: { base: 0x8FA998, shade: 0x5E7F6C },
  adept:  { base: 0x7C8FD8, shade: 0x515FA6 },
  elder:  { base: 0xD88C8C, shade: 0xA95757 },
};

function standardMat(color, extra = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.65, metalness: 0.05, ...extra });
}

/**
 * Builds the companion creature for a given evolution stage.
 * @param {string} stageId - one of state.js's EVOLUTION_STAGES ids
 * @param {number} mood - 0..1, used only for a resting expression;
 *   live mood-driven animation (blink/bounce/focus) is scene3d.js's job.
 */
export function createCompanionMesh(stageId, mood = 0.7) {
  const colors = STAGE_COLORS[stageId] || STAGE_COLORS.egg;
  const isEgg = stageId === 'egg';
  const happy = mood > 0.6;

  const group = new THREE.Group();
  group.name = `companion-${stageId}`;
  group.userData.stageId = stageId;

  const bodyRadius = 0.42;
  const body = new THREE.Mesh(
    new THREE.SphereGeometry(bodyRadius, 24, 18),
    standardMat(colors.base)
  );
  body.position.y = bodyRadius;
  body.scale.y = 1.08;
  body.castShadow = true;
  body.name = 'body';
  group.add(body);
  group.userData.body = body;

  // subtle two-tone "shade" band standing in for shading/outline
  const band = new THREE.Mesh(
    new THREE.TorusGeometry(bodyRadius * 0.86, 0.025, 8, 24),
    standardMat(colors.shade)
  );
  band.rotation.x = Math.PI / 2;
  band.position.y = bodyRadius * 0.65;
  group.add(band);

  if (!isEgg) {
    // eyes (scaled to 0 on the Y axis for a quick low-poly "blink")
    const eyeMat = standardMat(0x2B2B36, { roughness: 0.3 });
    const eyeGeo = new THREE.SphereGeometry(0.05, 10, 10);
    const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
    eyeL.position.set(-0.15, bodyRadius + 0.08, bodyRadius * 0.82);
    eyeL.name = 'eyeL';
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.15;
    eyeR.name = 'eyeR';
    group.add(eyeL, eyeR);
    group.userData.eyes = [eyeL, eyeR];

    if (happy) {
      const cheekMat = standardMat(0xF28B82, { emissive: 0xF28B82, emissiveIntensity: 0.15 });
      const cheekGeo = new THREE.SphereGeometry(0.06, 8, 8);
      const cheekL = new THREE.Mesh(cheekGeo, cheekMat);
      cheekL.position.set(-0.26, bodyRadius - 0.02, bodyRadius * 0.7);
      cheekL.scale.set(1, 0.7, 0.4);
      const cheekR = cheekL.clone();
      cheekR.position.x = 0.26;
      group.add(cheekL, cheekR);
    }

    // limbs — simple squashed spheres standing in for feet
    const limbMat = standardMat(colors.shade);
    const limbGeo = new THREE.SphereGeometry(0.13, 10, 10);
    const limbL = new THREE.Mesh(limbGeo, limbMat);
    limbL.scale.set(1, 0.6, 1);
    limbL.position.set(-0.22, 0.09, 0.04);
    limbL.castShadow = true;
    const limbR = limbL.clone();
    limbR.position.x = 0.22;
    group.add(limbL, limbR);
  }

  // headgear — one small silhouette distinguishes each later stage
  if (stageId === 'sprout') {
    const leafMat = standardMat(colors.shade);
    const leafGeo = new THREE.ConeGeometry(0.11, 0.26, 6);
    const leafL = new THREE.Mesh(leafGeo, leafMat);
    leafL.position.set(-0.1, bodyRadius * 2 + 0.05, 0);
    leafL.rotation.z = 0.35;
    const leafR = leafL.clone();
    leafR.position.x = 0.1;
    leafR.rotation.z = -0.35;
    group.add(leafL, leafR);
  } else if (stageId === 'adept') {
    const hatMat = standardMat(0x515FA6);
    const hat = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.42, 16), hatMat);
    hat.position.y = bodyRadius * 2 + 0.16;
    hat.castShadow = true;
    const tipMat = standardMat(0xF2A65A, { emissive: 0xF2A65A, emissiveIntensity: 0.4 });
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 8), tipMat);
    tip.position.y = bodyRadius * 2 + 0.38;
    group.add(hat, tip);
  } else if (stageId === 'elder') {
    const crownMat = standardMat(0xE7C96B, { metalness: 0.4, roughness: 0.3 });
    const crown = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.045, 8, 16), crownMat);
    crown.rotation.x = Math.PI / 2;
    crown.position.y = bodyRadius * 2 + 0.06;
    group.add(crown);
    for (let i = 0; i < 5; i++) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.12, 6), crownMat);
      const a = (i / 5) * Math.PI * 2;
      spike.position.set(Math.cos(a) * 0.24, bodyRadius * 2 + 0.12, Math.sin(a) * 0.24);
      group.add(spike);
    }
  } else if (isEgg) {
    // simple crack accents as thin dark boxes
    const crackMat = standardMat(0x2B2B36, { roughness: 0.9 });
    const crack1 = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.18, 0.02), crackMat);
    crack1.position.set(-0.05, bodyRadius + 0.1, bodyRadius * 0.95);
    crack1.rotation.z = 0.4;
    group.add(crack1);
  }

  return group;
}

// ---------------------------------------------------------------
// Furniture catalog — UI metadata (label/price/emoji, used by the
// shop drawer) lives alongside each item's mesh builder so the two
// never drift out of sync.
// ---------------------------------------------------------------
export const CATALOG = {
  'plant-01':   { label: 'Potted plant', price: 0,  emoji: '🪴' },
  'rug-01':     { label: 'Round rug',    price: 0,  emoji: '🟤' },
  'lamp-01':    { label: 'Paper lamp',   price: 25, emoji: '🏮' },
  'shelf-01':   { label: 'Bookshelf',    price: 45, emoji: '📚' },
  'crystal-01': { label: 'Crystal',      price: 60, emoji: '🔮' },
  'cloud-01':   { label: 'Cloud lamp',   price: 80, emoji: '☁️' },
};

/** Builds a placeable furniture mesh. Falls back to a gray marker cube for unknown ids. */
export function createItemMesh(itemId) {
  const group = new THREE.Group();
  group.name = `item-${itemId}`;
  group.userData.itemId = itemId;

  switch (itemId) {
    case 'plant-01': {
      const pot = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.11, 0.18, 10),
        standardMat(0xA9754E)
      );
      pot.position.y = 0.09;
      pot.castShadow = true;
      const foliage = new THREE.Mesh(
        new THREE.IcosahedronGeometry(0.2, 0),
        standardMat(0x8FA998)
      );
      foliage.position.y = 0.34;
      foliage.castShadow = true;
      group.add(pot, foliage);
      break;
    }
    case 'rug-01': {
      const rug = new THREE.Mesh(
        new THREE.CylinderGeometry(0.46, 0.46, 0.02, 24),
        standardMat(0xD88C8C, { roughness: 0.95 })
      );
      rug.position.y = 0.01;
      rug.receiveShadow = true;
      group.add(rug);
      break;
    }
    case 'lamp-01': {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.05, 12), standardMat(0x3A3F55));
      base.position.y = 0.025;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.5, 8), standardMat(0x3A3F55));
      pole.position.y = 0.3;
      const shadeMat = standardMat(0xF2A65A, { emissive: 0xF2A65A, emissiveIntensity: 0.6, roughness: 0.4 });
      const shade = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.22, 10, 1, true), shadeMat);
      shade.position.y = 0.64;
      group.add(base, pole, shade);

      const light = new THREE.PointLight(0xF2A65A, 0.9, 3.2, 2);
      light.position.y = 0.58;
      group.add(light);
      group.userData.light = light; // scene3d can find/manage this if needed later
      break;
    }
    case 'shelf-01': {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.56, 0.16), standardMat(0x6B5842));
      frame.position.y = 0.28;
      frame.castShadow = true;
      group.add(frame);
      const bookColors = [0xD88C8C, 0x7C8FD8, 0x8FA998, 0xF2A65A];
      for (let i = 0; i < 4; i++) {
        const book = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.22, 0.12), standardMat(bookColors[i % bookColors.length]));
        book.position.set(-0.18 + i * 0.12, 0.46, 0.02);
        group.add(book);
      }
      break;
    }
    case 'crystal-01': {
      const mat = standardMat(0x7C8FD8, { emissive: 0x7C8FD8, emissiveIntensity: 0.55, roughness: 0.25, metalness: 0.2 });
      const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), mat);
      crystal.position.y = 0.26;
      crystal.castShadow = true;
      group.add(crystal);
      group.userData.spin = true; // scene3d may slowly rotate this for a bit of life
      break;
    }
    case 'cloud-01': {
      const mat = standardMat(0xEDE6DA, { roughness: 0.9 });
      const puffPositions = [
        [0, 0.3, 0, 0.17],
        [-0.14, 0.26, 0.04, 0.13],
        [0.15, 0.27, -0.03, 0.13],
        [0.02, 0.22, 0.1, 0.1],
      ];
      for (const [x, y, z, r] of puffPositions) {
        const puff = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), mat);
        puff.position.set(x, y, z);
        puff.castShadow = true;
        group.add(puff);
      }
      const light = new THREE.PointLight(0xC9D4F2, 0.5, 2.4, 2);
      light.position.y = 0.3;
      group.add(light);
      group.userData.light = light;
      break;
    }
    default: {
      const marker = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.3), standardMat(0x888888));
      marker.position.y = 0.15;
      group.add(marker);
    }
  }

  return group;
}

// ---------------------------------------------------------------
// Floor + room shell. These don't need the "swap in a .glb later"
// treatment as badly as the pet/items do, but builders are still
// kept separate and pure so scene3d.js only wires them up.
// ---------------------------------------------------------------

/** One isometric floor tile at grid cell (gx, gy); scene3d positions it. */
export function createFloorTile(gx, gy, tileSize) {
  const checker = (gx + gy) % 2 === 0 ? 0x2C3450 : 0x272E47;
  const tile = new THREE.Mesh(
    new THREE.BoxGeometry(tileSize * 0.96, 0.06, tileSize * 0.96),
    standardMat(checker, { roughness: 0.85 })
  );
  tile.userData.gx = gx;
  tile.userData.gy = gy;
  tile.name = `tile-${gx}-${gy}`;
  return tile;
}

/** Back-left + back-right walls and a starlit window, framing the room. */
export function createRoomShell(gridW, gridH, tileSize) {
  const group = new THREE.Group();
  const wallH = 2.6;
  const wallMat = standardMat(0x1D2233, { roughness: 0.95 });

  const wallBack = new THREE.Mesh(new THREE.PlaneGeometry(gridW * tileSize, wallH), wallMat);
  wallBack.position.set(0, wallH / 2, -(gridH * tileSize) / 2);
  wallBack.receiveShadow = true;
  group.add(wallBack);

  const wallLeft = new THREE.Mesh(new THREE.PlaneGeometry(gridH * tileSize, wallH), wallMat.clone());
  wallLeft.rotation.y = Math.PI / 2;
  wallLeft.position.set(-(gridW * tileSize) / 2, wallH / 2, 0);
  wallLeft.receiveShadow = true;
  group.add(wallLeft);

  // window: a lighter inset plane plus a small starfield of points behind it
  const windowGlass = new THREE.Mesh(
    new THREE.PlaneGeometry(gridW * tileSize * 0.32, wallH * 0.42),
    new THREE.MeshStandardMaterial({ color: 0x2E3550, emissive: 0x3A4470, emissiveIntensity: 0.4, roughness: 0.3 })
  );
  windowGlass.position.set(gridW * tileSize * 0.18, wallH * 0.62, -(gridH * tileSize) / 2 + 0.02);
  group.add(windowGlass);

  const starGeo = new THREE.BufferGeometry();
  const starCount = 60;
  const positions = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    positions[i * 3] = windowGlass.position.x + (Math.random() - 0.5) * (gridW * tileSize * 0.3);
    positions[i * 3 + 1] = windowGlass.position.y + (Math.random() - 0.5) * (wallH * 0.38);
    positions[i * 3 + 2] = windowGlass.position.z - 0.05;
  }
  starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const starMat = new THREE.PointsMaterial({ color: 0xEDE6DA, size: 0.035, transparent: true, opacity: 0.8 });
  const stars = new THREE.Points(starGeo, starMat);
  group.add(stars);

  return { group, stars, windowGlass };
}

/** A simple looping rain-drop particle system, shown above the whole room. */
export function createRainParticles(width, depth) {
  const count = 220;
  const geo = new THREE.BufferGeometry();
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    positions[i * 3] = (Math.random() - 0.5) * width * 1.1;
    positions[i * 3 + 1] = Math.random() * 3 + 0.2;
    positions[i * 3 + 2] = (Math.random() - 0.5) * depth * 1.1;
  }
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.PointsMaterial({ color: 0x9FB3E8, size: 0.03, transparent: true, opacity: 0.55 });
  const points = new THREE.Points(geo, mat);
  points.userData.speed = 2.4;
  points.userData.bounds = { width, depth, top: 3.2 };
  return points;
}
