import { List, Panel, Text, useEffect, useExit, useState, type JSX } from '@bedrock-core/ui';
import { IconButton, theme, Toggle } from '@bedrock-core/ore-styled';
import { system, world } from '@minecraft/server';
import { config } from '../../tpa_bp/scripts/registration';
import { acceptRequest, denyRequest, requests, sendRequest } from '../../tpa_bp/scripts/service';
import { ActionButton, Page, PageControls, ROWS_PER_PAGE } from '../../../shared/layout';
import { openTpa } from './navigation';

export interface TpaMenuScreenProps {
  playerId: string;
  page?: number;
}

const directionWidth = 32;
const iconSize = 16;
const heading = [1, 0.84, 0.49] as const;
const muted = [0.7, 0.74, 0.8] as const;

function DirectionButton({ invite, enabled, onPress }: {
  invite: boolean;
  enabled: boolean;
  onPress: () => void;
}): JSX.Element {
  const texture = invite ? 'textures/bt_tc_tpa/here' : 'textures/bt_tc_tpa/there';

  return (
    <Panel width={directionWidth} alignItems={'center'}>
      <IconButton
        testName={invite ? 'Invite here' : 'Visit there'}
        size={iconSize}
        icon={{ default: texture, hover: `${texture}_hover` }}
        enabled={enabled}
        onPress={onPress}
      />
    </Panel>
  );
}

export default function TpaMenuScreen({ playerId, page = 0 }: TpaMenuScreenProps): JSX.Element {
  const exit = useExit();
  const online = playerId ? world.getAllPlayers() : [];
  const player = online.find(candidate => candidate.id === playerId);
  const rows = online.filter(other => other.id !== playerId);
  const pages = Math.max(1, Math.ceil(rows.length / ROWS_PER_PAGE));
  const currentPage = Math.max(0, Math.min(page, pages - 1));
  const shown = rows.slice(currentPage * ROWS_PER_PAGE, (currentPage + 1) * ROWS_PER_PAGE);
  const incoming = player ? requests.incoming(player) : [];
  const outgoing = player ? requests.outgoing(player) : undefined;
  const [selected, select] = useState(incoming[0]?.id);
  const [tick, setTick] = useState(0);
  const index = Math.max(0, incoming.findIndex(item => item.id === selected));
  const request = incoming[index];
  const sender = request ? online.find(other => other.id === request.sender) : undefined;
  const target = outgoing ? online.find(other => other.id === outgoing.target) : undefined;
  const seconds = request ? Math.ceil((request.expires - (tick || system.currentTick)) / 20) : 0;
  const [enabled, setEnabled] = useState(player ? config.player.for(player).allowRequests.get() : true);

  useEffect(() => {
    const interval = system.runInterval(() => setTick(system.currentTick), 20);

    return () => system.clearRun(interval);
  }, []);

  return (
    <Page title={'Teleport'}>
      <Panel flex={1} minHeight={0} flexDirection={'row'} gap={theme.tokens.spacing.md}>
        <Panel flex={1} minWidth={0} gap={theme.tokens.spacing.xs}>
          <Panel flexDirection={'row'} gap={theme.tokens.spacing.xs}>
            <Text live flex={1} maxLength={24} color={heading}>{`Online (${rows.length})`}</Text>
            <Text width={directionWidth} textAlign={'center'} color={[0.39, 0.94, 0.82]}>{'Here'}</Text>
            <Text width={directionWidth} textAlign={'center'} color={[1, 0.69, 0.36]}>{'There'}</Text>
          </Panel>
          <Panel flex={1} minHeight={0}>
            <List
              max={ROWS_PER_PAGE}
              items={shown}
              gap={theme.tokens.spacing.xs}
              row={(other): JSX.Element => {
                function send(invite: boolean): void {
                  if (!player || !other) {
                    return;
                  }

                  if (sendRequest(player, other, invite)) {
                    setTick(system.currentTick);
                  }
                }

                return (
                  <Panel flexDirection={'row'} alignItems={'center'} height={iconSize} gap={theme.tokens.spacing.xs}>
                    <Text live flex={1} minWidth={0} maxLength={32} maxLines={1} overflow={'ellipsis'} color={[1, 1, 1]}>{other?.name ?? ''}</Text>
                    <DirectionButton invite={true} enabled={!!other} onPress={() => send(true)} />
                    <DirectionButton invite={false} enabled={!!other} onPress={() => send(false)} />
                  </Panel>
                );
              }}
            />
          </Panel>
          <Text liveVisible visible={!rows.length} width={'100%'} position={'absolute'} top={18} color={muted}>{'No other players online.'}</Text>
          <PageControls page={currentPage} pages={pages} onPage={next => player ? openTpa(player, next) : undefined} />
        </Panel>
        <Panel width={1} background={'textures/ui/White'} alpha={0.25} />
        <Panel flex={1} minWidth={0} gap={theme.tokens.spacing.xs}>
          <Text live width={'100%'} maxLength={32} color={heading}>{request ? `Incoming (${incoming.length})` : 'Requests'}</Text>
          <Panel height={10}>
            <Text live liveVisible visible={!!sender} maxLength={32} width={'100%'} maxLines={1} overflow={'ellipsis'} color={[1, 1, 1]}>{sender?.name ?? ''}</Text>
            <Text live liveVisible visible={!sender} position={'absolute'} top={0} width={'100%'} maxLength={32} color={muted}>{enabled ? 'No pending requests' : 'Requests are blocked'}</Text>
          </Panel>
          <Text live liveVisible visible={!!request} maxLength={40} width={'100%'} color={[0.88, 0.91, 0.96]}>{request ? `${request.invite ? 'Invites you over' : 'Wants to visit'} · ${seconds}s` : ''}</Text>
          <Panel liveVisible visible={!!request} flexDirection={'row'} gap={theme.tokens.spacing.xs}>
            <ActionButton
              flex={1}
              enabled={!!request}
              onPress={() => {
                if (player && request) {
                  exit();
                  void acceptRequest(player, request.sender, request.id);
                }
              }}
            >
              {'Accept'}
            </ActionButton>
            <ActionButton
              flex={1}
              variant={'danger'}
              enabled={!!request}
              onPress={() => {
                if (player && request) {
                  denyRequest(player, request.sender, request.id);
                  openTpa(player, currentPage);
                }
              }}
            >
              {'Deny'}
            </ActionButton>
          </Panel>
          <PageControls page={index} pages={incoming.length} onPage={next => select(incoming[next]?.id)} />
          <Panel flex={1} />
          <Panel liveVisible visible={!!outgoing} gap={theme.tokens.spacing.xs}>
            <Text live maxLength={48} width={'100%'} color={[0.88, 0.91, 0.96]} maxLines={1} overflow={'ellipsis'}>{target ? `${outgoing?.invite ? 'Invited' : 'Asked to visit'} ${target.name}` : ''}</Text>
            <ActionButton
              enabled={!!outgoing}
              variant={'secondary'}
              onPress={() => {
                if (player && outgoing && requests.outgoing(player)?.id === outgoing.id) {
                  requests.cancel(player);
                  openTpa(player, currentPage);
                }
              }}
            >
              {'Cancel Request'}
            </ActionButton>
          </Panel>
          <Toggle
            testName={'Receive requests'}
            label={'Receive requests'}
            width={'100%'}
            on={enabled}
            onChange={(next) => {
              if (player) {
                config.player.for(player).allowRequests.set(next);
                setEnabled(next);
              }
            }}
          />
        </Panel>
      </Panel>
    </Page>
  );
}
