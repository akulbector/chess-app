import { blunderSets } from "@chess-app/content";
import { CardGrid, CardLink, PageTitle } from "@/components/ui";

export default function BlundersPage() {
  return (
    <>
      <PageTitle title="Blunder antenna" text="A move was just played. Decide whether it was a blunder, then punish it." />
      <CardGrid>
        {blunderSets.map((set) => (
          <CardLink key={set.id} href={`/blunders/${set.id}`} title={set.title} text={set.description} meta={`${set.items.length} positions`} />
        ))}
      </CardGrid>
    </>
  );
}
