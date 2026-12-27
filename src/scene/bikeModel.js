import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

/**
 * Original procedural model of a modern WorldTour / Tour de France carbon aero road bike.
 * Units are metres. +Y is up, +X is forward, +Z is the drive side.
 * Geometry follows a 56 cm aero race frame:
 *   - 700x28c tyres (outer radius 0.340 m, 28 mm cross-section)
 *   - 50 mm deep-section aero carbon rims
 *   - 73° head tube angle, 73.5° seat tube angle, 70 mm BB drop, 45 mm fork rake
 *   - 408 mm chainstays, 596 mm front-centre (+22 mm front-tyre-to-downtube clearance)
 * Every selectable component is a top-level named THREE.Group with
 * userData.partId, so the scene and the UI share stable part IDs.
 */

export const BIKE = {
  BB: new THREE.Vector3(0, 0.27, 0),
  FRONT_AXLE: new THREE.Vector3(0.596, 0.34, 0),
  REAR_AXLE: new THREE.Vector3(-0.408, 0.34, 0),
  FORK_CROWN: new THREE.Vector3(0.442, 0.696, 0),
  HT_BOTTOM: new THREE.Vector3(0.439, 0.706, 0),
  HT_TOP: new THREE.Vector3(0.396, 0.848, 0),
  SEAT_CLUSTER: new THREE.Vector3(-0.143, 0.754, 0),
  TOP_TUBE_HEAD: new THREE.Vector3(0.403, 0.824, 0),
  DOWN_TUBE_HEAD: new THREE.Vector3(0.431, 0.73, 0),
  ROTOR_Z: -0.036,
  TIRE_RADIUS: 0.34,
};

const Y_AXIS = new THREE.Vector3(0, 1, 0);
const v = (x, y, z) => new THREE.Vector3(x, y, z);

function makeWeaveTexture() {
  if (typeof document === 'undefined') return null;
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = '#8b8b8b';
  ctx.fillRect(0, 0, size, size);
  const cell = 16;
  for (let y = 0; y < size / cell; y += 1) {
    for (let x = 0; x < size / cell; x += 1) {
      const light = (x + y) % 2 === 0;
      ctx.save();
      ctx.translate(x * cell + cell / 2, y * cell + cell / 2);
      ctx.rotate(((x % 2 === 0 ? 1 : -1) * Math.PI) / 4);
      ctx.fillStyle = light ? '#c8c8c8' : '#565656';
      ctx.fillRect(-cell * 0.68, -cell * 0.2, cell * 1.36, cell * 0.4);
      ctx.restore();
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(8, 8);
  texture.anisotropy = 4;
  return texture;
}

function makeMaterials() {
  const weave = makeWeaveTexture();
  const physicalCarbon = (color, roughness, metalness, clearcoat = 0.75) => {
    const material = new THREE.MeshPhysicalMaterial({
      color,
      roughness,
      metalness,
      clearcoat,
      clearcoatRoughness: 0.22,
    });
    if (weave) {
      material.bumpMap = weave;
      material.bumpScale = 0.012;
    }
    return material;
  };

  return {
    carbon: physicalCarbon(0x1f2730, 0.28, 0.4, 0.8),
    carbonDeep: physicalCarbon(0x12171d, 0.3, 0.45, 0.72),
    carbonMatte: new THREE.MeshPhysicalMaterial({
      color: 0x1a2027,
      roughness: 0.5,
      metalness: 0.28,
      clearcoat: 0.18,
      clearcoatRoughness: 0.48,
      bumpMap: weave || null,
      bumpScale: weave ? 0.01 : 0,
    }),
    carbonRim: new THREE.MeshPhysicalMaterial({
      color: 0x1b2128,
      roughness: 0.24,
      metalness: 0.5,
      clearcoat: 0.75,
      clearcoatRoughness: 0.2,
      side: THREE.DoubleSide,
      bumpMap: weave || null,
      bumpScale: weave ? 0.008 : 0,
    }),
    rubber: new THREE.MeshStandardMaterial({ color: 0x0b0d10, roughness: 0.88, metalness: 0.02 }),
    tanwall: new THREE.MeshStandardMaterial({ color: 0x8e6b43, roughness: 0.82, metalness: 0.04 }),
    tape: new THREE.MeshStandardMaterial({ color: 0x101318, roughness: 0.86, metalness: 0.04 }),
    saddle: new THREE.MeshStandardMaterial({ color: 0x0d1014, roughness: 0.65, metalness: 0.08 }),
    alloy: new THREE.MeshStandardMaterial({ color: 0xc5cfd9, roughness: 0.24, metalness: 0.96 }),
    darkMetal: new THREE.MeshStandardMaterial({ color: 0x36404c, roughness: 0.3, metalness: 0.88 }),
    steel: new THREE.MeshStandardMaterial({ color: 0x95a1ad, roughness: 0.28, metalness: 0.93 }),
    rotor: new THREE.MeshStandardMaterial({
      color: 0xcad3dc,
      roughness: 0.26,
      metalness: 0.98,
      side: THREE.DoubleSide,
    }),
    screen: new THREE.MeshStandardMaterial({
      color: 0x111a22,
      roughness: 0.15,
      metalness: 0.2,
      emissive: 0x0e222e,
      emissiveIntensity: 0.5,
    }),
    accent: new THREE.MeshStandardMaterial({
      color: 0xc8f24b,
      roughness: 0.34,
      metalness: 0.22,
      emissive: 0x1a2600,
      emissiveIntensity: 0.3,
    }),
  };
}

function createPart(id, position) {
  const group = new THREE.Group();
  group.name = id;
  group.userData.partId = id;
  if (position) group.position.copy(position);
  return group;
}

function getPartMaterial(group, material) {
  if (!group.userData._matCache) group.userData._matCache = new Map();
  const cache = group.userData._matCache;
  let cloned = cache.get(material);
  if (!cloned) {
    cloned = material.clone();
    cache.set(material, cloned);
  }
  return cloned;
}

function addMesh(group, geometry, material, options = {}) {
  const mesh = new THREE.Mesh(geometry, getPartMaterial(group, material));
  const {
    pos = [0, 0, 0],
    rot = [0, 0, 0],
    scale = [1, 1, 1],
    castShadow = true,
    receiveShadow = true,
  } = options;
  mesh.position.set(...pos);
  if (options.quaternion) mesh.quaternion.copy(options.quaternion);
  else mesh.rotation.set(...rot);
  mesh.scale.set(...scale);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  mesh.userData.partId = options.partId || group.userData.partId;
  mesh.userData.selectable = true;
  group.add(mesh);
  return mesh;
}

/**
 * Oriented cylinder/frustum between two points with optional cross-section scaling.
 * Local X is oriented in the bicycle's X-Y symmetry plane (depth/chord),
 * local Z stays aligned with the bicycle's lateral Z axis (width).
 */
function tubeBetween(group, a, b, rA, rB, material, options = {}) {
  const dir = b.clone().sub(a);
  const len = dir.length();
  if (len < 1e-5) return null;
  const radialSegments = options.radialSegments ?? 20;
  const geometry = new THREE.CylinderGeometry(rB, rA, len, radialSegments, 1, false);
  if (options.flatten) {
    geometry.scale(
      options.flatten[0],
      options.flatten.length >= 3 ? options.flatten[1] : 1,
      options.flatten.length >= 3 ? options.flatten[2] : options.flatten[1]
    );
  }
  if (options.radialScale) geometry.scale(options.radialScale[0], 1, options.radialScale[1]);
  const quaternion = new THREE.Quaternion().setFromUnitVectors(Y_AXIS, dir.clone().normalize());
  const pos = a.clone().add(b).multiplyScalar(0.5);
  return addMesh(group, geometry, material, { ...options, pos: pos.toArray(), quaternion });
}

function capsuleBetween(group, a, b, radius, material, options = {}) {
  const dir = b.clone().sub(a);
  const total = dir.length();
  const middle = Math.max(0.001, total - radius * 2);
  const geometry = new THREE.CapsuleGeometry(radius, middle, 5, 14);
  if (options.flatten) {
    geometry.scale(
      options.flatten[0],
      options.flatten.length >= 3 ? options.flatten[1] : 1,
      options.flatten.length >= 3 ? options.flatten[2] : options.flatten[1]
    );
  }
  const quaternion = new THREE.Quaternion().setFromUnitVectors(Y_AXIS, dir.clone().normalize());
  const pos = a.clone().add(b).multiplyScalar(0.5);
  return addMesh(group, geometry, material, { ...options, pos: pos.toArray(), quaternion });
}

function roundedBox(group, size, pos, material, options = {}) {
  const geometry = new RoundedBoxGeometry(
    size[0],
    size[1],
    size[2],
    options.segments ?? 3,
    options.radius ?? Math.min(...size) * 0.28
  );
  return addMesh(group, geometry, material, { ...options, pos });
}

function cylinder(group, rTop, rBottom, height, material, options = {}) {
  const geometry = new THREE.CylinderGeometry(
    rTop,
    rBottom,
    height,
    options.radialSegments ?? 24,
    1,
    options.openEnded ?? false
  );
  return addMesh(group, geometry, material, options);
}

function cylinderZ(group, radius, length, pos, material, options = {}) {
  return cylinder(group, radius, radius, length, material, {
    ...options,
    pos,
    rot: [Math.PI / 2, 0, 0],
  });
}

function curvedTube(group, points, radius, material, options = {}) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => p.clone()), false, 'centripetal');
  const geometry = new THREE.TubeGeometry(
    curve,
    options.segments ?? 36,
    radius,
    options.radialSegments ?? 10,
    false
  );
  return addMesh(group, geometry, material, options);
}

