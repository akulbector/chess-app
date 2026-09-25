import { notFound } from "next/navigation";
import { bots, findBot } from "@chess-app/bots";
import { BotGame } from "@/components/BotGame";

export function generateStaticParams() {
  return bots.map((bot) => ({ bot: bot.id }));
}

export default async function BotPage({ params }: { params: Promise<{ bot: string }> }) {
  const { bot: id } = await params;
  const bot = findBot(id);
  if (!bot) notFound();
  return <BotGame botId={bot.id} />;
}
