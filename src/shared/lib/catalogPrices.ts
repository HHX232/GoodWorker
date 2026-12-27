export interface CatalogPrice {
  price: number
  currency: string
  duration: number
}

// The sorted query may start with a free lesson. Keep the paid rate visible too.
export function catalogPrices(services: CatalogPrice[]) {
  const paid = services.find(item => item.price > 0)
  const free = services.find(item => item.price === 0)
  return [paid, free].filter((item): item is CatalogPrice => !!item)
}
