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
      ? "bg-accent-2 text-accent-2-ink border-accent-2"
      : status === "Active"
      ? "bg-accent text-accent-ink border-accent"
      : "bg-paper-3 text-ink border-rule";

  return (
    <article className="eq-panel p-6 flex flex-col gap-4">
      {/* Header */}
      <div className="flex items-start justify-between gap-3 pb-1">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-base font-bold text-ink eq-measure">
              Pool #{account.poolId.toString()}
            </span>
            <span
              className={`text-xs font-bold px-2 py-0.5 border ${statusBadge}`}
            >
              {status}
            </span>
          </div>
          <a
            href={`https://explorer.solana.com/address/${publicKey.toBase58()}?cluster=devnet`}
            target="_blank"
            rel="noreferrer"
            className="eq-measure text-xs text-muted hover:text-ink inline-flex items-center gap-1 mt-1"
          >
            {shortenKey(publicKey)}
            <ExternalLink className="w-3 h-3" aria-hidden="true" />
          </a>
        </div>

        <div className="text-right">
          <div className="eq-measure text-sm font-medium text-accent">
            {formatSol(account.contribution)} SOL / round
          </div>
          <a
            href={`https://explorer.solana.com/address/${vaultPda.toBase58()}?cluster=devnet`}
            target="_blank"
            rel="noreferrer"
            className="eq-measure text-xs text-muted hover:text-ink inline-flex items-center justify-end gap-1 mt-1"
            title="On-chain Vault PDA where group funds are locked"
          >
            Vault: {formatSol(vaultBalance)} SOL{" "}
            <ExternalLink className="w-3 h-3" aria-hidden="true" />
          </a>
        </div>
      </div>

      {/* Ruled Stats Strip */}
      <div className="grid grid-cols-3 border-y border-rule divide-x divide-rule py-3 text-center">
        <div className="px-2">
          <div className="text-xs text-muted flex items-center justify-center gap-1">
            <Users className="w-3.5 h-3.5" aria-hidden="true" /> Members
          </div>
          <div className="eq-measure text-sm font-medium text-ink mt-1">
            {account.members.length} / {account.maxMembers}
          </div>
        </div>
        <div className="px-2">
          <div className="text-xs text-muted flex items-center justify-center gap-1">
            <Coins className="w-3.5 h-3.5" aria-hidden="true" /> Round pot
          </div>
          <div className="eq-measure text-sm font-medium text-ink mt-1">
            {formatSol(account.roundPot)} SOL
          </div>
        </div>
        <div className="px-2">
          <div className="text-xs text-muted flex items-center justify-center gap-1">
            <Clock className="w-3.5 h-3.5" aria-hidden="true" />
            {status === "Active" ? "Deadline" : "Round"}
          </div>
          <div
            className={`eq-measure text-sm font-medium mt-1 ${
              deadlinePassed ? "text-accent" : "text-ink"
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

      {/* State Explainer */}
      <div
        className={`border-l-2 pl-3 py-1 text-xs ${
          allPaidThisRound || deadlinePassed
            ? "border-accent text-ink"
            : "border-rule text-ink-2"
        }`}
      >
        {status === "Open" ? (
          <span>
            Waiting for{" "}
            <strong className="text-ink font-medium eq-measure">
              {account.maxMembers - account.members.length}
            </strong>{" "}
            more member(s) to lock{" "}
            <span className="eq-measure">{formatSol(account.contribution)}</span>{" "}
            SOL stake.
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
                <span className="text-accent">
                  Member #{account.currentRound + 1} defaulted, payout
                  forfeited. Click Release to roll pot to honest members.
                </span>
              );
            }
            return (
              <span className="text-success">
                Ready for payout: Member #{account.currentRound + 1} receives{" "}
                <strong className="font-medium eq-measure">
                  {formatSol(payoutNow)} SOL
                </strong>{" "}
                now
                {holdback > 0
                  ? ` (${formatSol(holdback)} SOL held in Vault to prepay ${remRounds} future round(s))`
                  : " (full pot, final round)"}
                .
              </span>
            );
          })()
        ) : deadlinePassed ? (
          <span className="text-accent">
            Deadline expired. Click <strong className="font-medium">Slash</strong>{" "}
            next to any unpaid member to move their stake into the pot.
          </span>
        ) : (
          <span>
            Round {account.currentRound + 1} of {account.maxMembers}: Members pay{" "}
            <span className="eq-measure">{formatSol(account.contribution)}</span>{" "}
            SOL into the Vault before the deadline.
          </span>
        )}
      </div>

      {account.forfeitedPot.toNumber() > 0 && (
        <div className="border-y border-accent/40 bg-paper-3 px-3 py-2 text-xs text-ink flex items-center justify-between">
          <span>Rolled-over forfeited pot</span>
          <span className="eq-measure font-medium text-accent">
            {formatSol(account.forfeitedPot)} SOL
          </span>
        </div>
      )}

      {/* Member Ledger */}
      <div className="space-y-2">
        <div className="text-xs font-medium text-muted">
          {status === "Active"
            ? `Round ${account.currentRound + 1} of ${account.maxMembers}`
            : "Members & stakes"}
        </div>
        <div className="divide-y divide-rule-2 border-y border-rule-2">
          {account.members.map((m, idx) => {
            const isMe = walletKey ? m.equals(walletKey) : false;
            const isRoundWinner =
              allPaidThisRound && idx === account.currentRound;
            const paid = account.paidThisRound[idx];
            const defaulted = account.defaulted[idx];
            const won = account.hasWon[idx];
            const stake = account.stakes[idx];

            return (
              <div
                key={m.toBase58()}
                className={`flex items-center justify-between gap-2 px-2 py-2 text-xs ${
                  isRoundWinner ? "bg-paper-3" : ""
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="eq-measure text-muted-2">#{idx + 1}</span>
                  <span className="eq-measure text-ink-2 truncate">
                    {shortenKey(m)}
                  </span>
                  {isMe && (
                    <span className="px-1.5 py-0.5 border border-rule text-accent-2 text-xs">
                      You
                    </span>
                  )}
                  {isRoundWinner && (
                    <span className="inline-flex items-center gap-1 text-accent text-xs font-medium">
                      <Trophy className="w-3 h-3" aria-hidden="true" /> Next
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className="eq-measure text-muted">
                    Stake: {formatSol(stake)}
                    {stake.gt(account.contribution) && (
                      <span className="text-success ml-1">(Prepaid)</span>
                    )}
                  </span>
                  {defaulted ? (
                    <span className="px-1.5 py-0.5 border border-error/50 text-error">
                      Defaulted
                    </span>
                  ) : won ? (
                    <span className="px-1.5 py-0.5 border border-rule text-ink-2">
                      Paid out
                    </span>
                  ) : null}
                  {status === "Active" &&
                    (paid ? (
                      <CheckCircle2
                        className="w-4 h-4 text-success"
                        aria-label="Paid"
                      />
                    ) : deadlinePassed ? (
                      <button
                        type="button"
                        onClick={() => onSlash(publicKey, idx)}
                        disabled={busyAction !== null}
                        className="eq-btn eq-btn--danger eq-btn--sm"
                      >
                        <ShieldAlert className="w-3 h-3" aria-hidden="true" /> Slash
                      </button>
                    ) : (
                      <span className="text-muted-2">Unpaid</span>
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
            type="button"
            onClick={() => onJoin(publicKey)}
            disabled={busyAction !== null}
            className="eq-btn eq-btn--primary flex-1"
          >
            Join & Stake {formatSol(account.contribution)} SOL
          </button>
        )}

        {status === "Open" &&
          isMember &&
          !(isCreator && account.members.length > 1) && (
            <button
              type="button"
              onClick={() => onLeave(publicKey)}
              disabled={busyAction !== null}
              className="eq-btn flex-1"
            >
              Leave Pool
            </button>
          )}

        {status === "Active" &&
          isMember &&
          !account.paidThisRound[myIndex] && (
            <button
              type="button"
              onClick={() => onContribute(publicKey)}
              disabled={busyAction !== null}
              className="eq-btn eq-btn--primary flex-1"
            >
              {account.hasWon[myIndex]
                ? "Confirm Round (From Holdback)"
                : `Pay ${formatSol(account.contribution)} SOL`}
            </button>
          )}

        {status === "Active" && allPaidThisRound && currentWinner && (
          <button
            type="button"
            onClick={() => onPayout(publicKey, currentWinner)}
            disabled={busyAction !== null}
            className="eq-btn eq-btn--primary flex-1"
          >
            Release Round {account.currentRound + 1} Payout
          </button>
        )}

        {status === "Completed" &&
          isMember &&
          !account.claimed[myIndex] && (
            <button
              type="button"
              onClick={() => onClaim(publicKey)}
              disabled={busyAction !== null}
              className="eq-btn eq-btn--primary flex-1"
            >
              Claim Remaining Stake
            </button>
          )}

        {((status === "Completed" && isCreator && allClaimed) ||
          (status === "Open" && isCreator && account.members.length === 0)) && (
          <button
            type="button"
            onClick={() => onClosePool(publicKey)}
            disabled={busyAction !== null}
            className="eq-btn flex-1 whitespace-nowrap"
          >
            Close Pool & Reclaim Rent
          </button>
        )}
      </div>

      {/* On-chain Activity Toggle */}
      <div className="border-t border-rule pt-3">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => {
              const next = !showActivity;
              setShowActivity(next);
              if (next) fetchActivity();
            }}
            className="text-xs text-muted hover:text-ink inline-flex items-center gap-1.5 cursor-pointer"
          >
            <History className="w-3.5 h-3.5" aria-hidden="true" />
            {showActivity ? "Hide step-by-step logs" : "Show step-by-step logs"}
          </button>
          {loadingLogs && (
            <span className="text-xs text-muted-2">Syncing…</span>
          )}
        </div>

        {showActivity && (
          <div className="mt-2 divide-y divide-rule-2 border-t border-rule-2">
            {activityLogs.length === 0 ? (
              <p className="text-xs text-muted py-2">No logs found yet.</p>
            ) : (
              activityLogs.map((log) => (
                <a
                  key={log.sig}
                  href={`https://explorer.solana.com/tx/${log.sig}?cluster=devnet`}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center justify-between py-2 px-1 text-xs hover:bg-paper-3 transition-colors"
                >
                  <span className="text-ink-2 font-medium">{log.label}</span>
                  <span className="eq-measure text-muted">
                    {log.time} ↗
                  </span>
                </a>
              ))
            )}
          </div>
        )}
      </div>
    </article>
  );
}
