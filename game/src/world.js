// The voxel world: a floating meadow island, its upside-down sky island overhead, three
// small outer islets and the clouds between them. Also the block the player is aiming at.

import { SIZE, BLOCK, IS_CRYSTAL } from './config.js';

function wobble(x, z, seed) {
  return (
    Math.sin(x * 0.42 + seed) * 0.55 +
    Math.cos(z * 0.37 - seed * 1.7) * 0.45 +
    Math.sin((x + z) * 0.21 + seed * 0.6) * 0.5
  );
}

export class World {
  constructor(seed = 7) {
    this.sx = SIZE.x;
    this.sy = SIZE.y;
    this.sz = SIZE.z;
    this.seed = seed;
    this.data = new Uint8Array(this.sx * this.sy * this.sz);
    this.crystalTotal = 0;
    this.surface = [];
    // Start on the meadow, clear of the sky island overhead.
    this.spawn = { x: this.sx / 2 + 10, y: 18, z: this.sz / 2 + 0.5 };
    this.generate();
  }

  index(x, y, z) {
    return (y * this.sz + z) * this.sx + x;
  }

  inside(x, y, z) {
    return x >= 0 && y >= 0 && z >= 0 && x < this.sx && y < this.sy && z < this.sz;
  }

  get(x, y, z) {
    return this.inside(x, y, z) ? this.data[this.index(x, y, z)] : BLOCK.AIR;
  }

  solid(x, y, z) {
    return this.get(x, y, z) !== BLOCK.AIR;
  }

  set(x, y, z, type) {
    if (!this.inside(x, y, z)) return;
    this.data[this.index(x, y, z)] = type;
  }

  // Every block with an empty neighbour: the only blocks the renderer can see.
  rebuildSurface() {
    const out = [];
    for (let y = 0; y < this.sy; y++) {
      for (let z = 0; z < this.sz; z++) {
        for (let x = 0; x < this.sx; x++) {
          const type = this.get(x, y, z);
          if (type === BLOCK.AIR) continue;
          if (
            !this.solid(x + 1, y, z) || !this.solid(x - 1, y, z) ||
            !this.solid(x, y + 1, z) || !this.solid(x, y - 1, z) ||
            !this.solid(x, y, z + 1) || !this.solid(x, y, z - 1)
          ) {
            out.push({ x, y, z, type });
          }
        }
      }
    }
    this.surface = out;
  }

  // Highest solid block in a column, or -1.
  topAt(x, z) {
    for (let y = this.sy - 1; y >= 0; y--) if (this.solid(x, y, z)) return y;
    return -1;
  }

  // Highest solid block of the meadow itself, ignoring whatever floats overhead.
  groundTopAt(x, z) {
    for (let y = 24; y >= 0; y--) if (this.solid(x, y, z)) return y;
    return -1;
  }

  carveCrystal(x, y, z, type = BLOCK.CRYSTAL) {
    if (!this.solid(x, y, z)) return false;
    this.set(x, y, z, type);
    this.crystalTotal++;
    return true;
  }

