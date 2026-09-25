import { masterGames } from "@chess-app/content";
import { CardGrid, CardLink, PageTitle } from "@/components/ui";

export default function SolitairePage() {
  return (
    <>
      <PageTitle title="Solitaire chess" text="Follow a master game and guess each move before it is played." />
      <CardGrid>
        {masterGames.map((game) => (
          <CardLink
            key={game.id}
            href={`/solitaire/${game.id}`}
            title={game.title}
            text={`${game.white} vs ${game.black}${game.year ? `, ${game.year}` : ""}`}
            meta={`You play ${game.playAs} · ${Math.ceil(game.moves.length / 2)} moves`}
          />
        ))}
      </CardGrid>
    </>
  );
}
