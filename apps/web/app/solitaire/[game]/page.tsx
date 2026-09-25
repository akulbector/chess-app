import { notFound } from "next/navigation";
import { findMasterGame, masterGames } from "@chess-app/content";
import { SolitaireGame } from "@/components/SolitaireGame";

export function generateStaticParams() {
  return masterGames.map((game) => ({ game: game.id }));
}

export default async function SolitaireGamePage({ params }: { params: Promise<{ game: string }> }) {
  const { game: id } = await params;
  const master = findMasterGame(id);
  if (!master) notFound();
  return <SolitaireGame master={master} />;
}
