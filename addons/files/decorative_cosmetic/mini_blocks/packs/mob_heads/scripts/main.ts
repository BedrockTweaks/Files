import { core } from '@bedrock-core/server';
import manifest from '@mob_heads/manifest.json';
import { registerPlacement } from '@content/scripts/placement';
core.register({ manifest });
registerPlacement('bt_dc_mob_heads');