/**
 * Curved blade/aero tube with an elliptical cross-section (scaleX/scaleY or scaleZ).
 */
function curvedAeroBlade(group, points, depthRadius, widthRadius, material, options = {}) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => p.clone()), false, 'centripetal');
  const segs = options.segments ?? 32;
  const rSegs = options.radialSegments ?? 14;
  const geometry = new THREE.TubeGeometry(curve, segs, 1, rSegs, false);

  // Rescale each ring around the curve centre so depth lies in X-Y plane and width along Z.
  const pos = geometry.attributes.position;
  const frames = curve.computeFrenetFrames(segs, false);
  const pt = new THREE.Vector3();
  const offset = new THREE.Vector3();
  const zAxis = new THREE.Vector3(0, 0, 1);
  const inPlaneNormal = new THREE.Vector3();

  for (let i = 0; i <= segs; i += 1) {
    const u = i / segs;
    curve.getPointAt(u, pt);
    const tangent = frames.tangents[i];
    // Taper gently along the blade if requested
    const taper = options.taper ? 1 - u * options.taper : 1;
    const dR = depthRadius * taper;
    const wR = widthRadius * (1 - u * (options.widthTaper ?? 0));
    inPlaneNormal.crossVectors(tangent, zAxis).normalize();
    if (inPlaneNormal.lengthSq() < 0.001) inPlaneNormal.set(1, 0, 0);

    for (let j = 0; j <= rSegs; j += 1) {
      const idx = i * (rSegs + 1) + j;
      const theta = (j / rSegs) * Math.PI * 2;
      // Kammtail / teardrop bias: slightly fuller leading edge, narrower trailing edge
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);
      offset
        .copy(inPlaneNormal)
        .multiplyScalar(cosT * dR)
        .addScaledVector(zAxis, sinT * wR);
      pos.setXYZ(idx, pt.x + offset.x, pt.y + offset.y, pt.z + offset.z);
    }
  }
  pos.needsUpdate = true;
  geometry.computeVertexNormals();
  return addMesh(group, geometry, material, options);
}

function gearGeometry(outerR, innerR, teeth, depth, toothDepth = 0.004) {
  const shape = new THREE.Shape();
  const steps = teeth * 2;
  for (let i = 0; i < steps; i += 1) {
    const angle = (i / steps) * Math.PI * 2;
    const radius = i % 2 === 0 ? outerR : outerR - toothDepth;
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  if (innerR > 0) {
    const hole = new THREE.Path();
    hole.absarc(0, 0, innerR, 0, Math.PI * 2, true);
    shape.holes.push(hole);
  }
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth,
    steps: 1,
    bevelEnabled: false,
    curveSegments: 12,
  });
  geometry.translate(0, 0, -depth / 2);
  geometry.computeVertexNormals();
  return geometry;
}

/* ------------------------------------------------------------------ */
/* FRAME (WorldTour aero carbon geometry with dropped seatstays)       */
/* ------------------------------------------------------------------ */
function buildFrame(part, mats) {
  const { BB, REAR_AXLE, HT_BOTTOM, HT_TOP, SEAT_CLUSTER, TOP_TUBE_HEAD, DOWN_TUBE_HEAD } = BIKE;
  const steerDir = HT_TOP.clone().sub(HT_BOTTOM);
  const steerUp = steerDir.clone().normalize();
  const seatUp = SEAT_CLUSTER.clone().sub(BB).normalize();

  // Sculpted oversized BB86/T47 bottom bracket junction
  cylinderZ(part, 0.032, 0.068, BB.toArray(), mats.carbonDeep, { radialSegments: 28 });
  addMesh(part, new THREE.SphereGeometry(0.034, 22, 16), mats.carbon, {
    pos: BB.toArray(),
    scale: [1.08, 1.04, 0.88],
  });

  // Top tube — sleek aero tapering from head tube back to seat cluster
  tubeBetween(
    part,
    SEAT_CLUSTER.clone().add(v(0.004, -0.004, 0)),
    TOP_TUBE_HEAD,
    0.0155,
    0.0195,
    mats.carbon,
    { flatten: [1.18, 1, 0.74], radialSegments: 24 }
  );

  // Down tube — deep Kammtail-proportioned aero beam (narrower laterally, deep fore-aft)
  tubeBetween(
    part,
    BB.clone().add(v(0.02, 0.018, 0)),
    DOWN_TUBE_HEAD,
    0.027,
    0.024,
    mats.carbon,
    { flatten: [1.22, 1, 0.68], radialSegments: 24 }
  );

  // Aero seat tube (deep fore-aft, narrow laterally)
  tubeBetween(
    part,
    BB.clone().add(v(-0.003, 0.014, 0)),
    SEAT_CLUSTER.clone().addScaledVector(seatUp, 0.016),
    0.0225,
    0.0185,
    mats.carbon,
    { flatten: [1.28, 1, 0.66], radialSegments: 24 }
  );

  // Smooth aerodynamic tube junctions
  addMesh(part, new THREE.SphereGeometry(0.019, 20, 14), mats.carbon, {
    pos: SEAT_CLUSTER.toArray(),
    scale: [1.18, 1.02, 0.72],
  });
  addMesh(part, new THREE.SphereGeometry(0.021, 20, 14), mats.carbon, {
    pos: TOP_TUBE_HEAD.toArray(),
    scale: [1.14, 1.02, 0.82],
  });
  addMesh(part, new THREE.SphereGeometry(0.025, 20, 14), mats.carbon, {
    pos: DOWN_TUBE_HEAD.toArray(),
    scale: [1.18, 1.02, 0.74],
  });

  // Sculpted aero hourglass head tube (73° WorldTour angle)
  const headBottom = HT_BOTTOM.clone().addScaledVector(steerUp, -0.004);
  const headTop = HT_TOP.clone().addScaledVector(steerUp, 0.004);
  tubeBetween(part, headBottom, headTop, 0.025, 0.0235, mats.carbonDeep, {
    flatten: [1.22, 1, 0.82],
    radialSegments: 28,
  });

  // Flush integrated headset bearings / transition rings
  cylinder(part, 0.0255, 0.0255, 0.008, mats.darkMetal, {
    pos: HT_BOTTOM.toArray(),
    quaternion: new THREE.Quaternion().setFromUnitVectors(Y_AXIS, steerUp),
    radialSegments: 28,
  });
  cylinder(part, 0.024, 0.024, 0.008, mats.darkMetal, {
    pos: HT_TOP.toArray(),
    quaternion: new THREE.Quaternion().setFromUnitVectors(Y_AXIS, steerUp),
    radialSegments: 28,
  });

  // Subtle racing livery stripe on the top tube & head tube
  const badgeA = HT_BOTTOM.clone().addScaledVector(steerDir, 0.44).add(v(0.014, 0, 0.018));
  const badgeB = HT_BOTTOM.clone().addScaledVector(steerDir, 0.68).add(v(0.012, 0, 0.018));
  tubeBetween(part, badgeA, badgeB, 0.003, 0.003, mats.accent, { radialSegments: 10 });
  const ttAccentA = SEAT_CLUSTER.clone().lerp(TOP_TUBE_HEAD, 0.62).add(v(0, 0.016, 0));
  const ttAccentB = SEAT_CLUSTER.clone().lerp(TOP_TUBE_HEAD, 0.86).add(v(0, 0.018, 0));
  tubeBetween(part, ttAccentA, ttAccentB, 0.0028, 0.0028, mats.accent, { radialSegments: 10 });

  // Bottle cage bosses on down tube and seat tube (subtle stainless details)
  for (const t of [0.36, 0.5]) {
    const p = BB.clone().lerp(DOWN_TUBE_HEAD, t).add(v(-0.018, 0.018, 0));
    cylinder(part, 0.0032, 0.0032, 0.006, mats.alloy, {
      pos: p.toArray(),
      rot: [0, 0, 0.78],
      radialSegments: 10,
      castShadow: false,
    });
  }

  // Flush integrated seatpost wedge cap (modern aero frames have no external round clamp)
  const collarPos = SEAT_CLUSTER.clone().addScaledVector(seatUp, 0.016);
  cylinder(part, 0.0188, 0.0195, 0.01, mats.darkMetal, {
    pos: collarPos.toArray(),
    quaternion: new THREE.Quaternion().setFromUnitVectors(Y_AXIS, seatUp),
    scale: [1.26, 1, 0.66],
    radialSegments: 24,
  });

  // Asymmetric aero chainstays
  for (const side of [-1, 1]) {
    curvedAeroBlade(
      part,
      [
        v(0.005, 0.274, side * 0.032),
        v(-0.125, 0.278, side * 0.046),
        v(-0.285, 0.304, side * 0.055),
        v(REAR_AXLE.x + 0.004, REAR_AXLE.y, side * 0.056),
      ],
      0.0155,
      0.0075,
      mats.carbon,
      { segments: 32, radialSegments: 12, taper: 0.32 }
    );
  }

  // Dropped razor-straight aero seatstays (WorldTour silhouette)
  for (const side of [-1, 1]) {
    tubeBetween(
      part,
      v(-0.112, 0.648, side * 0.013),
      v(REAR_AXLE.x + 0.004, REAR_AXLE.y + 0.002, side * 0.056),
      0.0075,
      0.0062,
      mats.carbon,
      { flatten: [1.25, 1, 0.65], radialSegments: 16 }
    );
    // Clean hooded carbon rear dropouts
    cylinderZ(part, 0.0155, 0.011, [REAR_AXLE.x, REAR_AXLE.y, side * 0.056], mats.carbonDeep, {
      radialSegments: 20,
    });
    cylinderZ(part, 0.0068, 0.014, [REAR_AXLE.x, REAR_AXLE.y, side * 0.056], mats.steel, {
      radialSegments: 16,
    });
  }
}

