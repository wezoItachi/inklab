export const pageIds = ['lab', 'salmon', 'wiki', 'library', 'motion'] as const;

export type PageId = (typeof pageIds)[number];

const pageIdSet = new Set<string>(pageIds);
const pageTitles: Readonly<Record<PageId, string>> = {
  lab: 'INKLAB · Splatoon 3 配装实验室',
  salmon: '鲑鱼跑实验室 · INKLAB',
  wiki: '能力百科 · INKLAB',
  library: '玩家方案 · INKLAB',
  motion: '操作实验 · INKLAB',
};

export function parsePageHash(hash: string): PageId {
  const candidate = hash.trim().replace(/^#/, '').trim().toLowerCase();
  return pageIdSet.has(candidate) ? (candidate as PageId) : 'lab';
}

export function getPageHash(page: PageId): `#${PageId}` {
  return `#${page}`;
}

export function getPageTitle(page: PageId) {
  return pageTitles[page];
}