  generate() {
    const cx = this.sx / 2;
    const cz = this.sz / 2;
    const seed = this.seed;

    // The meadow island: soft rolling top, a chalk body, dark basalt underside tapering to a point.
    for (let x = 0; x < this.sx; x++) {
      for (let z = 0; z < this.sz; z++) {
        const dx = x + 0.5 - cx;
        const dz = z + 0.5 - cz;
        const dist = Math.hypot(dx, dz);
        const edge = 12.6 + wobble(x, z, seed) * 1.5;
        if (dist > edge) continue;
        const top = 13 + Math.round(wobble(x * 0.8, z * 0.8, seed + 4));
        const depth = Math.max(2, Math.round(2 + 9 * (1 - dist / (edge + 0.8))));
        for (let y = top; y > top - depth - 2; y--) {
          if (y < 0) break;
          let type = BLOCK.CHALK;
          if (y === top) type = BLOCK.MOSS;
          else if (y <= top - depth) type = BLOCK.BASALT;
          this.set(x, y, z, type);
        }
      }
    }

    // The sky island overhead: flat underside at y=31 so it can be walked on upside down.
    const skyBottom = 31;
    for (let x = 0; x < this.sx; x++) {
      for (let z = 0; z < this.sz; z++) {
        const dist = Math.hypot(x + 0.5 - cx, z + 0.5 - cz);
        const edge = 8.4 + wobble(x * 1.3, z * 1.3, seed + 9) * 1.2;
        if (dist > edge) continue;
        this.set(x, skyBottom, z, BLOCK.BASALT);
        this.set(x, skyBottom + 1, z, BLOCK.CHALK);
        this.set(x, skyBottom + 2, z, BLOCK.MOSS);
        // a ragged fringe hanging under the rim
        if (dist > edge - 1.8) this.set(x, skyBottom - 1, z, BLOCK.BASALT);
      }
    }

    // Three outer islets to reach by building out across the void.
    const islets = [
      { ax: 1, az: 0.35, radius: 2.7, top: 15 },
      { ax: -0.55, az: 0.9, radius: 2.3, top: 11 },
      { ax: -0.9, az: -0.7, radius: 3.0, top: 17 },
    ];
    for (const islet of islets) {
      const len = Math.hypot(islet.ax, islet.az);
      const ix = Math.round(cx + (islet.ax / len) * 19.5);
      const iz = Math.round(cz + (islet.az / len) * 19.5);
      for (let x = 0; x < this.sx; x++) {
        for (let z = 0; z < this.sz; z++) {
          const dist = Math.hypot(x + 0.5 - ix, z + 0.5 - iz);
          if (dist > islet.radius + wobble(x, z, seed + 2) * 0.6) continue;
          const depth = Math.max(1, Math.round(islet.radius - dist + 1));
          for (let y = islet.top; y > islet.top - depth - 1; y--) {
            this.set(x, y, z, y === islet.top ? BLOCK.MOSS : y === islet.top - depth ? BLOCK.BASALT : BLOCK.CHALK);
          }
        }
      }
    }

    // Crystal sites: on the meadow, buried in it, under the sky island and on the islets.
    const sites = [
      [cx + 3.6, cz - 2.2, 0], [cx - 4.5, cz + 1.4, 0], [cx + 1.2, cz + 5.1, 1],
      [cx - 2.4, cz - 4.8, 0], [cx + 6.4, cz + 3.4, 2], [cx - 7.1, cz - 2.9, 1],
      [cx + 0.4, cz - 7.2, 0], [cx - 5.6, cz + 6.8, 2], [cx + 8.1, cz - 5.3, 1],
      [cx - 1.6, cz + 9.4, 0], [cx + 5.0, cz + 8.6, 1], [cx - 8.4, cz + 3.2, 0],
      [cx + 2.2, cz, 2], [cx - 2.0, cz + 2.6, 1],
      [cx + 3.0, cz - 3.4, 0], [cx - 3.2, cz - 0.6, 0], [cx + 0.8, cz - 4.6, 0],
      [cx + 5.2, cz + 0.9, 0], [cx - 5.4, cz - 5.0, 0], [cx + 6.6, cz - 1.2, 0],
    ];
    let index = 0;
    for (const [fx, fz, bury] of sites) {
      const x = Math.floor(fx);
      const z = Math.floor(fz);
      const top = this.groundTopAt(x, z);
      if (top < 0) continue;
      const type = index % 5 === 3 ? BLOCK.ROSE : BLOCK.CRYSTAL;
      if (this.carveCrystal(x, top - (bury % 2), z, type)) index++;
    }

    // Crystals glowing on the underside of the sky island: the reward for flipping.
    const skySites = [
      [cx + 2.4, cz + 1.2], [cx - 3.1, cz + 2.3], [cx + 0.6, cz - 3.6],
      [cx + 4.6, cz - 2.6], [cx - 4.8, cz - 1.9], [cx - 1.4, cz + 4.9],
    ];
    for (let i = 0; i < skySites.length; i++) {
      const [fx, fz] = skySites[i];
      this.carveCrystal(Math.floor(fx), skyBottom, Math.floor(fz), i % 3 === 2 ? BLOCK.ROSE : BLOCK.CRYSTAL);
    }

    // One crystal on each outer islet, so exploring pays.
    for (const islet of islets) {
      const len = Math.hypot(islet.ax, islet.az);
      const ix = Math.floor(cx + (islet.ax / len) * 19.5);
      const iz = Math.floor(cz + (islet.az / len) * 19.5);
      const top = this.groundTopAt(ix, iz);
      if (top > 0) this.carveCrystal(ix, top, iz, BLOCK.CRYSTAL);
      const top2 = this.groundTopAt(ix + 1, iz);
      if (top2 > 0 && islet.radius > 2.5) this.carveCrystal(ix + 1, top2, iz, BLOCK.ROSE);
    }

    // Clouds: loose block clusters drifting between the isles.
    const clouds = [
      [cx - 16, 9, cz + 11], [cx + 15, 7, cz - 13], [cx + 12, 24, cz + 14],
      [cx - 14, 26, cz - 10], [cx + 20, 20, cz + 2], [cx - 19, 19, cz - 3],
    ];
    for (const [qx, qy, qz] of clouds) {
      for (let i = 0; i < 9; i++) {
        const ox = Math.round(Math.sin(i * 2.1) * 2.2);
        const oz = Math.round(Math.cos(i * 1.7) * 2.6);
        const oy = Math.round(Math.sin(i * 1.1) * 0.7);
        const x = qx + ox;
        const z = qz + oz;
        if (!this.solid(x, qy + oy, z)) this.set(x, qy + oy, z, BLOCK.CLOUD);
        if (i % 3 === 0 && !this.solid(x, qy + oy + 1, z)) this.set(x, qy + oy + 1, z, BLOCK.CLOUD);
      }
    }

    // A small built-in landmark: an ember cairn on the meadow, so placed blocks read at a glance.
    const cairnX = Math.floor(cx + 6);
    const cairnZ = Math.floor(cz + 6);
    const cairnTop = this.groundTopAt(cairnX, cairnZ);
    if (cairnTop > 0) {
      this.set(cairnX, cairnTop + 1, cairnZ, BLOCK.EMBER);
      this.set(cairnX, cairnTop + 2, cairnZ, BLOCK.EMBER);
      this.set(cairnX + 1, cairnTop + 1, cairnZ, BLOCK.EMBER);
    }

    const spawnTop = this.groundTopAt(Math.floor(this.spawn.x), Math.floor(this.spawn.z));
    this.spawn.y = (spawnTop > 0 ? spawnTop : 13) + 1.2;
    this.rebuildSurface();
  }

