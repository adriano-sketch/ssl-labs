"use client";

import { FormEvent, useEffect, useRef, useState } from "react";

type Endpoint = {
  ipAddress: string;
  grade?: string;
  gradeTrustIgnored?: string;
  hasWarnings?: boolean;
  isExceptional?: boolean;
  progress?: number;
  statusMessage?: string;
};

type AnalyzeResponse = {
  host: string;
  status: string;
  endpoints?: Endpoint[];
};

const POLL_INTERVAL_MS = 10000;

const gradeStyles: Record<
  string,
  { badge: string; text: string; ring: string }
> = {
  "A+": { badge: "bg-emerald-500/15", text: "text-emerald-300", ring: "ring-emerald-500/30" },
  A: { badge: "bg-emerald-500/15", text: "text-emerald-300", ring: "ring-emerald-500/30" },
  "A-": { badge: "bg-emerald-500/15", text: "text-emerald-300", ring: "ring-emerald-500/30" },
  B: { badge: "bg-yellow-500/15", text: "text-yellow-300", ring: "ring-yellow-500/30" },
  C: { badge: "bg-orange-500/15", text: "text-orange-300", ring: "ring-orange-500/30" },
  D: { badge: "bg-orange-500/15", text: "text-orange-300", ring: "ring-orange-500/30" },
  E: { badge: "bg-orange-500/15", text: "text-orange-300", ring: "ring-orange-500/30" },
  F: { badge: "bg-red-500/15", text: "text-red-300", ring: "ring-red-500/30" },
};

const fallbackGradeStyle = {
  badge: "bg-slate-500/15",
  text: "text-slate-300",
  ring: "ring-slate-500/30",
};

