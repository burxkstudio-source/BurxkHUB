import * as THREE from 'three';

export interface ProceduralSurfaceMaps {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  wetnessMap: THREE.CanvasTexture;
  dispose: () => void;
}

// Fast deterministic 2D hash + smooth value noise + fBm for seamless tiling textures
function hash2(ix: number, iy: number, period: number, seed: number): number {
  const x = ((ix % period) + period) % period;
  const y = ((iy % period) + period) % period;
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function tileableNoise(u: number, v: number, freq: number, seed: number): number {
  const gx = u * freq;
  const gy = v * freq;
  const x0 = Math.floor(gx);
  const y0 = Math.floor(gy);
  const fx = gx - x0;
  const fy = gy - y0;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);

  const n00 = hash2(x0, y0, freq, seed);
  const n10 = hash2(x0 + 1, y0, freq, seed);
  const n01 = hash2(x0, y0 + 1, freq, seed);
  const n11 = hash2(x0 + 1, y0 + 1, freq, seed);

  const nx0 = n00 + (n10 - n00) * sx;
  const nx1 = n01 + (n11 - n01) * sx;
  return nx0 + (nx1 - nx0) * sy;
}

function fbm(u: number, v: number, baseFreq: number, octaves: number, seed: number): number {
  let sum = 0;
  let amp = 0.5;
  let freq = baseFreq;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += tileableNoise(u, v, freq, seed + i * 31) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2;
  }
  return sum / norm;
}

function crackPattern(u: number, v: number, seed: number): number {
  // Warped ridge noise that yields realistic branching pavement fractures
  const warpX = (fbm(u, v, 6, 3, seed + 11) - 0.5) * 0.11;
  const warpY = (fbm(u, v, 6, 3, seed + 53) - 0.5) * 0.11;
  const r1 = Math.abs(fbm(u + warpX, v + warpY, 8, 3, seed + 7) - 0.5) * 2;
  const r2 = Math.abs(fbm(u - warpY, v + warpX, 12, 2, seed + 97) - 0.5) * 2;
  const primary = Math.max(0, 1 - r1 * 18);
  const secondary = Math.max(0, 1 - r2 * 24) * 0.55;
  return Math.min(1, primary + secondary);
}

function heightToNormalData(
  heightField: Float32Array,
  size: number,
  strength: number
): Uint8ClampedArray {
  const out = new Uint8ClampedArray(size * size * 4);
  const idx = (x: number, y: number) => {
    const wx = ((x % size) + size) % size;
    const wy = ((y % size) + size) % size;
    return wy * size + wx;
  };
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const tl = heightField[idx(x - 1, y - 1)];
      const t = heightField[idx(x, y - 1)];
      const tr = heightField[idx(x + 1, y - 1)];
      const l = heightField[idx(x - 1, y)];
      const r = heightField[idx(x + 1, y)];
      const bl = heightField[idx(x - 1, y + 1)];
      const b = heightField[idx(x, y + 1)];
      const br = heightField[idx(x + 1, y + 1)];

      const dX = tr + 2 * r + br - (tl + 2 * l + bl);
      const dY = bl + 2 * b + br - (tl + 2 * t + tr);
      let nx = -dX * strength;
      let ny = -dY * strength;
      let nz = 1.0;
      const invLen = 1 / Math.hypot(nx, ny, nz);
      nx *= invLen;
      ny *= invLen;
      nz *= invLen;

      const p = (y * size + x) * 4;
      out[p] = Math.round((nx * 0.5 + 0.5) * 255);
      out[p + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      out[p + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      out[p + 3] = 255;
    }
  }
  return out;
}

