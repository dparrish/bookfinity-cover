export interface ImageData {
  dataUrl: string;
  width: number;
  height: number;
}

export interface BookConfig {
  gridCols: number;
  gridRows: number;
  binHeightU: number;
  frontTitle: string;
  frontSubtitle: string;
  spineTitle: string;
  spineSubtitle: string;
  frontImages: ImageData[];
  spineImage?: ImageData;
  includeWhiteInk: boolean;
  showGuides: boolean;
}

export interface LayoutDimensions {
  frontWidth: number;
  frontHeight: number;
  spinePrintableWidth: number;
  spineHingeWidth: number;
  spineWidth: number;
  totalWidth: number;
  totalHeight: number;
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface LayoutRegions {
  dims: LayoutDimensions;
  spine: Rect;
  spinePrintable: Rect;
  spineHinge: Rect;
  front: Rect;
  spineSafe: Rect;
  frontSafe: Rect;
  frontTitleZone: Rect;
  frontSubtitleZone: Rect;
  frontImageZone: Rect;
  spineTextZone: Rect;
  spineImageZone: Rect;
}
