module.exports = {
  testEnvironment: 'node',
  testMatch: ['**/tests/**/*.test.js'],
  collectCoverageFrom: [
    'src/**/*.js',
    '!src/server.js',
    '!src/db/seed.js',
    '!src/config/swagger.js',
  ],
  coverageReporters: ['text', 'lcov'],
  verbose: true,
  clearMocks: true,
};
