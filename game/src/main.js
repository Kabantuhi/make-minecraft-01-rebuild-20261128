// Skyfall Isles: game loop, input, mining and building, crystal hunt, gravity flip and the run's lives.
// The whole game is static files: no library, no network, one canvas and a HUD in the page.

import { World, raycastVoxel } from './world.js';
import { Player } from './player.js';
import { Renderer } from './render.js';
import { Hud } from './ui.js';
import { Sfx } from './audio.js';
import { applyShot, shotName } from './shots.js';
import { SETTINGS, BLOCK, BLOCK_NAME, PALETTE, IS_CRYSTAL, CRYSTAL_SCORE } from './config.js';

class Game {
  constructor() {
    this.canvas = document.getElementById('game');
    this.renderer = new Renderer(this.canvas);
    this.hud = new Hud();
    this.sfx = new Sfx();
    this.keys = new Set();
    this.particles = [];
    this.pointerLocked = false;
    this.dragging = false;
    this.slot = 0;
    this.dust = 0;
    this.demo = false;
    this.time = 0;
    this.roll = 0;
    this.rollTarget = 0;
    this.flipTimer = 0;
    this.lastFrame = performance.now();
    this.state = 'title';
    this.seed = 7;
    this.setupRun();
    this.bindInput();
    this.hud.hideGameOver();
    this.hud.setSlot(0);
    this.hud.setLives(SETTINGS.startLives, SETTINGS.maxLives);
    this.hud.setCrystals(0, this.world.crystalTotal);
    this.hud.setTime(0);
    this.resize();
    window.addEventListener('resize', () => this.resize());

    const shot = shotName();
    if (shot) {
      this.demo = true;
      applyShot(this, shot);
    }
    requestAnimationFrame((now) => this.frame(now));
  }

  setupRun() {
    this.world = new World(this.seed);
    this.player = new Player(this.world);
    this.score = 0;
    this.lives = SETTINGS.startLives;
    this.collected = 0;
    this.runTime = 0;
    this.target = null;
    this.particles = [];
    this.roll = 0;
    this.rollTarget = 0;
    this.player.rollSign = 1;
  }

  resize() {
    this.renderer.resize(window.innerWidth, window.innerHeight);
  }

  bindInput() {
    window.addEventListener('keydown', (event) => {
      if (this.demo) return;
      const code = event.code;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) event.preventDefault();
      this.keys.add(code);
      if (this.state === 'title' && (code === 'Space' || code === 'Enter')) this.startGame();
      if (code === 'KeyG') this.flip();
      if (code === 'KeyR' && this.state !== 'playing') this.restart();
      if (code === 'Digit1' || code === 'Numpad1') this.selectSlot(0);
      if (code === 'Digit2' || code === 'Numpad2') this.selectSlot(1);
      if (code === 'Digit3' || code === 'Numpad3') this.selectSlot(2);
    });

    window.addEventListener('keyup', (event) => {
      this.keys.delete(event.code);
    });

    window.addEventListener('blur', () => this.keys.clear());

    this.canvas.addEventListener('mousedown', (event) => {
      if (this.demo || this.state !== 'playing') return;
      this.sfx.ready();
      if (!this.pointerLocked) {
        this.canvas.requestPointerLock?.();
        return;
      }
      if (event.button === 0) this.mine();
      if (event.button === 2) this.build();
    });

    this.canvas.addEventListener('contextmenu', (event) => event.preventDefault());

    document.addEventListener('pointerlockchange', () => {
      this.pointerLocked = document.pointerLockElement === this.canvas;
    });

    window.addEventListener('mousemove', (event) => {
      if (this.demo || this.state !== 'playing') return;
      if (!this.pointerLocked && !this.dragging) return;
      const sign = this.player.rollSign;
      const sensitivity = 0.0024;
      this.player.yaw += event.movementX * sensitivity * sign;
      this.player.pitch -= event.movementY * sensitivity * sign;
      this.player.pitch = Math.max(-1.32, Math.min(1.32, this.player.pitch));
    });

