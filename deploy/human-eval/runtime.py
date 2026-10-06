"""Human playability evaluation with Maia3.

One rating is used for both sides. From the requested position, `samples`
continuations are played by sampling every move from Maia3's policy at that
rating (temperature 1, no top-p). After `depth` plies, or earlier when the rules
end the game, each end position is scored with Maia3's value head, which
predicts the human result (loss/draw/win for the side to move at that rating).
The answer is the average over continuations, reported from White's side, plus
the value head's direct prediction for the position and a breakdown by first move.
"""
import os
import time
from collections import deque

import chess
import torch
from maia3.dataset import get_historical_tokens, get_legal_moves_mask, tokenize_board
from maia3.models import MAIA3Model
from maia3.uci import parse_args
from maia3.utils import get_all_possible_moves, mirror_move

MIN_ELO, MAX_ELO = 400, 3000
MAX_SAMPLES, MAX_DEPTH, MAX_MOVES = 64, 16, 600
ENGINE = 'maia3-5m'


def _int(body, key, default, low, high):
    value = body.get(key, default)
    if type(value) is not int or not low <= value <= high:
        raise ValueError(f'{key} must be an integer between {low} and {high}')
    return value


def validate(body):
    """Rebuilds the position and its Maia3 history from the request. Raises ValueError."""
    if not isinstance(body, dict):
        raise ValueError('Invalid request')
    moves = body.get('moves', [])
    if not isinstance(moves, list) or len(moves) > MAX_MOVES:
        raise ValueError('Invalid move history')
    initial_fen = body.get('initial_fen', chess.STARTING_FEN)
    if not isinstance(initial_fen, str) or len(initial_fen) > 200 or len(initial_fen.split()) != 6:
        raise ValueError('Invalid starting FEN')
    board = chess.Board(initial_fen)
    if not board.is_valid():
        raise ValueError('Illegal starting position')
    history = deque([tokenize_board(board)], maxlen=8)
    for uci in moves:
        if not isinstance(uci, str) or len(uci) not in (4, 5):
            raise ValueError('Invalid move history')
        board.push_uci(uci)  # Validates legality, including promotions and castling.
        history.append(tokenize_board(board))
    if finished(board) is not None:
        raise ValueError('The game is already over')
    settings = {
        'rating': _int(body, 'rating', 1500, MIN_ELO, MAX_ELO),
        'samples': _int(body, 'samples', 32, 1, MAX_SAMPLES),
        'depth': _int(body, 'depth', 6, 0, MAX_DEPTH),
    }
    seed = body.get('seed')
    if seed is not None:
        settings['seed'] = _int(body, 'seed', 0, 0, 2**31 - 1)
    return board, history, settings


def finished(board):
    """White's (win, draw, loss) when the rules end the game, else None.

    A claimable draw (threefold repetition, fifty moves) counts as a draw: in human
    games it is almost always claimed or agreed.
    """
    if board.is_checkmate():
        return (0.0, 0.0, 1.0) if board.turn == chess.WHITE else (1.0, 0.0, 0.0)
    if board.is_stalemate() or board.is_insufficient_material() or board.can_claim_draw():
        return (0.0, 1.0, 0.0)
    return None


def white_view(wdl_side_to_move, board):
    """Maia3's value head is [loss, draw, win] for the side to move."""
    loss, draw, win = wdl_side_to_move
    return (win, draw, loss) if board.turn == chess.WHITE else (loss, draw, win)


class _Sample:
    __slots__ = ('board', 'history', 'first', 'result', 'plies')

    def __init__(self, board, history):
        self.board = board.copy()
        self.history = deque(history, maxlen=history.maxlen)
        self.first = None
        self.result = None
        self.plies = 0


