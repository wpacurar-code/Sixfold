/** @type {import('@commitlint/types').UserConfig} */
export default {
  extends: ['@commitlint/config-conventional'],
  rules: {
    'scope-enum': [
      1,
      'always',
      [
        'etl',
        'data',
        'domain',
        'ui',
        'app',
        'pokedex',
        'editor',
        'dock',
        'analysis',
        'card',
        'share',
        'e2e',
        'ci',
        'deps',
        'docs',
      ],
    ],
  },
};
