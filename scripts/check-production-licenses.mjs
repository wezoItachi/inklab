import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const pnpmCli = process.env.npm_execpath;
if (!pnpmCli) {
  throw new Error('请通过 pnpm check:licenses 运行许可证检查。');
}
const result = spawnSync(
  process.execPath,
  [pnpmCli, 'licenses', 'list', '--prod', '--json'],
  {
    encoding: 'utf8',
    maxBuffer: 32 * 1024 * 1024,
    windowsHide: true,
  },
);

if (result.error) throw result.error;
if (result.status !== 0) {
  throw new Error(
    `无法生成生产依赖许可证清单。\n${result.stderr || result.stdout}`,
  );
}

const licenses = JSON.parse(result.stdout);
const actual = new Map(
  Object.entries(licenses).map(([license, packages]) => [
    license,
    Array.isArray(packages) ? packages.length : 0,
  ]),
);
const review = readFileSync('docs/THIRD_PARTY_LICENSES.md', 'utf8');
const documented = new Map(
  [...review.matchAll(/^\|\s*([^|]+?)\s*\|\s*(\d+)\s*\|/gm)].map(
    ([, license, count]) => [license.trim(), Number(count)],
  ),
);

const differences = [...new Set([...actual.keys(), ...documented.keys()])]
  .sort((left, right) => left.localeCompare(right))
  .flatMap((license) => {
    const actualCount = actual.get(license);
    const documentedCount = documented.get(license);
    return actualCount === documentedCount
      ? []
      : [
          `${license}: 实际 ${actualCount ?? '未检出'}，文档 ${documentedCount ?? '未登记'}`,
        ];
  });

if (differences.length) {
  throw new Error(
    `生产依赖许可证清单与人工复核表不一致：\n- ${differences.join('\n- ')}\n请重新检查许可证并更新 docs/THIRD_PARTY_LICENSES.md。`,
  );
}

console.log(
  `生产依赖许可证检查通过：${actual.size} 个许可证族、${[...actual.values()].reduce((sum, count) => sum + count, 0)} 个包版本组合与公开复核表一致。`,
);
