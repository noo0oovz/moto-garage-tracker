export const LANDMARKS: Record<string, string[]>
export function provinceMismatches(areas: { name: string; province: string }[]): { name: string; province: string; expected: string[] }[]
export const mismatchCount: (areas: { name: string; province: string }[]) => number
export function regionRegressed(oldAreas: { name: string; province: string }[] | undefined | null, newAreas: { name: string; province: string }[]): boolean
export function provinceMoves(oldAreas: { name: string; province: string }[] | undefined | null, newAreas: { name: string; province: string }[]): { name: string; was: string[]; now: string[] }[]
