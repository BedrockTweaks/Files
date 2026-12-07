import type { ManyTemplate } from '@bedrock-core/builder-generator/templates';
import catalog from '@/data/catalog.json';

type HeadModifier = NonNullable<(typeof catalog)[number]['loot']>[number];

export const headModifiers = catalog.flatMap<HeadModifier>(entry => entry.loot ?? []);

export default [
  entry => entry.id.slice(entry.id.indexOf(':') + 1),
  entry => entry,
  headModifiers,
] satisfies ManyTemplate<HeadModifier>;
