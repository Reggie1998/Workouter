interface RepsLike {
  repsMin?: number;
  repsMax?: number;
  toFailure?: boolean;
}

export function repsLabel(x: RepsLike): string {
  if (x.toFailure) return 'max';
  if (x.repsMin === undefined) return '';
  return x.repsMin === x.repsMax || x.repsMax === undefined ? `${x.repsMin}` : `${x.repsMin}–${x.repsMax}`;
}

export function setsLabel(x: { sets: number; setsMin?: number }): string {
  return x.setsMin !== undefined && x.setsMin < x.sets ? `${x.setsMin}–${x.sets}` : `${x.sets}`;
}

/** e.g. "1W + 3×3–8", "3×max", "1–3×10–15" */
export function prescription(x: RepsLike & { sets: number; setsMin?: number; warmupSets?: number }): string {
  const w = x.warmupSets ? `${x.warmupSets}W + ` : '';
  return `${w}${setsLabel(x)}×${repsLabel(x)}`;
}
