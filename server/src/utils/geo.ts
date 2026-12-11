/** Metres per degree of latitude on the sphere MySQL uses for ST_Distance_Sphere (R = 6,370,986 m). */
const METERS_PER_DEG_LAT = (Math.PI / 180) * 6_370_986

export interface BoundingBox {
  minLat: number
  maxLat: number
  minLng: number
  maxLng: number
  /** false when the longitude range cannot be expressed as a simple BETWEEN (poles / antimeridian) */
  useLng: boolean
}

/**
 * Conservative lat/lng box that contains every point within `radiusKm` of the centre.
 * A 1% margin (+ 1e-6 deg) guarantees no point inside the true radius is ever excluded,
 * so it is safe as a pre-filter before the exact ST_Distance_Sphere check.
 */
export function spatialBoundingBox(centerLat: number, centerLng: number, radiusKm: number): BoundingBox {
  const dLat = ((radiusKm * 1000) / METERS_PER_DEG_LAT) * 1.01 + 1e-6
  const minLat = Math.max(-90, centerLat - dLat)
  const maxLat = Math.min(90, centerLat + dLat)
  const nearPole = centerLat - dLat <= -90 || centerLat + dLat >= 90
  if (nearPole) return { minLat, maxLat, minLng: -180, maxLng: 180, useLng: false }
  // Longitude degrees shrink with cos(lat); use the latitude edge closest to the pole (largest span).
  const worstLat = Math.max(Math.abs(centerLat - dLat), Math.abs(centerLat + dLat))
  const dLng = dLat / Math.cos((worstLat * Math.PI) / 180)
  const minLng = centerLng - dLng
  const maxLng = centerLng + dLng
  const crossesAntimeridian = minLng < -180 || maxLng > 180
  return { minLat, maxLat, minLng, maxLng, useLng: !crossesAntimeridian }
}