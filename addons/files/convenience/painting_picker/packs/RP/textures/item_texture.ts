import catalog from '../../../data/paintings.json';

export default {
  resource_pack_name: 'painting_picker',
  texture_name: 'atlas.items',
  texture_data: {
    painting_picker_group: { textures: 'textures/items/painting_picker/group' },
    ...Object.fromEntries(catalog.map(({ id }) => [`painting_picker_${id}`, { textures: `textures/items/painting_picker/${id}` }])),
  },
};
