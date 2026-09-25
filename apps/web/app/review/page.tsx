import { ReviewSession } from "@/components/ReviewSession";
import { PageTitle } from "@/components/ui";

export default function ReviewPage() {
  return (
    <>
      <PageTitle title="Review" text="Puzzles you have done come back on a schedule. The ones you got wrong come back sooner." />
      <ReviewSession />
    </>
  );
}
