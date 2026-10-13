import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  AlertTriangle,
  CheckCircle2,
  FileText,
  ShieldCheck,
  TrendingUp,
} from "lucide-react";

const riskItems = [
  {
    name: "Revenue inconsistency",
    level: "High",
    color: "bg-red-100 text-red-700",
  },
  {
    name: "Unusual expense growth",
    level: "Medium",
    color: "bg-amber-100 text-amber-700",
  },
  {
    name: "Missing financial evidence",
    level: "Low",
    color: "bg-blue-100 text-blue-700",
  },
];

export default function Hero() {
  return (
    <section className="overflow-hidden bg-gradient-to-b from-white via-blue-50/40 to-white">
      <div className="mx-auto grid max-w-7xl items-center gap-14 px-6 py-16 lg:grid-cols-2 lg:gap-12 lg:px-8 lg:py-24">
        {/* Left: Hero content */}
        <div>
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-blue-200 bg-white px-4 py-2 text-sm font-medium text-[#3a56b5] shadow-sm">
            <ShieldCheck size={16} />
            Intelligent Financial Due Diligence
          </div>

          <h1 className="max-w-2xl text-4xl font-bold leading-tight tracking-tight text-slate-950 sm:text-5xl lg:text-6xl">
            Make smarter financial decisions with{" "}
            <span className="text-[#3a56b5]">AI-powered insights.</span>
          </h1>

          <p className="mt-6 max-w-xl text-base leading-8 text-slate-600 sm:text-lg">
            Analyze financial documents, uncover hidden risks, compare company
            performance, and get evidence-backed insights — all in one platform.
          </p>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link
              href="/register"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#3a56b5] px-6 py-3.5 font-semibold text-white shadow-lg shadow-blue-900/15 transition hover:bg-[#2e4699]"
            >
              Start Analyzing <ArrowRight size={18} />
            </Link>

            <a
              href="#how-it-works"
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-6 py-3.5 font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              See How It Works
            </a>
          </div>

          <div className="mt-8 flex flex-wrap gap-x-6 gap-y-3 text-sm text-slate-600">
            <span className="flex items-center gap-2">
              <CheckCircle2 size={17} className="text-emerald-600" />
              Evidence-backed insights
            </span>
            <span className="flex items-center gap-2">
              <CheckCircle2 size={17} className="text-emerald-600" />
              Multi-year analysis
            </span>
          </div>
        </div>

        {/* Right: Dashboard preview */}
        <div className="relative">
          <div className="absolute -inset-5 rounded-[2rem] bg-blue-200/30 blur-3xl" />

          <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl shadow-slate-300/40">
            {/* Dashboard header */}
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <div>
                <p className="text-sm font-bold text-slate-900">
                  Financial Overview
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Sample company analysis
                </p>
              </div>
              <span className="flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700">
                <span className="size-2 rounded-full bg-emerald-500" />
                Analysis preview
              </span>
            </div>

            <div className="space-y-5 p-5">
              {/* Metric cards */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-slate-100 bg-slate-50 p-3">
                  <p className="text-xs text-slate-500">Revenue</p>
                  <p className="mt-2 text-xl font-bold text-slate-900">
                    ₹24.8Cr
                  </p>
                  <p className="mt-1 flex items-center gap-1 text-xs font-medium text-emerald-600">
                    <TrendingUp size={13} /> +12.4%
                  </p>
                </div>

                <div className="rounded-xl border border-slate-100 bg-slate-50 p-3">
                  <p className="text-xs text-slate-500">Profit Margin</p>
                  <p className="mt-2 text-xl font-bold text-slate-900">18.6%</p>
                  <p className="mt-1 text-xs text-slate-500">
                    Operating margin
                  </p>
                </div>

                <div className="col-span-2 rounded-xl border border-slate-100 bg-slate-50 p-3 sm:col-span-1">
                  <p className="text-xs text-slate-500">Risk Score</p>
                  <div className="mt-2 flex items-center gap-2">
                    <p className="text-xl font-bold text-amber-600">64/100</p>
                    <AlertTriangle size={17} className="text-amber-500" />
                  </div>
                  <p className="mt-1 text-xs text-amber-700">
                    Review recommended
                  </p>
                </div>
              </div>

              {/* Chart-style preview */}
              <div className="rounded-xl border border-slate-100 p-4">
                <div className="mb-4 flex items-center justify-between">
                  <div>
                    <p className="text-sm font-semibold text-slate-800">
                      Revenue Trend
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Illustrative financial data
                    </p>
                  </div>
                  <TrendingUp size={19} className="text-[#3a56b5]" />
                </div>

                <div className="flex h-28 items-end gap-3 border-b border-slate-100 pb-2">
                  {[42, 58, 49, 72, 65, 86, 100].map((height, index) => (
                    <div
                      key={index}
                      className="flex flex-1 flex-col justify-end"
                    >
                      <div
                        style={{ height: `${height}%` }}
                        className={`w-full rounded-t-md ${
                          index === 6 ? "bg-[#3a56b5]" : "bg-blue-200"
                        }`}
                      />
                    </div>
                  ))}
                </div>

                <div className="mt-2 flex justify-between text-[10px] text-slate-400">
                  <span>2020</span>
                  <span>2021</span>
                  <span>2022</span>
                  <span>2023</span>
                  <span>2024</span>
                  <span>2025</span>
                  <span>2026</span>
                </div>
              </div>

              {/* Risk findings */}
              <div className="rounded-xl border border-slate-100 p-4">
                <div className="mb-3 flex items-center justify-between">
                  <p className="text-sm font-semibold text-slate-800">
                    Risk Findings
                  </p>
                  <span className="text-xs text-slate-500">3 sample flags</span>
                </div>

                <div className="space-y-3">
                  {riskItems.map((item) => (
                    <div
                      key={item.name}
                      className="flex items-center justify-between gap-3"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <FileText
                          size={15}
                          className="shrink-0 text-slate-400"
                        />
                        <span className="truncate text-xs text-slate-700">
                          {item.name}
                        </span>
                      </div>
                      <span
                        className={`shrink-0 rounded-md px-2 py-1 text-[10px] font-semibold ${item.color}`}
                      >
                        {item.level}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-2 rounded-xl bg-blue-50 p-3 text-xs leading-5 text-blue-900">
                <ShieldCheck size={17} className="shrink-0 text-[#3a56b5]" />
                <span>
                  Designed to connect findings with supporting financial
                  evidence.
                </span>
                <ArrowUpRight size={15} className="ml-auto shrink-0" />
              </div>
            </div>
          </div>

          <div className="absolute -bottom-5 -left-4 hidden items-center gap-3 rounded-xl border border-slate-200 bg-white p-3 shadow-lg sm:flex">
            <span className="flex size-10 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
              <CheckCircle2 size={21} />
            </span>
            <div>
              <p className="text-sm font-semibold text-slate-900">
                Evidence-focused
              </p>
              <p className="text-xs text-slate-500">
                Built for better decisions
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
