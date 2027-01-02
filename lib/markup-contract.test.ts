import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import test from 'node:test';
import ts from 'typescript';

const roots = ['app', 'components'];

void test('weapon picker backdrop closes after a complete click', () => {
  const source = readFileSync('components/weapon-picker.tsx', 'utf8');
  assert.match(source, /className="weapon-picker-backdrop"[\s\S]*?onClick=/);
  assert.doesNotMatch(
    source,
    /className="weapon-picker-backdrop"[\s\S]*?onMouseDown=/,
  );
});

void test('weapon picker preserves input method composition', () => {
  const source = readFileSync('components/weapon-picker.tsx', 'utf8');
  assert.match(
    source,
    /if \(event\.defaultPrevented \|\| event\.isComposing\) return;/,
  );
  assert.match(source, /!event\.nativeEvent\.isComposing/);
});

void test('weapon picker leaves modified navigation keys to the browser', () => {
  const source = readFileSync('components/weapon-picker.tsx', 'utf8');
  for (const modifier of ['altKey', 'ctrlKey', 'metaKey', 'shiftKey']) {
    assert.match(
      source,
      new RegExp(`event\\.${modifier}`),
      `missing ${modifier} guard`,
    );
  }
  assert.match(source, /event\.defaultPrevented/);
});

void test('public footer discloses every visible game asset class', () => {
  const source = readFileSync('app/page.tsx', 'utf8');
  assert.match(source, /所用游戏内图标与武器图片/);
  assert.match(source, /仅将这些素材用于内容辨认/);
  assert.doesNotMatch(source, /仅用于能力辨认/);
});

function collectTsxFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return collectTsxFiles(path);
    return entry.isFile() && entry.name.endsWith('.tsx') ? [path] : [];
  });
}

function getAttribute(
  node: ts.JsxOpeningLikeElement,
  name: string,
): ts.JsxAttribute | undefined {
  return node.attributes.properties.find(
    (attribute): attribute is ts.JsxAttribute =>
      ts.isJsxAttribute(attribute) && attribute.name.getText() === name,
  );
}

function getLiteralAttributeValue(attribute: ts.JsxAttribute | undefined) {
  return attribute?.initializer && ts.isStringLiteral(attribute.initializer)
    ? attribute.initializer.text
    : null;
}

void test('static accessibility ids remain unique across the application tree', () => {
  const occurrences = new Map<string, string[]>();
  for (const file of roots.flatMap(collectTsxFiles)) {
    const source = ts.createSourceFile(
      file,
      readFileSync(file, 'utf8'),
      ts.ScriptTarget.Latest,
      true,
      ts.ScriptKind.TSX,
    );
    const visit = (node: ts.Node) => {
      if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
        const id = getLiteralAttributeValue(getAttribute(node, 'id'));
        if (id) occurrences.set(id, [...(occurrences.get(id) ?? []), file]);
      }
      ts.forEachChild(node, visit);
    };
    visit(source);
  }

  assert.deepEqual(
    [...occurrences].filter(([, files]) => files.length > 1),
    [],
  );
});

void test('static accessibility relationships resolve to registered ids', () => {
  const ids = new Set<string>();
  const references: Array<{ file: string; attribute: string; id: string }> = [];
  const relationshipAttributes = [
    'aria-controls',
    'aria-describedby',
    'aria-labelledby',
  ];

  for (const file of roots.flatMap(collectTsxFiles)) {
    const source = ts.createSourceFile(
      file,
      readFileSync(file, 'utf8'),
      ts.ScriptTarget.Latest,
      true,
      ts.ScriptKind.TSX,
    );
    const visit = (node: ts.Node) => {
      if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
        const id = getLiteralAttributeValue(getAttribute(node, 'id'));
        if (id) ids.add(id);
        for (const attribute of relationshipAttributes) {
          const value = getLiteralAttributeValue(getAttribute(node, attribute));
          for (const reference of value?.split(/\s+/).filter(Boolean) ?? [])
            references.push({ file, attribute, id: reference });
        }
      }
      ts.forEachChild(node, visit);
    };
    visit(source);
  }

  assert.deepEqual(
    references.filter(({ id }) => !ids.has(id)),
    [],
  );
});

function hasLabelAncestor(node: ts.Node) {
  for (let parent = node.parent; parent; parent = parent.parent) {
    if (
      ts.isJsxElement(parent) &&
      parent.openingElement.tagName.getText() === 'label'
    )
      return true;
  }
  return false;
}

function hasInteractiveAncestor(node: ts.Node) {
  for (let parent = node.parent; parent; parent = parent.parent) {
    if (!ts.isJsxElement(parent)) continue;
    if (parent.openingElement === node) continue;
    if (['a', 'button'].includes(parent.openingElement.tagName.getText()))
      return true;
  }
  return false;
}

function hasPotentialAccessibleContent(node: ts.JsxElement): boolean {
  return node.children.some((child) => {
    if (ts.isJsxText(child)) return child.text.trim().length > 0;
    if (ts.isJsxExpression(child)) return child.expression !== undefined;
    if (ts.isJsxElement(child)) return hasPotentialAccessibleContent(child);
    if (ts.isJsxSelfClosingElement(child)) {
      if (child.tagName.getText() !== 'img') return false;
      const alt = getLiteralAttributeValue(getAttribute(child, 'alt'));
      return Boolean(alt?.trim());
    }
    return false;
  });
}

