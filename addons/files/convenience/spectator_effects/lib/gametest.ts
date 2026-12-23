import { GameMode } from '@minecraft/server';
import { register } from '@minecraft/server-gametest';
import type { SpectatorEffect } from './effect.ts';

/**
 * A simulated player runs the command in spectator mode, toggling the effect on
 * and off, then leaves spectator mode and runs it again.
 */
export function registerEffectTest({ namespace, effect }: SpectatorEffect): void {
  register('spectator', effect, (test) => {
    const player = test.spawnSimulatedPlayer({ x: 1, y: 2, z: 1 }, effect, GameMode.Spectator);
    const run = (): void => void player.runCommand(`${namespace}:${effect}`);
    const expect = (active: boolean, when: string): void => test.assert(
      (player.getEffect(effect) !== undefined) === active,
      `${effect} ${active ? 'missing' : 'present'} ${when}`,
    );

    test.startSequence()
      .thenIdle(5)
      .thenExecute(run)
      .thenIdle(5)
      .thenExecute(() => expect(true, 'after toggling on'))
      .thenExecute(run)
      .thenIdle(5)
      .thenExecute(() => expect(false, 'after toggling off'))
      .thenExecute(run)
      .thenIdle(5)
      .thenExecute(() => player.setGameMode(GameMode.Survival))
      .thenIdle(5)
      .thenExecute(() => expect(false, 'after leaving spectator mode'))
      .thenExecute(run)
      .thenIdle(5)
      .thenExecute(() => expect(false, 'after using the command in survival'))
      .thenSucceed();
  }).structureName('spectator_effects:base').maxTicks(100).tag('spectator');
}
