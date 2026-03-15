import type { Database } from "@/lib/database.types";

type Team = Database["public"]["Tables"]["teams"]["Row"];

/**
 * Get the draft_position (1-indexed) for a given pick number in snake order.
 * Round 1: 1,2,3,...,N; Round 2: N,...,3,2,1; etc.
 */
export function getPickerForPick(pickNumber: number, numPlayers: number): number {
  const roundNum = Math.floor((pickNumber - 1) / numPlayers); // 0-indexed round
  const posInRound = ((pickNumber - 1) % numPlayers) + 1; // 1-indexed position

  if (roundNum % 2 === 0) {
    return posInRound;
  } else {
    return numPlayers - posInRound + 1;
  }
}

/**
 * Auto-pick: select the highest seed (lowest seed number) available.
 * Ties broken randomly.
 */
export function getAutoPick(availableTeams: Team[]): Team | null {
  if (availableTeams.length === 0) return null;

  const sorted = [...availableTeams].sort((a, b) => {
    if (a.seed !== b.seed) return a.seed - b.seed;
    return Math.random() - 0.5;
  });

  return sorted[0];
}

/**
 * Generate the full snake draft order for display.
 * Returns an array of { pickNumber, round, draftPosition } objects.
 */
export function generateDraftOrder(
  totalPicks: number,
  numPlayers: number
): { pickNumber: number; round: number; draftPosition: number }[] {
  const order = [];
  for (let pick = 1; pick <= totalPicks; pick++) {
    order.push({
      pickNumber: pick,
      round: Math.floor((pick - 1) / numPlayers) + 1,
      draftPosition: getPickerForPick(pick, numPlayers),
    });
  }
  return order;
}
