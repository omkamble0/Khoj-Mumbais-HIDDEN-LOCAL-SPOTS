"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";

export default function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!supabase) {
      setErrorMsg("Authentication service is not configured yet.");
      return;
    }

    setLoading(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) {
        setErrorMsg(error.message);
        return;
      }
      router.push("/");
      router.refresh();
    } catch {
      setErrorMsg("Unexpected error signing in. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setErrorMsg(null);
    if (!supabase) {
      setErrorMsg("Authentication service is not configured yet.");
      return;
    }

    setLoading(true);
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/`,
        },
      });
      if (error) {
        setErrorMsg(error.message);
        setLoading(false);
      }
    } catch {
      setErrorMsg("Failed to start Google sign-in.");
      setLoading(false);
    }
  };

  return (
    <div className="w-full max-w-md bg-zinc-900 border border-zinc-800 rounded-2xl p-6 sm:p-8 shadow-2xl">
      <div className="text-center mb-6">
        <Link href="/" className="inline-block text-4xl font-bold text-white hover:text-yellow-400 transition">
          KHOJ
        </Link>

        <p className="text-zinc-400 mt-2 text-sm">
          Discover Mumbai&apos;s Hidden Gems
        </p>
      </div>

      {errorMsg && (
        <div className="mb-4 rounded-xl bg-rose-950/70 border border-rose-500/60 px-3.5 py-2.5 text-xs text-rose-200">
          {errorMsg}
        </div>
      )}

      <form onSubmit={handleLogin} className="space-y-4">
        <div>
          <label className="block text-sm text-zinc-300 mb-1.5">
            Email
          </label>

          <input
            type="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded-xl bg-zinc-800 border border-zinc-700 px-4 py-3 text-white text-sm focus:outline-none focus:ring-2 focus:ring-yellow-500"
            required
          />
        </div>

        <div>
          <label className="block text-sm text-zinc-300 mb-1.5">
            Password
          </label>

          <input
            type="password"
            placeholder="••••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full rounded-xl bg-zinc-800 border border-zinc-700 px-4 py-3 text-white text-sm focus:outline-none focus:ring-2 focus:ring-yellow-500"
            required
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full bg-yellow-500 hover:bg-yellow-400 disabled:opacity-60 text-black font-semibold py-3 rounded-xl transition"
        >
          {loading ? "Signing in..." : "Login"}
        </button>

        <button
          type="button"
          onClick={handleGoogleLogin}
          disabled={loading}
          className="w-full border border-zinc-700 text-white py-3 rounded-xl hover:bg-zinc-800 disabled:opacity-60 transition text-sm"
        >
          Continue with Google
        </button>
      </form>

      <div className="text-center mt-6 text-sm text-zinc-400">
        Don&apos;t have an account?
        <Link
          href="/signup"
          className="text-yellow-400 ml-2 hover:text-yellow-300"
        >
          Sign Up
        </Link>
      </div>

      <div className="text-center mt-3">
        <Link href="/" className="text-xs text-zinc-500 hover:text-zinc-300 transition">
          ← Back to Mumbai Map
        </Link>
      </div>
    </div>
  );
}
