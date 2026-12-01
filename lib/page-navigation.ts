export const pageIds = ['lab', 'salmon', 'wiki', 'library', 'motion'] as const;

export type PageId = (typeof pageIds)[number];
export type LabMode = 'planner' | 'single';

export const LOCAL_LAB_MODE_KEY = 'inklab:lab-mode:v1';

export function parseSavedLabMode(value: string | null): LabMode | null {
  return value === 'planner' || value === 'single' ? value : null;
}

export function resolveInitialLabMode(
  savedValue: string | null,
  hasSharedLoadout: boolean,
): LabMode {
  if (hasSharedLoadout) return 'single';
  return parseSavedLabMode(savedValue) ?? 'single';
}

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

export function getPageTitle(page: PageId, labMode: LabMode = 'single') {
  if (page === 'lab' && labMode === 'planner') return '通用装备规划 · INKLAB';
  return pageTitles[page];
}
