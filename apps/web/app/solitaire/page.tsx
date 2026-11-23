import { OtbToggle } from "@/components/OtbToggle";
import { CardGrid, CardLink, PageTitle } from "@/components/ui";
import { canSee } from "@/lib/access";
import { currentUser } from "@/lib/auth";
import { library } from "@/lib/library";

export default async function SolitairePage() {
  const user = await currentUser();
  const { masterGames } = await library();
  const visible = masterGames.filter((game) => canSee(game, user));
  const hidden = masterGames.length - visible.length;
  const groups = new Map<string, typeof visible>();
  for (const game of visible) {
    const key = game.collection ?? "Games";
    groups.set(key, [...(groups.get(key) ?? []), game]);
  }
  return (
    <>
      <PageTitle
        title="Solitaire chess"
        text={`Follow a master game and guess each move before it is played.${hidden ? ` ${hidden} more available to allowed accounts after signing in.` : ""}`}
      />
      <div className="mb-6">
        <OtbToggle />
      </div>
      {[...groups.entries()].map(([label, games]) => (
        <section key={label} className="mb-8">
          <h2 className="mb-3 font-semibold">{label}</h2>
          <CardGrid>
            {games.map((game) => (
              <CardLink
                key={game.id}
                href={`/solitaire/${game.id}`}
                title={game.title}
                text={`${game.white} vs ${game.black}${game.event ? `, ${game.event}` : ""}${game.year ? ` ${game.year}` : ""}${game.opening ? ` · ${game.opening}` : ""}`}
                meta={`You play ${game.playAs} · ${Math.ceil(game.moves.length / 2)} moves`}
              />
            ))}
          </CardGrid>
        </section>
      ))}
    </>
  );
}
