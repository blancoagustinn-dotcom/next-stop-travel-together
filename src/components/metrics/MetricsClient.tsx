"use client";

import { useEffect, useState } from "react";
import type { Metric, MonthlyReport, ReportStats } from "@/lib/types";
import { formatMonth } from "@/lib/constants";

function nf(n: number) {
  return n.toLocaleString("es-AR");
}
function pct(n: number) {
  return `${(n * 100).toFixed(1)}%`;
}

export default function MetricsClient({
  initialMonth,
  initialMonths,
}: {
  initialMonth: string;
  initialMonths: string[];
}) {
  const [month, setMonth] = useState(initialMonth);
  const months = initialMonths.includes(initialMonth)
    ? initialMonths
    : [initialMonth, ...initialMonths];

  const [metrics, setMetrics] = useState<Metric[]>([]);
  const [report, setReport] = useState<MonthlyReport | null>(null);
  const [prevReport, setPrevReport] = useState<MonthlyReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  // import
  const [platform, setPlatform] = useState<"ig" | "tiktok">("ig");
  const [file, setFile] = useState<File | null>(null);
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState<any>(null);

  async function loadAll(m: string) {
    setLoading(true);
    setMsg(null);
    const [mRes, rRes] = await Promise.all([
      fetch(`/api/metrics?month=${m}`),
      fetch(`/api/report?month=${m}`),
    ]);
    const mJson = await mRes.json();
    const rJson = await rRes.json();
    setMetrics(mRes.ok ? mJson.metrics : []);
    setReport(rRes.ok ? rJson.report : null);

    // mes anterior (para comparación)
    const prev = previousMonth(m);
    const pRes = await fetch(`/api/report?month=${prev}`);
    const pJson = await pRes.json();
    setPrevReport(pRes.ok ? pJson.report : null);

    setLoading(false);
  }

  useEffect(() => {
    loadAll(month);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [month]);

  async function doImport() {
    if (!file) {
      setMsg("Elegí un archivo CSV o XLSX primero.");
      return;
    }
    setImporting(true);
    setMsg(null);
    setImportResult(null);
    const fd = new FormData();
    fd.append("file", file);
    fd.append("platform", platform);
    fd.append("month", month);
    const res = await fetch("/api/metrics/import", {
      method: "POST",
      body: fd,
    });
    const json = await res.json();
    setImporting(false);
    if (!res.ok) {
      setMsg(json.error || "Error al importar.");
      return;
    }
    setImportResult(json);
    setFile(null);
    loadAll(month);
  }

  async function generate() {
    setGenerating(true);
    setMsg(null);
    const res = await fetch("/api/report", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ month }),
    });
    const json = await res.json();
    setGenerating(false);
    if (!res.ok) {
      setMsg(json.error || "No se pudo generar el informe.");
      return;
    }
    setReport(json.report);
    setMsg(
      json.usedLLM
        ? "Informe generado con Claude."
        : "Informe generado (sin API key de Anthropic: se usó el análisis de reserva).",
    );
  }

  const igCount = metrics.filter((m) => m.platform === "ig").length;
  const ttCount = metrics.filter((m) => m.platform === "tiktok").length;

  return (
    <div>
      <div className="no-print mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">Análisis de métricas</h1>
          <p className="text-sm text-gray-500">
            Subí los exports de Meta / TikTok y generá el informe del mes.
          </p>
        </div>
        <select
          value={month}
          onChange={(e) => setMonth(e.target.value)}
          className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
        >
          {months.map((m) => (
            <option key={m} value={m}>
              {formatMonth(m)}
            </option>
          ))}
        </select>
      </div>

      {/* Importador */}
      <div className="no-print mb-6 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
        <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-gray-500">
          1 · Cargar métricas de {formatMonth(month)}
        </h2>
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-gray-600">
              Plataforma
            </label>
            <select
              value={platform}
              onChange={(e) => setPlatform(e.target.value as any)}
              className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
            >
              <option value="ig">Instagram (Meta Business Suite)</option>
              <option value="tiktok">TikTok</option>
            </select>
          </div>
          <div className="flex-1">
            <label className="mb-1 block text-xs font-medium text-gray-600">
              Archivo CSV / XLSX
            </label>
            <input
              type="file"
              accept=".csv,.xlsx,.xls,.tsv"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className="block w-full text-sm text-gray-600 file:mr-3 file:rounded-lg file:border-0 file:bg-brand-50 file:px-3 file:py-2 file:text-sm file:font-medium file:text-brand-700 hover:file:bg-brand-100"
            />
          </div>
          <button
            onClick={doImport}
            disabled={importing}
            className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
          >
            {importing ? "Importando…" : "Importar"}
          </button>
        </div>

        {importResult && (
          <div className="mt-3 rounded-lg bg-green-50 px-3 py-2 text-sm text-green-800">
            Importadas {importResult.total} filas · {importResult.matched}{" "}
            matcheadas con piezas ({pct(importResult.matchRate)}) ·{" "}
            {importResult.unmatched} sin match.
          </div>
        )}

        <p className="mt-3 text-xs text-gray-500">
          Cargadas actualmente: <b>{igCount}</b> filas de Instagram y{" "}
          <b>{ttCount}</b> de TikTok para este mes. Reimportar reemplaza las
          filas de esa plataforma.
        </p>
      </div>

      {/* Generar informe */}
      <div className="no-print mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
        <div>
          <h2 className="text-sm font-bold uppercase tracking-wide text-gray-500">
            2 · Informe del mes
          </h2>
          <p className="text-sm text-gray-500">
            Calcula los números en el servidor y redacta el análisis con Claude.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {report && (
            <button
              onClick={() => window.print()}
              className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100"
            >
              Exportar PDF
            </button>
          )}
          <button
            onClick={generate}
            disabled={generating || metrics.length === 0}
            className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
            title={metrics.length === 0 ? "Cargá métricas primero" : ""}
          >
            {generating
              ? "Generando…"
              : report
                ? "Regenerar informe"
                : "Generar informe"}
          </button>
        </div>
      </div>

      {msg && (
        <div className="no-print mb-4 rounded-lg bg-blue-50 px-3 py-2 text-sm text-blue-800">
          {msg}
        </div>
      )}

      {loading ? (
        <p className="py-12 text-center text-sm text-gray-400">Cargando…</p>
      ) : report ? (
        <ReportView report={report} prevReport={prevReport} />
      ) : (
        <div className="rounded-2xl border border-dashed border-gray-300 py-12 text-center text-sm text-gray-500">
          Todavía no hay informe para {formatMonth(month)}. Cargá las métricas y
          apretá “Generar informe”.
        </div>
      )}
    </div>
  );
}

