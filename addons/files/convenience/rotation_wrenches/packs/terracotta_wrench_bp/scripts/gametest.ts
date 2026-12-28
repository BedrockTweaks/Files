import './main.ts';
import { TERRACOTTA_ROTATIONS } from '../../../lib/rotation.ts';
import { registerRotationTest } from '../../../lib/gametest.ts';

registerRotationTest('terracotta', TERRACOTTA_ROTATIONS);
