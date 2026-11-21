import * as THREE from 'three';
import type { ProceduralTextureSet } from './textures';

export type LandmarkId = 'hampi_chariot' | 'jaipur_haveli' | 'coorg_estate';
export type TimeOfDayId = 'dawn' | 'golden' | 'twilight';

export interface CameraPreset {
  id: 'overview' | 'detail' | 'aerial';
  label: string;
  position: [number, number, number];
  target: [number, number, number];
}

export interface LandmarkMeta {
  id: LandmarkId;
  title: string;
  regionLabel: string;
  searchQuery: string;
  subtitle: string;
  presets: CameraPreset[];
}

export const LANDMARKS: LandmarkMeta[] = [
  {
    id: 'hampi_chariot',
    title: 'Hampi Stone Chariot Courtyard',
    regionLabel: 'Vijayanagara · Karnataka',
    searchQuery: 'Hampi',
    subtitle: 'Sculpted granite shrine with Dravidian vimana, spoked monolith wheels & bronze kalasha.',
    presets: [
      { id: 'overview', label: 'Courtyard View', position: [12, 6.2, 13.5], target: [0, 2.3, 0] },
      { id: 'detail', label: 'Wheel & Shikara', position: [5.4, 3.2, 6.2], target: [0, 2.4, 0.2] },
      { id: 'aerial', label: 'Aerial Panorama', position: [16, 13.5, -14], target: [0, 1.5, 0] },
    ],
  },
  {
    id: 'jaipur_haveli',
    title: 'Jaipur Jharokha & Stepwell Pavilion',
    regionLabel: 'Amer & Pink City · Rajasthan',
    searchQuery: 'Jaipur',
    subtitle: 'Carved Bansi Paharpur sandstone arches, fluted chhatri domes & sunken reflecting baori.',
    presets: [
      { id: 'overview', label: 'Baori Reflection', position: [12.5, 6.5, 14.5], target: [0, 2.8, -0.5] },
      { id: 'detail', label: 'Jharokha Balcony', position: [5.2, 4.3, 6.8], target: [0, 3.5, -1.6] },
      { id: 'aerial', label: 'Palace Terrace', position: [-14.5, 12.5, 14], target: [0, 2.2, 0] },
    ],
  },
  {
    id: 'coorg_estate',
    title: 'Kodava Heritage Estate Manor',
    regionLabel: 'Western Ghats · Coorg',
    searchQuery: 'Coorg',
    subtitle: 'Double-tiered Mangalore tile roof, turned teak pillars, brass nilavilakku & misty coffee hills.',
    presets: [
      { id: 'overview', label: 'Veranda Approach', position: [13, 5.8, 13.5], target: [0, 2.1, 0] },
      { id: 'detail', label: 'Teak & Brass Lamp', position: [4.8, 2.6, 5.8], target: [0, 1.8, 1.8] },
      { id: 'aerial', label: 'Ghats Ridge', position: [16.5, 12.2, -13], target: [0, 1.5, 0] },
    ],
  },
];

export interface BuiltLandmarkScene {
  root: THREE.Group;
  ambientLightTargets: THREE.PointLight[];
  animatedNodes: {
    wheels?: THREE.Object3D[];
    mistGroup?: THREE.Object3D;
    waterMesh?: THREE.Mesh;
  };
  groundHeightAt: (x: number, z: number) => number;
}

const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _pos = new THREE.Vector3();
const _scale = new THREE.Vector3();
const _euler = new THREE.Euler();
const _color = new THREE.Color();

function createContactShadow(textures: ProceduralTextureSet, radiusX: number, radiusZ: number): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(radiusX * 2, radiusZ * 2);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    map: textures.contactShadow,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.018;
  return mesh;
}

