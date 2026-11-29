const MAX_INLINE_IMAGE_BYTES = 4 * 1024 * 1024;
const MAX_ANALYSIS_DIMENSION = 5600;
const SUPPORTED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

function readAsDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Could not read the selected image.'));
    };
    reader.onerror = () => reject(new Error('Could not read the selected image.'));
    reader.readAsDataURL(file);
  });
}

function canvasToJpeg(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('Could not prepare the selected image.'))),
      'image/jpeg',
      quality
    );
  });
}

export async function prepareImageForAnalysis(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose an image file to analyze.');
  }

  const image = await createImageBitmap(file);
  try {
    const largestDimension = Math.max(image.width, image.height);
    const needsConversion =
      file.size > MAX_INLINE_IMAGE_BYTES ||
      largestDimension > MAX_ANALYSIS_DIMENSION ||
      !SUPPORTED_IMAGE_TYPES.has(file.type.toLowerCase());
    if (!needsConversion) return readAsDataUrl(file);

    const canvas = document.createElement('canvas');
    let scale = Math.min(1, MAX_ANALYSIS_DIMENSION / largestDimension);
    let quality = 0.9;

    for (let attempt = 0; attempt < 8; attempt += 1) {
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Image processing is not available in this browser.');
      context.fillStyle = '#fff';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0, canvas.width, canvas.height);

      const blob = await canvasToJpeg(canvas, quality);
      if (blob.size <= MAX_INLINE_IMAGE_BYTES) return readAsDataUrl(blob);
      if (quality > 0.66) quality -= 0.08;
      else {
        scale *= 0.8;
        quality = 0.9;
      }
    }

    throw new Error('This image is too large to analyze. Please select a smaller image.');
  } finally {
    image.close();
  }
}
