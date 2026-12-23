import { registerSpectatorEffect, type SpectatorEffect } from '../../../lib/effect.ts';

export const NIGHT_VISION: SpectatorEffect = { namespace: 'bt_c_snv', effect: 'night_vision', title: 'Night Vision' };

registerSpectatorEffect(NIGHT_VISION);