function addTerrainAndTrees(
  root: THREE.Group,
  textures: ProceduralTextureSet,
  groundFn: (x: number, z: number) => number,
  style: 'arid_granite' | 'rajput_courtyard' | 'lush_ghats'
) {
  const terrainGeo = new THREE.PlaneGeometry(88, 88, 64, 64);
  terrainGeo.rotateX(-Math.PI / 2);
  const posAttr = terrainGeo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(posAttr.count * 3);

  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const y = groundFn(x, z);
    posAttr.setY(i, y);

    const dist = Math.hypot(x, z);
    if (style === 'arid_granite') {
      _color.set(dist < 11 ? '#9b8d7a' : y > 1.2 ? '#786c5c' : '#8a8267');
    } else if (style === 'rajput_courtyard') {
      _color.set(dist < 12 ? '#b49e88' : '#a8876d');
    } else {
      _color.set(dist < 9.5 ? '#6d6253' : y > 1.0 ? '#2f5a38' : '#3a6941');
    }
    colors[i * 3] = _color.r;
    colors[i * 3 + 1] = _color.g;
    colors[i * 3 + 2] = _color.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();

  const terrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.92,
    metalness: 0.02,
    map: style === 'lush_ghats' ? undefined : textures.courtyardStoneColor,
  });
  const terrain = new THREE.Mesh(terrainGeo, terrainMat);
  terrain.receiveShadow = true;
  root.add(terrain);

  // Instanced perimeter boulders or foliage (> 24 instances with bounding sphere recomputed)
  if (style === 'arid_granite') {
    const boulderGeo = new THREE.DodecahedronGeometry(1, 1);
    const boulderMat = new THREE.MeshStandardMaterial({
      map: textures.graniteColor,
      roughnessMap: textures.graniteRoughness,
      roughness: 0.88,
      metalness: 0.04,
    });
    const count = 34;
    const boulders = new THREE.InstancedMesh(boulderGeo, boulderMat, count);
    boulders.castShadow = true;
    boulders.receiveShadow = true;

    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + (i % 3) * 0.14;
      const radius = 14 + (i % 5) * 4.2;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;
      const s = 0.9 + (i % 4) * 0.55;
      const gy = groundFn(x, z);
      _pos.set(x, gy + s * 0.42, z);
      _euler.set((i % 3) * 0.3, angle, (i % 2) * 0.25);
      _quat.setFromEuler(_euler);
      _scale.set(s * 1.25, s * 0.82, s);
      _mat4.compose(_pos, _quat, _scale);
      boulders.setMatrixAt(i, _mat4);
    }
    boulders.instanceMatrix.needsUpdate = true;
    boulders.computeBoundingSphere();
    root.add(boulders);
  } else if (style === 'lush_ghats') {
    const count = 42;
    const trunkGeo = new THREE.CylinderGeometry(0.11, 0.18, 2.2, 7);
    const trunkMat = new THREE.MeshStandardMaterial({ color: '#5c432d', roughness: 0.9, metalness: 0.02 });
    const canopyGeo = new THREE.ConeGeometry(1.15, 2.3, 8);
    const canopyMat = new THREE.MeshStandardMaterial({ color: '#275736', roughness: 0.82, metalness: 0.02 });

    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, count);
    const canopies = new THREE.InstancedMesh(canopyGeo, canopyMat, count);
    trunks.castShadow = true;
    canopies.castShadow = true;
    canopies.receiveShadow = true;

    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + (i % 4) * 0.12;
      const radius = 11.5 + (i % 6) * 3.6;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;
      const gy = groundFn(x, z);
      const s = 0.85 + (i % 5) * 0.22;

      _pos.set(x, gy + 1.1 * s, z);
      _euler.set(0, angle, 0);
      _quat.setFromEuler(_euler);
      _scale.set(s, s, s);
      _mat4.compose(_pos, _quat, _scale);
      trunks.setMatrixAt(i, _mat4);

      _pos.set(x, gy + 2.55 * s, z);
      _scale.set(s * 1.15, s * 1.1, s * 1.15);
      _mat4.compose(_pos, _quat, _scale);
      canopies.setMatrixAt(i, _mat4);
    }
    trunks.instanceMatrix.needsUpdate = true;
    canopies.instanceMatrix.needsUpdate = true;
    trunks.computeBoundingSphere();
    canopies.computeBoundingSphere();
    root.add(trunks, canopies);
  } else {
    // Rajput stone courtyard bollards & terracotta planters
    const count = 24;
    const potGeo = new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.01, 0),
        new THREE.Vector2(0.28, 0),
        new THREE.Vector2(0.36, 0.35),
        new THREE.Vector2(0.3, 0.56),
        new THREE.Vector2(0.35, 0.62),
      ],
      14
    );
    const potMat = new THREE.MeshStandardMaterial({ color: '#a8513b', roughness: 0.78, metalness: 0.04 });
    const bushGeo = new THREE.IcosahedronGeometry(0.36, 1);
    const bushMat = new THREE.MeshStandardMaterial({ color: '#396b3d', roughness: 0.85, metalness: 0.02 });

    const pots = new THREE.InstancedMesh(potGeo, potMat, count);
    const bushes = new THREE.InstancedMesh(bushGeo, bushMat, count);
    pots.castShadow = true;
    bushes.castShadow = true;

    for (let i = 0; i < count; i++) {
      const side = i < 12 ? -1 : 1;
      const idx = i % 12;
      const x = side * (6.2 + (idx % 2) * 3.4);
      const z = -6.5 + Math.floor(idx / 2) * 2.6;
      const gy = groundFn(x, z);

      _pos.set(x, gy, z);
      _quat.identity();
      _scale.set(1, 1, 1);
      _mat4.compose(_pos, _quat, _scale);
      pots.setMatrixAt(i, _mat4);

      _pos.set(x, gy + 0.72, z);
      _scale.set(1.05, 0.9, 1.05);
      _mat4.compose(_pos, _quat, _scale);
      bushes.setMatrixAt(i, _mat4);
    }
    pots.instanceMatrix.needsUpdate = true;
    bushes.instanceMatrix.needsUpdate = true;
    pots.computeBoundingSphere();
    bushes.computeBoundingSphere();
    root.add(pots, bushes);
  }
}

