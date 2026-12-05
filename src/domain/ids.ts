export function uid(): string {
  return crypto.randomUUID();
}

export function slug(value: string): string {
  const text = value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return text || 'item';
}