/* ------------------------------------------------------------------ */
/* FORK (Bladed full-carbon aero fork with 45 mm rake)                 */
/* ------------------------------------------------------------------ */
function buildFork(part, mats) {
  const { FRONT_AXLE, FORK_CROWN, HT_BOTTOM, HT_TOP } = BIKE;
  const steerUp = HT_TOP.clone().sub(HT_BOTTOM).normalize();
  const steerTop = HT_TOP.clone().addScaledVector(steerUp, 0.052);

  // Carbon steerer tube inside head tube up into integrated stem
  tubeBetween(part, FORK_CROWN, steerTop, 0.0143, 0.0143, mats.carbonDeep, { radialSegments: 20 });

  // Flush-integrated aero fork crown (sits cleanly 16 mm above the 28 mm tyre)
  roundedBox(part, [0.052, 0.026, 0.064], FORK_CROWN.toArray(), mats.carbonDeep, {
    radius: 0.01,
    quaternion: new THREE.Quaternion().setFromUnitVectors(Y_AXIS, steerUp),
  });

  // Deep-chord bladed aero fork legs (wide fore-aft, thin laterally, crisp forward rake)
  for (const side of [-1, 1]) {
    const points = [
      v(FORK_CROWN.x + 0.004, FORK_CROWN.y - 0.008, side * 0.026),
      v(0.478, 0.605, side * 0.036),
      v(0.518, 0.51, side * 0.044),
      v(0.562, 0.415, side * 0.05),
      v(FRONT_AXLE.x, FRONT_AXLE.y, side * 0.053),
    ];
    curvedAeroBlade(part, points, 0.022, 0.0068, mats.carbon, {
      segments: 34,
      radialSegments: 14,
      taper: 0.34,
    });

    // Subtle accent detail near fork tip
    tubeBetween(
      part,
      v(0.574, 0.39, side * 0.054),
      v(0.588, 0.36, side * 0.055),
      0.0032,
      0.0028,
      mats.accent,
      { radialSegments: 10, castShadow: false }
    );

    // Closed aero fork dropouts
    cylinderZ(part, 0.0155, 0.012, [FRONT_AXLE.x, FRONT_AXLE.y, side * 0.053], mats.carbonDeep, {
      radialSegments: 20,
    });
    cylinderZ(part, 0.0065, 0.016, [FRONT_AXLE.x, FRONT_AXLE.y, side * 0.053], mats.steel, {
      radialSegments: 16,
    });
  }
}

/* ------------------------------------------------------------------ */
/* WHEELS (700x28c slick race tyres + 50 mm deep-section carbon rims)  */
/* ------------------------------------------------------------------ */
function createAeroRimGeometry() {
  // LatheGeometry revolves (radius, y) around the Y axis; rotateX(PI/2) aligns axis to Z.
  // Outer bead seat r = 0.313 m, inner aero nose r = 0.263 m (50 mm deep), max width 29 mm.
  const profile = [
    new THREE.Vector2(0.313, -0.013),
    new THREE.Vector2(0.305, -0.0145),
    new THREE.Vector2(0.285, -0.0138),
    new THREE.Vector2(0.268, -0.0095),
    new THREE.Vector2(0.263, -0.004),
    new THREE.Vector2(0.263, 0.004),
    new THREE.Vector2(0.268, 0.0095),
    new THREE.Vector2(0.285, 0.0138),
    new THREE.Vector2(0.305, 0.0145),
    new THREE.Vector2(0.313, 0.013),
    new THREE.Vector2(0.313, -0.013),
  ];
  const geometry = new THREE.LatheGeometry(profile, 96);
  geometry.rotateX(Math.PI / 2);
  geometry.computeVertexNormals();
  return geometry;
}

function buildWheel(part, mats, isRear) {
  const flangeZ = isRear ? 0.025 : 0.026;
  const hubHalf = isRear ? 0.055 : 0.051;

  // Sleek 700x28c road racing tyre (28 mm diameter -> tube radius 0.014 m; outer radius 0.340 m)
  addMesh(part, new THREE.TorusGeometry(0.326, 0.014, 24, 128), mats.rubber, {
    scale: [1, 1, 0.98],
  });

  // Subtle tanwall / race sidewall strip on both sides of the tyre
  for (const side of [-1, 1]) {
    addMesh(part, new THREE.TorusGeometry(0.319, 0.0022, 10, 128), mats.tanwall, {
      pos: [0, 0, side * 0.0124],
      castShadow: false,
    });
  }

  // 50 mm deep-section U-shaped aero carbon rim
  addMesh(part, createAeroRimGeometry(), mats.carbonRim);

  // Pro rim graphics (subtle twin accent arcs on opposite quadrants)
  for (const side of [-1, 1]) {
    for (const rotZ of [0.85, 0.85 + Math.PI]) {
      addMesh(part, new THREE.TorusGeometry(0.289, 0.0014, 6, 40, 0.65), mats.accent, {
        pos: [0, 0, side * 0.0143],
        rot: [0, 0, rotZ + (side > 0 ? 0 : 0.2)],
        castShadow: false,
      });
    }
  }

  // 24 thin straight-pull aero spokes (12 per flange, 2-cross lacing)
  const spokeCount = 12;
  for (const side of [-1, 1]) {
    const fz = isRear && side > 0 ? 0.019 : side * flangeZ;
    for (let i = 0; i < spokeCount; i += 1) {
      const baseAngle = (i / spokeCount) * Math.PI * 2 + (side > 0 ? 0 : Math.PI / spokeCount);
      const rimAngle = baseAngle + (i % 2 === 0 ? 0.44 : -0.44);
      const start = v(Math.cos(baseAngle) * 0.027, Math.sin(baseAngle) * 0.027, fz);
      const end = v(Math.cos(rimAngle) * 0.264, Math.sin(rimAngle) * 0.264, side * 0.003);
      tubeBetween(part, start, end, 0.0009, 0.0009, mats.steel, {
        radialSegments: 6,
        castShadow: false,
      });
    }
  }

  // Sleek modern centerlock hub barrel and straight-pull flanges
  cylinderZ(part, 0.017, isRear ? 0.088 : 0.082, [0, 0, isRear ? -0.009 : 0], mats.darkMetal, {
    radialSegments: 24,
  });
  for (const side of [-1, 1]) {
    const fz = isRear && side > 0 ? 0.019 : side * flangeZ;
    cylinderZ(part, 0.028, 0.005, [0, 0, fz], mats.darkMetal, { radialSegments: 28 });
    cylinderZ(part, 0.011, 0.018, [0, 0, side * hubHalf], mats.alloy, { radialSegments: 20 });
  }
  if (isRear) {
    // Freehub body under the 12-speed cassette
    cylinderZ(part, 0.0185, 0.048, [0, 0, 0.052], mats.darkMetal, { radialSegments: 22 });
  }

  // Flush 12 mm thru-axle
  const axleHalf = isRear ? 0.072 : 0.065;
  cylinderZ(part, 0.0062, axleHalf * 2, [0, 0, 0], mats.steel, { radialSegments: 18 });
  cylinderZ(part, 0.01, 0.007, [0, 0, -axleHalf - 0.001], mats.darkMetal, { radialSegments: 20 });
  cylinderZ(part, 0.0085, 0.005, [0, 0, axleHalf + 0.002], mats.steel, { radialSegments: 18 });

  // Presta tubeless valve extending from deep rim
  const valveAngle = 1.95;
  const valveBase = v(Math.cos(valveAngle) * 0.263, Math.sin(valveAngle) * 0.263, 0);
  const valveTip = v(Math.cos(valveAngle) * 0.236, Math.sin(valveAngle) * 0.236, 0);
  tubeBetween(part, valveTip, valveBase, 0.0026, 0.0026, mats.darkMetal, { radialSegments: 10 });
  tubeBetween(
    part,
    valveTip,
    valveTip.clone().add(v(Math.cos(valveAngle) * 0.008, Math.sin(valveAngle) * 0.008, 0)),
    0.0034,
    0.0034,
    mats.accent,
    { radialSegments: 10 }
  );
}

