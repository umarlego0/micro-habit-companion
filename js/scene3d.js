/**
 * scene3d.js
 * Owns the Three.js renderer, isometric orthographic camera, lighting
 * rig, the floor-grid raycasting needed for drag-and-drop furniture
 * placement, the weather-particle system, and the companion's small
 * animation state machine (idle / happy / focus / sleepy / celebrate).
 *
 * This module never builds geometry itself — it only positions and
 * animates whatever assets3d.js hands it — so swapping a builder for
 * a real .glb later needs no changes here.
 */

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  createCompanionMesh,
  createItemMesh,
  createFloorTile,
  createRoomShell,
  createRainParticles,
} from './assets3d.js';

const GRID_W = 5;
const GRID_H = 5;
const TILE = 1.3;
const PET_CELL = { gx: 2, gy: 2 };

export class SceneEngine {
  constructor(canvas) {
    this.canvas = canvas;
    this.clock = new THREE.Clock();

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x10131f);
    this.scene.fog = new THREE.Fog(0x10131f, 8, 20);

    this.petGroup = null;
    this.petState = 'idle';          // idle | happy | focus | sleepy
    this.celebrateUntil = 0;
    this.nextBlinkAt = 1.5;
    this.itemMeshes = new Map();     // "gx,gy" -> THREE.Group
    this.dragItemId = null;
    this.rainOn = false;
    this.rainPoints = null;
    this.hoveredTile = null;

    this._setupCamera();
    this._setupLights();
    this._buildRoom();
    this._wireInteraction();

    this._resizeObserver = new ResizeObserver(() => this._onResize());
    this._resizeObserver.observe(this.canvas.parentElement || this.canvas);
    this._onResize();

