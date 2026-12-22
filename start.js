const concurrently = require('concurrently');

const { result } = concurrently(
  ['backend', 'vite', 'electron'].map(name => ({
    name,
    command: 'npm run start:' + name,
  })),
  { killOthers: ['failure', 'success'], successCondition: 'first', prefixColors: ['cyan', 'yellow', 'magenta'] }
);

result.catch(() => { process.exitCode = 1; });
