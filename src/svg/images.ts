import type { ImageData, Rect } from "../types";

const ROUNDED_RX_MM = 4;
const SLOT_GAP_MM = 3;
const SLOT_PADDING_MM = 2;
const MAX_FRONT_IMAGES = 6;

export interface ImageSlot {
  slot: Rect;
  image?: ImageData;
  clipId: string;
  whiteRectId: string;
}

export function computeFrontImageSlots(
  zone: Rect,
  images: ImageData[],
): ImageSlot[] {
  const count = Math.min(images.length, MAX_FRONT_IMAGES);
  if (count === 0) return [];

  const totalGap = SLOT_GAP_MM * (count - 1);
  const slotWidth = (zone.width - totalGap) / count;
  const slotHeight = zone.height - SLOT_PADDING_MM * 2;
  const slotY = zone.y + (zone.height - slotHeight) / 2;

  return Array.from({ length: count }, (_, i) => ({
    slot: {
      x: zone.x + i * (slotWidth + SLOT_GAP_MM),
      y: slotY,
      width: slotWidth,
      height: slotHeight,
    },
    image: images[i],
    clipId: `front-clip-${i}`,
    whiteRectId: `front-white-${i}`,
  }));
}

export function computeSpineImageSlot(zone: Rect, spineWidth: number): Rect {
  const maxWidth = spineWidth * 0.6;
  const size = Math.min(
    maxWidth,
    zone.width - SLOT_PADDING_MM * 2,
    zone.height - SLOT_PADDING_MM * 2,
  );
  return {
    x: zone.x + (zone.width - size) / 2,
    y: zone.y + (zone.height - size) / 2,
    width: size,
    height: size,
  };
}

function fitImageInRect(image: ImageData, rect: Rect): Rect {
  const scale = Math.min(rect.width / image.width, rect.height / image.height);
  const w = image.width * scale;
  const h = image.height * scale;
  return {
    x: rect.x + (rect.width - w) / 2,
    y: rect.y + (rect.height - h) / 2,
    width: w,
    height: h,
  };
}

export function renderWhiteRoundedRect(slot: Rect, id: string): string {
  return `<rect id="${id}" x="${slot.x}" y="${slot.y}" width="${slot.width}" height="${slot.height}" rx="${ROUNDED_RX_MM}" fill="#ffffff"/>`;
}

export function renderBlackRoundedRectStroke(slot: Rect): string {
  return `<rect x="${slot.x}" y="${slot.y}" width="${slot.width}" height="${slot.height}" rx="${ROUNDED_RX_MM}" fill="none" stroke="#000000" stroke-width="0.8"/>`;
}

function escapeXmlAttr(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

export function renderClippedImage(
  image: ImageData,
  slot: Rect,
  clipId: string,
): { clipPath: string; image: string } {
  const fitted = fitImageInRect(image, {
    x: slot.x + SLOT_PADDING_MM,
    y: slot.y + SLOT_PADDING_MM,
    width: slot.width - SLOT_PADDING_MM * 2,
    height: slot.height - SLOT_PADDING_MM * 2,
  });
  const href = escapeXmlAttr(image.dataUrl);
  return {
    clipPath: `<clipPath id="${clipId}" clipPathUnits="userSpaceOnUse"><rect x="${slot.x}" y="${slot.y}" width="${slot.width}" height="${slot.height}" rx="${ROUNDED_RX_MM}"/></clipPath>`,
    image: `<image x="${fitted.x}" y="${fitted.y}" width="${fitted.width}" height="${fitted.height}" xlink:href="${href}" href="${href}" clip-path="url(#${clipId})" preserveAspectRatio="xMidYMid meet"/>`,
  };
}

async function rasterizeToPngDataUrl(
  src: string,
  width: number,
  height: number,
): Promise<string> {
  const img = await loadImageElement(src);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas not supported");
  ctx.drawImage(img, 0, 0, width, height);
  return canvas.toDataURL("image/png");
}

export async function fileToImageData(file: File): Promise<ImageData> {
  const dataUrl = await readFileAsDataUrl(file);
  const { width, height } = await loadImageDimensions(dataUrl);
  const pngDataUrl = await rasterizeToPngDataUrl(dataUrl, width, height);
  return { dataUrl: pngDataUrl, width, height };
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

function loadImageDimensions(
  dataUrl: string,
): Promise<{ width: number; height: number }> {
  return loadImageElement(dataUrl).then((img) => ({
    width: img.naturalWidth,
    height: img.naturalHeight,
  }));
}

function loadImageElement(dataUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Failed to load image"));
    img.src = dataUrl;
  });
}
