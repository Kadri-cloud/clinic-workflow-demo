export const PRODUCT_NAME = "nabd";
export const CLINIC_NAME = "Corniche Family Clinic";

export const CURRENCY = "KWD";
// Catalogue prices are integers in minor units (fils for KWD), so totals never drift.
const MINOR_UNITS = 1000;
const fmt = new Intl.NumberFormat("en", { style: "currency", currency: CURRENCY });
export const money = (minor: number) => fmt.format(minor / MINOR_UNITS);
