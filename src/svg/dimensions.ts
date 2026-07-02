import type { LayoutDimensions } from "../types";

export const GRID_UNIT_MM = 42;
export const HEIGHT_UNIT_MM = 7;
export const COVER_MARGIN_MM = 2;
export const SAFE_ZONE_INSET_MM = 3;

/** Spine printable area horizontal safe zone (outer edge / hinge side). */
export const SPINE_SAFE_INSET_LEFT_MM = 1;
export const SPINE_SAFE_INSET_RIGHT_MM = 2;

/** Calibrated so 3U printable width = 30.5 mm (3 × 7 + 9.5). */
export const SPINE_PRINTABLE_BASE_MM = 9.5;

/** Non-printable hinge strip to the right of the spine printable area. */
export const SPINE_HINGE_MM = 4.2;

export function spinePrintableWidth(binHeightU: number): number {
  return binHeightU * HEIGHT_UNIT_MM + SPINE_PRINTABLE_BASE_MM;
}

export function spineHingeWidth(): number {
  return SPINE_HINGE_MM;
}

export function spineTotalWidth(binHeightU: number): number {
  return spinePrintableWidth(binHeightU) + spineHingeWidth();
}

/** Measured calibration offsets per grid size (cols × rows). */
const GRID_SIZE_ADJUSTMENTS: Record<
  string,
  { widthDelta: number; heightDelta: number }
> = {
  "3x4": { widthDelta: -14, heightDelta: -15.5 },
};

function gridAdjustments(
  cols: number,
  rows: number,
): {
  widthDelta: number;
  heightDelta: number;
} {
  return (
    GRID_SIZE_ADJUSTMENTS[`${cols}x${rows}`] ?? {
      widthDelta: 0,
      heightDelta: 0,
    }
  );
}

export function computeLayout(
  cols: number,
  rows: number,
  binHeightU: number,
): LayoutDimensions {
  const { widthDelta, heightDelta } = gridAdjustments(cols, rows);
  const frontWidth = cols * GRID_UNIT_MM + widthDelta;
  const frontHeight = rows * GRID_UNIT_MM + COVER_MARGIN_MM * 2 + heightDelta;
  const spinePrintableWidthMm = spinePrintableWidth(binHeightU);
  const spineHingeWidthMm = spineHingeWidth();
  const spineWidth = spinePrintableWidthMm + spineHingeWidthMm;
  return {
    frontWidth,
    frontHeight,
    spinePrintableWidth: spinePrintableWidthMm,
    spineHingeWidth: spineHingeWidthMm,
    spineWidth,
    totalWidth: spineWidth + frontWidth,
    totalHeight: frontHeight,
  };
}

export function formatSizeLabel(
  cols: number,
  rows: number,
  binHeightU: number,
): string {
  return `${cols}x${rows}-${binHeightU}U`;
}

export function formatFilename(
  cols: number,
  rows: number,
  binHeightU: number,
  dims: LayoutDimensions,
): string {
  const w = Math.round(dims.totalWidth * 10) / 10;
  const h = Math.round(dims.totalHeight * 10) / 10;
  return `bookfinity-${cols}x${rows}-${binHeightU}U-${w}x${h}mm.svg`;
}
