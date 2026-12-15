export function pieceSelectFilter(selected: boolean): string | undefined {
  if (!selected) return undefined;
  return [
    'drop-shadow(2px 0 0 #E0B12A)',
    'drop-shadow(-2px 0 0 #E0B12A)',
    'drop-shadow(0 2px 0 #E0B12A)',
    'drop-shadow(0 -2px 0 #E0B12A)',
    'drop-shadow(1.4px 1.4px 0 #E0B12A)',
    'drop-shadow(-1.4px 1.4px 0 #E0B12A)',
    'drop-shadow(1.4px -1.4px 0 #E0B12A)',
    'drop-shadow(-1.4px -1.4px 0 #E0B12A)',
  ].join(' ');
}
