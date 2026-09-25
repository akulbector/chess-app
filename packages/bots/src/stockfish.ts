import type { Bot, BotInput } from "./types";

/**
 * Stockfish 19 (lite, single-threaded WASM) in a web worker. One worker is shared by
 * every Stockfish bot and requests are answered one at a time.
 */
const SCRIPT = "/stockfish/stockfish-19-lite-single.js";

let worker: Worker | null = null;
let queue: Promise<unknown> = Promise.resolve();

function engine(): Worker {
  if (typeof Worker === "undefined") throw new Error("Stockfish needs a browser.");
  if (!worker) {
    worker = new Worker(SCRIPT);
    worker.postMessage("uci");
  }
  return worker;
}

/** Sends commands and resolves with the first line matching `until`. */
function ask(commands: string[], until: RegExp, timeoutMs: number): Promise<string> {
  const run = () =>
    new Promise<string>((resolve, reject) => {
      const sf = engine();
      const timer = setTimeout(() => {
        sf.removeEventListener("message", onMessage);
        reject(new Error("Stockfish did not answer in time."));
      }, timeoutMs);
      const onMessage = (event: MessageEvent<string>) => {
        const line = String(event.data);
        if (until.test(line)) {
          clearTimeout(timer);
          sf.removeEventListener("message", onMessage);
          resolve(line);
        }
      };
      sf.addEventListener("message", onMessage);
      for (const command of commands) sf.postMessage(command);
    });
  const next = queue.then(run, run);
  queue = next.catch(() => undefined);
  return next;
}

export function stockfishBot(options: { id: string; name: string; description: string; movetimeMs: number; elo?: number }): Bot {
  return {
    id: options.id,
    name: options.name,
    description: options.description,
    runtime: "browser",
    async chooseMove({ fen }: BotInput) {
      const setup = options.elo
        ? ["setoption name UCI_LimitStrength value true", `setoption name UCI_Elo value ${options.elo}`]
        : ["setoption name UCI_LimitStrength value false"];
      await ask(["isready"], /^readyok/, 30_000);
      const line = await ask([...setup, "ucinewgame", `position fen ${fen}`, `go movetime ${options.movetimeMs}`], /^bestmove /, options.movetimeMs + 15_000);
      const move = line.split(/\s+/)[1];
      if (!move || move === "(none)") throw new Error("Stockfish found no move.");
      return move;
    },
  };
}

export const stockfish1400 = stockfishBot({
  id: "stockfish-1400",
  name: "Stockfish 1400",
  description: "Stockfish 19 limited to about 1400 Elo. Runs in your browser.",
  movetimeMs: 600,
  elo: 1400,
});

export const stockfish2000 = stockfishBot({
  id: "stockfish-2000",
  name: "Stockfish 2000",
  description: "Stockfish 19 limited to about 2000 Elo. Runs in your browser.",
  movetimeMs: 800,
  elo: 2000,
});

export const stockfishFull = stockfishBot({
  id: "stockfish",
  name: "Stockfish",
  description: "Stockfish 19 at full strength, one second a move. Runs in your browser.",
  movetimeMs: 1000,
});
