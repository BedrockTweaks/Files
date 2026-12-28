import './main';
import { compiledKeyOf, compiledScreens, screenForKey, screenMetadataFor, screenParametersError } from '@bedrock-core/ui';
import menuScreen from '../../tpa_rp/ui/tpa_menu.screen';
import { registerAsync } from '@minecraft/server-gametest';
import { playerAt, point, near } from '../../../shared/test-player';
import { Requests } from './requests';
import { config } from './registration';
import { requests, sendRequest } from './service';

registerAsync('teleportation', 'tpa_request_accept_command', async (test) => {
  const sender = playerAt(test, 'TPASender', 2);
  const target = playerAt(test, 'TPATarget', 6);

  try {
    sender.runCommand('bt_tc_tpa:tpa TPATarget');
    await test.idle(3);
    test.assert(requests.incoming(target).length === 1, 'Request command records selected player');
    target.runCommand('bt_tc_tpa:tpaccept TPASender');
    await test.idle(10);
    test.assert(near(sender.location, target.location), 'Accept command teleports the requester');
    test.assert(requests.incoming(target).length === 0, 'Request is consumed');
    sender.runCommand('bt_tc_back:back');
    await test.idle(10);
    test.assert(near(sender.location, point(test, 2)), 'Back records the TPA departure across packs');
  } finally {
    sender.disconnect();
    target.disconnect();
  }

  test.succeed();
}).structureName('teleportation:base').maxTicks(200).tag('teleportation');

registerAsync('teleportation', 'tpa_deny_and_cancel', async (test) => {
  const sender = playerAt(test, 'TPACancelSender', 2);
  const target = playerAt(test, 'TPACancelTarget', 6);

  try {
    test.assert(!sendRequest(sender, sender), 'Self requests are rejected');
    test.assert(sendRequest(sender, target), 'Request sent');
    target.runCommand('bt_tc_tpa:tpdeny TPACancelSender');
    await test.idle(3);
    test.assert(requests.incoming(target).length === 0, 'Deny consumes request');
    test.assert(!sendRequest(sender, target), 'Repeated requests are rate limited');
    await test.idle(100);
    test.assert(sendRequest(sender, target), 'Request can be sent again');
    sender.runCommand('tpcancel');
    await test.idle(3);
    test.assert(requests.incoming(target).length === 0, 'Cancel removes request');
    test.assert(!near(sender.location, target.location), 'Neither deny nor cancel teleports');
    const short = new Requests();

    test.assert(short.send(sender, target, false, 1), 'Short request starts');
    await test.idle(21);
    test.assert(!short.take(target, sender.id) && !short.outgoing(sender), 'Expired requests are not actionable');
    short.expire();
  } finally {
    sender.disconnect();
    target.disconnect();
  }

  test.succeed();
}).structureName('teleportation:base').maxTicks(160).tag('teleportation');

registerAsync('teleportation', 'tpa_standalone', async (test) => {
  const sender = playerAt(test, 'TPAStandaloneSender', 2);
  const target = playerAt(test, 'TPAStandaloneTarget', 6);

  try {
    sender.runCommand('tpa TPAStandaloneTarget');
    await test.idle(3);
    target.runCommand('tpaccept');
    await test.idle(10);
    test.assert(near(sender.location, target.location), 'TPA can teleport independently');
  } finally {
    sender.disconnect();
    target.disconnect();
  }

  test.succeed();
}).structureName('teleportation:base').maxTicks(200).tag('teleportation');

registerAsync('teleportation', 'tpa_invite_and_selection', async (test) => {
  const host = playerAt(test, 'InviteHost', 2);
  const guest = playerAt(test, 'InviteGuest', 6);
  const other = playerAt(test, 'OtherVisitor', 4);

  try {
    config.player.for(guest).allowRequests.set(false);
    test.assert(!sendRequest(other, guest), 'Opted-out player receives no requests');
    config.player.for(guest).allowRequests.set(true);
    host.runCommand('tpahere InviteGuest');
    await test.idle(4);
    const invite = requests.incoming(guest)[0];

    test.assert(invite?.invite === true, 'Invitation moves the recipient');
    test.assert(sendRequest(other, guest), 'Second request is allowed');
    test.assert(!requests.take(guest), 'Ambiguous acceptance is refused');
    test.assert(!requests.take(guest, host.id, invite.id + 1), 'Wrong request identity is refused');
    guest.runCommand('bt_tc_tpa:tpaccept InviteHost');
    await test.idle(8);
    test.assert(near(guest.location, point(test, 2)), 'Guest travels to the inviting player');
    test.assert(near(host.location, point(test, 2)), 'Host stays in place');
    test.assert(requests.incoming(guest).length === 1, 'Other request remains');
    guest.runCommand('tpdeny');
    await test.idle(4);
    test.assert(!requests.incoming(guest).length, 'Unnamed denial consumes a single request');
  } finally {
    host.disconnect();
    guest.disconnect();
    other.disconnect();
  }

  test.succeed();
}).structureName('teleportation:base').maxTicks(160).tag('teleportation');

registerAsync('teleportation', 'tpa_core_screens', async (test) => {
  const key = 'bt_tc_tpa:tpa_menu';
  const definition = screenMetadataFor(key);
  const snapshot = compiledScreens().find(entry => entry.key === key)?.snapshot;
  const transitions = snapshot?.transitions;

  test.assert(compiledKeyOf(menuScreen) === key && Object.is(screenForKey(key), menuScreen), 'Core registers the teleport menu');
  test.assert(transitions?.initial === 'compact' && transitions.sizes.length === 1, 'Uses compact layout');
  test.assert((snapshot?.texts.length ?? 0) >= 13, 'Player names, request details and paging labels are live');
  test.assert(definition?.kind === 'action' && screenParametersError(definition.parameters, { playerId: 'player', page: 0 }) === undefined, 'Menu accepts player and page');
  test.succeed();
}).structureName('teleportation:base').maxTicks(160).tag('teleportation');