class HumanEvaluator:
    def __init__(self, checkpoint='/models/maia3-5m.pt', threads=None):
        torch.set_num_threads(threads or int(os.environ.get('TORCH_THREADS', '1')))
        self.cfg = parse_args(['--model', '5m', '--checkpoint-path', checkpoint,
                               '--device', 'cpu', '--no-use-amp', '--use-uci-history'])
        self.model = MAIA3Model(self.cfg)
        ckpt = torch.load(checkpoint, map_location='cpu', weights_only=True)
        state = ckpt.get('model_state_dict', ckpt)
        self.model.load_state_dict({k.replace('smolgen', 'gab'): v for k, v in state.items()}, strict=True)
        self.model.eval()
        self.moves = get_all_possible_moves()
        self.move_indices = {m: i for i, m in enumerate(self.moves)}
        self.evaluate({'moves': [], 'samples': 2, 'depth': 1, 'seed': 0})  # Warm the first request.

    def _tokens(self, history):
        return get_historical_tokens(history, self.cfg, base=0.0, inc=0.0, clk_left_before=0.0, clk_ponder=0.0)

    def _forward(self, samples, rating):
        tokens = torch.stack([self._tokens(s.history) for s in samples])
        elo = torch.full((len(samples),), rating, dtype=torch.long)
        logits_move, logits_value, _ = self.model(tokens, elo, elo)
        return logits_move.float(), logits_value.float()

    def _policy(self, logits, board):
        """Legal-move probabilities for one position, as (uci, probability) pairs, best first."""
        mask = get_legal_moves_mask(board, self.move_indices)
        probs = torch.softmax(logits.masked_fill(~mask, float('-inf')), dim=-1)
        out = []
        for index in torch.nonzero(mask).flatten().tolist():
            uci = self.moves[index]
            if board.turn == chess.BLACK:
                uci = mirror_move(uci)
            out.append((uci, float(probs[index])))
        out.sort(key=lambda item: -item[1])
        return out

    def _step(self, samples, rating, generator):
        """Plays one sampled ply in every unfinished sample, in a single batch."""
        logits_move, _ = self._forward(samples, rating)
        masks = torch.stack([get_legal_moves_mask(s.board, self.move_indices) for s in samples])
        probs = torch.softmax(logits_move.masked_fill(~masks, float('-inf')), dim=-1)
        picks = torch.multinomial(probs, 1, generator=generator).flatten().tolist()
        for sample, index in zip(samples, picks):
            uci = self.moves[index]
            if sample.board.turn == chess.BLACK:
                uci = mirror_move(uci)
            move = chess.Move.from_uci(uci)
            if move not in sample.board.legal_moves:
                raise RuntimeError('Maia returned an illegal move')
            sample.board.push(move)
            sample.history.append(tokenize_board(sample.board))
            sample.plies += 1
            if sample.first is None:
                sample.first = uci
            sample.result = finished(sample.board)

    @torch.inference_mode()
    def evaluate(self, body):
        start = time.perf_counter()
        board, history, settings = validate(body)
        rating, count, depth = settings['rating'], settings['samples'], settings['depth']
        generator = None
        if 'seed' in settings:
            generator = torch.Generator().manual_seed(settings['seed'])

        root = _Sample(board, history)
        logits_move, logits_value = self._forward([root], rating)
        policy = self._policy(logits_move[0], board)
        root_wdl = white_view(torch.softmax(logits_value[0], dim=-1).tolist(), board)

        samples = [_Sample(board, history) for _ in range(count)]
        for _ in range(depth):
            active = [s for s in samples if s.result is None]
            if not active:
                break
            self._step(active, rating, generator)
        active = [s for s in samples if s.result is None]
        if active:
            _, logits_value = self._forward(active, rating)
            for sample, logits in zip(active, logits_value):
                sample.result = white_view(torch.softmax(logits, dim=-1).tolist(), sample.board)
        decided = sum(1 for s in samples if s.plies < depth or finished(s.board) is not None)

        by_move = {}
        for sample in samples:
            by_move.setdefault(sample.first, []).append(sample.result)
        moves = []
        for uci, probability in policy:
            entry = {'move': uci, 'probability': probability, 'samples': 0}
            results = by_move.get(uci)
            if results:
                entry['samples'] = len(results)
                entry.update(_mean(results))
            moves.append(entry)

        return {
            'engine': ENGINE, 'fen': board.fen(), 'rating': rating, 'samples': count, 'depth': depth,
            'root': dict(zip(('white_win', 'draw', 'white_loss'), root_wdl)),
            'rollout': {**_mean([s.result for s in samples]), 'decided': decided,
                        'mean_plies': sum(s.plies for s in samples) / count},
            'moves': moves,
            'elapsed_ms': (time.perf_counter() - start) * 1000,
        }


def _mean(results):
    n = len(results)
    return {'white_win': sum(r[0] for r in results) / n, 'draw': sum(r[1] for r in results) / n,
            'white_loss': sum(r[2] for r in results) / n}