function buildHampiChariot(textures: ProceduralTextureSet): BuiltLandmarkScene {
  const root = new THREE.Group();
  const ambientLightTargets: THREE.PointLight[] = [];
  const groundHeightAt = (x: number, z: number) => {
    const r = Math.hypot(x, z);
    if (r < 11) return 0;
    return Math.sin(x * 0.14) * Math.cos(z * 0.14) * Math.min(2.6, (r - 11) * 0.14);
  };

  addTerrainAndTrees(root, textures, groundHeightAt, 'arid_granite');

  const graniteMat = new THREE.MeshStandardMaterial({
    map: textures.graniteColor,
    roughnessMap: textures.graniteRoughness,
    roughness: 0.86,
    metalness: 0.05,
  });
  const carvedStoneMat = new THREE.MeshStandardMaterial({
    color: '#9e8b74',
    map: textures.graniteColor,
    roughness: 0.76,
    metalness: 0.08,
  });
  const darkSanctumMat = new THREE.MeshStandardMaterial({
    color: '#2c241d',
    roughness: 0.92,
    metalness: 0.04,
  });
  const bronzeFinialMat = new THREE.MeshStandardMaterial({
    color: '#c89b4b',
    roughness: 0.24,
    metalness: 0.88,
  });

  const chariotGroup = new THREE.Group();
  root.add(createContactShadow(textures, 5.2, 6.2));

  // 1. Stepped Base Plinth (Adhishthana)
  const plinthShape = new THREE.Shape();
  plinthShape.moveTo(-2.35, -2.85);
  plinthShape.lineTo(2.35, -2.85);
  plinthShape.lineTo(2.35, 2.85);
  plinthShape.lineTo(-2.35, 2.85);
  plinthShape.closePath();

  const plinthGeo = new THREE.ExtrudeGeometry(plinthShape, {
    depth: 0.7,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.08,
    bevelSegments: 2,
  });
  plinthGeo.rotateX(-Math.PI / 2);
  const plinth = new THREE.Mesh(plinthGeo, graniteMat);
  plinth.position.y = 0.55;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  chariotGroup.add(plinth);

  // Lower stone axle beam
  const lowerCarriage = new THREE.Mesh(new THREE.BoxGeometry(4.1, 0.55, 5.2), carvedStoneMat);
  lowerCarriage.position.y = 0.42;
  lowerCarriage.castShadow = true;
  lowerCarriage.receiveShadow = true;
  chariotGroup.add(lowerCarriage);

  // 2. Sanctum Body with Carved Cornice & Recessed Doorway
  const body = new THREE.Mesh(new THREE.BoxGeometry(3.8, 2.15, 4.3), graniteMat);
  body.position.set(0, 2.35, -0.15);
  body.castShadow = true;
  body.receiveShadow = true;
  chariotGroup.add(body);

  const sanctumVoid = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.55, 0.35), darkSanctumMat);
  sanctumVoid.position.set(0, 2.08, 1.92);
  chariotGroup.add(sanctumVoid);

  // 4 Corner Pilasters
  const pilasterGeo = new THREE.CylinderGeometry(0.16, 0.19, 2.25, 10);
  const pilasterCoords: [number, number][] = [
    [-1.92, 1.98],
    [1.92, 1.98],
    [-1.92, -2.28],
    [1.92, -2.28],
    [-0.78, 2.08],
    [0.78, 2.08],
  ];
  for (const [px, pz] of pilasterCoords) {
    const pil = new THREE.Mesh(pilasterGeo, carvedStoneMat);
    pil.position.set(px, 2.35, pz);
    pil.castShadow = true;
    chariotGroup.add(pil);
  }

  // Overhanging Stone Cornice (Kapota)
  const cornice = new THREE.Mesh(new THREE.BoxGeometry(4.55, 0.28, 5.0), carvedStoneMat);
  cornice.position.set(0, 3.5, -0.15);
  cornice.castShadow = true;
  chariotGroup.add(cornice);

  // 3. Stepped Dravidian Vimana Shikara + Turned Bronze Kalasha Finial
  const tierSizes: [number, number, number, number][] = [
    [3.5, 0.58, 3.9, 3.92],
    [2.85, 0.55, 3.15, 4.46],
    [2.15, 0.52, 2.35, 4.98],
    [1.45, 0.45, 1.55, 5.44],
  ];
  for (const [w, h, d, py] of tierSizes) {
    const tier = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), graniteMat);
    tier.position.set(0, py, -0.15);
    tier.castShadow = true;
    tier.receiveShadow = true;
    chariotGroup.add(tier);
  }

  // Octagonal Griva & Shikhara Dome (LatheGeometry)
  const domePoints = [
    new THREE.Vector2(0.01, 0),
    new THREE.Vector2(0.75, 0.06),
    new THREE.Vector2(0.88, 0.35),
    new THREE.Vector2(0.72, 0.68),
    new THREE.Vector2(0.28, 0.92),
    new THREE.Vector2(0.01, 0.98),
  ];
  const domeGeo = new THREE.LatheGeometry(domePoints, 16);
  const dome = new THREE.Mesh(domeGeo, carvedStoneMat);
  dome.position.set(0, 5.66, -0.15);
  dome.castShadow = true;
  chariotGroup.add(dome);

  const kalashaPoints = [
    new THREE.Vector2(0.01, 0),
    new THREE.Vector2(0.2, 0.08),
    new THREE.Vector2(0.12, 0.22),
    new THREE.Vector2(0.22, 0.36),
    new THREE.Vector2(0.08, 0.54),
    new THREE.Vector2(0.02, 0.72),
    new THREE.Vector2(0, 0.8),
  ];
  const kalasha = new THREE.Mesh(new THREE.LatheGeometry(kalashaPoints, 18), bronzeFinialMat);
  kalasha.position.set(0, 6.62, -0.15);
  kalasha.castShadow = true;
  chariotGroup.add(kalasha);

  // 4. Four Spoked Stone Monolith Wheels
  const wheelNodes: THREE.Object3D[] = [];
  const wheelPositions: [number, number][] = [
    [-2.42, 1.55],
    [2.42, 1.55],
    [-2.42, -1.55],
    [2.42, -1.55],
  ];
  const rimGeo = new THREE.TorusGeometry(0.84, 0.13, 12, 28);
  const hubGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.36, 14);
  const spokeGeo = new THREE.CylinderGeometry(0.045, 0.055, 1.58, 6);

  for (const [wx, wz] of wheelPositions) {
    const wheel = new THREE.Group();
    wheel.position.set(wx, 0.97, wz);

    const rim = new THREE.Mesh(rimGeo, carvedStoneMat);
    rim.rotation.y = Math.PI / 2;
    rim.castShadow = true;
    wheel.add(rim);

    const hub = new THREE.Mesh(hubGeo, graniteMat);
    hub.rotation.z = Math.PI / 2;
    hub.castShadow = true;
    wheel.add(hub);

    for (let s = 0; s < 6; s++) {
      const spoke = new THREE.Mesh(spokeGeo, carvedStoneMat);
      spoke.rotation.x = (s * Math.PI) / 6;
      spoke.castShadow = true;
      wheel.add(spoke);
    }

    wheelNodes.push(wheel);
    chariotGroup.add(wheel);
  }

  // 5. Twin Sculpted Stone Elephants at Entrance
  for (const side of [-1, 1]) {
    const elephant = new THREE.Group();
    elephant.position.set(side * 1.15, 0, 3.35);

    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.85, 1.25), graniteMat);
    torso.position.y = 0.72;
    torso.castShadow = true;
    elephant.add(torso);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 10), graniteMat);
    head.position.set(0, 1.02, 0.62);
    head.castShadow = true;
    elephant.add(head);

    const trunkCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.92, 0.95),
      new THREE.Vector3(0, 0.58, 1.18),
      new THREE.Vector3(0, 0.28, 1.02),
      new THREE.Vector3(0, 0.22, 1.15),
    ]);
    const trunk = new THREE.Mesh(new THREE.TubeGeometry(trunkCurve, 12, 0.09, 8, false), graniteMat);
    trunk.castShadow = true;
    elephant.add(trunk);

    for (const lx of [-0.26, 0.26]) {
      for (const lz of [-0.36, 0.36]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.5, 8), graniteMat);
        leg.position.set(lx, 0.25, lz);
        leg.castShadow = true;
        elephant.add(leg);
      }
    }
    chariotGroup.add(elephant);
  }

  // 6. Stepped Entrance Stairs + Warm Temple Diyas
  for (let i = 0; i < 3; i++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.2, 0.45), graniteMat);
    step.position.set(0, 0.1 + i * 0.2, 2.85 - i * 0.34);
    step.castShadow = true;
    step.receiveShadow = true;
    chariotGroup.add(step);
  }

  const diyaPoint = new THREE.PointLight('#ff9d42', 2.4, 9, 1.5);
  diyaPoint.position.set(0, 2.35, 2.35);
  chariotGroup.add(diyaPoint);
  ambientLightTargets.push(diyaPoint);

  root.add(chariotGroup);

  return {
    root,
    ambientLightTargets,
    animatedNodes: { wheels: wheelNodes },
    groundHeightAt,
  };
}

