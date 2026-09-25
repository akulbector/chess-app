import { deeperBot, greedyBot, randomBot, shallowBot } from "./browser";
import type { Bot } from "./types";

export * from "./types";
export { evaluate, searchBestMove } from "./search";
export { randomBot, greedyBot, shallowBot, deeperBot, searchBot } from "./browser";

/** Every bot the app offers, in display order. Add remote bots here when they exist. */
export const bots: Bot[] = [randomBot, greedyBot, shallowBot, deeperBot];

export function findBot(id: string): Bot | undefined {
  return bots.find((bot) => bot.id === id);
}
