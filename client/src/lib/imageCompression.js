import imageCompression from 'browser-image-compression';

export function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

// Re-encode through canvas to guarantee all EXIF metadata (including GPS coordinates) is stripped.
async function stripExifViaCanvas(file, maxDimension = 1600, quality = 0.85) {
  const bitmapUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = bitmapUrl;
    });

    const scale = Math.min(1, maxDimension / Math.max(img.width || 1, img.height || 1));
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0, width, height);

    const blob = await new Promise((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/jpeg', quality)
    );
    return new File([blob], 'photo.jpg', { type: 'image/jpeg' });
  } finally {
    URL.revokeObjectURL(bitmapUrl);
  }
}

export async function compressPropertyPhoto(file) {
  const cleanFile = await stripExifViaCanvas(file, 1600, 0.88);
  const [fullFile, thumbFile] = await Promise.all([
    imageCompression(cleanFile, {
      maxSizeMB: 0.25,
      maxWidthOrHeight: 1600,
      useWebWorker: true,
      preserveExif: false,
    }),
    imageCompression(cleanFile, {
      maxSizeMB: 0.06,
      maxWidthOrHeight: 480,
      useWebWorker: true,
      preserveExif: false,
    }),
  ]);
  return { fullFile, thumbFile };
}
