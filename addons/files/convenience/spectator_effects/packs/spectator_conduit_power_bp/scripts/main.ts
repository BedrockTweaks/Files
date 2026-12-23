import { registerSpectatorEffect, type SpectatorEffect } from '../../../lib/effect.ts';

export const CONDUIT_POWER: SpectatorEffect = { namespace: 'bt_c_scp', effect: 'conduit_power', title: 'Conduit Power' };

registerSpectatorEffect(CONDUIT_POWER);
