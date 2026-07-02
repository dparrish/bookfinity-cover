import "./style.css";
import type { ImageData } from "./types";
import { fileToImageData } from "./svg/images";
import { generateSvg } from "./svg/generator";
import {
  buildConfig,
  createDefaultState,
  downloadSvg,
  exportSvg,
  getDimensionLabel,
  saveFormState,
  type FormState,
} from "./ui/form";
import {
  renderPreview,
  setPreviewError,
  setPreviewLoading,
  setupDragExport,
} from "./ui/preview";

const app = document.querySelector<HTMLDivElement>("#app")!;
const state = createDefaultState();
let frontImages: ImageData[] = [];
let spineImage: ImageData | undefined;
let previewTimer: ReturnType<typeof setTimeout> | null = null;
let cachedExport: { svg: string; filename: string } | null = null;

app.innerHTML = `
  <header class="header">
    <h1>Bookfinity SVG Generator</h1>
    <p class="subtitle">Generate UV-printable cover SVGs for Bookfinity storage books</p>
  </header>
  <main class="layout">
    <section class="panel controls">
      <h2>Book size</h2>
      <div class="field-row">
        <label>Grid columns <input type="number" id="gridCols" min="1" max="8" value="${state.gridCols}"></label>
        <label>Grid rows <input type="number" id="gridRows" min="1" max="8" value="${state.gridRows}"></label>
        <label>Bin height (U) <input type="number" id="binHeightU" min="2" max="20" value="${state.binHeightU}"></label>
      </div>
      <p class="dim-readout" id="dimReadout"></p>

      <h2>Front cover</h2>
      <label class="field">Title <input type="text" id="frontTitle" value="${escapeAttr(state.frontTitle)}"></label>
      <label class="field">Subtitle <span class="hint">(use Enter for a second line)</span>
        <textarea id="frontSubtitle" rows="2">${escapeHtml(state.frontSubtitle)}</textarea>
      </label>
      <label class="field">Images <span class="hint">(horizontal row, up to 6)</span>
        <input type="file" id="frontImages" accept="image/*" multiple>
      </label>
      <ul class="thumb-list" id="frontThumbList"></ul>

      <h2>Spine</h2>
      <label class="field">Title <input type="text" id="spineTitle" value="${escapeAttr(state.spineTitle)}"></label>
      <label class="field">Subtitle <input type="text" id="spineSubtitle" value="${escapeAttr(state.spineSubtitle)}"></label>
      <label class="field">Image
        <input type="file" id="spineImage" accept="image/*">
      </label>
      <div class="thumb-single" id="spineThumb"></div>

      <h2>Options</h2>
      <label class="checkbox"><input type="checkbox" id="includeWhiteInk" ${state.includeWhiteInk ? "checked" : ""}> Include white ink (icon backgrounds)</label>
      <label class="checkbox"><input type="checkbox" id="showGuides" ${state.showGuides ? "checked" : ""}> Show safe-zone guides (preview only)</label>
      <label class="checkbox"><input type="checkbox" id="yellowPreview" ${state.yellowPreview ? "checked" : ""}> Yellow preview background</label>

      <div class="actions">
        <button type="button" id="saveSvg" class="btn-primary">Save SVG</button>
      </div>
      <div class="eufy-hint" id="eufyHint"></div>
    </section>

    <section class="panel preview-panel">
      <h2>Preview <span class="hint">(drag into eufymake)</span></h2>
      <div id="preview" class="preview"></div>
    </section>
  </main>
`;

