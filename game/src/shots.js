// Screenshot presets: ?shot=title|mining|flip|hud sets up one composed, deterministic frame
// of the real game, so the shots the entry hands in are renders of this code.

import { BLOCK, IS_CRYSTAL, SETTINGS } from './config.js';
import { raycastVoxel } from './world.js';

export function shotName() {
  if (typeof location === 'undefined') return null;
  const name = new URLSearchParams(location.search).get('shot');
  return name && ['title', 'mining', 'flip', 'hud'].includes(name) ? name : null;
}

function normalize(x, y, z) {
  const length = Math.hypot(x, y, z) || 1;
  return { x: x / length, y: y / length, z: z / length };
}

function placeOnGround(game, x, z, facing) {
  const ground = game.world.groundTopAt(Math.floor(x), Math.floor(z));
  const y = (ground > 0 ? ground + 1 : 13) + SETTINGS.playerHeight / 2;
  game.player.pos = { x, y, z };
  game.player.vel = { x: 0, y: 0, z: 0 };
  game.player.gravity = 1;
  game.player.rollSign = 1;
  if (facing) {
    const dir = normalize(facing.x - x, facing.y - y, facing.z - z);
    game.player.yaw = Math.atan2(dir.x, dir.z);
    game.player.pitch = Math.asin(Math.max(-0.98, Math.min(0.98, dir.y)));
  }
  return ground;
}

function meadowCrystal(world) {
  const list = world.surface.filter(
    (block) => IS_CRYSTAL(block.type) && block.y > 5 && block.y < 22,
  );
  list.sort((a, b) => Math.hypot(a.x + 0.5 - 24, a.z + 0.5 - 24) - Math.hypot(b.x + 0.5 - 24, b.z + 0.5 - 24));
  return list[0] ?? null;
}

// A standing spot with a clear line of sight to the crystal: the raycast must hit the crystal itself.
function facingSpot(game, crystal) {
  const world = game.world;
  const target = { x: crystal.x + 0.5, y: crystal.y + 0.5, z: crystal.z + 0.5 };
  for (let step = 0; step < 12; step++) {
    const angle = (step * Math.PI) / 6;
    for (const distance of [3.2, 4.0, 4.8]) {
      const x = target.x + Math.cos(angle) * distance;
      const z = target.z + Math.sin(angle) * distance;
      const ground = world.groundTopAt(Math.floor(x), Math.floor(z));
      if (ground < 10) continue;
      const y = ground + 1 + SETTINGS.playerHeight / 2;
      const eye = { x, y: y + 0.3, z };
      const dir = normalize(target.x - eye.x, target.y - eye.y, target.z - eye.z);
      const hit = raycastVoxel(world, eye, dir, SETTINGS.reach + 1.5);
      if (hit && hit.x === crystal.x && hit.y === crystal.y && hit.z === crystal.z) {
        return { x, y, z, dir };
      }
    }
  }
  return null;
}

function aimCamera(game, position, target) {
  const dx = target.x - position.x;
  const dz = target.z - position.z;
  game.cameraOverride = {
    pos: position,
    yaw: Math.atan2(dx, dz),
    pitch: Math.atan2(target.y - position.y, Math.hypot(dx, dz)),
  };
}

function setHud(game, { score, collected, lives }) {
  game.score = score;
  game.collected = collected;
  game.lives = lives;
  game.hud.setScore(score);
  game.hud.setCrystals(collected, game.world.crystalTotal);
  game.hud.setLives(lives, SETTINGS.maxLives);
}

