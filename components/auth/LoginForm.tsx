"use client";

import { useState } from "react";

export default function LoginForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();

    console.log({
      email,
      password,
    });

    // Add Supabase Auth here
  };

  return (
    <div className="w-full max-w-md bg-zinc-900 border border-zinc-800 rounded-2xl p-8 shadow-2xl">
      <div className="text-center mb-8">
        <h1 className="text-4xl font-bold text-white">
          KHOJ
        </h1>

        <p className="text-zinc-400 mt-2">
          Discover Mumbai&apos;s Hidden Gems
        </p>
      </div>

      <form onSubmit={handleLogin} className="space-y-5">
        <div>
          <label className="block text-sm text-zinc-300 mb-2">
            Email
          </label>

          <input
            type="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded-xl bg-zinc-800 border border-zinc-700 px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-yellow-500"
            required
          />
        </div>

        <div>
          <label className="block text-sm text-zinc-300 mb-2">
            Password
          </label>

          <input
            type="password"
            placeholder="••••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full rounded-xl bg-zinc-800 border border-zinc-700 px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-yellow-500"
            required
          />
        </div>

        <button
          type="submit"
          className="w-full bg-yellow-500 hover:bg-yellow-400 text-black font-semibold py-3 rounded-xl transition"
        >
          Login
        </button>

        <button
          type="button"
          className="w-full border border-zinc-700 text-white py-3 rounded-xl hover:bg-zinc-800 transition"
        >
          Continue with Google
        </button>
      </form>

      <div className="text-center mt-6 text-zinc-400">
        Don&apos;t have an account?
        <a
          href="/signup"
          className="text-yellow-400 ml-2 hover:text-yellow-300"
        >
          Sign Up
        </a>
      </div>
    </div>
  );
}
