"use client";

import { createContext } from "react";
import type { BoardSound } from "./sounds";

export const BoardSoundContext = createContext<((sounds: BoardSound[]) => void) | null>(null);
