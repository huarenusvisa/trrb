import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { projectMarketingVersion } from './version.mjs';
test('reads the real XcodeGen release version', () => {
  assert.equal(projectMarketingVersion(fs.readFileSync('apps/huarengongzuo-ios/project.yml', 'utf8')), '1.0.1');
});
test('accepts paired YAML scalar quotes and plain scalar', () => {
  for (const value of ["'1.0.1'", '"1.0.1"', '1.0.1']) assert.equal(projectMarketingVersion(`    MARKETING_VERSION: ${value}\n`), '1.0.1');
});
test('rejects absent, malformed, unpaired and ambiguous versions', () => {
  for (const value of ['', 'MARKETING_VERSION: nope', "MARKETING_VERSION: '1.0.1", 'MARKETING_VERSION: 1.0.1\nMARKETING_VERSION: 1.0.2']) assert.throws(() => projectMarketingVersion(value));
});
