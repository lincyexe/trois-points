// Ressorts à amortissement critique, intégrés exactement : on peut changer de
// cible en plein vol, position et vitesse restent continues.
const EPSILON = 1e-4;

export class Springs {
  constructor(count, duration = 700) {
    this.value = new Float32Array(count);
    this.velocity = new Float32Array(count);
    this.target = new Float32Array(count);
    this.moving = false;
    this.setDuration(duration);
  }

  // `duration` (ms) : temps mis pour couvrir environ 99 % du trajet.
  setDuration(duration) {
    this.omega = duration > 0 ? 6600 / duration : Infinity;
  }

  // À appeler après avoir écrit dans `target`.
  start(duration) {
    if (duration !== undefined) this.setDuration(duration);
    if (this.omega === Infinity) this.snap();
    else this.moving = true;
  }

  snap() {
    this.value.set(this.target);
    this.velocity.fill(0);
    this.moving = false;
  }

  step(dt) {
    if (!this.moving) return false;
    const { value, velocity, target, omega } = this;
    const decay = Math.exp(-omega * dt);
    let rest = true;
    for (let i = 0; i < value.length; i++) {
      const gap = value[i] - target[i];
      const k = velocity[i] + omega * gap;
      const next = (gap + k * dt) * decay;
      velocity[i] = (velocity[i] - omega * k * dt) * decay;
      value[i] = target[i] + next;
      if (Math.abs(next) > EPSILON || Math.abs(velocity[i]) > EPSILON * omega) rest = false;
    }
    if (rest) this.snap();
    return true;
  }
}
