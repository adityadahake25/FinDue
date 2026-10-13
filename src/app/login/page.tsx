"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  ShieldCheck,
  Eye,
  EyeOff,
  Mail,
  LockKeyhole,
  ArrowRight,
  ChartNoAxesCombined,
  FileSearch,
  ShieldAlert,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export default function LoginPage() {
  const router = useRouter();

  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    if (!email.trim() || !password) {
      setError("Please enter your email address and password.");
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError("Please enter a valid email address.");
      return;
    }

    setIsLoading(true);

    try {
      const supabase = createClient();

      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (signInError) {
        setError(
          signInError.message === "Invalid login credentials"
            ? "Invalid email or password. Please check your details and try again."
            : signInError.message,
        );
        return;
      }

      router.replace("/dashboard");
      router.refresh();
    } catch {
      setError(
        "Unable to connect to the authentication service. Check your connection and Supabase configuration, then try again.",
      );
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <main className="grid min-h-screen bg-white text-slate-900 dark:bg-slate-950 dark:text-slate-100 lg:grid-cols-2">
      {/* Left: Brand panel */}
      <section className="relative hidden overflow-hidden bg-[#172554] p-12 text-white lg:flex lg:flex-col lg:justify-between xl:p-16">
        <div className="absolute -right-24 top-20 size-80 rounded-full bg-blue-500/20 blur-3xl" />
        <div className="absolute -bottom-20 -left-20 size-80 rounded-full bg-indigo-500/20 blur-3xl" />

        <Link
          href="/"
          className="relative inline-flex items-center gap-3 self-start"
        >
          <span className="flex size-11 items-center justify-center rounded-xl bg-white/10">
            <ShieldCheck size={26} />
          </span>
          <span className="text-2xl font-bold tracking-tight">
            FinDue<span className="text-blue-300">.</span>
          </span>
        </Link>

        <div className="relative max-w-xl py-12">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-4 py-2 text-sm text-blue-100">
            <ShieldCheck size={16} />
            Financial intelligence workspace
          </span>

          <h1 className="mt-7 text-4xl font-bold leading-tight tracking-tight xl:text-5xl">
            Understand the numbers.{" "}
            <span className="text-blue-300">Investigate the risks.</span>
          </h1>

          <p className="mt-6 text-base leading-8 text-blue-100/80">
            Organize financial documents, explore company performance, and
            investigate potential risks with AI-assisted analysis.
          </p>

          <div className="mt-10 space-y-5">
            <div className="flex items-center gap-4">
              <span className="flex size-11 items-center justify-center rounded-xl bg-white/10">
                <FileSearch size={21} />
              </span>
              <div>
                <p className="font-semibold">Financial document intelligence</p>
                <p className="mt-1 text-sm text-blue-100/70">
                  Bring company financial information together.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-4">
              <span className="flex size-11 items-center justify-center rounded-xl bg-white/10">
                <ChartNoAxesCombined size={21} />
              </span>
              <div>
                <p className="font-semibold">Performance analysis</p>
                <p className="mt-1 text-sm text-blue-100/70">
                  Explore metrics and financial trends.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-4">
              <span className="flex size-11 items-center justify-center rounded-xl bg-white/10">
                <ShieldAlert size={21} />
              </span>
              <div>
                <p className="font-semibold">Evidence-focused risk review</p>
                <p className="mt-1 text-sm text-blue-100/70">
                  Investigate potential issues and supporting evidence.
                </p>
              </div>
            </div>
          </div>
        </div>

        <p className="relative text-xs text-blue-100/60">
          © {new Date().getFullYear()} FinDue. Financial insights supported by
          data and evidence.
        </p>
      </section>

      {/* Right: Login form */}
      <section className="flex min-h-screen items-center justify-center px-6 py-12 sm:px-10">
        <div className="w-full max-w-md">
          <Link
            href="/"
            className="mb-10 inline-flex items-center gap-2 text-xl font-bold text-slate-900 dark:text-white lg:hidden"
          >
            <span className="flex size-10 items-center justify-center rounded-xl bg-[#3a56b5] text-white">
              <ShieldCheck size={22} />
            </span>
            FinDue<span className="text-[#3a56b5]">.</span>
          </Link>

          <div>
            <p className="text-sm font-semibold text-[#3a56b5] dark:text-blue-400">
              WELCOME BACK
            </p>

            <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
              Sign in to FinDue
            </h2>

            <p className="mt-3 text-sm leading-6 text-slate-500 dark:text-slate-400">
              Enter your account details to access your workspace.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="mt-8 space-y-5">
            {/* Email */}
            <div>
              <label
                htmlFor="email"
                className="mb-2 block text-sm font-semibold"
              >
                Email address
              </label>

              <div className="relative">
                <Mail
                  size={18}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                />

                <input
                  id="email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="you@example.com"
                  className="h-12 w-full rounded-xl border border-slate-200 bg-white pl-11 pr-4 text-sm outline-none transition placeholder:text-slate-400 focus:border-[#3a56b5] focus:ring-4 focus:ring-blue-100 dark:border-slate-700 dark:bg-slate-900 dark:focus:ring-blue-950"
                  disabled={isLoading}
                />
              </div>
            </div>

            {/* Password */}
            <div>
              <div className="mb-2 flex items-center justify-between gap-3">
                <label htmlFor="password" className="text-sm font-semibold">
                  Password
                </label>

                <Link
                  href="/forgot-password"
                  className="text-xs font-semibold text-[#3a56b5] hover:underline dark:text-blue-400"
                >
                  Forgot password?
                </Link>
              </div>

              <div className="relative">
                <LockKeyhole
                  size={18}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                />

                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Enter your password"
                  className="h-12 w-full rounded-xl border border-slate-200 bg-white pl-11 pr-12 text-sm outline-none transition placeholder:text-slate-400 focus:border-[#3a56b5] focus:ring-4 focus:ring-blue-100 dark:border-slate-700 dark:bg-slate-900 dark:focus:ring-blue-950"
                  disabled={isLoading}
                />

                <button
                  type="button"
                  onClick={() => setShowPassword((visible) => !visible)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            {/* Error message */}
            {error && (
              <p
                role="alert"
                className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm leading-6 text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200"
              >
                {error}
              </p>
            )}

            {/* Submit button */}
            <button
              type="submit"
              disabled={isLoading}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#3a56b5] px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#2e4699] focus:outline-none focus:ring-4 focus:ring-blue-200 disabled:cursor-not-allowed disabled:opacity-60 dark:focus:ring-blue-900"
            >
              {isLoading ? "Signing in..." : "Sign In"}
              {!isLoading && <ArrowRight size={18} />}
            </button>
          </form>

          <p className="mt-7 text-center text-sm text-slate-500 dark:text-slate-400">
            Don&apos;t have an account?{" "}
            <Link
              href="/register"
              className="font-semibold text-[#3a56b5] hover:underline dark:text-blue-400"
            >
              Create an account
            </Link>
          </p>

          <p className="mt-10 text-center text-xs leading-6 text-slate-400">
            Secure access to your financial intelligence workspace.
          </p>
        </div>
      </section>
    </main>
  );
}
