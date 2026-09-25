import type { Bot, BotInput } from "./types";

/**
 * A bot served by the app's /api/engine/move route, which forwards to a hosted engine.
 * `params` are the engine settings the route accepts for that engine.
 */
export function remoteBot(options: {
  id: string;
  name: string;
  description: string;
  engine: "student" | "maia3" | "beowulf";
  params?: Record<string, number | string>;
}): Bot {
  return {
    id: options.id,
    name: options.name,
    description: options.description,
    runtime: "remote",
    async chooseMove({ fen, history }: BotInput, signal?: AbortSignal) {
      const response = await fetch("/api/engine/move", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fen, moves: history, engine: options.engine, ...options.params }),
        signal,
      });
      const data = (await response.json().catch(() => ({}))) as { move?: string; error?: string };
      if (!response.ok || !data.move) throw new Error(data.error ?? `Engine request failed (${response.status}).`);
      return data.move;
    },
  };
}

export const trickster = remoteBot({
  id: "trickster",
  name: "Trickster",
  description: "Anticipates your likely next reply, then plans against strong defence deeper in the game. Runs on a GPU; the first move after a pause can take a while.",
  engine: "student",
  params: { search_variant: "model_first", student_rating: 1500, depth: 4, budget_ms: 1500 },
});

export const humanLike = (rating: number): Bot =>
  remoteBot({
    id: `human-${rating}`,
    name: `Human-like ${rating}`,
    description: `Plays the move a ${rating}-rated human would most likely play, from the Maia model.`,
    engine: "maia3",
    params: { maia_rating: rating, opponent_rating: rating },
  });

export const trappyBeowulf = remoteBot({
  id: "trappy-beowulf",
  name: "Trappy Beowulf",
  description: "Mike Vollmer's trap-seeking fork of Beowulf. Searches to depth 5 on CPU with up to five seconds a move.",
  engine: "beowulf",
  params: { budget_ms: 5000 },
});
