"use client";

import React, { useState } from "react";
import { PlusCircle, X } from "lucide-react";

interface CreatePoolModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreate: (params: {
    maxMembers: number;
    contributionSol: number;
    roundDurationSec: number;
  }) => Promise<void>;
  loading: boolean;
}

export function CreatePoolModal({
  isOpen,
  onClose,
  onCreate,
  loading,
}: CreatePoolModalProps) {
  const [maxMembers, setMaxMembers] = useState(3);
  const [contributionSol, setContributionSol] = useState("0.02");
  const [roundDurationSec, setRoundDurationSec] = useState("20");

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const sol = parseFloat(contributionSol);
    const dur = parseInt(roundDurationSec, 10);
    if (isNaN(sol) || sol < 0.01) return;
    if (isNaN(dur) || dur < 15) return;
    await onCreate({
      maxMembers,
      contributionSol: sol,
      roundDurationSec: dur,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl bg-slate-900 border border-slate-800 p-6 shadow-2xl">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-lg font-semibold text-white flex items-center gap-2">
            <PlusCircle className="w-5 h-5 text-emerald-400" />
            Create Equb Pool
          </h2>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1">
              Members (2 – 10)
            </label>
            <input
              type="number"
              min={2}
              max={10}
              value={maxMembers}
              onChange={(e) => setMaxMembers(Number(e.target.value))}
              className="w-full rounded-xl bg-slate-800 border border-slate-700 px-3.5 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              required
            />
            <p className="text-xs text-slate-400 mt-1">
              You join automatically as Member #1.
            </p>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1">
              Contribution per Round (SOL)
            </label>
            <input
              type="number"
              step="0.01"
              min="0.01"
              value={contributionSol}
              onChange={(e) => setContributionSol(e.target.value)}
              className="w-full rounded-xl bg-slate-800 border border-slate-700 px-3.5 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              required
            />
            <p className="text-xs text-slate-400 mt-1">
              Minimum 0.01 SOL. Locked as your refundable security stake on join.
            </p>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1">
              Round Duration (Seconds)
            </label>
            <input
              type="number"
              min={15}
              value={roundDurationSec}
              onChange={(e) => setRoundDurationSec(e.target.value)}
              className="w-full rounded-xl bg-slate-800 border border-slate-700 px-3.5 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              required
            />
            <p className="text-xs text-slate-400 mt-1">
              Minimum 15s for Devnet testing. Unpaid members can be slashed after this deadline.
            </p>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-semibold py-3 transition cursor-pointer"
          >
            {loading ? "Confirming on Solana..." : `Create & Stake ${contributionSol} SOL`}
          </button>
        </form>
      </div>
    </div>
  );
}
