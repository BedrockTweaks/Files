import { Panel, Text, type JSX } from '@bedrock-core/ui';
import { Form, Header, theme } from '@bedrock-core/ore-styled';
import { deleteHome, renameHome } from '../../homes_bp/scripts/homes';
import { modalTransitions, Window } from '../../../shared/layout';
import { backToHomes, openHomes } from './navigation';

export interface HomeConfirmScreenProps {
  homeName: string;
  action: 'delete' | 'move';
  newName?: string;
}

export default function HomeConfirmScreen({ homeName, action, newName }: HomeConfirmScreenProps): JSX.Element {
  const move = action === 'move';

  return (
    <Form
      transitions={modalTransitions}
      onCancel={({ player }) => backToHomes(player)}
      onSubmit={({ player }) => {
        if (move && newName !== undefined) {
          if (!renameHome(player, homeName, newName, true)) {
            backToHomes(player);

            return;
          }
        } else if (action === 'delete') {
          deleteHome(player, homeName);
        }

        openHomes(player, 0, true, true);
      }}
    >
      <Window>
        <Header title={'Confirm'} cancel={'Cancel'} />
        <Panel flex={1} justifyContent={'center'} padding={theme.tokens.spacing.md} gap={theme.tokens.spacing.md}>
          <Text live width={'100%'} color={[1, 1, 1]} maxLength={54} textAlign={'center'}>{move ? `Move "${homeName}" here?` : `Delete "${homeName}"?`}</Text>
          <Text live width={'100%'} color={[1, 0.84, 0.49]} maxLength={44} textAlign={'center'}>{move && newName !== homeName ? `New name: ${newName ?? ''}` : ''}</Text>
          <Form.Button type={'submit'} variant={'danger'} label={'Confirm'} width={'100%'} />
        </Panel>
      </Window>
    </Form>
  );
}