/* ------------------------------------------------------------------ */
/* DISC BRAKES (Ice-Tech 160/140 mm rotors + flat-mount calipers)      */
/* ------------------------------------------------------------------ */
function createRotorDiscGeometry(outerR, innerR) {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, outerR, 0, Math.PI * 2, false);
  const centerHole = new THREE.Path();
  centerHole.absarc(0, 0, innerR, 0, Math.PI * 2, true);
  shape.holes.push(centerHole);

  // Real cut-through cooling holes
  for (let i = 0; i < 18; i += 1) {
    const angle = (i / 18) * Math.PI * 2;
    const r = i % 2 === 0 ? outerR - 0.007 : outerR - 0.0125;
    const hole = new THREE.Path();
    hole.absarc(Math.cos(angle) * r, Math.sin(angle) * r, 0.0022, 0, Math.PI * 2, true);
    shape.holes.push(hole);
  }

  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: 0.0018,
    steps: 1,
    bevelEnabled: false,
    curveSegments: 48,
  });
  geometry.translate(0, 0, -0.0009);
  geometry.computeVertexNormals();
  return geometry;
}

function addRotor(part, mats, center, outerR = 0.08) {
  const x = center.x;
  const y = center.y;
  const z = BIKE.ROTOR_Z;
  const innerR = outerR - 0.022;

  addMesh(part, createRotorDiscGeometry(outerR, innerR), mats.rotor, {
    pos: [x, y, z],
    castShadow: false,
  });

  // Black Ice-Tech cooling fin ring + centerlock spider
  addMesh(part, new THREE.RingGeometry(innerR - 0.011, innerR + 0.001, 56), mats.carbonDeep, {
    pos: [x, y, z + 0.0004],
    castShadow: false,
  });
  cylinderZ(part, 0.017, 0.007, [x, y, z], mats.darkMetal, {
    radialSegments: 24,
    castShadow: false,
  });
  cylinderZ(part, 0.011, 0.009, [x, y, z - 0.001], mats.alloy, {
    radialSegments: 18,
    castShadow: false,
  });
  for (let i = 0; i < 5; i += 1) {
    const angle = (i / 5) * Math.PI * 2 + 0.25;
    const inner = v(x + Math.cos(angle) * 0.015, y + Math.sin(angle) * 0.015, z + 0.0004);
    const outer = v(x + Math.cos(angle) * (innerR + 0.002), y + Math.sin(angle) * (innerR + 0.002), z + 0.0004);
    capsuleBetween(part, inner, outer, 0.0044, mats.carbonDeep, {
      castShadow: false,
      radialSegments: 8,
    });
  }
}

function addCaliper(part, mats, rotorCenter, outerR, options = {}) {
  const angle = options.angle ?? 0.8;
  const z = BIKE.ROTOR_Z;
  const rAngle = options.rotorAngle ?? 2.3;
  const bx = rotorCenter.x + Math.cos(rAngle) * (outerR + 0.002);
  const by = rotorCenter.y + Math.sin(rAngle) * (outerR + 0.002);

  // Sleek low-profile Shimano flat-mount hydraulic caliper body
  roundedBox(part, [0.062, 0.03, 0.032], [bx, by, z], mats.carbonDeep, {
    radius: 0.009,
    rot: [0, 0, angle],
  });
  roundedBox(part, [0.044, 0.012, 0.026], [bx, by + 0.012, z - 0.004], mats.darkMetal, {
    radius: 0.004,
    rot: [0, 0, angle],
  });
  // Pad retention pin & bleed port detail
  cylinderZ(part, 0.0032, 0.036, [bx, by, z], mats.alloy, {
    radialSegments: 12,
    castShadow: false,
  });
  // Flat-mount fixing bolts
  for (const offset of [-0.02, 0.02]) {
    const px = bx + Math.cos(angle) * offset;
    const py = by + Math.sin(angle) * offset;
    cylinderZ(part, 0.004, 0.036, [px, py, z - 0.002], mats.alloy, {
      radialSegments: 12,
      castShadow: false,
    });
  }
}

function buildBrakes(front, rear, mats) {
  // 160 mm front rotor, caliper mounted cleanly behind the left fork blade
  addRotor(front, mats, BIKE.FRONT_AXLE, 0.08);
  addCaliper(front, mats, BIKE.FRONT_AXLE, 0.08, { rotorAngle: 2.35, angle: 0.9 });

  // 140 mm rear rotor, caliper tucked flat-mount on the left chainstay inside the rear triangle
  addRotor(rear, mats, BIKE.REAR_AXLE, 0.07);
  addCaliper(rear, mats, BIKE.REAR_AXLE, 0.07, { rotorAngle: 0.25, angle: -0.2 });
}

/* ------------------------------------------------------------------ */
/* DRIVETRAIN                                                          */
/* ------------------------------------------------------------------ */
function buildCassette(part, mats) {
  // 12-speed cassette (11-30T visual progression), local to REAR_AXLE, drive side (+Z)
  const cogCount = 12;
  for (let i = 0; i < cogCount; i += 1) {
    const t = i / (cogCount - 1);
    const radius = 0.056 - t * 0.032;
    const z = 0.03 + i * 0.00375;
    const teeth = Math.round(radius * 520);
    const geometry = gearGeometry(radius, 0.012, teeth, 0.002, 0.004);
    addMesh(part, geometry, i % 2 === 0 ? mats.steel : mats.darkMetal, {
      pos: [0, 0, z],
      castShadow: false,
    });
    if (i < cogCount - 1) {
      addMesh(part, new THREE.CylinderGeometry(radius * 0.62, radius * 0.62, 0.0017, 26), mats.carbonDeep, {
        pos: [0, 0, z + 0.00185],
        rot: [Math.PI / 2, 0, 0],
        castShadow: false,
      });
    }
  }
  cylinderZ(part, 0.0185, 0.007, [0, 0, 0.075], mats.darkMetal, { radialSegments: 22 });
  cylinderZ(part, 0.012, 0.006, [0, 0, 0.0785], mats.accent, {
    radialSegments: 20,
    castShadow: false,
  });
}

function buildCrankset(part, mats) {
  // Local to BB centre. 52/36T Shimano 4-arm asymmetric aero crankset.
  const bigRing = gearGeometry(0.106, 0.084, 52, 0.0032, 0.005);
  addMesh(part, bigRing, mats.darkMetal, { pos: [0, 0, 0.046] });
  const smallRing = gearGeometry(0.074, 0.056, 36, 0.003, 0.0045);
  addMesh(part, smallRing, mats.steel, { pos: [0, 0, 0.039] });

  // Aero hollow spider ring & 4 sculpted asymmetric arms
  addMesh(part, new THREE.TorusGeometry(0.085, 0.0055, 8, 48), mats.carbonDeep, {
    pos: [0, 0, 0.049],
    castShadow: false,
  });
  const spiderAngles = [0.45, 1.8, 3.6, 4.95];
  for (const angle of spiderAngles) {
    const inner = v(Math.cos(angle) * 0.015, Math.sin(angle) * 0.015, 0.052);
    const outer = v(Math.cos(angle) * 0.092, Math.sin(angle) * 0.092, 0.051);
    capsuleBetween(part, inner, outer, 0.0082, mats.carbonDeep, {
      flatten: [1.2, 1, 0.6],
      radialSegments: 10,
    });
    cylinderZ(part, 0.0048, 0.009, [Math.cos(angle) * 0.088, Math.sin(angle) * 0.088, 0.052], mats.alloy, {
      radialSegments: 14,
      castShadow: false,
    });
  }

  // Hollowtech-style flat aero crank arms (172.5 mm)
  const crankLength = 0.1725;
  const rightAngle = -0.68;
  const leftAngle = rightAngle + Math.PI;
  for (const side of [1, -1]) {
    const angle = side > 0 ? rightAngle : leftAngle;
    const z = side * 0.075;
    const start = v(0, 0, z);
    const end = v(Math.cos(angle) * crankLength, Math.sin(angle) * crankLength, z);
    capsuleBetween(part, start, end, 0.013, mats.carbonDeep, {
      flatten: [1.22, 1, 0.58],
      radialSegments: 14,
    });
    cylinderZ(part, 0.019, 0.018, [0, 0, z], mats.darkMetal, { radialSegments: 22 });
    cylinderZ(part, 0.014, 0.018, [end.x, end.y, z], mats.darkMetal, { radialSegments: 20 });
    if (side > 0) {
      cylinderZ(part, 0.011, 0.007, [0, 0, z + 0.01], mats.accent, {
        radialSegments: 18,
        castShadow: false,
      });
    }

    // Low-profile SPD-SL clipless road pedal
    const pedalX = end.x;
    const pedalY = end.y;
    tubeBetween(
      part,
      v(pedalX, pedalY, side * 0.082),
      v(pedalX, pedalY, side * 0.142),
      0.0048,
      0.0048,
      mats.steel,
      { radialSegments: 12 }
    );
    roundedBox(
      part,
      [0.074, 0.012, 0.054],
      [pedalX + 0.006, pedalY, side * 0.128],
      mats.carbonDeep,
      { radius: 0.005, rot: [0, 0, 0.08 * side] }
    );
    roundedBox(
      part,
      [0.044, 0.004, 0.014],
      [pedalX + 0.004, pedalY + 0.007, side * 0.128],
      mats.steel,
      { radius: 0.0015, castShadow: false, rot: [0, 0, 0.08 * side] }
    );
  }
}

