"use client";

import React, { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { BN } from "@coral-xyz/anchor";
import { useAnchorWallet, useConnection } from "@solana/wallet-adapter-react";

const WalletMultiButton = dynamic(
  () =>
    import("@solana/wallet-adapter-react-ui").then(
      (mod) => mod.WalletMultiButton
    ),
  { ssr: false }
);
import { LAMPORTS_PER_SOL, PublicKey } from "@solana/web3.js";
import {
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  ExternalLink,
} from "lucide-react";
import {
  PROGRAM_ID,
  PoolAccount,
  PoolWithKey,
  getPoolPda,
  getProgram,
  getVaultPda,
} from "@/lib/equbfi";
import { PoolCard } from "@/components/PoolCard";
import { CreatePoolModal } from "@/components/CreatePoolModal";

export default function Home() {
  const { connection } = useConnection();
  const wallet = useAnchorWallet();

  const [pools, setPools] = useState<PoolWithKey[]>([]);
  const [loadingPools, setLoadingPools] = useState(true);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{
    type: "ok" | "err";
    text: string;
    tx?: string;
  } | null>(null);
  const [sessionLogs, setSessionLogs] = useState<
    { time: string; text: string; tx?: string; ok: boolean }[]
  >([]);

  const fetchPools = useCallback(async () => {
    setLoadingPools(true);
    try {
      const program = getProgram(connection, wallet);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const rawPools = await (program.account as any).pool.all();
      const enriched: PoolWithKey[] = await Promise.all(
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        rawPools.map(async (p: any) => {
          const vault = getVaultPda(p.publicKey);
          const bal = await connection.getBalance(vault);
          return {
            publicKey: p.publicKey as PublicKey,
            account: p.account as PoolAccount,
            vaultBalance: bal,
          };
        })
      );
      enriched.sort(
        (a, b) =>
          b.account.poolId.toNumber() - a.account.poolId.toNumber()
      );
      setPools(enriched);
    } catch (err) {
      console.error("Failed to fetch pools:", err);
    } finally {
      setLoadingPools(false);
    }
  }, [connection, wallet]);

  useEffect(() => {
    fetchPools();
  }, [fetchPools]);

  const runTx = async (label: string, fn: () => Promise<string>) => {
    setBusyAction(label);
    setStatusMsg(null);
    const time = new Date().toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
    try {
      const tx = await fn();
      setStatusMsg({ type: "ok", text: `${label} succeeded!`, tx });
      setSessionLogs((prev) => [
        { time, text: `${label} succeeded`, tx, ok: true },
        ...prev.slice(0, 14),
      ]);
      await fetchPools();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Transaction failed";
      setStatusMsg({ type: "err", text: msg });
      setSessionLogs((prev) => [
        { time, text: `${label} failed: ${msg}`, ok: false },
        ...prev.slice(0, 14),
      ]);
    } finally {
      setBusyAction(null);
    }
  };

  const handleCreatePool = async (params: {
    maxMembers: number;
    contributionSol: number;
    roundDurationSec: number;
  }) => {
    if (!wallet) return;
    await runTx("Create Pool", async () => {
      const program = getProgram(connection, wallet);
      const poolId = new BN(Math.floor(Date.now() / 1000));
      const poolPda = getPoolPda(wallet.publicKey, poolId);
      const vaultPda = getVaultPda(poolPda);
      const contribution = new BN(
        Math.round(params.contributionSol * LAMPORTS_PER_SOL)
      );
      const duration = new BN(params.roundDurationSec);

      const sig = await program.methods
        .createPool(poolId, params.maxMembers, contribution, duration)
        .accounts({
          pool: poolPda,
          vault: vaultPda,
          creator: wallet.publicKey,
        })
        .rpc();
      setModalOpen(false);
      return sig;
    });
  };

  const handleJoin = async (poolPda: PublicKey) => {
    if (!wallet) return;
    await runTx("Join Pool", async () => {
      const program = getProgram(connection, wallet);
      const vaultPda = getVaultPda(poolPda);
      return await program.methods
        .joinPool()
        .accounts({ pool: poolPda, vault: vaultPda, member: wallet.publicKey })
        .rpc();
    });
  };

  const handleLeave = async (poolPda: PublicKey) => {
    if (!wallet) return;
    await runTx("Leave Pool", async () => {
      const program = getProgram(connection, wallet);
      const vaultPda = getVaultPda(poolPda);
      return await program.methods
        .leavePool()
        .accounts({ pool: poolPda, vault: vaultPda, member: wallet.publicKey })
        .rpc();
    });
  };

  const handleContribute = async (poolPda: PublicKey) => {
    if (!wallet) return;
    await runTx("Contribute", async () => {
      const program = getProgram(connection, wallet);
      const vaultPda = getVaultPda(poolPda);
      return await program.methods
        .contribute()
        .accounts({ pool: poolPda, vault: vaultPda, member: wallet.publicKey })
        .rpc();
    });
  };

  const handleSlash = async (poolPda: PublicKey, memberIndex: number) => {
    if (!wallet) return;
    await runTx("Slash Defaulter", async () => {
      const program = getProgram(connection, wallet);
      return await program.methods
        .slashDefault(memberIndex)
        .accounts({ pool: poolPda })
        .rpc();
    });
  };

  const handlePayout = async (poolPda: PublicKey, winner: PublicKey) => {
    if (!wallet) return;
    await runTx("Release Payout", async () => {
      const program = getProgram(connection, wallet);
      const vaultPda = getVaultPda(poolPda);
      return await program.methods
        .payoutRound()
        .accounts({ pool: poolPda, vault: vaultPda, winner })
        .rpc();
    });
  };

  const handleClaim = async (poolPda: PublicKey) => {
    if (!wallet) return;
    await runTx("Claim Stake", async () => {
      const program = getProgram(connection, wallet);
      const vaultPda = getVaultPda(poolPda);
      return await program.methods
        .claimStake()
        .accounts({ pool: poolPda, vault: vaultPda, member: wallet.publicKey })
        .rpc();
    });
  };

  const handleClosePool = async (poolPda: PublicKey) => {
    if (!wallet) return;
    await runTx("Close Pool", async () => {
      const program = getProgram(connection, wallet);
      return await program.methods
        .closePool()
        .accounts({ pool: poolPda, creator: wallet.publicKey })
        .rpc();
    });
  };

  return (
    <div className="min-h-screen flex flex-col">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-800 bg-slate-950/90 backdrop-blur-md">
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center">
              <ShieldCheck className="w-5 h-5 text-emerald-400" />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight text-white leading-none">
                EqubFi
              </h1>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Solana Devnet ROSCA
              </p>
            </div>
          </div>

          <WalletMultiButton />
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 py-6 space-y-6">
        {/* Hero / Quick Summary */}
        <section className="rounded-2xl bg-gradient-to-br from-slate-900 to-slate-900/60 border border-slate-800 p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1 rounded-full">
                <Sparkles className="w-3.5 h-3.5" />
                Collateral-Protected Group Savings
              </div>
              <h2 className="text-xl sm:text-2xl font-bold text-white">
                Save together. Zero middlemen.
              </h2>
              <p className="text-sm text-slate-300 max-w-xl">
                Members lock a 1x stake, contribute each round, and take turns
                collecting the pot. Early winners prepay future rounds via
                holdback, and missed payments get slashed after the deadline.
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={fetchPools}
                disabled={loadingPools}
                className="p-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 transition cursor-pointer"
                aria-label="Refresh pools"
              >
                <RefreshCw
                  className={`w-5 h-5 ${loadingPools ? "animate-spin" : ""}`}
                />
              </button>
              <button
                onClick={() => setModalOpen(true)}
                disabled={!wallet}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 font-semibold px-4 py-3 text-sm transition cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                New Equb Pool
              </button>
            </div>
          </div>

          {!wallet && (
            <p className="text-xs text-amber-300 mt-3">
              Connect a Devnet wallet (Phantom or Solflare) in the top right to
              create or join a pool.
            </p>
          )}
        </section>

        {/* Status Toast */}
        {statusMsg && (
          <div
            className={`rounded-xl px-4 py-3 text-sm border flex items-center justify-between gap-3 ${
              statusMsg.type === "ok"
                ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-200"
                : "bg-rose-500/10 border-rose-500/30 text-rose-200"
            }`}
          >
            <span className="truncate">{statusMsg.text}</span>
            {statusMsg.tx && (
              <a
                href={`https://explorer.solana.com/tx/${statusMsg.tx}?cluster=devnet`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-xs font-semibold underline shrink-0"
              >
                View Tx <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>
        )}

        {/* Pools Grid */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-300 uppercase tracking-wider">
              On-Chain Pools ({pools.length})
            </h3>
            <a
              href={`https://explorer.solana.com/address/${PROGRAM_ID.toBase58()}?cluster=devnet`}
              target="_blank"
              rel="noreferrer"
              className="text-xs text-slate-400 hover:text-emerald-400 inline-flex items-center gap-1"
            >
              Program: {PROGRAM_ID.toBase58().slice(0, 6)}...
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>

          {loadingPools && pools.length === 0 ? (
            <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-10 text-center text-sm text-slate-400">
              Loading Equb pools from Solana Devnet...
            </div>
          ) : pools.length === 0 ? (
            <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-10 text-center space-y-2">
              <p className="text-sm text-slate-300">No Equb pools found yet.</p>
              <p className="text-xs text-slate-500">
                Connect your wallet and click &ldquo;New Equb Pool&rdquo; to
                create the first one.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {pools.map((item) => (
                <PoolCard
                  key={item.publicKey.toBase58()}
                  item={item}
                  walletKey={wallet?.publicKey ?? null}
                  connection={connection}
                  busyAction={busyAction}
                  onJoin={handleJoin}
                  onLeave={handleLeave}
                  onContribute={handleContribute}
                  onSlash={handleSlash}
                  onPayout={handlePayout}
                  onClaim={handleClaim}
                  onClosePool={handleClosePool}
                />
              ))}
            </div>
          )}
        </section>

        {/* Live Step-by-Step Session Log */}
        {sessionLogs.length > 0 && (
          <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4 space-y-2">
            <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
              Live Session Log (Step-by-Step)
            </h3>
            <div className="space-y-1.5 max-h-48 overflow-y-auto">
              {sessionLogs.map((log, i) => (
                <div
                  key={`${log.time}-${i}`}
                  className="flex items-center justify-between gap-2 rounded-lg bg-slate-950/70 px-3 py-2 text-xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-mono text-slate-500 shrink-0">
                      {log.time}
                    </span>
                    <span
                      className={`truncate ${
                        log.ok ? "text-emerald-300" : "text-rose-300"
                      }`}
                    >
                      {log.text}
                    </span>
                  </div>
                  {log.tx && (
                    <a
                      href={`https://explorer.solana.com/tx/${log.tx}?cluster=devnet`}
                      target="_blank"
                      rel="noreferrer"
                      className="text-emerald-400 hover:underline font-mono shrink-0"
                    >
                      Explorer ↗
                    </a>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}
      </main>

      <CreatePoolModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onCreate={handleCreatePool}
        loading={busyAction === "Create Pool"}
      />
    </div>
  );
}
