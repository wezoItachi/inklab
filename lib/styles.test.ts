import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

function getRuleColor(stylesheet: string, selector: string) {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const rule = stylesheet.match(new RegExp(`${escaped}\\s*\\{([^}]*)\\}`, 's'));
  assert.ok(rule, `${selector} must have a CSS rule`);
  const color = rule[1].match(/(?:^|;)\s*color:\s*(#[\da-f]{6})/i)?.[1];
  assert.ok(color, `${selector} must have an explicit six-digit text color`);
  return color;
}

function contrastRatio(foreground: string, background: string) {
  const luminance = (color: string) => {
    const channels = color
      .slice(1)
      .match(/.{2}/g)!
      .map((channel) => Number.parseInt(channel, 16) / 255)
      .map((channel) =>
        channel <= 0.04045
          ? channel / 12.92
          : ((channel + 0.055) / 1.055) ** 2.4,
      );
    return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
  };
  const foregroundLuminance = luminance(foreground);
  const backgroundLuminance = luminance(background);
  return (
    (Math.max(foregroundLuminance, backgroundLuminance) + 0.05) /
    (Math.min(foregroundLuminance, backgroundLuminance) + 0.05)
  );
}

void test('custom laboratory styles do not auto-generate unused utility classes', () => {
  const stylesheet = readFileSync('app/globals.css', 'utf8');
  assert.match(stylesheet, /^@import 'tailwindcss' source\(none\);/);
});

void test('every referenced CSS custom property is declared', () => {
  const stylesheet = readFileSync('app/globals.css', 'utf8');
  const declared = new Set(
    [...stylesheet.matchAll(/(--[a-z0-9-]+)\s*:/gi)].map((match) => match[1]),
  );
  const referenced = new Set(
    [...stylesheet.matchAll(/var\((--[a-z0-9-]+)/gi)].map((match) => match[1]),
  );
  const missing = [...referenced].filter((name) => !declared.has(name)).sort();
  assert.deepEqual(missing, []);
});

void test('loaded weapon artwork hides its fallback', () => {
  const stylesheet = readFileSync('app/globals.css', 'utf8');
  for (const pattern of [
    /\.weapon-image-placeholder img:not\(\[hidden\]\) \+ strong\s*\{[^}]*display:\s*none/,
    /\.build-weapon-visual \.build-main-image:not\(\[hidden\]\) \+ span\s*\{[^}]*display:\s*none/,
    /\.planner-weapon-image img:not\(\[hidden\]\) \+ b\s*\{[^}]*display:\s*none/,
  ]) {
    assert.match(stylesheet, pattern);
  }
  assert.match(
    stylesheet,
    /\.weapon-image-placeholder img\[hidden\] ~ em\s*\{[^}]*display:\s*none/,
  );
  const adjacencyContracts = [
    {
      file: 'app/page.tsx',
      pattern:
        /src=\{getMainWeaponAssetUrl\(weapon\.id\)\}[\s\S]{0,600}?\/>\s*<strong>主武器图片暂不可用<\/strong>/,
    },
    {
      file: 'components/scheme-library.tsx',
      pattern:
        /className="build-main-image"[\s\S]{0,700}?\/>\s*<span aria-hidden="true">/,
    },
    {
      file: 'components/universal-planner.tsx',
      pattern:
        /src=\{getMainWeaponAssetUrl\(weapon\.id\)\}[\s\S]{0,600}?\/>\s*<b>/,
    },
  ] as const;
  for (const { file, pattern } of adjacencyContracts)
    assert.match(
      readFileSync(file, 'utf8'),
      pattern,
      `${file}: loaded image must remain adjacent to its fallback`,
    );
});

void test('planner add control does not squeeze its section heading', () => {
  const stylesheet = readFileSync('app/globals.css', 'utf8');
  assert.match(
    stylesheet,
    /\.weapon-picker-trigger\.planner-add-weapon\s*\{[^}]*flex:\s*none[^}]*width:\s*auto/,
  );
  assert.match(
    stylesheet,
    /\.planner-controls > \.title:first-of-type\s*\{[^}]*margin-top:\s*0/,
  );
  assert.match(
    stylesheet,
    /\.result-kicker button\s*\{[^}]*min-height:\s*32px[^}]*font-size:\s*9px/,
  );
});

void test('laboratory motion respects the browser reduction preference', () => {
  const stylesheet = readFileSync('app/globals.css', 'utf8');
  assert.match(stylesheet, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(stylesheet, /transition-duration:\s*0\.01ms !important/);
  assert.match(stylesheet, /animation-iteration-count:\s*1 !important/);
});

void test('high contrast mode preserves focus and selected controls', () => {
  const stylesheet = readFileSync('app/globals.css', 'utf8');
  assert.match(stylesheet, /@media \(forced-colors: active\)/);
  assert.match(stylesheet, /outline:\s*3px solid Highlight/);
  assert.match(stylesheet, /button\[aria-pressed='true'\]/);
  assert.match(
    stylesheet,
    /\.imported-version-warning\s*\{[\s\S]*?border:\s*2px solid CanvasText !important;[\s\S]*?background:\s*Canvas !important;[\s\S]*?color:\s*CanvasText !important;/,
  );
});

void test('laboratory functional microcopy keeps readable contrast', () => {
  const stylesheet = readFileSync('app/globals.css', 'utf8');
  for (const [selector, background] of [
    ['.title > small', '#ffffff'],
    ['.presets b', '#ffffff'],
    ['.presets small', '#ffffff'],
    ['.filter button', '#f0eee8'],
    ['.gear > div small', '#ffffff'],
    ['.gear em', '#f4f2ed'],
    ['.gear section .main em', '#292930'],
    ['.weapon-image-placeholder span', '#efeee9'],
    ['.weapon-image-placeholder em', '#efeee9'],
    ['.weapon-side-visuals small', '#363640'],
    ['.recommendation-source-tabs button', '#efede7'],
    ['.recommendation-source-tabs small', '#efede7'],
    ['.ability-part-tabs button', '#f0eee8'],
    ['.lab-protocol small', '#f5f3ee'],
    ['.parameter-audit-row > small', '#ffffff'],
    ['.analysis-summary h3 small', '#ffffff'],
    ['.exclusive-ability-shelf header span', '#f5f2ff'],
    ['.stone-pool-divider', '#ffffff'],
    ['.ink-saver-metrics small', '#ffffff'],
    ['.accordions summary b', '#eaf0ff'],
    ['.main-efficiency-scope-note', '#eaf0ff'],
    ['.context-evidence-overview header small', '#f7f9ff'],
    ['.context-evidence-filters button', '#ffffff'],
    ['.context-evidence-overview > p', '#f7f9ff'],
    ['.context-evidence-overview header span', '#e8f4e7'],
    ['.context-metric-heading em', '#e9eefc'],
    ['.context-analysis-grid small', '#ffffff'],
    ['.ability-context-grid small', '#f7f9ff'],
    ['.main-range-evidence-values em', '#faf9ff'],
    ['.main-range-evidence-policy dt', '#ffffff'],
    ['.main-range-evidence-pending', '#f1eeff'],
    ['.main-efficiency-grid em', '#f7f9ff'],
    ['.main-efficiency-content > p', '#ffffff'],
    ['.intro p', '#f5f3ee'],
    ['.preset-icons > span', '#f2f3f8'],
    ['.recommendation-match', '#ffffff'],
    ['.speed-values :is(.gain, .loss)', '#edf8dc'],
    ['.speed-values .loss', '#fff0da'],
    ['.effect-main small', '#ffffff'],
    ['.stone-pool small', '#ffffff'],
    ['.share-scope-note', '#ffffff'],
    ['.accordions details > div', '#eaf0ff'],
    ['.parameter-status-head span', '#faf9f6'],
    ['.loadout-title > div:first-child small', '#ffffff'],
    ['.lab-system-status small', '#2b2b33'],
    ['.lab-telemetry', '#e9e6de'],
    ['.lab-telemetry > b', '#e9e6de'],
    ['.system-evidence > small', '#f2efff'],
    ['.community-template-slots > div', '#ffffff'],
    ['.community-thresholds span', '#eeeafc'],
    ['.analysis-summary button em', '#e9f6dc'],
    ['.analysis-summary button.preview-analysis em', '#eee8ff'],
    ['.planner-part-list span,\n.planner-part-list small', '#faf9f6'],
    ['.ap-recipes small', '#ffffff'],
    ['.ability-curve-head > span', '#f8f6ff'],
    ['.ability-curve-bars small', '#f8f6ff'],
    ['.build-weapon small', '#ffffff'],
    ['.gear-reference small', '#faf9f6'],
    ['.submitted-gear section > div:not(.main) em', '#f4f2ed'],
    ['.motion-status small', '#f0eee8'],
    ['.motion-metrics small', '#ffffff'],
    ['.salmon-event-grid small', '#f7f5f0'],
    ['.salmon-event-grid h3 span', '#f7f5f0'],
    ['.salmon-event-overview small', '#ffffff'],
    ['.salmon-event-legend span', '#ffffff'],
    ['.salmon-event-legend small', '#ffffff'],
    ['.glowfly-weapons em', '#ffffff'],
    ['.salmon-target-head label output', '#f5f2ff'],
    ['.salmon-target-buttons small', '#faf9f6'],
    ['.salmon-target-result small', '#faf9f6'],
    ['.salmon-target-profile > div:first-child small', '#ffffff'],
    ['.salmon-target-image-slot', '#e9e7e0'],
    ['.salmon-target-image-slot small', '#e9e7e0'],
    ['.parameter-field > summary span small', '#ffffff'],
    ['.salmon-weapon-picker-trigger small', '#ffffff'],
    ['.weapon-picker-results small', '#ffffff'],
    [".context-analysis-link[aria-pressed='true']", '#eee8ff'],
    ['.steps small', '#f5f3ee'],
    ['.title > button', '#ffffff'],
    ['.ability-grid small', '#ffffff'],
    ['.summary h3 span', '#ffffff'],
    ['.note', '#ffffff'],
    ['.community-sample-head span', '#faf9f6'],
    ['.speed-stops button', '#f8f7ff'],
    ['.impact-matrix small', '#ffffff'],
    ['.planner-selected-weapon small', '#ffffff'],
    ['.planner-limit', '#ffffff'],
    ['.weapon-list small', '#ffffff'],
    ['.recommend-title small', '#ffffff'],
    ['.why-grid span,\n.why-grid small', '#ffffff'],
    ['.wiki-abilities small', '#ffffff'],
    ['.library-toolbar > div > span', '#ffffff'],
    ['.build-card-title small', '#ffffff'],
    ['.build-meta', '#ffffff'],
    ['.build-weapon em', '#ffffff'],
    ['.motion-metrics span', '#ffffff'],
    ['.salmon-live-window', '#ffffff'],
    ['.salmon-fetch-state', '#ffffff'],
    ['.salmon-source-note', '#f3f1eb'],
    ['.glowfly-head p', '#ffffff'],
    ['.wave-tabs button', '#f2f0ea'],
    ['.glowfly-readiness small', '#f5f3ee'],
    ['.ink-action-list caption', '#f7f6f2'],
    ['.ink-action-list button', '#ffffff'],
    ['.effect-source', '#ffffff'],
    ['.effect-source a', '#ffffff'],
    ['.parameter-audit-filters legend', '#f7f5f0'],
    ['.parameter-audit-filters output', '#f7f5f0'],
    ['.parameter-audit-row code', '#ffffff'],
    ['.parameter-audit-row > p', '#ffffff'],
    ['.parameter-audit-evidence', '#ffffff'],
    ['.parameter-public-audit > header small', '#faf9f6'],
    ['.parameter-route-list article p', '#ffffff'],
  ] as const) {
    assert.ok(
      contrastRatio(getRuleColor(stylesheet, selector), background) >= 4.5,
      `${selector} must keep at least 4.5:1 contrast`,
    );
  }
});

void test('Salmon schedule states remain distinguishable and readable', () => {
  const stylesheet = readFileSync('app/globals.css', 'utf8');
  const colors = [
    '.salmon-fetch-state.error',
    '.salmon-fetch-state.live',
    '.salmon-fetch-state.cached',
    '.salmon-fetch-state.refreshing',
  ].map((selector) => getRuleColor(stylesheet, selector));
  assert.equal(new Set(colors).size, colors.length);
  for (const color of colors)
    assert.ok(
      contrastRatio(color, '#ffffff') >= 4.5,
      `${color} must keep at least 4.5:1 contrast`,
    );
});

void test('mobile primary navigation remains readable and horizontally scrollable', () => {
  const stylesheet = readFileSync('app/globals.css', 'utf8');
  assert.match(
    stylesheet,
    /@media \(max-width: 680px\)[\s\S]*?\.topbar nav \{[\s\S]*?overflow-x: auto;[\s\S]*?\.topbar nav :is\(a, button\) \{[\s\S]*?font-size: 10px;/,
  );
});

void test('context filters combine counts with readable touch targets', () => {
  const stylesheet = readFileSync('app/globals.css', 'utf8');
  assert.match(stylesheet, /\.context-analysis-link \{[^}]*min-height: 40px;/);
  assert.match(
    stylesheet,
    /\.analysis-summary button em \{[^}]*font: 700 11px/,
  );
  assert.match(
    stylesheet,
    /\.context-evidence-filters button \{[^}]*min-height: 42px;[^}]*font-size: 12px;/,
  );
  assert.match(
    stylesheet,
    /\.context-evidence-overview > p \{[^}]*font-size: 12px;/,
  );
  assert.match(
    stylesheet,
    /@media \(max-width: 680px\)[\s\S]*?\.context-evidence-filters > div \{[^}]*grid-template-columns: repeat\(3, minmax\(0, 1fr\)\);/,
  );
  assert.match(stylesheet, /\.lab-jumps \{[^}]*position: sticky;/);
  assert.match(
    stylesheet,
    /\.analyzer-layout :is\([^)]*\) \{[^}]*scroll-margin-top: 68px;/,
  );
});

void test('small portrait editors pin only the selected gear and reserve room for keyboard focus', () => {
  const css = readFileSync('app/globals.css', 'utf8');
  const mobile = css
    .split('@media (max-width: 900px) and (min-height: 480px) {')[1]
    .split('\n}')[0];
  assert.match(mobile, /\.compact-gears \{\s*display: contents;/);
  assert.match(
    mobile,
    /\.gear:has\(\.selected-slot\) \{\s*position: sticky;\s*top: 52px;/,
  );
  assert.match(mobile, /scroll-margin-top: 128px;/);
});

void test('picker and parameter metadata stay at least eight pixels', () => {
  const stylesheet = readFileSync('app/globals.css', 'utf8');
  for (const selector of [
    '.weapon-side-visuals span',
    '.parameter-audit-filters button small',
    '.main-action-cycle-evidence-list dt',
    '.main-capability-evidence dt',
    '.salmon-weapon-picker-trigger small',
    '.weapon-picker-results small',
    '.weapon-picker-results em',
    '.tag-board button small',
    '.specimen-meta',
  ]) {
    const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    assert.match(
      stylesheet,
      new RegExp(`${escaped}\\s*\\{[^}]*font(?:-size)?:[^;}]*8px`, 's'),
      `${selector} must not fall below 8px`,
    );
  }
});

void test('sub-eight-pixel text stays limited to redundant instrument decoration', () => {
  const stylesheet = readFileSync('app/globals.css', 'utf8');
  const undersizedFontDeclarations = [
    ...stylesheet.matchAll(
      /font(?:-size)?\s*:[^;{}]*?(?<![\d.])([0-7](?:\.\d+)?)px\b[^;{}]*/g,
    ),
  ].map((match) => match[0].trim());
  assert.deepEqual(undersizedFontDeclarations, [
    'font: 700 7px monospace',
    'font: 800 6px monospace',
    'font: 700 6px monospace',
    'font: 700 6px monospace',
    'font: 800 6px monospace',
    'font-size: 5px',
  ]);
  for (const pattern of [
    /\.topbar nav :is\(a, button\):before\s*\{[^}]*font:\s*700 7px monospace/,
    /\.control-column:before,\s*\.analysis-column:before\s*\{[^}]*font:\s*800 6px monospace/,
    /\.weapon-image-placeholder:after\s*\{[^}]*font:\s*700 6px monospace/,
    /\.analysis-head:after\s*\{[^}]*font:\s*700 6px monospace/,
    /\.lab-instrument:before\s*\{[^}]*font:\s*800 6px monospace/,
    /\.control-column:before,\s*\.analysis-column:before\s*\{\s*font-size:\s*5px/,
  ]) {
    assert.match(stylesheet, pattern);
  }
});

void test('motion and Salmon Run result labels stay at least eight pixels', () => {
  const stylesheet = readFileSync('app/globals.css', 'utf8');
  for (const selector of [
    '.device-card > span',
    '.motion-status small',
    '.motion-metrics small',
    '.salmon-slots article header span',
    '.salmon-slots article small',
    '.salmon-verdict small',
    '.salmon-verdict em',
    '.salmon-event-grid small',
    '.salmon-event-grid h3 span',
    '.salmon-event-grid header > strong',
    '.salmon-event-overview small',
    '.salmon-event-briefing small',
    '.salmon-event-briefing p',
    '.salmon-rotation-picker span',
    '.salmon-rotation-picker small',
    '.salmon-event-evidence-link',
    '.salmon-event-legend span',
    '.salmon-event-legend small',
    '.glowfly-weapons em',
    '.glowfly-weapons i',
    '.glowfly-weapons small',
    '.salmon-action-labels',
    '.salmon-target-head label output',
    '.salmon-target-buttons small',
    '.salmon-target-result small',
    '.salmon-target-profile > div:first-child small',
    '.salmon-target-image-slot span',
    '.salmon-target-image-slot small',
    '.salmon-weapon-results article header small',
  ]) {
    const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    assert.match(
      stylesheet,
      new RegExp(`${escaped}\\s*\\{[^}]*font(?:-size)?:[^;}]*8px`, 's'),
      `${selector} must not fall below 8px`,
    );
  }
});

void test('ability and library evidence labels stay at least eight pixels', () => {
  const stylesheet = readFileSync('app/globals.css', 'utf8');
  for (const selector of [
    '.ap-recipes small',
    '.ability-curve-head small',
    '.ability-curve-head > span',
    '.ability-curve-bars b',
    '.ability-curve-bars small',
    '.ability-fixed-rules dt',
    '.build-weapon small',
    '.gear-reference small',
    '.submitted-gear em',
    '.scheme-filter-board > header span',
  ]) {
    const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    assert.match(
      stylesheet,
      new RegExp(`${escaped}\\s*\\{[^}]*font(?:-size)?:[^;}]*8px`, 's'),
      `${selector} must not fall below 8px`,
    );
  }
});

void test('laboratory decision labels stay at least eight pixels', () => {
  const stylesheet = readFileSync('app/globals.css', 'utf8');
  for (const selector of [
    '.custom-loadout-adjustments',
    '.custom-loadout-part-actions button',
    '.community-template-slots small',
    '.community-thresholds span',
    '.community-sample-panel > small',
    '.analysis-model-summary span',
    '.planner-selected-weapon em',
    '.planner-part-list span,\n.planner-part-list small',
  ]) {
    const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    assert.match(
      stylesheet,
      new RegExp(`${escaped}\\s*\\{[^}]*font(?:-size)?:[^;}]*8px`, 's'),
      `${selector} must not fall below 8px`,
    );
  }
});

void test('native disclosure controls receive the shared keyboard focus ring', () => {
  const stylesheet = readFileSync('app/globals.css', 'utf8');
  assert.match(
    stylesheet,
    /:where\([\s\S]*?summary,[\s\S]*?\):focus-visible\s*\{/,
  );
});

void test('compact public controls preserve a practical touch target', () => {
  const stylesheet = readFileSync('app/globals.css', 'utf8');
  for (const selector of [
    '.custom-loadout-part-actions button',
    '.library-toolbar input',
    '.salmon-source-note a',
    '.build-weapon button',
    '.parameter-field-note a',
    '.parameter-audit-evidence a',
    '.planner-auto-part',
    '.planner-reset-state',
    '.trade button',
    '.weapon-picker-tools input',
    '.wiki-search input',
  ]) {
    const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    assert.match(
      stylesheet,
      new RegExp(`${escaped}\\s*\\{[^}]*min-height:\\s*24px`, 's'),
      `${selector} must keep a 24px minimum height`,
    );
  }
});

void test('parameter verification cards adapt to available space with readable notes', () => {
  const css = readFileSync('app/globals.css', 'utf8');
  assert.match(
    css,
    /\.parameter-status-fields \{[^}]*repeat\(auto-fit, minmax\(min\(100%, 210px\), 1fr\)\)/,
  );
  assert.match(
    css,
    /\.parameter-field > summary span small \{[^}]*font: 700 12px/,
  );
  assert.match(css, /\.parameter-field-note \{[^}]*font-size: 14px/);
});

void test('ability search stays visible even when other mobile filters hide their labels', () => {
  const css = readFileSync('app/globals.css', 'utf8');
  assert.match(
    css,
    /\.ability-category-filter label \{\s*display: flex;\s*width: 100%;/,
  );
});

void test('ability search reserves the gear row before keyboard dismissal restores viewport height', () => {
  const css = readFileSync('app/globals.css', 'utf8');
  assert.match(
    css,
    /@media \(max-width: 900px\) \{[^{}]*\.builder \.ability-category-filter input \{\s*scroll-margin-top: 128px;/,
  );
});

void test('ability search keeps input and recovery text readable', () => {
  const css = readFileSync('app/globals.css', 'utf8');
  assert.match(
    css,
    /\.builder \.ability-category-filter label input \{[^}]*min-height: 30px;[^}]*font-size: 16px;/,
  );
  assert.match(
    css,
    /\.stone-pool-empty button \{[^}]*min-height: 42px;[^}]*font-size: 14px;/,
  );
});

void test('keyboard skip link outranks the laboratory child stacking rule', () => {
  const stylesheet = readFileSync('app/globals.css', 'utf8');
  assert.match(
    stylesheet,
    /\.lab-surface > \.skip-link\s*\{[^}]*position: fixed;[^}]*z-index: 1000;[^}]*transform: translateY\(calc\(-100% - 24px\)\);/,
  );
  assert.match(
    stylesheet,
    /\.skip-link:focus\s*\{[^}]*transform: translateY\(0\);/,
  );
});

void test('loadout share actions wrap before overflowing narrow layouts', () => {
  const stylesheet = readFileSync('app/globals.css', 'utf8');
  assert.match(
    stylesheet,
    /\.loadout-actions\s*\{[\s\S]*?display:\s*flex;[\s\S]*?flex-wrap:\s*wrap;[\s\S]*?justify-content:\s*flex-end;/,
  );
  assert.match(
    stylesheet,
    /\.loadout-title\s*\{[^}]*display: grid;[^}]*grid-template-columns: minmax\(0, 1fr\);/,
  );
});

void test('planner share actions wrap instead of squeezing their labels', () => {
  const stylesheet = readFileSync('app/globals.css', 'utf8');
  assert.match(
    stylesheet,
    /\.result-actions\s*\{[^}]*display:\s*flex;[^}]*flex-wrap:\s*wrap;[^}]*justify-content:\s*flex-end;/,
  );
});

void test('field audit statuses do not share one misleading badge color', () => {
  const stylesheet = readFileSync('app/globals.css', 'utf8');
  for (const status of ['verified', 'not-applicable', 'demo']) {
    assert.match(
      stylesheet,
      new RegExp(`\\.parameter-audit-row\\.${status}\\s*>\\s*em\\s*\\{`),
      status,
    );
  }
});

void test('laboratory evidence actions remain readable and touchable', () => {
  const stylesheet = readFileSync('app/globals.css', 'utf8');
  assert.match(
    stylesheet,
    /\.parameter-audit-shortcuts button\s*\{[\s\S]*?min-height:\s*42px[\s\S]*?font-size:\s*13px/,
  );
  assert.match(
    stylesheet,
    /\.main-evidence-actions a\s*\{[\s\S]*?min-height:\s*36px[\s\S]*?font-size:\s*9px/,
  );
  assert.match(
    stylesheet,
    /\.salmon-evidence-actions :where\(a, button\)\s*\{[\s\S]*?min-height:\s*36px[\s\S]*?font-size:\s*9px/,
  );
  assert.match(
    stylesheet,
    /\.salmon-event-tasks summary\s*\{[\s\S]*?min-height:\s*36px[\s\S]*?font-size:\s*8px/,
  );
  assert.match(
    stylesheet,
    /\.parameter-route-actions a\s*\{[\s\S]*?min-height:\s*40px[\s\S]*?font-size:\s*13px/,
  );
  assert.match(
    stylesheet,
    /\.parameter-audit-evidence\s*>\s*\.parameter-evidence-report\s*\{[\s\S]*?min-height:\s*32px[\s\S]*?font-size:\s*9px/,
  );
  assert.match(
    stylesheet,
    /\.effect-source a\s*\{[\s\S]*?min-height:\s*32px[\s\S]*?font-size:\s*9px/,
  );
});

void test('Salmon profile backlog stays compact and readable', () => {
  const stylesheet = readFileSync('app/globals.css', 'utf8');
  assert.match(
    stylesheet,
    /\.salmon-profile-backlog summary\s*\{[^}]*min-height:\s*36px/,
  );
  assert.match(
    stylesheet,
    /\.salmon-profile-backlog ul\s*\{[^}]*grid-template-columns:\s*repeat\(3,/,
  );
  assert.match(
    stylesheet,
    /@media \(max-width:\s*520px\)[\s\S]*\.salmon-profile-backlog ul\s*\{[^}]*grid-template-columns:\s*1fr 1fr/,
  );
});

void test('Salmon assessment scope remains responsive as evidence layers grow', () => {
  const stylesheet = readFileSync('app/globals.css', 'utf8');
  assert.match(
    stylesheet,
    /\.salmon-event-scope\s*\{[^}]*grid-template-columns:\s*repeat\(auto-fit,\s*minmax\(110px,\s*1fr\)\)/,
  );
  assert.match(
    stylesheet,
    /@media \(max-width:\s*520px\)[\s\S]*\.salmon-event-overview,\s*\n\s*\.salmon-event-scope\s*\{[^}]*grid-template-columns:\s*1fr 1fr/,
  );
});

void test('deep-linked Salmon events keep a visible non-color-only cue', () => {
  const stylesheet = readFileSync('app/globals.css', 'utf8');
  assert.match(
    stylesheet,
    /\.salmon-event-grid article\.is-anchored\s*\{[^}]*outline:\s*3px solid/,
  );
  assert.match(
    stylesheet,
    /\.salmon-event-grid article\.is-anchored\s*\{[^}]*outline-offset:\s*3px/,
  );
});

void test('collapsed parameter evidence keeps an explicit disclosure cue', () => {
  const stylesheet = readFileSync('app/globals.css', 'utf8');
  assert.match(
    stylesheet,
    /\.parameter-audit\s*>\s*summary:after\s*\{[\s\S]*?content:\s*'＋ 展开'/,
  );
  assert.match(
    stylesheet,
    /\.parameter-audit\[open\]\s*>\s*summary:after\s*\{[\s\S]*?content:\s*'− 收起'/,
  );
});

void test('mobile effect badges span both columns without displacing the ability icon', () => {
  const stylesheet = readFileSync('app/globals.css', 'utf8');
  assert.match(
    stylesheet,
    /\.effect-main > span:not\(\.ink-icon\) \{\s*grid-column: 1\/-1;/,
  );
  assert.doesNotMatch(stylesheet, /\.effect-main > span \{[^}]*grid-column:/);
});

void test('preset and preview controls keep readable labels', () => {
  const css = readFileSync('app/globals.css', 'utf8');
  for (const name of [
    '.system-presets .recommendation-action',
    '.recommendation-match',
    '.preset-icons b',
    '.ap-preview-label small',
    '.ap-preview-label > button',
    '.speed-stops button',
  ]) {
    const rule = css.split(name + ' {')[1].split('}')[0];
    assert.match(rule, /font(?:-size)?:[^;}]*1[2-9]px/, name);
  }
});

void test('desktop reference pages wrap ability names and use the full filter row', () => {
  const css = readFileSync('app/globals.css', 'utf8');
  const desktop = css.slice(css.lastIndexOf('@media (min-width: 981px)'));
  assert.match(
    desktop,
    /\.wiki-page \.wiki-abilities small\s*\{[^}]*white-space: normal/,
  );
  assert.match(
    desktop,
    /\.library-page \.scheme-filter-row\s*\{[^}]*display: block/,
  );
  for (const [selector, size] of [
    ['.wiki-abilities small', 13],
    ['.ability-curve-bars b', 13],
    ['.build-card-title button', 13],
    ['.wiki-callout p', 14],
    ['.author-note p', 14],
  ] as const) {
    const rule = desktop
      .split('}')
      .find(
        (block) => block.includes(selector) && block.includes('font-size:'),
      );
    assert.ok(rule?.includes(`font-size: ${size}px`), selector);
  }
});
