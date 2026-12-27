export function fitSize(w: number, h: number, max: number): { width: number; height: number } {
  const scale = Math.min(1, max / Math.max(w, h));
  return { width: Math.round(w * scale), height: Math.round(h * scale) };
}

/** Fotoğrafı küçültüp JPEG base64 olarak döndürür (saklanmaz). */
export async function prepareImage(file: Blob): Promise<string> {
  try {
    const bitmap = await createImageBitmap(file);
    const canvas = document.createElement('canvas');
    Object.assign(canvas, fitSize(bitmap.width, bitmap.height, 1024));
    canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const data = canvas.toDataURL('image/jpeg', 0.8).split(',')[1];
    if (!data) throw new Error('empty');
    return data;
  } catch {
    throw new Error('Fotoğraf okunamadı. Başka bir fotoğraf dene.');
  }
}
