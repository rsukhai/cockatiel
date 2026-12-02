/**
 * ХАРАКТЕРИЗАЦІЯ, НЕ ВИМОГА (Лаб. 4, крок 01).
 * Ці тести фіксують поведінку SamplingBreaker на нульовій точці форка 7d53faf.
 * Якщо тест тут падає — спершу припускаємо, що зламали МИ.
 * Значення в expect отримані з фактичного прогону (2026-12-02, Node v24.11.1), а не виведені з коду.
 * Два тести про minimumRps: 0 спершу фіксували баг (issue #137); крок 02 його виправив і свідомо їх оновив.
 */
import { expect } from 'chai';
import { SinonFakeTimers, useFakeTimers } from 'sinon';
import { CircuitState } from '../CircuitBreakerPolicy.js';
import { SamplingBreaker } from './SamplingBreaker.js';

const minimumRpms = (b: SamplingBreaker): number => (b as any).minimumRpms;

const create = (minimumRps?: number) =>
  minimumRps === undefined
    ? new SamplingBreaker({ threshold: 0.5, duration: 10_000 })
    : new SamplingBreaker({ threshold: 0.5, duration: 10_000, minimumRps });

describe('SamplingBreaker, characterization', () => {
  let clock: SinonFakeTimers;

  beforeEach(() => {
    clock = useFakeTimers();
  });

  afterEach(() => {
    clock.restore();
  });

  // ПОВЕДІНКА: без minimumRps зберігається типовий поріг 5 / (threshold * 1000).
  // ЧОМУ: SamplingBreaker.ts#L89-L92 (гілка else); 5 / (0.5 * 1000) = 0.01.
  it('stores the default floor when minimumRps is omitted', () => {
    expect(minimumRpms(create())).to.equal(0.01);
  });

  // ПОВЕДІНКА: minimumRps: 0 зберігається як нульовий поріг (issue #137 виправлено кроком 02).
  // ОНОВЛЕНО НАВМИСНЕ: було 0.01 («нуль вважається не заданим»), стало 0, бо на рядку 87 перевірку
  // `if (minimumRps)` замінено на `if (minimumRps !== undefined)`.
  it('stores a zero floor when minimumRps is 0', () => {
    expect(minimumRpms(create(0))).to.equal(0);
  });

  // ПОВЕДІНКА: від'ємне minimumRps приймається без помилки й дає від'ємний поріг.
  // ЧОМУ: немає перевірки діапазону; -1 істинне, тож іде в minimumRps / 1000
  // (SamplingBreaker.ts#L87-L88). Чи це замір автора, не встановлено.
  it('accepts a negative minimumRps without validation', () => {
    expect(minimumRpms(create(-1))).to.equal(-0.001);
  });

  // ПОВЕДІНКА: з типовим порогом одна відмова в чистий брейкер ланцюг не відкриває.
  // ЧОМУ: `total < duration * minimumRpms` — 1 < 10000 * 0.01 — повертає false
  // (SamplingBreaker.ts#L123-L124).
  it('does not open on one failure with the default floor', () => {
    expect(create().failure(CircuitState.Closed)).to.equal(false);
  });

  // ПОВЕДІНКА: minimumRps: 0 знімає поріг: одна відмова відкриває ланцюг, як і для 0.0001 нижче.
  // ОНОВЛЕНО НАВМИСНЕ: було false, стало true — наслідок тієї самої зміни рядка 87.
  it('opens on one failure with minimumRps 0', () => {
    expect(create(0).failure(CircuitState.Closed)).to.equal(true);
  });

  // ПОВЕДІНКА: майже нульовий поріг 0.0001 відкриває ланцюг на одній відмові.
  // ЧОМУ: поріг duration * minimumRpms = 10000 * 1e-7 = 0.001, а total = 1,
  // тож перша перевірка не спрацьовує і 1 відмова > 0.5 * 1 (SamplingBreaker.ts#L123, #L130).
  it('opens on one failure with a near-zero floor of 0.0001', () => {
    expect(create(0.0001).failure(CircuitState.Closed)).to.equal(true);
  });

  // ПОВЕДІНКА: у стані, відмінному від Closed, failure() повертає true без перевірок порогів.
  // ЧОМУ: SamplingBreaker.ts#L113-L115.
  it('returns true for a failure while half-open, ignoring the floor', () => {
    expect(create().failure(CircuitState.HalfOpen)).to.equal(true);
  });

  // ПОВЕДІНКА: рівно на порозі (1 відмова з 2, threshold 0.5) ланцюг не відкривається.
  // ЧОМУ: порівняння строге `failures > threshold * total`: 1 > 0.5 * 2 хибне
  // (SamplingBreaker.ts#L130).
  it('does not open exactly at the threshold', () => {
    const b = create(0.0001);
    b.success(CircuitState.Closed);
    expect(b.failure(CircuitState.Closed)).to.equal(false);
  });

  // Тест додано після першого мутаційного прогону: мутант на рядку 73 (текст помилки замінено
  // порожнім) вижив, бо наявні тести перевіряють лише тип RangeError.
  // ПОВЕДІНКА: помилка називає недопустиме значення порога.
  // ЧОМУ: SamplingBreaker.ts#L73; текст узято з прогону 2026-12-02, а не з коду.
  it('names the invalid threshold in the RangeError message', () => {
    expect(() => new SamplingBreaker({ threshold: 2, duration: 10_000 })).to.throw(
      RangeError,
      'SamplingBreaker threshold should be between (0, 1), got 2',
    );
  });

  // Тест додано після мутанта на рядку 140 (тіло циклу скидання вікон спорожнено): наявні тести
  // перевіряли лише лічильники, а не самі вікна.
  // ПОВЕДІНКА: після успішного виклику в стані HalfOpen всі вікна обнулено, крім одного:
  // у вікні з індексом 3 лежить сам цей успіх (successes: 1, startedAt: 3000).
  // ЧОМУ: success() спершу викликає resetWindows(), потім push(true) (SamplingBreaker.ts#L99-L105);
  // скидання ставить startedAt = 0, тож push одразу перемикає на наступне вікно й запускає його
  // з поточного часу 3000. Значення взято з прогону 2026-12-02: очікувалось «усі нулі», це хибне.
  it('zeroes every window after a half-open success, then records that success', () => {
    const b = create(0.0001);
    for (let i = 0; i < 3; i++) {
      b.failure(CircuitState.Closed);
      clock.tick(1000);
    }
    b.success(CircuitState.HalfOpen);
    const empty = { startedAt: 0, failures: 0, successes: 0 };
    expect((b as any).windows.map((w: object) => ({ ...w }))).to.deep.equal([
      empty,
      empty,
      empty,
      { startedAt: 3000, failures: 0, successes: 1 },
      empty,
      empty,
      empty,
      empty,
      empty,
      empty,
    ]);
  });
});
