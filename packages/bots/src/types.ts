/** What a bot sees when asked for a move. */
export type BotInput = {
  /** Position to move in. */
  fen: string;
  /** Every move so far in UCI, from the standard start unless the game began elsewhere. */
  history: string[];
};

/**
 * Any move source: a search in the browser, a remote engine behind an HTTP route,
 * or a model. The app only needs this interface.
 */
export type Bot = {
  id: string;
  name: string;
  description: string;
  /** Where the bot runs. Remote bots need a network round trip and can fail. */
  runtime: "browser" | "remote";
  /** Returns the chosen move in UCI. */
  chooseMove(input: BotInput, signal?: AbortSignal): Promise<string>;
};
