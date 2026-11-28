// The HUD and the two overlay screens: title, and the fall that ends a run.

function formatTime(seconds) {
  const whole = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(whole / 60);
  const rest = whole % 60;
  return `${minutes}:${String(rest).padStart(2, '0')}`;
}

export class Hud {
  constructor() {
    this.hud = document.getElementById('hud');
    this.score = document.getElementById('score');
    this.crystals = document.getElementById('crystals');
    this.lives = document.getElementById('lives');
    this.time = document.getElementById('time');
    this.badge = document.getElementById('gravity-badge');
    this.targetName = document.getElementById('target-name');
    this.toastEl = document.getElementById('toast');
    this.slots = [...document.querySelectorAll('#hotbar .slot')];
    this.title = document.getElementById('title');
    this.gameover = document.getElementById('gameover');
    this.overKicker = document.getElementById('over-kicker');
    this.overTitle = document.getElementById('over-title');
    this.overText = document.getElementById('over-text');
    this.overScore = document.getElementById('over-score');
    this.overCrystals = document.getElementById('over-crystals');
    this.overTime = document.getElementById('over-time');
    this.startButton = document.getElementById('start');
    this.restartButton = document.getElementById('restart');
    this.toastTimer = 0;
    this.last = {};
  }

  startGame(onStart) {
    this.startButton.addEventListener('click', onStart);
    this.restartButton.addEventListener('click', () => this.onRestart?.());
  }

  onRestartGame(fn) {
    this.onRestart = fn;
  }

  showPlaying() {
    this.hud.classList.remove('hidden');
    this.title.classList.add('hidden');
    this.gameover.classList.add('hidden');
  }

  showTitle() {
    this.title.classList.remove('hidden');
    this.gameover.classList.add('hidden');
    this.hud.classList.add('hidden');
  }

  setScore(value) {
    if (this.last.score === value) return;
    this.last.score = value;
    this.score.textContent = String(value);
  }

  setCrystals(current, total) {
    const text = `${current} / ${total}`;
    if (this.last.crystals === text) return;
    this.last.crystals = text;
    this.crystals.textContent = text;
  }

  setLives(value, max) {
    if (this.last.lives === value) return;
    this.last.lives = value;
    this.lives.textContent = '♥'.repeat(Math.max(0, value)) + '♡'.repeat(Math.max(0, max - value));
  }

  setTime(seconds) {
    const text = formatTime(seconds);
    if (this.last.time === text) return;
    this.last.time = text;
    this.time.textContent = text;
  }

  setInverted(inverted) {
    this.badge.classList.toggle('hidden', !inverted);
  }

  setTarget(label) {
    if (this.last.target === label) return;
    this.last.target = label;
    this.targetName.textContent = label;
  }

  setSlot(index) {
    this.slots.forEach((slot, i) => slot.classList.toggle('selected', i === index));
  }

  toast(text, duration = 1500) {
    this.toastEl.textContent = text;
    this.toastEl.classList.add('show');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => this.toastEl.classList.remove('show'), duration);
  }

  showGameOver({ kicker, title, text, score, crystals, total, time }) {
    this.overKicker.textContent = kicker;
    this.overTitle.textContent = title;
    this.overText.textContent = text;
    this.overScore.textContent = String(score);
    this.overCrystals.textContent = `${crystals} / ${total}`;
    this.overTime.textContent = formatTime(time);
    this.title.classList.add('hidden');
    this.gameover.classList.remove('hidden');
    this.hud.classList.add('hidden');
  }

  hideGameOver() {
    this.gameover.classList.add('hidden');
  }
}

export { formatTime };
