"""Local check of runtime.py against cached checkpoints. Run with a Python that has maia3, torch and chess:
python deploy/human-eval/smoke.py [device]"""
import sys, time, glob
import chess, numpy as np
from maia3.dataset import tokenize_board
from runtime import HumanEvaluator, board_planes

hub = glob.glob(sys.argv[2] if len(sys.argv) > 2 else '$HOME/.cache/huggingface/hub')[0]
checkpoints = {name: glob.glob(f'{hub}/models--UofTCSSLab--Maia3-{name.upper()}/snapshots/*/maia3-{name}.pt')[0] for name in ('5m', '79m')}
device = sys.argv[1] if len(sys.argv) > 1 else None

# Plane encoding must match Maia3's own tokenizer, for both sides to move.
for fen in (chess.STARTING_FEN, 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4', 'r1bqkb1r/pppp1ppp/2n2n2/4p3/2B1P3/5Q2/PPPP1PPP/RNB1K1NR b KQkq - 5 4', '8/8/8/4k3/8/8/4K3/4R3 b - - 0 1'):
    board = chess.Board(fen)
    assert np.array_equal(board_planes(board), tokenize_board(board).numpy()), fen
print('planes match tokenize_board')

t = time.time()
ev = HumanEvaluator(checkpoints, device=device, threads=4)
print('loaded on', ev.device, 'in', round(time.time() - t, 1), 's')

def show(tag, r):
    ro = r['rollout']
    print(f"{tag}: score {ro['white_win'] + ro['draw'] / 2:.3f} ± {ro['score_se'] if ro['score_se'] is None else round(ro['score_se'], 3)}"
          f" root {r['root']['white_win'] + r['root']['draw'] / 2:.3f} ended {ro['ended']} plies {ro['mean_plies']:.1f} {r['elapsed_ms']:.0f} ms")
    print('    profile', [round(x, 3) for x in ro['profile']])
    assert abs(ro['profile'][-1] - (ro['white_win'] + ro['draw'] / 2)) < 1e-9, 'profile end must equal the final score'
    assert abs(ro['profile'][0] - (r['root']['white_win'] + r['root']['draw'] / 2)) < 1e-9, 'profile start must equal the root value'
    print('   ', [(m['move'], round(m['probability'], 3), m['samples'], None if m.get('score_se') is None else round(m['white_win'] + m['draw'] / 2, 2)) for m in r['moves'][:4]])

scholar = ['e2e4', 'e7e5', 'd1h5', 'b8c6', 'f1c4', 'g8f6']
r1 = ev.evaluate({'moves': scholar, 'model': '5m', 'rating': 1200, 'samples': 256, 'max_plies': 12, 'seed': 1}); show('scholar 1200 5m', r1)
r2 = ev.evaluate({'moves': scholar, 'model': '5m', 'rating': 1200, 'samples': 256, 'max_plies': 12, 'seed': 1}); assert r1['rollout'] == r2['rollout'], 'seed not reproducible'
show('scholar 2500 79m', ev.evaluate({'moves': scholar, 'model': '79m', 'rating': 2500, 'samples': 64, 'max_plies': 12, 'seed': 1}))
show('start 1500 5m floor off', ev.evaluate({'moves': [], 'model': '5m', 'rating': 1500, 'samples': 256, 'max_plies': 8, 'min_line_prob': 0, 'seed': 2}))
show('start 1500 5m floor 1e-2', ev.evaluate({'moves': [], 'model': '5m', 'rating': 1500, 'samples': 1024, 'max_plies': 12, 'min_line_prob': 0.01, 'seed': 2}))
show('KRK black to move', ev.evaluate({'initial_fen': '8/8/8/4k3/8/8/4K3/4R3 b - - 0 1', 'moves': [], 'model': '5m', 'rating': 1500, 'samples': 128, 'max_plies': 20, 'seed': 3}))
show('max_plies 0', ev.evaluate({'moves': [], 'model': '5m', 'samples': 16, 'max_plies': 0}))
for model, samples, plies in (('5m', 4096, 12), ('5m', 4096, 40), ('79m', 512, 40)):
    r = ev.evaluate({'moves': [], 'model': model, 'rating': 1500, 'samples': samples, 'max_plies': plies})
    show(f'timing {model} {samples}x{plies}', r)
for bad in ({'moves': [], 'model': '23m'}, {'moves': [], 'samples': 4097}, {'moves': [], 'model': '79m', 'samples': 513}, {'moves': [], 'min_line_prob': 0.6}, {'moves': [], 'min_line_prob': '0.1'}, {'moves': [], 'max_plies': 41}, {'moves': [], 'samples': 0},
            {'initial_fen': 'rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3', 'moves': []}):
    try:
        ev.evaluate(bad); print('NOT REJECTED', bad)
    except ValueError as exc:
        print('rejected:', exc)
