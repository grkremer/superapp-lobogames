export function fileLabel(col: number): string {
  return String.fromCharCode(97 + col);
}

export function rankLabel(row: number): string {
  return String(row + 1);
}

export function cellName(row: number, col: number): string {
  return `${fileLabel(col)}${rankLabel(row)}`;
}

export function markKey(row: number, col: number): string {
  return `${row},${col}`;
}

export function clampSize(value: number): number {
  if (!Number.isFinite(value)) return 1;
  return Math.min(8, Math.max(1, Math.round(value)));
}

export function clampCount(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(64, Math.max(0, Math.round(value)));
}
