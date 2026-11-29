// Conventional Commits, plus a mandatory body that explains what changed and why.
// Enforced locally by Lefthook (commit-msg) and in CI on pull requests.
export default {
  extends: ['@commitlint/config-conventional'],
  rules: {
    'body-empty': [2, 'never'],
    'body-min-length': [2, 'always', 30],
    'scope-enum': [
      1,
      'always',
      [
        'dashboard',
        'portal',
        'core',
        'pipeline',
        'config',
        'catalog',
        'data',
        'docs',
        'specs',
        'ci',
        'deps',
        'repo',
      ],
    ],
  },
};
