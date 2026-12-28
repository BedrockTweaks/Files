import { signal } from '@bedrock-core/observable';
import type { Destination } from '../../../shared/location';

/** Public API of Spawn. Other packs, like Back, can subscribe to it. */
export const API = {
  /** A player left this place through one of this pack's teleports. */
  departed: signal<{ playerId: string; departure: Destination }>(),
};