function buildBottomBracket(part, mats) {
  const { BB } = BIKE;
  cylinderZ(part, 0.03, 0.09, BB.toArray(), mats.darkMetal, { radialSegments: 28 });
  for (const side of [-1, 1]) {
    cylinderZ(part, 0.0335, 0.005, [BB.x, BB.y, BB.z + side * 0.036], mats.accent, {
      radialSegments: 28,
      castShadow: false,
    });
    cylinderZ(part, 0.022, 0.011, [BB.x, BB.y, BB.z + side * 0.048], mats.steel, {
      radialSegments: 24,
      castShadow: false,
    });
  }
}

/* ------------------------------------------------------------------ */
/* REAR DERAILLEUR (Detailed Shimano Di2 Shadow RD)                    */
/* ------------------------------------------------------------------ */
function createPulleyCagePlateGeometry() {
  // Sculpted teardrop carbon outer/inner cage plate between upper (0, 0) and lower (-0.058, -0.068)
  const shape = new THREE.Shape();
  shape.moveTo(0.014, 0.014);
  shape.quadraticCurveTo(0.02, -0.008, -0.005, -0.036);
  shape.quadraticCurveTo(-0.034, -0.072, -0.058, -0.084);
  shape.quadraticCurveTo(-0.076, -0.078, -0.074, -0.056);
  shape.quadraticCurveTo(-0.056, -0.026, -0.022, 0.006);
  shape.quadraticCurveTo(-0.006, 0.022, 0.014, 0.014);

  // Weight-saving aero cutout slot in the middle of the cage arm
  const slot = new THREE.Path();
  slot.moveTo(-0.012, -0.016);
  slot.lineTo(-0.044, -0.05);
  slot.lineTo(-0.038, -0.056);
  slot.lineTo(-0.006, -0.022);
  slot.closePath();
  shape.holes.push(slot);

  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: 0.0032,
    steps: 1,
    bevelEnabled: true,
    bevelThickness: 0.0008,
    bevelSize: 0.0008,
    bevelSegments: 2,
  });
  geometry.translate(0, 0, -0.0016);
  geometry.computeVertexNormals();
  return geometry;
}

function buildRearDerailleur(part, mats) {
  const axle = BIKE.REAR_AXLE; // (-0.408, 0.340, 0)

  // 1. CNC Derailleur hanger + direct-mount B-link bolted to drive-side dropout
  const hangerTop = v(axle.x, axle.y, 0.065);
  const hangerMid = v(axle.x + 0.006, axle.y - 0.026, 0.067);
  const bKnuckle = v(axle.x + 0.028, axle.y - 0.034, 0.074);

  capsuleBetween(part, hangerTop, hangerMid, 0.0075, mats.darkMetal, {
    flatten: [1.3, 1, 0.55],
    radialSegments: 12,
  });
  capsuleBetween(part, hangerMid, bKnuckle, 0.0068, mats.darkMetal, {
    flatten: [1.1, 1, 0.7],
    radialSegments: 12,
  });
  // Recessed dropout & B-pivot hex bolts
  cylinderZ(part, 0.007, 0.012, [hangerTop.x, hangerTop.y, 0.068], mats.alloy, { radialSegments: 16 });
  cylinderZ(part, 0.0065, 0.015, [hangerMid.x, hangerMid.y, 0.07], mats.steel, { radialSegments: 16 });

  // 2. B-knuckle housing + B-tension adjustment screw
  cylinderZ(part, 0.0115, 0.018, bKnuckle.toArray(), mats.carbonDeep, { radialSegments: 18 });
  cylinderZ(part, 0.006, 0.021, bKnuckle.toArray(), mats.alloy, { radialSegments: 16 });
  // B-tension screw protruding slightly behind B-knuckle
  tubeBetween(
    part,
    bKnuckle.clone().add(v(-0.016, 0.006, 0)),
    bKnuckle.clone().add(v(-0.006, 0.002, 0)),
    0.0022,
    0.0022,
    mats.alloy,
    { radialSegments: 8, castShadow: false }
  );

  // 3. True 4-bar parallelogram linkage (outer carbon link, inner alloy link, 4 pivot pins)
  const pKnuckle = v(axle.x + 0.046, axle.y - 0.076, 0.068);
  const outerLinkA = bKnuckle.clone().add(v(0.006, -0.004, 0.012));
  const outerLinkB = pKnuckle.clone().add(v(0.004, 0.008, 0.012));
  const innerLinkA = bKnuckle.clone().add(v(-0.006, -0.01, -0.006));
  const innerLinkB = pKnuckle.clone().add(v(-0.008, 0.002, -0.006));

  // Outer sculpted linkage plate with accent stripe
  capsuleBetween(part, outerLinkA, outerLinkB, 0.0095, mats.carbonDeep, {
    flatten: [1.35, 1, 0.55],
    radialSegments: 14,
  });
  capsuleBetween(
    part,
    outerLinkA.clone().add(v(0.002, -0.004, 0.006)),
    outerLinkB.clone().add(v(0.002, 0.004, 0.006)),
    0.0022,
    mats.accent,
    { radialSegments: 8, castShadow: false }
  );
  // Inner alloy linkage arm
  capsuleBetween(part, innerLinkA, innerLinkB, 0.0065, mats.darkMetal, {
    flatten: [1.2, 1, 0.65],
    radialSegments: 12,
  });

  // Four stainless parallelogram pivot pins
  for (const pin of [outerLinkA, outerLinkB, innerLinkA, innerLinkB]) {
    cylinderZ(part, 0.0032, 0.014, pin.toArray(), mats.alloy, {
      radialSegments: 12,
      castShadow: false,
    });
  }

  // 4. Compact Di2 wireless servo motor pod tucked cleanly inboard/behind the linkage
  const servoCenter = bKnuckle.clone().lerp(pKnuckle, 0.45).add(v(0.016, 0.006, 0.006));
  roundedBox(part, [0.028, 0.034, 0.024], servoCenter.toArray(), mats.carbonMatte, {
    radius: 0.007,
    rot: [0, 0, -0.35],
  });
  // Di2 charging port cover & status LED dot
  cylinderZ(
    part,
    0.0032,
    0.004,
    [servoCenter.x + 0.007, servoCenter.y + 0.007, servoCenter.z + 0.012],
    mats.accent,
    { radialSegments: 12, castShadow: false }
  );

  // 5. P-knuckle (cage tension spring housing)
  cylinderZ(part, 0.012, 0.02, pKnuckle.toArray(), mats.carbonDeep, { radialSegments: 20 });
  cylinderZ(part, 0.006, 0.023, pKnuckle.toArray(), mats.darkMetal, { radialSegments: 16 });

  // 6. Sculpted carbon outer & inner pulley cage plates
  const upperPulley = v(axle.x + 0.044, axle.y - 0.078, 0.049); // (-0.364, 0.262, 0.049)
  const lowerPulley = v(axle.x - 0.014, axle.y - 0.146, 0.049); // (-0.422, 0.194, 0.049)
  const cageGeo = createPulleyCagePlateGeometry();

  // Outer carbon cage plate (+Z)
  addMesh(part, cageGeo, mats.carbon, {
    pos: [upperPulley.x, upperPulley.y, 0.06],
  });
  // Inner carbon cage plate (-Z)
  addMesh(part, cageGeo, mats.carbonDeep, {
    pos: [upperPulley.x, upperPulley.y, 0.038],
  });
  // Chain guide tab connecting inner & outer cage plates
  roundedBox(
    part,
    [0.012, 0.005, 0.024],
    [upperPulley.x - 0.025, upperPulley.y - 0.042, 0.049],
    mats.darkMetal,
    { radius: 0.0015, rot: [0, 0, 0.8], castShadow: false }
  );

  // 7. Upper 11T guide pulley & lower 13T oversized tension pulley with bearing races & bolts
  for (const [position, radius, teeth] of [
    [upperPulley, 0.0225, 11],
    [lowerPulley, 0.026, 13],
  ]) {
    addMesh(part, gearGeometry(radius, 0.005, teeth, 0.0055, 0.0038), mats.carbonDeep, {
      pos: position.toArray(),
      castShadow: false,
    });
    // Machined alloy bearing shield
    cylinderZ(part, radius * 0.44, 0.008, position.toArray(), mats.steel, {
      radialSegments: 18,
      castShadow: false,
    });
    // Recessed hex pulley bolt spanning both cage plates
    cylinderZ(part, 0.0046, 0.026, position.toArray(), mats.alloy, {
      radialSegments: 14,
      castShadow: false,
    });
  }
}