function previousMonth(month: string): string {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(y, m - 2, 1); // m es 1-based, -2 = mes anterior
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function ReportView({
  report,
  prevReport,
}: {
  report: MonthlyReport;
  prevReport: MonthlyReport | null;
}) {
  const s = report.stats as ReportStats | null;

  return (
    <article className="print-container rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
      <header className="mb-4 border-b border-gray-100 pb-4">
        <h2 className="text-2xl font-bold">
          Informe de {formatMonth(report.month)}
        </h2>
        <p className="mt-1 text-xs text-gray-400">
          Generado el{" "}
          {new Date(report.generated_at).toLocaleString("es-AR")}
          {report.generated_by ? ` por ${report.generated_by}` : ""}
        </p>
      </header>

      {/* Totales */}
      {s && (
        <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Metric label="Alcance total" value={nf(s.totalReach)} />
          <Metric label="Interacciones" value={nf(s.totalInteractions)} />
          <Metric label="Tasa de interacción" value={pct(s.avgEngagementRate)} />
          <Metric
            label="Seguidores ganados"
            value={`+${nf(s.totalFollowersGained)}`}
          />
        </div>
      )}

      {/* Comparación mes a mes */}
      {s && prevReport?.stats && (
        <Comparison current={s} prev={prevReport.stats as ReportStats} />
      )}

      {/* Resumen narrativo */}
      <section className="mb-6">
        <h3 className="mb-2 text-sm font-bold uppercase tracking-wide text-gray-500">
          Resumen
        </h3>
        <p className="whitespace-pre-wrap text-sm leading-relaxed text-gray-800">
          {report.summary}
        </p>
      </section>

      {/* Recomendaciones */}
      {report.recommendations && report.recommendations.length > 0 && (
        <section className="mb-6">
          <h3 className="mb-2 text-sm font-bold uppercase tracking-wide text-gray-500">
            Recomendaciones para el mes que viene
          </h3>
          <ul className="space-y-2">
            {report.recommendations.map((r, i) => (
              <li
                key={i}
                className="rounded-lg border border-gray-100 bg-gray-50 p-3"
              >
                <div className="text-sm font-semibold text-gray-900">
                  {i + 1}. {r.title}
                </div>
                <div className="text-sm text-gray-600">{r.detail}</div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Rankings */}
      {s && (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
          <RankTable
            title="Ranking por categoría"
            head={["Categoría", "Piezas", "Tasa"]}
            rows={s.categoryRanking.map((c) => [
              c.category,
              String(c.pieces),
              pct(c.avgEngagementRate),
            ])}
          />
          <RankTable
            title="Ranking por día"
            head={["Día", "Piezas", "Tasa"]}
            rows={s.weekdayRanking.map((d) => [
              d.day,
              String(d.pieces),
              pct(d.avgEngagementRate),
            ])}
          />
          <RankTable
            title="Mejores piezas"
            head={["Título", "Categoría", "Tasa"]}
            rows={s.bestPieces.map((p) => [
              p.title,
              p.category,
              pct(p.engagementRate),
            ])}
          />
          <RankTable
            title="A mejorar"
            head={["Título", "Categoría", "Tasa"]}
            rows={s.worstPieces.map((p) => [
              p.title,
              p.category,
              pct(p.engagementRate),
            ])}
          />
        </div>
      )}

      {s && (
        <p className="mt-6 text-xs text-gray-400">
          {s.matchedRows} de {s.totalRows} filas importadas se asociaron a
          piezas del planner ({pct(s.matchRate)}).
        </p>
      )}
    </article>
  );
}

function Comparison({
  current,
  prev,
}: {
  current: ReportStats;
  prev: ReportStats;
}) {
  const engDelta = current.avgEngagementRate - prev.avgEngagementRate;
  const folDelta = current.totalFollowersGained - prev.totalFollowersGained;
  const reachDelta = current.totalReach - prev.totalReach;

  return (
    <div className="mb-6 rounded-xl border border-gray-100 bg-blue-50/40 p-4">
      <h3 className="mb-2 text-sm font-bold uppercase tracking-wide text-gray-500">
        Comparación vs {formatMonth(prev.month)}
      </h3>
      <div className="grid grid-cols-3 gap-3 text-sm">
        <Delta label="Alcance" value={reachDelta} format={(n) => nf(n)} />
        <Delta
          label="Tasa de interacción"
          value={engDelta}
          format={(n) => `${(n * 100).toFixed(1)} pts`}
        />
        <Delta label="Seguidores" value={folDelta} format={(n) => nf(n)} />
      </div>
    </div>
  );
}

function Delta({
  label,
  value,
  format,
}: {
  label: string;
  value: number;
  format: (n: number) => string;
}) {
  const up = value >= 0;
  return (
    <div>
      <div className="text-xs text-gray-500">{label}</div>
      <div
        className={`text-sm font-semibold ${
          up ? "text-green-700" : "text-red-600"
        }`}
      >
        {up ? "▲" : "▼"} {up ? "+" : ""}
        {format(value)}
      </div>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-gray-200 bg-gray-50 p-4">
      <div className="text-xl font-bold text-gray-900">{value}</div>
      <div className="text-xs text-gray-500">{label}</div>
    </div>
  );
}

function RankTable({
  title,
  head,
  rows,
}: {
  title: string;
  head: string[];
  rows: string[][];
}) {
  return (
    <div>
      <h3 className="mb-2 text-sm font-bold uppercase tracking-wide text-gray-500">
        {title}
      </h3>
      <div className="overflow-hidden rounded-xl border border-gray-200">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-left text-xs text-gray-500">
            <tr>
              {head.map((h) => (
                <th key={h} className="px-3 py-2 font-medium">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td
                  colSpan={head.length}
                  className="px-3 py-3 text-center text-xs text-gray-400"
                >
                  Sin datos
                </td>
              </tr>
            ) : (
              rows.map((r, i) => (
                <tr key={i} className="border-t border-gray-100">
                  {r.map((c, j) => (
                    <td
                      key={j}
                      className={`px-3 py-2 ${
                        j === 0 ? "font-medium text-gray-800" : "text-gray-600"
                      }`}
                    >
                      {c}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
