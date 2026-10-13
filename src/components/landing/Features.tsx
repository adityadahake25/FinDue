import {
  FileSearch,
  BrainCircuit,
  ShieldAlert,
  ChartNoAxesCombined,
  GitCompareArrows,
  FileCheck2,
  ArrowUpRight,
} from "lucide-react";

const features = [
  {
    icon: FileSearch,
    title: "Smart Document Analysis",
    description:
      "Upload financial PDFs, Excel workbooks, and CSV files to organize important financial information for analysis.",
    color: "bg-blue-50 text-blue-700",
  },
  {
    icon: BrainCircuit,
    title: "AI Financial Analyst",
    description:
      "Ask questions about company financials and receive contextual answers grounded in the documents you provide.",
    color: "bg-violet-50 text-violet-700",
  },
  {
    icon: ShieldAlert,
    title: "Intelligent Risk Detection",
    description:
      "Identify unusual financial patterns, potential inconsistencies, and warning signs that deserve further review.",
    color: "bg-rose-50 text-rose-700",
  },
  {
    icon: ChartNoAxesCombined,
    title: "Financial Metrics & Trends",
    description:
      "Explore key financial ratios, profitability, liquidity, and performance changes across multiple years.",
    color: "bg-emerald-50 text-emerald-700",
  },
  {
    icon: GitCompareArrows,
    title: "Company Comparison",
    description:
      "Compare financial indicators across companies to understand their relative performance and potential risks.",
    color: "bg-amber-50 text-amber-700",
  },
  {
    icon: FileCheck2,
    title: "Evidence-Backed Reports",
    description:
      "Review findings alongside supporting document references so you can verify important conclusions.",
    color: "bg-cyan-50 text-cyan-700",
  },
];

export default function Features() {
  return (
    <section id="features" className="bg-white py-20 sm:py-24">
      <div className="mx-auto max-w-7xl px-6 lg:px-8">
        <div className="mx-auto max-w-3xl text-center">
          <span className="inline-flex rounded-full border border-blue-100 bg-blue-50 px-4 py-2 text-sm font-semibold text-[#3a56b5]">
            Platform Capabilities
          </span>

          <h2 className="mt-5 text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl lg:text-5xl">
            Everything you need for{" "}
            <span className="text-[#3a56b5]">smarter due diligence.</span>
          </h2>

          <p className="mt-5 text-base leading-8 text-slate-600 sm:text-lg">
            Bring financial documents, analytical tools, AI insights, and risk
            findings together in one organized workspace.
          </p>
        </div>

        <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((feature) => {
            const Icon = feature.icon;

            return (
              <article
                key={feature.title}
                className="group rounded-2xl border border-slate-200 bg-white p-6 transition duration-300 hover:-translate-y-1 hover:border-blue-200 hover:shadow-xl hover:shadow-blue-900/5 sm:p-7"
              >
                <div
                  className={`flex size-12 items-center justify-center rounded-xl ${feature.color}`}
                >
                  <Icon size={23} />
                </div>

                <h3 className="mt-6 text-lg font-bold text-slate-900">
                  {feature.title}
                </h3>

                <p className="mt-3 text-sm leading-7 text-slate-600">
                  {feature.description}
                </p>

                <div className="mt-5 inline-flex items-center gap-1 text-sm font-semibold text-[#3a56b5]">
                  Explore capability
                  <ArrowUpRight
                    size={16}
                    className="transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                  />
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
