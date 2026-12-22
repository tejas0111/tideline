import { describe, expect, it } from 'vitest';
import { runScenario, SCENARIOS, markdownTable } from '../eval/harness';

const row = (id: string) => {
  const scenario = SCENARIOS.find((s) => s.id === id);
  if (!scenario) throw new Error(`missing scenario ${id}`);
  return runScenario(scenario);
};

describe('engine evaluation invariants', () => {
  it('moves forward on steady reading and fires no blinks', () => {
    const r = row('steady-reading');
    expect(r.net).toBeGreaterThan(1.5);
    expect(r.blinks.single + r.blinks.double + r.blinks.long).toBe(0);
  });

  it('a deeper exhale moves faster than a shallow one', () => {
    // Over a fixed window the shallow exhale can integrate longer (it never
    // bottoms out), so compare instantaneous speed, which is the product claim.
    expect(row('exhale-deep').peak).toBeGreaterThan(row('exhale-shallow').peak * 1.15);
  });

  it('look-away pauses and then resumes', () => {
    const r = row('look-away');
    expect(r.pauses).toBeGreaterThanOrEqual(1);
    expect(r.resumes).toBeGreaterThanOrEqual(1);
  });

  it('poor light suppresses blink actions', () => {
    const r = row('poor-light-with-blink');
    expect(r.blinks.single + r.blinks.double + r.blinks.long).toBe(0);
  });

  it('talking brakes the page', () => {
    // Net motion is reduced compared with the same duration of steady reading.
    expect(row('talking').net).toBeLessThan(row('steady-reading').net * 0.8);
  });

  it('classifies a double blink as exactly one double', () => {
    const r = row('double-blink');
    expect(r.blinks.double).toBe(1);
    expect(r.blinks.single).toBe(0);
  });

  it('does not rewind on a normal inhale', () => {
    expect(row('inhale-normal').min).toBeGreaterThanOrEqual(-0.02);
  });

  it('rewinds only after a held full inhale', () => {
    expect(row('inhale-held').min).toBeLessThan(-0.01);
  });

  it('prints the report', () => {
    console.log(`\n${markdownTable(SCENARIOS.map(runScenario))}\n`);
    expect(true).toBe(true);
  });
});
