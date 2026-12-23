import type { GeometryDocument } from '@bedrock-core/bedrock-types';
import catalog from '../../../../data/paintings.json';

type Painting = typeof catalog[number];

function geometry(painting: Painting): GeometryDocument {
  const { width, height, uv, texture_size: textureSize } = painting;
  const face: { uv: [number, number]; uv_size: [number, number] } = {
    uv: [uv[0], uv[1]], uv_size: [width * 16, height * 16],
  };

  const bounds = {
    visible_bounds_width: Math.max(width, height) * 2,
    visible_bounds_height: height * 2,
    visible_bounds_offset: [0, height / 2, 0] as [number, number, number],
  };
  const frame = Array.from({ length: width * height }, (_, index) => {
    const column = index % width;
    const row = Math.floor(index / width);

    return {
      origin: [-width * 8 + column * 16, row * 16, -0.5] as [number, number, number],
      size: [16, 16, 1] as [number, number, number],
      uv: {
        south: { uv: [192, 0] as [number, number], uv_size: [16, 16] as [number, number] },
        ...((column === 0 || column === width - 1) && {
          west: { uv: [192, 0] as [number, number], uv_size: [1, 16] as [number, number] },
          east: { uv: [207, 0] as [number, number], uv_size: [1, 16] as [number, number] },
        }),
        ...(row === 0 && { down: { uv: [192, 15] as [number, number], uv_size: [16, 1] as [number, number] } }),
        ...(row === height - 1 && { up: { uv: [192, 0] as [number, number], uv_size: [16, 1] as [number, number] } }),
      },
    };
  });

  return {
    'format_version': '1.12.0',
    'minecraft:geometry': [{
      description: {
        identifier: `geometry.bt_painting.${painting.id}`, texture_width: textureSize[0], texture_height: textureSize[1],
        ...bounds,
      },
      bones: [{ name: 'painting', pivot: [0, 0, 0], cubes: [{
        origin: [-width * 8, 0, -0.5] as [number, number, number],
        size: [width * 16, height * 16, 0] as [number, number, number],
        uv: { north: face },
      }] }],
    }, {
      description: {
        identifier: `geometry.bt_painting.frame.${painting.id}`,
        texture_width: 256, texture_height: 256, ...bounds,
      },
      bones: [{ name: 'frame', pivot: [0, 0, 0], cubes: frame }],
    }],
  };
}

export default [(entry: Painting) => entry.id, geometry, catalog];
