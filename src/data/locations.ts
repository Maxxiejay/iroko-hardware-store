export interface StateCities {
  state: string;
  cities: string[];
}

/**
 * Delivery destinations served by Travella from the Akure pickup point.
 * Every state and city listed here was checked against POST /v1/pricing/quote.
 */
export const NIGERIA_STATES: StateCities[] = [
  { state: "Abia", cities: ["Aba", "Umuahia"] },
  { state: "Adamawa", cities: ["Yola"] },
  { state: "Akwa Ibom", cities: ["Uyo"] },
  { state: "Anambra", cities: ["Awka", "Onitsha"] },
  { state: "Bauchi", cities: ["Bauchi"] },
  { state: "Bayelsa", cities: ["Yenagoa"] },
  { state: "Benue", cities: ["Makurdi"] },
  { state: "Borno", cities: ["Maiduguri"] },
  { state: "Cross River", cities: ["Calabar"] },
  { state: "Delta", cities: ["Asaba", "Warri"] },
  { state: "Ebonyi", cities: ["Abakaliki"] },
  { state: "Edo", cities: ["Benin City"] },
  { state: "Ekiti", cities: ["Ado-Ekiti"] },
  { state: "Enugu", cities: ["Enugu"] },
  { state: "FCT", cities: ["Abuja"] },
  { state: "Gombe", cities: ["Gombe"] },
  { state: "Imo", cities: ["Owerri"] },
  { state: "Jigawa", cities: ["Dutse"] },
  { state: "Kaduna", cities: ["Kaduna"] },
  { state: "Kano", cities: ["Kano"] },
  { state: "Katsina", cities: ["Katsina"] },
  { state: "Kebbi", cities: ["Birnin Kebbi"] },
  { state: "Kogi", cities: ["Lokoja"] },
  { state: "Kwara", cities: ["Ilorin"] },
  { state: "Lagos", cities: ["Lagos", "Ikeja"] },
  { state: "Nasarawa", cities: ["Lafia"] },
  { state: "Niger", cities: ["Minna"] },
  { state: "Ogun", cities: ["Abeokuta", "Sagamu"] },
  { state: "Ondo", cities: ["Akure", "Owo"] },
  { state: "Osun", cities: ["Osogbo"] },
  { state: "Oyo", cities: ["Ibadan", "Ogbomoso"] },
  { state: "Plateau", cities: ["Jos"] },
  { state: "Rivers", cities: ["Port Harcourt"] },
  { state: "Sokoto", cities: ["Sokoto"] },
  { state: "Taraba", cities: ["Jalingo"] },
  { state: "Yobe", cities: ["Damaturu"] },
  { state: "Zamfara", cities: ["Gusau"] },
];

export const STATE_NAMES = NIGERIA_STATES.map((s) => s.state);

export function stateLabel(state: string): string {
  return state === "FCT" ? "FCT — Abuja" : state;
}

export function citiesForState(state: string): string[] {
  return NIGERIA_STATES.find((s) => s.state === state)?.cities ?? [];
}

export function isServedDestination(state: string, city: string): boolean {
  return citiesForState(state).includes(city);
}

export interface SampleRoute {
  city: string;
  state: string;
  price: number;
  kind: string;
}

/**
 * Real sandbox quotes collected from POST /v1/pricing/quote on 18 Dec 2026
 * for a 1 kg parcel starting from the Akure pickup point. Live checkout
 * quotes vary with weight and destination.
 */
export const SAMPLE_ROUTES: SampleRoute[] = [
  { city: "Akure", state: "Ondo", price: 4500, kind: "Within Akure" },
  { city: "Ibadan", state: "Oyo", price: 7200, kind: "Interstate" },
  { city: "Osogbo", state: "Osun", price: 7200, kind: "Interstate" },
  { city: "Abeokuta", state: "Ogun", price: 7700, kind: "Interstate" },
  { city: "Lagos", state: "Lagos", price: 8200, kind: "Interstate" },
  { city: "Benin City", state: "Edo", price: 9400, kind: "Interstate" },
  { city: "Port Harcourt", state: "Rivers", price: 9900, kind: "Interstate" },
  { city: "Abuja", state: "FCT", price: 10400, kind: "Interstate" },
  { city: "Enugu", state: "Enugu", price: 10400, kind: "Interstate" },
  { city: "Kano", state: "Kano", price: 11400, kind: "Interstate" },
];