function buildFrontDerailleur(part, mats) {
  // Braze-on mounting tab bolted to the aero seat tube
  roundedBox(part, [0.018, 0.036, 0.024], [-0.044, 0.408, 0.018], mats.carbonDeep, {
    radius: 0.005,
    rot: [0, 0, -0.29],
  });
  cylinderZ(part, 0.0042, 0.032, [-0.039, 0.406, 0.032], mats.alloy, { radialSegments: 14 });

  // Compact Di2 front actuator pod
  roundedBox(part, [0.034, 0.042, 0.024], [-0.016, 0.402, 0.056], mats.carbonDeep, {
    radius: 0.007,
    rot: [0, 0, 0.08],
  });
  roundedBox(part, [0.02, 0.005, 0.003], [-0.012, 0.418, 0.069], mats.accent, {
    radius: 0.0015,
    castShadow: false,
  });

  // Sculpted stainless-steel outer & inner cage plates straddling the chain
  const outerCagePts = [
    v(-0.048, 0.392, 0.053),
    v(-0.012, 0.402, 0.053),
    v(0.028, 0.398, 0.053),
    v(0.052, 0.376, 0.053),
  ];
  const innerCagePts = [
    v(-0.046, 0.388, 0.037),
    v(-0.012, 0.398, 0.037),
    v(0.026, 0.394, 0.037),
    v(0.048, 0.374, 0.037),
  ];
  curvedAeroBlade(part, outerCagePts, 0.009, 0.0018, mats.steel, {
    segments: 20,
    radialSegments: 8,
    castShadow: false,
  });
  curvedAeroBlade(part, innerCagePts, 0.0085, 0.0018, mats.darkMetal, {
    segments: 20,
    radialSegments: 8,
    castShadow: false,
  });
  // Front & rear cage tie bridges
  cylinderZ(part, 0.0035, 0.018, [0.048, 0.376, 0.045], mats.alloy, {
    radialSegments: 10,
    castShadow: false,
  });
  cylinderZ(part, 0.003, 0.018, [-0.045, 0.39, 0.045], mats.alloy, {
    radialSegments: 10,
    castShadow: false,
  });
}

function buildChain(part, mats) {
  // Tightly routed over the 52T chainring (BB y=0.270, r=0.106), cassette (REAR_AXLE -0.408, 0.340),
  // upper 11T pulley (-0.364, 0.262, r=0.0225), and lower 13T pulley (-0.422, 0.194, r=0.026).
  const z = 0.047;
  const pts = [
    v(-0.02, 0.378, z), // chainring top
    v(-0.18, 0.386, z),
    v(-0.34, 0.393, z),
    v(-0.408, 0.394, z), // cassette top
    v(-0.456, 0.368, z),
    v(-0.465, 0.338, z), // cassette back
    v(-0.445, 0.302, z),
    v(-0.405, 0.292, z), // cassette bottom
    v(-0.364, 0.286, z), // upper pulley top
    v(-0.34, 0.262, z), // upper pulley front
    v(-0.362, 0.239, z), // upper pulley bottom
    v(-0.404, 0.222, z),
    v(-0.448, 0.204, z), // lower pulley back
    v(-0.422, 0.168, z), // lower pulley bottom
    v(-0.28, 0.164, z),
    v(-0.12, 0.164, z),
    v(0.0, 0.164, z), // chainring bottom
    v(0.075, 0.195, z),
    v(0.107, 0.27, z), // chainring front
    v(0.077, 0.346, z),
    v(0.022, 0.376, z),
  ];
  const curve = new THREE.CatmullRomCurve3(pts, true, 'centripetal');
  const length = curve.getLength();
  const spacing = 0.0127;
  const count = Math.round(length / spacing);
  const geometry = new RoundedBoxGeometry(0.0108, 0.0056, 0.0074, 2, 0.0016);
  const material = mats.steel.clone();
  material.color.set(0x768290);
  material.roughness = 0.38;
  const instanced = new THREE.InstancedMesh(geometry, material, count);
  instanced.name = 'chain-links';
  instanced.castShadow = true;
  instanced.receiveShadow = true;
  instanced.userData.partId = part.userData.partId;
  instanced.userData.selectable = true;

  const dummy = new THREE.Object3D();
  for (let i = 0; i < count; i += 1) {
    const u = (i + 0.5) / count;
    const point = curve.getPointAt(u);
    const tangent = curve.getTangentAt(u);
    dummy.position.copy(point);
    dummy.rotation.set(0, 0, Math.atan2(tangent.y, tangent.x));
    dummy.scale.set(1, i % 2 === 0 ? 1.05 : 0.9, i % 2 === 0 ? 1.1 : 0.84);
    dummy.updateMatrix();
    instanced.setMatrixAt(i, dummy.matrix);
  }
  instanced.instanceMatrix.needsUpdate = true;
  instanced.computeBoundingBox();
  instanced.computeBoundingSphere();
  part.add(instanced);
}

/* ------------------------------------------------------------------ */
/* COCKPIT (One-piece integrated WorldTour aero carbon bar/stem)       */
/* ------------------------------------------------------------------ */
function buildHandlebar(part, mats) {
  const { HT_BOTTOM, HT_TOP } = BIKE;
  const steerUp = HT_TOP.clone().sub(HT_BOTTOM).normalize();
  const steerQuat = new THREE.Quaternion().setFromUnitVectors(Y_AXIS, steerUp);

  // Flush aero teardrop headset spacer stack (18 mm low race stack)
  const spacerCenter = HT_TOP.clone().addScaledVector(steerUp, 0.012);
  cylinder(part, 0.022, 0.0235, 0.022, mats.carbonDeep, {
    pos: spacerCenter.toArray(),
    quaternion: steerQuat,
    scale: [1.22, 1, 0.8],
    radialSegments: 24,
  });

  // Integrated aero stem clamping steerer and sweeping forward at -8° pro race angle
  const stemRear = HT_TOP.clone().addScaledVector(steerUp, 0.032); // (~0.387, 0.879, 0)
  const stemFront = v(0.506, 0.869, 0); // ~120 mm pro race stem
  capsuleBetween(part, stemRear, stemFront, 0.016, mats.carbon, {
    flatten: [0.68, 1, 1.38],
    radialSegments: 18,
  });
  // Flush top cap & titanium steerer bolt
  cylinder(part, 0.017, 0.018, 0.005, mats.carbonDeep, {
    pos: stemRear.clone().addScaledVector(steerUp, 0.013).toArray(),
    quaternion: steerQuat,
    scale: [1.18, 1, 0.82],
    radialSegments: 20,
  });
  cylinder(part, 0.0042, 0.0042, 0.006, mats.accent, {
    pos: stemRear.clone().addScaledVector(steerUp, 0.015).toArray(),
    quaternion: steerQuat,
    radialSegments: 14,
    castShadow: false,
  });

  // Out-front aero GPS computer mount + sleek cycling head unit
  capsuleBetween(part, v(0.506, 0.869, 0), v(0.568, 0.875, 0), 0.0042, mats.darkMetal, {
    flatten: [0.6, 1, 1.6],
    radialSegments: 10,
    castShadow: false,
  });
  roundedBox(part, [0.068, 0.011, 0.044], [0.578, 0.881, 0], mats.carbonDeep, {
    radius: 0.004,
    rot: [0, 0, -0.08],
    castShadow: false,
  });
  roundedBox(part, [0.054, 0.002, 0.034], [0.579, 0.887, 0], mats.screen, {
    radius: 0.001,
    rot: [0, 0, -0.08],
    castShadow: false,
  });

  // Wide, flat airfoil carbon aero tops (38 mm chord x 14 mm thin, visible glossy carbon!)
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0.022, 0);
  wingShape.quadraticCurveTo(0.016, 0.0085, -0.004, 0.0075);
  wingShape.quadraticCurveTo(-0.024, 0.0055, -0.026, 0);
  wingShape.quadraticCurveTo(-0.024, -0.0055, -0.004, -0.0075);
  wingShape.quadraticCurveTo(0.016, -0.0085, 0.022, 0);

  const wingGeo = new THREE.ExtrudeGeometry(wingShape, {
    depth: 0.31,
    steps: 1,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.0025,
    bevelSegments: 3,
    curveSegments: 16,
  });
  wingGeo.translate(0, 0, -0.155);
  wingGeo.computeVertexNormals();
  addMesh(part, wingGeo, mats.carbon, {
    pos: [0.506, 0.869, 0],
    rot: [0, 0, -0.06],
  });

  // Narrow pro-width (38 cm) compact aero drops wrapped in matte tape from the bend down
  for (const side of [-1, 1]) {
    // Smooth glossy carbon corner transition from aero wing into drops
    curvedTube(
      part,
      [
        v(0.506, 0.869, side * 0.148),
        v(0.514, 0.869, side * 0.175),
        v(0.532, 0.866, side * 0.188),
        v(0.562, 0.858, side * 0.19),
      ],
      0.012,
      mats.carbon,
      { segments: 24, radialSegments: 12 }
    );

    // Taped compact drops
    const dropPoints = [
      v(0.56, 0.858, side * 0.19),
      v(0.59, 0.838, side * 0.192),
      v(0.606, 0.794, side * 0.194),
      v(0.594, 0.752, side * 0.196),
      v(0.558, 0.728, side * 0.198),
      v(0.512, 0.722, side * 0.198),
      v(0.472, 0.722, side * 0.198),
    ];
    curvedTube(part, dropPoints, 0.0126, mats.tape, {
      segments: 48,
      radialSegments: 12,
    });

    // Tape finishing band on aero corner
    cylinderZ(part, 0.013, 0.01, [0.556, 0.859, side * 0.19], mats.accent, {
      radialSegments: 18,
      castShadow: false,
    });
    // Bar end plug
    tubeBetween(
      part,
      v(0.472, 0.722, side * 0.198),
      v(0.458, 0.722, side * 0.198),
      0.0128,
      0.0115,
      mats.accent,
      { radialSegments: 14, castShadow: false }
    );
  }
}