function escapeAttr(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/"/g, "&quot;");
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function readState(): FormState {
  return {
    gridCols: clampInt(q("#gridCols"), 1, 8),
    gridRows: clampInt(q("#gridRows"), 1, 8),
    binHeightU: clampInt(q("#binHeightU"), 2, 20),
    frontTitle: (q("#frontTitle") as HTMLInputElement).value,
    frontSubtitle: (q("#frontSubtitle") as HTMLTextAreaElement).value,
    spineTitle: (q("#spineTitle") as HTMLInputElement).value,
    spineSubtitle: (q("#spineSubtitle") as HTMLInputElement).value,
    includeWhiteInk: (q("#includeWhiteInk") as HTMLInputElement).checked,
    showGuides: (q("#showGuides") as HTMLInputElement).checked,
    yellowPreview: (q("#yellowPreview") as HTMLInputElement).checked,
  };
}

function q(sel: string): HTMLElement {
  return document.querySelector(sel)!;
}

function clampInt(el: HTMLElement, min: number, max: number): number {
  const n = parseInt((el as HTMLInputElement).value, 10);
  if (Number.isNaN(n)) return min;
  return Math.min(max, Math.max(min, n));
}

function updateDimReadout(): void {
  const s = readState();
  const label = getDimensionLabel(s.gridCols, s.gridRows, s.binHeightU);
  q("#dimReadout").textContent = label;
  q("#eufyHint").innerHTML = `
    <strong>eufymake:</strong> Drag the preview into eufymake, or use Save SVG.
    After import, lock aspect ratio and set size to
    <strong>${label.split("—")[1]?.trim() ?? ""}</strong>.
    ${s.includeWhiteInk ? "Enable white ink mode for icon backgrounds." : ""}
  `;
}

function renderFrontThumbs(): void {
  const list = q("#frontThumbList");
  list.innerHTML = "";
  frontImages.forEach((img, i) => {
    const li = document.createElement("li");
    li.innerHTML = `
      <img src="${img.dataUrl}" alt="Front image ${i + 1}">
      <button type="button" data-index="${i}" aria-label="Remove">×</button>
    `;
    li.querySelector("button")!.addEventListener("click", () => {
      frontImages.splice(i, 1);
      renderFrontThumbs();
      schedulePreview();
    });
    list.appendChild(li);
  });
}

function renderSpineThumb(): void {
  const el = q("#spineThumb");
  if (!spineImage) {
    el.innerHTML = "";
    return;
  }
  el.innerHTML = `
    <img src="${spineImage.dataUrl}" alt="Spine image">
    <button type="button" id="clearSpine" aria-label="Remove">×</button>
  `;
  q("#clearSpine").addEventListener("click", () => {
    spineImage = undefined;
    (q("#spineImage") as HTMLInputElement).value = "";
    renderSpineThumb();
    schedulePreview();
  });
}

async function updatePreview(): Promise<void> {
  const preview = q("#preview");
  setPreviewLoading(preview);
  try {
    const s = readState();
    saveFormState(s);
    const config = buildConfig(s, frontImages, spineImage);
    const [previewSvg, exported] = await Promise.all([
      generateSvg({ ...config, showGuides: s.showGuides }),
      exportSvg(config),
    ]);
    cachedExport = exported;
    renderPreview(preview, previewSvg, s.yellowPreview);
    updateDimReadout();
  } catch (err) {
    setPreviewError(
      preview,
      err instanceof Error ? err.message : "Preview failed",
    );
  }
}

function schedulePreview(): void {
  if (previewTimer) clearTimeout(previewTimer);
  previewTimer = setTimeout(() => void updatePreview(), 150);
}

function bindEvents(): void {
  const inputs = app.querySelectorAll("input, textarea");
  inputs.forEach((el) => {
    el.addEventListener("input", schedulePreview);
    el.addEventListener("change", schedulePreview);
  });

  q("#frontImages").addEventListener("change", async (e) => {
    const files = Array.from((e.target as HTMLInputElement).files ?? []);
    if (files.length === 0) return;
    const newImages = await Promise.all(
      files.slice(0, 6 - frontImages.length).map(fileToImageData),
    );
    frontImages = [...frontImages, ...newImages].slice(0, 6);
    (e.target as HTMLInputElement).value = "";
    renderFrontThumbs();
    schedulePreview();
  });

  q("#spineImage").addEventListener("change", async (e) => {
    const file = (e.target as HTMLInputElement).files?.[0];
    if (!file) return;
    spineImage = await fileToImageData(file);
    renderSpineThumb();
    schedulePreview();
  });

  q("#saveSvg").addEventListener("click", async () => {
    if (cachedExport) {
      downloadSvg(cachedExport.svg, cachedExport.filename);
      return;
    }
    const s = readState();
    const config = buildConfig(s, frontImages, spineImage);
    const { svg, filename } = await exportSvg(config);
    downloadSvg(svg, filename);
  });
}

bindEvents();
setupDragExport(q("#preview"), () => cachedExport);
renderFrontThumbs();
renderSpineThumb();
updateDimReadout();
void updatePreview();
