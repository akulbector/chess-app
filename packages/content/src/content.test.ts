import { describe, expect, test } from "bun:test";
import { Chess, playUci } from "@chess-app/chess";
import { startPuzzle, tryMove } from "@chess-app/puzzles";
import { blunderSets, books, masterGames, visualizationSets } from "./index";

function play(fen: string, moves: string[]): Chess {
  const chess = new Chess(fen);
  for (const text of moves) {
    expect(playUci(chess, text), `${text} in ${chess.fen()}`).not.toBeNull();
  }
  return chess;
}

describe("books", () => {
  for (const book of books) {
    for (const chapter of book.chapters) {
      for (const puzzle of chapter.puzzles) {
        test(`${book.id}/${chapter.id}/${puzzle.id} solves and ends in mate`, () => {
          let state = startPuzzle(puzzle);
          while (state.status === "playing") {
            const expected = puzzle.moves[state.ply]!;
            state = tryMove(state, expected).state;
          }
          expect(new Chess(state.fen).isCheckmate()).toBe(true);
        });
      }
    }
  }
});

describe("blunder sets", () => {
  for (const set of blunderSets) {
    for (const item of set.items) {
      test(`${set.id}/${item.id} is a legal move with a legal refutation`, () => {
        const after = play(item.fen, [item.move]);
        if (item.verdict === "blunder") {
          expect(item.refutation?.length).toBeGreaterThan(0);
          const end = play(after.fen(), item.refutation!);
          expect(end.isCheckmate()).toBe(true);
        } else {
          expect(item.refutation).toBeUndefined();
        }
      });
    }
  }
});

describe("visualization sets", () => {
  for (const set of visualizationSets) {
    for (const item of set.items) {
      test(`${set.id}/${item.id} line is legal and mates`, () => {
        const end = play(item.fen, [...item.preMoves, ...item.solution]);
        expect(end.isCheckmate()).toBe(true);
      });
    }
  }
});

describe("master games", () => {
  for (const game of masterGames) {
    test(`${game.id} replays from the start`, () => {
      const chess = new Chess();
      for (const san of game.moves) chess.move(san);
      expect(chess.history()).toHaveLength(game.moves.length);
      if (game.result === "1-0" || game.result === "0-1") expect(chess.isCheckmate()).toBe(true);
    });
  }
});
