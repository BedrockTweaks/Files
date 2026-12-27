export const configDef = {
  world: {
    general: {
      $label: 'General',
      $description: 'Basic behavior for everyone in the world.',
      greetingEnabled: { type: 'toggle', default: true, label: 'Greeting Enabled' },
      greetingColor: { type: 'select', default: 'yellow', options: ['yellow', 'green', 'aqua'], label: 'Greeting Color' },
    },
  },
  player: {
    showTips: { type: 'toggle', default: true, label: 'Show Tips' },
    notify: {
      type: 'multiselect',
      options: ['join', 'death', 'advancement'],
      default: ['join'],
      label: 'Notifications',
    },
  },
} as const;
