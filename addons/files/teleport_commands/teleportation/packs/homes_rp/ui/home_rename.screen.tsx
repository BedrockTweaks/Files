import { Panel, type JSX } from '@bedrock-core/ui';
import { Form, Header, Input, Toggle, theme } from '@bedrock-core/ore-styled';
import { renameHome } from '../../homes_bp/scripts/homes';
import { modalTransitions, Window } from '../../../shared/layout';
import { backToHomes, openConfirm, openHomes, openRename } from './navigation';

export interface HomeRenameScreenProps {
  homeName: string;
  value: string;
}

export default function HomeRenameScreen({ homeName, value }: HomeRenameScreenProps): JSX.Element {
  return (
    <Form
      transitions={modalTransitions}
      onCancel={({ player }) => backToHomes(player)}
      onSubmit={({ player, values }) => {
        const name = values.name;

        if (typeof name !== 'string') {
          return;
        }

        if (values.move === true) {
          openConfirm(player, { action: 'move', homeName, newName: name.trim() });
        } else if (renameHome(player, homeName, name)) {
          openHomes(player, 0, true, true);
        } else {
          openRename(player, homeName, name, true);
        }
      }}
    >
      <Window>
        <Header title={'Rename Home'} cancel={'Back'} />
        <Panel flex={1} padding={theme.tokens.spacing.md} gap={theme.tokens.spacing.md}>
          <Input name={'name'} label={'Home name'} placeholder={'Name'} defaultValue={value} width={'100%'} />
          <Toggle name={'move'} label={'Move to my current location'} defaultValue={false} width={'100%'} />
          <Form.Button type={'submit'} label={'Save'} width={'100%'} />
        </Panel>
      </Window>
    </Form>
  );
}
