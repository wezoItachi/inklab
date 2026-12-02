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
const SHARP_RUNTIME_FAMILY =
  'Sharp native runtime (Apache-2.0 + LGPL-3.0-or-later)';
const sharpRuntimePackages = [];
const actual = new Map();

for (const [license, packages] of Object.entries(licenses)) {
  const reviewedPackages = Array.isArray(packages) ? packages : [];
  const remainingPackages = reviewedPackages.filter((item) => {
    const isSharpRuntime =
      item &&
      typeof item === 'object' &&
      typeof item.name === 'string' &&
      item.name.startsWith('@img/sharp-');
    if (isSharpRuntime) sharpRuntimePackages.push({ license, name: item.name });
    return !isSharpRuntime;
  });
  if (remainingPackages.length) actual.set(license, remainingPackages.length);
}

const sharpRuntimeSignature = [
  ...new Set(sharpRuntimePackages.map(({ license }) => license)),
]
  .sort((left, right) => left.localeCompare(right))
  .join(' + ');
const sharpRuntimeIsReviewed =
  (sharpRuntimeSignature === 'Apache-2.0 AND LGPL-3.0-or-later' &&
    sharpRuntimePackages.length === 1) ||
  (sharpRuntimeSignature === 'Apache-2.0 + LGPL-3.0-or-later' &&
    sharpRuntimePackages.length === 2);
if (!sharpRuntimeIsReviewed) {
  throw new Error(
    `Sharp 平台运行时许可证组合尚未复核：${sharpRuntimeSignature || '未检出'}（${sharpRuntimePackages.length} 个包）。`,
  );
}
actual.set(SHARP_RUNTIME_FAMILY, 1);
const review = readFileSync('docs/THIRD_PARTY_LICENSES.md', 'utf8');
const documented = new Map(
  [...review.matchAll(/^\|\s*([^|]+?)\s*\|\s*([^|]+?)\s*\|/gm)].flatMap(
    ([, license, countCell]) => {
      const normalizedLicense = license.trim();
      if (
        normalizedLicense === 'SPDX / 上游声明' ||
        /^-+$/.test(normalizedLicense)
      ) {
        return [];
      }
      const commonCount = countCell.trim().match(/^\d+$/);
      if (commonCount) {
        return [[normalizedLicense, Number(commonCount[0])]];
      }
      const platformCounts = countCell
        .trim()
        .match(/^(\d+)（Linux）／(\d+)（Windows）$/);
      if (platformCounts) {
        if (process.platform === 'linux') {
          return [[normalizedLicense, Number(platformCounts[1])]];
        }
        if (process.platform === 'win32') {
          return [[normalizedLicense, Number(platformCounts[2])]];
        }
        throw new Error(
          `生产依赖许可证数量尚未复核 ${process.platform} 平台：${normalizedLicense}。`,
        );
      }
      throw new Error(
        `无法解析生产依赖许可证复核数量：${normalizedLicense} = ${countCell.trim()}。`,
      );
    },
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