function buildJaipurHaveli(textures: ProceduralTextureSet): BuiltLandmarkScene {
  const root = new THREE.Group();
  const ambientLightTargets: THREE.PointLight[] = [];
  const groundHeightAt = (x: number, z: number) => {
    const r = Math.hypot(x, z);
    return r < 14 ? 0 : Math.sin(x * 0.11) * Math.cos(z * 0.11) * Math.min(1.6, (r - 14) * 0.1);
  };

  addTerrainAndTrees(root, textures, groundHeightAt, 'rajput_courtyard');
  root.add(createContactShadow(textures, 6.8, 5.2));

  const sandstoneMat = new THREE.MeshStandardMaterial({
    map: textures.sandstoneColor,
    roughnessMap: textures.sandstoneRoughness,
    roughness: 0.78,
    metalness: 0.04,
  });
  const trimStoneMat = new THREE.MeshStandardMaterial({
    color: '#e6b8a2',
    roughness: 0.62,
    metalness: 0.05,
  });
  const jaliMat = new THREE.MeshStandardMaterial({
    map: textures.jaliColor,
    alphaMap: textures.jaliAlpha,
    transparent: true,
    alphaTest: 0.35,
    side: THREE.DoubleSide,
    roughness: 0.72,
  });
  const goldFinialMat = new THREE.MeshStandardMaterial({
    color: '#dfb256',
    roughness: 0.2,
    metalness: 0.92,
  });
  const waterMat = new THREE.MeshPhysicalMaterial({
    color: '#195a63',
    roughness: 0.08,
    metalness: 0.12,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
  });

  const pavilion = new THREE.Group();

  // 1. Raised Haveli Plinth
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(10.8, 0.7, 5.4), sandstoneMat);
  plinth.position.set(0, 0.35, -2.2);
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  pavilion.add(plinth);

  // 2. Main Sandstone Facade with Cusped Rajput Arches (ExtrudeGeometry)
  const archWallShape = new THREE.Shape();
  archWallShape.moveTo(-5.1, 0);
  archWallShape.lineTo(5.1, 0);
  archWallShape.lineTo(5.1, 3.8);
  archWallShape.lineTo(-5.1, 3.8);
  archWallShape.closePath();

  for (const cx of [-3.1, 0, 3.1]) {
    const archHole = new THREE.Path();
    archHole.moveTo(cx - 0.85, 0);
    archHole.lineTo(cx - 0.85, 1.85);
    archHole.quadraticCurveTo(cx - 0.85, 2.75, cx, 2.95);
    archHole.quadraticCurveTo(cx + 0.85, 2.75, cx + 0.85, 1.85);
    archHole.lineTo(cx + 0.85, 0);
    archHole.closePath();
    archWallShape.holes.push(archHole);
  }

  const facadeGeo = new THREE.ExtrudeGeometry(archWallShape, {
    depth: 0.55,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.05,
    bevelSegments: 2,
  });
  const facade = new THREE.Mesh(facadeGeo, sandstoneMat);
  facade.position.set(0, 0.7, -0.45);
  facade.castShadow = true;
  facade.receiveShadow = true;
  pavilion.add(facade);

  // Inner colonnade hall behind arches
  const rearWall = new THREE.Mesh(new THREE.BoxGeometry(10.2, 3.8, 3.6), sandstoneMat);
  rearWall.position.set(0, 2.6, -2.7);
  rearWall.castShadow = true;
  rearWall.receiveShadow = true;
  pavilion.add(rearWall);

  // Sloped Chhajja Eave
  const chhajja = new THREE.Mesh(new THREE.BoxGeometry(11.1, 0.16, 1.15), trimStoneMat);
  chhajja.position.set(0, 4.46, 0.2);
  chhajja.rotation.x = 0.24;
  chhajja.castShadow = true;
  pavilion.add(chhajja);

  // 3. Three Rooftop Fluted Chhatri Pavilions + Gilded Finials
  const domeProfile = [
    new THREE.Vector2(0.01, 0),
    new THREE.Vector2(0.95, 0.08),
    new THREE.Vector2(1.06, 0.45),
    new THREE.Vector2(0.84, 0.9),
    new THREE.Vector2(0.32, 1.24),
    new THREE.Vector2(0.01, 1.34),
  ];
  const chhatriDomeGeo = new THREE.LatheGeometry(domeProfile, 20);
  const finialGeo = new THREE.ConeGeometry(0.09, 0.5, 10);

  for (const [cx, scale] of [
    [-3.3, 0.88],
    [0, 1.18],
    [3.3, 0.88],
  ] as [number, number][]) {
    const chhatri = new THREE.Group();
    chhatri.position.set(cx, 4.55, -1.7);
    chhatri.scale.setScalar(scale);

    for (const px of [-0.65, 0.65]) {
      for (const pz of [-0.65, 0.65]) {
        const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 1.35, 10), trimStoneMat);
        pillar.position.set(px, 0.68, pz);
        pillar.castShadow = true;
        chhatri.add(pillar);
      }
    }

    const eave = new THREE.Mesh(new THREE.CylinderGeometry(1.12, 1.28, 0.18, 8), trimStoneMat);
    eave.position.y = 1.4;
    eave.castShadow = true;
    chhatri.add(eave);

    const dome = new THREE.Mesh(chhatriDomeGeo, trimStoneMat);
    dome.position.y = 1.48;
    dome.castShadow = true;
    chhatri.add(dome);

    const finial = new THREE.Mesh(finialGeo, goldFinialMat);
    finial.position.y = 3.04;
    chhatri.add(finial);

    pavilion.add(chhatri);
  }

  // 4. Projecting Jharokha Balcony with Carved Jali Screens
  const jharokha = new THREE.Group();
  jharokha.position.set(0, 2.75, 0.55);
  const jBase = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.25, 0.9), trimStoneMat);
  jBase.castShadow = true;
  jharokha.add(jBase);

  const jScreenFront = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.15), jaliMat);
  jScreenFront.position.set(0, 0.72, 0.42);
  jharokha.add(jScreenFront);

  for (const sx of [-0.85, 0.85]) {
    const sideJali = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 1.15), jaliMat);
    sideJali.position.set(sx, 0.72, 0);
    sideJali.rotation.y = Math.PI / 2;
    jharokha.add(sideJali);
  }

  const jCanopy = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 1.25, 0.55, 4), sandstoneMat);
  jCanopy.rotation.y = Math.PI / 4;
  jCanopy.position.set(0, 1.52, 0.05);
  jCanopy.castShadow = true;
  jharokha.add(jCanopy);
  pavilion.add(jharokha);

  // 5. Stepped Reflecting Baori Water Pool in Front Courtyard
  const poolRim = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.22, 4.4), trimStoneMat);
  poolRim.position.set(0, 0.11, 3.6);
  poolRim.receiveShadow = true;
  pavilion.add(poolRim);

  const waterMesh = new THREE.Mesh(new THREE.PlaneGeometry(6.8, 3.6), waterMat);
  waterMesh.rotation.x = -Math.PI / 2;
  waterMesh.position.set(0, 0.23, 3.6);
  waterMesh.receiveShadow = true;
  pavilion.add(waterMesh);

  const lanternGlow = new THREE.PointLight('#ffaa55', 2.8, 12, 1.5);
  lanternGlow.position.set(0, 2.8, 0.4);
  pavilion.add(lanternGlow);
  ambientLightTargets.push(lanternGlow);

  root.add(pavilion);

  return {
    root,
    ambientLightTargets,
    animatedNodes: { waterMesh },
    groundHeightAt,
  };
}

