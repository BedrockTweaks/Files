import { catalog, identifier } from '@content/lib/catalog';

export function resourceBlocks(kind: string): BlocksResource {
  return { format_version: '1.1.0', ...Object.fromEntries(catalog.filter(entry => entry.kind === kind).map(entry => [identifier(entry), { sound: 'stone' }])) };
}

export default resourceBlocks('miniblock') satisfies BlocksResource;
