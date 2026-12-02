/**
 * ТЕСТ НОВОЇ ПОВЕДІНКИ (Лаб. 4, крок 02), upstream issue #137.
 * Це ВИМОГА, а не характеризація: на нульовій точці цей файл ЧЕРВОНИЙ, і це його сенс.
 * Вхід узято з відтворення в самому issue: threshold 0.5, duration 10_000, одна відмова в чистий брейкер.
 */
import { expect } from 'chai';
import { SinonFakeTimers, useFakeTimers } from 'sinon';
import { CircuitState } from '../CircuitBreakerPolicy.js';
import { SamplingBreaker } from './SamplingBreaker.js';

describe('SamplingBreaker, issue 137', () => {
  let clock: SinonFakeTimers;

  beforeEach(() => {
    clock = useFakeTimers();
  });

  afterEach(() => {
    clock.restore();
  });

  it('issue 137: minimumRps 0 stores a zero floor', () => {
    const b = new SamplingBreaker({ threshold: 0.5, duration: 10_000, minimumRps: 0 });
    expect((b as any).minimumRpms).to.equal(0);
  });

  it('issue 137: minimumRps 0 opens the circuit on one failure', () => {
    const b = new SamplingBreaker({ threshold: 0.5, duration: 10_000, minimumRps: 0 });
    expect(b.failure(CircuitState.Closed)).to.equal(true);
  });
});
