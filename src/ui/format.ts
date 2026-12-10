/** `445` → `#0445`. */
export function formatDexNumber(n: number): string {
  return `#${String(n).padStart(4, '0')}`;
}
