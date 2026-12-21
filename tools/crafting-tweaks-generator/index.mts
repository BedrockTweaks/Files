#!/usr/bin/env node
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const repositoryRoot = join(dirname(fileURLToPath(import.meta.url)), '../..');
const packsRoot = join(repositoryRoot, 'crafting_tweaks/files');
const validPacks = ['back_to_blocks', 'double_slabs', 'more_stairs'] as const;

type Pack = (typeof validPacks)[number];

function isPack(value: string): value is Pack {
  return validPacks.some(pack => pack === value);
}

interface Options {
  help: boolean;
  packs: Pack[];
  blocks: string[];
}

interface GeneratedFile {
  path: string;
  data: Recipe;
}

interface Recipe {
  'format_version': '1.21.0';
  'minecraft:recipe_shaped'?: ShapedRecipe;
  'minecraft:recipe_shapeless'?: ShapelessRecipe;
}

interface RecipeBase {
  description: { identifier: string };
  tags: string[];
  priority?: number;
  unlock?: { item: string }[];
  result?: { item: string; count: number };
}

interface ShapedRecipe extends RecipeBase {
  group?: string;
  pattern?: string[];
  key?: Record<string, { item: string }>;
}

interface ShapelessRecipe extends RecipeBase {
  ingredients: { item: string }[];
  unlock: { item: string }[];
  result: { item: string; count: number };
}

const help = `Usage: node tools/crafting-tweaks/index.mts [options]

Select one or more packs by id. Every block name is added to every selected pack:
  --back_to_blocks
  --double_slabs
  --more_stairs

Examples:
  node tools/crafting-tweaks/index.mts --more_stairs poplar
  node tools/crafting-tweaks/index.mts --back_to_blocks --double_slabs calcite cinnabar`;

function parseArgs(args: string[]): Options {
  const options: Options = { help: false, packs: [], blocks: [] };

  for (const arg of args) {
    if (arg === '--help' || arg === '-h') {
      options.help = true;
    } else if (arg.startsWith('--')) {
      const pack = arg.slice(2);

      if (!isPack(pack)) {
        throw new Error(`Unknown pack: ${pack}`);
      }

      if (!options.packs.includes(pack)) {
        options.packs.push(pack);
      }
    } else if (arg.startsWith('-')) {
      throw new Error(`Unknown argument: ${arg}`);
    } else {
      options.blocks.push(arg);
    }
  }

  if (!options.help && options.packs.length === 0) {
    throw new Error('Choose at least one pack.');
  }

  if (!options.help && options.blocks.length === 0) {
    throw new Error('Provide at least one block name.');
  }

  return options;
}

function createFilePath(category: string, pack: Pack, folder: string, filename: string): string {
  return join(packsRoot, category, pack, 'recipes', folder, filename);
}

function createShapedRecipe(identifier: string, pattern: string[], ingredient: string, result: string, count: number, group?: string): Recipe {
  const shaped: ShapedRecipe = {
    description: { identifier },
    tags: ['crafting_table'],
    ...(group ? { group } : {}),
    priority: -1,
    pattern,
    key: { '#': { item: `minecraft:${ingredient}` } },
    unlock: [{ item: `minecraft:${ingredient}` }],
    result: { item: `minecraft:${result}`, count },
  };

  return { 'format_version': '1.21.0', 'minecraft:recipe_shaped': shaped };
}

function createFiles(pack: Pack, block: string): GeneratedFile[] {
  const blockName = block.endsWith('_brick') || block.endsWith('_tile') ? `${block}s` : block;
  let subblockName = block.endsWith('_planks') ? block.slice(0, -7) : block;

  switch (pack) {
    case 'back_to_blocks': {
      subblockName = subblockName.endsWith('s') ? subblockName.slice(0, -1) : subblockName;
      const stairPath = createFilePath('quality_of_life', pack, 'back_to_blocks/stairs', `${blockName}.recipe.json`);
      const slabPath = createFilePath('quality_of_life', pack, 'back_to_blocks/slabs', `${blockName}.recipe.json`);

      return [
        {
          path: slabPath,
          data: createShapedRecipe(`bt:bb.slabs.${blockName}`, ['##'], `${subblockName}_slab`, blockName, 1, 'slabs_to_blocks'),
        },
        {
          path: stairPath,
          data: createShapedRecipe(`bt:bb.stairs.${blockName}`, ['##', '##'], `${subblockName}_stairs`, blockName, 3, 'stairs_to_blocks'),
        },
      ];
    }

    case 'double_slabs': {
      const path = createFilePath('quality_of_life', pack, pack, `${subblockName}_slab.recipe.json`);
      const shapeless: ShapelessRecipe = {
        description: { identifier: `bt:ds.${subblockName}_slab` },
        tags: ['crafting_table'],
        priority: -1,
        ingredients: [{ item: `minecraft:${blockName}` }],
        unlock: [{ item: `minecraft:${blockName}` }],
        result: { item: `minecraft:${subblockName}_slab`, count: 2 },
      };

      return [{ path, data: { 'format_version': '1.21.0', 'minecraft:recipe_shapeless': shapeless } }];
    }

    case 'more_stairs':
      return [
        {
          path: createFilePath('more_blocks', pack, pack, `${subblockName}_stairs.recipe.json`),
          data: createShapedRecipe(`bt:ms.${subblockName}_stairs`, ['#', '##', '###'], blockName, `${subblockName}_stairs`, 8),
        },
      ];
  }
}

async function main(): Promise<number> {
  try {
    const options = parseArgs(process.argv.slice(2));

    if (options.help) {
      console.log(help);

      return 0;
    }

    for (const pack of new Set(options.packs)) {
      for (const block of new Set(options.blocks)) {
        for (const file of createFiles(pack, block)) {
          await mkdir(dirname(file.path), { recursive: true });
          await writeFile(file.path, JSON.stringify(file.data, null, '\t'));
          console.log(`Created ${relative(repositoryRoot, file.path)}`);
        }
      }
    }

    return 0;
  } catch (error) {
    console.error(`Error: ${error instanceof Error ? error.message : String(error)}`);
    console.error('Run with --help for usage.');

    return 1;
  }
}

process.exitCode = await main();
