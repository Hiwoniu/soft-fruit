// 阶段 5 三种水果统一注册入口（按顺序：葡萄 → 桃子 → 橘子）
// 由 index.html 顶层调用：registerFruits({ THREE, TOYS, waxCustom })

import { createGrapeToy, grapeShape, grapeSeeds, grapeShellGrad, makeGrapeTex } from './grape.js';
import { createPeachToy, peachShape, makePeachTex } from './peach.js';
import { createOrangeToy, orangeShape, orangeSeeds, orangeShellGrad, makeOrangeTex } from './orange.js';

export const FRUIT_ORDER = ['grape', 'peach', 'orange'];

export function registerFruits({ THREE, TOYS }) {
  if (!THREE || !TOYS) throw new Error('registerFruits requires { THREE, TOYS }');
  // 严格按计划第 4 节顺序注册：葡萄 → 桃子 → 橘子
  TOYS.grape = createGrapeToy(THREE);
  TOYS.peach = createPeachToy(THREE);
  TOYS.orange = createOrangeToy(THREE);
  return { grape: TOYS.grape, peach: TOYS.peach, orange: TOYS.orange };
}

export {
  createGrapeToy, grapeShape, grapeSeeds, grapeShellGrad, makeGrapeTex,
  createPeachToy, peachShape, makePeachTex,
  createOrangeToy, orangeShape, orangeSeeds, orangeShellGrad, makeOrangeTex,
};
