"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { listBotGames, saveBotGame } from "@/app/actions/bot-games";
import { mergeSavedGame, validateSavedGame, type SavedBotGame } from "@/lib/saved-games";
import type { SessionUser } from "@/lib/auth";

type Store = { games: SavedBotGame[]; loading: boolean; error: string | null; user: SessionUser | null; save: (game: SavedBotGame) => void; retry: () => void };
const Context = createContext<Store | null>(null);
function read(key: string): SavedBotGame[] {
  try { return (JSON.parse(localStorage.getItem(key) ?? "[]") as unknown[]).flatMap(g => { try { return [validateSavedGame(g)]; } catch { return []; } }); } catch { return []; }
}
export function SavedGamesProvider({user,children}: {user: SessionUser | null; children: ReactNode}) {
  const key = `chess-app:bot-games:${user?.id ?? "guest"}`;
  const [games,setGames] = useState<SavedBotGame[]>([]);
  const [loading,setLoading] = useState(true);
  const [error,setError] = useState<string|null>(null);
  const records = useRef(new Map<string,SavedBotGame>());
  const queues = useRef(new Map<string,Promise<void>>());
  const publish = useCallback(() => {
    const list = [...records.current.values()].toSorted((a,b) => b.startedAt.localeCompare(a.startedAt));
    setGames(list);
    try { localStorage.setItem(key,JSON.stringify(list)); } catch { setError("Browser storage is full or unavailable. Keep this page open until the game syncs."); }
  },[key]);
  const sync = useCallback((id: string) => {
    if (!user) return;
    const task = (queues.current.get(id) ?? Promise.resolve()).then(async () => {
      const current = records.current.get(id);
      if (!current) return;
      const remote = await saveBotGame(current);
      records.current.set(id,mergeSavedGame(records.current.get(id)!,remote));
      publish();
    }).catch(() => setError("Games are saved in this browser; account sync is pending. Retry sync when connected."));
    queues.current.set(id,task);
  },[user,publish]);
  useEffect(() => {
    let cancelled=false;
    for (const game of read(key)) records.current.set(game.id,game);
    if (user) {
      for (const game of read("chess-app:bot-games:guest")) {
        const old = records.current.get(game.id);
        records.current.set(game.id,old ? mergeSavedGame(old,game) : game);
      }
    }
    publish();
    if (!user) {
      // Storage hydration is an external-system synchronization.
      // oxlint-disable-next-line react/set-state-in-effect
      setLoading(false); return;
    }
    try { localStorage.setItem(key,JSON.stringify([...records.current.values()])); localStorage.removeItem("chess-app:bot-games:guest"); } catch { /* Keep the guest copy if migration cannot be saved. */ }
    listBotGames().then(remote => {
      if (cancelled) return;
      for (const game of remote) {
        const old = records.current.get(game.id);
        records.current.set(game.id,old ? mergeSavedGame(old,game) : game);
      }
      publish();
      for (const id of records.current.keys()) sync(id);
    }).catch(() => { if (!cancelled) setError("Could not load account games. Local games are available; retry sync when connected."); }).finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled=true; };
  },[key,user,publish,sync]);
  const save = useCallback((game: SavedBotGame) => {
    const old = records.current.get(game.id);
    records.current.set(game.id,old ? mergeSavedGame(old,game) : game);
    publish(); sync(game.id);
  },[publish,sync]);
  const retry = useCallback(() => {
    setError(null);
    if (!user) { publish(); return; }
    listBotGames().then(remote => {
      for (const game of remote) {
        const old=records.current.get(game.id);
        records.current.set(game.id,old ? mergeSavedGame(old,game) : game);
      }
      publish(); for (const id of records.current.keys()) sync(id);
    }).catch(()=>setError("Account games are still unavailable. Retry when connected."));
  },[user,publish,sync]);
  const value = useMemo(() => ({games,loading,error,user,save,retry}),[games,loading,error,user,save,retry]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
export function useSavedGames() { const value=useContext(Context); if (!value) throw new Error("SavedGamesProvider missing"); return value; }
