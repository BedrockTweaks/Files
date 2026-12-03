import aliases from '@/data/bedrock-items.json';

const itemAliases: Record<string, string> = aliases;

export function bedrockItem(id: string): string {
  return itemAliases[id] ?? id;
}