  // Is this cell part of the player's walking surface? (used to keep the player out of rock)
  blockedFor(x, y, z) {
    return this.solid(x, y, z);
  }
}

export function raycastVoxel(world, origin, dir, maxDistance) {
  let x = Math.floor(origin.x);
  let y = Math.floor(origin.y);
  let z = Math.floor(origin.z);
  const stepX = Math.sign(dir.x);
  const stepY = Math.sign(dir.y);
  const stepZ = Math.sign(dir.z);
  const deltaX = stepX === 0 ? Infinity : Math.abs(1 / dir.x);
  const deltaY = stepY === 0 ? Infinity : Math.abs(1 / dir.y);
  const deltaZ = stepZ === 0 ? Infinity : Math.abs(1 / dir.z);
  let maxX = stepX === 0 ? Infinity : (stepX > 0 ? x + 1 - origin.x : origin.x - x) * deltaX;
  let maxY = stepY === 0 ? Infinity : (stepY > 0 ? y + 1 - origin.y : origin.y - y) * deltaY;
  let maxZ = stepZ === 0 ? Infinity : (stepZ > 0 ? z + 1 - origin.z : origin.z - z) * deltaZ;

  let normal = { x: 0, y: 0, z: 0 };
  let travelled = 0;
  for (let guard = 0; guard < 256 && travelled <= maxDistance; guard++) {
    if (world.solid(x, y, z)) {
      return { x, y, z, normal, type: world.get(x, y, z), distance: travelled };
    }
    if (maxX <= maxY && maxX <= maxZ) {
      x += stepX;
      travelled = maxX;
      maxX += deltaX;
      normal = { x: -stepX, y: 0, z: 0 };
    } else if (maxY <= maxZ) {
      y += stepY;
      travelled = maxY;
      maxY += deltaY;
      normal = { x: 0, y: -stepY, z: 0 };
    } else {
      z += stepZ;
      travelled = maxZ;
      maxZ += deltaZ;
      normal = { x: 0, y: 0, z: -stepZ };
    }
  }
  return null;
}

export { IS_CRYSTAL };
