// Gedämpftes Pendel, halbimplizites Euler.
// theta = Winkel von der Lotrechten (positiv = nach rechts ausgelenkt).

export class Pendulum {
  constructor() {
    this.theta = 0;
    this.omega = 0;
  }

  reset(theta = 0, omega = 0) {
    this.theta = theta;
    this.omega = omega;
  }

  /**
   * @param {number} dt        Zeitschritt [s]
   * @param {object} env       { g, L, damping, latAccel } – alle in px bzw. 1/s
   *   latAccel: seitliche Beschleunigung (Neigung + Wind) [px/s^2]
   */
  step(dt, { g, L, damping, latAccel }) {
    const alpha =
      -(g / L) * Math.sin(this.theta) +
      (latAccel / L) * Math.cos(this.theta) -
      damping * this.omega;
    this.omega += alpha * dt;
    this.theta += this.omega * dt;
  }
}