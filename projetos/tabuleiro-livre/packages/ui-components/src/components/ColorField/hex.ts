export function normalizeHex(input: string): string | null {
  const value = input.trim();
  const full = /^#?([0-9a-fA-F]{6})$/.exec(value);
  if (full?.[1]) return `#${full[1].toLowerCase()}`;
  const short = /^#?([0-9a-fA-F]{3})$/.exec(value);
  if (short?.[1]) {
    const expanded = short[1]
      .split('')
      .map((char) => char + char)
      .join('');
    return `#${expanded.toLowerCase()}`;
  }
  return null;
}
