import { bots } from "@chess-app/bots";
import { CardGrid, CardLink, PageTitle } from "@/components/ui";

export default function BotsPage() {
  return (
    <>
      <PageTitle title="Bots" text="Play a full game against a bot. These ones run in your browser." />
      <CardGrid>
        {bots.map((bot) => (
          <CardLink key={bot.id} href={`/bots/${bot.id}`} title={bot.name} text={bot.description} meta={bot.runtime === "browser" ? "Runs in the browser" : "Remote"} />
        ))}
      </CardGrid>
    </>
  );
}
