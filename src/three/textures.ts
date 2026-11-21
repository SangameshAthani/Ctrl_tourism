import * as THREE from 'three';

function seededRandom(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export interface ProceduralTextureSet {
  graniteColor: THREE.CanvasTexture;
  graniteRoughness: THREE.CanvasTexture;
  sandstoneColor: THREE.CanvasTexture;
  sandstoneRoughness: THREE.CanvasTexture;
  terracottaColor: THREE.CanvasTexture;
  courtyardStoneColor: THREE.CanvasTexture;
  jaliColor: THREE.CanvasTexture;
  jaliAlpha: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  dispose: () => void;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  const anisotropy = Math.min(8, Math.max(1, maxAnisotropy || 1));

  // 1. Weathered Granite (Hampi)
  const graniteColor = buildStoneTexture(512, '#8b7b6b', '#6d5e50', '#a99783', 101, true);
  graniteColor.colorSpace = THREE.SRGBColorSpace;
  graniteColor.wrapS = graniteColor.wrapT = THREE.RepeatWrapping;
  graniteColor.repeat.set(2, 2);
  graniteColor.anisotropy = anisotropy;

  const graniteRoughness = buildRoughnessNoiseTexture(256, 175, 240, 102);
  graniteRoughness.wrapS = graniteRoughness.wrapT = THREE.RepeatWrapping;
  graniteRoughness.repeat.set(2, 2);

  // 2. Jaipur Pink-Red Sandstone
  const sandstoneColor = buildStoneTexture(512, '#c8735b', '#a85742', '#df947d', 202, true);
  sandstoneColor.colorSpace = THREE.SRGBColorSpace;
  sandstoneColor.wrapS = sandstoneColor.wrapT = THREE.RepeatWrapping;
  sandstoneColor.repeat.set(2, 2);
  sandstoneColor.anisotropy = anisotropy;

  const sandstoneRoughness = buildRoughnessNoiseTexture(256, 155, 225, 203);
  sandstoneRoughness.wrapS = sandstoneRoughness.wrapT = THREE.RepeatWrapping;
  sandstoneRoughness.repeat.set(2, 2);

  // 3. Mangalore Terracotta Roof Tiles
  const terracottaColor = buildTileTexture(512, '#9e4630', '#7c3221', 303);
  terracottaColor.colorSpace = THREE.SRGBColorSpace;
  terracottaColor.wrapS = terracottaColor.wrapT = THREE.RepeatWrapping;
  terracottaColor.repeat.set(4, 3);
  terracottaColor.anisotropy = anisotropy;

  // 4. Courtyard Paving Stone
  const courtyardStoneColor = buildPavingTexture(512, '#9e9180', '#7e7162', 404);
  courtyardStoneColor.colorSpace = THREE.SRGBColorSpace;
  courtyardStoneColor.wrapS = courtyardStoneColor.wrapT = THREE.RepeatWrapping;
  courtyardStoneColor.repeat.set(8, 8);
  courtyardStoneColor.anisotropy = anisotropy;

  // 5. Carved Jali Filigree Screen
  const { colorTex: jaliColor, alphaTex: jaliAlpha } = buildJaliTextures(256, '#d9a48f');
  jaliColor.colorSpace = THREE.SRGBColorSpace;
  jaliColor.anisotropy = anisotropy;

  // 6. Soft Radial Contact Shadow
  const contactShadow = buildContactShadowTexture(256);

  return {
    graniteColor,
    graniteRoughness,
    sandstoneColor,
    sandstoneRoughness,
    terracottaColor,
    courtyardStoneColor,
    jaliColor,
    jaliAlpha,
    contactShadow,
    dispose: () => {
      graniteColor.dispose();
      graniteRoughness.dispose();
      sandstoneColor.dispose();
      sandstoneRoughness.dispose();
      terracottaColor.dispose();
      courtyardStoneColor.dispose();
      jaliColor.dispose();
      jaliAlpha.dispose();
      contactShadow.dispose();
    },
  };
}

function buildStoneTexture(
  size: number,
  baseHex: string,
  darkHex: string,
  lightHex: string,
  seed: number,
  coursedBlocks: boolean
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = seededRandom(seed);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  if (coursedBlocks) {
    const rows = 8;
    const rowH = size / rows;
    for (let r = 0; r < rows; r++) {
      const cols = 4;
      const colW = size / cols;
      const offset = (r % 2) * (colW * 0.5);
      for (let c = -1; c <= cols; c++) {
        const x = c * colW + offset;
        const y = r * rowH;
        const shade = rand();
        ctx.fillStyle = shade < 0.35 ? darkHex : shade > 0.72 ? lightHex : baseHex;
        ctx.globalAlpha = 0.28 + rand() * 0.25;
        ctx.fillRect(x + 2, y + 2, colW - 4, rowH - 4);
      }
      ctx.globalAlpha = 0.35;
      ctx.fillStyle = '#2d231b';
      ctx.fillRect(0, r * rowH, size, 2);
    }
  }

  ctx.globalAlpha = 0.16;
  for (let i = 0; i < 2400; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 1 + rand() * 3.5;
    ctx.fillStyle = rand() > 0.5 ? lightHex : darkHex;
    ctx.fillRect(x, y, r, r * 0.8);
  }
  ctx.globalAlpha = 1;

  return new THREE.CanvasTexture(canvas);
}

function buildRoughnessNoiseTexture(size: number, minV: number, maxV: number, seed: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = seededRandom(seed);

  const mid = Math.round((minV + maxV) * 0.5);
  ctx.fillStyle = `rgb(${mid},${mid},${mid})`;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 1800; i++) {
    const v = Math.round(minV + rand() * (maxV - minV));
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(rand() * size, rand() * size, 2 + rand() * 8, 2 + rand() * 6);
  }
  return new THREE.CanvasTexture(canvas);
}

