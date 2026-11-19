import { catalog, type Decoration } from '@content/lib/catalog';
import { block } from '@content/blocks/definition';
export default [entry => entry.id, block, catalog.filter(entry => entry.kind === 'hermit')] satisfies Many<Decoration, Block>;
