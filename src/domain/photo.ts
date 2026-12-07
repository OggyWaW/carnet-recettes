/** Dimensions qui font tenir le plus grand côté dans `maxPx`, proportions gardées, sans agrandir. */
export function targetSize(width: number, height: number, maxPx: number): { width: number; height: number } {
  const ratio = Math.min(1, maxPx / Math.max(width, height))
  return { width: Math.round(width * ratio), height: Math.round(height * ratio) }
}

/**
 * Photo redimensionnée (1600 px max) et recompressée en JPEG : une photo de téléphone
 * de plusieurs Mo descend à quelques centaines de Ko avant stockage et envoi sur OneDrive.
 */
export async function resizePhoto(file: Blob, maxPx = 1600, quality = 0.82): Promise<Blob> {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  const { width, height } = targetSize(bitmap.width, bitmap.height, maxPx)
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Impossible de préparer la photo.')
  ctx.drawImage(bitmap, 0, 0, width, height)
  bitmap.close()
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Impossible de préparer la photo.'))), 'image/jpeg', quality),
  )
}
