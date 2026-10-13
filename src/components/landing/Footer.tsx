import Link from "next/link";
import { ShieldCheck, ArrowUpRight } from "lucide-react";

export default function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-slate-50">
      <div className="mx-auto max-w-7xl px-6 py-12 lg:px-8">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
          <div className="lg:col-span-2">
            <Link href="/" className="inline-flex items-center gap-2.5">
              <span className="flex size-10 items-center justify-center rounded-xl bg-[#3a56b5] text-white">
                <ShieldCheck size={22} />
              </span>
              <span className="text-2xl font-bold tracking-tight text-slate-900">
                FinDue<span className="text-[#3a56b5]">.</span>
              </span>
            </Link>

            <p className="mt-4 max-w-md text-sm leading-7 text-slate-600">
              An AI-powered financial due-diligence platform designed to help
              organize financial data, investigate potential risks, and review
              evidence-backed insights.
            </p>
          </div>

          <div>
            <h3 className="text-sm font-bold text-slate-900">Platform</h3>
            <ul className="mt-4 space-y-3 text-sm text-slate-600">
              <li>
                <a className="transition hover:text-[#3a56b5]" href="#features">
                  Features
                </a>
              </li>
              <li>
                <a
                  className="transition hover:text-[#3a56b5]"
                  href="#how-it-works"
                >
                  How It Works
                </a>
              </li>
              <li>
                <a className="transition hover:text-[#3a56b5]" href="#about">
                  About FinDue
                </a>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-bold text-slate-900">Get Started</h3>
            <ul className="mt-4 space-y-3 text-sm text-slate-600">
              <li>
                <Link className="transition hover:text-[#3a56b5]" href="/login">
                  Sign In
                </Link>
              </li>
              <li>
                <Link
                  className="inline-flex items-center gap-1 transition hover:text-[#3a56b5]"
                  href="/register"
                >
                  Create Account <ArrowUpRight size={14} />
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-3 border-t border-slate-200 pt-6 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} FinDue. All rights reserved.</p>
          <p>Financial insights supported by data and evidence.</p>
        </div>
      </div>
    </footer>
  );
}
