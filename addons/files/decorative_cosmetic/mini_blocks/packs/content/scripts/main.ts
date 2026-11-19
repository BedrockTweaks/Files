import { core } from '@bedrock-core/server';
import manifest from '@content/manifest.json';
import { namespace } from '@content/lib/identifiers';
import { registerPlacement } from '@content/scripts/placement';

core.register({ manifest });
registerPlacement(namespace);
