export type ExportSlot = {
  short: string;
  ap: number;
  iconUrl?: string;
};

export type ExportAbilityTotal = {
  short: string;
  ap: number;
  iconUrl?: string;
};

export type LoadoutCardData = {
  title: string;
  author: string;
  tags: string[];
  note: string;
  dataVersion: string;
  weapon: {
    name: string;
    badge: string;
    family: string;
    sub: string;
    special: string;
    mainImageUrl?: string;
    subImageUrl?: string;
    specialImageUrl?: string;
  };
  slots: ExportSlot[];
  totals: ExportAbilityTotal[];
  effectiveApBonus?: number;
};

export function getExportLoadoutAp(slots: readonly ExportSlot[]) {
  return slots.reduce((total, slot) => total + Math.max(0, slot.ap), 0);
}

export function formatExportSlotAp(ap: number) {
  return ap > 0 ? `${ap}AP` : '未装备';
}

export function formatExportDataVersionLabel(dataVersion: string) {
  return `非官方玩家工具 · 参数 Ver. ${dataVersion}`;
}

export function formatExportApLabel(equippedAp: number, effectiveApBonus = 0) {
  return effectiveApBonus > 0
    ? `槽位 ${equippedAp}AP · 生效 ${equippedAp + effectiveApBonus}AP（服装追加 +${effectiveApBonus}AP）`
    : `ABILITY POINTS / ${equippedAp}AP`;
}

export function getExportTagSummary(tags: readonly string[]) {
  const visible = tags.slice(0, 4);
  return { visible, hiddenCount: Math.max(0, tags.length - visible.length) };
}