function buildCoorgEstate(textures: ProceduralTextureSet): BuiltLandmarkScene {
  const root = new THREE.Group();
  const ambientLightTargets: THREE.PointLight[] = [];
  const groundHeightAt = (x: number, z: number) => {
    const r = Math.hypot(x, z);
    if (r < 9.5) return 0;
    const hill = Math.sin(x * 0.12) * Math.cos(z * 0.1) * 1.4 + Math.min(3.5, (r - 9.5) * 0.15);
    return Math.max(0, hill);
  };

  addTerrainAndTrees(root, textures, groundHeightAt, 'lush_ghats');
  root.add(createContactShadow(textures, 6.2, 5.4));

  const lateriteMat = new THREE.MeshStandardMaterial({
    map: textures.sandstoneColor,
    color: '#9b5a44',
    roughness: 0.88,
    metalness: 0.04,
  });
  const whiteLimeMat = new THREE.MeshStandardMaterial({
    color: '#f0e7d8',
    roughness: 0.78,
    metalness: 0.02,
  });
  const teakWoodMat = new THREE.MeshStandardMaterial({
    color: '#5a351e',
    roughness: 0.56,
    metalness: 0.06,
  });
  const tileMat = new THREE.MeshStandardMaterial({
    map: textures.terracottaColor,
    roughness: 0.68,
    metalness: 0.05,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: '#d8a63c',
    roughness: 0.2,
    metalness: 0.9,
  });

  const manor = new THREE.Group();

  // 1. Elevated Laterite Plinth & Front Steps
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.65, 7.6), lateriteMat);
  plinth.position.set(0, 0.325, 0);
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  manor.add(plinth);

  for (let i = 0; i < 3; i++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.18, 0.42), lateriteMat);
    step.position.set(0, 0.09 + i * 0.18, 4.35 - i * 0.36);
    step.castShadow = true;
    step.receiveShadow = true;
    manor.add(step);
  }

  // 2. Lime-Plastered Living Quarters
  const walls = new THREE.Mesh(new THREE.BoxGeometry(7.2, 2.75, 4.8), whiteLimeMat);
  walls.position.set(0, 2.02, -0.8);
  walls.castShadow = true;
  walls.receiveShadow = true;
  manor.add(walls);

  const mainDoor = new THREE.Mesh(new THREE.BoxGeometry(1.3, 2.05, 0.16), teakWoodMat);
  mainDoor.position.set(0, 1.68, 1.62);
  manor.add(mainDoor);

  for (const wx of [-2.2, 2.2]) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.0, 0.16), teakWoodMat);
    win.position.set(wx, 1.98, 1.62);
    manor.add(win);
  }

  // 3. Turned Rosewood/Teak Veranda Pillars (LatheGeometry)
  const pillarPts = [
    new THREE.Vector2(0.01, 0),
    new THREE.Vector2(0.22, 0.05),
    new THREE.Vector2(0.18, 0.4),
    new THREE.Vector2(0.11, 0.55),
    new THREE.Vector2(0.13, 1.4),
    new THREE.Vector2(0.1, 2.35),
    new THREE.Vector2(0.2, 2.55),
    new THREE.Vector2(0.24, 2.7),
  ];
  const pillarGeo = new THREE.LatheGeometry(pillarPts, 14);
  for (const px of [-4.1, -1.5, 1.5, 4.1]) {
    const pil = new THREE.Mesh(pillarGeo, teakWoodMat);
    pil.position.set(px, 0.65, 3.25);
    pil.castShadow = true;
    manor.add(pil);
  }

  // 4. Double-Tiered Mangalore Terracotta Hip Roofs
  const lowerRoof = new THREE.Mesh(new THREE.ConeGeometry(7.2, 1.95, 4), tileMat);
  lowerRoof.rotation.y = Math.PI / 4;
  lowerRoof.scale.set(1.12, 1, 0.92);
  lowerRoof.position.set(0, 4.15, 0.25);
  lowerRoof.castShadow = true;
  lowerRoof.receiveShadow = true;
  manor.add(lowerRoof);

  const clerestory = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.85, 3.2), teakWoodMat);
  clerestory.position.set(0, 4.85, -0.35);
  clerestory.castShadow = true;
  manor.add(clerestory);

  const upperRoof = new THREE.Mesh(new THREE.ConeGeometry(3.8, 1.5, 4), tileMat);
  upperRoof.rotation.y = Math.PI / 4;
  upperRoof.scale.set(1.12, 1, 0.88);
  upperRoof.position.set(0, 5.88, -0.35);
  upperRoof.castShadow = true;
  manor.add(upperRoof);

  // Brass Ridge Kalashas
  for (const kx of [-0.7, 0.7]) {
    const kal = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.42, 10), brassMat);
    kal.position.set(kx, 6.68, -0.35);
    manor.add(kal);
  }

  // 5. Traditional Brass Nilavilakku Standing Lamp on Veranda
  const lampPts = [
    new THREE.Vector2(0.01, 0),
    new THREE.Vector2(0.28, 0.05),
    new THREE.Vector2(0.08, 0.25),
    new THREE.Vector2(0.05, 0.95),
    new THREE.Vector2(0.22, 1.12),
    new THREE.Vector2(0.06, 1.18),
    new THREE.Vector2(0.02, 1.38),
  ];
  const brassLamp = new THREE.Mesh(new THREE.LatheGeometry(lampPts, 16), brassMat);
  brassLamp.position.set(2.35, 0.65, 2.65);
  brassLamp.castShadow = true;
  manor.add(brassLamp);

  const lampGlow = new THREE.PointLight('#ffb14d', 2.5, 10, 1.5);
  lampGlow.position.set(2.35, 2.05, 2.65);
  manor.add(lampGlow);
  ambientLightTargets.push(lampGlow);

  // 6. Subtle Floating Western Ghats Valley Mist Group
  const mistGroup = new THREE.Group();
  const mistGeo = new THREE.SphereGeometry(2.6, 12, 8);
  const mistMat = new THREE.MeshBasicMaterial({
    color: '#dce8e1',
    transparent: true,
    opacity: 0.14,
    depthWrite: false,
  });
  for (let i = 0; i < 8; i++) {
    const puff = new THREE.Mesh(mistGeo, mistMat);
    const angle = (i / 8) * Math.PI * 2;
    puff.position.set(Math.cos(angle) * 14, 1.1 + (i % 3) * 0.45, Math.sin(angle) * 14);
    puff.scale.set(2.4, 0.36, 1.7);
    mistGroup.add(puff);
  }
  root.add(mistGroup);
  root.add(manor);

  return {
    root,
    ambientLightTargets,
    animatedNodes: { mistGroup },
    groundHeightAt,
  };
}

export function buildLandmarkScene(id: LandmarkId, textures: ProceduralTextureSet): BuiltLandmarkScene {
  switch (id) {
    case 'hampi_chariot':
      return buildHampiChariot(textures);
    case 'jaipur_haveli':
      return buildJaipurHaveli(textures);
    case 'coorg_estate':
      return buildCoorgEstate(textures);
  }
}
