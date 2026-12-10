// 8 种水果统一注册入口（按 CONTRACT.md 第 2 节顺序：葡萄 → 桃子 → 橘子 → 草莓 → 香蕉 → 西瓜 → 柠檬 → 樱桃）
// 由 index.html 顶层调用：registerFruits({ THREE, TOYS, waxCustom }) 或 createFruitToys(THREE)

import { createGrapeToy, grapeShape, grapeSeeds, grapeShellGrad, makeGrapeTex } from './grape.js';
import { createPeachToy, peachShape, makePeachTex } from './peach.js';
import { createOrangeToy, orangeShape, orangeSeeds, orangeShellGrad, makeOrangeTex } from './orange.js';
import { createStrawberryToy, strawberryShape, makeStrawberryTex, createStrawberryCalyx } from './strawberry.js';
import { createBananaToy, bananaShape, bananaSeeds, bananaShellGrad, makeBananaFleshTex, bananaPlateOf, bananaPlateAssign } from './banana.js';
import { createWatermelonToy, watermelonShape, watermelonVertexStiffness, makeWatermelonTex, createWatermelonSeeds } from './watermelon.js';
import { createLemonToy, lemonShape, makeLemonTex } from './lemon.js';
import { createCherryToy, cherryShape, cherrySeeds, cherryShellGrad, makeCherryTex, createCherryPairAddon } from './cherry.js';

export const FRUIT_ORDER = [
  'grape',
  'peach',
  'orange',
  'strawberry',
  'banana',
  'watermelon',
  'lemon',
  'cherry',
];

export function createFruitToys(THREE) {
  if (!THREE) throw new Error('createFruitToys requires THREE');
  return {
    grape: createGrapeToy(THREE),
    peach: createPeachToy(THREE),
    orange: createOrangeToy(THREE),
    strawberry: createStrawberryToy(THREE),
    banana: createBananaToy(THREE),
    watermelon: createWatermelonToy(THREE),
    lemon: createLemonToy(THREE),
    cherry: createCherryToy(THREE),
  };
}

export function registerFruits({ THREE, TOYS }) {
  if (!THREE || !TOYS) throw new Error('registerFruits requires { THREE, TOYS }');
  const fruits = createFruitToys(THREE);
  for (const key of FRUIT_ORDER) {
    TOYS[key] = fruits[key];
  }
  return fruits;
}

export {
  createGrapeToy, grapeShape, grapeSeeds, grapeShellGrad, makeGrapeTex,
  createPeachToy, peachShape, makePeachTex,
  createOrangeToy, orangeShape, orangeSeeds, orangeShellGrad, makeOrangeTex,
  createStrawberryToy, strawberryShape, makeStrawberryTex, createStrawberryCalyx,
  createBananaToy, bananaShape, bananaSeeds, bananaShellGrad, makeBananaFleshTex, bananaPlateOf, bananaPlateAssign,
  createWatermelonToy, watermelonShape, watermelonVertexStiffness, makeWatermelonTex, createWatermelonSeeds,
  createLemonToy, lemonShape, makeLemonTex,
  createCherryToy, cherryShape, cherrySeeds, cherryShellGrad, makeCherryTex, createCherryPairAddon,
};
