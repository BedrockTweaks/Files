/** Default locale resources. Import translated locales in texts/index.ts. */
export default {
  pack: { name: 'gc_husks_drop_sand', description: 'Husks drop 0-2 sand on death, making it renewable' },
  example: {
    greeting: 'Hello {{name}}, welcome back!',
    // Plural leaf: `_one`/`_other` collapse into `example.points` taking `count`.
    points_one: 'You have {{count}} point',
    points_other: 'You have {{count}} points',
  },
} as const;
