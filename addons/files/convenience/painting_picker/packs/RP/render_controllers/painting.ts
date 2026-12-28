export default {
  format_version: '1.8.0',
  render_controllers: {
    'controller.render.bt_painting.frame': {
      geometry: 'Geometry.frame', materials: [{ '*': 'Material.default' }], textures: ['Texture.frame'],
    },
    'controller.render.bt_painting.art': {
      geometry: 'Geometry.default', materials: [{ '*': 'Material.default' }], textures: ['Texture.default'],
    },
  },
};