export function applyShot(game, name) {
  const { world, player, hud } = game;

  if (name === 'title') {
    game.state = 'title';
    placeOnGround(game, 24.5, 27.5, { x: 24.5, y: 16, z: 20 });
    // A wide, scripted vantage so both the meadow and the island overhead fit the frame.
    game.cameraOverride = {
      pos: { x: 24.5, y: 18.5, z: 46.0 },
      yaw: Math.PI,
      pitch: -0.02,
    };
    game.rollTarget = 0;
    game.roll = 0;
    hud.showTitle();
    return;
  }

  if (name === 'mining') {
    game.state = 'playing';
    hud.showTitle();
    hud.showPlaying();
    hud.setInverted(false);
    setHud(game, { score: 500, collected: 5, lives: 3 });
    game.runTime = 96;
    hud.setTime(96);

    // Stand on the meadow and face a fresh, fully exposed crystal three blocks ahead.
    placeOnGround(game, 28.5, 29.5, { x: 24.5, y: 13, z: 24.5 });
    const yaw = Math.atan2(24.5 - 28.5, 24.5 - 29.5);
    player.yaw = yaw;
    const forward = { x: Math.sin(yaw), z: Math.cos(yaw) };
    const right = { x: Math.cos(yaw), z: -Math.sin(yaw) };

    const crystalX = Math.floor(player.pos.x + forward.x * 3.4);
    const crystalZ = Math.floor(player.pos.z + forward.z * 3.4);
    const crystalGround = world.groundTopAt(crystalX, crystalZ);
    const crystalY = crystalGround + 1;
    world.set(crystalX, crystalY, crystalZ, BLOCK.CRYSTAL);
    const eyeY = player.pos.y + 0.3;
    player.pitch = Math.atan2(crystalY + 0.5 - eyeY, 3.4);

    // Mining: a two-block pit to the right of the explorer.
    const pitX = Math.floor(player.pos.x + right.x * 3.4 + forward.x * 1.2);
    const pitZ = Math.floor(player.pos.z + right.z * 3.4 + forward.z * 1.2);
    const pitTop = world.groundTopAt(pitX, pitZ);
    if (pitTop > 0) {
      for (let dx = -1; dx <= 0; dx++) {
        for (let dz = -1; dz <= 0; dz++) {
          world.set(pitX + dx, pitTop, pitZ + dz, BLOCK.AIR);
          if (dx === 0 && dz === 0) world.set(pitX, pitTop - 1, pitZ, BLOCK.AIR);
        }
      }
    }

    // Building: an ember cairn to the left, and a single block placed in the pit.
    const cairnX = Math.floor(player.pos.x - right.x * 3.2 - forward.x * 0.6);
    const cairnZ = Math.floor(player.pos.z - right.z * 3.2 - forward.z * 0.6);
    const cairnTop = world.groundTopAt(cairnX, cairnZ);
    if (cairnTop > 0) {
      world.set(cairnX, cairnTop + 1, cairnZ, BLOCK.EMBER);
      world.set(cairnX, cairnTop + 2, cairnZ, BLOCK.EMBER);
      world.set(cairnX + 1, cairnTop + 1, cairnZ, BLOCK.EMBER);
    }
    if (pitTop > 0) world.set(pitX, pitTop, pitZ, BLOCK.EMBER);
    world.rebuildSurface();

    game.target = {
      x: crystalX,
      y: crystalY,
      z: crystalZ,
      normal: { x: 0, y: -1, z: 0 },
      type: BLOCK.CRYSTAL,
    };
    // Over-the-shoulder vantage, centred on the crystal so the reticle agrees with the highlight.
    aimCamera(
      game,
      {
        x: player.pos.x - forward.x * 7 + right.x * 2.4,
        y: player.pos.y + 2.4,
        z: player.pos.z - forward.z * 7 + right.z * 2.4,
      },
      { x: crystalX + 0.5, y: crystalY + 0.5, z: crystalZ + 0.5 },
    );
    game.rollTarget = 0;
    game.roll = 0;
    hud.setSlot(0);
    return;
  }

  if (name === 'flip') {
    game.state = 'playing';
    hud.showPlaying();
    setHud(game, { score: 900, collected: 9, lives: 2 });
    game.runTime = 154;
    hud.setTime(154);

    player.gravity = -1;
    player.rollSign = -1;
    player.pos = { x: 25.5, y: 31 - SETTINGS.playerHeight / 2, z: 28.0 };
    player.vel = { x: 0, y: 0, z: 0 };
    player.yaw = Math.atan2(24.5 - 25.5, 24.5 - 28.0);
    player.pitch = 0.05;
    aimCamera(game, { x: 32.5, y: 27.2, z: 37.5 }, { x: 25.5, y: 30.2, z: 27.5 });
    game.rollTarget = Math.PI;
    game.roll = Math.PI;
    hud.setInverted(true);

    // Ceiling crystals mined out, and three ember blocks built hanging under the sky island.
    world.set(27, 31, 25, BLOCK.CRYSTAL);
    world.set(26, 31, 27, BLOCK.ROSE);
    for (const [x, z] of [[26, 24], [26, 25], [25, 25]]) world.set(x, 30, z, BLOCK.EMBER);
    world.set(28, 31, 23, BLOCK.AIR);
    world.rebuildSurface();

    game.target = { x: 26, y: 30, z: 24, normal: { x: 0, y: 1, z: 0 }, type: BLOCK.EMBER };
    hud.setSlot(0);
    return;
  }

  if (name === 'hud') {
    game.state = 'dead';
    game.rollTarget = 0;
    game.roll = 0;
    player.gravity = 1;
    player.rollSign = 1;
    player.pos = { x: 24.5, y: 22.5, z: 33.5 };
    player.yaw = Math.PI + 0.14;
    player.pitch = 0.02;
    setHud(game, { score: 700, collected: 7, lives: 0 });
    game.runTime = 143;
    hud.setTime(143);
    hud.showGameOver({
      kicker: 'The void takes its toll',
      title: 'Out of lives',
      text: 'Three falls past the isles and the crystals stay unsung.',
      score: 700,
      crystals: 7,
      total: world.crystalTotal,
      time: 143,
    });
  }
}
