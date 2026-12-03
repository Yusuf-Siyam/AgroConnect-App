import type { ProductUnit } from '../types/product';
import type {
  MarketComparisonPosition,
  MarketComparisonResponse,
  MarketDistrictComparison,
  MarketPriceSnapshot,
  MarketTrend,
  MarketUnit,
  MyPriceComparisonResponse,
  ObservedMarketBenchmark,
  PriceBenchmark,
} from '../types/market';
import { toKilograms } from '../utils/units';

/** A real stored observation reduced to the fields the comparison logic needs. */
export type MarketObservation = {
  crop: string;
  district: string;
  date: string;
  price: number;
  unit: MarketUnit;
  source: string;
};

export type ComparisonProduct = {
  id: string;
  sellerId: string;
  name: { bn: string; en: string };
  category: string;
  price: number;
  unit: ProductUnit;
  harvestInfo: { variety: string };
};

export type MarketplacePriceProduct = {
  id: string;
  sellerId: string;
  category: string;
  price: number;
  unit: ProductUnit;
  stock: number;
  status?: string;
  deleted?: boolean;
};

export type MyPriceComparisonInput = {
  farmerId: string;
  product: ComparisonProduct;
  observations: MarketObservation[];
  marketplaceProducts: MarketplacePriceProduct[];
};

export function normalizeMarketText(value: string): string {
  return value.trim().toLocaleLowerCase();
}

export function roundTo(value: number, digits = 2): number {
  const factor = 10 ** digits;
  return (Math.sign(value) * Math.round((Math.abs(value) + Number.EPSILON) * factor)) / factor;
}

/** Converts any supported price unit to BDT per kilogram with the shared helper. */
export function pricePerKg(price: number, unit: MarketUnit): number {
  return price / toKilograms(1, unit);
}

function uniqueSorted(values: string[]): string[] {
  const byNormalized = new Map<string, string>();
  for (const value of values) {
    const normalized = normalizeMarketText(value);
    if (!normalized || byNormalized.has(normalized)) continue;
    byNormalized.set(normalized, value.trim());
  }
  return [...byNormalized.values()].sort((left, right) =>
    left.localeCompare(right, undefined, { sensitivity: 'base' }),
  );
}

function snapshot(observation: MarketObservation): MarketPriceSnapshot {
  return {
    district: observation.district,
    pricePerKg: roundTo(pricePerKg(observation.price, observation.unit)),
    originalPrice: observation.price,
    originalUnit: observation.unit,
    date: observation.date,
    source: observation.source,
  };
}

function sortByDateDescending(observations: MarketObservation[]): MarketObservation[] {
  return [...observations].sort((left, right) => {
    if (left.date !== right.date) return left.date < right.date ? 1 : -1;
    return 0;
  });
}

/** Latest and immediately previous observation per district (case-insensitive). */
function latestAndPreviousByDistrict(
  observations: MarketObservation[],
): Map<string, MarketObservation[]> {
  const grouped = new Map<string, MarketObservation[]>();
  for (const observation of sortByDateDescending(observations)) {
    const key = normalizeMarketText(observation.district);
    const list = grouped.get(key) ?? [];
    if (list.length < 2) list.push(observation);
    grouped.set(key, list);
  }
  return grouped;
}

function trendBetween(current: number, previous: number): MarketTrend {
  if (current > previous) return 'up';
  if (current < previous) return 'down';
  return 'flat';
}

function buildDistrictComparisons(
  observations: MarketObservation[],
): MarketDistrictComparison[] {
  const districts: MarketDistrictComparison[] = [];

  for (const [latest, previous] of latestAndPreviousByDistrict(observations).values()) {
    if (!latest) continue;
    const latestSnapshot = snapshot(latest);
    if (!previous) {
      districts.push({ ...latestSnapshot, trend: null });
      continue;
    }

    const previousPricePerKg = roundTo(pricePerKg(previous.price, previous.unit));
    districts.push({
      ...latestSnapshot,
      previousPricePerKg,
      deltaPerKg: roundTo(latestSnapshot.pricePerKg - previousPricePerKg),
      trend: trendBetween(latestSnapshot.pricePerKg, previousPricePerKg),
    });
  }

  return districts.sort(
    (left, right) =>
      right.pricePerKg - left.pricePerKg || left.district.localeCompare(right.district),
  );
}

function summarize(districts: MarketDistrictComparison[]): MarketComparisonResponse['summary'] {
  if (districts.length === 0) return null;
  const highest = districts[0]!;
  const lowest = districts[districts.length - 1]!;
  const average =
    districts.reduce((total, district) => total + district.pricePerKg, 0) / districts.length;

  return {
    highest: toPriceSnapshot(highest),
    lowest: toPriceSnapshot(lowest),
    averagePricePerKg: roundTo(average),
    districtCount: districts.length,
  };
}

function toPriceSnapshot(value: MarketDistrictComparison): MarketPriceSnapshot {
  return {
    district: value.district,
    pricePerKg: value.pricePerKg,
    originalPrice: value.originalPrice,
    originalUnit: value.originalUnit,
    date: value.date,
    source: value.source,
  };
}

/**
 * Builds the district comparison from real stored observations only. The scan is
 * filtered in memory so no composite Firestore index is required.
 */