function buildTileTexture(size: number, baseHex: string, grooveHex: string, seed: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = seededRandom(seed);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  const cols = 16;
  const rows = 10;
  const w = size / cols;
  const h = size / rows;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      ctx.fillStyle = rand() > 0.5 ? '#b3573f' : '#8d3a26';
      ctx.globalAlpha = 0.25 + rand() * 0.25;
      ctx.fillRect(c * w + 2, r * h + 2, w - 4, h - 4);
    }
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = grooveHex;
    ctx.fillRect(0, r * h, size, 3);
  }
  for (let c = 0; c < cols; c++) {
    ctx.globalAlpha = 0.42;
    ctx.fillStyle = grooveHex;
    ctx.fillRect(c * w, 0, 3, size);
  }
  ctx.globalAlpha = 1;
  return new THREE.CanvasTexture(canvas);
}

function buildPavingTexture(size: number, baseHex: string, jointHex: string, seed: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = seededRandom(seed);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  const grid = 6;
  const cell = size / grid;
  for (let y = 0; y < grid; y++) {
    for (let x = 0; x < grid; x++) {
      const tone = 135 + Math.round(rand() * 34);
      ctx.fillStyle = `rgb(${tone + 8}, ${tone}, ${tone - 10})`;
      ctx.fillRect(x * cell + 3, y * cell + 3, cell - 6, cell - 6);
    }
  }
  ctx.strokeStyle = jointHex;
  ctx.lineWidth = 4;
  for (let i = 0; i <= grid; i++) {
    ctx.beginPath();
    ctx.moveTo(i * cell, 0);
    ctx.lineTo(i * cell, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i * cell);
    ctx.lineTo(size, i * cell);
    ctx.stroke();
  }
  return new THREE.CanvasTexture(canvas);
}

function buildJaliTextures(size: number, stoneHex: string) {
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d')!;
  cCtx.fillStyle = stoneHex;
  cCtx.fillRect(0, 0, size, size);

  const alphaCanvas = document.createElement('canvas');
  alphaCanvas.width = size;
  alphaCanvas.height = size;
  const aCtx = alphaCanvas.getContext('2d')!;
  aCtx.fillStyle = '#ffffff';
  aCtx.fillRect(0, 0, size, size);

  // Carved diamond lattice openings
  aCtx.fillStyle = '#000000';
  const step = size / 8;
  for (let y = 1; y < 8; y++) {
    for (let x = 1; x < 8; x++) {
      const cx = x * step;
      const cy = y * step;
      aCtx.beginPath();
      aCtx.moveTo(cx, cy - step * 0.34);
      aCtx.lineTo(cx + step * 0.34, cy);
      aCtx.lineTo(cx, cy + step * 0.34);
      aCtx.lineTo(cx - step * 0.34, cy);
      aCtx.closePath();
      aCtx.fill();
    }
  }

  return {
    colorTex: new THREE.CanvasTexture(colorCanvas),
    alphaTex: new THREE.CanvasTexture(alphaCanvas),
  };
}

function buildContactShadowTexture(size: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, size * 0.08, size / 2, size / 2, size * 0.49);
  grad.addColorStop(0, 'rgba(15, 18, 16, 0.85)');
  grad.addColorStop(0.5, 'rgba(15, 18, 16, 0.38)');
  grad.addColorStop(1, 'rgba(15, 18, 16, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(canvas);
}
