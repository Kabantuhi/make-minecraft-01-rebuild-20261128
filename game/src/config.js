// Skyfall Isles: palette, block kinds and tuning values, kept in one place so the world,
// renderer and physics read the same numbers.

export const SIZE = { x: 48, y: 52, z: 48 };

// One world, a handful of block kinds: island soil and rock, the dark underside rock,
// two crystal colours worth points, the ember block the player builds with, and cloud.
export const BLOCK = {
  AIR: 0,
  MOSS: 1,
  CHALK: 2,
  BASALT: 3,
  CRYSTAL: 4,
  ROSE: 5,
  EMBER: 6,
  CLOUD: 7,
};

export const BLOCK_NAME = {
  [BLOCK.AIR]: 'air',
  [BLOCK.MOSS]: 'moss',
  [BLOCK.CHALK]: 'chalk',
  [BLOCK.BASALT]: 'basalt',
  [BLOCK.CRYSTAL]: 'sky crystal',
  [BLOCK.ROSE]: 'rose crystal',
  [BLOCK.EMBER]: 'ember block',
  [BLOCK.CLOUD]: 'cloud',
};

// face colours per block kind: top, bottom, side (the +x face) and side2 (the -x face).
export const PALETTE = {
  [BLOCK.MOSS]: { top: '#93e273', side: '#6dab58', side2: '#5c974b', bottom: '#48703f' },
  [BLOCK.CHALK]: { top: '#d3e7f2', side: '#aac8da', side2: '#96b6cb', bottom: '#7f9db2' },
  [BLOCK.BASALT]: { top: '#5b5b8c', side: '#484872', side2: '#3c3c62', bottom: '#31314f' },
  [BLOCK.CRYSTAL]: { top: '#d6fffb', side: '#5ef0e4', side2: '#3fd3da', bottom: '#2ab6c8' },
  [BLOCK.ROSE]: { top: '#ffe0f5', side: '#ff86d8', side2: '#f064c4', bottom: '#cf4aa8' },
  [BLOCK.EMBER]: { top: '#ffc179', side: '#f39040', side2: '#dd7a30', bottom: '#bd6127' },
  [BLOCK.CLOUD]: { top: '#f6faff', side: '#e2ecfb', side2: '#d3e0f4', bottom: '#c2d1e8' },
};

export const IS_CRYSTAL = (type) => type === BLOCK.CRYSTAL || type === BLOCK.ROSE;

export const CRYSTAL_SCORE = 100;

export const SETTINGS = {
  walkSpeed: 5.6,
  sprintSpeed: 8.4,
  jumpSpeed: 8.6,
  gravity: 25,
  reach: 6.4,
  cameraDistance: 10,
  fieldOfView: 68,
  playerHalfWidth: 0.32,
  playerHeight: 1.72,
  maxLives: 3,
  startLives: 3,
  voidLow: -14,
  voidHigh: 62,
  flipCooldown: 0.45,
  buildBlocks: [BLOCK.EMBER, BLOCK.CHALK, BLOCK.MOSS],
};

// The sky the isles float in: a deep violet up top warming to a peach horizon.
export const SKY = {
  top: '#191a45',
  mid: '#4a2f74',
  low: '#a75680',
  horizon: '#ffb47e',
  sun: '#fff2c9',
  sunGlow: 'rgba(255, 208, 138, 0.55)',
  star: 'rgba(233, 239, 255, 0.75)',
};
