// Browser-side image helpers: reading, resizing and cropping before upload.

export function readAsDataUrl(file: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Could not read that file."));
    reader.readAsDataURL(file);
  });
}

export function loadImage(source: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Could not open that image."));
    image.src = source;
  });
}

function canvasOf(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Your browser could not process that image.");
  return { canvas, context };
}

// Shrinks an image so its longest side is at most `maxSide`, returned as a JPEG data URL.
export async function compressImage(file: Blob, maxSide = 1400, quality = 0.75) {
  const image = await loadImage(await readAsDataUrl(file));
  const scale = Math.min(1, maxSide / Math.max(image.naturalWidth, image.naturalHeight));
  const { canvas, context } = canvasOf(image.naturalWidth * scale, image.naturalHeight * scale);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", quality);
}

// The frame vehicle photos are shown in (width / height).
export const photoAspect = 4 / 3;

export type CropFrame = { zoom: number; x: number; y: number };

// Crops `source` to the photo frame. x and y are 0–100 positions of the visible window.
export async function cropImage(source: string, { zoom, x, y }: CropFrame, outputWidth = 1440) {
  const image = await loadImage(source);
  const baseWidth = Math.min(image.naturalWidth, image.naturalHeight * photoAspect);
  const cropWidth = baseWidth / zoom;
  const cropHeight = cropWidth / photoAspect;
  const sx = Math.max(0, image.naturalWidth - cropWidth) * x / 100;
  const sy = Math.max(0, image.naturalHeight - cropHeight) * y / 100;
  const { canvas, context } = canvasOf(outputWidth, outputWidth / photoAspect);
  context.drawImage(image, sx, sy, cropWidth, cropHeight, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.86);
}

// Checks a chosen file against allowed types and a size limit; returns an error message or "".
export function checkFile(file: File, types: string[], maxBytes: number, label: string) {
  if (!types.some((type) => type.endsWith("/*") ? file.type.startsWith(type.slice(0, -1)) : file.type === type)) {
    return `${file.name} is not a supported file type. Choose ${label}.`;
  }
  if (file.size > maxBytes) return `${file.name} is too large. The limit is ${Math.round(maxBytes / 1024 / 1024)} MB.`;
  return "";
}
