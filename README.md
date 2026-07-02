# Bookfinity SVG Generator

A client-side web tool that generates SVG cover art for [Bookfinity](https://makerworld.com/en/models/1978845-bookfinity-complete-collection) storage books. Configure text and images, preview the layout, and export an SVG sized in millimeters for UV printing with eufymake.

## Quick start

```bash
pnpm install
pnpm run dev
```

Open the URL shown in the terminal (typically `http://localhost:5173`).

Build for static hosting:

```bash
pnpm run build
pnpm run preview
```

## Usage

1. Set **grid columns**, **grid rows**, and **bin height (U)** to match your Bookfinity book (e.g. 3×4 @ 4U for M2.5 Nuts & Bolts).
2. Enter front cover and spine text. Use a newline in the front subtitle for a second line (e.g. `M2.5` + `Nuts and Bolts`).
3. Upload front cover images (horizontal row, up to 6) and an optional spine image. Images are rasterized to embedded PNG on upload.
4. Toggle **white ink** if you want white rounded rectangles behind icons (recommended on colored covers).
5. Export using **Save SVG** or drag the preview directly into eufymake Studio.

### Preview options

- **Show safe-zone guides** — dashed layout boxes in the preview only; omitted from export.
- **Yellow preview background** — simulates colored cover plastic; not included in the SVG.

### Export

- **Save SVG** — downloads the same file shown in the preview (without guides).
- **Drag preview** — drops an SVG file into eufymake. If drag fails (common with some Electron apps on Linux), use Save SVG and import from disk.

Text and settings persist in `localStorage` between sessions. Uploaded images do not — re-upload them after a refresh.

## Layout

Spine and front cover when flat:

```
[ printable spine ][ hinge ][ front cover ]
```

| Region         | Content                                                      |
| -------------- | ------------------------------------------------------------ |
| Front title    | Top of front cover, centered                                 |
| Front subtitle | Two lines supported via newline in one field                 |
| Front images   | Horizontal row (up to 6), each in a rounded rect             |
| Spine subtitle | Dominant vertical text                                       |
| Spine title    | Smaller vertical text beside subtitle                        |
| Spine image    | Optional; when absent, spine text uses the full spine height |

Exported SVGs use two ink groups when white ink is enabled:

- `white-ink` — white fills behind icons
- `black-ink` — text paths, image strokes, and embedded images

## Dimensions

Cover size is derived from Gridfinity math, with measured calibrations:

| Constant                       | Value                              |
| ------------------------------ | ---------------------------------- |
| Grid unit                      | 42 mm                              |
| Height unit (U)                | 7 mm                               |
| Cover margin                   | 2 mm (top/bottom)                  |
| Spine printable base           | 9.5 mm (so 3U → 30.5 mm printable) |
| Spine hinge (non-printable)    | 4.2 mm                             |
| Spine safe zone (left / right) | 1 mm / 2 mm                        |

Per-size front cover calibration is in `GRID_SIZE_ADJUSTMENTS` in [`src/svg/dimensions.ts`](src/svg/dimensions.ts):

| Grid size | Width adjustment | Height adjustment |
| --------- | ---------------- | ----------------- |
| 3×4       | −14 mm           | −15.5 mm          |

### Example: 3×4 @ 4U

- Spine printable: 37.5 mm
- Spine hinge: 4.2 mm
- Front cover: 112 × 156.5 mm
- Total SVG: **153.7 × 156.5 mm**

### Example: 3×4 @ 3U

- Spine printable: 30.5 mm
- Spine hinge: 4.2 mm
- Front cover: 112 × 156.5 mm
- Total SVG: **146.7 × 156.5 mm**

The dimension readout in the tool shows the exact mm size for your current settings.

## eufymake import

eufymake Studio supports SVG but may not import at the correct physical size. After uploading or drag-and-drop:

1. **Lock aspect ratio** in the dimension controls.
2. Set **height** (or width) to the mm value shown in the tool (e.g. `156.5 mm` for a 3×4 book).
3. If you enabled white ink, set the printer ink mode to include a **white layer**.
4. Align the design on the cover using the camera view.

The downloaded filename includes the size (e.g. `bookfinity-3x4-4U-153.7x156.5mm.svg`) as a reminder.

## Tech

- Vite + TypeScript, no backend
- [opentype.js](https://github.com/opentypejs/opentype.js) — text rendered as paths for consistent printing
- Archivo Black font (bundled in `public/fonts/`)
- Uploaded images embedded as PNG data URLs with `xlink:href` for importer compatibility

### Project structure

```
src/
├── main.ts           # UI wiring
├── types.ts          # BookConfig and layout types
├── ui/
│   ├── form.ts       # State, export, download
│   └── preview.ts    # Live preview and drag export
└── svg/
    ├── dimensions.ts # Parametric mm layout and calibration
    ├── layout.ts     # Region boxes and safe zones
    ├── text.ts       # Path generation and spine columns
    ├── images.ts     # Image embed and rasterization
    └── generator.ts  # SVG assembly
```

## Calibration

If the print does not align with your physical cover:

1. Measure your printed cover (spine printable + hinge + front panel, unfolded).
2. Compare to the dimensions shown in the tool.
3. Adjust constants in [`src/svg/dimensions.ts`](src/svg/dimensions.ts):
   - `SPINE_PRINTABLE_BASE_MM`, `SPINE_HINGE_MM` — spine width
   - `SPINE_SAFE_INSET_LEFT_MM`, `SPINE_SAFE_INSET_RIGHT_MM` — spine text/image padding
   - `GRID_SIZE_ADJUSTMENTS` — per grid-size front cover corrections (add entries like `"3x4"`)
4. Re-export and test on scrap material.
