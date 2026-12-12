const { test } = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const os = require('node:os');

const backendDir = path.resolve(__dirname, '..');
const script = `
  const root = ${JSON.stringify(backendDir)};
  const path = require('node:path');
  require(path.join(root, 'node_modules/reflect-metadata'));
  const config = require(path.join(root, 'dist/config')).default;
  const prismaPath = require.resolve(path.join(root, 'dist/shared/prisma'));
  require.cache[prismaPath] = { id: prismaPath, filename: prismaPath, loaded: true, exports: {} };
  const { CategoryController } = require(path.join(root, 'dist/app/modules/category/category.controller'));
  const { PATH_METADATA } = require(path.join(root, 'node_modules/@nestjs/common/constants'));
  console.log(JSON.stringify({ prefix: config.apiPrefix, categoryPath: Reflect.getMetadata(PATH_METADATA, CategoryController) }));
`;

function run(prefix) {
  const env = { ...process.env };
  if (prefix === undefined) delete env.API_PREFIX;
  else env.API_PREFIX = prefix;
  return spawnSync(process.execPath, ['-e', script], {
    cwd: os.tmpdir(),
    env,
    encoding: 'utf8',
  });
}

test('default and configured prefixes are applied to controller metadata', () => {
  for (const [value, expected] of [[undefined, 'api/v1'], ['/custom/v2/', 'custom/v2']]) {
    const result = run(value);
    assert.equal(result.status, 0, result.stderr);
    const output = JSON.parse(result.stdout.trim().split('\n').at(-1));
    assert.deepEqual(output, { prefix: expected, categoryPath: `${expected}/categories` });
  }
});

test('invalid API prefixes fail startup', () => {
  for (const value of ['', '/', 'api//v1', 'https://example.com/api']) {
    const result = run(value);
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /Invalid API_PREFIX/);
  }
});
