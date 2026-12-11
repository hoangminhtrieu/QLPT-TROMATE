import { describe, expect, it } from 'vitest'
import { spatialBoundingBox } from './geo.js'

// Haversine on the same sphere radius MySQL uses
function distM(lat1: number, lng1: number, lat2: number, lng2: number) {
  const R = 6_370_986
  const rad = (d: number) => (d * Math.PI) / 180
  const a = Math.sin(rad(lat2 - lat1) / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lng2 - lng1) / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(a))
}

describe('spatialBoundingBox', () => {
  it('never excludes a point that is inside the radius (random property check)', () => {
    const centers: Array<[number, number]> = [[10.77, 106.7], [0, 0], [60, 25], [-33.9, 151.2], [21.03, 105.85]]
    for (const [cLat, cLng] of centers) {
      for (const radiusKm of [0.5, 5, 25, 100]) {
        const box = spatialBoundingBox(cLat, cLng, radiusKm)
        for (let i = 0; i < 4000; i++) {
          const lat = cLat + (Math.random() - 0.5) * 4
          const lng = cLng + (Math.random() - 0.5) * 4
          if (lat < -90 || lat > 90 || lng < -180 || lng > 180) continue
          if (distM(cLat, cLng, lat, lng) <= radiusKm * 1000) {
            expect(lat).toBeGreaterThanOrEqual(box.minLat)
            expect(lat).toBeLessThanOrEqual(box.maxLat)
            if (box.useLng) {
              expect(lng).toBeGreaterThanOrEqual(box.minLng)
              expect(lng).toBeLessThanOrEqual(box.maxLng)
            }
          }
        }
      }
    }
  })

  it('is much smaller than the whole map and disables longitude near poles/antimeridian', () => {
    const b = spatialBoundingBox(10.77, 106.7, 5)
    expect(b.maxLat - b.minLat).toBeLessThan(0.2)
    expect(spatialBoundingBox(89.9, 0, 50).useLng).toBe(false)
    expect(spatialBoundingBox(0, 179.9, 50).useLng).toBe(false)
  })
})