export function sanitizePngFilename(value: string) {
  const printable = value.trim().replace(/[\p{Cc}\p{Cf}]/gu, '');
  const safe = printable
    .replace(/[<>:"/\\|?*]/g, '-')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/[. ]+$/g, '');
  const truncated = Array.from(safe)
    .slice(0, 64)
    .join('')
    .replace(/[. ]+$/g, '');
  const stem = truncated || 'inklab-loadout';
  const windowsSafeStem =
    /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(stem)
      ? `inklab-${stem}`
      : stem;
  return `${windowsSafeStem}.png`;
}

function roundedRect(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
) {
  const r = Math.min(radius, width / 2, height / 2);
  context.beginPath();
  context.moveTo(x + r, y);
  context.arcTo(x + width, y, x + width, y + height, r);
  context.arcTo(x + width, y + height, x, y + height, r);
  context.arcTo(x, y + height, x, y, r);
  context.arcTo(x, y, x + width, y, r);
  context.closePath();
}

function fillRoundedRect(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
  color: string,
) {
  roundedRect(context, x, y, width, height, radius);
  context.fillStyle = color;
  context.fill();
}

/** Matches the site's two-value CSS border-radius: large corners at top-left/bottom-right. */
function fillBrandShape(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  largeRadius: number,
  smallRadius: number,
  color: string,
) {
  context.beginPath();
  context.moveTo(x + largeRadius, y);
  context.lineTo(x + width - smallRadius, y);
  context.quadraticCurveTo(x + width, y, x + width, y + smallRadius);
  context.lineTo(x + width, y + height - largeRadius);
  context.quadraticCurveTo(
    x + width,
    y + height,
    x + width - largeRadius,
    y + height,
  );
  context.lineTo(x + smallRadius, y + height);
  context.quadraticCurveTo(x, y + height, x, y + height - smallRadius);
  context.lineTo(x, y + largeRadius);
  context.quadraticCurveTo(x, y, x + largeRadius, y);
  context.closePath();
  context.fillStyle = color;
  context.fill();
}

function truncate(
  context: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
) {
  if (context.measureText(text).width <= maxWidth) return text;
  const output = Array.from(text);
  while (
    output.length &&
    context.measureText(`${output.join('')}…`).width > maxWidth
  )
    output.pop();
  return `${output.join('')}…`;
}

async function loadImages(urls: string[]) {
  const entries = await Promise.all(
    urls.map(async (url) => {
      let timeout: ReturnType<typeof setTimeout> | undefined;
      try {
        const image = new Image();
        image.src = url;
        await Promise.race([
          image.decode(),
          new Promise<never>((_, reject) => {
            timeout = setTimeout(
              () => reject(new Error('Image decode timeout')),
              5_000,
            );
          }),
        ]);
        return [url, image] as const;
      } catch {
        return [url, undefined] as const;
      } finally {
        if (timeout) clearTimeout(timeout);
      }
    }),
  );
  return new Map(entries);
}

function drawAbility(
  context: CanvasRenderingContext2D,
  image: HTMLImageElement | undefined,
  short: string,
  x: number,
  y: number,
  size: number,
) {
  context.save();
  context.beginPath();
  context.arc(x + size / 2, y + size / 2, size / 2, 0, Math.PI * 2);
  context.clip();
  context.fillStyle = '#090a0f';
  context.fillRect(x, y, size, size);
  if (image) context.drawImage(image, x, y, size, size);
  else {
    context.fillStyle = '#ffffff';
    context.font = `800 ${Math.round(size * 0.28)}px Arial, "Microsoft YaHei", sans-serif`;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(short.slice(0, 2), x + size / 2, y + size / 2);
  }
  context.restore();
}

function drawContainedImage(
  context: CanvasRenderingContext2D,
  image: HTMLImageElement | undefined,
  x: number,
  y: number,
  width: number,
  height: number,
) {
  if (!image || image.naturalWidth <= 0 || image.naturalHeight <= 0)
    return false;
  const scale = Math.min(
    width / image.naturalWidth,
    height / image.naturalHeight,
  );
  const drawWidth = image.naturalWidth * scale;
  const drawHeight = image.naturalHeight * scale;
  context.drawImage(
    image,
    x + (width - drawWidth) / 2,
    y + (height - drawHeight) / 2,
    drawWidth,
    drawHeight,
  );
  return true;
}

export function canvasToPngBlob(
  canvas: Pick<HTMLCanvasElement, 'toBlob'>,
  timeoutMs = 5_000,
) {
  return new Promise<Blob>((resolve, reject) => {
    let settled = false;
    const timeout = setTimeout(() => {
      settled = true;
      reject(new Error('PNG encoding timeout'));
    }, timeoutMs);
    try {
      canvas.toBlob((result) => {
        if (settled) return;
        settled = true;
        clearTimeout(timeout);
        if (result) resolve(result);
        else reject(new Error('PNG export failed'));
      }, 'image/png');
    } catch (error) {
      settled = true;
      clearTimeout(timeout);
      reject(error);
    }
  });
}

export function waitForDocumentFonts(
  ready: PromiseLike<unknown> | undefined,
  timeoutMs = 2_000,
) {
  if (!ready) return Promise.resolve();
  return new Promise<void>((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      resolve();
    };
    const timeout = setTimeout(finish, timeoutMs);
    Promise.resolve(ready).then(finish, finish);
  });
}

export async function exportLoadoutPng(data: LoadoutCardData) {
  await waitForDocumentFonts(document.fonts?.ready);
  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 630;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas is unavailable');

  const urls = [
    ...new Set([
      ...[
        data.weapon.mainImageUrl,
        data.weapon.subImageUrl,
        data.weapon.specialImageUrl,
      ].filter((url): url is string => Boolean(url)),
      ...[...data.slots, ...data.totals].flatMap((item) =>
        item.iconUrl ? [item.iconUrl] : [],
      ),
    ]),
  ];
  const images = await loadImages(urls);
  const equippedAp = getExportLoadoutAp(data.slots);
  const font = 'Arial, "Microsoft YaHei", sans-serif';
  const colors = {
    ink: '#202027',
    paper: '#f5f3ee',
    purple: '#6d4aff',
    line: '#dedbd2',
    acid: '#d9ff35',
    muted: '#92929d',
  } as const;

  context.fillStyle = colors.paper;
  context.fillRect(0, 0, 1200, 630);
  context.fillStyle = colors.ink;
  context.fillRect(0, 0, 1200, 68);
  context.fillStyle = colors.acid;
  context.fillRect(0, 64, 1200, 4);

  context.save();
  context.translate(58, 34);
  context.rotate((-4 * Math.PI) / 180);
  fillBrandShape(context, -16, -16, 32, 32, 10, 4, colors.purple);
  context.fillStyle = colors.acid;
  context.font = `900 16px ${font}`;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText('S3', 0, 1);
  context.restore();
  context.textAlign = 'left';
  context.fillStyle = '#ffffff';
  context.font = `900 20px ${font}`;
  context.fillText('INKLAB', 84, 36);
  context.fillStyle = colors.muted;
  context.font = `700 13px ${font}`;
  context.fillText('配装实验室', 190, 36);
  context.textAlign = 'right';
  context.fillText(formatExportDataVersionLabel(data.dataVersion), 1152, 36);
  context.textAlign = 'left';

  context.fillStyle = colors.purple;
  context.font = `800 12px monospace`;
  context.fillText('WEAPON LAB / LOADOUT CARD', 52, 111);
  context.fillStyle = colors.ink;
  context.font = `900 34px ${font}`;
  context.fillText(truncate(context, data.title, 720), 52, 151);
  let tagX = 52;
  context.font = `800 14px ${font}`;
  const tagSummary = getExportTagSummary(data.tags);
  for (const tag of tagSummary.visible) {
    const visibleTag = truncate(context, tag, 120);
    const width = context.measureText(visibleTag).width + 26;
    fillRoundedRect(
      context,
      tagX,
      166,
      width,
      30,
      15,
      tagX === 52 ? colors.purple : colors.ink,
    );
    context.fillStyle = '#ffffff';
    context.fillText(visibleTag, tagX + 13, 186);
    tagX += width + 8;
  }
  if (tagSummary.hiddenCount > 0) {
    const overflowLabel = `+${tagSummary.hiddenCount}`;
    const width = context.measureText(overflowLabel).width + 26;
    fillRoundedRect(context, tagX, 166, width, 30, 15, colors.ink);
    context.fillStyle = '#ffffff';
    context.fillText(overflowLabel, tagX + 13, 186);
  }

  context.fillStyle = colors.ink;
  context.fillRect(52, 216, 728, 76);
  const mainWeaponImage = data.weapon.mainImageUrl
    ? images.get(data.weapon.mainImageUrl)
    : undefined;
  if (!mainWeaponImage) {
    context.save();
    context.translate(95, 254);
    context.rotate((-3 * Math.PI) / 180);
    fillBrandShape(context, -28.5, -28.5, 57, 57, 18, 6, colors.purple);
    context.fillStyle = colors.acid;
    context.font = `900 20px ${font}`;
    context.textAlign = 'center';
    context.fillText(data.weapon.badge, 0, 7);
    context.restore();
  }
  drawContainedImage(context, mainWeaponImage, 61, 221, 108, 66);
  context.textAlign = 'left';
  context.fillStyle = '#ffffff';
  context.font = `900 22px ${font}`;
  context.fillText(truncate(context, data.weapon.name, 410), 184, 249);
  context.fillStyle = '#b8b8c2';
  context.font = `600 14px ${font}`;
  context.fillText(
    truncate(
      context,
      `${data.weapon.family} · ${data.weapon.sub} · ${data.weapon.special}`,
      410,
    ),
    184,
    275,
  );
  for (const [index, support] of [
    { imageUrl: data.weapon.subImageUrl, fallback: '副武' },
    { imageUrl: data.weapon.specialImageUrl, fallback: '特殊' },
  ].entries()) {
    const x = 660 + index * 58;
    fillRoundedRect(context, x, 226, 50, 50, 10, '#363640');
    const drawn = drawContainedImage(
      context,
      support.imageUrl ? images.get(support.imageUrl) : undefined,
      x + 5,
      231,
      40,
      40,
    );
    if (!drawn) {
      context.fillStyle = '#ffffff';
      context.font = `800 10px ${font}`;
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      context.fillText(support.fallback, x + 25, 251);
      context.textAlign = 'left';
      context.textBaseline = 'alphabetic';
    }
  }

  const gearNames = ['头部', '服装', '鞋子'];
  for (let row = 0; row < 3; row += 1) {
    const y = 304 + row * 70;
    context.fillStyle = row % 2 === 0 ? '#ffffff' : '#efede7';
    context.fillRect(52, y, 728, 62);
    context.strokeStyle = colors.line;
    context.strokeRect(52.5, y + 0.5, 727, 61);
    context.fillStyle = colors.purple;
    context.font = `900 15px ${font}`;
    context.fillText(gearNames[row], 70, y + 38);
    data.slots.slice(row * 4, row * 4 + 4).forEach((slot, index) => {
      const x = 158 + index * 146;
      drawAbility(
        context,
        slot.iconUrl ? images.get(slot.iconUrl) : undefined,
        slot.short,
        x,
        y + 7,
        48,
      );
      context.fillStyle = colors.ink;
      context.font = `800 14px ${font}`;
      context.fillText(slot.short, x + 58, y + 28);
      context.fillStyle = colors.purple;
      context.font = `800 12px ${font}`;
      context.fillText(formatExportSlotAp(slot.ap), x + 58, y + 47);
    });
  }

  context.fillStyle = colors.ink;
  context.fillRect(806, 104, 346, 404);
  context.fillStyle = colors.acid;
  context.font = `800 13px ${font}`;
  context.fillText(
    formatExportApLabel(equippedAp, data.effectiveApBonus),
    832,
    137,
  );
  // Up to twelve distinct equipped abilities. Keep every effective AP total visible.
  const paired = data.totals.length > 7;
  const size = paired ? 30 : 36;
  if (data.totals.length === 0) {
    context.fillStyle = '#ffffff';
    context.font = `700 15px ${font}`;
    context.fillText('无已装备能力', 832, 184);
  }
  data.totals.forEach((total, index) => {
    const x = paired ? 822 + (index % 2) * 164 : 832;
    const y = paired ? 162 + Math.floor(index / 2) * 55 : 158 + index * 47;
    const baseline = y + size / 2 + 5;
    drawAbility(
      context,
      total.iconUrl ? images.get(total.iconUrl) : undefined,
      total.short,
      x,
      y,
      size,
    );
    context.fillStyle = '#ffffff';
    context.font = `700 15px ${font}`;
    context.fillText(total.short, x + size + (paired ? 6 : 12), baseline);
    context.textAlign = 'right';
    context.fillStyle = '#d9ff35';
    context.font = `900 15px ${font}`;
    context.fillText(`${total.ap}AP`, paired ? x + 146 : 1124, baseline);
    context.textAlign = 'left';
  });

  context.fillStyle = '#e9e4ff';
  context.fillRect(52, 544, 1100, 54);
  context.fillStyle = colors.purple;
  context.font = `900 13px ${font}`;
  context.fillText('一句话', 72, 576);
  context.fillStyle = '#454152';
  context.font = `600 15px ${font}`;
  context.fillText(truncate(context, data.note, 960), 142, 576);
  context.textAlign = 'right';
  context.fillStyle = '#77727f';
  context.font = `700 12px ${font}`;
  context.fillText(
    `作者：${truncate(context, data.author || '匿名玩家', 230)}`,
    1132,
    527,
  );
  context.textAlign = 'left';
  context.font = `700 10px ${font}`;
  context.fillText('Weapon images: Data provided by Lean', 806, 527);

  const blob = await canvasToPngBlob(canvas);
  const url = URL.createObjectURL(blob);
  let anchor: HTMLAnchorElement | null = null;
  try {
    anchor = document.createElement('a');
    anchor.download = sanitizePngFilename(data.title);
    anchor.href = url;
    anchor.hidden = true;
    document.body.appendChild(anchor);
    anchor.click();
  } finally {
    try {
      anchor?.remove();
    } catch {
      // DOM cleanup must not prevent the Blob URL from being reclaimed.
    }
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
