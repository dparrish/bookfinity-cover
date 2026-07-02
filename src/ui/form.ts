import type { BookConfig } from "../types";
import { formatFilename, formatSizeLabel } from "../svg/dimensions";
import { computeLayout } from "../svg/dimensions";
import { generateSvg } from "../svg/generator";

export interface FormState {
  gridCols: number;
  gridRows: number;
  binHeightU: number;
  frontTitle: string;
  frontSubtitle: string;
  spineTitle: string;
  spineSubtitle: string;
  includeWhiteInk: boolean;
  showGuides: boolean;
  yellowPreview: boolean;
}

const STORAGE_KEY = "bookfinity-generator-state";

export function loadFormState(): Partial<FormState> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Partial<FormState>) : {};
  } catch {
    return {};
  }
}

export function saveFormState(state: FormState): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export function createDefaultState(): FormState {
  const saved = loadFormState();
  return {
    gridCols: saved.gridCols ?? 3,
    gridRows: saved.gridRows ?? 4,
    binHeightU: saved.binHeightU ?? 4,
    frontTitle: saved.frontTitle ?? "BOOKFINITY",
    frontSubtitle: saved.frontSubtitle ?? "M2.5\nNuts and Bolts",
    spineTitle: saved.spineTitle ?? "BOOKFINITY",
    spineSubtitle: saved.spineSubtitle ?? "M2.5",
    includeWhiteInk: saved.includeWhiteInk ?? true,
    showGuides: saved.showGuides ?? true,
    yellowPreview: saved.yellowPreview ?? true,
  };
}

export function buildConfig(
  state: FormState,
  frontImages: BookConfig["frontImages"],
  spineImage?: BookConfig["spineImage"],
): BookConfig {
  return {
    gridCols: state.gridCols,
    gridRows: state.gridRows,
    binHeightU: state.binHeightU,
    frontTitle: state.frontTitle,
    frontSubtitle: state.frontSubtitle,
    spineTitle: state.spineTitle,
    spineSubtitle: state.spineSubtitle,
    frontImages,
    spineImage,
    includeWhiteInk: state.includeWhiteInk,
    showGuides: state.showGuides,
  };
}

export async function exportSvg(
  config: BookConfig,
): Promise<{ svg: string; filename: string }> {
  const exportConfig = { ...config, showGuides: false };
  const svg = await generateSvg(exportConfig);
  const dims = computeLayout(
    config.gridCols,
    config.gridRows,
    config.binHeightU,
  );
  const filename = formatFilename(
    config.gridCols,
    config.gridRows,
    config.binHeightU,
    dims,
  );
  return { svg, filename };
}

export function downloadSvg(svg: string, filename: string): void {
  const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function svgToFile(svg: string, filename: string): File {
  return new File([svg], filename, { type: "image/svg+xml" });
}

export function getDimensionLabel(
  cols: number,
  rows: number,
  binHeightU: number,
): string {
  const dims = computeLayout(cols, rows, binHeightU);
  const w = Math.round(dims.totalWidth * 10) / 10;
  const h = Math.round(dims.totalHeight * 10) / 10;
  const spinePrint = Math.round(dims.spinePrintableWidth * 10) / 10;
  const spineHinge = Math.round(dims.spineHingeWidth * 10) / 10;
  return `${formatSizeLabel(cols, rows, binHeightU)} — ${w} × ${h} mm (spine printable ${spinePrint} + hinge ${spineHinge})`;
}
