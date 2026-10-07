# Human evaluation on a Modal GPU

The `chess-app-human-eval` Modal app runs Maia3-5M and Maia3-79M on a **T4** (2 CPUs,
4 GiB), at most one container, scale-to-zero after 60 idle seconds. Both models load
once per container. The Next.js `/api/human-eval` route holds the service token; the
browser never sees it.

## What it computes

One rating (400 to 3000) stands for both players. From the requested position the
service plays `samples` games, sampling every move from the chosen model's policy at
that rating with temperature 1. A game ends in one of three ways:

- by the rules: checkmate, stalemate, insufficient material, or a claimable draw
  (threefold repetition, fifty moves), which counts as a draw;
- as a rare line: when the joint probability of its sampled moves falls below
  `min_line_prob` (0 for never, else 0.000001 to 0.5; default 0.0001), the value head
  scores the position it has reached. This is a cost control, not a confidence
  signal: a line with joint probability p holds about p times `samples` games, so the
  floor keeps the work on the lines humans mostly play and hands the rest to the head;
- at `max_plies` (0 to 40): the value head scores the end position;
- at the time limit: once a request has run for `HUMAN_EVAL_TIME_LIMIT_S` seconds
  (default 60), no further ply is sampled and every live line takes the value head
  where it stands. With the floor on, the work is bounded anyway. With it off, the
  Next.js route and the panel refuse requests whose games times plies exceed 49,152
  for 5M or 6,144 for 79M; the time limit is the backstop behind that.

The value head does not report how reliable its own prediction is, so no stop rule
can be based on that. Instead the reply carries a horizon `profile`: the mean score
over all games at every ply (games already over keep their score, the rest take the
value head at that ply). A flat profile means the head already agreed with what the
sampled play produced; a moving one means depth changed the answer, and the deeper
value is the one to read.

Nothing in the score comes from self-play or from an objective engine evaluation. Games
that have followed the same moves share one board and one forward-pass row, so cost is
the number of distinct positions visited, not games times plies. 5M accepts up to
4,096 games, 79M up to 512.

The reply gives, all from White's side:

- `root`: the value head's direct prediction for the position itself.
- `rollout`: mean win/draw/loss over the games, `score_se` (the standard error of
  White's expected score, null for one game), `ended` counts by `rules`, `floor`,
  `cap` and `time`, `mean_plies`, and `profile`.
- `moves`: every legal move with its policy probability, how many games started with
  it, and the mean result and standard error of those games.

`seed` (optional) makes the sampling reproducible.

## Timings on the deployed T4

With the default floor of 0.0001, the starting position at rating 1500:

| Model | Games x max plies | Time | How the games ended |
|---|---|---|---|
| 5M | 256 x 12 (Scholar's mate position, rating 1200) | 0.25 s | 182 by the rules, 74 rare |
| 5M | 1,024 x 12 | 1.3 s | mostly rare |
| 5M | 4,096 x 12 | 3.7 s | 3,951 rare, 144 at the cap |
| 5M | 1,024 x 40 | 1.4 s | all rare, mean length 7 plies |
| 79M | 512 x 12 | 1.8 s | 496 rare, 16 at the cap |
| 79M | 128 x 40 | 0.7 s | all rare, mean length 7 plies |

With the floor off, 5M at 4,096 x 12 took 15 s and 79M at 512 x 12 took 4.2 s: the
5M model's large runs are bound by the Python board work per distinct position, the
79M model by the GPU (fp16 autocast). A cold start (container plus both models) adds
roughly 20 to 40 seconds. The T4 costs about 0.6 dollars per hour while a container
is up, so one evaluation burst plus the 60-second idle window is on the order of one
cent.

## Deploy

Create the Modal secret `chess-app-human-eval` with `HUMAN_EVAL_TOKEN` set to a long
random string, then:

```sh
uv run --with modal==1.5.5 --with fastapi==0.135.1 modal deploy deploy/human-eval/app.py
uv run --with modal==1.5.5 modal run deploy/human-eval/verify.py
```

Set `HUMAN_EVAL_URL` to the printed `Evaluator.evaluate` endpoint and `HUMAN_EVAL_TOKEN`
to the same token in Vercel's production environment, and in `apps/web/.env.local`
for local development. Redeploy with the command above whenever `app.py` or
`runtime.py` changes; the frontend deploys from `main` as usual.

## Local check

`smoke.py` runs the runtime against the Hugging Face cache (both checkpoints) on the
Mac GPU, checks the plane encoding against Maia3's own tokenizer, checks seeds,
validation and a few known positions, and prints timings:

```sh
~/ClonedPackages/lc0-torch/bin/python deploy/human-eval/smoke.py mps
```

## Provenance

- Model code: https://github.com/CSSLab/maia3 at `1e13597c42d4858b7cfd7cfdae01e297263364b2`.
- Weights: https://huggingface.co/UofTCSSLab/Maia3-5M at
  `b6559de2398d7140b985f28fd2c19fb5e47ddabe` and
  https://huggingface.co/UofTCSSLab/Maia3-79M at
  `a107d6ceb7b298cb04ae1da4edffe2939858b894`, downloaded at image build time.
- Python 3.12, PyTorch 2.8.0 (CUDA 12.6 wheel), python-chess 1.999.
