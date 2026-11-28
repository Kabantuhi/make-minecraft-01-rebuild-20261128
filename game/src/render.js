// The look of Skyfall Isles: one canvas, a perspective camera behind the explorer, cubes
// drawn back to front with a painter's sort, crystal glows, a rolled camera and a warm sky.

import { PALETTE, BLOCK, IS_CRYSTAL, SETTINGS, SKY } from './config.js';

const FACE_DEFS = [
  { normal: [0, 1, 0], key: 'top', corners: [[0, 1, 0], [0, 1, 1], [1, 1, 1], [1, 1, 0]] },
  { normal: [0, -1, 0], key: 'bottom', corners: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]] },
  { normal: [1, 0, 0], key: 'side', corners: [[1, 0, 0], [1, 0, 1], [1, 1, 1], [1, 1, 0]] },
  { normal: [-1, 0, 0], key: 'side2', corners: [[0, 0, 0], [0, 1, 0], [0, 1, 1], [0, 0, 1]] },
  { normal: [0, 0, 1], key: 'side', corners: [[0, 0, 1], [0, 1, 1], [1, 1, 1], [1, 0, 1]] },
  { normal: [0, 0, -1], key: 'side2', corners: [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0]] },
];

const SUN_DIR = { x: 0.42, y: 0.36, z: 0.83 };

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.width = 1;
    this.height = 1;
    this.dpr = 1;
    this.cam = null;
    this.focal = 1;
    this.stars = [];
    for (let i = 0; i < 120; i++) {
      const a = Math.sin(i * 12.9898) * 43758.5453;
      this.stars.push({
        x: (a - Math.floor(a)),
        y: (Math.sin(i * 7.31) * 0.5 + 0.5) * 0.62,
        r: 0.6 + ((Math.cos(i * 3.7) * 0.5 + 0.5) * 1.6),
      });
    }
  }

  resize(cssWidth, cssHeight) {
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.width = Math.max(1, Math.floor(cssWidth * this.dpr));
    this.height = Math.max(1, Math.floor(cssHeight * this.dpr));
    this.canvas.width = this.width;
    this.canvas.height = this.height;
    this.focal = (this.height / 2) / Math.tan((SETTINGS.fieldOfView * Math.PI) / 360);
  }

  setCamera(position, yaw, pitch) {
    const cosPitch = Math.cos(pitch);
    const forward = {
      x: Math.sin(yaw) * cosPitch,
      y: Math.sin(pitch),
      z: Math.cos(yaw) * cosPitch,
    };
    let right = { x: forward.z, y: 0, z: -forward.x };
    const rightLen = Math.hypot(right.x, right.z) || 1;
    right = { x: right.x / rightLen, y: 0, z: right.z / rightLen };
    const up = {
      x: forward.y * right.z - forward.z * right.y,
      y: forward.z * right.x - forward.x * right.z,
      z: forward.x * right.y - forward.y * right.x,
    };
    this.cam = { pos: position, forward, right, up };
  }

  // Project a world point to canvas pixels. Null when it is behind the camera.
  project(p) {
    const cam = this.cam;
    const rx = p.x - cam.pos.x;
    const ry = p.y - cam.pos.y;
    const rz = p.z - cam.pos.z;
    const depth = rx * cam.forward.x + ry * cam.forward.y + rz * cam.forward.z;
    if (depth < 0.06) return null;
    const cx = rx * cam.right.x + ry * cam.right.y + rz * cam.right.z;
    const cy = rx * cam.up.x + ry * cam.up.y + rz * cam.up.z;
    const scale = this.focal / depth;
    return { x: this.width / 2 + cx * scale, y: this.height / 2 - cy * scale, depth };
  }

  drawSky(time) {
    const ctx = this.ctx;
    const gradient = ctx.createLinearGradient(0, 0, 0, this.height);
    gradient.addColorStop(0, SKY.top);
    gradient.addColorStop(0.42, SKY.mid);
    gradient.addColorStop(0.72, SKY.low);
    gradient.addColorStop(0.88, SKY.horizon);
    gradient.addColorStop(1, '#3a2a58');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, this.width, this.height);

    // fixed stars, twinkling slowly
    ctx.fillStyle = SKY.star;
    for (let i = 0; i < this.stars.length; i++) {
      const star = this.stars[i];
      const alpha = 0.35 + 0.45 * Math.abs(Math.sin(time * 0.7 + i));
      ctx.globalAlpha = alpha;
      ctx.fillRect(star.x * this.width, star.y * this.height, star.r * this.dpr, star.r * this.dpr);
    }
    ctx.globalAlpha = 1;

    // the sun, a fixed direction from the camera
    const sunPoint = {
      x: this.cam.pos.x + SUN_DIR.x * 900,
      y: this.cam.pos.y + SUN_DIR.y * 900,
      z: this.cam.pos.z + SUN_DIR.z * 900,
    };
    const sun = this.project(sunPoint);
    if (sun) {
      const radius = this.height * 0.16;
      const glow = ctx.createRadialGradient(sun.x, sun.y, radius * 0.1, sun.x, sun.y, radius * 1.9);
      glow.addColorStop(0, SKY.sun);
      glow.addColorStop(0.22, SKY.sunGlow);
      glow.addColorStop(1, 'rgba(255, 180, 126, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(sun.x, sun.y, radius * 1.9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = SKY.sun;
      ctx.beginPath();
      ctx.arc(sun.x, sun.y, radius * 0.42, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  pushFace(faces, worldPoints, color, depthBias = 0) {
    const projected = [];
    let depth = 0;
    for (const p of worldPoints) {
      const s = this.project(p);
      if (!s) return;
      projected.push(s);
      depth += s.depth;
    }
    const cx = (worldPoints[0].x + worldPoints[2].x) / 2;
    const cy = (worldPoints[0].y + worldPoints[2].y) / 2;
    const cz = (worldPoints[0].z + worldPoints[2].z) / 2;
    const dx = this.cam.pos.x - cx;
    const dy = this.cam.pos.y - cy;
    const dz = this.cam.pos.z - cz;
    const facing = dx * worldPoints.normal.x + dy * worldPoints.normal.y + dz * worldPoints.normal.z;
    if (facing <= 0) return;
    faces.push({
      points: projected,
      depth: depth / projected.length + depthBias,
      color,
      fog: Math.max(0, Math.min(0.72, (depth / projected.length - 22) / 55)),
    });
  }

  drawFaces(faces) {
    const ctx = this.ctx;
    faces.sort((a, b) => b.depth - a.depth);
    for (const face of faces) {
      const pts = face.points;
      if (pts.length < 3) continue;
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
      ctx.closePath();
      ctx.fillStyle = face.color;
      ctx.fill();
      if (face.fog > 0.03) {
        ctx.globalAlpha = face.fog;
        ctx.fillStyle = SKY.horizon;
        ctx.fill();
        ctx.globalAlpha = 1;
      }
      ctx.strokeStyle = 'rgba(16, 14, 38, 0.22)';
      ctx.lineWidth = Math.max(1, this.dpr * 0.75);
      ctx.stroke();
    }
  }

  buildCubeFaces(world, camPos, faces) {
    const surface = world.surface;
    for (let i = 0; i < surface.length; i++) {
      const block = surface[i];
      const bx = block.x;
      const by = block.y;
      const bz = block.z;
      const dx = bx + 0.5 - camPos.x;
      const dy = by + 0.5 - camPos.y;
      const dz = bz + 0.5 - camPos.z;
      if (dx * dx + dz * dz > 46 * 46) continue;
      if (dx * dx + dy * dy + dz * dz > 62 * 62) continue;
      const palette = PALETTE[block.type];
      if (!palette) continue;
      for (let f = 0; f < FACE_DEFS.length; f++) {
        const def = FACE_DEFS[f];
        const n = def.normal;
        if (world.solid(bx + n[0], by + n[1], bz + n[2])) continue;
        // cheap backface test before projecting
        const fx = bx + 0.5 + n[0] * 0.5;
        const fy = by + 0.5 + n[1] * 0.5;
        const fz = bz + 0.5 + n[2] * 0.5;
        if ((camPos.x - fx) * n[0] + (camPos.y - fy) * n[1] + (camPos.z - fz) * n[2] <= 0) continue;
        const quad = [];
        for (const c of def.corners) quad.push({ x: bx + c[0], y: by + c[1], z: bz + c[2] });
        quad.normal = { x: n[0], y: n[1], z: n[2] };
        this.pushFace(faces, quad, palette[def.key]);
      }
    }
  }

  pushBox(faces, box, colors) {
    const { min, max } = box;
    const size = { x: max.x - min.x, y: max.y - min.y, z: max.z - min.z };
    for (const def of FACE_DEFS) {
      const n = def.normal;
      const fx = (min.x + max.x) / 2 + n[0] * (size.x / 2);
      const fy = (min.y + max.y) / 2 + n[1] * (size.y / 2);
      const fz = (min.z + max.z) / 2 + n[2] * (size.z / 2);
      if ((this.cam.pos.x - fx) * n[0] + (this.cam.pos.y - fy) * n[1] + (this.cam.pos.z - fz) * n[2] <= 0) continue;
      const quad = def.corners.map((c) => ({
        x: min.x + c[0] * size.x,
        y: min.y + c[1] * size.y,
        z: min.z + c[2] * size.z,
      }));
      quad.normal = { x: n[0], y: n[1], z: n[2] };
      this.pushFace(faces, quad, def.key === 'top' ? colors.top : def.key === 'bottom' ? colors.bottom : def.key === 'side' ? colors.side : colors.side2);
    }
  }

  buildAvatarFaces(player, faces) {
    const g = player.gravity;
    const feet = player.pos.y + (g > 0 ? -player.height / 2 : player.height / 2);
    // localY runs from the feet towards the head, which points along the gravity sign.
    const at = (localY) => feet + g * localY;
    const x = player.pos.x;
    const z = player.pos.z;
    const suit = { top: '#3fb6c9', side: '#2c93a8', side2: '#257f92', bottom: '#1d6577' };
    const dark = { top: '#284a6b', side: '#1f3b57', side2: '#1a3249', bottom: '#142738' };
    const skin = { top: '#f6d7b0', side: '#e8c49b', side2: '#d8b189', bottom: '#c39d78' };
    const visor = { top: '#a9fff4', side: '#63f2e4', side2: '#42ded6', bottom: '#2cc2c2' };
    const pack = { top: '#ffcf7a', side: '#eda94f', side2: '#d6923f', bottom: '#b47a33' };

    const bodyBottom = Math.min(at(0.58), at(1.26));
    const bodyTop = Math.max(at(0.58), at(1.26));
    const headBottom = Math.min(at(1.26), at(1.76));
    const headTop = Math.max(at(1.26), at(1.76));

    // legs
    this.pushBox(faces, { min: { x: x - 0.28, y: Math.min(at(0), at(0.6)), z: z - 0.22 }, max: { x: x - 0.02, y: Math.max(at(0), at(0.6)), z: z + 0.2 } }, dark);
    this.pushBox(faces, { min: { x: x + 0.02, y: Math.min(at(0), at(0.6)), z: z - 0.22 }, max: { x: x + 0.28, y: Math.max(at(0), at(0.6)), z: z + 0.2 } }, dark);
    // body
    this.pushBox(faces, { min: { x: x - 0.31, y: bodyBottom, z: z - 0.24 }, max: { x: x + 0.31, y: bodyTop, z: z + 0.24 } }, suit);
    // head
    this.pushBox(faces, { min: { x: x - 0.26, y: headBottom, z: z - 0.26 }, max: { x: x + 0.26, y: headTop, z: z + 0.26 } }, skin);
    // visor towards the way the explorer faces
    const fx = Math.sin(player.yaw) * 0.2;
    const fz = Math.cos(player.yaw) * 0.2;
    this.pushBox(faces, {
      min: { x: x + fx - 0.17, y: Math.min(at(1.46), at(1.68)), z: z + fz - 0.17 },
      max: { x: x + fx + 0.17, y: Math.max(at(1.46), at(1.68)), z: z + fz + 0.17 },
    }, visor);
    // crystal pack on the back
    const bx = -Math.sin(player.yaw) * 0.34;
    const bz = -Math.cos(player.yaw) * 0.34;
    this.pushBox(faces, {
      min: { x: x + bx - 0.14, y: Math.min(at(0.72), at(1.3)), z: z + bz - 0.14 },
      max: { x: x + bx + 0.14, y: Math.max(at(0.72), at(1.3)), z: z + bz + 0.14 },
    }, pack);
  }

  drawCrystalGlow(world, time) {
    const ctx = this.ctx;
    const camPos = this.cam.pos;
    ctx.globalCompositeOperation = 'lighter';
    for (const block of world.surface) {
      if (!IS_CRYSTAL(block.type)) continue;
      if (Math.abs(block.x + 0.5 - camPos.x) > 42 || Math.abs(block.z + 0.5 - camPos.z) > 42) continue;
      const s = this.project({ x: block.x + 0.5, y: block.y + 0.5, z: block.z + 0.5 });
      if (!s) continue;
      const radius = Math.max(6, (this.focal * 0.55) / s.depth);
      const pulse = 0.55 + 0.12 * Math.sin(time * 2.4 + block.x + block.z);
      const halo = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, radius);
      const colour = block.type === BLOCK.ROSE ? '255, 126, 214' : '110, 250, 240';
      halo.addColorStop(0, `rgba(${colour}, ${0.5 * pulse})`);
      halo.addColorStop(0.45, `rgba(${colour}, ${0.18 * pulse})`);
      halo.addColorStop(1, `rgba(${colour}, 0)`);
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(s.x, s.y, radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  drawHighlight(block) {
    if (!block) return;
    const ctx = this.ctx;
    const corners = [];
    for (let i = 0; i < 8; i++) {
      const p = {
        x: block.x + (i & 1 ? 1 : 0),
        y: block.y + (i & 2 ? 1 : 0),
        z: block.z + (i & 4 ? 1 : 0),
      };
      const s = this.project(p);
      if (!s) return;
      corners.push(s);
    }
    const edges = [
      [0, 1], [1, 3], [3, 2], [2, 0],
      [4, 5], [5, 7], [7, 6], [6, 4],
      [0, 4], [1, 5], [2, 6], [3, 7],
    ];
    ctx.strokeStyle = 'rgba(255, 226, 138, 0.95)';
    ctx.lineWidth = Math.max(2, this.dpr * 2);
    ctx.shadowColor = 'rgba(255, 210, 120, 0.9)';
    ctx.shadowBlur = 10 * this.dpr;
    ctx.beginPath();
    for (const [a, b] of edges) {
      ctx.moveTo(corners[a].x, corners[a].y);
      ctx.lineTo(corners[b].x, corners[b].y);
    }
    ctx.stroke();
    ctx.shadowBlur = 0;
  }

  drawParticles(particles) {
    const ctx = this.ctx;
    ctx.save();
    for (const particle of particles) {
      const s = this.project(particle.pos);
      if (!s) continue;
      const size = Math.max(1.5 * this.dpr, (this.focal * particle.size) / s.depth);
      ctx.globalAlpha = Math.max(0, Math.min(1, particle.life / particle.maxLife));
      ctx.fillStyle = particle.color;
      ctx.fillRect(s.x - size / 2, s.y - size / 2, size, size);
    }
    ctx.restore();
  }
}
