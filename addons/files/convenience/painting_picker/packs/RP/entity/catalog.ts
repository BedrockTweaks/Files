import type { ClientEntityDocument } from '@bedrock-core/bedrock-types';
import catalog from '../../../data/paintings.json';

type Painting = typeof catalog[number];

function clientEntity(painting: Painting): ClientEntityDocument {
  return {
    'format_version': '1.10.0',
    'minecraft:client_entity': { description: {
      identifier: `bt_painting:${painting.id}`, materials: { default: 'entity_alphatest' },
      textures: { default: `textures/painting/${painting.texture}`, frame: 'textures/painting/kz' },
      geometry: {
        default: `geometry.bt_painting.${painting.id}`,
        frame: `geometry.bt_painting.frame.${painting.id}`,
      },
      render_controllers: ['controller.render.bt_painting.frame', 'controller.render.bt_painting.art'],
    } },
  };
}

export default [(entry: Painting) => entry.id, clientEntity, catalog];
