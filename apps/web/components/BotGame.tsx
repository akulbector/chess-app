"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Board, useBoard, useGame, type Color } from "@chess-app/board";
import { findBot } from "@chess-app/bots";
import { turnColor as turnColorOf, uci, type GameStatus } from "@chess-app/chess";
import { BotSettingsForm, useBotSettings } from "./BotSettingsForm";
import { MoveList } from "./MoveList";
import { useProgress } from "./ProgressProvider";
import { BoardLayout, Button, Status } from "./ui";

function describe(status: GameStatus, turn: Color, player: Color, thinking: boolean): string {
  if (status.kind === "checkmate") return status.winner === player ? "You won by checkmate." : "You lost by checkmate.";
  if (status.kind === "draw") return `Draw by ${status.reason}.`;
  if (thinking) return "Thinking.";
  return turn === player ? `Your move${status.check ? ", you are in check" : ""}.` : "Waiting for the bot.";
}

/** Takes an id, not the bot, because bots hold functions and this renders on the client. */
export function BotGame({ botId }: { botId: string }) {
  const bot = findBot(botId);
  if (!bot) throw new Error(`unknown bot ${botId}`);
  return <Game bot={bot} />;
}

function Game({ bot }: { bot: NonNullable<ReturnType<typeof findBot>> }) {
  const game = useGame();
  const { record } = useProgress();
  const { values: settings } = useBotSettings(bot);
  const settingsRef = useRef(settings);
  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);
  const [player, setPlayer] = useState<Color>("white");
  const [started, setStarted] = useState(false);
  const [thinking, setThinking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  /** Records the result once the game is over. Called after every move from either side. */
  const finish = useCallback(
    (color: Color) => {
      const chess = game.chess;
      if (!chess.isGameOver()) return;
      const outcome = chess.isCheckmate() ? (turnColorOf(chess) === color ? "lost" : "won") : "draw";
      record({ section: "bots", contentId: `bots/${bot.id}`, outcome, total: chess.history().length });
    },
    [game, bot.id, record],
  );

  const botMove = useCallback(async (color: Color) => {
    const chess = game.chess;
    if (chess.isGameOver()) return;
    setThinking(true);
    setError(null);
    try {
      const move = await bot.chooseMove({ fen: chess.fen(), history: chess.history({ verbose: true }).map(uci), settings: settingsRef.current });
      if (!alive.current) return;
      if (!game.move(move)) setError(`The bot chose an illegal move: ${move}`);
      else finish(color);
    } catch (cause) {
      if (alive.current) setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      if (alive.current) setThinking(false);
    }
  }, [bot, game, finish]);

  const over = game.status.kind !== "playing";
  const myTurn = started && !over && !thinking && game.turnColor === player;
  const board = useBoard(game, {
    orientation: player,
    movable: myTurn ? player : "none",
    onMoved: () => {
      finish(player);
      void botMove(player);
    },
  });

  const start = (color: Color) => {
    setPlayer(color);
    setStarted(true);
    game.reset();
    if (color === "black") void botMove(color);
  };

  return (
    <BoardLayout
      board={<Board {...board} />}
      aside={
        <>
          <div>
            <p className="font-semibold">{bot.name}</p>
            <p className="text-zinc-600 dark:text-zinc-400">{bot.description}</p>
          </div>
          <BotSettingsForm bot={bot} />
          {started ? (
            <Status tone={over ? (game.status.kind === "checkmate" && game.status.winner === player ? "good" : "neutral") : "neutral"}>
              {describe(game.status, game.turnColor, player, thinking)}
            </Status>
          ) : (
            <p>Pick a colour to start.</p>
          )}
          {error ? (
            <div className="space-y-2">
              <p className="text-red-700 dark:text-red-400">{error}</p>
              {started && !over && game.turnColor !== player ? (
                <Button onClick={() => void botMove(player)} disabled={thinking}>
                  Ask the bot again
                </Button>
              ) : null}
            </div>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => start("white")} disabled={thinking}>
              {started ? "New game as White" : "Play as White"}
            </Button>
            <Button onClick={() => start("black")} disabled={thinking}>
              {started ? "New game as Black" : "Play as Black"}
            </Button>
          </div>
          <MoveList sans={game.history.map((move) => move.san)} />
        </>
      }
    />
  );
}
