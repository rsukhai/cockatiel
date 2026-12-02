// Лаб. 4, крок 01: мутаційне тестування області «SamplingBreaker». Гілка lab4/tools, у зміну кроку 02 не потрапляє.
// Запускач-команда замість mocha-runner: проєкт збирається в ESM (dist/), а тести запускаються зі збірки.
export default {
  // область: один модуль, а не весь проєкт
  mutate: ['src/breaker/SamplingBreaker.ts'],

  testRunner: 'command',
  commandRunner: { command: 'npm run compile && npx mocha' },
  // мутанти, що не компілюються, не мають рахуватися «убитими»
  checkers: ['typescript'],
  tsconfigFile: 'tsconfig.json',
  coverageAnalysis: 'off',

  // попередній результат перевикористовується; сухий прогін усе одно відбувається
  incremental: true,
  incrementalFile: 'reports/stryker-incremental.json',

  concurrency: 2,
  timeoutMS: 30000,

  reporters: ['clear-text', 'json', 'html'],
  jsonReporter: { fileName: 'reports/mutation/mutation.json' },
  htmlReporter: { fileName: 'reports/mutation/mutation.html' },
};
