import Link from "next/link";
import { ArrowUpRight, ShieldCheck } from "lucide-react";

export default function Navbar() {
  return (
    <header className="sticky top-0 z-50 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
      <nav className="mx-auto flex h-18 max-w-7xl items-center justify-between px-6 lg:px-8">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="flex size-10 items-center justify-center rounded-xl bg-[#3a56b5] text-white">
            <ShieldCheck size={23} />
          </span>

          <span className="text-2xl font-bold tracking-tight text-slate-900">
            FinDue<span className="text-[#3a56b5]">.</span>
          </span>
        </Link>

        <div className="hidden items-center gap-8 md:flex">
          <a
            href="#features"
            className="text-sm font-medium text-slate-600 transition hover:text-[#3a56b5]"
          >
            Features
          </a>

          <a
            href="#how-it-works"
            className="text-sm font-medium text-slate-600 transition hover:text-[#3a56b5]"
          >
            How It Works
          </a>

          <a
            href="#about"
            className="text-sm font-medium text-slate-600 transition hover:text-[#3a56b5]"
          >
            About
          </a>
        </div>

        <div className="flex items-center gap-3">
          <Link
            href="/login"
            className="hidden rounded-lg px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 sm:inline-flex"
          >
            Sign In
          </Link>

          <Link
            href="/register"
            className="inline-flex items-center gap-2 rounded-lg bg-[#3a56b5] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#2e4699]"
          >
            Get Started
            <ArrowUpRight size={16} />
          </Link>
        </div>
      </nav>
    </header>
  );
}
