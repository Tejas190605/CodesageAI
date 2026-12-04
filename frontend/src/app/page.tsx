'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { getDashboard } from '@/lib/api';
import { DashboardSummary } from '@/lib/types';
import { PageHeader } from '@/components/layout/PageHeader';
import { MetricCard } from '@/components/ui/MetricCard';
import { PullRequestRow } from '@/components/ui/PullRequestRow';
import { EmptyState, ErrorState, LoadingSkeleton } from '@/components/ui/States';
import { Card } from '@/components/ui/Card';
import { GitBranch, GitPullRequest, ShieldCheck, Star, Bot, ArrowRight, Server, Play, Search } from 'lucide-react';

interface SampleFinding {
  rule_id: string;
  severity: string;
  file: string;
  line: number;
  message: string;
  source: string;
}

interface DemoScenario {
  id: string;
  repo: string;
  category: string;
  language: string;
  file: string;
  title: string;
  code: string;
  fixed: string;
  analysis_mode: string;
  llm_generated: boolean;
  findings: SampleFinding[];
}

export default function DashboardPage() {
  const [data, setData] = useState<DashboardSummary | null>(null);
  const [scenarios, setScenarios] = useState<DemoScenario[]>([]);
  const [selectedId, setSelectedId] = useState<string>('CS-21');
  const [repoFilter, setRepoFilter] = useState<string>('ALL');
  const [catFilter, setCatFilter] = useState<string>('ALL');
  const [severityFilter, setSeverityFilter] = useState<'all' | 'high' | 'medium' | 'low'>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [customCode, setCustomCode] = useState<string>('');
  const [customFindings, setCustomFindings] = useState<SampleFinding[] | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  const apiBase = (process.env.NEXT_PUBLIC_API_BASE_URL || 'http://127.0.0.1:8000').replace(/\/+$/, '');

  useEffect(() => {
    let isMounted = true;
    getDashboard()
      .then((res) => {
        if (isMounted) {
          setData(res);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (isMounted) {
          setError(err.message || 'Failed to connect to CodeSage backend.');
          setLoading(false);
        }
      });

    const token = typeof window !== 'undefined' ? window.localStorage.getItem('codesage_demo_token') : null;
    if (token) {
      fetch(`${apiBase}/api/auth/demo/scenarios`, {
        headers: { Authorization: `Bearer ${token}` },
        credentials: 'include',
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((res) => {
          if (isMounted && res?.scenarios?.length) {
            setScenarios(res.scenarios);
            const first = res.scenarios.find((s: DemoScenario) => s.id === 'CS-21') || res.scenarios[0];
            setSelectedId(first.id);
            setCustomCode(first.code);
          }
        })
        .catch(() => {});
    }

    return () => {
      isMounted = false;
    };
  }, [reloadToken, apiBase]);

  const repos = useMemo(() => ['ALL', ...Array.from(new Set(scenarios.map((s) => s.repo)))], [scenarios]);
  const categories = useMemo(() => ['ALL', ...Array.from(new Set(scenarios.map((s) => s.category)))], [scenarios]);

  const filteredScenarios = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return scenarios.filter((s) => {
      if (repoFilter !== 'ALL' && s.repo !== repoFilter) return false;
      if (catFilter !== 'ALL' && s.category !== catFilter) return false;
      if (q && !s.title.toLowerCase().includes(q) && !s.file.toLowerCase().includes(q) && !s.id.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [scenarios, repoFilter, catFilter, searchQuery]);

  const activeScenario = useMemo(
    () => scenarios.find((s) => s.id === selectedId) || scenarios[0] || null,
    [scenarios, selectedId]
  );

  const handleSelectScenario = (sc: DemoScenario) => {
    setSelectedId(sc.id);
    setCustomCode(sc.code);
    setCustomFindings(null);
  };

  const handleAnalyzeCustomCode = async () => {
    if (!activeScenario) return;
    const token = typeof window !== 'undefined' ? window.localStorage.getItem('codesage_demo_token') : null;
    if (!token) return;
    setAnalyzing(true);
    try {
      const resp = await fetch(`${apiBase}/api/auth/demo/analyze`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        credentials: 'include',
        body: JSON.stringify({ code: customCode, filename: activeScenario.file }),
      });
      if (resp.ok) {
        const json = await resp.json();
        setCustomFindings(json.findings || []);
      }
    } finally {
      setAnalyzing(false);
    }
  };

  if (loading) {
    return (
      <div>
        <PageHeader title="Dashboard" description="Loading code review intelligence..." />
        <LoadingSkeleton count={4} />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div>
        <PageHeader title="Dashboard" description="CodeSage AI system overview" />
        <ErrorState message={error || 'Unable to load dashboard summary.'} onRetry={() => setReloadToken((p) => p + 1)} />
      </div>
    );
  }

  if ((data as { status?: string }).status === 'unconfigured' && !activeScenario) {
    return (
      <div>
        <PageHeader title="Dashboard" description="CodeSage AI workspace overview" />
        <EmptyState
          title="Connect GitHub or Launch Demo Reviewer"
          description="Sign in via the Login page ('Launch Demo Reviewer Session') to explore 25 deterministic code-review scenarios across 5 sample repositories."
          action={
            <Link
              href="/login"
              className="inline-flex items-center px-4 py-2 rounded-lg bg-indigo-500 text-white text-xs font-medium hover:bg-indigo-600 transition-colors"
            >
              Open Login / Demo
            </Link>
          }
        />
      </div>
    );
  }

  const displayedFindings = (customFindings ?? activeScenario?.findings ?? []).filter(
    (f) => severityFilter === 'all' || f.severity === severityFilter
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="CodeSage AI — Code Review Workbench"
        description={
          scenarios.length > 0
            ? `${scenarios.length} deterministic code-review scenarios across 5 sample repositories (LLM: Off)`
            : 'Real-time PR intelligence, repository coverage, and automated AI review telemetry'
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard title="Review Scenarios" value={scenarios.length || data.total_repos} icon={<GitBranch className="h-4 w-4" />} subtitle="5 sample repositories" />
        <MetricCard title="Active Findings" value={displayedFindings.length} icon={<GitPullRequest className="h-4 w-4" />} subtitle="Deterministic AST + rules" />
        <MetricCard title="Security Rules" value={data.active_webhooks || 12} icon={<ShieldCheck className="h-4 w-4" />} subtitle="Active static patterns" />
        <MetricCard title="Review Mode" value="Static AST" icon={<Star className="h-4 w-4" />} subtitle="No external LLM keys needed" />
      </div>

      {activeScenario ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Scenario Browser (1 Col) */}
          <Card className="p-4 border-zinc-800 bg-zinc-950/80 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-zinc-100">25 Review Scenarios</h2>
              <span className="text-[11px] text-zinc-400">{filteredScenarios.length} shown</span>
            </div>
            <div className="relative">
              <Search className="h-3.5 w-3.5 text-zinc-500 absolute left-2.5 top-2.5" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search ID, file, rule..."
                className="w-full pl-8 pr-2.5 py-1.5 rounded-md bg-zinc-900 border border-zinc-800 text-xs text-zinc-200"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <select
                value={repoFilter}
                onChange={(e) => setRepoFilter(e.target.value)}
                className="rounded-md bg-zinc-900 border border-zinc-800 px-2 py-1 text-[11px] text-zinc-200"
              >
                {repos.map((r) => (
                  <option key={r} value={r}>
                    {r === 'ALL' ? 'All Repos' : r}
                  </option>
                ))}
              </select>
              <select
                value={catFilter}
                onChange={(e) => setCatFilter(e.target.value)}
                className="rounded-md bg-zinc-900 border border-zinc-800 px-2 py-1 text-[11px] text-zinc-200"
              >
                {categories.map((c) => (
                  <option key={c} value={c}>
                    {c === 'ALL' ? 'All Categories' : c}
                  </option>
                ))}
              </select>
            </div>
            <div className="max-h-[420px] overflow-y-auto space-y-1.5 pr-1">
              {filteredScenarios.map((sc) => (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => handleSelectScenario(sc)}
                  className={`w-full text-left p-2.5 rounded-lg border text-xs transition ${
                    activeScenario.id === sc.id
                      ? 'border-indigo-500 bg-indigo-500/10'
                      : 'border-zinc-800 bg-zinc-900/50 hover:border-zinc-700'
                  }`}
                >
                  <div className="flex items-center justify-between text-[10px]">
                    <span className="font-mono text-indigo-400 font-bold">{sc.id}</span>
                    <span className="text-zinc-400">{sc.category}</span>
                  </div>
                  <div className="font-semibold text-zinc-100 mt-0.5">{sc.title}</div>
                  <div className="text-[11px] text-zinc-500 mt-0.5">{sc.repo} • {sc.file}</div>
                </button>
              ))}
            </div>
          </Card>

          {/* Code Editor, Original vs Corrected Comparison & Findings (2 Cols) */}
          <div className="lg:col-span-2 space-y-4">
            <Card className="p-5 border-zinc-800 bg-zinc-950/80 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 pb-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-zinc-100">
                      {activeScenario.id} • {activeScenario.repo} ({activeScenario.file})
                    </span>
                    <span className="rounded bg-emerald-500/10 border border-emerald-500/30 px-2 py-0.5 text-[11px] font-medium text-emerald-300">
                      Deterministic Static Analysis (LLM: Off)
                    </span>
                  </div>
                  <p className="text-xs text-zinc-400 mt-1">{activeScenario.title}</p>
                </div>
                <div className="flex items-center gap-1.5">
                  {(['all', 'high', 'medium', 'low'] as const).map((sev) => (
                    <button
                      key={sev}
                      type="button"
                      onClick={() => setSeverityFilter(sev)}
                      className={`rounded-md px-2.5 py-1 text-xs font-medium capitalize ${
                        severityFilter === sev
                          ? 'bg-indigo-500 text-white'
                          : 'bg-zinc-900 text-zinc-400 border border-zinc-800'
                      }`}
                    >
                      {sev}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] text-zinc-400">
                    <span>Original Code (Editable Sandbox)</span>
                    <button
                      type="button"
                      onClick={handleAnalyzeCustomCode}
                      disabled={analyzing}
                      className="inline-flex items-center gap-1 rounded bg-indigo-500 hover:bg-indigo-600 px-2.5 py-1 text-[11px] font-semibold text-white"
                    >
                      <Play className="h-3 w-3" /> {analyzing ? 'Analyzing...' : 'Analyze Sample Code'}
                    </button>
                  </div>
                  <textarea
                    rows={7}
                    value={customCode}
                    onChange={(e) => setCustomCode(e.target.value)}
                    className="w-full rounded-lg border border-zinc-800 bg-[#090d16] p-3 font-mono text-xs text-zinc-200"
                  />
                </div>
                <div className="space-y-1.5">
                  <div className="text-[11px] text-emerald-400 font-medium">Recommended Remediation</div>
                  <pre className="h-[154px] overflow-auto rounded-lg border border-emerald-500/20 bg-[#07110d] p-3 font-mono text-xs text-emerald-200">
                    {activeScenario.fixed}
                  </pre>
                </div>
              </div>

              <div className="space-y-2">
                {displayedFindings.length === 0 ? (
                  <p className="text-xs text-zinc-400">No findings match the selected severity filter.</p>
                ) : (
                  displayedFindings.map((f, idx) => (
                    <div
                      key={`${f.rule_id}-${f.line}-${idx}`}
                      className="rounded-lg border border-zinc-800 bg-zinc-900/70 p-3 text-xs flex items-start justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-semibold text-zinc-200">{f.rule_id}</span>
                          <span className="text-zinc-500">Line {f.line}</span>
                          <span className="text-[10px] text-zinc-500">{f.source}</span>
                        </div>
                        <p className="text-zinc-300">{f.message}</p>
                      </div>
                      <span
                        className={`shrink-0 rounded px-2 py-0.5 font-semibold uppercase text-[10px] ${
                          f.severity === 'high'
                            ? 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
                            : f.severity === 'medium'
                              ? 'bg-orange-500/15 text-orange-300 border border-orange-500/30'
                              : 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                        }`}
                      >
                        {f.severity}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </Card>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-3">
            {data.recent_pull_requests.map((pr) => {
              const match = pr.html_url?.match(/github\.com\/([^/]+)\/([^/]+)\//);
              const prOwner = match?.[1] || 'unknown';
              const prRepo = match?.[2] || 'repository';
              return <PullRequestRow key={`${prOwner}/${prRepo}#${pr.number}`} owner={prOwner} repo={prRepo} pr={pr} />;
            })}
          </div>
          <Card className="space-y-3">
            <div className="flex items-center space-x-2">
              <Server className="h-4 w-4 text-emerald-400" />
              <h3 className="text-xs font-semibold text-zinc-200">Deterministic + Gemini Engine</h3>
            </div>
            <div className="flex items-center gap-2 text-xs text-zinc-400">
              <Bot className="h-4 w-4 text-indigo-400" />
              <span>HMAC-SHA256 webhooks &amp; static AST fallback active</span>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
