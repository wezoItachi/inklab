import assert from 'node:assert/strict';
import test from 'node:test';
import { privateCredentialPatterns } from '../scripts/private-content-patterns.mjs';

function matchingLabels(value: string) {
  return privateCredentialPatterns
    .filter(({ pattern }) => pattern.test(value))
    .map(({ label }) => label);
}

void test('shared credential detectors cover build output and repository scans', () => {
  const samples = new Map([
    ['私钥内容', ['-----BEGIN ', 'OPENSSH ', 'PRIVATE KEY-----'].join('')],
    ['常见访问令牌', `ghp_${'a'.repeat(24)}`],
    [
      '含凭据的数据库地址',
      [
        'postgres',
        '://',
        'user',
        ':',
        'password',
        '@',
        'example.invalid/db',
      ].join(''),
    ],
    ['包管理器认证配置', `//registry.invalid/:${'_authToken'}=abcdefgh`],
    ['云服务密钥配置', `aws_${'secret_access_key'}=${'a'.repeat(40)}`],
    ['Bearer 认证头', `Authorization: Bearer ${'a'.repeat(24)}`],
  ]);

  assert.equal(privateCredentialPatterns.length, samples.size);
  for (const [label, value] of samples) {
    assert.ok(matchingLabels(value).includes(label), label);
  }
});

void test('environment placeholders are not mistaken for committed credentials', () => {
  assert.deepEqual(
    matchingLabels('//registry.invalid/:_authToken=${NPM_TOKEN}'),
    [],
  );
  assert.deepEqual(matchingLabels('Authorization: Bearer ${API_TOKEN}'), []);
});
