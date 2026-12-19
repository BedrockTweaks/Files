import { Button as IconButton, Image, Panel, Text, type JSX } from '@bedrock-core/ui';
import { Button, theme } from '@bedrock-core/ui/ore-styled';

const { spacing } = theme.tokens;

export function GravePage({ children }: { children: JSX.Node }): JSX.Element {
  return (
    <Panel flex={1} minHeight={0} maxHeight={'100%'}>
      <Image
        position={'absolute'}
        left={0}
        top={0}
        width={'100%'}
        height={'100%'}
        texture={'textures/ui/White'}
        color={[0.06, 0.06, 0.07]}
        alpha={0.8}
      />
      <Panel width={'100%'} height={'100%'} flexDirection={'column'} zIndex={1}>{children}</Panel>
    </Panel>
  );
}

interface GraveRowProps {
  title: string;
  subtitle: string;
  titleMaxLength: number;
  subtitleMaxLength: number;
  flex?: number;
  enabled: boolean;
  onPress: () => void;
}

/** Grave records arrive when the form opens, so both labels need live text slots. */
export function GraveRow({ title, subtitle, titleMaxLength, subtitleMaxLength, flex, enabled, onPress }: GraveRowProps): JSX.Element {
  const { padding, gap, textures, textStyle } = theme.components.menuRow;

  return (
    <Panel flex={flex} minWidth={0} alignSelf={'stretch'} height={28}>
      <IconButton
        position={'absolute'}
        left={0}
        top={0}
        width={'100%'}
        height={'100%'}
        background={textures.background}
        backgroundHover={textures.backgroundHover}
        backgroundPressed={textures.backgroundPressed}
        backgroundLocked={textures.background}
        enabled={enabled}
        onPress={onPress}
      />
      <Panel width={'100%'} height={'100%'} flexDirection={'row'} alignItems={'center'} padding={padding} gap={gap} zIndex={12}>
        <Panel flex={1} minWidth={0} justifyContent={'center'}>
          <Text live font={textStyle.font} scale={textStyle.scale} shadow maxLength={titleMaxLength} maxLines={1} overflow={'ellipsis'}>{title}</Text>
          <Text live font={textStyle.font} scale={textStyle.scale} color={textStyle.mutedRgb} shadow={false} maxLength={subtitleMaxLength} maxLines={1} overflow={'ellipsis'}>{subtitle}</Text>
        </Panel>
        <Text color={textStyle.mutedRgb}>{'>'}</Text>
      </Panel>
    </Panel>
  );
}

export const GravePageHeader = ({ title, onSettings, onClose }: { title: string; onSettings: () => void | Promise<void>; onClose: () => void }): JSX.Element => {
  const header = theme.components.header;
  const settings = 'textures/ui/config/config';

  return (
    <Panel flexDirection={'row'} alignItems={'center'} padding={header.padding} gap={header.gap} marginTop={1} marginLeft={1} marginRight={1} flexShrink={0} background={header.textures.background}>
      <IconButton width={header.iconSize} height={header.iconSize} background={settings} backgroundHover={settings} backgroundPressed={settings} onPress={onSettings} />
      <Text flex={1} minWidth={0} textAlign={'center'} maxLines={1} overflow={'ellipsis'} font={header.textStyle.font} scale={header.textStyle.scale} color={header.textStyle.colorRgb}>{title}</Text>
      <IconButton width={header.iconSize} height={header.iconSize} background={header.textures.close} backgroundHover={header.textures.closeHover} backgroundPressed={header.textures.closePressed} onPress={onClose} />
    </Panel>
  );
};

export const GravePagination = ({ page, pages, onPrevious, onNext }: { page: number; pages: number; onPrevious: () => void; onNext: () => void }): JSX.Element => (
  <Panel flexShrink={0} flexDirection={'row'} justifyContent={'center'} alignItems={'center'} gap={spacing.sm}>
    <Button variant={'secondary'} enabled={page > 0} onPress={onPrevious}>{'<'}</Button>
    <Text maxLength={12} textAlign={'center'}>{`${String(page + 1)} of ${String(pages)}`}</Text>
    <Button variant={'secondary'} enabled={page + 1 < pages} onPress={onNext}>{'>'}</Button>
  </Panel>
);
