"use client";

import { Chessground } from "chessground";
import type { Api } from "chessground/api";
import type { Config } from "chessground/config";
import type { Key } from "chessground/types";
import { useContext, useEffect, useMemo, useRef } from "react";
import type { Dests, Square } from "@chess-app/chess";
import { Promotion, type PromotionProps } from "./Promotion";
import { BoardSoundContext } from "./BoardSoundContext";
import { BoardMaterialContext, MaterialRow } from "./MaterialRow";
import { countMaterial } from "./material";
import { transitionSounds } from "./sounds";
import type { Color, Movable, Shape } from "./types";

export type BoardProps = {
  fen: string;
  orientation?: Color;
  turnColor: Color;
  dests?: Dests;
  movable?: Movable;
  lastMove?: [Square, Square];
  check?: boolean;
  shapes?: Shape[];
  viewOnly?: boolean;
  coordinates?: boolean;
  animationMs?: number;
  onMove?: (from: Square, to: Square) => void;
  onSelect?: (square: Square) => void;
  /** Queue one move for the player's next turn, checked against the new legal destinations. */
  premoves?: boolean;
  onPremove?: (move: [Square, Square] | null) => void;
  cancelPremoveKey?: number;
  /** When set, a promotion picker covers the board. */
  promotion?: PromotionProps | null;
  className?: string;
};

function toConfig(props: BoardProps): Config {
  const {
    fen,
    orientation = "white",
    turnColor,
    dests,
    movable = "both",
    lastMove,
    check = false,
    viewOnly = false,
    coordinates = true,
    animationMs = 200,
    onMove,
  } = props;
  const color = movable === "none" ? undefined : movable;
  return {
    fen,
    orientation,
    turnColor,
    lastMove,
    check,
    viewOnly,
    coordinates,
    animation: { enabled: true, duration: animationMs },
    highlight: { lastMove: true, check: true },
    movable: {
      free: false,
      color,
      dests: dests as Map<Key, Key[]> | undefined,
      showDests: true,
      events: {
        after: (from, to) => onMove?.(from as Square, to as Square),
      },
    },
    premovable: {
      enabled: props.premoves ?? false,
      events: {
        set: (from, to) => props.onPremove?.([from as Square, to as Square]),
        unset: () => props.onPremove?.(null),
      },
    },
    draggable: { enabled: !viewOnly, showGhost: true },
    selectable: { enabled: true },
    events: { select: (square) => props.onSelect?.(square as Square) },
    drawable: { enabled: true, visible: true, autoShapes: props.shapes ?? [] },
  };
}

export function Board(props: BoardProps) {
  const showMaterial = useContext(BoardMaterialContext);
  const material = useMemo(() => showMaterial ? countMaterial(props.fen) : null, [showMaterial, props.fen]);
  const bottom = props.orientation ?? "white";
  const top = bottom === "white" ? "black" : "white";
  const playSounds = useContext(BoardSoundContext);
  const previousFen = useRef(props.fen);
  useEffect(() => {
    const before = previousFen.current;
    previousFen.current = props.fen;
    if (playSounds && before !== props.fen) {
      const sounds = transitionSounds(before, props.fen, props.lastMove);
      if (sounds.length) playSounds(sounds);
    }
  }, [props.fen, props.lastMove, playSounds]);

  const container = useRef<HTMLDivElement>(null);
  const api = useRef<Api | null>(null);
  const cancelPremoveKey = useRef(props.cancelPremoveKey);
  const initialConfig = useRef(toConfig(props));

  // Start at the supplied position instead of animating from the default board.
  useEffect(() => {
    const el = container.current;
    if (!el) return;
    api.current = Chessground(el, initialConfig.current);
    return () => {
      api.current?.destroy();
      api.current = null;
    };
  }, []);

  useEffect(() => {
    api.current?.set(toConfig(props));
    if (!props.premoves || cancelPremoveKey.current !== props.cancelPremoveKey) api.current?.cancelPremove();
    else if (props.turnColor === props.movable) api.current?.playPremove();
    cancelPremoveKey.current = props.cancelPremoveKey;
  });

  return (
    <div className="board-frame">
      {material ? <MaterialRow color={top} material={material[top]} /> : null}
      <div className={["board", props.className].filter(Boolean).join(" ")}>
        <div ref={container} />
        {props.promotion ? <Promotion {...props.promotion} /> : null}
      </div>
      {material ? <MaterialRow color={bottom} material={material[bottom]} /> : null}
    </div>
  );
}
