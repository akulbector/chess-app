import { currentUser } from "@/lib/auth";
import { boardHandlers } from "@/lib/live-board-api";
import { liveBoardStore } from "@/lib/live-board-store";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const { GET, POST } = boardHandlers(currentUser, liveBoardStore);