export function buildMarketComparison(
  observations: MarketObservation[],
  options: { crop?: string; from?: string; to?: string } = {},
): MarketComparisonResponse {
  const availableCrops = uniqueSorted(observations.map((observation) => observation.crop));
  const availableDistricts = uniqueSorted(
    observations.map((observation) => observation.district),
  );

  const dateFiltered = observations.filter(
    (observation) =>
      (!options.from || observation.date >= options.from) &&
      (!options.to || observation.date <= options.to),
  );

  const requestedCrop = options.crop?.trim();
  const autoCrop = uniqueSorted(dateFiltered.map((observation) => observation.crop))[0];
  const selectedCropKey = requestedCrop ? normalizeMarketText(requestedCrop) : undefined;
  const autoCropKey = requestedCrop ? undefined : autoCrop ? normalizeMarketText(autoCrop) : undefined;

  const selectedCrop =
    requestedCrop ??
    (autoCropKey
      ? dateFiltered.find((observation) => normalizeMarketText(observation.crop) === autoCropKey)
          ?.crop ?? null
      : null);

  const cropFiltered = dateFiltered.filter((observation) =>
    requestedCrop
      ? normalizeMarketText(observation.crop) === selectedCropKey
      : selectedCrop
        ? normalizeMarketText(observation.crop) === normalizeMarketText(selectedCrop)
        : false,
  );

  const districts = buildDistrictComparisons(cropFiltered);

  return {
    crop: selectedCrop,
    availableCrops,
    availableDistricts,
    summary: summarize(districts),
    districts,
  };
}

function productMatchTerms(product: ComparisonProduct): string[] {
  return [
    product.name.en,
    product.name.bn,
    product.harvestInfo.variety,
    product.category,
  ]
    .map(normalizeMarketText)
    .filter((term) => term.length > 0);
}

function observationMatchesProduct(
  observation: MarketObservation,
  terms: string[],
): boolean {
  const crop = normalizeMarketText(observation.crop);
  if (!crop) return false;
  return terms.some((term) => crop === term || crop.includes(term) || term.includes(crop));
}

function benchmarkFromPrices(prices: number[]): PriceBenchmark | null {
  if (prices.length === 0) return null;
  const total = prices.reduce((sum, price) => sum + price, 0);
  return {
    averagePricePerKg: roundTo(total / prices.length),
    lowestPricePerKg: roundTo(Math.min(...prices)),
    highestPricePerKg: roundTo(Math.max(...prices)),
    sampleCount: prices.length,
  };
}

/** Latest observed price per district for the matching product name/crop/variety. */
export function buildObservedMarketBenchmark(
  observations: MarketObservation[],
  product: ComparisonProduct,
): ObservedMarketBenchmark | null {
  const terms = productMatchTerms(product);
  if (terms.length === 0) return null;

  const matched = observations.filter((observation) =>
    observationMatchesProduct(observation, terms),
  );
  if (matched.length === 0) return null;

  const latestPerDistrict = [...latestAndPreviousByDistrict(matched).values()]
    .map(([latest]) => latest)
    .filter((observation): observation is MarketObservation => Boolean(observation));
  const prices = latestPerDistrict.map((observation) =>
    roundTo(pricePerKg(observation.price, observation.unit)),
  );
  const benchmark = benchmarkFromPrices(prices);
  if (!benchmark) return null;

  return {
    ...benchmark,
    latestDate: latestPerDistrict.reduce(
      (latest, observation) => (observation.date > latest ? observation.date : latest),
      latestPerDistrict[0]!.date,
    ),
  };
}

/**
 * Aggregates active, non-deleted, in-stock listings in the same category. The
 * caller's own listings are excluded and only aggregate values are returned.
 */
export function buildMarketplaceBenchmark(
  products: MarketplacePriceProduct[],
  input: { category: string; farmerId: string; excludeProductId: string },
): PriceBenchmark | null {
  const prices = products
    .filter(
      (product) =>
        product.id !== input.excludeProductId &&
        product.sellerId !== input.farmerId &&
        product.category === input.category &&
        product.stock > 0 &&
        product.deleted !== true &&
        (product.status === undefined || product.status === 'active'),
    )
    .map((product) => roundTo(pricePerKg(product.price, product.unit)));

  return benchmarkFromPrices(prices);
}

export function comparisonPosition(diffPercent: number | null): MarketComparisonPosition {
  if (diffPercent === null) return 'no_benchmark';
  if (diffPercent <= -5) return 'below_market';
  if (diffPercent >= 5) return 'above_market';
  return 'fair';
}

export function buildMyPriceComparison(input: MyPriceComparisonInput): MyPriceComparisonResponse {
  const myPricePerKg = roundTo(pricePerKg(input.product.price, input.product.unit));
  const observedMarket = buildObservedMarketBenchmark(input.observations, input.product);
  const marketplaceAverage = buildMarketplaceBenchmark(input.marketplaceProducts, {
    category: input.product.category,
    farmerId: input.farmerId,
    excludeProductId: input.product.id,
  });

  const benchmarkType = observedMarket
    ? 'observed_market'
    : marketplaceAverage
      ? 'marketplace'
      : null;
  const benchmarkAverage = observedMarket?.averagePricePerKg ?? marketplaceAverage?.averagePricePerKg;
  const diffPercent =
    benchmarkAverage && benchmarkAverage > 0
      ? roundTo(((myPricePerKg - benchmarkAverage) / benchmarkAverage) * 100, 1)
      : null;

  return {
    productId: input.product.id,
    productName: { ...input.product.name },
    myPricePerKg,
    myOriginalPrice: input.product.price,
    myOriginalUnit: input.product.unit,
    observedMarket,
    marketplaceAverage,
    benchmark: benchmarkType,
    diffPercent,
    position: comparisonPosition(diffPercent),
  };
}