function getStaticText(node: ts.Expression | undefined) {
  return node &&
    (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node))
    ? node.text
    : null;
}

function containsExternalUrl(value: string | null) {
  return Boolean(value && /(?:^|[\s,])(?:https?:)?\/\//i.test(value.trim()));
}

function containsActiveUrlScheme(value: string | null) {
  return Boolean(value && /^\s*(?:javascript|vbscript):/i.test(value));
}

function isStaticSameOriginTarget(value: string | null) {
  return (
    value !== null &&
    !containsExternalUrl(value) &&
    !containsActiveUrlScheme(value)
  );
}

void test('browser network gate distinguishes external and same-origin targets', () => {
  assert.equal(containsExternalUrl('https://example.com/data.json'), true);
  assert.equal(containsExternalUrl('//example.com/socket'), true);
  assert.equal(
    containsExternalUrl('/local.webp 1x, https://example.com/remote.webp 2x'),
    true,
  );
  assert.equal(containsExternalUrl('/api/salmon-schedule'), false);
  assert.equal(containsExternalUrl(null), false);
  assert.equal(containsActiveUrlScheme('javascript:alert(1)'), true);
  assert.equal(containsActiveUrlScheme('  VBSCRIPT:msgbox(1)'), true);
  assert.equal(containsActiveUrlScheme('/lab#analysis'), false);
  assert.equal(containsActiveUrlScheme(null), false);
  assert.equal(isStaticSameOriginTarget('/api/salmon-schedule'), true);
  assert.equal(isStaticSameOriginTarget('api/local.json'), true);
  assert.equal(
    isStaticSameOriginTarget('https://example.com/data.json'),
    false,
  );
  assert.equal(isStaticSameOriginTarget('javascript:alert(1)'), false);
  assert.equal(isStaticSameOriginTarget(null), false);
});

void test('user-facing source labels derive the current dataset version', () => {
  const problems = roots.flatMap(collectTsxFiles).flatMap((file) => {
    const source = readFileSync(file, 'utf8');
    return /Leanny Ver\.\s*\d/i.test(source)
      ? [
          `${relative(process.cwd(), file)} hardcodes the Leanny dataset version`,
        ]
      : [];
  });
  assert.deepEqual(problems, []);
});

void test('planner persistence does not claim success unconditionally', () => {
  const source = readFileSync('components/universal-planner.tsx', 'utf8');
  assert.match(source, /persistenceStatus === 'checking'/);
  assert.match(source, /persistenceStatus === 'available'/);
  assert.match(source, /本地存储不可用，刷新后会恢复示例组合/);
  assert.match(source, /整套 57AP：/);
});

void test('planner exposes a reproducible local text summary', () => {
  const source = readFileSync('components/universal-planner.tsx', 'utf8');
  assert.match(source, /buildUniversalPlannerTextSummary/);
  assert.match(source, /复制规划摘要/);
  assert.match(source, /复制规划链接/);
  assert.match(source, /buildUniversalPlannerShareUrl/);
  assert.match(
    source,
    /aria-busy=\{copyStatus === 'copying' && copyKind === 'link'\}/,
  );
  assert.match(
    source,
    /aria-busy=\{copyStatus === 'copying' && copyKind === 'summary'\}/,
  );
  assert.match(source, /通用装备规划摘要复制失败，可以重试/);
  assert.match(source, /通用装备规划链接复制失败，可以重试/);
  assert.match(source, /此\{importedSource === 'browser'/);
  assert.match(source, /'浏览器规划' : '规划链接'/);
  assert.match(source, /当前按数据 Ver\./);
  assert.match(source, /UNIVERSAL_PLANNER_MODEL_VERSION/);
  assert.match(source, /规划规则 \$\{UNIVERSAL_PLANNER_MODEL_VERSION\}/);
  assert.match(source, /copyOperationId\.current \+= 1/);
  assert.match(source, /window\.clearTimeout\(copyResetTimer\.current\)/);
});

void test('Salmon schedule restores usable cache before live refresh', () => {
  const source = readFileSync('components/salmon-run-lab.tsx', 'utf8');
  const scheduleRequest = source.match(
    /fetch\('\/api\/salmon-schedule',[\s\S]*?\n    \}\);/,
  )?.[0];
  assert.match(scheduleRequest ?? '', /referrerPolicy: 'no-referrer'/);
  assert.doesNotMatch(scheduleRequest ?? '', /cache: 'no-store'/);
  assert.match(
    source,
    /if \(scheduleRequest\.current && acceptCachedSchedule\(\)\)\s*setStatus\('refreshing'\)/,
  );
  assert.match(source, /window\.clearTimeout\(cacheRestoreTimer\);/);
  assert.match(source, /研究轮换/);
  assert.match(source, /scheduleRotations\.map/);
  assert.match(source, /getSalmonRotationTimingLabel/);
  assert.match(source, /所选轮换开始/);
  assert.match(
    source,
    /采用\{rotationTimingLabel\.replace\('轮换', ''\)\}编成/,
  );
  assert.match(source, /把所选轮换四把武器带入下方/);
  assert.match(source, /不会自动覆盖手动编成/);
});

void test('Salmon summary copy status follows the selected rotation', () => {
  const source = readFileSync('components/salmon-run-lab.tsx', 'utf8');
  const acceptSchedule = source.match(
    /const acceptSchedule = \([\s\S]*?\n  };\n  const getScheduleStorage/,
  )?.[0];
  const selectRotation = source.match(
    /const selectScheduleRotation = \([\s\S]*?\n  };\n  const applyPressurePreset/,
  )?.[0];
  assert.match(acceptSchedule ?? '', /invalidateSummaryCopy\(\)/);
  assert.match(selectRotation ?? '', /invalidateSummaryCopy\(\)/);
  assert.match(source, /summaryCopyOperationId\.current !== operationId/);
});

void test('Salmon special-event UI keeps evidence and profile-source boundaries visible', () => {
  const source = readFileSync('components/salmon-run-lab.tsx', 'utf8');
  assert.match(source, /逐武器草案/);
  assert.match(source, /武器族默认/);
  assert.match(source, /有利线索/);
  assert.match(source, /风险线索/);
  assert.match(source, /场景待接入/);
  assert.match(source, /路线层/);
  assert.match(source, /逐图策略未接入/);
  assert.match(source, /结论以文字与置信度为准/);
  assert.match(source, /不映射胜率或其他工具分数/);
  assert.match(source, /八种特殊事件压力分布/);
  assert.match(source, /本期特殊事件标签简报/);
  assert.match(source, /SALMON_ASSESSMENT_MODEL_VERSION/);
  assert.match(source, /组队语境/);
  assert.match(source, /自由匹配／固定队待确认/);
  assert.match(source, /执行层/);
  assert.match(source, /连点／蓄力等门槛未量化/);
  assert.match(source, /标签层潜力不等于普通玩家可稳定兑现的表现/);
  assert.match(
    source,
    /当前不计算寻找金鲑鱼开阀顺序、狂潮站位或烤架鱼引导路线/,
  );
  assert.match(source, /这些结论必须绑定地图、潮位与版本/);
  assert.match(source, /EX WAVE 与白天普通 WAVE\s+不属于这八种黑夜特殊事件/);
  assert.match(source, /eventBriefing\.headline/);
  assert.match(source, /eventBriefing\.detail/);
  assert.match(source, /任务候选/);
  assert.match(source, /标签候选覆盖/);
  assert.doesNotMatch(source, />\s*已覆盖\s*</);
  assert.match(source, /按标签匹配，非固定分工/);
  assert.match(source, /getSalmonTaskCoverage/);
  assert.match(source, /当前标签无明确候选/);
  assert.match(source, /同标签模型相对判断/);
  assert.match(source, /compositionAssessment\.boundary/);
  assert.match(source, /开工前确认/);
  assert.match(source, /item\.label/);
  assert.match(source, /eventToneCounts\.easy/);
  assert.match(source, /eventToneCounts\.hard/);
  assert.match(source, /event\.profileBasis/);
  assert.match(source, /event\.confidence === 'medium'/);
  assert.match(source, /查看四武器职责线索/);
  assert.match(source, /event\.weaponTasks\.map/);
  assert.match(source, /item\.tasks\.join\(' · '\)/);
  assert.match(source, /key=\{`\$\{item\.weaponId\}-\$\{index\}`\}/);
  assert.match(source, /复制实验摘要/);
  assert.match(source, /buildSalmonExperimentSummary/);
  assert.match(source, /特殊事件实验与证据操作/);
  assert.match(
    source,
    /getSalmonEventEvidenceSubmissionUrl\(event\.name,\s*\{/,
  );
  assert.match(source, /rotationWindow:\s*rotation/);
  assert.match(
    source,
    /compositionMatchesRotation:\s*rotationCompositionMatches/,
  );
  assert.match(source, /rotationHasRandomWeapons:\s*hasRandomLiveWeapons/);
  assert.match(source, /hasRandomWeapons:\s*hasRandomLiveWeapons/);
  assert.match(source, /weapons:\s*selected\.map/);
  assert.match(source, /href=\{`#salmon-event-\$\{item\.eventId\}`\}/);
  assert.match(source, /id=\{`salmon-event-\$\{event\.id\}`\}/);
  assert.match(
    source,
    /查看仍沿用武器族默认的 \{fallbackSalmonProfiles\.length\} 把武器/,
  );
  assert.match(source, /prioritizeSalmonProfileBacklog/);
  assert.match(source, /orderedFallbackProfiles\.map/);
  assert.match(source, /selectedFallbackIds\.has\(weapon\.id\)/);
  assert.match(source, /当前编成内的缺口会优先置顶/);
  assert.match(source, /<b>当前编成<\/b>/);
  assert.match(source, /<small>\{weapon\.family\}<\/small>/);
  assert.match(source, /提交此关场景／路线证据/);
  assert.match(source, /提交场景／路线证据/);
  assert.match(
    source,
    /游戏内打工剧本分享代码，可附在证据表单中帮助重现作业条件/,
  );
  assert.match(source, /aria-live="polite"/);
});

void test('unsupported Salmon action profiles expose their exact blocker', () => {
  const source = readFileSync('components/salmon-run-lab.tsx', 'utf8');
  assert.match(source, /@\/lib\/salmon-action-profile-blocks/);
  assert.doesNotMatch(source, /@\/lib\/salmon-action-profile-audit/);
  assert.match(source, /getSalmonActionProfileBlock\(weapon\.name\)/);
  assert.match(
    source,
    /getSalmonActionProfileBlock\(selected\[index\]\.name\)/,
  );
  assert.match(source, /blockedWeapons: selected\.flatMap/);
  assert.match(source, /完整动作周期待核验/);
  assert.match(source, /不使用其他武器的参数代算/);
});

void test('Salmon target results bind both action counts to named attack patterns', () => {
  const source = readFileSync('components/salmon-run-lab.tsx', 'utf8');
  assert.match(source, /selectedTarget\.healthExpression/);
  assert.match(source, /参考构成/);
  assert.match(source, /极限手法 · \{solution\.performance\.limit\.label\}/);
  assert.match(source, /日常手法\s*·/);
  assert.match(source, /\{solution\.performance\.routine\.label\}/);
  assert.match(
    source,
    /\{solution\.routine\.damageEquivalent\.toFixed\(2\)\}[\s\S]{0,40}次动作等价/,
  );
  assert.match(
    source,
    /实际 \{solution\.routine\.requiredActions\}[\s\S]{0,40}次/,
  );
  assert.match(source, /\{solution\.routine\.totalDamage\}/);
  assert.match(source, /\{solution\.routine\.overkill\}/);
});

void test('global persistence warning stays accurate for partial failures', () => {
  const page = readFileSync('app/page.tsx', 'utf8');
  assert.match(page, /部分本地保存不可用/);
  assert.match(page, /已从分享链接导入比较武器、排序目标与检查部位/);
  assert.match(page, /通用规划链接无效或与单套配装链接冲突/);
  assert.match(page, /className={`lab-restore-notice/);
  assert.match(page, /restoreNotice\?\.includes\('invalid'\)/);
  assert.match(page, /setSyncPlannerShareUrl\(true\)/);
  assert.match(page, /buildUniversalPlannerShareUrl\(window\.location\.href/);
  assert.match(page, /setImportedPlannerShare\(undefined\)/);
  assert.doesNotMatch(
    page,
    /storageStatus === 'unavailable'[\s\S]{0,160}本次编辑不会自动保存/,
  );
});

void test('battle laboratory exposes a reproducible text summary beside the raw link', () => {
  const source = readFileSync('app/page.tsx', 'utf8');
  assert.match(source, /buildLoadoutTextSummary/);
  assert.match(source, /import\('@\/lib\/loadout-summary'\)/);
  assert.match(source, /loadout summary module timeout/);
  assert.match(source, /配装摘要只在本机生成/);
  assert.match(source, /请检查浏览器剪贴板权限后重试/);
  assert.doesNotMatch(source, /请检查网络或剪贴板权限后重试/);
  assert.doesNotMatch(
    source,
    /import \{ buildLoadoutTextSummary \} from '@\/lib\/loadout-summary'/,
  );
  assert.match(source, /copyLoadoutSummary/);
  assert.match(source, /复制配装摘要/);
  assert.match(source, /summaryCopyStatus === 'copying'/);
  assert.match(source, /aria-busy=\{summaryCopyStatus === 'copying'\}/);
  assert.match(source, /配装摘要另含主副特、逐槽、能力合计与完整配装分析快照/);
});

void test('battle laboratory distinguishes Ability Doubler effective AP from physical slots', () => {
  const page = readFileSync('app/page.tsx', 'utf8');
  const summary = readFileSync('lib/loadout-summary.ts', 'utf8');
  assert.match(page, /calculateEffectiveAbilityTotals\(slots\)/);
  assert.match(page, /rawTotals\.find/);
  assert.match(page, /槽位 \{equippedAp\} \/ 57 AP/);
  assert.match(page, /生效 \$\{effectiveAp\} AP/);
  assert.match(page, /倍增后生效 \$\{effectiveAp\} AP/);
  assert.match(page, /`槽位\$\{equippedAp\}AP`/);
  assert.match(page, /`生效\$\{effectiveAp\}AP`/);
  assert.match(page, /现有槽位 \{equippedAp\}AP/);
  assert.match(page, /`、生效 \$\{effectiveAp\}AP`/);
  assert.match(page, />倍增后</);
  assert.match(page, /totals: totals\.map/);
  assert.match(page, /effectiveApBonus:/);
  assert.match(summary, /服装追加能力已按 2 倍计入/);
});

void test('battle laboratory presents unreviewed weapon roles through the public fallback', () => {
  const page = readFileSync('app/page.tsx', 'utf8');
  const planner = readFileSync('components/universal-planner.tsx', 'utf8');
  assert.match(page, /getWeaponDisplayRole\(weapon\)/);
  assert.match(page, /reviewedWeaponRoleCount/);
  assert.match(page, /把个体定位已复核/);
  assert.match(page, /已复核定位标签/);
  assert.match(
    page,
    /使用武器族、已复核个体定位与已核对套装，不含外部或内测样本/,
  );
  assert.match(page, /仅使用武器族与已核对套装；个体打法定位尚未复核/);
  assert.match(page, /分析上下文已随当前武器与套装同步/);
  assert.doesNotMatch(page, />分析上下文已由 weaponId 驱动</);
  assert.match(planner, /getWeaponDisplayRole\(weapon\)/);
  assert.doesNotMatch(page, /<span>\{weapon\.role\}<\/span>/);
  assert.doesNotMatch(planner, /\{weapon\.family\} · \{weapon\.role\}/);
});

void test('main weapon results disclose partial model inputs without filling gaps', () => {
  const source = readFileSync(
    'components/main-weapon-efficiency-panel.tsx',
    'utf8',
  );
  assert.match(source, /labModel\.analysis\.verifiedInputCount/);
  assert.match(source, /labModel\.modelInputCount/);
  assert.match(source, /主要武器输出动作与击倒数/);
  assert.doesNotMatch(source, />主要武器效率与射击数</);
  assert.match(source, /已接入输入/);
  assert.match(source, /缺失项不会按 0/);
  assert.match(source, /同类武器数值补齐/);
  assert.match(source, /“主武参数覆盖”为准/);
});

void test('loadout context separates equipped state from evidence state', () => {
  const source = readFileSync(
    'components/loadout-context-analysis.tsx',
    'utf8',
  );
  assert.match(source, /equipped: '已装备'/);
  assert.match(source, /配装状态：/);
  assert.match(source, /证据状态：/);
  assert.match(source, /已核对＋固定规则/);
  assert.match(source, /aria-label="筛选六区分析指标"/);
  assert.match(source, /aria-pressed=\{effectiveEvidenceFilter === id\}/);
  assert.match(source, /disabled=\{id !== 'all' && metricCount === 0\}/);
  assert.match(
    source,
    /className="context-evidence-filter-status" aria-live="polite"/,
  );
  assert.match(source, /selectedFilterCount === 0/);
});

void test('lab shortcuts focus stable destinations without changing the share URL', () => {
  const page = readFileSync('app/page.tsx', 'utf8');
  for (const id of [
    'loadout-editor',
    'loadout-results',
    'ability-analysis',
    'loadout-context',
  ]) {
    assert.ok(page.includes("['" + id + "',"));
    assert.equal(page.split('id="' + id + '"').length, 2);
    assert.ok(
      page
        .split('id="' + id + '"')[1]
        .split('>')[0]
        .includes('tabIndex={-1}'),
    );
  }
  const handler = page.slice(
    page.indexOf('function jumpToLabSection'),
    page.indexOf('export default function Home'),
  );
  assert.match(handler, /focus\(\{ preventScroll: true \}\)/);
  assert.match(handler, /scrollIntoView/);
  assert.doesNotMatch(handler, /location|history/);
  const overview = readFileSync(
    'components/loadout-context-analysis.tsx',
    'utf8',
  );
  assert.doesNotMatch(overview, /<dl>/);
  assert.match(overview, /<b>\{metricCount\}<\/b>/);
});

void test('skip link preserves the active laboratory section', () => {
  const page = readFileSync('app/page.tsx', 'utf8');
  assert.match(
    page,
    /className="skip-link"[\s\S]{0,180}event\.preventDefault\(\);[\s\S]{0,100}focusWorkspaceStart\(\);/,
  );
});

void test('nested Salmon anchors keep their section and restore their target', () => {
  const pageSource = readFileSync('app/page.tsx', 'utf8');
  const salmonSource = readFileSync('components/salmon-run-lab.tsx', 'utf8');
  assert.match(
    pageSource,
    /if \(!getNestedPageAnchorId\(hash\)\) focusWorkspaceStart/,
  );
  assert.match(salmonSource, /anchorId\?\.startsWith\('salmon-event-'\)/);
  assert.match(salmonSource, /document\.getElementById\(anchorId\)/);
  assert.match(
    salmonSource,
    /target\?\.scrollIntoView\(\{ block: 'start' \}\)/,
  );
  assert.match(salmonSource, /target\?\.focus\(\{ preventScroll: true \}\)/);
  assert.match(salmonSource, /window\.addEventListener\('hashchange'/);
  assert.match(salmonSource, /anchoredEventId === event\.id/);
});

void test('enabling Salmon pressure strategies also upgrades reproducible sharing', () => {
  const salmonSource = readFileSync('components/salmon-run-lab.tsx', 'utf8');
  const shareQuerySource = readFileSync('lib/salmon-share-query.ts', 'utf8');
  const pressureProtocol = readFileSync(
    'docs/verification/Salmon-pressure-v12.0.0.md',
    'utf8',
  );
  const disabledStrategyButtons = [
    ...salmonSource.matchAll(
      /disabled\s+className=\{pressureStrategy === '(?:synchronized|staggered)'/g,
    ),
  ].length;
  if (disabledStrategyButtons < 2) assert.match(shareQuerySource, /srs/);
  else assert.equal(disabledStrategyButtons, 2);
  assert.match(pressureProtocol, /可复现实验链接编码所选压力手法/);
  assert.match(pressureProtocol, /既有链接按明确的默认手法兼容/);
});

void test('editing an imported Salmon experiment clears stale version warnings', () => {
  const source = readFileSync('components/salmon-run-lab.tsx', 'utf8');
  const synchronization = source.match(
    /if \(!importedShareSignature\.current\)[\s\S]*?\n  }, \[customTargetHealth, selectedIds, targetId\]\);/,
  )?.[0];
  assert.match(synchronization ?? '', /tryReplaceHistoryUrl/);
  assert.match(synchronization ?? '', /setSharedDataVersion\(DATA_VERSION\)/);
  assert.match(
    synchronization ?? '',
    /setSharedAssessmentModelVersion\(SALMON_ASSESSMENT_MODEL_VERSION\)/,
  );
  assert.match(
    synchronization ?? '',
    /setSharedPressureModelVersion\(SALMON_MODEL_VERSION\)/,
  );
});

void test('motion practice leaves modified shortcuts to the browser', () => {
  const source = readFileSync('components/motion-lab.tsx', 'utf8');
  assert.match(source, /e\.defaultPrevented/);
  assert.match(source, /e\.isComposing/);
  assert.match(source, /event\.defaultPrevented/);
  assert.match(source, /event\.nativeEvent\.isComposing/);
  for (const modifier of ['altKey', 'ctrlKey', 'metaKey', 'shiftKey'])
    assert.match(source, new RegExp(`e\\.${modifier}`));
  for (const modifier of ['altKey', 'ctrlKey', 'metaKey', 'shiftKey'])
    assert.match(source, new RegExp(`event\\.${modifier}`));
});

void test('motion practice thresholds remain separate from verified game mechanics', () => {
  const source = readFileSync('components/motion-lab.tsx', 'utf8');
  assert.match(source, /ROLL_REVERSE_MIN_DEGREES/);
  assert.match(source, /ROLL_JUMP_WINDOW_MS/);
  assert.match(source, /本站练习目标/);
  assert.match(source, /不代表已核验的游戏触发窗口/);
  assert.doesNotMatch(source, /练习窗 ≤ 350ms/);
});

void test('laboratory mode switch waits for local state restoration', () => {
  const page = readFileSync('app/page.tsx', 'utf8');
  const stylesheet = readFileSync('app/globals.css', 'utf8');
  assert.match(
    page,
    /<fieldset[\s\S]*?className="lab-switch"[\s\S]*?disabled=\{!localReady\}[\s\S]*?aria-busy=\{!localReady\}/,
  );
  assert.match(stylesheet, /\.lab-switch\[disabled\] button\s*\{/);
  assert.match(
    page,
    /className="workspace analyzer-workspace"[\s\S]*?inert=\{!localReady\}[\s\S]*?aria-busy=\{!localReady\}/,
  );
  assert.match(stylesheet, /\.analyzer-workspace\[inert\]\s*\{/);
  assert.match(page, /已恢复此浏览器上次保存的通用规划条件/);
  assert.match(page, /restoredPlanner && savedLabMode === 'planner'/);
});

void test('native controls and images preserve baseline markup contracts', () => {
  const problems: string[] = [];
  for (const file of roots.flatMap(collectTsxFiles)) {
    const source = readFileSync(file, 'utf8');
    const label = relative(process.cwd(), file);
    const literalIds = new Set(
      [...source.matchAll(/\bid=["']([^"']+)["']/g)].map((match) => match[1]),
    );
    const sourceFile = ts.createSourceFile(
      file,
      source,
      ts.ScriptTarget.Latest,
      true,
      ts.ScriptKind.TSX,
    );
    const inspect = (node: ts.Node) => {
      const line =
        sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile))
          .line + 1;
      if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
        const tag = node.tagName.getText(sourceFile);
        const role = getLiteralAttributeValue(getAttribute(node, 'role'));
        if (getAttribute(node, 'dangerouslySetInnerHTML'))
          problems.push(`${label}:${line} 禁止注入原始 HTML`);
        if (['embed', 'object'].includes(tag))
          problems.push(`${label}:${line} 禁止可执行嵌入对象`);
        if (tag === 'button' && !getAttribute(node, 'type'))
          problems.push(`${label}:${line} button 缺少显式 type`);
        if (
          ['a', 'button', 'input', 'select', 'textarea'].includes(tag) &&
          hasInteractiveAncestor(node)
        )
          problems.push(`${label}:${line} 原生交互控件禁止相互嵌套`);
        if (
          ['button', 'checkbox', 'link', 'radio', 'switch', 'tab'].includes(
            role ?? '',
          ) &&
          !['a', 'button', 'input'].includes(tag)
        )
          problems.push(`${label}:${line} 应使用原生交互控件而非 role=${role}`);
        if (
          tag === 'button' &&
          ts.isJsxOpeningElement(node) &&
          !getAttribute(node, 'aria-label') &&
          !getAttribute(node, 'aria-labelledby') &&
          !getAttribute(node, 'title') &&
          ts.isJsxElement(node.parent) &&
          !hasPotentialAccessibleContent(node.parent)
        )
          problems.push(`${label}:${line} button 缺少可访问名称`);
        if (
          tag === 'a' &&
          ts.isJsxOpeningElement(node) &&
          !getAttribute(node, 'aria-label') &&
          !getAttribute(node, 'aria-labelledby') &&
          !getAttribute(node, 'title') &&
          ts.isJsxElement(node.parent) &&
          !hasPotentialAccessibleContent(node.parent)
        )
          problems.push(`${label}:${line} link 缺少可访问名称`);
        if (tag === 'img') {
          if (!getAttribute(node, 'alt'))
            problems.push(`${label}:${line} img 缺少 alt`);
          if (getAttribute(node, 'onError') && !getAttribute(node, 'onLoad'))
            problems.push(
              `${label}:${line} 可回退图片缺少成功载入后的恢复处理`,
            );
        }
        if (
          tag === 'input' &&
          getLiteralAttributeValue(getAttribute(node, 'placeholder'))?.includes(
            '搜索',
          )
        ) {
          if (getLiteralAttributeValue(getAttribute(node, 'type')) !== 'search')
            problems.push(`${label}:${line} 搜索输入缺少 search 类型`);
          if (
            getLiteralAttributeValue(getAttribute(node, 'enterKeyHint')) !==
            'search'
          )
            problems.push(`${label}:${line} 搜索输入缺少搜索键盘提示`);
          if (
            getLiteralAttributeValue(getAttribute(node, 'autoComplete')) !==
            'off'
          )
            problems.push(`${label}:${line} 搜索输入没有关闭自动补全`);
          if (!getAttribute(node, 'aria-controls'))
            problems.push(`${label}:${line} 搜索输入没有关联结果区域`);
          if (!getAttribute(node, 'aria-describedby'))
            problems.push(`${label}:${line} 搜索输入没有关联结果数量`);
          for (const name of ['aria-controls', 'aria-describedby']) {
            const reference = getLiteralAttributeValue(
              getAttribute(node, name),
            );
            if (
              reference &&
              reference.split(/\s+/).some((id) => !literalIds.has(id))
            )
              problems.push(
                `${label}:${line} 搜索输入的 ${name} 没有同文件静态目标`,
              );
          }
        }
        if (
          tag === 'dialog' &&
          !getAttribute(node, 'aria-label') &&
          !getAttribute(node, 'aria-labelledby')
        )
          problems.push(`${label}:${line} dialog 缺少可访问名称`);
        if (
          tag === 'summary' &&
          ts.isJsxOpeningElement(node) &&
          ts.isJsxElement(node.parent) &&
          !hasPotentialAccessibleContent(node.parent)
        )
          problems.push(`${label}:${line} summary 缺少可访问名称`);
        if (
          ['audio', 'iframe', 'img', 'script', 'source', 'video'].includes(
            tag,
          ) &&
          [
            getLiteralAttributeValue(getAttribute(node, 'src')),
            getLiteralAttributeValue(getAttribute(node, 'srcSet')),
          ].some(containsExternalUrl)
        )
          problems.push(`${label}:${line} 嵌入资源必须使用同源地址`);
        if (
          tag === 'link' &&
          containsExternalUrl(
            getLiteralAttributeValue(getAttribute(node, 'href')),
          )
        )
          problems.push(`${label}:${line} link 资源必须使用同源地址`);
        if (
          tag === 'form' &&
          containsExternalUrl(
            getLiteralAttributeValue(getAttribute(node, 'action')),
          )
        )
          problems.push(`${label}:${line} form 提交必须使用同源地址`);
        if (
          ['button', 'input'].includes(tag) &&
          containsExternalUrl(
            getLiteralAttributeValue(getAttribute(node, 'formAction')),
          )
        )
          problems.push(`${label}:${line} formAction 必须使用同源地址`);
        if (
          tag === 'a' &&
          containsActiveUrlScheme(
            getLiteralAttributeValue(getAttribute(node, 'href')),
          )
        )
          problems.push(`${label}:${line} 链接禁止使用可执行 URL 协议`);
        if (
          ['input', 'select', 'textarea'].includes(tag) &&
          !getAttribute(node, 'aria-label') &&
          !getAttribute(node, 'aria-labelledby') &&
          !hasLabelAncestor(node)
        )
          problems.push(`${label}:${line} ${tag} 缺少可访问标签`);
        if (
          tag === 'a' &&
          getLiteralAttributeValue(getAttribute(node, 'target')) === '_blank'
        ) {
          const rel = getLiteralAttributeValue(getAttribute(node, 'rel')) ?? '';
          const tokens = new Set(rel.split(/\s+/));
          if (!tokens.has('noreferrer'))
            problems.push(`${label}:${line} 新窗口链接缺少 noreferrer`);
          if (!tokens.has('noopener') && !tokens.has('noreferrer'))
            problems.push(`${label}:${line} 新窗口链接缺少窗口隔离`);
          if (!getAttribute(node, 'aria-label'))
            problems.push(`${label}:${line} 新窗口链接没有说明打开方式`);
        }
      }
      if (
        ts.isCallExpression(node) &&
        ts.isIdentifier(node.expression) &&
        node.expression.text === 'eval'
      )
        problems.push(`${label}:${line} 禁止 eval`);
      if (
        ts.isNewExpression(node) &&
        ts.isIdentifier(node.expression) &&
        node.expression.text === 'Function'
      )
        problems.push(`${label}:${line} 禁止动态 Function`);
      if (
        ts.isBinaryExpression(node) &&
        node.operatorToken.kind === ts.SyntaxKind.EqualsToken &&
        ts.isPropertyAccessExpression(node.left) &&
        node.left.name.text === 'innerHTML'
      )
        problems.push(`${label}:${line} 禁止写入 innerHTML`);
      if (
        ts.isCallExpression(node) &&
        ts.isPropertyAccessExpression(node.expression) &&
        node.expression.expression.getText(sourceFile) === 'document' &&
        node.expression.name.text === 'write'
      )
        problems.push(`${label}:${line} 禁止 document.write`);
      if (
        ts.isCallExpression(node) &&
        ts.isIdentifier(node.expression) &&
        node.expression.text === 'fetch'
      ) {
        const target = getStaticText(node.arguments[0]);
        if (!isStaticSameOriginTarget(target))
          problems.push(
            `${label}:${line} 浏览器 fetch 必须使用可静态审计的同源接口`,
          );
        const init = node.arguments[1];
        const referrerPolicy = ts.isObjectLiteralExpression(init)
          ? init.properties.find(
              (property): property is ts.PropertyAssignment =>
                ts.isPropertyAssignment(property) &&
                property.name.getText(sourceFile) === 'referrerPolicy',
            )
          : undefined;
        if (getStaticText(referrerPolicy?.initializer) !== 'no-referrer')
          problems.push(
            `${label}:${line} 浏览器 fetch 必须关闭 referrer，避免分享参数进入接口日志`,
          );
      }
      if (
        ts.isCallExpression(node) &&
        ts.isPropertyAccessExpression(node.expression) &&
        node.expression.expression.getText(sourceFile) === 'navigator' &&
        node.expression.name.text === 'sendBeacon'
      ) {
        const target = getStaticText(node.arguments[0]);
        if (!isStaticSameOriginTarget(target))
          problems.push(
            `${label}:${line} 浏览器 sendBeacon 必须使用可静态审计的同源接口`,
          );
      }
      if (
        ts.isNewExpression(node) &&
        ts.isIdentifier(node.expression) &&
        ['EventSource', 'WebSocket'].includes(node.expression.text)
      ) {
        const target = getStaticText(node.arguments?.[0]);
        if (!isStaticSameOriginTarget(target))
          problems.push(
            `${label}:${line} 浏览器 ${node.expression.text} 必须使用可静态审计的同源接口`,
          );
      }
      ts.forEachChild(node, inspect);
    };
    inspect(sourceFile);
  }
  assert.deepEqual(problems, []);
});

void test('movement preview compares against equipped AP and uses the existing movement model', () => {
  const panel = readFileSync('components/movement-speed-panel.tsx', 'utf8');
  const readout = readFileSync('components/ability-readout.tsx', 'utf8');
  assert.match(readout, /isPreview \? equippedAp : 0/);
  assert.match(
    panel,
    /analyzeMovementSpeed\(\{[^}]*ap: value,[^}]*hasNinjaSquid/,
  );
  assert.match(readout, /type="range"[\s\S]*?max=\{MAX_ABILITY_POINTS\}/);
  assert.match(readout, /representableAbilityPoints\.includes\(ap\)/);
  assert.match(readout, /ref=\{sliderRef\}\s+type="range"/);
  assert.match(
    readout,
    /clearPreview\(\);\s+sliderRef\.current\?\.focus\(\{ preventScroll: true \}\);[\s\S]*?恢复配装值/,
  );
  assert.doesNotMatch(readout, /setSlots|localStorage/);
});

void test('salmon matrix and action bars keep candidate slots and unavailable models distinct', () => {
  const source = readFileSync('components/salmon-run-lab.tsx', 'utf8');
  assert.match(source, /item.slot === index \+ 1/);
  assert.match(source, /candidate\?\.profileSource === 'family-default'/);
  assert.match(source, /solution\[mode\]\.requiredActions\s*\/\s*actionScale/);
  assert.match(source, /当前四把武器的动作参数均待核验/);
  assert.match(source, /未计入动作耗时/);
});

void test('opening an example clears the previous share notice and version attribution', () => {
  const page = readFileSync('app/page.tsx', 'utf8');
  const openScheme = page.match(/const openScheme = \([\s\S]*?\n  \};/)?.[0];
  assert.ok(openScheme);
  assert.match(openScheme, /setRestoreNotice\(null\)/);
  assert.match(openScheme, /setImportedShare\(undefined\)/);
});
