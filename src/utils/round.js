// ⚖️ Amounts have at most 2 decimals, but computers add 0.1 + 0.2 to 0.30000000000000004.
// Every total goes through here, so that "settled" is really 0. (|| 0 turns -0 into 0)
export const round2 = (n) => Math.round(n * 100) / 100 || 0;
