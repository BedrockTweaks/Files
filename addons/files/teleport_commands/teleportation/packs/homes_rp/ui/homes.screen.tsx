import { List, Panel, Scroll, Text, useExit, type JSX } from '@bedrock-core/ui';
import { Button, IconButton, theme } from '@bedrock-core/ore-styled';
import { world } from '@minecraft/server';
import { config } from '../../homes_bp/scripts/registration';
import { goHome, homes, type Home } from '../../homes_bp/scripts/homes';
import { LiveButton, Page, PageControls, ROWS_PER_PAGE } from '../../../shared/layout';
import { openConfirm, openHomeName, openHomes, openRename } from './navigation';

export interface HomesScreenProps {
  playerId: string;
  page?: number;
}

const dimensions: Record<string, [string, string]> = {
  'minecraft:overworld': ['Overworld', 'textures/blocks/grass_side_carried'],
  'minecraft:nether': ['Nether', 'textures/blocks/netherrack'],
  'minecraft:the_end': ['The End', 'textures/blocks/end_stone'],
};

export default function HomesScreen({ playerId, page = 0 }: HomesScreenProps): JSX.Element {
  const exit = useExit();
  const player = playerId ? world.getAllPlayers().find(candidate => candidate.id === playerId) : undefined;
  const values = player ? homes(player) : [];
  const limit = player ? config.world.limit.get() : 0;
  const pages = Math.max(1, Math.ceil(values.length / ROWS_PER_PAGE));
  const currentPage = Math.max(0, Math.min(Number.isSafeInteger(page) ? page : 0, pages - 1));
  const shown = values.slice(currentPage * ROWS_PER_PAGE, (currentPage + 1) * ROWS_PER_PAGE);

  return (
    <Page title={'Homes'}>
      <Panel flexDirection={'row'} alignItems={'center'} justifyContent={'space-between'}>
        <Text live width={150} maxLength={32} color={[1, 1, 1]}>{`Saved homes  ${values.length}/${limit}`}</Text>
        <Panel liveVisible visible={values.length < limit}>
          <Button variant={'primary'} onPress={() => player ? openHomeName(player) : undefined}>{'+ Set Home Here'}</Button>
        </Panel>
      </Panel>
      <Scroll flex={1} minHeight={0}>
        <List
          max={ROWS_PER_PAGE}
          items={shown}
          gap={theme.tokens.spacing.xs}
          row={(home: Home | undefined): JSX.Element => {
            const location = home?.destination.location;
            const id = home?.destination.dimension ?? '';
            const [label, icon] = dimensions[id] ?? [id.split(':').pop()?.replaceAll('_', ' ') ?? '', 'textures/items/ender_pearl'];

            return (
              <Panel flexDirection={'row'} alignItems={'center'} gap={theme.tokens.spacing.md} height={30}>
                <Panel flex={1} minWidth={0}>
                  <LiveButton
                    title={home?.name ?? ''}
                    icon={icon}
                    subtitle={location ? `${label} · ${Math.floor(location.x)}, ${Math.floor(location.y)}, ${Math.floor(location.z)}` : ''}
                    enabled={home !== undefined}
                    onPress={() => {
                      if (player && home) {
                        exit();
                        void goHome(player, home.name);
                      }
                    }}
                  />
                </Panel>
                <IconButton
                  testName={'Rename home'}
                  icon={{ default: 'textures/bt_tc_homes/rename', hover: 'textures/bt_tc_homes/rename_hover' }}
                  enabled={!!home}
                  onPress={() => player && home ? openRename(player, home.name) : undefined}
                />
                <IconButton
                  testName={'Delete home'}
                  icon={{ default: 'textures/bt_tc_homes/delete', hover: 'textures/bt_tc_homes/delete_hover' }}
                  enabled={!!home}
                  onPress={() => player && home ? openConfirm(player, { action: 'delete', homeName: home.name }) : undefined}
                />
              </Panel>
            );
          }}
        />
      </Scroll>
      <Text live liveVisible visible={values.length === 0} textAlign={'center'} maxLength={48}>{limit ? 'Save your first home at this location.' : 'Saving homes is disabled.'}</Text>
      <PageControls page={currentPage} pages={pages} onPage={next => player ? openHomes(player, next, true) : undefined} />
    </Page>
  );
}