function buildShiftLevers(part, mats) {
  for (const side of [-1, 1]) {
    const zBase = side * 0.191;
    const zTip = side * 0.183; // Subtle pro inward aero hood tilt
    const zPaddle = side * 0.174;

    // Sculpted Shimano Di2 hydraulic hood body
    capsuleBetween(part, v(0.568, 0.858, zBase), v(0.626, 0.888, zTip), 0.0175, mats.tape, {
      flatten: [1.05, 1, 0.86],
      radialSegments: 16,
    });
    // Ergonomic hood horn / nose cap
    addMesh(part, new THREE.SphereGeometry(0.017, 18, 12), mats.carbonDeep, {
      pos: [0.629, 0.892, zTip],
      scale: [0.96, 1.08, 0.84],
    });
    // Accent seam
    capsuleBetween(
      part,
      v(0.585, 0.876, zBase + side * 0.011),
      v(0.614, 0.894, zTip + side * 0.008),
      0.0022,
      mats.accent,
      { radialSegments: 8, castShadow: false }
    );

    // Sculpted carbon brake lever blade
    curvedAeroBlade(
      part,
      [
        v(0.62, 0.878, zTip),
        v(0.634, 0.842, zTip),
        v(0.638, 0.798, zBase),
        v(0.624, 0.758, zBase),
        v(0.602, 0.742, zBase),
      ],
      0.0068,
      0.0038,
      mats.carbonDeep,
      { segments: 30, radialSegments: 10, taper: 0.2 }
    );

    // Di2 shift paddles tucked inboard of brake blade
    curvedTube(
      part,
      [
        v(0.612, 0.85, zPaddle),
        v(0.62, 0.816, zPaddle),
        v(0.614, 0.785, zPaddle),
        v(0.6, 0.77, zPaddle),
      ],
      0.004,
      mats.darkMetal,
      { segments: 20, radialSegments: 8, castShadow: false }
    );
  }
}

/* ------------------------------------------------------------------ */
/* SEATPOST & SADDLE (D-shaped aero post + short-nose race saddle)     */
/* ------------------------------------------------------------------ */
function buildSeatpost(part, mats) {
  const seatUp = BIKE.SEAT_CLUSTER.clone().sub(BIKE.BB).normalize();
  const bottom = BIKE.SEAT_CLUSTER.clone().addScaledVector(seatUp, 0.008);
  const top = BIKE.SEAT_CLUSTER.clone().addScaledVector(seatUp, 0.184); // (~-0.195, 0.930, 0)

  // D-shaped aero carbon seatpost
  tubeBetween(part, bottom, top, 0.0155, 0.0145, mats.carbon, {
    flatten: [1.34, 1, 0.64],
    radialSegments: 24,
  });

  // Low-profile side-bolt aero saddle rail clamp
  roundedBox(part, [0.052, 0.016, 0.032], top.toArray(), mats.darkMetal, {
    radius: 0.006,
    rot: [0, 0, -0.06],
  });
  cylinderZ(part, 0.0055, 0.04, top.toArray(), mats.alloy, { radialSegments: 14 });
}

function buildSaddle(part, mats) {
  // Modern pro short-nose carbon race saddle (245 mm long, sculpted side profile)
  const seatUp = BIKE.SEAT_CLUSTER.clone().sub(BIKE.BB).normalize();
  const clampTop = BIKE.SEAT_CLUSTER.clone().addScaledVector(seatUp, 0.184);

  const shape = new THREE.Shape();
  shape.moveTo(0.105, 0.011);
  shape.quadraticCurveTo(0.05, 0.014, 0.012, 0.025);
  shape.quadraticCurveTo(-0.038, 0.04, -0.078, 0.068);
  shape.quadraticCurveTo(-0.118, 0.072, -0.132, 0.032);
  shape.quadraticCurveTo(-0.138, 0.012, -0.14, 0);
  shape.quadraticCurveTo(-0.138, -0.012, -0.132, -0.032);
  shape.quadraticCurveTo(-0.118, -0.072, -0.078, -0.068);
  shape.quadraticCurveTo(-0.038, -0.04, 0.012, -0.025);
  shape.quadraticCurveTo(0.05, -0.014, 0.105, -0.011);
  shape.quadraticCurveTo(0.12, 0, 0.105, 0.011);

  // Real pressure-relief cutout hole through the shell
  const cutout = new THREE.Path();
  cutout.moveTo(0.025, 0.007);
  cutout.quadraticCurveTo(-0.02, 0.013, -0.068, 0.011);
  cutout.quadraticCurveTo(-0.08, 0, -0.068, -0.011);
  cutout.quadraticCurveTo(-0.02, -0.013, 0.025, -0.007);
  cutout.quadraticCurveTo(0.035, 0, 0.025, 0.007);
  shape.holes.push(cutout);

  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: 0.012,
    steps: 1,
    curveSegments: 22,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.0035,
    bevelSegments: 3,
  });
  geometry.rotateX(-Math.PI / 2);

  const sx = clampTop.x - 0.004;
  const sy = clampTop.y + 0.012;
  addMesh(part, geometry, mats.saddle, { pos: [sx, sy, 0] });

  // Oval carbon saddle rails
  for (const side of [-1, 1]) {
    curvedTube(
      part,
      [
        v(sx - 0.095, sy + 0.001, side * 0.022),
        v(sx - 0.022, sy - 0.012, side * 0.022),
        v(sx + 0.045, sy - 0.011, side * 0.022),
        v(sx + 0.088, sy - 0.001, side * 0.01),
      ],
      0.0036,
      mats.carbonDeep,
      { segments: 24, radialSegments: 8, castShadow: false }
    );
  }
}

