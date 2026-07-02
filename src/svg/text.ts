import type { Font } from "opentype.js";
import type { Rect } from "../types";

const MIN_FONT_SIZE_MM = 6;

export interface TextPathResult {
  pathData: string;
  fontSize: number;
}

function measureTextWidth(font: Font, text: string, fontSize: number): number {
  return font.getAdvanceWidth(text, fontSize);
}

function textToPath(
  font: Font,
  text: string,
  x: number,
  y: number,
  fontSize: number,
): string {
  return font.getPath(text, x, y, fontSize).toPathData(2);
}

function fitSingleLine(
  font: Font,
  text: string,
  maxWidth: number,
  startSize: number,
  minSize: number,
): { fontSize: number; width: number } {
  let fontSize = startSize;
  while (fontSize > minSize) {
    const width = measureTextWidth(font, text, fontSize);
    if (width <= maxWidth) {
      return { fontSize, width };
    }
    fontSize -= 0.5;
  }
  return { fontSize: minSize, width: measureTextWidth(font, text, minSize) };
}

export function createCenteredTextPath(
  font: Font,
  text: string,
  zone: Rect,
  startFontSize: number,
  minFontSize = MIN_FONT_SIZE_MM,
): TextPathResult | null {
  const trimmed = text.trim();
  if (!trimmed) return null;

  const { fontSize, width } = fitSingleLine(
    font,
    trimmed,
    zone.width,
    startFontSize,
    minFontSize,
  );
  const x = zone.x + (zone.width - width) / 2;
  const y = zone.y + zone.height / 2 + fontSize * 0.35;
  return { pathData: textToPath(font, trimmed, x, y, fontSize), fontSize };
}

export function createMultiLineCenteredPaths(
  font: Font,
  text: string,
  zone: Rect,
  primarySize: number,
  secondarySize: number,
): string[] {
  const lines = text
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return [];

  const sizes = lines.map((_, i) => (i === 0 ? primarySize : secondarySize));
  const fitted = lines.map((line, i) =>
    fitSingleLine(font, line, zone.width, sizes[i], MIN_FONT_SIZE_MM),
  );

  const lineHeight = fitted.map((f) => f.fontSize * 1.15);
  const totalHeight = lineHeight.reduce((a, b) => a + b, 0);
  let y = zone.y + (zone.height - totalHeight) / 2;

  const paths: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    const { fontSize, width } = fitted[i];
    const x = zone.x + (zone.width - width) / 2;
    const baseline = y + fontSize * 0.85;
    paths.push(textToPath(font, lines[i], x, baseline, fontSize));
    y += lineHeight[i];
  }
  return paths;
}

function measureTextThickness(
  font: Font,
  text: string,
  fontSize: number,
): number {
  const bbox = font.getPath(text, 0, 0, fontSize).getBoundingBox();
  return bbox.y2 - bbox.y1;
}

function fitSpineColumnText(
  font: Font,
  text: string,
  maxExtent: number,
  maxThickness: number,
  minSize: number,
): { fontSize: number } {
  const maxStart = Math.min(maxExtent, maxThickness);
  let fontSize = maxStart;
  while (fontSize > minSize) {
    const extent = measureTextWidth(font, text, fontSize);
    const thickness = measureTextThickness(font, text, fontSize);
    if (extent <= maxExtent && thickness <= maxThickness) {
      return { fontSize };
    }
    fontSize -= 0.5;
  }
  return { fontSize: minSize };
}

function rotatedTextFragment(
  font: Font,
  text: string,
  cx: number,
  cy: number,
  fontSize: number,
): string {
  const path = font.getPath(text, 0, 0, fontSize);
  const bbox = path.getBoundingBox();
  const pathData = path.toPathData(2);
  const centerX = (bbox.x1 + bbox.x2) / 2;
  const centerY = (bbox.y1 + bbox.y2) / 2;
  // +90°: text runs along spine height, reads top-to-bottom when book stands on shelf
  return `<g transform="translate(${cx}, ${cy}) rotate(90) translate(${-centerX}, ${-centerY})"><path d="${pathData}" fill="#000000"/></g>`;
}

export function createSpineTextFragments(
  font: Font,
  title: string,
  subtitle: string,
  zone: Rect,
): string[] {
  const titleTrimmed = title.trim();
  const subtitleTrimmed = subtitle.trim();
  if (!titleTrimmed && !subtitleTrimmed) return [];

  const hasSub = Boolean(subtitleTrimmed);
  const hasTitle = Boolean(titleTrimmed);
  const colGap = 1;
  const maxVerticalExtent = zone.height * 0.92;
  const cy = zone.y + zone.height / 2;

  // Subtitle is dominant; title is narrower. Columns sit side-by-side within spine width.
  const subColRatio = hasSub && hasTitle ? 0.58 : 1;
  const titleColRatio = hasSub && hasTitle ? 0.42 : 1;
  const totalGap = hasSub && hasTitle ? colGap : 0;
  const subColWidth = hasSub ? (zone.width - totalGap) * subColRatio : 0;
  const titleColWidth = hasTitle ? (zone.width - totalGap) * titleColRatio : 0;

  const fragments: string[] = [];
  let colX = zone.x;
  let subtitleFontSize = 0;

  if (hasSub) {
    const { fontSize } = fitSpineColumnText(
      font,
      subtitleTrimmed,
      maxVerticalExtent,
      subColWidth * 0.95,
      MIN_FONT_SIZE_MM,
    );
    subtitleFontSize = fontSize;
    const cx = colX + subColWidth / 2;
    fragments.push(
      rotatedTextFragment(font, subtitleTrimmed, cx, cy, fontSize),
    );
    colX += subColWidth + colGap;
  }

  if (hasTitle) {
    const { fontSize: fitted } = fitSpineColumnText(
      font,
      titleTrimmed,
      maxVerticalExtent,
      titleColWidth * 0.95,
      MIN_FONT_SIZE_MM,
    );
    const fontSize = hasSub
      ? Math.min(fitted, subtitleFontSize * 0.65)
      : fitted;
    const cx = colX + titleColWidth / 2;
    fragments.push(rotatedTextFragment(font, titleTrimmed, cx, cy, fontSize));
  }

  return fragments;
}
