// The only areas people can pick: Rennes neighborhoods and nearby towns.
// Keep in sync with artifacts/api-server/src/lib/areas.ts.
export const rennesNeighborhoods = [
  'Centre', 'Thabor', 'Sainte-Thérèse', 'Villejean', 'Beaulieu',
  'Cleunay', 'Bréquigny', 'Maurepas', 'Saint-Martin', 'Le Blosne',
] as const;

export const aroundRennes = [
  'Betton', 'Bruz', 'Cesson-Sévigné', 'Chantepie', 'Le Rheu',
  'Pacé', 'Saint-Grégoire', 'Saint-Jacques-de-la-Lande', 'Thorigné-Fouillard', 'Vezin-le-Coquet',
] as const;

const allAreas: readonly string[] = [...rennesNeighborhoods, ...aroundRennes];
export const isServiceArea = (value: string) => allAreas.includes(value);

/** <option> groups for an area dropdown. */
export function AreaOptions() {
  return <>
    <optgroup label="Rennes">
      {rennesNeighborhoods.map((zone) => <option key={zone} value={zone}>{zone}</option>)}
    </optgroup>
    <optgroup label="Around Rennes">
      {aroundRennes.map((zone) => <option key={zone} value={zone}>{zone}</option>)}
    </optgroup>
  </>;
}
