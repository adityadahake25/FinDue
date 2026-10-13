import Link from "next/link";
import {
  ArrowRight,
  ShieldCheck,
  Sparkles,
  FileSearch,
  ChartNoAxesCombined,
} from "lucide-react";

export default function CTA() {
  return (
    <section id="about" className="bg-white px-6 py-20 sm:py-24 lg:px-8">
      <div className="relative mx-auto max-w-7xl overflow-hidden rounded-3xl bg-[#172554] px-7 py-14 sm:px-12 sm:py-16 lg:px-16">
        <div className="absolute -right-20 -top-24 size-80 rounded-full bg-blue-500/20 blur-3xl" />
        <div className="absolute -bottom-32 left-1/3 size-80 rounded-full bg-indigo-500/20 blur-3xl" />

        <div className="relative grid items-center gap-12 lg:grid-cols-2">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-4 py-2 text-sm font-medium text-blue-100">
              <Sparkles size={16} />
              Your financial intelligence workspace
            </div>

            <h2 className="mt-6 max-w-2xl text-3xl font-bold leading-tight tracking-tight text-white sm:text-4xl lg:text-5xl">
              Look beyond the numbers.{" "}
              <span className="text-blue-300">Understand the risks.</span>
            </h2>

            <p className="mt-5 max-w-xl text-base leading-8 text-blue-100/80">
              Bring financial documents, analytical insights, and supporting
              evidence together to make your due-diligence workflow more
              structured and transparent.
            </p>

            <Link
              href="/register"
              className="mt-8 inline-flex items-center gap-2 rounded-xl bg-white px-6 py-3.5 font-semibold text-[#172554] transition hover:bg-blue-50"
            >
              Get Started with FinDue <ArrowRight size={18} />
            </Link>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-white/10 bg-white/10 p-6 backdrop-blur-sm">
              <div className="flex size-11 items-center justify-center rounded-xl bg-blue-400/20 text-blue-200">
                <FileSearch size={23} />
              </div>
              <h3 className="mt-5 font-semibold text-white">
                Document Intelligence
              </h3>
              <p className="mt-2 text-sm leading-6 text-blue-100/70">
                Organize and investigate company financial information.
              </p>
            </div>

            <div className="rounded-2xl border border-white/10 bg-white/10 p-6 backdrop-blur-sm">
              <div className="flex size-11 items-center justify-center rounded-xl bg-emerald-400/20 text-emerald-200">
                <ShieldCheck size={23} />
              </div>
              <h3 className="mt-5 font-semibold text-white">
                Risk Intelligence
              </h3>
              <p className="mt-2 text-sm leading-6 text-blue-100/70">
                Review potential red flags and their supporting evidence.
              </p>
            </div>

            <div className="rounded-2xl border border-white/10 bg-white/10 p-6 backdrop-blur-sm sm:col-span-2">
              <div className="flex items-center gap-4">
                <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-violet-400/20 text-violet-200">
                  <ChartNoAxesCombined size={23} />
                </div>
                <div>
                  <h3 className="font-semibold text-white">
                    One Connected Workflow
                  </h3>
                  <p className="mt-1 text-sm leading-6 text-blue-100/70">
                    From financial metrics to AI-assisted investigation and
                    evidence-backed reports.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
