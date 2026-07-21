export interface DailyPoolScore {
  id: number;
  score: number;
}

export function percentileAgainstDailyPeers(
  resultId: number,
  score: number,
  pool: readonly DailyPoolScore[],
) {
  const peers = pool.filter((result) => result.id !== resultId);
  if (peers.length === 0) {
    return { percentile: null, comparisonCount: 0 };
  }

  const lowerScores = peers.filter((result) => result.score < score).length;
  return {
    percentile: Math.round((lowerScores / peers.length) * 100),
    comparisonCount: peers.length,
  };
}

export function countdownParts(remainingMilliseconds: number) {
  const totalSeconds = Math.max(0, Math.ceil(remainingMilliseconds / 1000));
  return {
    hours: Math.floor(totalSeconds / 3600),
    minutes: Math.floor((totalSeconds % 3600) / 60),
    seconds: totalSeconds % 60,
    totalSeconds,
  };
}
