import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

/**
 * Original procedural model of a modern carbon aero road bike.
 * Units are metres. +Y is up, +X is forward, +Z is the drive side.
 * Every selectable component is a top-level named THREE.Group with
 * userData.partId, so the scene and the UI share stable part IDs.
 */

export const BIKE = {
  BB: new THREE.Vector3(0, 0.28, 0),
  FRONT_AXLE: new THREE.Vector3(0.58, 0.335, 0),
  REAR_AXLE: new THREE.Vector3(-0.41, 0.335, 0),
  HT_BOTTOM: new THREE.Vector3(0.438, 0.625, 0),
  HT_TOP: new THREE.Vector3(0.318, 0.862, 0),
  SEAT_CLUSTER: new THREE.Vector3(-0.132, 0.775, 0),
  TOP_TUBE_HEAD: new THREE.Vector3(0.342, 0.803, 0),
  DOWN_TUBE_HEAD: new THREE.Vector3(0.421, 0.662, 0),
  ROTOR_Z: -0.04,
  TIRE_RADIUS: 0.335,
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
  texture.repeat.set(6, 6);
  texture.anisotropy = 4;
  return texture;
}

function makeMaterials() {
  const weave = makeWeaveTexture();
  const physicalCarbon = (color, roughness, metalness, clearcoat = 0.65) => {
    const material = new THREE.MeshPhysicalMaterial({
      color,
      roughness,
      metalness,
      clearcoat,
      clearcoatRoughness: 0.28,
    });
    if (weave) {
      material.bumpMap = weave;
      material.bumpScale = 0.65;
    }
    return material;
  };

  return {
    carbon: physicalCarbon(0x232b34, 0.34, 0.38, 0.72),
    carbonDeep: physicalCarbon(0x151b22, 0.32, 0.46, 0.68),
    carbonRim: new THREE.MeshPhysicalMaterial({
      color: 0x272e36,
      roughness: 0.26,
      metalness: 0.55,
      clearcoat: 0.7,
      clearcoatRoughness: 0.22,
      side: THREE.DoubleSide,
      bumpMap: weave || null,
      bumpScale: weave ? 0.45 : 0,
    }),
    rubber: new THREE.MeshStandardMaterial({ color: 0x0b0d0f, roughness: 0.9, metalness: 0.02 }),
    tape: new THREE.MeshStandardMaterial({ color: 0x11151a, roughness: 0.84, metalness: 0.04 }),
    saddle: new THREE.MeshStandardMaterial({ color: 0x0e1114, roughness: 0.7, metalness: 0.08 }),
    alloy: new THREE.MeshStandardMaterial({ color: 0xbfc9d3, roughness: 0.26, metalness: 0.95 }),
    darkMetal: new THREE.MeshStandardMaterial({ color: 0x3d4855, roughness: 0.34, metalness: 0.86 }),
    steel: new THREE.MeshStandardMaterial({ color: 0x8e9aa6, roughness: 0.32, metalness: 0.92 }),
    rotor: new THREE.MeshStandardMaterial({
      color: 0xc5ced8,
      roughness: 0.3,
      metalness: 1,
      side: THREE.DoubleSide,
    }),
    friction: new THREE.MeshStandardMaterial({ color: 0xa5a29a, roughness: 0.85, metalness: 0.1 }),
    accent: new THREE.MeshStandardMaterial({
      color: 0xc8f24b,
      roughness: 0.38,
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

function addMesh(group, geometry, material, options = {}) {
  const mesh = new THREE.Mesh(geometry, material.clone());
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

function tubeBetween(group, a, b, rA, rB, material, options = {}) {
  const dir = b.clone().sub(a);
  const len = dir.length();
  if (len < 1e-5) return null;
  const radialSegments = options.radialSegments ?? 18;
  const geometry = new THREE.CylinderGeometry(rB, rA, len, radialSegments, 1, false);
  if (options.flatten) geometry.scale(options.flatten[0], 1, options.flatten[1]);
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
/* FRAME                                                               */
/* ------------------------------------------------------------------ */
function buildFrame(part, mats) {
  const { BB, REAR_AXLE, HT_BOTTOM, HT_TOP, SEAT_CLUSTER, TOP_TUBE_HEAD, DOWN_TUBE_HEAD } = BIKE;

  // Bottom bracket shell
  cylinderZ(part, 0.032, 0.058, BB.toArray(), mats.carbonDeep, { radialSegments: 28 });
  addMesh(part, new THREE.SphereGeometry(0.036, 22, 16), mats.carbon, {
    pos: BB.toArray(),
    scale: [1, 1, 0.82],
  });

  // Main triangle tubes, slightly ovalised for an aero carbon read
  tubeBetween(part, SEAT_CLUSTER.clone().add(v(0.004, -0.005, 0)), TOP_TUBE_HEAD, 0.02, 0.018, mats.carbon, {
    flatten: [1.12, 1, 0.8],
    radialSegments: 24,
  });
  tubeBetween(part, BB.clone().add(v(0.024, 0.018, 0)), DOWN_TUBE_HEAD, 0.029, 0.024, mats.carbon, {
    flatten: [1.12, 1, 0.8],
    radialSegments: 24,
  });
  tubeBetween(part, BB.clone().add(v(0.0, 0.012, 0)), SEAT_CLUSTER, 0.0245, 0.019, mats.carbon, {
    flatten: [1.14, 1, 0.82],
    radialSegments: 24,
  });

  // Smooth junctions
  addMesh(part, new THREE.SphereGeometry(0.021, 20, 14), mats.carbon, {
    pos: SEAT_CLUSTER.toArray(),
    scale: [1, 1.05, 0.87],
  });
  addMesh(part, new THREE.SphereGeometry(0.0235, 20, 14), mats.carbon, {
    pos: TOP_TUBE_HEAD.toArray(),
    scale: [1, 1.05, 0.9],
  });
  addMesh(part, new THREE.SphereGeometry(0.027, 20, 14), mats.carbon, {
    pos: DOWN_TUBE_HEAD.toArray(),
    scale: [1, 1.02, 0.84],
  });

  // Head tube
  const steerDirection = HT_TOP.clone().sub(HT_BOTTOM);
  const headBottom = HT_BOTTOM.clone().addScaledVector(steerDirection, -0.012);
  const headTop = HT_TOP.clone().addScaledVector(steerDirection, 0.012);
  tubeBetween(part, headBottom, headTop, 0.028, 0.026, mats.carbonDeep, {
    flatten: [1.04, 1, 0.94],
    radialSegments: 28,
  });
  // Headset cups
  const up = steerDirection.clone().normalize();
  cylinder(part, 0.0295, 0.0295, 0.012, mats.darkMetal, {
    pos: HT_BOTTOM.clone().addScaledVector(up, -0.002).toArray(),
    quaternion: new THREE.Quaternion().setFromUnitVectors(Y_AXIS, up),
    radialSegments: 28,
  });
  cylinder(part, 0.0275, 0.0275, 0.012, mats.darkMetal, {
    pos: HT_TOP.clone().addScaledVector(up, 0.002).toArray(),
    quaternion: new THREE.Quaternion().setFromUnitVectors(Y_AXIS, up),
    radialSegments: 28,
  });

  // Head tube badge strip on the drive side
  const badgeA = HT_BOTTOM.clone().addScaledVector(steerDirection, 0.46).add(v(0, 0, 0.025));
  const badgeB = HT_BOTTOM.clone().addScaledVector(steerDirection, 0.6).add(v(0, 0, 0.025));
  tubeBetween(part, badgeA, badgeB, 0.0042, 0.0042, mats.accent, { radialSegments: 10 });

  // Seat tube collar
  const collarPos = SEAT_CLUSTER.clone().add(v(-0.006, 0.018, 0));
  cylinder(part, 0.0225, 0.0225, 0.018, mats.darkMetal, {
    pos: collarPos.toArray(),
    rot: [0, 0, -0.471],
    radialSegments: 22,
  });

  // Chainstays
  for (const side of [-1, 1]) {
    curvedTube(
      part,
      [
        v(0.016, 0.29, side * 0.032),
        v(-0.12, 0.284, side * 0.048),
        v(-0.3, 0.305, side * 0.057),
        v(REAR_AXLE.x + 0.004, REAR_AXLE.y, side * 0.057),
      ],
      0.012,
      mats.carbon,
      { segments: 36, radialSegments: 12 }
    );
  }

  // Dropped seatstays
  for (const side of [-1, 1]) {
    curvedTube(
      part,
      [
        v(-0.095, 0.642, side * 0.018),
        v(-0.16, 0.6, side * 0.035),
        v(-0.3, 0.475, side * 0.052),
        v(REAR_AXLE.x + 0.003, REAR_AXLE.y, side * 0.057),
      ],
      0.0095,
      mats.carbon,
      { segments: 36, radialSegments: 10 }
    );
    // Rear dropouts
    cylinderZ(part, 0.018, 0.013, [REAR_AXLE.x, REAR_AXLE.y, side * 0.057], mats.carbonDeep, {
      radialSegments: 20,
    });
    cylinderZ(part, 0.0075, 0.017, [REAR_AXLE.x, REAR_AXLE.y, side * 0.057], mats.steel, {
      radialSegments: 16,
    });
  }
}

/* ------------------------------------------------------------------ */
/* FORK                                                                */
/* ------------------------------------------------------------------ */
function buildFork(part, mats) {
  const { FRONT_AXLE, HT_BOTTOM, HT_TOP } = BIKE;
  const steerDirection = HT_TOP.clone().sub(HT_BOTTOM).normalize();
  const crown = v(0.442, 0.604, 0);
  const steerTop = v(0.298, 0.894, 0);

  // Steerer inside the head tube, continuing up into the stem
  tubeBetween(part, crown, steerTop, 0.0152, 0.0152, mats.carbonDeep, { radialSegments: 20 });

  // Crown
  roundedBox(part, [0.048, 0.03, 0.108], crown.toArray(), mats.carbonDeep, {
    radius: 0.012,
    rot: [0, 0, 0.469],
  });

  // Blades
  for (const side of [-1, 1]) {
    const points = [
      v(0.455, 0.6, side * 0.038),
      v(0.49, 0.535, side * 0.048),
      v(0.535, 0.45, side * 0.055),
      v(0.575, 0.37, side * 0.057),
      v(FRONT_AXLE.x, FRONT_AXLE.y, side * 0.058),
    ];
    const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal');
    const geometry = new THREE.TubeGeometry(curve, 34, 0.0135, 12, false);
    addMesh(part, geometry, mats.carbon);
    // Painted fork tip
    const tipA = curve.getPointAt(0.82).add(v(0, 0.003, 0));
    const tipB = curve.getPointAt(0.985).add(v(0, 0.002, 0));
    tubeBetween(part, tipA, tipB, 0.0138, 0.0136, mats.accent, { radialSegments: 14 });
    // Dropout
    cylinderZ(part, 0.018, 0.015, [FRONT_AXLE.x, FRONT_AXLE.y, side * 0.059], mats.carbonDeep, {
      radialSegments: 20,
    });
    cylinderZ(part, 0.0065, 0.019, [FRONT_AXLE.x, FRONT_AXLE.y, side * 0.059], mats.steel, {
      radialSegments: 16,
    });
  }

  // Discrete accent mark on the crown
  const markA = crown.clone().addScaledVector(steerDirection, -0.007).add(v(0, 0, 0.058));
  const markB = crown.clone().addScaledVector(steerDirection, 0.012).add(v(0, 0, 0.058));
  tubeBetween(part, markA, markB, 0.0035, 0.0035, mats.accent, { radialSegments: 8 });
}

/* ------------------------------------------------------------------ */
/* WHEELS                                                              */
/* ------------------------------------------------------------------ */
function buildWheel(part, mats, isRear) {
  const flangeZ = 0.03;
  const hubHalf = isRear ? 0.057 : 0.053;

  // Tyre
  addMesh(part, new THREE.TorusGeometry(0.309, 0.026, 24, 128), mats.rubber, {
    scale: [1, 1, 1.12],
  });

  // Deep-section carbon rim
  const rimProfile = new THREE.CylinderGeometry(0.291, 0.268, 0.052, 96, 1, true);
  rimProfile.rotateX(Math.PI / 2);
  addMesh(part, rimProfile, mats.carbonRim, { scale: [1, 1, 1] });
  for (const side of [-1, 1]) {
    addMesh(part, new THREE.RingGeometry(0.268, 0.291, 96), mats.carbonRim, {
      pos: [0, 0, side * 0.026],
      castShadow: false,
    });
    // Rim decal arc, one per side offset across the rim
    addMesh(part, new THREE.TorusGeometry(0.278, 0.0019, 6, 44, 0.95), mats.accent, {
      pos: [0, 0, side * 0.027],
      rot: [0, 0, side > 0 ? 0.95 : 2.55],
      castShadow: false,
    });
  }

  // Spokes — 24, crossed on each flange
  const spokeCount = 12;
  for (const side of [-1, 1]) {
    for (let i = 0; i < spokeCount; i += 1) {
      const baseAngle = (i / spokeCount) * Math.PI * 2 + (side > 0 ? 0 : Math.PI / spokeCount);
      const startAngle = baseAngle;
      const rimAngle = baseAngle + (i % 2 === 0 ? 0.42 : -0.42);
      const start = v(
        Math.cos(startAngle) * 0.033,
        Math.sin(startAngle) * 0.033,
        side * flangeZ
      );
      const end = v(
        Math.cos(rimAngle) * 0.268,
        Math.sin(rimAngle) * 0.268,
        side * 0.006
      );
      tubeBetween(part, start, end, 0.00125, 0.00125, mats.steel, {
        radialSegments: 6,
        castShadow: false,
      });
    }
  }

  // Hub barrel and flanges
  cylinderZ(part, 0.021, isRear ? 0.096 : 0.086, [0, 0, isRear ? -0.008 : 0], mats.darkMetal, {
    radialSegments: 24,
  });
  for (const side of [-1, 1]) {
    cylinderZ(part, 0.034, 0.006, [0, 0, side * flangeZ], mats.darkMetal, {
      radialSegments: 28,
    });
    cylinderZ(part, 0.012, 0.022, [0, 0, side * hubHalf], mats.alloy, { radialSegments: 20 });
  }
  if (isRear) {
    // Freehub body under the cassette
    cylinderZ(part, 0.019, 0.05, [0, 0, 0.055], mats.darkMetal, { radialSegments: 22 });
  }

  // Thru-axle and its head
  const axleHalf = isRear ? 0.079 : 0.071;
  cylinderZ(part, 0.0072, axleHalf * 2, [0, 0, 0], mats.steel, { radialSegments: 18 });
  cylinderZ(part, 0.0115, 0.009, [0, 0, -axleHalf - 0.002], mats.darkMetal, {
    radialSegments: 20,
  });
  cylinderZ(part, 0.0055, 0.004, [0, 0, -axleHalf - 0.007], mats.steel, { radialSegments: 16 });
  cylinderZ(part, 0.0095, 0.006, [0, 0, axleHalf + 0.003], mats.steel, { radialSegments: 18 });

  // Valve
  const valveAngle = 1.95;
  const valveBase = v(Math.cos(valveAngle) * 0.255, Math.sin(valveAngle) * 0.255, 0.006);
  const valveTip = v(Math.cos(valveAngle) * 0.228, Math.sin(valveAngle) * 0.228, 0.006);
  tubeBetween(part, valveTip, valveBase, 0.0032, 0.0032, mats.darkMetal, { radialSegments: 10 });
  tubeBetween(
    part,
    valveTip,
    valveTip.clone().add(v(Math.cos(valveAngle) * 0.01, Math.sin(valveAngle) * 0.01, 0)),
    0.0042,
    0.0042,
    mats.accent,
    { radialSegments: 10 }
  );
}

/* ------------------------------------------------------------------ */
/* DISC BRAKES                                                         */
/* ------------------------------------------------------------------ */
function addRotor(part, mats, center) {
  const x = center.x;
  const y = center.y;
  const z = BIKE.ROTOR_Z;

  addMesh(part, new THREE.RingGeometry(0.056, 0.08, 72), mats.rotor, {
    pos: [x, y, z],
    castShadow: false,
  });
  addMesh(part, new THREE.TorusGeometry(0.08, 0.0023, 8, 72), mats.rotor, {
    pos: [x, y, z],
    castShadow: false,
  });
  addMesh(part, new THREE.TorusGeometry(0.056, 0.0018, 8, 56), mats.steel, {
    pos: [x, y, z],
    castShadow: false,
  });

  // Cooling holes implied by dark dots
  const holeGeometry = new THREE.CylinderGeometry(0.0026, 0.0026, 0.0012, 8);
  for (let i = 0; i < 16; i += 1) {
    const angle = (i / 16) * Math.PI * 2 + 0.1;
    const radius = i % 2 === 0 ? 0.071 : 0.0655;
    addMesh(part, holeGeometry, mats.carbonDeep, {
      pos: [x + Math.cos(angle) * radius, y + Math.sin(angle) * radius, z + 0.001],
      rot: [Math.PI / 2, 0, 0],
      castShadow: false,
    });
  }

  // Spider carrier
  cylinderZ(part, 0.018, 0.008, [x, y, z], mats.darkMetal, {
    radialSegments: 24,
    castShadow: false,
  });
  cylinderZ(part, 0.0085, 0.011, [x, y, z - 0.001], mats.alloy, {
    radialSegments: 18,
    castShadow: false,
  });
  for (let i = 0; i < 6; i += 1) {
    const angle = (i / 6) * Math.PI * 2 + 0.2;
    const inner = v(x + Math.cos(angle) * 0.017, y + Math.sin(angle) * 0.017, z + 0.0005);
    const outer = v(x + Math.cos(angle) * 0.058, y + Math.sin(angle) * 0.058, z + 0.0005);
    capsuleBetween(part, inner, outer, 0.0042, mats.darkMetal, {
      castShadow: false,
      radialSegments: 8,
    });
  }
}

function addCaliper(part, mats, center, rotorCenter, options = {}) {
  const angle = options.angle ?? 0.8;
  const z = BIKE.ROTOR_Z;
  const dir = v(Math.cos(options.rotorAngle ?? 2.3), Math.sin(options.rotorAngle ?? 2.3), 0);

  const bx = rotorCenter.x + dir.x * 0.082;
  const by = rotorCenter.y + dir.y * 0.082;

  // Main flat-mount caliper body straddling the rotor
  roundedBox(part, [0.072, 0.036, 0.038], [bx, by, z], mats.carbonDeep, {
    radius: 0.011,
    rot: [0, 0, angle + 0.25],
  });
  roundedBox(part, [0.05, 0.014, 0.03], [bx - Math.sin(angle) * 0.002, by + 0.018, z + 0.006], mats.darkMetal, {
    radius: 0.005,
    rot: [0, 0, angle + 0.25],
  });
  // Accent cap
  roundedBox(part, [0.026, 0.006, 0.028], [bx + Math.cos(angle) * 0.012, by + Math.sin(angle) * 0.012, z + 0.019], mats.accent, {
    radius: 0.003,
    rot: [0, 0, angle + 0.25],
    castShadow: false,
  });
  // Fixing bolts
  for (const offset of [-0.023, 0.023]) {
    const px = bx + Math.cos(angle + Math.PI / 2) * offset;
    const py = by + Math.sin(angle + Math.PI / 2) * offset;
    cylinderZ(part, 0.0048, 0.048, [px, py, z + 0.002], mats.alloy, {
      radialSegments: 14,
      castShadow: false,
    });
  }
  // Banjo/hose fitting
  const fittingAngle = angle + Math.PI / 2;
  cylinderZ(part, 0.0062, 0.022, [bx + Math.cos(fittingAngle) * 0.036, by + Math.sin(fittingAngle) * 0.036, z + 0.018], mats.alloy, {
    radialSegments: 14,
    castShadow: false,
  });

  // Short hose stub so the caliper reads as hydraulic
  const fitting = v(
    bx + Math.cos(fittingAngle) * 0.04,
    by + Math.sin(fittingAngle) * 0.04,
    z + 0.012
  );
  curvedTube(
    part,
    [
      fitting,
      fitting.clone().add(v(0.016, 0.024, -0.006)),
      fitting.clone().add(v(0.008, 0.055, -0.02)),
    ],
    0.003,
    mats.rubber,
    { segments: 14, radialSegments: 8, castShadow: false }
  );
}

function buildBrakes(front, rear, mats) {
  addRotor(front, mats, BIKE.FRONT_AXLE);
  addCaliper(front, mats, null, BIKE.FRONT_AXLE, { rotorAngle: 2.25, angle: 0.86 });

  addRotor(rear, mats, BIKE.REAR_AXLE);
  addCaliper(rear, mats, null, BIKE.REAR_AXLE, { rotorAngle: 0.72, angle: -0.94 });
}

/* ------------------------------------------------------------------ */
/* DRIVETRAIN                                                          */
/* ------------------------------------------------------------------ */
function buildCassette(part, mats) {
  // Local to REAR_AXLE; drive side (+Z)
  const cogCount = 11;
  for (let i = 0; i < cogCount; i += 1) {
    const t = i / (cogCount - 1);
    const radius = 0.056 - t * 0.031;
    const z = 0.031 + i * 0.0041;
    const teeth = Math.round(radius * 520);
    const geometry = gearGeometry(radius, 0.012, teeth, 0.0022, 0.0042);
    addMesh(part, geometry, i % 2 === 0 ? mats.steel : mats.darkMetal, {
      pos: [0, 0, z],
      castShadow: false,
    });
    // Spacer ring between cogs
    if (i < cogCount - 1) {
      addMesh(part, new THREE.CylinderGeometry(radius * 0.64, radius * 0.64, 0.002, 26), mats.carbonDeep, {
        pos: [0, 0, z + 0.0021],
        rot: [Math.PI / 2, 0, 0],
        castShadow: false,
      });
    }
  }
  cylinderZ(part, 0.019, 0.008, [0, 0, 0.0765], mats.darkMetal, { radialSegments: 22 });
  cylinderZ(part, 0.0125, 0.007, [0, 0, 0.0805], mats.accent, {
    radialSegments: 20,
    castShadow: false,
  });
}

function buildCrankset(part, mats) {
  // Local to BB centre. Drive side is +Z.
  const bigRing = gearGeometry(0.104, 0.083, 50, 0.0034, 0.0052);
  addMesh(part, bigRing, mats.darkMetal, { pos: [0, 0, 0.046] });
  const smallRing = gearGeometry(0.074, 0.056, 34, 0.0032, 0.0048);
  addMesh(part, smallRing, mats.steel, { pos: [0, 0, 0.039] });

  // Inner chainring carrier
  addMesh(part, new THREE.TorusGeometry(0.085, 0.005, 8, 48), mats.carbonDeep, {
    pos: [0, 0, 0.049],
    castShadow: false,
  });
  // Spider arms
  for (let i = 0; i < 4; i += 1) {
    const angle = (i / 4) * Math.PI * 2 + 0.6;
    const inner = v(Math.cos(angle) * 0.014, Math.sin(angle) * 0.014, 0.052);
    const outer = v(Math.cos(angle) * 0.092, Math.sin(angle) * 0.092, 0.052);
    capsuleBetween(part, inner, outer, 0.0075, mats.carbonDeep, {
      radialSegments: 10,
    });
  }
  // Chainring bolts
  for (let i = 0; i < 4; i += 1) {
    const angle = (i / 4) * Math.PI * 2 + 0.6;
    cylinderZ(part, 0.0055, 0.011, [Math.cos(angle) * 0.088, Math.sin(angle) * 0.088, 0.052], mats.alloy, {
      radialSegments: 14,
      castShadow: false,
    });
  }

  // Crank arms (right down-forward, left up-back)
  const crankLength = 0.1725;
  const rightAngle = -0.7;
  const leftAngle = rightAngle + Math.PI;
  for (const side of [1, -1]) {
    const angle = side > 0 ? rightAngle : leftAngle;
    const z = side * 0.078;
    const start = v(0, 0, z);
    const end = v(Math.cos(angle) * crankLength, Math.sin(angle) * crankLength, z);
    capsuleBetween(part, start, end, 0.0125, mats.carbonDeep, { radialSegments: 14 });
    // Crank bosses
    cylinderZ(part, 0.02, 0.02, [0, 0, z], mats.darkMetal, { radialSegments: 22 });
    cylinderZ(part, 0.0155, 0.022, [end.x, end.y, z], mats.darkMetal, { radialSegments: 20 });
    // Chainring bolt cap on drive side
    if (side > 0) {
      cylinderZ(part, 0.012, 0.008, [0, 0, z + 0.012], mats.accent, {
        radialSegments: 18,
        castShadow: false,
      });
    }

    // Pedal axle and platform
    const pedalX = end.x;
    const pedalY = end.y;
    const axleStart = v(pedalX, pedalY, side * 0.085);
    const axleEnd = v(pedalX, pedalY, side * 0.15);
    tubeBetween(part, axleStart, axleEnd, 0.0052, 0.0052, mats.steel, { radialSegments: 12 });
    const platform = roundedBox(
      part,
      [0.078, 0.014, 0.062],
      [pedalX, pedalY, side * 0.132],
      mats.carbonDeep,
      { radius: 0.006, rot: [0, 0, 0.09 * side] }
    );
    platform.castShadow = true;
    roundedBox(
      part,
      [0.052, 0.004, 0.012],
      [pedalX, pedalY + 0.008, side * 0.132],
      mats.accent,
      { radius: 0.002, castShadow: false, rot: [0, 0, 0.09 * side] }
    );
    roundedBox(
      part,
      [0.068, 0.004, 0.004],
      [pedalX, pedalY + 0.004, side * 0.164],
      mats.steel,
      { radius: 0.0015, castShadow: false }
    );
    roundedBox(
      part,
      [0.068, 0.004, 0.004],
      [pedalX, pedalY + 0.004, side * 0.1],
      mats.steel,
      { radius: 0.0015, castShadow: false }
    );
  }
}

function buildBottomBracket(part, mats) {
  const { BB } = BIKE;
  cylinderZ(part, 0.033, 0.094, BB.toArray(), mats.darkMetal, { radialSegments: 28 });
  for (const side of [-1, 1]) {
    cylinderZ(part, 0.0365, 0.006, [BB.x, BB.y, BB.z + side * 0.037], mats.accent, {
      radialSegments: 28,
      castShadow: false,
    });
    cylinderZ(part, 0.024, 0.012, [BB.x, BB.y, BB.z + side * 0.051], mats.steel, {
      radialSegments: 24,
      castShadow: false,
    });
  }
}

function buildChain(part, mats) {
  const z = 0.046;
  const pts = [
    v(-0.03, 0.386, z), // top run near chainring
    v(-0.16, 0.39, z),
    v(-0.33, 0.392, z),
    v(-0.412, 0.39, z), // cassette top
    v(-0.463, 0.36, z),
    v(-0.474, 0.326, z), // cassette back
    v(-0.452, 0.291, z),
    v(-0.41, 0.283, z), // cassette bottom
    v(-0.365, 0.29, z), // upper jockey top
    v(-0.335, 0.263, z), // upper jockey front
    v(-0.36, 0.236, z), // upper jockey bottom
    v(-0.407, 0.224, z),
    v(-0.451, 0.213, z), // lower jockey back
    v(-0.427, 0.174, z), // lower jockey bottom
    v(-0.3, 0.162, z),
    v(-0.13, 0.168, z),
    v(0.0, 0.174, z), // chainring bottom
    v(0.074, 0.204, z),
    v(0.107, 0.28, z), // chainring front
    v(0.078, 0.356, z),
    v(0.02, 0.386, z),
  ];
  const curve = new THREE.CatmullRomCurve3(pts, true, 'centripetal');
  const length = curve.getLength();
  const spacing = 0.0127;
  const count = Math.round(length / spacing);
  const geometry = new RoundedBoxGeometry(0.0108, 0.0058, 0.0082, 2, 0.0018);
  const material = mats.steel.clone();
  material.color.set(0x6d7986);
  material.roughness = 0.42;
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
    dummy.scale.set(1, i % 2 === 0 ? 1.05 : 0.9, i % 2 === 0 ? 1.1 : 0.86);
    dummy.updateMatrix();
    instanced.setMatrixAt(i, dummy.matrix);
  }
  instanced.instanceMatrix.needsUpdate = true;
  instanced.computeBoundingBox();
  instanced.computeBoundingSphere();
  part.add(instanced);
}

function buildRearDerailleur(part, mats) {
  // Hanger and mounting knuckle at the drive-side dropout
  roundedBox(part, [0.018, 0.06, 0.014], [-0.397, 0.306, 0.076], mats.steel, {
    radius: 0.006,
    rot: [0, 0, 0.28],
  });
  cylinderZ(part, 0.0085, 0.017, [-0.397, 0.318, 0.086], mats.alloy, {
    radialSegments: 16,
  });

  // Servo body / parallelogram
  roundedBox(part, [0.056, 0.068, 0.038], [-0.375, 0.292, 0.082], mats.carbonDeep, {
    radius: 0.014,
    rot: [0, 0, -0.52],
  });
  capsuleBetween(part, v(-0.398, 0.3, 0.07), v(-0.36, 0.275, 0.07), 0.007, mats.darkMetal, {
    radialSegments: 10,
  });
  roundedBox(part, [0.028, 0.009, 0.004], [-0.383, 0.31, 0.102], mats.accent, {
    radius: 0.002,
    rot: [0, 0, -0.52],
    castShadow: false,
  });
  // Charge/status port dot
  cylinderZ(part, 0.0048, 0.006, [-0.36, 0.305, 0.103], mats.accent, {
    radialSegments: 14,
    castShadow: false,
  });

  // Pulley wheels
  const upper = v(-0.365, 0.263, 0.05);
  const lower = v(-0.427, 0.2, 0.05);
  for (const [position, radius, teeth] of [
    [upper, 0.028, 11],
    [lower, 0.0255, 10],
  ]) {
    addMesh(part, gearGeometry(radius, 0, teeth, 0.007, 0.0035), mats.carbonDeep, {
      pos: position.toArray(),
      castShadow: false,
    });
    addMesh(part, new THREE.CylinderGeometry(radius * 0.6, radius * 0.6, 0.0078, 20), mats.steel, {
      pos: position.toArray(),
      rot: [Math.PI / 2, 0, 0],
      castShadow: false,
    });
    cylinderZ(part, 0.007, 0.014, position.toArray(), mats.alloy, {
      radialSegments: 14,
      castShadow: false,
    });
  }

  // Cage plates
  capsuleBetween(part, upper.clone().setZ(0.061), lower.clone().setZ(0.061), 0.011, mats.carbonDeep, {
    radialSegments: 10,
  });
  capsuleBetween(part, upper.clone().setZ(0.03), lower.clone().setZ(0.03), 0.013, mats.carbonDeep, {
    radialSegments: 10,
  });
  capsuleBetween(part, upper.clone().setZ(0.0625), lower.clone().setZ(0.0625), 0.003, mats.accent, {
    radialSegments: 8,
    castShadow: false,
  });
}

function buildFrontDerailleur(part, mats) {
  // Clamp / braze-on bracket near the seat tube
  roundedBox(part, [0.022, 0.042, 0.036], [-0.068, 0.405, 0.018], mats.carbonDeep, {
    radius: 0.007,
    rot: [0, 0, -0.46],
  });
  cylinderZ(part, 0.005, 0.04, [-0.064, 0.402, 0.038], mats.alloy, { radialSegments: 14 });

  // Motor housing
  roundedBox(part, [0.044, 0.05, 0.03], [-0.026, 0.39, 0.058], mats.carbonDeep, {
    radius: 0.009,
    rot: [0, 0, 0.1],
  });
  roundedBox(part, [0.026, 0.007, 0.004], [-0.02, 0.413, 0.075], mats.accent, {
    radius: 0.002,
    castShadow: false,
  });

  // Cage plates: two slim curved rails that would straddle the chain
  roundedBox(part, [0.092, 0.011, 0.0035], [0.002, 0.394, 0.036], mats.steel, {
    radius: 0.0015,
    rot: [0, 0, 0.035],
    castShadow: false,
  });
  roundedBox(part, [0.086, 0.01, 0.0035], [0.004, 0.36, 0.036], mats.steel, {
    radius: 0.0015,
    rot: [0, 0, 0.035],
    castShadow: false,
  });
  roundedBox(part, [0.086, 0.008, 0.003], [0.002, 0.394, 0.052], mats.darkMetal, {
    radius: 0.0015,
    rot: [0, 0, 0.035],
    castShadow: false,
  });
  roundedBox(part, [0.082, 0.008, 0.003], [0.004, 0.36, 0.052], mats.darkMetal, {
    radius: 0.0015,
    rot: [0, 0, 0.035],
    castShadow: false,
  });
}

/* ------------------------------------------------------------------ */
/* COCKPIT                                                             */
/* ------------------------------------------------------------------ */
function buildHandlebar(part, mats) {
  // Steerer spacers and top cap
  const up = BIKE.HT_TOP.clone().sub(BIKE.HT_BOTTOM).normalize();
  cylinder(part, 0.0205, 0.0205, 0.03, mats.darkMetal, {
    pos: v(0.311, 0.875, 0),
    quaternion: new THREE.Quaternion().setFromUnitVectors(Y_AXIS, up),
    radialSegments: 24,
  });
  cylinder(part, 0.0215, 0.0215, 0.004, mats.carbonDeep, {
    pos: BIKE.HT_TOP.clone().addScaledVector(up, 0.017).toArray(),
    quaternion: new THREE.Quaternion().setFromUnitVectors(Y_AXIS, up),
    radialSegments: 24,
  });

  // Stem body, steerer clamp and bar clamp
  capsuleBetween(part, v(0.3, 0.893, 0), v(0.428, 0.878, 0), 0.0168, mats.carbonDeep, {
    radialSegments: 16,
  });
  cylinder(part, 0.0228, 0.0228, 0.04, mats.darkMetal, {
    pos: [0.304, 0.889, 0],
    rot: [0, 0, 0.469],
    radialSegments: 26,
  });
  cylinder(part, 0.0165, 0.0165, 0.008, mats.carbonDeep, {
    pos: [0.292, 0.909, 0],
    rot: [0, 0, 0.469],
    radialSegments: 22,
  });
  cylinder(part, 0.0052, 0.0052, 0.012, mats.accent, {
    pos: [0.288, 0.916, 0],
    rot: [0, 0, 0.469],
    radialSegments: 16,
    castShadow: false,
  });
  cylinderZ(part, 0.0205, 0.044, [0.427, 0.878, 0], mats.darkMetal, { radialSegments: 24 });
  roundedBox(part, [0.052, 0.04, 0.02], [0.432, 0.879, 0.03], mats.carbonDeep, {
    radius: 0.008,
  });

  // Bar centre section
  tubeBetween(part, v(0.43, 0.877, -0.04), v(0.43, 0.877, 0.04), 0.0145, 0.0145, mats.tape, {
    radialSegments: 14,
  });

  for (const side of [-1, 1]) {
    const points = [
      v(0.43, 0.876, 0),
      v(0.433, 0.878, side * 0.075),
      v(0.436, 0.878, side * 0.155),
      v(0.447, 0.876, side * 0.196),
      v(0.482, 0.87, side * 0.21),
      v(0.518, 0.848, side * 0.21),
      v(0.541, 0.795, side * 0.21),
      v(0.536, 0.742, side * 0.21),
      v(0.5, 0.699, side * 0.21),
      v(0.448, 0.685, side * 0.21),
      v(0.398, 0.685, side * 0.21),
    ];
    curvedTube(part, points, 0.0132, mats.tape, {
      segments: 64,
      radialSegments: 12,
    });

    // Finishing band
    cylinderZ(part, 0.0142, 0.018, [0.435, 0.878, side * 0.156], mats.accent, {
      radialSegments: 20,
      castShadow: false,
    });
    // Bar end plug
    tubeBetween(part, v(0.398, 0.685, side * 0.21), v(0.378, 0.686, side * 0.21), 0.0138, 0.0125, mats.accent, {
      radialSegments: 14,
      castShadow: false,
    });
  }
}

function buildShiftLevers(part, mats) {
  for (const side of [-1, 1]) {
    const zHood = side * 0.212;
    const zPaddle = side * 0.197;

    // Hood body rising forward from the bar bend
    capsuleBetween(part, v(0.488, 0.868, zHood), v(0.547, 0.896, zHood), 0.021, mats.tape, {
      radialSegments: 16,
    });
    // Hood nose cap
    addMesh(part, new THREE.SphereGeometry(0.02, 18, 12), mats.carbonDeep, {
      pos: [0.55, 0.898, zHood],
      scale: [1, 0.86, 0.94],
    });
    // Accent seam on the hood
    capsuleBetween(part, v(0.503, 0.888, zHood + side * 0.013), v(0.531, 0.904, zHood + side * 0.008), 0.0028, mats.accent, {
      radialSegments: 8,
      castShadow: false,
    });

    // Brake lever blade
    curvedTube(
      part,
      [
        v(0.54, 0.888, zHood),
        v(0.556, 0.852, zHood),
        v(0.566, 0.804, zHood),
        v(0.557, 0.754, zHood),
        v(0.535, 0.728, zHood),
        v(0.518, 0.726, zHood),
      ],
      0.0058,
      mats.darkMetal,
      { segments: 36, radialSegments: 10 }
    );
    // Lever tip accent
    addMesh(part, new THREE.SphereGeometry(0.0062, 14, 10), mats.accent, {
      pos: [0.52, 0.727, zHood],
      castShadow: false,
    });

    // Shift paddle tucked inboard of the brake blade
    curvedTube(
      part,
      [
        v(0.532, 0.86, zPaddle),
        v(0.544, 0.822, zPaddle),
        v(0.539, 0.788, zPaddle),
        v(0.522, 0.77, zPaddle),
      ],
      0.005,
      mats.carbonDeep,
      { segments: 22, radialSegments: 9, castShadow: false }
    );
  }
}

function buildSeatpost(part, mats) {
  const bottom = BIKE.SEAT_CLUSTER.clone().add(v(-0.004, 0.005, 0));
  const top = v(-0.178, 0.947, 0);
  tubeBetween(part, bottom, top, 0.0158, 0.0146, mats.carbon, {
    flatten: [1.2, 1, 0.8],
    radialSegments: 24,
  });

  // One-piece saddle head / clamp
  roundedBox(part, [0.058, 0.02, 0.038], [-0.178, 0.947, 0], mats.darkMetal, {
    radius: 0.007,
    rot: [0, 0, -0.12],
  });
  cylinderZ(part, 0.006, 0.05, [-0.178, 0.947, 0], mats.alloy, { radialSegments: 14 });
  // Rear accent clip
  capsuleBetween(part, v(-0.186, 0.94, 0.021), v(-0.208, 0.931, 0.021), 0.0045, mats.accent, {
    radialSegments: 8,
    castShadow: false,
  });
  capsuleBetween(part, v(-0.186, 0.94, -0.021), v(-0.208, 0.931, -0.021), 0.0045, mats.accent, {
    radialSegments: 8,
    castShadow: false,
  });
}

function buildSaddle(part, mats) {
  const shape = new THREE.Shape();
  shape.moveTo(0.115, 0.011);
  shape.quadraticCurveTo(0.06, 0.013, 0.02, 0.024);
  shape.quadraticCurveTo(-0.03, 0.035, -0.072, 0.066);
  shape.quadraticCurveTo(-0.118, 0.07, -0.13, 0.03);
  shape.quadraticCurveTo(-0.138, 0.012, -0.14, 0);
  shape.quadraticCurveTo(-0.138, -0.012, -0.13, -0.03);
  shape.quadraticCurveTo(-0.118, -0.07, -0.072, -0.066);
  shape.quadraticCurveTo(-0.03, -0.035, 0.02, -0.024);
  shape.quadraticCurveTo(0.06, -0.013, 0.115, -0.011);
  shape.quadraticCurveTo(0.128, 0, 0.115, 0.011);

  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: 0.022,
    steps: 1,
    curveSegments: 20,
    bevelEnabled: true,
    bevelThickness: 0.0045,
    bevelSize: 0.0045,
    bevelSegments: 3,
  });
  geometry.rotateX(-Math.PI / 2);
  addMesh(part, geometry, mats.saddle, { pos: [-0.188, 0.955, 0] });

  // Relief channel on top
  roundedBox(part, [0.125, 0.002, 0.016], [-0.222, 0.981, 0], mats.carbonDeep, {
    radius: 0.001,
    castShadow: false,
  });
  // Subtle rear bumper
  roundedBox(part, [0.012, 0.018, 0.096], [-0.326, 0.965, 0], mats.carbonDeep, {
    radius: 0.005,
    castShadow: false,
  });

  // Rails
  for (const side of [-1, 1]) {
    curvedTube(
      part,
      [
        v(-0.277, 0.951, side * 0.021),
        v(-0.2, 0.944, side * 0.022),
        v(-0.11, 0.946, side * 0.022),
        v(-0.07, 0.952, side * 0.012),
      ],
      0.0043,
      mats.alloy,
      { segments: 24, radialSegments: 8, castShadow: false }
    );
  }
}

/* ------------------------------------------------------------------ */
/* ASSEMBLY                                                            */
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

  // Label anchors in each group's local space (optional hint for HTML labels).
  parts.frame.userData.labelAnchor = [0.1, 0.53, 0];
  parts.fork.userData.labelAnchor = [0.5, 0.52, 0];
  parts.seatpost.userData.labelAnchor = [-0.165, 0.87, 0];
  parts.saddle.userData.labelAnchor = [-0.23, 0.99, 0];
  parts.handlebar.userData.labelAnchor = [0.41, 0.88, 0.08];
  parts.chain.userData.labelAnchor = [-0.13, 0.27, 0.046];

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

  // Gather selectable meshes after the hierarchy is complete.
  for (const entry of partMap.values()) {
    entry.meshes = [];
    entry.group.traverse((object) => {
      if (object.isMesh) entry.meshes.push(object);
    });
  }

  return { root, parts: partMap, materials: mats };
}
