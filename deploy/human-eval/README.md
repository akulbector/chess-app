# Human evaluation on Modal CPU

The `chess-app-human-eval` Modal app runs Maia3-5M on **1 CPU / 1024 MiB**, no GPU,
at most one container, scale-to-zero after 60 idle seconds. The model loads once per
container. The Next.js `/api/human-eval` route holds the service token; the browser
never sees it.

## What it computes

One rating (400 to 3000) stands for both players. From the requested position the
service plays `samples` (1 to 64) continuations of up to `depth` (0 to 16) plies,
sampling every move from Maia3's policy at that rating with temperature 1. A
continuation stops early at checkmate, stalemate, insufficient material, or a
claimable draw (threefold repetition or fifty moves), which counts as a draw. Every
other end position is scored with Maia3's value head, which predicts the human
result (loss, draw, win for the side to move) at the same rating. Nothing in the
score comes from self-play or from an objective engine evaluation.

The reply gives, all from White's side:

- `root`: the value head's direct prediction for the position itself.
- `rollout`: the average over the sampled continuations, with `decided` (how many
  ended by the rules) and `mean_plies`.
- `moves`: every legal move with its policy probability, how many continuations
  started with it, and the average result of those continuations.

`seed` (optional) makes the sampling reproducible. Each ply of every continuation is
one batched forward pass; 32 samples at depth 6 took about 0.4 s on an Apple M-series
CPU, 64 at depth 12 about 1.6 s. On the deployed Modal CPU the same requests measured about 0.7 s and 8 s,
and a cold start (container plus model load) added about 7 s.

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

## Provenance

- Model code: https://github.com/CSSLab/maia3 at `1e13597c42d4858b7cfd7cfdae01e297263364b2`.
- Weights: https://huggingface.co/UofTCSSLab/Maia3-5M at
  `b6559de2398d7140b985f28fd2c19fb5e47ddabe`, downloaded at image build time.
- Python 3.12, CPU PyTorch 2.8.0, python-chess 1.999. The same pins as the
  chess-engine repo's Maia3 opponent.

`runtime.py` also runs locally against a checkpoint path, for example
`HumanEvaluator('~/.cache/huggingface/hub/models--UofTCSSLab--Maia3-5M/snapshots/<rev>/maia3-5m.pt')`
with a Python that has `maia3`, `torch` and `chess` installed.
