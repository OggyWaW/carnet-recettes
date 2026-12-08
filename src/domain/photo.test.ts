import { sharePhoto, targetSize } from './photo'

describe('targetSize', () => {
  it('fits the longest side into the limit, keeping the ratio', () => {
    expect(targetSize(4000, 3000, 1600)).toEqual({ width: 1600, height: 1200 })
    expect(targetSize(3000, 4000, 1600)).toEqual({ width: 1200, height: 1600 })
  })

  it('keeps small images unchanged', () => {
    expect(targetSize(800, 600, 1600)).toEqual({ width: 800, height: 600 })
  })
})

describe('sharePhoto', () => {
  it('shrinks the shared photo to 480 px WebP', async () => {
    const resize = vi.fn(async () => new Blob([], { type: 'image/webp' }))
    expect((await sharePhoto(new Blob(), resize)).type).toBe('image/webp')
    expect(resize).toHaveBeenCalledTimes(1)
    expect(resize).toHaveBeenCalledWith(expect.any(Blob), 480, 0.5, 'image/webp')
  })

  it('falls back to JPEG when the browser cannot make WebP', async () => {
    const resize = vi.fn(async (_b: Blob, _px?: number, _q?: number, type?: string) =>
      new Blob([], { type: type === 'image/webp' ? 'image/png' : 'image/jpeg' }),
    )
    expect((await sharePhoto(new Blob(), resize)).type).toBe('image/jpeg')
    expect(resize).toHaveBeenLastCalledWith(expect.any(Blob), 480, 0.6, 'image/jpeg')
  })
})
