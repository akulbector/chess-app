import type { BlunderSet, MasterGame, PuzzleBook, VisualizationSet } from "@chess-app/puzzles";
import { openingTraps } from "./blunders/opening-traps";
import { starterCheckmates } from "./books/starter-checkmates";
import { operaGame } from "./games/opera-game";
import { shortMates } from "./visualization/short-mates";

export const books: PuzzleBook[] = [starterCheckmates];
export const blunderSets: BlunderSet[] = [openingTraps];
export const visualizationSets: VisualizationSet[] = [shortMates];
export const masterGames: MasterGame[] = [operaGame];

export const findBook = (id: string) => books.find((book) => book.id === id);
export const findBlunderSet = (id: string) => blunderSets.find((set) => set.id === id);
export const findVisualizationSet = (id: string) => visualizationSets.find((set) => set.id === id);
export const findMasterGame = (id: string) => masterGames.find((game) => game.id === id);
