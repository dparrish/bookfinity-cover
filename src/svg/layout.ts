import {
  SAFE_ZONE_INSET_MM,
  SPINE_SAFE_INSET_LEFT_MM,
  SPINE_SAFE_INSET_RIGHT_MM,
  computeLayout,
} from "./dimensions";
import type { LayoutRegions, Rect } from "../types";

function insetRect(rect: Rect, inset: number, rightInset = inset): Rect {
  return {
    x: rect.x + inset,
    y: rect.y + inset,
    width: Math.max(0, rect.width - inset - rightInset),
    height: Math.max(0, rect.height - inset * 2),
  };
}

function splitVertical(
  rect: Rect,
  topRatio: number,
  middleRatio: number,
): [Rect, Rect, Rect] {
  const topHeight = rect.height * topRatio;
  const middleHeight = rect.height * middleRatio;
  const bottomHeight = rect.height - topHeight - middleHeight;
  return [
    { x: rect.x, y: rect.y, width: rect.width, height: topHeight },
    {
      x: rect.x,
      y: rect.y + topHeight,
      width: rect.width,
      height: middleHeight,
    },
    {
      x: rect.x,
      y: rect.y + topHeight + middleHeight,
      width: rect.width,
      height: bottomHeight,
    },
  ];
}

export function computeRegions(
  cols: number,
  rows: number,
  binHeightU: number,
  hasSpineImage = false,
): LayoutRegions {
  const dims = computeLayout(cols, rows, binHeightU);
  const spinePrintable: Rect = {
    x: 0,
    y: 0,
    width: dims.spinePrintableWidth,
    height: dims.frontHeight,
  };
  const spineHinge: Rect = {
    x: dims.spinePrintableWidth,
    y: 0,
    width: dims.spineHingeWidth,
    height: dims.frontHeight,
  };
  const spine: Rect = {
    x: 0,
    y: 0,
    width: dims.spineWidth,
    height: dims.frontHeight,
  };
  const front: Rect = {
    x: dims.spineWidth,
    y: 0,
    width: dims.frontWidth,
    height: dims.frontHeight,
  };
  // Content stays in printable spine only; extra inset on hinge side.
  const spineSafe: Rect = {
    x: spinePrintable.x + SPINE_SAFE_INSET_LEFT_MM,
    y: spinePrintable.y + SAFE_ZONE_INSET_MM,
    width: Math.max(
      0,
      spinePrintable.width -
        SPINE_SAFE_INSET_LEFT_MM -
        SPINE_SAFE_INSET_RIGHT_MM,
    ),
    height: Math.max(0, spinePrintable.height - SAFE_ZONE_INSET_MM * 2),
  };
  const frontSafe = insetRect(front, SAFE_ZONE_INSET_MM);
  const [frontTitleZone, frontSubtitleZone, frontImageZone] = splitVertical(
    frontSafe,
    0.15,
    0.35,
  );

  let spineTextZone: Rect;
  let spineImageZone: Rect;

  if (hasSpineImage) {
    const textHeight = spineSafe.height * 0.65;
    spineTextZone = {
      x: spineSafe.x,
      y: spineSafe.y,
      width: spineSafe.width,
      height: textHeight,
    };
    spineImageZone = {
      x: spineSafe.x,
      y: spineSafe.y + textHeight,
      width: spineSafe.width,
      height: spineSafe.height - textHeight,
    };
  } else {
    spineTextZone = { ...spineSafe };
    spineImageZone = {
      x: spineSafe.x,
      y: spineSafe.y + spineSafe.height,
      width: spineSafe.width,
      height: 0,
    };
  }

  return {
    dims,
    spine,
    spinePrintable,
    spineHinge,
    front,
    spineSafe,
    frontSafe,
    frontTitleZone,
    frontSubtitleZone,
    frontImageZone,
    spineTextZone,
    spineImageZone,
  };
}
