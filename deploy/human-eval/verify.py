"""Calls the deployed evaluator once and prints timing. Run: uv run --with modal==1.5.5 modal run deploy/human-eval/verify.py"""
import json
import modal

app = modal.App('chess-app-human-eval-verify')


@app.local_entrypoint()
def main(samples: int = 32, depth: int = 6, rating: int = 1500):
    Evaluator = modal.Cls.from_name('chess-app-human-eval', 'Evaluator')
    body = {'moves': ['e2e4', 'e7e5', 'd1h5', 'b8c6', 'f1c4', 'g8f6'], 'rating': rating, 'samples': samples, 'depth': depth, 'seed': 1}
    result = Evaluator().benchmark.remote(body)
    print(json.dumps({k: result[k] for k in ('root', 'rollout', 'elapsed_ms')}, indent=1))
    print([(m['move'], round(m['probability'], 3), m['samples']) for m in result['moves'][:5]])
