import { Provider } from '@angular/core';

import { mulberry32 } from '../domain/parity/parity-testing';
import { SIMULATION_OPTIONS } from './simulated-monitoring-provider';

/** Deterministic simulation for tests: fixed clock and a seeded random stream that can be reset. */
export class SeededSimulation {
  private random;

  constructor(
    readonly seed: number,
    readonly now: number,
  ) {
    this.random = mulberry32(seed);
  }

  /** Restarts the random stream, e.g. before each scenario build to match the parity goldens. */
  reseed(): void {
    this.random = mulberry32(this.seed);
  }

  provide(): Provider {
    return {
      provide: SIMULATION_OPTIONS,
      useValue: { now: () => this.now, random: () => this.random() },
    };
  }
}
