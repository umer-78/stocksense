/**
 * The story the home page's shelf tells: one product, 30 days, ordered either
 * on the day it reaches its reorder point or when the shelf looks nearly empty.
 * It uses the app's own rule (lead-time demand + safety stock).
 */
export const DAYS = 30;
export const CAPACITY = 48;
export const START = 34;
export const LEAD_TIME = 10;
/** Units sold each day of the week: 2 a day on average. */
export const WEEK = [2, 1, 3, 2, 1, 2, 3];
const PER_DAY = WEEK.reduce((a, b) => a + b, 0) / WEEK.length;
/** 20 units of lead-time demand + 20% safety stock. */
export const REORDER_POINT = Math.ceil(PER_DAY * LEAD_TIME * 1.2);
/** "Looks nearly empty": one shelf's front row. */
export const BY_EYE = 6;

export type Mode = "forelark" | "eye";

export interface ShelfDay {
  day: number;
  /** Units on the shelf at the end of the day. */
  stock: number;
  sold: number;
  /** Customers who wanted one while the shelf was empty, so far. */
  missed: number;
  ordered: boolean;
  arrived: boolean;
  /** 0 to 1 while an order is on its way, otherwise null. */
  delivery: number | null;
}

export function simulate(mode: Mode): ShelfDay[] {
  const trigger = mode === "forelark" ? REORDER_POINT : BY_EYE;
  const days: ShelfDay[] = [{ day: 0, stock: START, sold: 0, missed: 0, ordered: false, arrived: false, delivery: null }];
  let stock = START;
  let missed = 0;
  let orderedOn: number | null = null;
  let done = false;
  for (let day = 1; day <= DAYS; day += 1) {
    const arrived = orderedOn !== null && day === orderedOn + LEAD_TIME;
    if (arrived) {
      stock = CAPACITY;
      orderedOn = null;
      done = true;
    }
    const wanted = WEEK[(day - 1) % 7];
    const sold = Math.min(stock, wanted);
    stock -= sold;
    missed += wanted - sold;
    // One order is enough for the story; the next one falls after day 30.
    const ordered = !done && orderedOn === null && stock <= trigger;
    if (ordered) orderedOn = day;
    days.push({ day, stock, sold, missed, ordered, arrived, delivery: orderedOn === null ? null : (day - orderedOn) / LEAD_TIME });
  }
  return days;
}

const units = (n: number) => `${n} ${n === 1 ? "unit" : "units"}`;

/** One sentence for the day, shown under the shelf. */
export function describe(days: ShelfDay[], index: number, mode: Mode): string {
  const day = days[index];
  if (day.arrived) {
    return day.missed > 0 ? `The order arrives. ${day.missed} customers left without one.` : "The order arrives. Nobody had to wait.";
  }
  if (day.ordered) {
    return mode === "forelark"
      ? `${day.stock} left, under the reorder point of ${REORDER_POINT}. Forelark says order today.`
      : `Only ${day.stock} left. It looks low, so an order goes out.`;
  }
  if (day.stock === 0) {
    return `Out of stock. ${day.missed} ${day.missed === 1 ? "sale" : "sales"} missed so far.`;
  }
  if (day.delivery !== null) {
    const left = Math.round((1 - day.delivery) * LEAD_TIME);
    return `${units(day.stock)} left. The order arrives in ${left} ${left === 1 ? "day" : "days"}.`;
  }
  return index === 0 ? `${START} on the shelf, about 2 sold a day, a ${LEAD_TIME}-day wait for new stock.` : `${units(day.stock)} left.`;
}