    this._animate = this._animate.bind(this);
    requestAnimationFrame(this._animate);
  }

  // ---------------------------------------------------------------
  // Setup
  // ---------------------------------------------------------------
  _setupCamera() {
    const aspect = this._aspect();
    const frustumSize = 7.2;
    this.frustumSize = frustumSize;
    this.camera = new THREE.OrthographicCamera(
      (-frustumSize * aspect) / 2, (frustumSize * aspect) / 2,
      frustumSize / 2, -frustumSize / 2,
      0.1, 100
    );
    this.camera.position.set(6, 6.4, 6);
    this.camera.lookAt(0, 0.6, 0);

    this.controls = new OrbitControls(this.camera, this.canvas);
    this.controls.target.set(0, 0.6, 0);
    this.controls.enablePan = false;
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.minZoom = 0.7;
    this.controls.maxZoom = 1.6;
    this.controls.minPolarAngle = Math.PI / 5;
    this.controls.maxPolarAngle = Math.PI / 2.1;
    this.controls.minAzimuthAngle = -Math.PI / 3.2;
    this.controls.maxAzimuthAngle = Math.PI / 3.2;
    this.controls.update();
  }

  _setupLights() {
    this.scene.add(new THREE.HemisphereLight(0x4d5a94, 0x0c0d16, 0.65));
    this.scene.add(new THREE.AmbientLight(0x40406a, 0.4));

    this.lampLight = new THREE.PointLight(0xF2A65A, 1.1, 9, 2);
    this.lampLight.position.set(1.6, 2.3, 1.2);
    this.lampLight.castShadow = true;
    this.lampLight.shadow.mapSize.set(1024, 1024);
    this.scene.add(this.lampLight);

    const moon = new THREE.DirectionalLight(0x7C8FD8, 0.3);
    moon.position.set(-5, 6, -4);
    this.scene.add(moon);
  }

  _buildRoom() {
    this.floorTiles = [];
    this.offsetX = -(GRID_W * TILE) / 2 + TILE / 2;
    this.offsetZ = -(GRID_H * TILE) / 2 + TILE / 2;

    for (let gy = 0; gy < GRID_H; gy++) {
      for (let gx = 0; gx < GRID_W; gx++) {
        const tile = createFloorTile(gx, gy, TILE);
        const pos = this.gridToWorld(gx, gy);
        tile.position.set(pos.x, 0, pos.z);
        tile.receiveShadow = true;
        this.scene.add(tile);
        this.floorTiles.push(tile);
      }
    }

    const shell = createRoomShell(GRID_W, GRID_H, TILE);
    shell.group.position.set(0, 0, 0);
    this.scene.add(shell.group);
    this.stars = shell.stars;
  }

  // ---------------------------------------------------------------
  // Grid <-> world helpers
  // ---------------------------------------------------------------
  gridToWorld(gx, gy) {
    return new THREE.Vector3(this.offsetX + gx * TILE, 0, this.offsetZ + gy * TILE);
  }

  // ---------------------------------------------------------------
  // Interaction: HTML5 drag-and-drop from the shop drawer onto the
  // canvas, resolved via raycasting against the floor tiles; plain
  // click-to-pick-up on placed furniture.
  // ---------------------------------------------------------------
  _wireInteraction() {
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();

    this.canvas.addEventListener('dragover', (e) => {
      e.preventDefault();
      this._highlightTileUnder(e.clientX, e.clientY);
    });
    this.canvas.addEventListener('dragleave', () => this._clearHighlight());
    this.canvas.addEventListener('drop', (e) => {
      e.preventDefault();
      const itemId = e.dataTransfer.getData('text/mhc-item') || this.dragItemId;
      this._clearHighlight();
      if (!itemId) return;
      const cell = this._tileUnder(e.clientX, e.clientY);
      if (cell) window.MHC.store.placeItem(itemId, cell.gx, cell.gy);
      this.dragItemId = null;
    });
    this.canvas.addEventListener('click', (e) => {
      const hit = this._placedItemUnder(e.clientX, e.clientY);
      if (hit) window.MHC.store.removePlaced(hit.gx, hit.gy);
    });
  }

  setDragItem(itemId) { this.dragItemId = itemId; }

  _setPointerFromEvent(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    this.pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);
  }

  _tileUnder(clientX, clientY) {
    this._setPointerFromEvent(clientX, clientY);
    const hits = this.raycaster.intersectObjects(this.floorTiles);
    if (!hits.length) return null;
    return { gx: hits[0].object.userData.gx, gy: hits[0].object.userData.gy };
  }

  _highlightTileUnder(clientX, clientY) {
    this._setPointerFromEvent(clientX, clientY);
    const hits = this.raycaster.intersectObjects(this.floorTiles);
    this._clearHighlight();
    if (hits.length) {
      this.hoveredTile = hits[0].object;
      this.hoveredTile.material.emissive && this.hoveredTile.material.emissive.setHex(0x4a2f12);
      this.hoveredTile.material.emissiveIntensity = 0.5;
    }
  }

  _clearHighlight() {
    if (this.hoveredTile) {
      this.hoveredTile.material.emissive && this.hoveredTile.material.emissive.setHex(0x000000);
      this.hoveredTile = null;
    }
  }

  _placedItemUnder(clientX, clientY) {
    this._setPointerFromEvent(clientX, clientY);
    const objs = [...this.itemMeshes.values()];
    const hits = this.raycaster.intersectObjects(objs, true);
    if (!hits.length) return null;
    let obj = hits[0].object;
    while (obj && obj.userData.gx === undefined) obj = obj.parent;
    return obj ? { gx: obj.userData.gx, gy: obj.userData.gy } : null;
  }

  // ---------------------------------------------------------------
  // State sync — called by app.js whenever the store changes
  // ---------------------------------------------------------------
  render(store) {
    this._syncPet(store);
    this._syncItems(store);
  }

  _syncPet(store) {
    const stage = store.stage;
    if (!this.petGroup || this.petGroup.userData.stageId !== stage.id) {
      if (this.petGroup) this.scene.remove(this.petGroup);
      this.petGroup = createCompanionMesh(stage.id, store.data.mood);
      const pos = this.gridToWorld(PET_CELL.gx, PET_CELL.gy);
      this.petGroup.position.set(pos.x, 0, pos.z);
      this.petBaseY = 0;
      this.scene.add(this.petGroup);
    }
  }

  _syncItems(store) {
    const keep = new Set();
    for (const p of store.data.placed) {
      const key = `${p.gx},${p.gy}`;
      keep.add(key);
      if (this.itemMeshes.has(key)) continue;
      const mesh = createItemMesh(p.itemId);
      mesh.userData.gx = p.gx;
      mesh.userData.gy = p.gy;
      const pos = this.gridToWorld(p.gx, p.gy);
      mesh.position.set(pos.x, 0, pos.z);
      this.scene.add(mesh);
      this.itemMeshes.set(key, mesh);
    }
    for (const [key, mesh] of this.itemMeshes) {
      if (keep.has(key)) continue;
      this.scene.remove(mesh);
      this.itemMeshes.delete(key);
    }
  }

  // ---------------------------------------------------------------
  // Pet state machine (driven by timer/habit events in app.js)
  // ---------------------------------------------------------------
  setPetState(state, durationMs) {
    this.petState = state;
    if (durationMs) {
      setTimeout(() => { if (this.petState === state) this.petState = 'idle'; }, durationMs);
    }
  }

  celebrate() {
    this.celebrateUntil = this.clock.getElapsedTime() + 0.9;
  }

  // ---------------------------------------------------------------
  // Weather
  // ---------------------------------------------------------------
  setRain(on) {
    this.rainOn = on;
    if (on && !this.rainPoints) {
      this.rainPoints = createRainParticles(GRID_W * TILE, GRID_H * TILE);
      this.scene.add(this.rainPoints);
    } else if (!on && this.rainPoints) {
      this.scene.remove(this.rainPoints);
      this.rainPoints = null;
    }
  }

  // ---------------------------------------------------------------
  // Snapshot support (shareCard.js renders the live frame, then calls this)
  // ---------------------------------------------------------------
  renderNow() {
    this.renderer.render(this.scene, this.camera);
  }

  // ---------------------------------------------------------------
  // Resize / animation loop
  // ---------------------------------------------------------------
  _aspect() {
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    return w / h;
  }

  _onResize() {
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h, false);
    const aspect = w / h;
    this.camera.left = (-this.frustumSize * aspect) / 2;
    this.camera.right = (this.frustumSize * aspect) / 2;
    this.camera.top = this.frustumSize / 2;
    this.camera.bottom = -this.frustumSize / 2;
    this.camera.updateProjectionMatrix();
  }

  _animate() {
    requestAnimationFrame(this._animate);
    const t = this.clock.getElapsedTime();
    const dt = this.clock.getDelta();
    this.controls.update();

    this._animatePet(t);
    this._animateItems(dt);
    if (this.rainPoints) this._animateRain(dt);
    if (this.stars) this.stars.material.opacity = 0.6 + Math.sin(t * 0.6) * 0.2;

    this.renderer.render(this.scene, this.camera);
  }

  _animatePet(t) {
    const pet = this.petGroup;
    if (!pet) return;

    const sleepy = this.petState === 'sleepy';
    const focus = this.petState === 'focus';
    const celebrating = t < this.celebrateUntil;

    // idle bob (slower + smaller when sleepy, calmer when focused)
    const bobSpeed = sleepy ? 1.0 : focus ? 1.3 : 1.8;
    const bobAmount = sleepy ? 0.02 : 0.045;
    pet.position.y = this.petBaseY + Math.sin(t * bobSpeed) * bobAmount;

    // gentle idle sway
    pet.rotation.y = celebrating ? Math.sin(t * 14) * 0.35 : Math.sin(t * 0.5) * 0.08;

    // blink: scale eyes down to ~0 briefly on a timer
    const eyes = pet.userData.eyes;
    if (eyes) {
      if (t >= this.nextBlinkAt) {
        eyes.forEach((e) => (e.scale.y = 0.1));
        if (t >= this.nextBlinkAt + 0.14) {
          eyes.forEach((e) => (e.scale.y = 1));
          this.nextBlinkAt = t + 2.4 + Math.random() * 2.8;
        }
      }
    }

    if (celebrating) {
      pet.scale.setScalar(1 + Math.sin(t * 16) * 0.06);
    } else {
      pet.scale.setScalar(1);
    }
  }

  _animateItems(dt) {
    for (const mesh of this.itemMeshes.values()) {
      const spinChild = mesh.children.find((c) => c.geometry instanceof THREE.OctahedronGeometry);
      if (spinChild) spinChild.rotation.y += dt * 0.6;
    }
  }

  _animateRain(dt) {
    const pos = this.rainPoints.geometry.attributes.position;
    const { top } = this.rainPoints.userData.bounds;
    const speed = this.rainPoints.userData.speed;
    for (let i = 0; i < pos.count; i++) {
      let y = pos.getY(i) - speed * dt;
      if (y < 0) y = top;
      pos.setY(i, y);
    }
    pos.needsUpdate = true;
  }
}
