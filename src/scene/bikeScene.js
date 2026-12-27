import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildBikeModel } from './bikeModel.js';
import { clampExplodeAmount, explodedPosition } from './explodeMath.js';

const SELECT_EMISSIVE = 0xc8f24b;
const HOVER_EMISSIVE = 0x8fb78a;
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export class BikeScene {
  constructor({
    canvas,
    labelLayer,
    store,
    modelMap,
    partNames,
    onPartClick,
    onEmptyClick,
    onContextLost,
  }) {
    this.canvas = canvas;
    this.container = canvas.parentElement;
    this.labelLayer = labelLayer;
    this.store = store;
    this.modelMap = modelMap;
    this.partNames = partNames || new Map();
    this.onPartClick = onPartClick;
    this.onEmptyClick = onEmptyClick;
    this.onContextLost = onContextLost;

    this.parts = new Map();
    this.labelEls = new Map();
    this.subLabels = [];
    this.raycaster = new THREE.Raycaster();
    this.pointerDown = null;
    this.hoverFrame = null;
    this.pendingHover = null;
    this.cameraTween = null;
    this.aspect = 1;
    this.ready = false;
    this.disposed = false;

    this.homeTarget = new THREE.Vector3(0.06, 0.54, 0);
    this.homeOffset = new THREE.Vector3(1.98, 1.16, 3.0);
    this._tick = this._tick.bind(this);
  }

  async init() {
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    this.reducedMotion = reducedMotion;

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(32, 1, 0.05, 40);
    this._setupLighting();
    this._setupStage();
    this._setupControls();
    this._resize();
    this._resizeObserver = new ResizeObserver(() => this._resize());
    this._resizeObserver.observe(this.container);

    // Let the loading state paint before building geometry.
    await new Promise((resolve) => {
      requestAnimationFrame(() => requestAnimationFrame(resolve));
    });

    this.model = buildBikeModel();
    this.scene.add(this.model.root);
    this._registerParts();

    this.resetView(true);
    this._syncWithState(this.store.get());

    this.unsubscribe = this.store.subscribe((state, previous) => this._onState(state, previous));
    this._bindEvents();

    this.ready = true;
    this.renderer.setAnimationLoop(this._tick);
  }

  _setupLighting() {
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const environment = new RoomEnvironment();
    this.environmentTexture = pmrem.fromScene(environment, 0.04).texture;
    this.scene.environment = this.environmentTexture;
    this.scene.environmentIntensity = 0.72;
    environment.dispose?.();
    pmrem.dispose();

    const hemi = new THREE.HemisphereLight(0xe6efff, 0x0a0c10, 0.55);
    this.scene.add(hemi);

    const key = new THREE.DirectionalLight(0xfff4e6, 2.7);
    key.position.set(2.4, 3.7, 2.9);
    key.target.position.set(0.06, 0.5, 0);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.camera.left = -1.5;
    key.shadow.camera.right = 1.5;
    key.shadow.camera.top = 1.5;
    key.shadow.camera.bottom = -1.3;
    key.shadow.camera.near = 0.5;
    key.shadow.camera.far = 9;
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.018;
    key.shadow.radius = 3;
    this.scene.add(key, key.target);
    this.keyLight = key;

    const rim = new THREE.DirectionalLight(0x9bb9ff, 1.35);
    rim.position.set(-2.6, 1.9, -2.4);
    rim.target.position.set(0.06, 0.5, 0);
    this.scene.add(rim, rim.target);

    const fill = new THREE.DirectionalLight(0xffffff, 0.42);
    fill.position.set(-1.2, 1.2, 2.8);
    this.scene.add(fill);
  }

  _setupStage() {
    // Shadow-catching studio floor
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(12, 12),
      new THREE.ShadowMaterial({ opacity: 0.42, color: 0x000000 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0.0002;
    floor.receiveShadow = true;
    this.scene.add(floor);

    // Faint technical grid + concentric rings for a studio-turntable feel
    const grid = new THREE.GridHelper(3.6, 36, 0x5e7186, 0x2a3643);
    grid.position.set(0.06, -0.0006, 0);
    grid.material.transparent = true;
    grid.material.opacity = 0.2;
    grid.material.depthWrite = false;
    this.scene.add(grid);

    const ringMaterial = (opacity) =>
      new THREE.MeshBasicMaterial({
        color: 0x53667a,
        transparent: true,
        opacity,
        depthWrite: false,
        side: THREE.DoubleSide,
      });

    for (const [radius, opacity] of [
      [0.72, 0.42],
      [0.9, 0.28],
      [1.08, 0.16],
    ]) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(radius, radius + 0.0016, 128), ringMaterial(opacity));
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(0.06, -0.0004, 0);
      this.scene.add(ring);
    }

    const arcMaterial = new THREE.MeshBasicMaterial({ color: 0xc8f24b, transparent: true, opacity: 0.55 });
    const arc = new THREE.Mesh(new THREE.RingGeometry(0.72, 0.726, 64, 1, 0.3, 0.95), arcMaterial);
    arc.rotation.x = -Math.PI / 2;
    arc.position.set(0.06, -0.0002, 0);
    this.scene.add(arc);

    // Soft radial "light pool" on the floor
    const glow = new THREE.Mesh(
      new THREE.CircleGeometry(1.15, 64),
      new THREE.MeshBasicMaterial({
        color: 0x43556b,
        transparent: true,
        opacity: 0.11,
        depthWrite: false,
      })
    );
    glow.rotation.x = -Math.PI / 2;
    glow.position.set(0.06, -0.0012, 0);
    this.scene.add(glow);
  }

  _setupControls() {
    this.controls = new OrbitControls(this.camera, this.canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.085;
    this.controls.rotateSpeed = 0.62;
    this.controls.zoomSpeed = 0.8;
    this.controls.panSpeed = 0.7;
    this.controls.screenSpacePanning = true;
    this.controls.minDistance = 1.05;
    this.controls.maxDistance = 9.5;
    this.controls.minPolarAngle = 0.16;
    this.controls.maxPolarAngle = Math.PI * 0.492;
    this.controls.target.copy(this.homeTarget);
    this.controls.addEventListener('start', () => {
      this.cameraTween = null;
    });
  }

  _registerParts() {
    const mapEntries = this.modelMap.nodes || [];
    for (const entry of mapEntries) {
      const modelPart = this.model.parts.get(entry.partId);
      const configGroup = modelPart?.group || this.model.root.getObjectByName(entry.nodeName);
      if (!configGroup) {
        console.warn(`[VeloLab] Model map references missing node "${entry.nodeName}" for part "${entry.partId}".`);
        continue;
      }
      const dir = new THREE.Vector3(...(entry.explodeDirection || [0, 0, 0]));
      if (dir.lengthSq() > 0) dir.normalize();
      const distance = Number(entry.explodeDistance) || 0;
      const meshes = modelPart?.meshes || [];
      const part = {
        id: entry.partId,
        group: configGroup,
        meshes,
        originalPosition: configGroup.position.clone(),
        explodeDirection: dir,
        explodeDistance: distance,
        highlightState: 'none',
      };
      this.parts.set(entry.partId, part);
      this._createLabel(part);
    }

    // Any part in the model that is not mapped still needs click support.
    for (const [id, modelPart] of this.model.parts.entries()) {
      if (!this.parts.has(id)) {
        this.parts.set(id, {
          id,
          group: modelPart.group,
          meshes: modelPart.meshes,
          originalPosition: modelPart.group.position.clone(),
          explodeDirection: new THREE.Vector3(),
          explodeDistance: 0,
          highlightState: 'none',
        });
        this._createLabel(this.parts.get(id));
      }
    }
  }

  _createLabel(part) {
    if (!this.labelLayer) return;
    const el = document.createElement('div');
    el.className = 'part-label';
    el.dataset.partId = part.id;
    el.hidden = true;
    const dot = document.createElement('span');
    dot.className = 'part-label-dot';
    const text = document.createElement('span');
    text.className = 'part-label-text';
    text.textContent = this.partNames.get(part.id) || part.id;
    el.append(dot, text);
    this.labelLayer.appendChild(el);
    this.labelEls.set(part.id, el);

    const subDefs = part.group.userData.subLabels || [];
    for (const def of subDefs) {
      const subEl = document.createElement('button');
      subEl.type = 'button';
      subEl.className = 'sub-label';
      subEl.dataset.subLabelId = def.id;
      subEl.dataset.partId = part.id;
      subEl.hidden = true;
      const subDot = document.createElement('span');
      subDot.className = 'sub-label-dot';
      const subText = document.createElement('span');
      subText.className = 'sub-label-text';
      subText.textContent = def.text;
      subEl.append(subDot, subText);
      subEl.addEventListener('click', (event) => {
        event.stopPropagation();
        this.onPartClick?.(part.id);
      });
      this.labelLayer.appendChild(subEl);
      this.subLabels.push({
        id: def.id,
        part,
        anchor: def.anchor,
        defaultOverview: Boolean(def.defaultOverview),
        el: subEl,
      });
    }
  }

  _syncWithState(state) {
    this.applyExplosion(state.explodeAmount);
    this.applyIsolation(state.isolatedPartId);
    this.updateHighlight(state);
  }

  _onState(state, previous) {
    if (state.explodeAmount !== previous.explodeAmount) {
      this.applyExplosion(state.explodeAmount);
    }
    if (state.isolatedPartId !== previous.isolatedPartId) {
      this.applyIsolation(state.isolatedPartId);
    }
    if (
      state.selectedPartId !== previous.selectedPartId ||
      state.hoveredPartId !== previous.hoveredPartId
    ) {
      this.updateHighlight(state);
    }
  }

  applyExplosion(amount) {
    const a = clampExplodeAmount(amount);
    for (const part of this.parts.values()) {
      const position = explodedPosition(
        part.originalPosition,
        part.explodeDirection,
        part.explodeDistance,
        a
      );
      part.group.position.set(position.x, position.y, position.z);
    }
    this.model?.root.updateMatrixWorld(true);
  }

  applyIsolation(isolatedPartId) {
    for (const part of this.parts.values()) {
      part.group.visible = !isolatedPartId || part.id === isolatedPartId;
    }
    if (isolatedPartId && !this.parts.has(isolatedPartId)) {
      for (const part of this.parts.values()) part.group.visible = true;
    }
  }

  updateHighlight(state) {
    const { selectedPartId, hoveredPartId } = state;
    for (const part of this.parts.values()) {
      let nextState = 'none';
      if (part.id === selectedPartId) nextState = 'selected';
      else if (part.id === hoveredPartId) nextState = 'hovered';
      if (part.highlightState === nextState) continue;
      part.highlightState = nextState;

      for (const mesh of part.meshes) {
        const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const material of materials) {
          if (!material || typeof material.emissive === 'undefined') continue;
          if (material.userData.baseEmissive === undefined) {
            material.userData.baseEmissive = material.emissive.getHex();
            material.userData.baseEmissiveIntensity = material.emissiveIntensity ?? 1;
          }
          if (nextState === 'selected') {
            material.emissive.setHex(SELECT_EMISSIVE);
            material.emissiveIntensity = 0.055;
          } else if (nextState === 'hovered') {
            material.emissive.setHex(HOVER_EMISSIVE);
            material.emissiveIntensity = 0.028;
          } else {
            material.emissive.setHex(material.userData.baseEmissive);
            material.emissiveIntensity = material.userData.baseEmissiveIntensity;
          }
        }
      }
    }
  }

  _bindEvents() {
    this._onPointerDown = (event) => {
      if (event.button !== 0) return;
      this.pointerDown = { x: event.clientX, y: event.clientY, time: performance.now() };
      this.canvas.style.cursor = 'grabbing';
    };
    this._onPointerMove = (event) => {
      if (event.pointerType === 'touch') return;
      if (event.buttons !== 0) {
        // Dragging: don't chase hover while the camera is moving.
        this.pendingHover = null;
        return;
      }
      this.pendingHover = { x: event.clientX, y: event.clientY };
    };
    this._onPointerUp = (event) => {
      this.canvas.style.cursor = 'grab';
      const down = this.pointerDown;
      this.pointerDown = null;
      if (!down || event.button !== 0) return;
      const moved = Math.hypot(event.clientX - down.x, event.clientY - down.y);
      const elapsed = performance.now() - down.time;
      if (moved > 6 || elapsed > 600) return;
      const id = this._pickAt(event.clientX, event.clientY);
      if (id) this.onPartClick?.(id);
      else this.onEmptyClick?.();
    };
    this._onPointerLeave = () => {
      this.pendingHover = null;
      this.canvas.style.cursor = 'grab';
      if (this.store.get().hoveredPartId) this.store.set({ hoveredPartId: null });
    };
    this._onContextLost = (event) => {
      event.preventDefault();
      this.renderer.setAnimationLoop(null);
      this.onContextLost?.();
    };

    this.canvas.addEventListener('pointerdown', this._onPointerDown);
    this.canvas.addEventListener('pointermove', this._onPointerMove);
    this.canvas.addEventListener('pointerup', this._onPointerUp);
    this.canvas.addEventListener('pointercancel', () => {
      this.pointerDown = null;
      this.canvas.style.cursor = 'grab';
    });
    this.canvas.addEventListener('pointerleave', this._onPointerLeave);
    this.canvas.addEventListener('webglcontextlost', this._onContextLost);
    this.canvas.style.cursor = 'grab';
  }

  _pickAt(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    const ndc = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1
    );
    this.raycaster.setFromCamera(ndc, this.camera);
    const meshes = [];
    for (const part of this.parts.values()) {
      if (!part.group.visible) continue;
      for (const mesh of part.meshes) {
        if (mesh.visible && mesh.isMesh) meshes.push(mesh);
      }
    }
    const hits = this.raycaster.intersectObjects(meshes, false);
    for (const hit of hits) {
      const id = hit.object.userData.partId;
      if (id && this.parts.has(id) && this.parts.get(id).group.visible) return id;
    }
    return null;
  }

  _processPendingHover() {
    if (!this.pendingHover) return;
    const { x, y } = this.pendingHover;
    this.pendingHover = null;
    const id = this._pickAt(x, y);
    const current = this.store.get();
    if (current.hoveredPartId !== id) {
      this.store.set({ hoveredPartId: id });
    }
    this.canvas.style.cursor = id ? 'pointer' : 'grab';
  }

  _homeCamera(aspect = this.aspect) {
    const factor = aspect < 1.15 ? clamp(1.14 / aspect, 1, 1.78) : 0.94;
    return {
      position: this.homeTarget.clone().addScaledVector(this.homeOffset, factor),
      target: this.homeTarget.clone(),
    };
  }

  resetView(immediate = false) {
    const home = this._homeCamera();
    this._flyTo(home.position, home.target, immediate || this.reducedMotion ? 0 : 520);
  }

  hasSubLabels(partId) {
    return (this.parts.get(partId)?.group.userData.subLabels?.length ?? 0) > 0;
  }

  focusPart(partId) {
    const part = this.parts.get(partId);
    if (!part) return;
    this.model.root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(part.group);
    if (box.isEmpty()) return;
    const center = box.getCenter(new THREE.Vector3());
    const sphere = box.getBoundingSphere(new THREE.Sphere());
    const radius = Math.max(sphere.radius, 0.055);
    const fovRad = THREE.MathUtils.degToRad(this.camera.fov);
    const fitDistance = (radius / Math.sin(fovRad / 2)) * 1.5;
    const aspectBias = this.aspect < 1 ? clamp(1 / this.aspect, 1, 1.45) : 1;
    const distance = clamp(fitDistance * aspectBias, 1.2, 3.4);
    const direction = center.z < -0.025
      ? new THREE.Vector3(1.15, 0.85, -2.55).normalize()
      : this.homeOffset.clone().normalize();
    this._flyTo(center.clone().addScaledVector(direction, distance), center, this.reducedMotion ? 0 : 560);
  }

  _flyTo(position, target, duration = 520) {
    if (!duration) {
      this.cameraTween = null;
      this.camera.position.copy(position);
      this.controls.target.copy(target);
      this.controls.update();
      return;
    }
    this.cameraTween = {
      fromPosition: this.camera.position.clone(),
      toPosition: position.clone(),
      fromTarget: this.controls.target.clone(),
      toTarget: target.clone(),
      start: performance.now(),
      duration,
    };
  }

  _updateCameraTween(now) {
    const tween = this.cameraTween;
    if (!tween) return;
    const t = clamp((now - tween.start) / tween.duration, 0, 1);
    const eased = easeInOutCubic(t);
    this.camera.position.lerpVectors(tween.fromPosition, tween.toPosition, eased);
    this.controls.target.lerpVectors(tween.fromTarget, tween.toTarget, eased);
    if (t >= 1) this.cameraTween = null;
  }

  _resize() {
    if (!this.renderer || !this.container) return;
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.aspect = width / height;
    this.renderer.setSize(width, height, false);
    this.camera.aspect = this.aspect;
    this.camera.updateProjectionMatrix();
    this.viewport = { width, height };
  }

  _updateLabels() {
    if (!this.labelLayer || !this.viewport) return;
    const state = this.store.get();
    const { width, height } = this.viewport;
    const selected = state.selectedPartId;
    const hovered = state.hoveredPartId;
    const showAll = state.labelsEnabled;
    const showDetails = Boolean(state.detailsEnabled);
    const isolated = state.isolatedPartId;
    const selectedHasSubLabels = Boolean(selected && this.hasSubLabels(selected));
    const box = new THREE.Box3();
    const center = new THREE.Vector3();
    const projected = new THREE.Vector3();

    for (const part of this.parts.values()) {
      const el = this.labelEls.get(part.id);
      if (!el) continue;
      // In Tubes mode the anatomy callouts replace the single selected-part pill.
      const replacedBySubLabels = showDetails && selectedHasSubLabels && part.id === selected;
      const show =
        part.group.visible && !replacedBySubLabels && (showAll || part.id === selected || part.id === hovered);
      if (!show) {
        if (!el.hidden) el.hidden = true;
        continue;
      }

      const anchor = part.group.userData.labelAnchor;
      if (anchor) {
        center.set(anchor[0], anchor[1], anchor[2]).applyMatrix4(part.group.matrixWorld);
      } else {
        box.setFromObject(part.group);
        if (box.isEmpty()) {
          if (!el.hidden) el.hidden = true;
          continue;
        }
        box.getCenter(center);
      }

      projected.copy(center).project(this.camera);
      const inFront = projected.z > -1 && projected.z < 1;
      const x = (projected.x * 0.5 + 0.5) * width;
      const y = (-projected.y * 0.5 + 0.5) * height;
      const onScreen = inFront && x > -60 && x < width + 60 && y > -30 && y < height + 40;
      if (!onScreen) {
        if (!el.hidden) el.hidden = true;
        continue;
      }
      el.hidden = false;
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${(y - 8).toFixed(1)}px, 0) translate(-50%, -100%)`;
      el.classList.toggle('is-selected', part.id === selected);
      el.classList.toggle('is-hovered', part.id === hovered && part.id !== selected);
    }

    // Sub-part / tube anatomy labels. Place callouts in definition order and
    // skip any that would overlap an earlier callout or leave the viewport, so
    // the stage stays readable on phones and on dense assemblies like the
    // rear derailleur. Focusing the part opens up room for the hidden ones.
    if (!showDetails) {
      for (const sub of this.subLabels) {
        if (!sub.el.hidden) sub.el.hidden = true;
      }
      return;
    }

    const placed = [];
    const pad = 4;

    for (const sub of this.subLabels) {
      let show = false;
      if (sub.part.group.visible) {
        if (isolated) {
          show = sub.part.id === isolated;
        } else if (selectedHasSubLabels) {
          show = sub.part.id === selected;
        } else {
          show = sub.defaultOverview;
        }
      }
      if (!show) {
        if (!sub.el.hidden) sub.el.hidden = true;
        continue;
      }

      center
        .set(sub.anchor[0], sub.anchor[1], sub.anchor[2])
        .applyMatrix4(sub.part.group.matrixWorld);
      projected.copy(center).project(this.camera);
      const inFront = projected.z > -1 && projected.z < 1;
      const x = (projected.x * 0.5 + 0.5) * width;
      const y = (-projected.y * 0.5 + 0.5) * height;

      if (!inFront || x < -40 || x > width + 40 || y < -20 || y > height + 30) {
        if (!sub.el.hidden) sub.el.hidden = true;
        continue;
      }

      // Measure the callout at its real size before deciding whether it fits.
      sub.el.hidden = false;
      sub.el.style.visibility = 'hidden';
      const w = sub.el.offsetWidth || 90;
      const h = sub.el.offsetHeight || 22;
      const left = x - w / 2;
      const top = y - 6 - h;
      const rect = { left: left - pad, top: top - pad, right: left + w + pad, bottom: top + h + pad };
      const inBounds = left >= 4 && top >= 4 && left + w <= width - 4 && top + h <= height - 6;
      const collides = placed.some(
        (other) =>
          !(rect.right <= other.left || rect.left >= other.right || rect.bottom <= other.top || rect.top >= other.bottom)
      );

      if (!inBounds || collides) {
        sub.el.hidden = true;
        continue;
      }

      placed.push(rect);
      sub.el.style.transform = `translate3d(${x.toFixed(1)}px, ${(y - 6).toFixed(1)}px, 0) translate(-50%, -100%)`;
      sub.el.style.visibility = '';
    }
  }

  _tick(now) {
    if (this.disposed) return;
    this._processPendingHover();
    this._updateCameraTween(now);
    this.controls.update();
    if (this.ready) {
      this.model.root.updateMatrixWorld(true);
      this.renderer.render(this.scene, this.camera);
      this._updateLabels();
    }
  }

  dispose() {
    this.disposed = true;
    this.unsubscribe?.();
    this._resizeObserver?.disconnect();
    if (this.renderer) {
      this.renderer.setAnimationLoop(null);
      this.renderer.dispose();
    }
  }
}