    // Dragging also turns the camera, for players who would rather not lock the mouse.
    this.canvas.addEventListener('pointerdown', () => { this.dragging = true; });
    window.addEventListener('pointerup', () => { this.dragging = false; });
    window.addEventListener('pointercancel', () => { this.dragging = false; });

    this.hud.startGame(() => this.startGame());
    this.hud.onRestartGame(() => this.restart());
  }

  startGame() {
    if (this.state === 'playing') return;
    this.state = 'playing';
    this.hud.showPlaying();
    this.hud.setScore(0);
    this.hud.setCrystals(0, this.world.crystalTotal);
    this.hud.setLives(SETTINGS.startLives, SETTINGS.maxLives);
    this.hud.setInverted(false);
    this.sfx.ready();
    this.sfx.start();
    this.canvas.requestPointerLock?.();
  }

  restart() {
    this.setupRun();
    this.state = 'playing';
    this.hud.hideGameOver();
    this.hud.showPlaying();
    this.hud.setScore(0);
    this.hud.setCrystals(0, this.world.crystalTotal);
    this.hud.setLives(this.lives, SETTINGS.maxLives);
    this.hud.setInverted(false);
    this.hud.setTime(0);
    this.hud.toast('A fresh fall', 1200);
    this.sfx.start();
    this.canvas.requestPointerLock?.();
  }

  selectSlot(index) {
    this.slot = index;
    this.hud.setSlot(index);
    this.hud.toast(`Building with ${BLOCK_NAME[SETTINGS.buildBlocks[index]]}`, 900);
  }

  flip() {
    if (this.demo || this.state !== 'playing' || this.flipTimer > 0) return;
    this.player.flip();
    this.player.rollSign = this.player.gravity < 0 ? -1 : 1;
    this.rollTarget = this.player.gravity < 0 ? Math.PI : 0;
    this.flipTimer = SETTINGS.flipCooldown;
    this.hud.setInverted(this.player.gravity < 0);
    this.hud.toast(this.player.gravity < 0 ? 'Falling up' : 'Falling down', 1000);
    this.sfx.flip();
  }

  aimDirection() {
    const p = this.player;
    const cosPitch = Math.cos(p.pitch);
    return {
      x: Math.sin(p.yaw) * cosPitch,
      y: Math.sin(p.pitch),
      z: Math.cos(p.yaw) * cosPitch,
    };
  }

  // Aim from the camera along the crosshair, so the block under the reticle is the one the
  // explorer mines; the over-the-shoulder offset keeps the avatar off the aim line.
  updateTarget() {
    const camera = this.cameraPosition();
    const reach = Math.hypot(
      camera.x - this.player.pos.x,
      camera.y - this.player.pos.y,
      camera.z - this.player.pos.z,
    ) + SETTINGS.reach;
    this.target = raycastVoxel(this.world, camera, this.aimDirection(), reach);
  }

  mine() {
    if (!this.target) return;
    const { x, y, z, type } = this.target;
    this.world.set(x, y, z, BLOCK.AIR);
    this.world.rebuildSurface();
    this.burst(x, y, z, PALETTE[type]?.side ?? '#ffffff', IS_CRYSTAL(type) ? 18 : 10);
    if (IS_CRYSTAL(type)) {
      this.gainCrystal(type, x, y, z);
    } else {
      this.sfx.mine();
    }
    this.target = null;
  }

  build() {
    if (!this.target) return;
    const block = this.target;
    const x = block.x + block.normal.x;
    const y = block.y + block.normal.y;
    const z = block.z + block.normal.z;
    if (!this.world.inside(x, y, z) || this.world.solid(x, y, z)) return;
    if (this.blockTouchesPlayer(x, y, z)) return;
    const type = SETTINGS.buildBlocks[this.slot];
    this.world.set(x, y, z, type);
    this.world.rebuildSurface();
    this.burst(x, y, z, PALETTE[type].top, 5);
    this.sfx.build();
    this.hud.toast('Placed', 500);
  }

  blockTouchesPlayer(x, y, z) {
    const p = this.player;
    const half = p.half + 0.02;
    const top = p.pos.y + p.height / 2;
    const bottom = p.pos.y - p.height / 2;
    return (
      x + 1 > p.pos.x - half && x < p.pos.x + half &&
      z + 1 > p.pos.z - half && z < p.pos.z + half &&
      y + 1 > bottom && y < top
    );
  }

  burst(x, y, z, color, count) {
    for (let i = 0; i < count; i++) {
      const life = 0.45 + Math.random() * 0.5;
      this.particles.push({
        pos: { x: x + 0.2 + Math.random() * 0.6, y: y + 0.2 + Math.random() * 0.6, z: z + 0.2 + Math.random() * 0.6 },
        vel: { x: (Math.random() - 0.5) * 5, y: 1 + Math.random() * 5, z: (Math.random() - 0.5) * 5 },
        life,
        maxLife: life,
        size: 0.07 + Math.random() * 0.07,
        color,
      });
    }
  }

  gainCrystal(type, x, y, z) {
    this.collected += 1;
    this.score += CRYSTAL_SCORE;
    this.burst(x, y, z, type === BLOCK.ROSE ? '#ff9be0' : '#8ffcf0', 22);
    this.sfx.collect(this.collected);
    this.hud.setScore(this.score);
    this.hud.setCrystals(this.collected, this.world.crystalTotal);
    this.hud.toast(`+${CRYSTAL_SCORE} ${BLOCK_NAME[type]}`, 900);
    if (this.collected >= this.world.crystalTotal) this.win();
  }

  // Crystals are also picked up by touching them, so falling past one counts.
  checkCrystalTouch() {
    const p = this.player.pos;
    const surface = this.world.surface;
    for (let i = 0; i < surface.length; i++) {
      const block = surface[i];
      if (!IS_CRYSTAL(block.type)) continue;
      const dx = block.x + 0.5 - p.x;
      const dy = block.y + 0.5 - p.y;
      const dz = block.z + 0.5 - p.z;
      if (dx * dx + dy * dy + dz * dz < 1.55) {
        this.world.set(block.x, block.y, block.z, BLOCK.AIR);
        this.world.rebuildSurface();
        this.gainCrystal(block.type, block.x, block.y, block.z);
        return;
      }
    }
  }

  loseLife() {
    this.lives -= 1;
    this.hud.setLives(this.lives, SETTINGS.maxLives);
    this.sfx.loseLife();
    if (this.lives <= 0) {
      this.state = 'dead';
      this.hud.showGameOver({
        kicker: 'The void takes its toll',
        title: 'Out of lives',
        text: 'The isles drift on without you.',
        score: this.score,
        crystals: this.collected,
        total: this.world.crystalTotal,
        time: this.runTime,
      });
      document.exitPointerLock?.();
      return;
    }
    this.hud.toast('A life lost — back to the meadow', 1600);
    this.player.resetToSpawn();
    this.player.rollSign = 1;
    this.rollTarget = 0;
    this.roll = 0;
    this.hud.setInverted(false);
    this.flipTimer = SETTINGS.flipCooldown * 2;
  }

  win() {
    this.state = 'won';
    this.hud.showGameOver({
      kicker: 'Every crystal gathered',
      title: 'Isles cleared',
      text: 'Both faces of the island stripped of light — and a little time to spare.',
      score: this.score,
      crystals: this.collected,
      total: this.world.crystalTotal,
      time: this.runTime,
    });
    this.sfx.win();
    document.exitPointerLock?.();
  }

  update(dt) {
    this.time += dt;
    if (this.flipTimer > 0) this.flipTimer = Math.max(0, this.flipTimer - dt);
    this.roll += (this.rollTarget - this.roll) * Math.min(1, dt * 9);

    if (this.state === 'playing' && !this.demo) {
      this.runTime += dt;
      const keys = this.keys;
      const input = {
        forward: (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0),
        strafe: (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0),
        jump: keys.has('Space'),
        sprint: keys.has('ShiftLeft') || keys.has('ShiftRight'),
      };
      this.player.update(dt, input);
      this.updateTarget();
      this.checkCrystalTouch();

      if (this.player.pos.y < SETTINGS.voidLow || this.player.pos.y > SETTINGS.voidHigh) {
        this.loseLife();
      }

      const targetLabel = this.target
        ? IS_CRYSTAL(this.target.type) ? `${BLOCK_NAME[this.target.type]} · click to collect` : BLOCK_NAME[this.target.type]
        : '';
      this.hud.setTarget(targetLabel);
      this.hud.setScore(this.score);
      this.hud.setTime(this.runTime);
    } else if (this.state === 'title' && !this.demo) {
      // idle drift on the title screen: the explorer settles on the meadow
      this.player.update(dt, { forward: 0, strafe: 0, jump: false, sprint: false });
      this.player.yaw += dt * 0.06;
    }

    for (const particle of this.particles) {
      particle.life -= dt;
      particle.pos.x += particle.vel.x * dt;
      particle.pos.y += particle.vel.y * dt;
      particle.pos.z += particle.vel.z * dt;
      particle.vel.y -= 14 * dt * this.player.gravity;
      particle.vel.x *= 0.98;
      particle.vel.z *= 0.98;
    }
    this.particles = this.particles.filter((particle) => particle.life > 0);
  }

  cameraPosition() {
    const p = this.player;
    const forward = this.aimDirection();
    const pivot = {
      x: p.pos.x,
      y: p.pos.y + p.gravity * 0.22,
      z: p.pos.z,
    };
    let distance = SETTINGS.cameraDistance;
    for (let t = 0.7; t < distance; t += 0.3) {
      const x = Math.floor(pivot.x - forward.x * t);
      const y = Math.floor(pivot.y - forward.y * t);
      const z = Math.floor(pivot.z - forward.z * t);
      if (this.world.solid(x, y, z)) {
        distance = Math.max(1.1, t - 0.35);
        break;
      }
    }
    const side = { x: Math.cos(this.player.yaw), z: -Math.sin(this.player.yaw) };
    return {
      x: pivot.x - forward.x * distance + side.x * 1.5,
      y: pivot.y - forward.y * distance + 0.55,
      z: pivot.z - forward.z * distance + side.z * 1.5,
    };
  }

  render() {
    const ctx = this.renderer.ctx;
    const { width, height } = this.renderer;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, width, height);

    ctx.save();
    if (Math.abs(this.roll) > 0.001) {
      ctx.translate(width / 2, height / 2);
      ctx.rotate(this.roll);
      ctx.translate(-width / 2, -height / 2);
    }

    const cinematic = this.cameraOverride;
    this.renderer.setCamera(
      cinematic ? cinematic.pos : this.cameraPosition(),
      cinematic ? cinematic.yaw : this.player.yaw,
      cinematic ? cinematic.pitch : this.player.pitch,
    );
    this.renderer.drawSky(this.time);

    const faces = [];
    this.renderer.buildCubeFaces(this.world, this.renderer.cam.pos, faces);
    this.renderer.buildAvatarFaces(this.player, faces);
    this.renderer.drawFaces(faces);
    this.renderer.drawCrystalGlow(this.world, this.time);
    this.renderer.drawParticles(this.particles);
    if (this.target) this.renderer.drawHighlight(this.target);

    ctx.restore();
  }

  frame(now) {
    const dt = Math.min(0.05, Math.max(0.0001, (now - this.lastFrame) / 1000));
    this.lastFrame = now;
    this.update(dt);
    this.render();
    requestAnimationFrame((time) => this.frame(time));
  }
}

const game = new Game();
if (typeof window !== 'undefined') window.skyfall = game;
