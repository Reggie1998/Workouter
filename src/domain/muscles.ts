export const MUSCLES = [
  { id: 'chest', label: 'Chest', region: 'Chest' },
  { id: 'frontDelts', label: 'Front delts', region: 'Shoulders' },
  { id: 'sideDelts', label: 'Side delts', region: 'Shoulders' },
  { id: 'rearDelts', label: 'Rear delts', region: 'Shoulders' },
  { id: 'triceps', label: 'Triceps', region: 'Arms' },
  { id: 'biceps', label: 'Biceps', region: 'Arms' },
  { id: 'forearms', label: 'Forearms', region: 'Arms' },
  { id: 'lats', label: 'Lats', region: 'Back' },
  { id: 'upperBack', label: 'Upper back', region: 'Back' },
  { id: 'traps', label: 'Traps', region: 'Back' },
  { id: 'lowerBack', label: 'Lower back', region: 'Back' },
  { id: 'abs', label: 'Abs', region: 'Core' },
  { id: 'obliques', label: 'Obliques', region: 'Core' },
  { id: 'glutes', label: 'Glutes', region: 'Legs' },
  { id: 'quads', label: 'Quads', region: 'Legs' },
  { id: 'hamstrings', label: 'Hamstrings', region: 'Legs' },
  { id: 'adductors', label: 'Adductors', region: 'Legs' },
  { id: 'calves', label: 'Calves', region: 'Legs' },
] as const;

export type MuscleId = (typeof MUSCLES)[number]['id'];
export type MuscleRegion = (typeof MUSCLES)[number]['region'];

export const MUSCLE_IDS: MuscleId[] = MUSCLES.map((m) => m.id);

export const REGIONS: MuscleRegion[] = [...new Set(MUSCLES.map((m) => m.region))];

const byId = new Map<string, (typeof MUSCLES)[number]>(MUSCLES.map((m) => [m.id, m]));

export function muscleLabel(id: MuscleId): string {
  return byId.get(id)?.label ?? id;
}

export function musclesInRegion(region: MuscleRegion) {
  return MUSCLES.filter((m) => m.region === region);
}
