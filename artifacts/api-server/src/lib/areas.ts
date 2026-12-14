// The only areas people can pick: Rennes neighborhoods and nearby towns.
// Keep in sync with artifacts/ichamba/src/areas.ts.
export const rennesNeighborhoods = [
  "Centre",
  "Thabor",
  "Sainte-Thérèse",
  "Villejean",
  "Beaulieu",
  "Cleunay",
  "Bréquigny",
  "Maurepas",
  "Saint-Martin",
  "Le Blosne",
] as const;

export const aroundRennes = [
  "Betton",
  "Bruz",
  "Cesson-Sévigné",
  "Chantepie",
  "Le Rheu",
  "Pacé",
  "Saint-Grégoire",
  "Saint-Jacques-de-la-Lande",
  "Thorigné-Fouillard",
  "Vezin-le-Coquet",
] as const;

const allAreas: readonly string[] = [...rennesNeighborhoods, ...aroundRennes];

export function isServiceArea(value: unknown): boolean {
  return typeof value === "string" && allAreas.includes(value.trim());
}
