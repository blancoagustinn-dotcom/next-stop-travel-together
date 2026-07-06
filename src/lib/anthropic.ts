import Anthropic from "@anthropic-ai/sdk";
import type { Recommendation, ReportStats } from "./types";
import { formatMonth } from "./constants";

// ==========================================================================
// Genera la narrativa del informe mensual.
// El PRD pide que los NÚMEROS se calculen en el backend (analysis.ts) y que
// el LLM sólo redacte el análisis cualitativo con esos datos ya agregados.
// Si no hay ANTHROPIC_API_KEY, devolvemos un informe de reserva determinístico
// para que la app funcione igual (útil para la demo).
// ==========================================================================

export interface NarrativeResult {
  summary: string;
  recommendations: Recommendation[];
  usedLLM: boolean;
}

function pct(n: number): string {
  return `${(n * 100).toFixed(1)}%`;
}

export async function generateNarrative(
  stats: ReportStats,
): Promise<NarrativeResult> {
  const apiKey = process.env.ANTHROPIC_API_KEY;

  if (!apiKey) {
    return fallbackNarrative(stats);
  }

  try {
    const client = new Anthropic({ apiKey });
    const model = process.env.ANTHROPIC_MODEL || "claude-sonnet-5";

    const prompt = buildPrompt(stats);
    const msg = await client.messages.create({
      model,
      max_tokens: 1500,
      system:
        "Sos un analista de redes sociales de una agencia de viajes boutique " +
        "(Next Stop Travel Together). Escribís en español rioplatense, claro y " +
        "accionable. Trabajás SOLO con los datos ya calculados que te paso; no " +
        "inventes números nuevos. Devolvés únicamente JSON válido.",
      messages: [{ role: "user", content: prompt }],
    });

    const text = msg.content
      .filter((b): b is Anthropic.TextBlock => b.type === "text")
      .map((b) => b.text)
      .join("\n");

    const parsed = extractJSON(text);
    if (parsed && parsed.summary && Array.isArray(parsed.recommendations)) {
      return {
        summary: String(parsed.summary),
        recommendations: parsed.recommendations
          .slice(0, 6)
          .map((r: any) => ({
            title: String(r.title ?? "Recomendación"),
            detail: String(r.detail ?? ""),
          })),
        usedLLM: true,
      };
    }
    return fallbackNarrative(stats);
  } catch (err) {
    console.error("Anthropic falló, uso fallback:", err);
    return fallbackNarrative(stats);
  }
}

function buildPrompt(stats: ReportStats): string {
  return [
    `Analizá el desempeño de ${formatMonth(stats.month)} para nuestras redes.`,
    "",
    "DATOS YA CALCULADOS (no recalcules, sólo interpretá):",
    "```json",
    JSON.stringify(stats, null, 2),
    "```",
    "",
    "Devolvé EXCLUSIVAMENTE un JSON con esta forma:",
    "{",
    '  "summary": "2-4 párrafos interpretando el mes: qué categorías y días',
    '   funcionaron mejor, qué piezas destacaron y por qué (hipótesis).",',
    '  "recommendations": [',
    '    { "title": "Recomendación corta", "detail": "Acción concreta para',
    '      el mes que viene, basada en los datos." }',
    "  ]",
    "}",
    "",
    "Dame entre 3 y 5 recomendaciones concretas y accionables (ej: 'los Debate",
    "tienen 2x más interacción, priorizar 2 por semana en vez de 1').",
  ].join("\n");
}

function extractJSON(text: string): any | null {
  // Saca fences ```json ... ``` si los hay.
  const fence = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const candidate = fence ? fence[1] : text;
  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");
  if (start === -1 || end === -1) return null;
  try {
    return JSON.parse(candidate.slice(start, end + 1));
  } catch {
    return null;
  }
}

// --- Informe de reserva (sin IA) -----------------------------------------
function fallbackNarrative(stats: ReportStats): NarrativeResult {
  const bestCat = stats.categoryRanking[0];
  const bestDay = stats.weekdayRanking[0];
  const top = stats.bestPieces[0];

  const parts: string[] = [];
  parts.push(
    `En ${formatMonth(stats.month)} se registraron ${stats.totalReach.toLocaleString(
      "es-AR",
    )} de alcance total y ${stats.totalInteractions.toLocaleString(
      "es-AR",
    )} interacciones, con una tasa de interacción promedio de ${pct(
      stats.avgEngagementRate,
    )}. Se sumaron ${stats.totalFollowersGained.toLocaleString(
      "es-AR",
    )} seguidores en el período.`,
  );
  if (bestCat) {
    parts.push(
      `La categoría con mejor desempeño fue "${bestCat.category}" (tasa de ${pct(
        bestCat.avgEngagementRate,
      )} sobre ${bestCat.pieces} pieza/s).`,
    );
  }
  if (bestDay) {
    parts.push(
      `El mejor día para publicar fue ${bestDay.day}, con una tasa promedio de ${pct(
        bestDay.avgEngagementRate,
      )}.`,
    );
  }
  if (top) {
    parts.push(
      `La pieza destacada fue "${top.title}" (${top.category}), con ${pct(
        top.engagementRate,
      )} de interacción.`,
    );
  }

  const recommendations: Recommendation[] = [];
  if (bestCat) {
    recommendations.push({
      title: `Priorizar contenido de "${bestCat.category}"`,
      detail: `Es la categoría con mejor tasa de interacción (${pct(
        bestCat.avgEngagementRate,
      )}). Aumentá su frecuencia el mes que viene.`,
    });
  }
  if (bestDay) {
    recommendations.push({
      title: `Publicar más los ${bestDay.day}`,
      detail: `Fue el día con mejor desempeño promedio (${pct(
        bestDay.avgEngagementRate,
      )}). Concentrá ahí las piezas más importantes.`,
    });
  }
  const worst = stats.worstPieces[0];
  if (worst) {
    recommendations.push({
      title: `Revisar el formato de "${worst.category}"`,
      detail: `La pieza "${worst.title}" tuvo la tasa más baja (${pct(
        worst.engagementRate,
      )}). Probá otro hook o CTA para ese tipo de contenido.`,
    });
  }
  recommendations.push({
    title: "Definir baseline del mes",
    detail: `Usá ${pct(
      stats.avgEngagementRate,
    )} como tasa de referencia y compará el mes que viene para medir mejora.`,
  });

  return {
    summary: parts.join(" "),
    recommendations,
    usedLLM: false,
  };
}
