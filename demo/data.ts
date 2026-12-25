/**
 * The demo's sample store: an invented outdoor shop with 44 variants, 6 vendors
 * and 60 days of made-up sales ending yesterday. Generated from a fixed seed,
 * so every visitor sees the same shop, always up to date.
 */
import type { CatalogVariant, StoredSnapshot } from "../app/lib/shopify/types";

const DAY = 86_400_000;
export const WINDOW_DAYS = 60;

export const LOCATIONS = [
  { id: "gid://shopify/Location/1", name: "Warehouse" },
  { id: "gid://shopify/Location/2", name: "High Street shop" },
];

/** How a product sells: the forecast engine should pick a different method for each. */
type Pattern = "steady" | "weekend" | "rising" | "falling" | "slow" | "dead" | "new";

interface Product {
  title: string;
  vendor: string;
  price: number;
  cost: number | null;
  pattern: Pattern;
  /** [variant, sku, units a day, stock on hand, units Shopify says are incoming] */
  variants: Array<[string, string, number, number, number?]>;
}

const PRODUCTS: Product[] = [
  { title: "Ridgeline 2 tent", vendor: "Tarn & Fell", price: 219, cost: 104, pattern: "weekend", variants: [["Moss", "TNT-RDG2-MOS", 1.6, 9], ["Slate", "TNT-RDG2-SLT", 1.1, 31]] },
  { title: "Ridgeline 3 tent", vendor: "Tarn & Fell", price: 279, cost: 131, pattern: "weekend", variants: [["Moss", "TNT-RDG3-MOS", 0.7, 4], ["Slate", "TNT-RDG3-SLT", 0.5, 26]] },
  { title: "Tent repair kit", vendor: "Tarn & Fell", price: 12, cost: 3.4, pattern: "slow", variants: [["Default Title", "TNT-REP-KIT", 0.25, 40]] },
  { title: "Down sleeping bag", vendor: "Tarn & Fell", price: 189, cost: 88, pattern: "rising", variants: [["Regular", "SLP-DWN-REG", 1.8, 22], ["Long", "SLP-DWN-LNG", 0.9, 38]] },
  { title: "Trail runner", vendor: "Kestrel Footwear", price: 118, cost: 47, pattern: "steady", variants: [["UK 7", "SHO-TRL-07", 1.3, 34], ["UK 8", "SHO-TRL-08", 2.1, 18], ["UK 9", "SHO-TRL-09", 2.6, 11], ["UK 10", "SHO-TRL-10", 2.0, 47], ["UK 11", "SHO-TRL-11", 0.8, 9]] },
  { title: "Approach boot", vendor: "Kestrel Footwear", price: 154, cost: 66, pattern: "rising", variants: [["UK 8", "SHO-APP-08", 1.2, 41], ["UK 9", "SHO-APP-09", 1.7, 28], ["UK 10", "SHO-APP-10", 1.4, 63]] },
  { title: "Camp slipper", vendor: "Kestrel Footwear", price: 42, cost: 15, pattern: "falling", variants: [["S/M", "SHO-SLP-SM", 1.1, 120], ["L/XL", "SHO-SLP-LX", 0.9, 96]] },
  { title: "Merino base layer", vendor: "Loomwell", price: 68, cost: 26, pattern: "rising", variants: [["S", "TOP-MER-S", 1.0, 21], ["M", "TOP-MER-M", 2.4, 19, 40], ["L", "TOP-MER-L", 2.2, 88], ["XL", "TOP-MER-XL", 0.9, 14]] },
  { title: "Fleece half-zip", vendor: "Loomwell", price: 74, cost: 29, pattern: "steady", variants: [["S", "TOP-FLC-S", 0.7, 33], ["M", "TOP-FLC-M", 1.5, 52], ["L", "TOP-FLC-L", 1.4, 24], ["XL", "TOP-FLC-XL", 0.5, 30]] },
  { title: "Wool hiking socks", vendor: "Loomwell", price: 18, cost: 5.2, pattern: "weekend", variants: [["S/M", "SOC-WOL-SM", 4.2, 58], ["L/XL", "SOC-WOL-LX", 5.1, 210]] },
  { title: "Titanium mug", vendor: "Cinder Camp Kitchen", price: 34, cost: 12.5, pattern: "steady", variants: [["450 ml", "KIT-MUG-450", 1.9, 72], ["650 ml", "KIT-MUG-650", 0.8, 5]] },
  { title: "Folding stove", vendor: "Cinder Camp Kitchen", price: 59, cost: 21, pattern: "weekend", variants: [["Default Title", "KIT-STV-01", 1.7, 0]] },
  { title: "Enamel plate set", vendor: "Cinder Camp Kitchen", price: 28, cost: 9, pattern: "dead", variants: [["Cream", "KIT-PLT-CRM", 0, 64], ["Navy", "KIT-PLT-NVY", 0, 38]] },
  { title: "Fire starter tin", vendor: "Cinder Camp Kitchen", price: 9, cost: 2.1, pattern: "steady", variants: [["Default Title", "KIT-FIR-TIN", 3.4, 64]] },
  { title: "Headlamp 400", vendor: "Brightwater Supply", price: 46, cost: 17, pattern: "rising", variants: [["Black", "LGT-HED-BLK", 2.8, 36], ["Orange", "LGT-HED-ORG", 1.2, 82]] },
  { title: "Camp lantern", vendor: "Brightwater Supply", price: 39, cost: 14, pattern: "weekend", variants: [["Default Title", "LGT-LAN-01", 1.4, 27]] },
  { title: "Water filter", vendor: "Brightwater Supply", price: 52, cost: 19, pattern: "steady", variants: [["Default Title", "WTR-FLT-01", 1.6, 44], ["Spare cartridge", "WTR-FLT-CRT", 0.9, 160]] },
  { title: "Insulated bottle", vendor: "Brightwater Supply", price: 31, cost: 10, pattern: "steady", variants: [["500 ml", "WTR-BTL-500", 2.3, 39], ["1 litre", "WTR-BTL-1L", 1.5, 71]] },
  { title: "Dry bag", vendor: "Harbour Canvas", price: 24, cost: 8, pattern: "slow", variants: [["10 L", "BAG-DRY-10", 0.3, 28], ["20 L", "BAG-DRY-20", 0.2, 9]] },
  { title: "Daypack 22", vendor: "Harbour Canvas", price: 96, cost: 41, pattern: "steady", variants: [["Clay", "BAG-DAY-CLY", 1.2, 13], ["Pine", "BAG-DAY-PIN", 1.0, 45]] },
  { title: "Guide map tube", vendor: "Harbour Canvas", price: 16, cost: null, pattern: "new", variants: [["Default Title", "BAG-MAP-TUB", 1.1, 30]] },
];

