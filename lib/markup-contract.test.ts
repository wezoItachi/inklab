import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import test from 'node:test';
import ts from 'typescript';

const roots = ['app', 'components'];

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

function getStaticText(node: ts.Expression | undefined) {
  return node &&
    (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node))
    ? node.text
    : null;
}

function isExternalUrl(value: string | null) {
  return Boolean(value && /^(?:https?:)?\/\//i.test(value.trim()));
}

void test('browser network gate distinguishes external and same-origin targets', () => {
  assert.equal(isExternalUrl('https://example.com/data.json'), true);
  assert.equal(isExternalUrl('//example.com/socket'), true);
  assert.equal(isExternalUrl('/api/salmon-schedule'), false);
  assert.equal(isExternalUrl(null), false);
});

void test('native controls and images preserve baseline markup contracts', () => {
  const problems: string[] = [];
  for (const file of roots.flatMap(collectTsxFiles)) {
    const source = readFileSync(file, 'utf8');
    const label = relative(process.cwd(), file);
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
        if (getAttribute(node, 'dangerouslySetInnerHTML'))
          problems.push(`${label}:${line} 禁止注入原始 HTML`);
        if (tag === 'button' && !getAttribute(node, 'type'))
          problems.push(`${label}:${line} button 缺少显式 type`);
        if (tag === 'img' && !getAttribute(node, 'alt'))
          problems.push(`${label}:${line} img 缺少 alt`);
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
        node.expression.text === 'fetch' &&
        isExternalUrl(getStaticText(node.arguments[0]))
      )
        problems.push(`${label}:${line} 浏览器 fetch 必须使用同源接口`);
      if (
        ts.isCallExpression(node) &&
        ts.isPropertyAccessExpression(node.expression) &&
        node.expression.expression.getText(sourceFile) === 'navigator' &&
        node.expression.name.text === 'sendBeacon' &&
        isExternalUrl(getStaticText(node.arguments[0]))
      )
        problems.push(`${label}:${line} 浏览器 sendBeacon 必须使用同源接口`);
      if (
        ts.isNewExpression(node) &&
        ts.isIdentifier(node.expression) &&
        ['EventSource', 'WebSocket'].includes(node.expression.text) &&
        isExternalUrl(getStaticText(node.arguments?.[0]))
      )
        problems.push(
          `${label}:${line} 浏览器 ${node.expression.text} 必须使用同源接口`,
        );
      ts.forEachChild(node, inspect);
    };
    inspect(sourceFile);
  }
  assert.deepEqual(problems, []);
});
