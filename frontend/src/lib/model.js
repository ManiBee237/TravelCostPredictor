export const MODES = {
  car:   { key: 'car', label: 'Car', base: 80, perKm: 12, perPerson: 0 },
  bus:   { key: 'bus', label: 'Bus', base: 30, perKm: 3.5, perPerson: 0 },
  train: { key: 'train', label: 'Train', base: 50, perKm: 2.8, perPerson: 0 },
  flight:{ key: 'flight', label: 'Flight', base: 500, perKm: 6.5, perPerson: 50 },
}

export function estimateCost({ distanceKm, travellers, tariff }) {
  const base = Number(tariff.base)
  const distance = Number(tariff.perKm) * Number(distanceKm)
  const perPerson = Number(tariff.perPerson) * Number(travellers)
  const total = base + distance + perPerson
  return { base, distance, perPerson, total }
}