function random(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
}

/** Whole units for a day with `mean` expected sales (Knuth's Poisson method). */
function poisson(mean: number, next: () => number): number {
  const limit = Math.exp(-mean);
  let count = 0;
  for (let product = next(); product > limit; product *= next()) count += 1;
  return count;
}

function factor(pattern: Pattern, day: number, weekday: number): number {
  const progress = day / (WINDOW_DAYS - 1);
  switch (pattern) {
    case "weekend":
      return weekday === 0 || weekday === 6 ? 2 : 0.6;
    case "rising":
      return 0.55 + 0.9 * progress;
    case "falling":
      return 1.6 - 1.2 * progress;
    case "new":
      return day < WINDOW_DAYS - 10 ? 0 : 1;
    default:
      return 1;
  }
}

const isoDay = (ms: number) => new Date(ms).toISOString().slice(0, 10);

export function sampleSnapshot(now: Date): StoredSnapshot {
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const start = today - WINDOW_DAYS * DAY;
  const variants: CatalogVariant[] = [];
  const sales: StoredSnapshot["sales"] = {};
  let id = 1000;

  PRODUCTS.forEach((product, p) => {
    for (const [variantTitle, sku, perDay, stock, incoming = 0] of product.variants) {
      id += 1;
      const variantId = `gid://shopify/ProductVariant/${id}`;
      const next = random(id * 7919);
      const inShop = Math.floor(stock * 0.3);
      const level = (index: 0 | 1, units: number, onTheWay: number) => ({
        locationId: LOCATIONS[index].id,
        locationName: LOCATIONS[index].name,
        onHand: units,
        available: units,
        committed: 0,
        incoming: onTheWay,
      });
      variants.push({
        variantId,
        productId: `gid://shopify/Product/${p + 1}`,
        productTitle: product.title,
        productCreatedAt: new Date(product.pattern === "new" ? today - 10 * DAY : today - 400 * DAY).toISOString(),
        variantTitle,
        sku,
        price: product.price,
        unitCost: product.cost,
        vendor: product.vendor,
        inventoryItemId: null,
        levels: [level(0, stock - inShop, incoming), level(1, inShop, 0)],
      });
      const days: Array<[string, number]> = [];
      for (let day = 0; day < WINDOW_DAYS; day += 1) {
        const ms = start + day * DAY;
        const units = poisson(perDay * factor(product.pattern, day, new Date(ms).getUTCDay()), next);
        if (units > 0) days.push([isoDay(ms), units]);
      }
      sales[variantId] = days;
    }
  });

  return {
    version: 4,
    fetchedAt: new Date(now.getTime() - 25 * 60_000).toISOString(),
    windowStart: isoDay(start),
    windowEnd: isoDay(today - DAY),
    lookbackDays: WINDOW_DAYS,
    locations: LOCATIONS,
    variants,
    sales,
  };
}
