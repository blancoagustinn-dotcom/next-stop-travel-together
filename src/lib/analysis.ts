import type { Metric, Reel, ReportStats } from "./types";

// ==========================================================================
// Cálculos determinísticos de métricas.
// IMPORTANTE (según el PRD): los números se calculan acá, en el backend.
// El LLM sólo redacta la narrativa a partir de estos datos ya agregados.
// ==========================================================================

function rate(interactions: number, reach: number): number {
  if (!reach) return 0;
  return interactions / reach;
}

// Agrupa las métricas por pieza sumando plataformas (IG + TikTok).
interface PieceAgg {
  reel: Reel;
  reach: number;
  interactions: number;
  followers: number;
}

export function computeStats(
  month: string,
  reels: Reel[],
  metrics: Metric[],
): ReportStats {
  const reelById = new Map<string, Reel>(reels.map((r) => [r.id, r]));
  const byReel = new Map<string, PieceAgg>();

  let matchedRows = 0;
  const totalRows = metrics.length;

  for (const m of metrics) {
    if (m.reel_id && reelById.has(m.reel_id)) {
      matchedRows++;
      const reel = reelById.get(m.reel_id)!;
      const agg = byReel.get(m.reel_id) ?? {
        reel,
        reach: 0,
        interactions: 0,
        followers: 0,
      };
      agg.reach += m.reach;
      agg.interactions += m.interactions;
      agg.followers += m.followers_gained;
      byReel.set(m.reel_id, agg);
    }
  }

  const pieces = [...byReel.values()];

  const totalReach = metrics.reduce((s, m) => s + m.reach, 0);
  const totalInteractions = metrics.reduce((s, m) => s + m.interactions, 0);
  const totalFollowersGained = metrics.reduce(
    (s, m) => s + m.followers_gained,
    0,
  );

  // --- Ranking por categoría ---
  const catMap = new Map<
    string,
    { pieces: number; reach: number; interactions: number }
  >();
  for (const p of pieces) {
    const c = p.reel.category;
    const cur = catMap.get(c) ?? { pieces: 0, reach: 0, interactions: 0 };
    cur.pieces++;
    cur.reach += p.reach;
    cur.interactions += p.interactions;
    catMap.set(c, cur);
  }
  const categoryRanking = [...catMap.entries()]
    .map(([category, v]) => ({
      category,
      pieces: v.pieces,
      avgReach: Math.round(v.reach / v.pieces),
      avgInteractions: Math.round(v.interactions / v.pieces),
      avgEngagementRate: rate(v.interactions, v.reach),
    }))
    .sort((a, b) => b.avgEngagementRate - a.avgEngagementRate);

  // --- Ranking por día de la semana ---
  const dayMap = new Map<
    string,
    { pieces: number; reach: number; interactions: number }
  >();
  for (const p of pieces) {
    const d = p.reel.day || "Sin día";
    const cur = dayMap.get(d) ?? { pieces: 0, reach: 0, interactions: 0 };
    cur.pieces++;
    cur.reach += p.reach;
    cur.interactions += p.interactions;
    dayMap.set(d, cur);
  }
  const weekdayRanking = [...dayMap.entries()]
    .map(([day, v]) => ({
      day,
      pieces: v.pieces,
      avgReach: Math.round(v.reach / v.pieces),
      avgEngagementRate: rate(v.interactions, v.reach),
    }))
    .sort((a, b) => b.avgEngagementRate - a.avgEngagementRate);

  // --- Mejores y peores piezas (por tasa de interacción) ---
  const ranked = pieces
    .map((p) => ({
      title: p.reel.title,
      category: p.reel.category as string,
      reach: p.reach,
      engagementRate: rate(p.interactions, p.reach),
    }))
    .sort((a, b) => b.engagementRate - a.engagementRate);

  const bestPieces = ranked.slice(0, 3);
  const worstPieces = ranked.slice(-3).reverse();

  return {
    month,
    totalReach,
    totalInteractions,
    totalFollowersGained,
    avgEngagementRate: rate(totalInteractions, totalReach),
    matchedRows,
    totalRows,
    matchRate: totalRows ? matchedRows / totalRows : 0,
    categoryRanking,
    weekdayRanking,
    bestPieces,
    worstPieces,
  };
}
