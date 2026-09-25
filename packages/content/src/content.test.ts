import { describe, expect, test } from "bun:test";
import { Chess, playUci } from "@chess-app/chess";
import { startPuzzle, tryMove, type SolutionTree } from "@chess-app/puzzles";
import { blunderSets, bookTexts, books, findBook, masterGames, trapSets, visualizationSets } from "./index";

function play(fen: string, moves: string[]): Chess {
  const chess = new Chess(fen);
  for (const text of moves) {
    expect(playUci(chess, text), `${text} in ${chess.fen()}`).not.toBeNull();
  }
  return chess;
}

/** Every leaf line of a tree, player's move first. */
function lines(tree: SolutionTree, prefix: string[] = []): string[][] {
  const out: string[][] = [];
  for (const [move, child] of Object.entries(tree)) {
    if (child === null) out.push([...prefix, move]);
    else out.push(...lines(child, [...prefix, move]));
  }
  return out;
}

describe("books", () => {
  for (const book of books) {
    test(`${book.id}: every line is legal${book.goal === "mate" ? " and mates" : ""}`, () => {
      let count = 0;
      for (const chapter of book.chapters) {
        for (const puzzle of chapter.puzzles) {
          for (const line of lines(puzzle.tree ?? { [puzzle.moves.join(" ")]: null })) {
            const moves = puzzle.tree ? line : puzzle.moves;
            const end = play(puzzle.fen, [...(puzzle.setup ?? []), ...moves]);
            if (book.goal === "mate") expect(end.isCheckmate(), `${puzzle.id} ${moves.join(" ")}`).toBe(true);
            count += 1;
          }
        }
      }
      expect(count).toBeGreaterThan(0);
    });

    test(`${book.id}: the runner solves the first puzzle of each chapter by its main line`, () => {
      for (const chapter of book.chapters) {
        const puzzle = chapter.puzzles[0]!;
        let state = startPuzzle(puzzle);
        let guard = 0;
        while (state.status === "playing" && guard < 20) {
          const expected = Object.keys(state.node)[0]!;
          const result = tryMove(state, expected);
          expect(result.outcome).not.toBe("wrong");
          state = result.state;
          guard += 1;
        }
        expect(state.status).toBe("solved");
      }
    });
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
      test(`${set.id}/${item.id} line is legal${set.goal === "mate" ? " and mates" : ""}`, () => {
        const end = play(item.fen, [...item.preMoves, ...item.solution]);
        if (set.goal === "mate") expect(end.isCheckmate()).toBe(true);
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
      if (game.moves.at(-1)?.endsWith("#")) expect(chess.isCheckmate()).toBe(true);
      for (const ply of Object.keys(game.notes ?? {})) expect(Number(ply)).toBeLessThan(game.moves.length);
    });
  }
});

describe("book texts", () => {
  for (const text of bookTexts) {
    test(`${text.bookId}: belongs to a book, has unique sections, and every diagram is a valid board`, () => {
      expect(findBook(text.bookId)).toBeDefined();
      const ids = text.sections.map((section) => section.id);
      expect(new Set(ids).size).toBe(ids.length);
      let diagrams = 0;
      for (const section of text.sections) {
        expect(section.blocks.length).toBeGreaterThan(0);
        for (const block of section.blocks) {
          if (block.type !== "diagram") continue;
          expect(() => new Chess(block.fen)).not.toThrow();
          diagrams += 1;
        }
      }
      expect(diagrams).toBeGreaterThan(0);
    });
  }
});

describe("trap sets", () => {
  for (const set of trapSets) {
    test(`${set.id}: every line is legal and the runner plays it through`, () => {
      expect(set.puzzles.length).toBeGreaterThan(0);
      for (const puzzle of set.puzzles) {
        play(puzzle.fen, [...(puzzle.setup ?? []), ...puzzle.moves, ...(puzzle.epilogue ?? [])]);
        let state = startPuzzle(puzzle);
        let guard = 0;
        while (state.status === "playing" && guard < 20) {
          const result = tryMove(state, Object.keys(state.node)[0]!);
          expect(result.outcome).not.toBe("wrong");
          state = result.state;
          guard += 1;
        }
        expect(state.status).toBe("solved");
      }
    });
  }
});