function makeCanvasTexture(
  size: number,
  rgba: Uint8ClampedArray,
  repeat: number,
  srgb: boolean,
  anisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const imgData = new ImageData(new Uint8ClampedArray(rgba), size, size);
  ctx.putImageData(imgData, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.anisotropy = anisotropy;
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

let cachedAsphaltMaps: ProceduralSurfaceMaps | null = null;
let cachedConcreteMaps: ProceduralSurfaceMaps | null = null;

export function createWetAsphaltMaps(
  size = 256,
  repeat = 20,
  anisotropy = 4
): ProceduralSurfaceMaps {
  if (cachedAsphaltMaps) return cachedAsphaltMaps;
  const albedo = new Uint8ClampedArray(size * size * 4);
  const roughness = new Uint8ClampedArray(size * size * 4);
  const wetness = new Uint8ClampedArray(size * size * 4);
  const height = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const i = y * size + x;
      const p = i * 4;

      const grain = fbm(u, v, 24, 4, 101);
      const fine = tileableNoise(u, v, 96, 211);
      const puddleMask = fbm(u, v, 4, 4, 307);
      const crack = crackPattern(u, v, 409);

      // Smooth rain puddle level (1 = deep mirror puddle, 0 = dry aggregate asphalt)
      const wet = Math.max(0, Math.min(1, (puddleMask - 0.48) * 3.6));

      // Expansion slab groove every tile boundary
      const gx = Math.abs((u * 2) % 1 - 0.5);
      const gy = Math.abs((v * 2) % 1 - 0.5);
      const seam = gx > 0.492 || gy > 0.492 ? 1 : 0;

      // Heightfield: aggregate bumps flattened inside puddles, recessed along cracks & seams
      const aggregateRelief = (grain * 0.65 + fine * 0.35) * (1 - wet * 0.88);
      height[i] = aggregateRelief * 0.45 - crack * 0.55 - seam * 0.48;

      // Wet asphalt looks noticeably darker & deeper contrast
      const baseTone = 19 + grain * 18 + fine * 10;
      const darkFactor = 1 - wet * 0.42 - crack * 0.32 - seam * 0.36;
      const r = Math.max(6, Math.min(255, Math.round(baseTone * darkFactor * 0.94)));
      const g = Math.max(8, Math.min(255, Math.round(baseTone * darkFactor * 1.0)));
      const b = Math.max(12, Math.min(255, Math.round(baseTone * darkFactor * 1.18)));

      albedo[p] = r;
      albedo[p + 1] = g;
      albedo[p + 2] = b;
      albedo[p + 3] = 255;

      // Roughness map: dry asphalt 0.82-0.94 (210-240), wet puddles 0.05-0.14 (14-36)
      const roughVal = Math.round(
        Math.max(14, Math.min(245, (0.86 - wet * 0.78 + crack * 0.09) * 255))
      );
      roughness[p] = roughVal;
      roughness[p + 1] = roughVal;
      roughness[p + 2] = roughVal;
      roughness[p + 3] = 255;

      const wetByte = Math.round(wet * 255);
      wetness[p] = wetByte;
      wetness[p + 1] = wetByte;
      wetness[p + 2] = wetByte;
      wetness[p + 3] = 255;
    }
  }

  const normalRgba = heightToNormalData(height, size, 2.8);
  const map = makeCanvasTexture(size, albedo, repeat, true, anisotropy);
  const normalMap = makeCanvasTexture(size, normalRgba, repeat, false, anisotropy);
  const roughnessMap = makeCanvasTexture(size, roughness, repeat, false, anisotropy);
  const wetnessMap = makeCanvasTexture(size, wetness, repeat, false, anisotropy);

  cachedAsphaltMaps = {
    map,
    normalMap,
    roughnessMap,
    wetnessMap,
    dispose: () => {
      // Cached for instant subsequent Arena openings
    },
  };
  return cachedAsphaltMaps;
}

export function createConcretePlazaMaps(
  size = 256,
  repeat = 8,
  anisotropy = 4
): ProceduralSurfaceMaps {
  if (cachedConcreteMaps) return cachedConcreteMaps;
  const albedo = new Uint8ClampedArray(size * size * 4);
  const roughness = new Uint8ClampedArray(size * size * 4);
  const wetness = new Uint8ClampedArray(size * size * 4);
  const height = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const i = y * size + x;
      const p = i * 4;

      const blotch = fbm(u, v, 8, 4, 513);
      const pores = tileableNoise(u, v, 64, 617);
      const crack = crackPattern(u, v, 733);
      const wetPatch = Math.max(0, Math.min(1, (fbm(u, v, 5, 3, 811) - 0.54) * 3.8));

      // Architectural concrete panel grid (4x4 slabs)
      const px = (u * 4) % 1;
      const py = (v * 4) % 1;
      const seam = px < 0.025 || px > 0.975 || py < 0.025 || py > 0.975 ? 1 : 0;

      height[i] =
        (blotch * 0.5 + pores * 0.5) * 0.3 * (1 - wetPatch * 0.7) -
        crack * 0.5 -
        seam * 0.45;

      const base = 44 + blotch * 26 + pores * 8;
      const shade = 1 - wetPatch * 0.32 - crack * 0.35 - seam * 0.38;
      albedo[p] = Math.max(12, Math.min(255, Math.round(base * shade * 0.92)));
      albedo[p + 1] = Math.max(14, Math.min(255, Math.round(base * shade * 0.96)));
      albedo[p + 2] = Math.max(18, Math.min(255, Math.round(base * shade * 1.08)));
      albedo[p + 3] = 255;

      const rByte = Math.round(
        Math.max(18, Math.min(242, (0.76 - wetPatch * 0.65 + pores * 0.1) * 255))
      );
      roughness[p] = rByte;
      roughness[p + 1] = rByte;
      roughness[p + 2] = rByte;
      roughness[p + 3] = 255;

      const wByte = Math.round(wetPatch * 255);
      wetness[p] = wByte;
      wetness[p + 1] = wByte;
      wetness[p + 2] = wByte;
      wetness[p + 3] = 255;
    }
  }

  const normalRgba = heightToNormalData(height, size, 2.4);
  const map = makeCanvasTexture(size, albedo, repeat, true, anisotropy);
  const normalMap = makeCanvasTexture(size, normalRgba, repeat, false, anisotropy);
  const roughnessMap = makeCanvasTexture(size, roughness, repeat, false, anisotropy);
  const wetnessMap = makeCanvasTexture(size, wetness, repeat, false, anisotropy);

  cachedConcreteMaps = {
    map,
    normalMap,
    roughnessMap,
    wetnessMap,
    dispose: () => {
      // Cached for instant subsequent Arena openings
    },
  };
  return cachedConcreteMaps;
}
