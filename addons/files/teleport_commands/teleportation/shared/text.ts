// Chat and action bar highlights. §r ends a highlight, so the text around it stays white.

const highlight = (code: string) => (value: string | number): string => `§${code}${value}§r`;

export const playerName = highlight('e');
export const homeName = highlight('b');
export const time = highlight('a');
export const amount = highlight('6');

/** A full command such as `bt_tc_tpa:tpa`, coloured as guides render inline code. */
export function command(id: string): string {
  const split = id.indexOf(':') + 1;

  return `§7/§8${id.slice(0, split)}§r§7${id.slice(split)}§r`;
}
