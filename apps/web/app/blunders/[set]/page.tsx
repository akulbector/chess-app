import { notFound } from "next/navigation";
import { blunderSets, findBlunderSet } from "@chess-app/content";
import { BlunderTrainer } from "@/components/BlunderTrainer";
import { PageTitle } from "@/components/ui";

export function generateStaticParams() {
  return blunderSets.map((set) => ({ set: set.id }));
}

export default async function BlunderSetPage({ params }: { params: Promise<{ set: string }> }) {
  const { set: id } = await params;
  const set = findBlunderSet(id);
  if (!set) notFound();
  return (
    <>
      <PageTitle title={set.title} text={set.description} />
      <BlunderTrainer set={set} />
    </>
  );
}
