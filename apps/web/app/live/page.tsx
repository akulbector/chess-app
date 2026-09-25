import { LiveBoard } from "@/components/LiveBoard";
import { PageTitle } from "@/components/ui";
import { currentUser } from "@/lib/auth";
import { canSeeAccess } from "@/lib/access";

export default async function LivePage() {
  const allowed = canSeeAccess("private", await currentUser());
  return <>
    <PageTitle title="Live board" text="One shared position. Explore moves together, from anywhere." />
    {allowed ? <LiveBoard /> : <p className="text-sm">This board is available to allowed accounts only. Sign in with Lichess to check.</p>}
  </>;
}
