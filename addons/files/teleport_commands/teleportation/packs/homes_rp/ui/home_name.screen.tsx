import { Panel, type JSX } from '@bedrock-core/ui';
import { Form, Header, Input, theme } from '@bedrock-core/ore-styled';
import { createHome } from '../../homes_bp/scripts/homes';
import { modalTransitions, Window } from '../../../shared/layout';
import { backToHomes, openHomeName, openHomes } from './navigation';

export interface HomeNameScreenProps {
  value?: string;
}

export default function HomeNameScreen({ value = '' }: HomeNameScreenProps): JSX.Element {
  return (
    <Form
      transitions={modalTransitions}
      onCancel={({ player }) => backToHomes(player)}
      onSubmit={({ player, values }) => {
        const name = values.name;

        if (typeof name !== 'string') {
          return;
        }

        if (createHome(player, name)) {
          openHomes(player, 0, true, true);
        } else {
          openHomeName(player, name, true);
        }
      }}
    >
      <Window>
        <Header title={'Set Home Here'} cancel={'Back'} />
        <Panel flex={1} padding={theme.tokens.spacing.md} gap={theme.tokens.spacing.md}>
          <Input name={'name'} label={'Home name'} placeholder={'Name'} defaultValue={value} width={'100%'} />
          <Form.Button type={'submit'} label={'Save'} width={'100%'} />
        </Panel>
      </Window>
    </Form>
  );
}
