import { WINDOW_DAYS } from "../data";
import { snapshot } from "../store";

export const DEFAULT_ORDER_ACCESS_DAYS = WINDOW_DAYS;
export const effectiveLookbackDays = (requested: number) => Math.min(requested, WINDOW_DAYS);
export const getStoredSnapshot = async () => snapshot;
