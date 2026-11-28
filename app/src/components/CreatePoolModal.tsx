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
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-paper/85 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-pool-title"
    >
      <div className="w-full max-w-md eq-panel--purple p-6">
        <div className="flex items-center justify-between pb-4 mb-5 border-b-2 border-rule">
          <h2
            id="create-pool-title"
            className="text-lg font-bold text-ink flex items-center gap-2"
          >
            <PlusCircle className="w-5 h-5 text-accent" aria-hidden="true" />
            Create Equb Pool
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="eq-btn eq-btn--icon"
            aria-label="Close"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="max-members"
              className="block text-sm font-medium text-ink-2 mb-1.5"
            >
              Members (2 to 10)
            </label>
            <input
              id="max-members"
              type="number"
              min={2}
              max={10}
              value={maxMembers}
              onChange={(e) => setMaxMembers(Number(e.target.value))}
              className="eq-input"
              required
            />
            <p className="eq-helper">
              You join automatically as Member #1.
            </p>
          </div>

          <div>
            <label
              htmlFor="contribution-sol"
              className="block text-sm font-medium text-ink-2 mb-1.5"
            >
              Contribution per round (SOL)
            </label>
            <input
              id="contribution-sol"
              type="number"
              step="0.01"
              min="0.01"
              value={contributionSol}
              onChange={(e) => setContributionSol(e.target.value)}
              className="eq-input"
              required
            />
            <p className="eq-helper">
              Minimum 0.01 SOL. Locked as your refundable security stake on join.
            </p>
          </div>

          <div>
            <label
              htmlFor="round-duration"
              className="block text-sm font-medium text-ink-2 mb-1.5"
            >
              Round duration (seconds)
            </label>
            <input
              id="round-duration"
              type="number"
              min={15}
              value={roundDurationSec}
              onChange={(e) => setRoundDurationSec(e.target.value)}
              className="eq-input"
              required
            />
            <p className="eq-helper">
              Minimum 15s for Devnet testing. Unpaid members can be slashed after this deadline.
            </p>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="eq-btn eq-btn--primary w-full"
          >
            {loading
              ? "Confirming on Solana…"
              : `Create & Stake ${contributionSol} SOL`}
          </button>
        </form>
      </div>
    </div>
  );
}
