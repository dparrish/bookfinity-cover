export function renderPreview(
  container: HTMLElement,
  svg: string,
  yellowBackground: boolean,
): void {
  container.innerHTML = "";
  container.classList.toggle("preview-yellow", yellowBackground);
  container.classList.add("preview-draggable");

  const hint = document.createElement("p");
  hint.className = "preview-drag-hint";
  hint.textContent = "Drag this preview into eufymake";

  const wrapper = document.createElement("div");
  wrapper.className = "preview-svg-wrapper";
  wrapper.innerHTML = svg;
  wrapper.querySelector("svg")?.setAttribute("draggable", "false");

  container.appendChild(hint);
  container.appendChild(wrapper);
}

export function setupDragExport(
  container: HTMLElement,
  getExport: () => { svg: string; filename: string } | null,
): void {
  container.setAttribute("draggable", "true");

  container.addEventListener("dragstart", (e) => {
    const payload = getExport();
    const dt = e.dataTransfer;
    if (!payload || !dt) return;

    const file = new File([payload.svg], payload.filename, {
      type: "image/svg+xml;charset=utf-8",
    });
    dt.items.add(file);
    dt.effectAllowed = "copy";
    container.title = `Drag to eufymake — ${payload.filename}`;
    container.classList.add("preview-dragging");
  });

  container.addEventListener("dragend", () => {
    container.classList.remove("preview-dragging");
  });
}

export function setPreviewLoading(container: HTMLElement): void {
  container.innerHTML = '<p class="preview-loading">Generating preview…</p>';
  container.classList.remove(
    "preview-yellow",
    "preview-draggable",
    "preview-dragging",
  );
  container.removeAttribute("title");
}

export function setPreviewError(container: HTMLElement, message: string): void {
  container.innerHTML = `<p class="preview-error">${message}</p>`;
  container.classList.remove(
    "preview-yellow",
    "preview-draggable",
    "preview-dragging",
  );
  container.removeAttribute("title");
}
