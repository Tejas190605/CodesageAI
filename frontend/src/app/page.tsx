'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { getDashboard } from '@/lib/api';
import { DashboardSummary } from '@/lib/types';
import { PageHeader } from '@/components/layout/PageHeader';
import { MetricCard } from '@/components/ui/MetricCard';
import { PullRequestRow } from '@/components/ui/PullRequestRow';
import { EmptyState, ErrorState, LoadingSkeleton } from '@/components/ui/States';
import { Card } from '@/components/ui/Card';
import { GitBranch, GitPullRequest, ShieldCheck, Star, Bot, ArrowRight, Server } from 'lucide-react';

interface SampleFinding {
  rule_id: string;
  severity: string;
  file: string;
  line: number;
  message: string;
  source: string;
}

interface SampleReviewData {
  repository: string;
  pr_number: number;
  analysis_mode: string;
  llm_generated: boolean;
  reviewer: string;
  sample_diff: string;
  findings: SampleFinding[];
}

export default function DashboardPage() {
  const [data, setData] = useState<DashboardSummary | null>(null);
  const [sampleReview, setSampleReview] = useState<SampleReviewData | null>(null);
  const [severityFilter, setSeverityFilter] = useState<'all' | 'high' | 'low'>('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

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

    const apiBase = (process.env.NEXT_PUBLIC_API_BASE_URL || 'http://127.0.0.1:8000').replace(/\/+$/, '');
    const token = typeof window !== 'undefined' ? window.localStorage.getItem('codesage_demo_token') : null;
    if (token) {
      fetch(`${apiBase}/api/auth/demo/sample-review`, {
        headers: { Authorization: `Bearer ${token}` },
        credentials: 'include',
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((sr) => {
          if (isMounted && sr) setSampleReview(sr);
        })
        .catch(() => {});
    }

    return () => {
      isMounted = false;
    };
  }, [reloadToken]);

  const handleRetry = () => {
    setLoading(true);
    setError(null);
    setReloadToken((prev) => prev + 1);
  };

  if (loading) {
    return (
      <div>
        <PageHeader title="Dashboard" description="Loading code review intelligence..." />
        <LoadingSkeleton count={4} />
      </div>
    );
  }

  if (error) {
    const handleLaunchDemo = async () => {
      setLoading(true);
      setError(null);
      try {
        const apiBase = (process.env.NEXT_PUBLIC_API_BASE_URL || 'http://127.0.0.1:8000').replace(/\/+$/, '');
        const res = await fetch(`${apiBase}/api/auth/demo`, { method: 'POST', credentials: 'include' });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const payload = await res.json();
        if (payload?.access_token && typeof window !== 'undefined') {
          window.localStorage.setItem('codesage_demo_token', payload.access_token);
        }
        setReloadToken((prev) => prev + 1);
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Demo login failed.');
        setLoading(false);
      }
    };

    return (
      <div className="space-y-6">
        <PageHeader title="Dashboard" description="Developer Intelligence & Automated PR Review" />
        <Card className="p-8 border-zinc-800 bg-zinc-900/60 space-y-5">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="space-y-1.5">
              <p className="text-xs font-semibold uppercase tracking-wider text-indigo-400">
                Restricted Portfolio Demonstration
              </p>
              <h2 className="text-xl font-bold text-zinc-100">
                Explore CodeSage AI without GitHub OAuth
              </h2>
              <p className="text-xs text-zinc-400 max-w-2xl">
                Launch a read-only viewer session on the isolated demonstration database to inspect monitored repositories, deterministic static-analysis findings, and review metrics.
              </p>
            </div>
            <button
              onClick={handleLaunchDemo}
              className="shrink-0 rounded-xl bg-indigo-500 hover:bg-indigo-400 px-5 py-2.5 text-sm font-semibold text-white transition"
            >
              Launch Demo Reviewer Session
            </button>
          </div>
        </Card>
        <ErrorState message={error} onRetry={handleRetry} />
      </div>
    );
  }

  if (!data || data.repositories_count === 0) {
    return (
      <div>
        <PageHeader title="Dashboard" description="AI Code Review Intelligence" />
        <EmptyState
          title="No Repositories Monitored"
          description="To start monitoring pull requests, add repository identifiers to CODESAGE_REPOSITORIES in your backend .env file."
          action={
            <Link
              href="/settings"
              className="inline-flex items-center space-x-2 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white transition-colors"
            >
              <span>View Setup Instructions</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <PageHeader
        title="Dashboard"
        description="AI-powered code review intelligence and system code health."
      />

      {/* Metric Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          title="Monitored Repositories"
          value={data.repositories_count}
          icon={GitBranch}
          badgeText="Active"
          badgeColor="indigo"
        />
        <MetricCard
          title="Open Pull Requests"
          value={data.open_pull_requests}
          icon={GitPullRequest}
          badgeText="Live"
          badgeColor="emerald"
        />
        <MetricCard
          title="Reviewed PRs"
          value={data.reviewed_pull_requests}
          icon={ShieldCheck}
          badgeText="AI Scanned"
          badgeColor="indigo"
        />
        <MetricCard
          title="Average Score"
          value={data.average_score ? `${data.average_score}/10` : '—'}
          icon={Star}
          badgeText="Quality"
          badgeColor={data.average_score && data.average_score >= 8 ? 'emerald' : 'amber'}
        />
      </div>

      {/* Main Grid: Recent PRs & Architecture Card */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent Pull Requests (2 Columns) */}
        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-zinc-100 flex items-center space-x-2">
              <GitPullRequest className="h-4 w-4 text-indigo-400" />
              <span>Recent Pull Requests</span>
            </h2>
            <Link
              href="/repos"
              className="text-xs text-indigo-400 hover:text-indigo-300 font-medium flex items-center space-x-1"
            >
              <span>View Repositories</span>
              <ArrowRight className="h-3 w-3" />
            </Link>
          </div>

          {sampleReview ? (
            <Card className="p-5 border-zinc-800 bg-zinc-950/80 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 pb-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-zinc-100">
                      {sampleReview.repository} #{sampleReview.pr_number}
                    </span>
                    <span className="rounded bg-emerald-500/10 border border-emerald-500/30 px-2 py-0.5 text-[11px] font-medium text-emerald-300">
                      Deterministic Static Analysis (LLM: {sampleReview.llm_generated ? 'Active' : 'Off'})
                    </span>
                  </div>
                  <p className="text-[11px] text-zinc-400 mt-1">app/demo_repo/queries.py</p>
                </div>
                <div className="flex items-center gap-1.5">
                  {(['all', 'high', 'low'] as const).map((sev) => (
                    <button
                      key={sev}
                      type="button"
                      onClick={() => setSeverityFilter(sev)}
                      className={`rounded-md px-2.5 py-1 text-xs font-medium capitalize transition ${
                        severityFilter === sev
                          ? 'bg-indigo-500 text-white'
                          : 'bg-zinc-900 text-zinc-400 hover:text-zinc-200 border border-zinc-800'
                      }`}
                    >
                      {sev}
                    </button>
                  ))}
                </div>
              </div>

              <pre className="overflow-x-auto rounded-lg border border-zinc-800 bg-[#090d16] p-3.5 font-mono text-xs leading-6 text-zinc-200">
                {sampleReview.sample_diff.split('\n').filter(Boolean).map((line, idx) => (
                  <div key={idx} className="flex gap-4">
                    <span className="select-none text-zinc-600 w-5 text-right">{idx + 1}</span>
                    <span>{line}</span>
                  </div>
                ))}
              </pre>

              <div className="space-y-2">
                {sampleReview.findings
                  .filter((f) => severityFilter === 'all' || f.severity === severityFilter)
                  .map((f) => (
                    <div
                      key={f.rule_id}
                      className="rounded-lg border border-zinc-800 bg-zinc-900/70 p-3 text-xs flex items-start justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-semibold text-zinc-200">{f.rule_id}</span>
                          <span className="text-zinc-500">Line {f.line}</span>
                        </div>
                        <p className="text-zinc-300">{f.message}</p>
                      </div>
                      <span
                        className={`shrink-0 rounded px-2 py-0.5 font-semibold uppercase text-[10px] ${
                          f.severity === 'high'
                            ? 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
                            : 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                        }`}
                      >
                        {f.severity}
                      </span>
                    </div>
                  ))}
              </div>
            </Card>
          ) : data.recent_pull_requests.length === 0 ? (
            <Card className="text-center py-8 text-zinc-500 text-xs">
              No recent pull requests found across monitored repositories.
            </Card>
          ) : (
            <div className="space-y-3">
              {data.recent_pull_requests.map((pr) => {
                const match = pr.html_url?.match(/github\.com\/([^/]+)\/([^/]+)\//);
                const prOwner = match?.[1] || 'unknown';
                const prRepo = match?.[2] || 'repository';
                return (
                  <PullRequestRow
                    key={`${prOwner}/${prRepo}#${pr.number}`}
                    owner={prOwner}
                    repo={prRepo}
                    pr={pr}
                  />
                );
              })}
            </div>
          )}
        </div>

        {/* System Architecture & Status Card (1 Column) */}
        <div className="space-y-4">
          <h2 className="text-base font-semibold text-zinc-100 flex items-center space-x-2">
            <Server className="h-4 w-4 text-emerald-400" />
            <span>Architecture & Status</span>
          </h2>
          <Card className="space-y-4">
            <div className="flex items-center space-x-3 pb-3 border-b border-zinc-800">
              <div className="p-2 rounded-lg bg-indigo-500/10 text-indigo-400">
                <Bot className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-xs font-semibold text-zinc-200">Gemini 2.5 Structured Review Engine</h3>
                <p className="text-[11px] text-zinc-400">FastAPI Async Webhook Processing</p>
              </div>
            </div>

            <div className="space-y-2 text-xs text-zinc-400">
              <div className="flex justify-between py-1 border-b border-zinc-800/50">
                <span>Webhook Verification</span>
                <span className="text-emerald-400 font-mono font-medium">HMAC-SHA256</span>
              </div>
              <div className="flex justify-between py-1 border-b border-zinc-800/50">
                <span>Diff Truncation</span>
                <span className="text-zinc-300 font-mono">12k chars/file</span>
              </div>
              <div className="flex justify-between py-1 border-b border-zinc-800/50">
                <span>Structured Output</span>
                <span className="text-indigo-400 font-mono font-medium">Pydantic Schema</span>
              </div>
              <div className="flex justify-between py-1">
                <span>Data Strategy</span>
                <span className="text-zinc-300 font-mono">GitHub REST API</span>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
