// ml/featurize.js
export const MODES = ['car', 'bus', 'train', 'flight']

/**
 * We fit ONE linear model PER MODE:
 * y = w0 + w1*distance + w2*travellers + w3*driverDays + w4*driverPerDay + w5*hillsPercent
 * (All currency in INR for training/prediction)
 */
export function makeFeatures(row) {
  const {
    distanceKm = 0,
    travellers = 1,
    driverPerDay = 0,
    driverDays = 0,
    hillsPercent = 0
  } = row

  // Bias term + raw features (simple and interpretable)
  return [
    1,
    Number(distanceKm) || 0,
    Number(travellers) || 0,
    Number(driverDays) || 0,
    Number(driverPerDay) || 0,
    Number(hillsPercent) || 0
  ]
}

export function fields() {
  return ['bias', 'distanceKm', 'travellers', 'driverDays', 'driverPerDay', 'hillsPercent']
}
