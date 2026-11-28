// The explorer: a blocky avatar with axis-aligned collision, one gravity direction it can flip.

import { SETTINGS } from './config.js';

export class Player {
  constructor(world) {
    this.world = world;
    this.half = SETTINGS.playerHalfWidth;
    this.height = SETTINGS.playerHeight;
    this.pos = { x: world.spawn.x, y: world.spawn.y + this.height / 2, z: world.spawn.z };
    this.vel = { x: 0, y: 0, z: 0 };
    this.yaw = Math.PI;
    this.pitch = -0.12;
    this.gravity = 1;
    this.onGround = false;
    this.spawnPoint = { x: this.pos.x, y: this.pos.y, z: this.pos.z };
  }

  get feetY() {
    return this.pos.y + (this.gravity > 0 ? -this.height / 2 : this.height / 2);
  }

  resetToSpawn() {
    this.pos = { ...this.spawnPoint };
    this.vel = { x: 0, y: 0, z: 0 };
    this.gravity = 1;
    this.onGround = false;
  }

  flip() {
    this.gravity *= -1;
    this.vel.y = 0;
    this.onGround = false;
  }

  overlapsWorld() {
    const { world, pos, half, height } = this;
    const minX = Math.floor(pos.x - half);
    const maxX = Math.floor(pos.x + half);
    const minY = Math.floor(pos.y - height / 2);
    const maxY = Math.floor(pos.y + height / 2);
    const minZ = Math.floor(pos.z - half);
    const maxZ = Math.floor(pos.z + half);
    for (let y = minY; y <= maxY; y++) {
      for (let z = minZ; z <= maxZ; z++) {
        for (let x = minX; x <= maxX; x++) {
          if (world.solid(x, y, z)) return true;
        }
      }
    }
    return false;
  }

  moveAxis(axis, amount) {
    const stepSize = 0.22;
    let left = amount;
    while (Math.abs(left) > 1e-6) {
      const step = Math.sign(left) * Math.min(stepSize, Math.abs(left));
      this.pos[axis] += step;
      left -= step;
      if (this.overlapsWorld()) {
        this.pos[axis] -= step;
        return Math.sign(step);
      }
    }
    return 0;
  }

  update(dt, input) {
    const sign = this.gravity > 0 ? 1 : -1;
    const speed = input.sprint ? SETTINGS.sprintSpeed : SETTINGS.walkSpeed;
    const sin = Math.sin(this.yaw);
    const cos = Math.cos(this.yaw);

    // On the ceiling the whole picture is rolled 180 degrees, so the controls are mirrored too.
    const flip = this.rollSign ?? 1;
    const forward = input.forward * flip;
    const strafe = input.strafe * flip;

    let mx = sin * forward + cos * strafe;
    let mz = cos * forward - sin * strafe;
    const len = Math.hypot(mx, mz);
    if (len > 0.0001) {
      mx /= len;
      mz /= len;
    } else {
      mx = 0;
      mz = 0;
    }

    const accel = this.onGround ? 16 : 7;
    const blend = Math.min(1, accel * dt);
    this.vel.x += (mx * speed - this.vel.x) * blend;
    this.vel.z += (mz * speed - this.vel.z) * blend;

    // +y is up, so gravity pulls along -sign.
    this.vel.y -= SETTINGS.gravity * sign * dt;
    if (this.vel.y > 34) this.vel.y = 34;
    if (this.vel.y < -34) this.vel.y = -34;

    if (input.jump && this.onGround) {
      this.vel.y = sign * SETTINGS.jumpSpeed;
      this.onGround = false;
    }

    this.onGround = false;
    this.moveAxis('x', this.vel.x * dt);
    this.moveAxis('z', this.vel.z * dt);
    const hitY = this.moveAxis('y', this.vel.y * dt);
    if (hitY !== 0) {
      // Landing means hitting a block while moving the way gravity pulls.
      if (hitY * sign < 0) this.onGround = true;
      this.vel.y = 0;
    }

    // Keep the explorer inside the world's columns; the void outside is fatal, not a wall.
    this.yaw = ((this.yaw % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
  }

  // The point a block is aimed from: chest height, towards the head.
  aimOrigin() {
    return {
      x: this.pos.x,
      y: this.pos.y + this.gravity * 0.3,
      z: this.pos.z,
    };
  }
}
