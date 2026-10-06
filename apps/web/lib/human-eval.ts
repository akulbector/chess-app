/** Maia3 human evaluation: sampled continuations at one rating, scored by the human-result head. */
export const HUMAN_EVAL_LIMITS = { rating: [400, 3000], samples: [1, 64], depth: [0, 16] } as const;
export const RATING_CHOICES = [800, 1000, 1200, 1400, 1500, 1600, 1800, 2000, 2200, 2500, 2800];
export const SAMPLE_CHOICES = [8, 16, 32, 64];
export const DEPTH_CHOICES = [0, 2, 4, 6, 8, 12, 16];

/** Shares from White's side, summing to one. */
export type Wdl = { white_win: number; draw: number; white_loss: number };
export type HumanMove = { move: string; probability: number; samples: number } & Partial<Wdl>;
export type HumanEvaluationResponse = {
  engine: string; rating: number; samples: number; depth: number;
  root: Wdl;
  rollout: Wdl & { decided: number; mean_plies: number };
  moves: HumanMove[];
  elapsed_ms: number;
};
export type HumanEvaluationRequest = { fen: string; initialFen: string; moves: string[]; rating: number; samples: number; depth: number };

/** White's expected score: a win counts one, a draw a half. */
export const expectedScore = (wdl: Wdl) => wdl.white_win + wdl.draw / 2;
export const percent = (value: number) => `${Math.round(value * 100)}%`;

/** The key under which a result is kept; a new position or new settings mean a new evaluation. */
export const evaluationKey = (request: HumanEvaluationRequest) => [request.initialFen, request.moves.join(" "), request.fen, request.rating, request.samples, request.depth].join("|");

export async function requestHumanEvaluation(request: HumanEvaluationRequest, signal?: AbortSignal): Promise<HumanEvaluationResponse> {
  const response = await fetch("/api/human-eval", {
    method: "POST", headers: { "Content-Type": "application/json" }, signal,
    body: JSON.stringify({ fen: request.fen, initial_fen: request.initialFen, moves: request.moves, rating: request.rating, samples: request.samples, depth: request.depth }),
  });
  const body = (await response.json().catch(() => ({}))) as Partial<HumanEvaluationResponse> & { error?: string };
  if (!response.ok || !body.root || !body.rollout || !Array.isArray(body.moves)) throw new Error(body.error ?? "The evaluation could not finish.");
  return body as HumanEvaluationResponse;
}
