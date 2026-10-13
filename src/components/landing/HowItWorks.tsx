import {
  Upload,
  ScanSearch,
  BrainCircuit,
  FileCheck2,
  ArrowDown,
  CheckCircle2,
} from "lucide-react";

const steps = [
  {
    number: "01",
    icon: Upload,
    title: "Upload Financial Documents",
    description:
      "Upload company financial statements in PDF, Excel, or CSV format to begin your analysis.",
    details: ["Annual reports", "Balance sheets", "Income statements"],
  },
  {
    number: "02",
    icon: ScanSearch,
    title: "Extract & Analyze Data",
    description:
      "FinDue organizes available financial data, calculates relevant metrics, and compares performance across reporting periods.",
    details: [
      "Financial data extraction",
      "Ratio calculations",
      "Trend analysis",
    ],
  },
  {
    number: "03",
    icon: BrainCircuit,
    title: "Investigate Risks with AI",
    description:
      "Explore unusual patterns, ask questions about your documents, and review AI findings with supporting evidence.",
    details: [
      "AI-powered questions",
      "Potential risk flags",
      "Evidence references",
    ],
  },
  {
    number: "04",
    icon: FileCheck2,
    title: "Review Your Findings",
    description:
      "Bring key metrics, identified concerns, and supporting references together to help inform due-diligence decisions.",
    details: ["Risk summaries", "Company comparisons", "Analysis reports"],
  },
];

export default function HowItWorks() {
  return (
    <section
      id="how-it-works"
      className="border-y border-slate-100 bg-slate-50/70 py-20 sm:py-24"
    >
      <div className="mx-auto max-w-7xl px-6 lg:px-8">
        <div className="mx-auto max-w-3xl text-center">
          <span className="inline-flex rounded-full border border-blue-100 bg-blue-50 px-4 py-2 text-sm font-semibold text-[#3a56b5]">
            Simple Workflow
          </span>

          <h2 className="mt-5 text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl lg:text-5xl">
            From documents to{" "}
            <span className="text-[#3a56b5]">informed decisions.</span>
          </h2>

          <p className="mt-5 text-base leading-8 text-slate-600 sm:text-lg">
            A structured workflow to help you move from raw financial documents
            to evidence-backed findings.
          </p>
        </div>

        <div className="mt-14 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
          {steps.map((step, index) => {
            const Icon = step.icon;

            return (
              <article
                key={step.number}
                className="relative rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:-translate-y-1 hover:shadow-lg"
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold tracking-widest text-[#3a56b5]">
                    STEP {step.number}
                  </span>

                  <div className="flex size-11 items-center justify-center rounded-xl bg-blue-50 text-[#3a56b5]">
                    <Icon size={22} />
                  </div>
                </div>

                <h3 className="mt-6 text-lg font-bold text-slate-900">
                  {step.title}
                </h3>

                <p className="mt-3 text-sm leading-7 text-slate-600">
                  {step.description}
                </p>

                <ul className="mt-5 space-y-3 border-t border-slate-100 pt-5">
                  {step.details.map((detail) => (
                    <li
                      key={detail}
                      className="flex items-start gap-2 text-sm text-slate-600"
                    >
                      <CheckCircle2
                        size={16}
                        className="mt-0.5 shrink-0 text-emerald-600"
                      />
                      {detail}
                    </li>
                  ))}
                </ul>

                {index < steps.length - 1 && (
                  <div className="absolute -right-4 top-8 z-10 hidden size-8 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-400 lg:flex">
                    <ArrowDown size={15} className="-rotate-90" />
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
