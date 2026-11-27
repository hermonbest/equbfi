"use client";

import React, { useEffect, useState } from "react";
import { PublicKey, Connection } from "@solana/web3.js";
import {
  CheckCircle2,
  Clock,
  Coins,
  ExternalLink,
  ShieldAlert,
  Trophy,
  Users,
  History,
} from "lucide-react";
import {
  PoolWithKey,
  formatSol,
  getStatusLabel,
  getVaultPda,
  shortenKey,
} from "@/lib/equbfi";

interface PoolCardProps {
  item: PoolWithKey;
  walletKey: PublicKey | null;
  connection: Connection;
  busyAction: string | null;
  onJoin: (pool: PublicKey) => Promise<void>;
  onLeave: (pool: PublicKey) => Promise<void>;
  onContribute: (pool: PublicKey) => Promise<void>;
  onSlash: (pool: PublicKey, memberIndex: number) => Promise<void>;
  onPayout: (pool: PublicKey, winner: PublicKey) => Promise<void>;
  onClaim: (pool: PublicKey) => Promise<void>;
  onClosePool: (pool: PublicKey) => Promise<void>;
}

export function PoolCard({
  item,
  walletKey,
  connection,
  busyAction,
  onJoin,
  onLeave,
  onContribute,
  onSlash,
  onPayout,
  onClaim,
  onClosePool,
}: PoolCardProps) {
  const { publicKey, account, vaultBalance } = item;
  const vaultPda = getVaultPda(publicKey);
  const status = getStatusLabel(account.status);
  const [nowSec, setNowSec] = useState(() => Math.floor(Date.now() / 1000));
  const [showActivity, setShowActivity] = useState(false);
  const [activityLogs, setActivityLogs] = useState<
    { sig: string; label: string; time: string }[]
  >([]);
  const [loadingLogs, setLoadingLogs] = useState(false);

  useEffect(() => {
    if (status !== "Active") return;
    const id = setInterval(() => {
      setNowSec(Math.floor(Date.now() / 1000));
    }, 1000);
    return () => clearInterval(id);
  }, [status]);

  const parseInstructionLabel = (logs: string[] | null | undefined): string => {
    if (!logs) return "On-chain Transaction";
    for (const line of logs) {
      if (line.includes("Instruction: CreatePool")) return "Pool Created (+1x Stake)";
      if (line.includes("Instruction: JoinPool")) return "Member Joined (+1x Stake)";
      if (line.includes("Instruction: LeavePool")) return "Member Left (Stake Refunded)";
      if (line.includes("Instruction: Contribute")) return "Round Contribution Paid";
      if (line.includes("Instruction: SlashDefault")) return "Defaulter Slashed (Stake -> Pot)";
      if (line.includes("Instruction: PayoutRound")) return "Round Paid Out to Winner";
      if (line.includes("Instruction: ClaimStake")) return "Stake Claimed";
      if (line.includes("Instruction: ClosePool")) return "Pool Closed (Rent Reclaimed)";
    }
    return "On-chain Transaction";
  };

  const fetchActivity = async () => {
    setLoadingLogs(true);
    try {
      const sigs = await connection.getSignaturesForAddress(publicKey, {
        limit: 5,
      });
      if (sigs.length === 0) {
        setActivityLogs([]);
        return;
      }
      const txs = await connection.getParsedTransactions(
        sigs.map((s) => s.signature),
        { maxSupportedTransactionVersion: 0 }
      );
      const parsed = sigs.map((s, i) => {
        const label = parseInstructionLabel(txs[i]?.meta?.logMessages);
        const time = s.blockTime
          ? new Date(s.blockTime * 1000).toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
              second: "2-digit",
            })
          : "";
        return { sig: s.signature, label, time };
      });
      setActivityLogs(parsed);
    } catch {
      // Ignore RPC rate-limit errors for optional feed
    } finally {
      setLoadingLogs(false);
    }
  };

  const myIndex = walletKey
    ? account.members.findIndex((m) => m.equals(walletKey))
    : -1;
  const isMember = myIndex !== -1;
  const isCreator = walletKey ? account.creator.equals(walletKey) : false;

  const deadlineSec = account.roundDeadline.toNumber();
  const secondsLeft = Math.max(0, deadlineSec - nowSec);
  const deadlinePassed = status === "Active" && nowSec > deadlineSec;

  const allPaidThisRound =
    status === "Active" && account.paidThisRound.every((p) => p);
  const currentWinner = account.members[account.currentRound];
  const allClaimed =
    status === "Completed" && account.claimed.every((c) => c);

  const statusBadge =
    status === "Open"
      ? "bg-sky-500/15 text-sky-300 border-sky-500/30"
      : status === "Active"
      ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
      : "bg-purple-500/15 text-purple-300 border-purple-500/30";

  return (
    <div className="rounded-2xl bg-slate-900 border border-slate-800 p-5 flex flex-col gap-4 shadow-lg">
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-base font-bold text-white">
              Pool #{account.poolId.toString()}
            </span>
            <span
              className={`text-xs font-medium px-2.5 py-0.5 rounded-full border ${statusBadge}`}
            >
              {status}
            </span>
          </div>
          <a
            href={`https://explorer.solana.com/address/${publicKey.toBase58()}?cluster=devnet`}
            target="_blank"
            rel="noreferrer"
            className="text-xs text-slate-400 hover:text-emerald-400 inline-flex items-center gap-1 mt-1"
          >
            {shortenKey(publicKey)}
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>

        <div className="text-right">
          <div className="text-sm font-semibold text-emerald-400">
            {formatSol(account.contribution)} SOL / round
          </div>
          <a
            href={`https://explorer.solana.com/address/${vaultPda.toBase58()}?cluster=devnet`}
            target="_blank"
            rel="noreferrer"
            className="text-xs text-slate-400 hover:text-emerald-400 inline-flex items-center justify-end gap-1"
            title="On-chain Vault PDA where group funds are locked"
          >
            Vault: {formatSol(vaultBalance)} SOL <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-950/60 p-3 text-center border border-slate-800/70">
        <div>
          <div className="text-xs text-slate-400 flex items-center justify-center gap-1">
            <Users className="w-3.5 h-3.5" /> Members
          </div>
          <div className="text-sm font-semibold text-white mt-0.5">
            {account.members.length} / {account.maxMembers}
          </div>
        </div>
        <div>
          <div className="text-xs text-slate-400 flex items-center justify-center gap-1">
            <Coins className="w-3.5 h-3.5" /> Round Pot
          </div>
          <div className="text-sm font-semibold text-white mt-0.5">
            {formatSol(account.roundPot)} SOL
          </div>
        </div>
        <div>
          <div className="text-xs text-slate-400 flex items-center justify-center gap-1">
            <Clock className="w-3.5 h-3.5" />
            {status === "Active" ? "Deadline" : "Round"}
          </div>
          <div
            className={`text-sm font-semibold mt-0.5 ${
              deadlinePassed ? "text-amber-400" : "text-white"
            }`}
          >
            {status === "Active"
              ? deadlinePassed
                ? "Expired"
                : `${secondsLeft}s`
              : status === "Completed"
              ? "Done"
              : `${account.roundDuration.toString()}s`}
          </div>
        </div>
      </div>

      {/* Clear Transaction & State Explainer */}
      <div className="rounded-xl bg-slate-950/70 border border-slate-800/80 px-3 py-2 text-xs text-slate-300">
        {status === "Open" ? (
          <span>
            Waiting for{" "}
            <strong className="text-white">
              {account.maxMembers - account.members.length}
            </strong>{" "}
            more member(s) to lock {formatSol(account.contribution)} SOL stake.
          </span>
        ) : status === "Completed" ? (
          <span>
            All {account.maxMembers} rounds complete. Honest members can claim
            their remaining stake from the Vault.
          </span>
        ) : allPaidThisRound ? (
          (() => {
            const isDef = account.defaulted[account.currentRound];
            const totalAvail =
              account.roundPot.toNumber() + account.forfeitedPot.toNumber();
            const remRounds = Math.max(
              0,
              account.maxMembers - 1 - account.currentRound
            );
            const desiredHold =
              account.contribution.toNumber() * remRounds;
            const holdback = isDef ? 0 : Math.min(totalAvail, desiredHold);
            const payoutNow = isDef ? 0 : totalAvail - holdback;

            if (isDef) {
              return (
                <span className="text-amber-200">
                  Member #{account.currentRound + 1} defaulted — payout
                  forfeited! Click Release to roll pot to honest members.
                </span>
              );
            }
            return (
              <span className="text-emerald-200">
                Ready for Payout: Member #{account.currentRound + 1} receives{" "}
                <strong>{formatSol(payoutNow)} SOL</strong> now
                {holdback > 0
                  ? ` (${formatSol(holdback)} SOL held in Vault to prepay ${remRounds} future round(s))`
                  : " (full pot, final round)"}
                .
              </span>
            );
          })()
        ) : deadlinePassed ? (
          <span className="text-amber-200">
            Deadline expired! Click <strong>Slash</strong> next to any unpaid
            member to move their stake into the pot.
          </span>
        ) : (
          <span>
            Round {account.currentRound + 1} of {account.maxMembers}: Members pay{" "}
            {formatSol(account.contribution)} SOL into the Vault. Winner is
            Member #{account.currentRound + 1}.
          </span>
        )}
      </div>

      {account.forfeitedPot.toNumber() > 0 && (
        <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 px-3 py-2 text-xs text-amber-200 flex items-center justify-between">
          <span>Rolled-over Forfeited Pot:</span>
          <span className="font-semibold">
            {formatSol(account.forfeitedPot)} SOL
          </span>
        </div>
      )}

      {/* Member List */}
      <div className="space-y-2">
        <div className="text-xs font-medium text-slate-400 uppercase tracking-wider">
          {status === "Active"
            ? `Round ${account.currentRound + 1} of ${account.maxMembers}`
            : "Members & Stakes"}
        </div>
        <div className="space-y-1.5">
          {account.members.map((m, idx) => {
            const isMe = walletKey ? m.equals(walletKey) : false;
            const isRoundWinner =
              status === "Active" && idx === account.currentRound;
            const paid = account.paidThisRound[idx];
            const defaulted = account.defaulted[idx];
            const won = account.hasWon[idx];
            const stake = account.stakes[idx];

            return (
              <div
                key={m.toBase58()}
                className={`flex items-center justify-between rounded-xl px-3 py-2 text-xs border ${
                  isRoundWinner
                    ? "bg-emerald-950/30 border-emerald-500/40"
                    : "bg-slate-950/40 border-slate-800/80"
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-slate-500 font-mono">#{idx + 1}</span>
                  <span className="font-mono text-slate-200 truncate">
                    {shortenKey(m)}
                  </span>
                  {isMe && (
                    <span className="px-1.5 py-0.5 rounded bg-slate-800 text-emerald-300 text-[10px]">
                      You
                    </span>
                  )}
                  {isRoundWinner && (
                    <span className="inline-flex items-center gap-0.5 text-amber-300 text-[10px] font-medium">
                      <Trophy className="w-3 h-3" /> Next
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-slate-400">
                    Stake: {formatSol(stake)}
                    {stake.gt(account.contribution) && (
                      <span className="text-emerald-400 ml-1">(Prepaid)</span>
                    )}
                  </span>
                  {defaulted ? (
                    <span className="px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300">
                      Defaulted
                    </span>
                  ) : won ? (
                    <span className="px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-300">
                      Paid Out
                    </span>
                  ) : null}
                  {status === "Active" &&
                    (paid ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    ) : deadlinePassed ? (
                      <button
                        onClick={() => onSlash(publicKey, idx)}
                        disabled={busyAction !== null}
                        className="px-2 py-1 rounded-lg bg-rose-500 hover:bg-rose-400 text-white font-medium inline-flex items-center gap-1 cursor-pointer"
                      >
                        <ShieldAlert className="w-3 h-3" /> Slash
                      </button>
                    ) : (
                      <span className="text-slate-500">Unpaid</span>
                    ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Primary Action Buttons */}
      <div className="flex flex-wrap gap-2 pt-1">
        {status === "Open" && !isMember && walletKey && (
          <button
            onClick={() => onJoin(publicKey)}
            disabled={busyAction !== null}
            className="flex-1 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-semibold py-2.5 text-sm transition cursor-pointer"
          >
            Join & Stake {formatSol(account.contribution)} SOL
          </button>
        )}

        {status === "Open" &&
          isMember &&
          !(isCreator && account.members.length > 1) && (
            <button
              onClick={() => onLeave(publicKey)}
              disabled={busyAction !== null}
              className="flex-1 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-slate-200 font-medium py-2.5 text-sm transition cursor-pointer"
            >
              Leave Pool
            </button>
          )}

        {status === "Active" &&
          isMember &&
          !account.paidThisRound[myIndex] && (
            <button
              onClick={() => onContribute(publicKey)}
              disabled={busyAction !== null}
              className="flex-1 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-semibold py-2.5 text-sm transition cursor-pointer"
            >
              {account.hasWon[myIndex]
                ? "Confirm Round (From Holdback)"
                : `Pay ${formatSol(account.contribution)} SOL`}
            </button>
          )}

        {status === "Active" && allPaidThisRound && currentWinner && (
          <button
            onClick={() => onPayout(publicKey, currentWinner)}
            disabled={busyAction !== null}
            className="flex-1 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-50 text-slate-950 font-semibold py-2.5 text-sm transition cursor-pointer"
          >
            Release Round {account.currentRound + 1} Payout
          </button>
        )}

        {status === "Completed" &&
          isMember &&
          !account.claimed[myIndex] && (
            <button
              onClick={() => onClaim(publicKey)}
              disabled={busyAction !== null}
              className="flex-1 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-semibold py-2.5 text-sm transition cursor-pointer"
            >
              Claim Remaining Stake
            </button>
          )}

        {status === "Completed" && isCreator && allClaimed && (
          <button
            onClick={() => onClosePool(publicKey)}
            disabled={busyAction !== null}
            className="flex-1 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-slate-200 font-medium py-2.5 text-sm transition cursor-pointer"
          >
            Close Pool & Reclaim Rent
          </button>
        )}
      </div>

      {/* On-chain Activity Toggle */}
      <div className="border-t border-slate-800/80 pt-2">
        <div className="flex items-center justify-between">
          <button
            onClick={() => {
              const next = !showActivity;
              setShowActivity(next);
              if (next) fetchActivity();
            }}
            className="text-xs text-slate-400 hover:text-slate-200 inline-flex items-center gap-1 cursor-pointer"
          >
            <History className="w-3.5 h-3.5" />
            {showActivity ? "Hide Step-by-Step Logs" : "Show Step-by-Step Logs"}
          </button>
          {loadingLogs && (
            <span className="text-[11px] text-slate-500">Syncing...</span>
          )}
        </div>

        {showActivity && (
          <div className="mt-2 space-y-1.5">
            {activityLogs.length === 0 ? (
              <p className="text-xs text-slate-500">No logs found yet.</p>
            ) : (
              activityLogs.map((log) => (
                <a
                  key={log.sig}
                  href={`https://explorer.solana.com/tx/${log.sig}?cluster=devnet`}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center justify-between rounded-lg bg-slate-950/60 px-2.5 py-1.5 text-xs hover:bg-slate-800/60 transition"
                >
                  <span className="text-slate-200 font-medium">{log.label}</span>
                  <span className="text-slate-400 font-mono text-[11px]">
                    {log.time} ↗
                  </span>
                </a>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}
