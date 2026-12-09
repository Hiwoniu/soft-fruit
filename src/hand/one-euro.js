// One Euro Filter（Casiez et al. 2012）。t 单位：秒。
const alphaOf = (cutoff, dt) => {
  const tau = 1 / (2 * Math.PI * cutoff);
  return 1 / (1 + tau / dt);
};

export class OneEuro {
  constructor({ minCutoff = 1, beta = 0, dCutoff = 1 } = {}) {
    this.minCutoff = minCutoff;
    this.beta = beta;
    this.dCutoff = dCutoff;
    this.reset();
  }
  reset() {
    this.x = null;
    this.dx = 0;
    this.t = null;
  }
  filter(value, t) {
    if (this.x === null) {
      this.x = value;
      this.t = t;
      this.dx = 0;
      return value;
    }
    const dt = t - this.t;
    if (!(dt > 0)) return this.x;
    const rawD = (value - this.x) / dt;
    this.dx += alphaOf(this.dCutoff, dt) * (rawD - this.dx);
    const cutoff = this.minCutoff + this.beta * Math.abs(this.dx);
    this.x += alphaOf(cutoff, dt) * (value - this.x);
    this.t = t;
    return this.x;
  }
}

export class OneEuro2D {
  constructor(cfg) {
    this.fx = new OneEuro(cfg);
    this.fy = new OneEuro(cfg);
  }
  filter(x, y, t) {
    return [this.fx.filter(x, t), this.fy.filter(y, t)];
  }
}