const normalizeHost = (value: string) => {
  const trimmed = value.trim();
  if (!trimmed) {
    return "";
  }

  try {
    const url = trimmed.includes("://") ? new URL(trimmed) : new URL(`https://${trimmed}`);
    return url.hostname;
  } catch {
    return trimmed.replace(/^https?:\/\//i, "").split("/")[0];
  }
};

const getProgress = (endpoints?: Endpoint[]) => {
  if (!endpoints || endpoints.length === 0) {
    return null;
  }
  const values = endpoints
    .map((endpoint) => endpoint.progress)
    .filter((value): value is number => typeof value === "number");
  if (values.length === 0) {
    return null;
  }
  return Math.min(100, Math.max(...values));
};

export default function Home() {
  const [hostInput, setHostInput] = useState("");
  const [analysis, setAnalysis] = useState<AnalyzeResponse | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [statusMessage, setStatusMessage] = useState("Pronto para analisar.");
  const [error, setError] = useState<string | null>(null);
  const pollRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (pollRef.current) {
        clearTimeout(pollRef.current);
      }
    };
  }, []);

  const pollStatus = async (host: string) => {
    try {
      const response = await fetch(`/api/ssl-labs?host=${encodeURIComponent(host)}`, {
        cache: "no-store",
      });
      const data = (await response.json()) as AnalyzeResponse & { error?: string };

      if (!response.ok) {
        throw new Error(data?.error ?? "Não foi possível consultar a API.");
      }

      setAnalysis(data);
      const currentProgress = getProgress(data.endpoints);
      if (currentProgress !== null) {
        setProgress(currentProgress);
      }

      if (data.status === "READY") {
        setStatusMessage("Análise concluída.");
        setProgress(100);
        setLoading(false);
        return;
      }

      if (data.status === "ERROR") {
        throw new Error("A API retornou erro durante a análise.");
      }

      if (data.status !== "IN_PROGRESS" && data.status !== "DNS") {
        throw new Error(`Status inesperado: ${data.status || "desconhecido"}.`);
      }

      setStatusMessage(
        data.status === "DNS"
          ? "Resolvendo DNS. Isso pode levar 60-90 segundos."
          : "Análise em andamento. Isso pode levar 60-90 segundos.",
      );
      pollRef.current = setTimeout(() => pollStatus(host), POLL_INTERVAL_MS);
    } catch (err) {
      setLoading(false);
      setError(err instanceof Error ? err.message : "Erro desconhecido.");
      setStatusMessage("Falha ao analisar o domínio.");
    }
  };

  const handleAnalyze = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pollRef.current) {
      clearTimeout(pollRef.current);
    }

    const host = normalizeHost(hostInput);
    if (!host) {
      setError("Informe um domínio válido.");
      return;
    }

    setError(null);
    setAnalysis(null);
    setProgress(null);
    setLoading(true);
    setStatusMessage("Iniciando nova análise...");

    await pollStatus(host);
  };

  const reportHost = analysis?.host ?? normalizeHost(hostInput);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <main className="mx-auto flex w-full max-w-5xl flex-col gap-10 px-6 py-16">
        <section className="flex flex-col gap-4">
          <p className="text-sm uppercase tracking-[0.25em] text-slate-500">
            SSL Labs Analyzer
          </p>
          <h1 className="text-3xl font-semibold text-slate-50 sm:text-4xl">
            Avalie a segurança SSL do seu domínio.
          </h1>
          <p className="max-w-2xl text-base text-slate-400">
            Faça uma análise completa de certificados SSL usando a API do SSL Labs.
            O processo pode demorar alguns minutos; acompanhe o progresso em tempo real.
          </p>
        </section>

        <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 shadow-xl shadow-black/20">
          <form onSubmit={handleAnalyze} className="flex flex-col gap-4 sm:flex-row">
            <input
              type="url"
              placeholder="https://seu-dominio.com"
              value={hostInput}
              onChange={(event) => setHostInput(event.target.value)}
              className="flex-1 rounded-xl border border-slate-800 bg-slate-950/40 px-4 py-3 text-sm text-slate-100 placeholder:text-slate-600 focus:border-cyan-400 focus:outline-none focus:ring-2 focus:ring-cyan-400/20"
              disabled={loading}
              required
            />
            <button
              type="submit"
              disabled={loading}
              className="rounded-xl bg-cyan-500 px-6 py-3 text-sm font-semibold text-slate-950 transition hover:bg-cyan-400 disabled:cursor-not-allowed disabled:bg-slate-700 disabled:text-slate-300"
            >
              {loading ? "Analisando..." : "Analisar"}
            </button>
          </form>

          <div className="mt-6 flex flex-col gap-3 text-sm text-slate-400">
            <div className="flex items-center gap-3">
              <span
                className={`h-2 w-2 rounded-full ${loading ? "bg-cyan-400" : "bg-slate-600"}`}
              />
              <span>{statusMessage}</span>
            </div>

            {loading && (
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between text-xs uppercase tracking-[0.2em] text-slate-500">
                  <span>Progresso</span>
                  <span>{progress ?? 0}%</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full rounded-full bg-cyan-400 transition-all"
                    style={{ width: `${progress ?? 0}%` }}
                  />
                </div>
              </div>
            )}

            {error && (
              <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
                {error}
              </div>
            )}
          </div>
        </section>

        {analysis && (
          <section className="flex flex-col gap-6 rounded-2xl border border-slate-800 bg-slate-900/40 p-6">
            <header className="flex flex-col gap-2">
              <div className="flex flex-wrap items-center gap-3">
                <h2 className="text-xl font-semibold text-slate-50">{analysis.host}</h2>
                <span className="rounded-full border border-slate-700 px-3 py-1 text-xs uppercase tracking-[0.2em] text-slate-400">
                  {analysis.status}
                </span>
              </div>
              {reportHost && (
                <a
                  className="text-sm text-cyan-300 underline-offset-4 hover:text-cyan-200 hover:underline"
                  href={`https://www.ssllabs.com/ssltest/analyze.html?d=${encodeURIComponent(reportHost)}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  Ver relatório completo no SSL Labs
                </a>
              )}
            </header>

            <div className="grid gap-4">
              {(analysis.endpoints ?? []).map((endpoint) => {
                const grade = endpoint.grade?.toUpperCase();
                const style = grade ? gradeStyles[grade] ?? fallbackGradeStyle : fallbackGradeStyle;
                return (
                  <div
                    key={endpoint.ipAddress}
                    className="flex flex-col gap-3 rounded-xl border border-slate-800 bg-slate-950/40 p-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex flex-col gap-1">
                      <span className="text-xs uppercase tracking-[0.2em] text-slate-500">
                        Endpoint
                      </span>
                      <span className="text-base font-semibold text-slate-100">
                        {endpoint.ipAddress}
                      </span>
                      <span className="text-xs text-slate-500">
                        {endpoint.statusMessage ?? "Status indisponível"}
                        {endpoint.hasWarnings ? " • Warnings detectados" : ""}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                      <span
                        className={`rounded-full px-3 py-1 text-sm font-semibold uppercase ring-1 ${style.badge} ${style.text} ${style.ring}`}
                      >
                        {grade ?? "N/A"}
                      </span>
                      {endpoint.gradeTrustIgnored && (
                        <span className="rounded-full border border-slate-700 px-3 py-1 text-xs text-slate-400">
                          Ignorando trust: {endpoint.gradeTrustIgnored}
                        </span>
                      )}
                      {endpoint.isExceptional && (
                        <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs text-emerald-200">
                          Exceptional
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
              {(analysis.endpoints ?? []).length === 0 && (
                <p className="text-sm text-slate-400">
                  Nenhum endpoint retornado pela API até o momento.
                </p>
              )}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
