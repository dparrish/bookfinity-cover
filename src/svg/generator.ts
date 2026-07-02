import type { Font } from "opentype.js";
import opentype from "opentype.js";
import type { BookConfig, Rect } from "../types";
import { computeRegions } from "./layout";
import {
  computeFrontImageSlots,
  computeSpineImageSlot,
  renderBlackRoundedRectStroke,
  renderClippedImage,
  renderWhiteRoundedRect,
} from "./images";
import {
  createCenteredTextPath,
  createMultiLineCenteredPaths,
  createSpineTextFragments,
} from "./text";

let fontPromise: Promise<Font> | null = null;

export function loadFont(): Promise<Font> {
  if (!fontPromise) {
    fontPromise = fetch("/fonts/ArchivoBlack-Regular.ttf")
      .then((r) => {
        if (!r.ok) throw new Error("Failed to load font");
        return r.arrayBuffer();
      })
      .then((buffer) => opentype.parse(buffer));
  }
  return fontPromise;
}

function renderGuideRects(
  regions: ReturnType<typeof computeRegions>,
  hasSpineImage: boolean,
): string {
  const dashedGuide = (r: Rect) =>
    `<rect x="${r.x}" y="${r.y}" width="${r.width}" height="${r.height}" fill="none" stroke="#888888" stroke-width="0.3" stroke-dasharray="2 2"/>`;

  const parts = [
    dashedGuide(regions.spinePrintable),
    `<rect x="${regions.spineHinge.x}" y="${regions.spineHinge.y}" width="${regions.spineHinge.width}" height="${regions.spineHinge.height}" fill="rgba(200,80,80,0.12)" stroke="#b06060" stroke-width="0.3" stroke-dasharray="4 2"/>`,
    dashedGuide(regions.spineSafe),
    dashedGuide(regions.frontSafe),
    dashedGuide(regions.frontTitleZone),
    dashedGuide(regions.frontSubtitleZone),
    dashedGuide(regions.frontImageZone),
    dashedGuide(regions.spineTextZone),
  ];
  if (hasSpineImage) {
    parts.push(dashedGuide(regions.spineImageZone));
  }
  return parts.join("\n");
}

export async function generateSvg(config: BookConfig): Promise<string> {
  const font = await loadFont();
  const hasSpineImage = Boolean(config.spineImage);
  const regions = computeRegions(
    config.gridCols,
    config.gridRows,
    config.binHeightU,
    hasSpineImage,
  );
  const { dims } = regions;

  const whiteParts: string[] = [];
  const blackParts: string[] = [];
  const clipDefs: string[] = [];

  const titlePath = createCenteredTextPath(
    font,
    config.frontTitle.toUpperCase(),
    regions.frontTitleZone,
    14,
  );
  if (titlePath) {
    blackParts.push(`<path d="${titlePath.pathData}" fill="#000000"/>`);
  }

  const subtitlePaths = createMultiLineCenteredPaths(
    font,
    config.frontSubtitle,
    regions.frontSubtitleZone,
    28,
    12,
  );
  for (const d of subtitlePaths) {
    blackParts.push(`<path d="${d}" fill="#000000"/>`);
  }

  const spineFragments = createSpineTextFragments(
    font,
    config.spineTitle.toUpperCase(),
    config.spineSubtitle,
    regions.spineTextZone,
  );
  blackParts.push(...spineFragments);

  const frontSlots = computeFrontImageSlots(
    regions.frontImageZone,
    config.frontImages,
  );
  for (const slot of frontSlots) {
    if (config.includeWhiteInk) {
      whiteParts.push(renderWhiteRoundedRect(slot.slot, slot.whiteRectId));
    }
    blackParts.push(renderBlackRoundedRectStroke(slot.slot));
    if (slot.image) {
      const { clipPath, image } = renderClippedImage(
        slot.image,
        slot.slot,
        slot.clipId,
      );
      clipDefs.push(clipPath);
      blackParts.push(image);
    }
  }

  if (config.spineImage) {
    const spineSlot = computeSpineImageSlot(
      regions.spineImageZone,
      dims.spinePrintableWidth,
    );
    if (config.includeWhiteInk) {
      whiteParts.push(renderWhiteRoundedRect(spineSlot, "spine-white"));
    }
    blackParts.push(renderBlackRoundedRectStroke(spineSlot));
    const { clipPath, image } = renderClippedImage(
      config.spineImage,
      spineSlot,
      "spine-clip",
    );
    clipDefs.push(clipPath);
    blackParts.push(image);
  }

  const guides = config.showGuides
    ? renderGuideRects(regions, hasSpineImage)
    : "";

  const whiteGroup =
    config.includeWhiteInk && whiteParts.length > 0
      ? `<g id="white-ink">\n${whiteParts.join("\n")}\n</g>`
      : "";

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg"
     xmlns:xlink="http://www.w3.org/1999/xlink"
     width="${dims.totalWidth}mm"
     height="${dims.totalHeight}mm"
     viewBox="0 0 ${dims.totalWidth} ${dims.totalHeight}">
  <defs>
${clipDefs.join("\n")}
  </defs>
  ${whiteGroup}
  <g id="black-ink">
${blackParts.join("\n")}
  </g>
  ${guides}
</svg>`;
}
