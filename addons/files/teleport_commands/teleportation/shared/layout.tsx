import {
  Button as PrimitiveButton, CANONICAL_SCREEN, Image, Panel, Screen, Text, useExit,
  type JSX, type ScreenTransitions,
} from '@bedrock-core/ui';
import { Button, Header, theme, type ButtonProps } from '@bedrock-core/ore-styled';

export const ROWS_PER_PAGE = 8;
const { spacing } = theme.tokens;

export const modalTransitions: ScreenTransitions = {
  initial: 'compact',
  sizes: { compact: [CANONICAL_SCREEN.width, CANONICAL_SCREEN.height] },
};

export function Window({ children }: { children: JSX.Node }): JSX.Element {
  return (
    <Panel width={'100%'} height={'100%'} minHeight={0}>
      <Image
        position={'absolute'}
        left={0}
        top={0}
        width={'100%'}
        height={'100%'}
        texture={'textures/ui/White'}
        color={[0.06, 0.06, 0.07]}
        alpha={0.68}
      />
      <Panel width={'100%'} height={'100%'} flexDirection={'column'} padding={1} zIndex={1}>
        {children}
      </Panel>
    </Panel>
  );
}

export function Page({ title, onBack, children }: {
  title: string;
  onBack?: () => void;
  children: JSX.Node;
}): JSX.Element {
  const exit = useExit();

  return (
    <Screen transitions={modalTransitions}>
      <Window>
        <Header title={title} onBack={onBack} onClose={exit} />
        <Panel flex={1} minHeight={0} flexDirection={'column'} padding={spacing.sm} gap={spacing.sm}>
          {children}
        </Panel>
      </Window>
    </Screen>
  );
}

export function ActionButton({ variant = 'primary', children, ...props }: Omit<ButtonProps, 'children'> & { children: string }): JSX.Element {
  const { font, scale, color } = theme.components.button.variants[variant].textStyle;

  return (
    <Button variant={variant} {...props}>
      <Text font={font} scale={scale}>{`${color}${children}`}</Text>
    </Button>
  );
}

export function PageControls({ page, pages, onPage }: {
  page: number;
  pages: number;
  onPage: (page: number) => void;
}): JSX.Element {
  return (
    <Panel liveVisible visible={pages > 1} flexShrink={0} flexDirection={'row'} alignItems={'center'} justifyContent={'center'} gap={spacing.sm}>
      <ActionButton variant={'secondary'} enabled={page > 0} onPress={() => onPage(page - 1)}>{'<'}</ActionButton>
      <Text live width={80} maxLength={14} textAlign={'center'}>{`${page + 1} of ${pages}`}</Text>
      <ActionButton variant={'secondary'} enabled={page + 1 < pages} onPress={() => onPage(page + 1)}>{'>'}</ActionButton>
    </Panel>
  );
}

/** Live labels are sibling controls of the button's compiled face. */
export function LiveButton({ title, subtitle, icon, titleMaxLength = 32, enabled = true, onPress }: {
  title: string;
  subtitle?: string;
  icon?: string;
  titleMaxLength?: number;
  enabled?: boolean;
  onPress: () => void;
}): JSX.Element {
  const { textures, textStyle } = theme.components.button.variants.secondary;
  const { padding } = theme.components.button;
  const twoLines = subtitle !== undefined;

  return (
    <Panel alignSelf={'stretch'} minWidth={0} height={twoLines ? 30 : 18}>
      <PrimitiveButton
        position={'absolute'}
        left={0}
        top={0}
        width={'100%'}
        height={'100%'}
        background={textures.default}
        backgroundHover={textures.hover}
        backgroundPressed={textures.pressed}
        backgroundLocked={textures.disabled}
        enabled={enabled}
        onPress={onPress}
      />
      {twoLines && <Image live texture={icon ?? 'textures/items/ender_pearl'} width={16} height={16} position={'absolute'} left={6} top={7} zIndex={12} />}
      <Panel width={'100%'} height={'100%'} justifyContent={'center'} paddingLeft={twoLines ? 28 : padding.x} paddingRight={padding.x} gap={spacing.xs} zIndex={12}>
        <Text live font={textStyle.font} scale={textStyle.scale} color={[0, 0, 0]} shadow={false} maxLength={titleMaxLength} maxLines={1} overflow={'ellipsis'} textAlign={twoLines ? 'left' : 'center'}>{title}</Text>
        {twoLines && (
          <Text live font={textStyle.font} scale={textStyle.scale} color={[0.25, 0.25, 0.25]} shadow={false} maxLength={56} maxLines={1} overflow={'ellipsis'}>{subtitle}</Text>
        )}
      </Panel>
    </Panel>
  );
}