/* ------------------------------------------------------------------ */
/* ASSEMBLY & ANATOMY SUB-LABELS                                       */
/* ------------------------------------------------------------------ */
export function buildBikeModel() {
  const mats = makeMaterials();
  const root = new THREE.Group();
  root.name = 'bikelab-road-bike';

  const parts = {
    frame: createPart('frame'),
    fork: createPart('fork'),
    seatpost: createPart('seatpost'),
    saddle: createPart('saddle'),
    handlebar: createPart('handlebar'),
    'shift-levers': createPart('shift-levers'),
    'front-wheel': createPart('front-wheel', BIKE.FRONT_AXLE),
    'rear-wheel': createPart('rear-wheel', BIKE.REAR_AXLE),
    'front-brake': createPart('front-brake'),
    'rear-brake': createPart('rear-brake'),
    crankset: createPart('crankset', BIKE.BB),
    'bottom-bracket': createPart('bottom-bracket'),
    chain: createPart('chain'),
    cassette: createPart('cassette', BIKE.REAR_AXLE),
    'front-derailleur': createPart('front-derailleur'),
    'rear-derailleur': createPart('rear-derailleur'),
  };

  // Top-level part label anchors (local space)
  parts.frame.userData.labelAnchor = [0.13, 0.56, 0];
  parts.fork.userData.labelAnchor = [0.52, 0.52, 0];
  parts.seatpost.userData.labelAnchor = [-0.175, 0.85, 0];
  parts.saddle.userData.labelAnchor = [-0.21, 0.97, 0];
  parts.handlebar.userData.labelAnchor = [0.5, 0.89, 0.06];
  parts.chain.userData.labelAnchor = [-0.16, 0.27, 0.047];

  // Sub-part / tube anatomy callouts in each part's local space (move cleanly with explode view)
  const midTopTube = BIKE.SEAT_CLUSTER.clone().lerp(BIKE.TOP_TUBE_HEAD, 0.52);
  const midDownTube = BIKE.BB.clone().lerp(BIKE.DOWN_TUBE_HEAD, 0.52);
  const midSeatTube = BIKE.BB.clone().lerp(BIKE.SEAT_CLUSTER, 0.52);
  const midHeadTube = BIKE.HT_BOTTOM.clone().lerp(BIKE.HT_TOP, 0.5);

  parts.frame.userData.subLabels = [
    { id: 'top-tube', text: 'Top tube', anchor: [midTopTube.x, midTopTube.y + 0.015, 0], defaultOverview: true },
    { id: 'down-tube', text: 'Down tube', anchor: [midDownTube.x, midDownTube.y, 0], defaultOverview: true },
    { id: 'seat-tube', text: 'Seat tube', anchor: [midSeatTube.x, midSeatTube.y, 0], defaultOverview: true },
    { id: 'head-tube', text: 'Head tube', anchor: [midHeadTube.x + 0.015, midHeadTube.y, 0], defaultOverview: true },
    { id: 'seatstays', text: 'Seatstays', anchor: [-0.25, 0.52, 0.042], defaultOverview: true },
    { id: 'chainstays', text: 'Chainstays', anchor: [-0.22, 0.295, 0.052], defaultOverview: true },
    { id: 'rear-dropouts', text: 'Rear dropouts', anchor: [BIKE.REAR_AXLE.x, BIKE.REAR_AXLE.y + 0.018, 0.056] },
  ];

  parts.fork.userData.subLabels = [
    { id: 'fork-crown', text: 'Fork crown', anchor: [BIKE.FORK_CROWN.x, BIKE.FORK_CROWN.y + 0.01, 0] },
    { id: 'fork-blades', text: 'Aero fork blades', anchor: [0.518, 0.51, 0.044] },
    { id: 'front-dropouts', text: 'Front dropouts', anchor: [BIKE.FRONT_AXLE.x, BIKE.FRONT_AXLE.y + 0.018, 0.053] },
  ];

  parts.handlebar.userData.subLabels = [
    { id: 'integrated-stem', text: 'Integrated stem', anchor: [0.445, 0.878, 0] },
    { id: 'aero-tops', text: 'Aero tops', anchor: [0.506, 0.878, 0.105] },
    { id: 'compact-drops', text: 'Compact drops', anchor: [0.555, 0.728, 0.198] },
    { id: 'computer-mount', text: 'Computer mount', anchor: [0.578, 0.896, 0] },
  ];

  parts['shift-levers'].userData.subLabels = [
    { id: 'di2-hoods', text: 'Di2 brake hoods', anchor: [0.615, 0.896, 0.185] },
    { id: 'brake-blade', text: 'Brake lever', anchor: [0.638, 0.798, 0.191] },
    { id: 'shift-paddles', text: 'Shift paddles', anchor: [0.616, 0.815, 0.174] },
  ];

  parts['rear-derailleur'].userData.subLabels = [
    { id: 'rd-hanger', text: 'Derailleur hanger', anchor: [BIKE.REAR_AXLE.x + 0.006, BIKE.REAR_AXLE.y - 0.018, 0.072] },
    { id: 'rd-parallelogram', text: 'Parallelogram', anchor: [BIKE.REAR_AXLE.x + 0.038, BIKE.REAR_AXLE.y - 0.052, 0.084] },
    { id: 'rd-servo', text: 'Di2 servo', anchor: [BIKE.REAR_AXLE.x + 0.056, BIKE.REAR_AXLE.y - 0.042, 0.08] },
    { id: 'rd-guide-pulley', text: 'Guide pulley', anchor: [BIKE.REAR_AXLE.x + 0.044, BIKE.REAR_AXLE.y - 0.078, 0.058] },
    { id: 'rd-tension-pulley', text: 'Tension pulley', anchor: [BIKE.REAR_AXLE.x - 0.014, BIKE.REAR_AXLE.y - 0.146, 0.058] },
    { id: 'rd-cage', text: 'Pulley cage', anchor: [BIKE.REAR_AXLE.x + 0.014, BIKE.REAR_AXLE.y - 0.112, 0.064] },
  ];

  parts['front-derailleur'].userData.subLabels = [
    { id: 'fd-mount', text: 'Braze-on mount', anchor: [-0.044, 0.415, 0.025] },
    { id: 'fd-servo', text: 'Di2 actuator', anchor: [-0.016, 0.415, 0.062] },
    { id: 'fd-cage', text: 'Derailleur cage', anchor: [0.02, 0.394, 0.054] },
  ];

  parts.crankset.userData.subLabels = [
    { id: 'outer-chainring', text: 'Outer chainring', anchor: [0.055, 0.085, 0.048] },
    { id: 'inner-chainring', text: 'Inner chainring', anchor: [-0.04, 0.055, 0.04] },
    { id: 'crank-arm', text: 'Crank arm', anchor: [0.085, -0.065, 0.078] },
    { id: 'pedal', text: 'Clipless pedal', anchor: [0.135, -0.108, 0.13] },
  ];

  parts['front-wheel'].userData.subLabels = [
    { id: 'front-tyre', text: '700×28c tyre', anchor: [0.22, 0.25, 0] },
    { id: 'front-rim', text: 'Deep-section aero rim', anchor: [0.21, -0.19, 0.014] },
    { id: 'front-axle', text: 'Thru-axle', anchor: [0, 0, 0.065] },
  ];

  parts['rear-wheel'].userData.subLabels = [
    { id: 'rear-tyre', text: '700×28c tyre', anchor: [-0.23, 0.24, 0] },
    { id: 'rear-rim', text: 'Deep-section aero rim', anchor: [-0.21, -0.19, 0.014] },
    { id: 'rear-axle', text: 'Thru-axle', anchor: [0, 0, 0.072] },
  ];

  parts['front-brake'].userData.subLabels = [
    { id: 'front-rotor', text: 'Front disc rotor', anchor: [BIKE.FRONT_AXLE.x - 0.06, BIKE.FRONT_AXLE.y - 0.05, BIKE.ROTOR_Z] },
    { id: 'front-caliper', text: 'Flat-mount caliper', anchor: [BIKE.FRONT_AXLE.x - 0.055, BIKE.FRONT_AXLE.y + 0.06, BIKE.ROTOR_Z] },
  ];

  parts['rear-brake'].userData.subLabels = [
    { id: 'rear-rotor', text: 'Rear disc rotor', anchor: [BIKE.REAR_AXLE.x - 0.055, BIKE.REAR_AXLE.y - 0.045, BIKE.ROTOR_Z] },
    { id: 'rear-caliper', text: 'Flat-mount caliper', anchor: [BIKE.REAR_AXLE.x + 0.068, BIKE.REAR_AXLE.y + 0.02, BIKE.ROTOR_Z] },
  ];

  parts.saddle.userData.subLabels = [
    { id: 'saddle-shell', text: 'Short-nose shell', anchor: [-0.21, 0.96, 0] },
    { id: 'saddle-rails', text: 'Saddle rails', anchor: [-0.19, 0.935, 0.022] },
  ];

  buildFrame(parts.frame, mats);
  buildFork(parts.fork, mats);
  buildWheel(parts['front-wheel'], mats, false);
  buildWheel(parts['rear-wheel'], mats, true);
  buildBrakes(parts['front-brake'], parts['rear-brake'], mats);
  buildCrankset(parts.crankset, mats);
  buildBottomBracket(parts['bottom-bracket'], mats);
  buildChain(parts.chain, mats);
  buildCassette(parts.cassette, mats);
  buildFrontDerailleur(parts['front-derailleur'], mats);
  buildRearDerailleur(parts['rear-derailleur'], mats);
  buildHandlebar(parts.handlebar, mats);
  buildShiftLevers(parts['shift-levers'], mats);
  buildSeatpost(parts.seatpost, mats);
  buildSaddle(parts.saddle, mats);

  const partMap = new Map();

  for (const [id, group] of Object.entries(parts)) {
    root.add(group);
    group.traverse((object) => {
      if (object.isMesh) {
        object.userData.partId = id;
        object.userData.selectable = true;
      }
    });
    partMap.set(id, {
      id,
      group,
      originalPosition: group.position.clone(),
      meshes: [],
    });
  }

  for (const entry of partMap.values()) {
    entry.meshes = [];
    entry.group.traverse((object) => {
      if (object.isMesh) entry.meshes.push(object);
    });
  }

  return { root, parts: partMap, materials: mats };
}
