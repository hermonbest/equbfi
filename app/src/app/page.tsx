"use client";

import React, { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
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
  ExternalLink,
  Sun,
  Moon,
} from "lucide-react";
import {
  PROGRAM_ID,
  PoolAccount,
  PoolWithKey,
  getPoolPda,
  getProgram,
  getStatusLabel,
  getVaultPda,
} from "@/lib/equbfi";
import { PoolCard } from "@/components/PoolCard";
import { CreatePoolModal } from "@/components/CreatePoolModal";

const subscribeMode = (cb: () => void) => {
  window.addEventListener("equbfi-mode-change", cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener("equbfi-mode-change", cb);
    window.removeEventListener("storage", cb);
  };
};

const getModeSnapshot = (): "light" | "dark" => {
  if (typeof document === "undefined") return "dark";
  return document.documentElement.dataset.mode === "light" ? "light" : "dark";
};

const getServerModeSnapshot = (): "light" | "dark" => "dark";

export default function Home() {
  const { connection } = useConnection();
  const wallet = useAnchorWallet();
  const mode = useSyncExternalStore(
    subscribeMode,
    getModeSnapshot,
    getServerModeSnapshot
  );

  const toggleMode = () => {
    const next = mode === "dark" ? "light" : "dark";
    document.documentElement.dataset.mode = next;
    try {
      localStorage.setItem("equbfi-mode", next);
    } catch {
      // Ignore storage errors in restricted environments
    }
    window.dispatchEvent(new Event("equbfi-mode-change"));
  };

  const [pools, setPools] = useState<PoolWithKey[]>([]);
  const [poolFilter, setPoolFilter] = useState<"live" | "mine" | "all">("live");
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

  const filteredPools = useMemo(() => {
    if (poolFilter === "all") return pools;
    if (poolFilter === "mine") {
      if (!wallet) return [];
      return pools.filter(
        ({ account }) =>
          account.creator.equals(wallet.publicKey) ||
          account.members.some((m) => m.equals(wallet.publicKey))
      );
    }
    return pools.filter(({ account }) => {
      const status = getStatusLabel(account.status);
      return status === "Open" || status === "Active";
    });
  }, [pools, poolFilter, wallet]);

  return (
    <div className="min-h-screen flex flex-col bg-paper text-ink">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b-2 border-rule bg-paper">
        <div className="eq-container h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex items-stretch h-9 border-2 border-ink bg-paper-3" aria-hidden="true">
              <span className="w-2 bg-accent-2" />
              <span className="w-2 bg-accent" />
              <span className="w-7 flex items-center justify-center">
                <ShieldCheck className="w-4 h-4 text-ink" />
              </span>
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight text-ink leading-none">
                EqubFi
              </h1>
              <p className="text-xs text-muted mt-0.5">
                Solana Devnet ROSCA
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={toggleMode}
              className="eq-btn eq-btn--icon"
              aria-label={
                mode === "dark" ? "Switch to light mode" : "Switch to dark mode"
              }
              title={
                mode === "dark" ? "Switch to light mode" : "Switch to dark mode"
              }
            >
              {mode === "dark" ? (
                <Sun className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Moon className="w-4 h-4" aria-hidden="true" />
              )}
            </button>
            <WalletMultiButton />
          </div>
        </div>
      </header>

      <main className="flex-1 eq-container py-6 space-y-6">
        {/* Constructivist Workspace Header */}
        <section className="eq-panel--purple p-6 relative">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-2 border-l-4 border-accent pl-4">
              <h2 className="text-2xl font-bold text-ink">
                Save together. Zero middlemen.
              </h2>
              <p className="text-sm text-ink-2 max-w-xl">
                Members lock a 1x stake, contribute each round, and take turns
                collecting the pot. Early winners prepay future rounds via
                holdback, and missed payments get slashed after the deadline.
              </p>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={fetchPools}
                disabled={loadingPools}
                className="eq-btn eq-btn--icon"
                aria-label="Refresh pools"
              >
                <RefreshCw
                  className={`w-4 h-4 ${
                    loadingPools ? "motion-safe:animate-spin" : ""
                  }`}
                  aria-hidden="true"
                />
              </button>
              <button
                type="button"
                onClick={() => setModalOpen(true)}
                disabled={!wallet}
                className="eq-btn eq-btn--primary"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                New Equb Pool
              </button>
            </div>
          </div>

          {!wallet && (
            <p className="border-l-4 border-accent-2 bg-paper-3 px-3 py-2 text-xs text-ink-2 mt-4">
              Connect a Devnet wallet (Phantom or Solflare) in the top right to
              create or join a pool.
            </p>
          )}
        </section>

        {/* Status Banner */}
        {statusMsg && (
          <div
            role="status"
            className={`px-4 py-3 text-sm border-2 bg-paper-2 flex items-center justify-between gap-3 ${
              statusMsg.type === "ok"
                ? "border-accent text-accent"
                : "border-error text-error"
            }`}
          >
            <span className="truncate font-medium">{statusMsg.text}</span>
            {statusMsg.tx && (
              <a
                href={`https://explorer.solana.com/tx/${statusMsg.tx}?cluster=devnet`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-xs font-bold underline shrink-0"
              >
                View Tx <ExternalLink className="w-3 h-3" aria-hidden="true" />
              </a>
            )}
          </div>
        )}

        {/* Pools Ledger */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-rule pb-2">
            <div className="flex flex-wrap items-center gap-3">
              <h3 className="text-sm font-bold text-ink flex items-center gap-2">
                <span className="inline-block w-2.5 h-2.5 bg-accent" aria-hidden="true" />
                On-chain pools{" "}
                <span className="eq-measure text-muted">
                  ({filteredPools.length}
                  {filteredPools.length !== pools.length ? ` of ${pools.length}` : ""})
                </span>
              </h3>
              <div className="flex items-center gap-1" role="group" aria-label="Filter pools">
                {(
                  [
                    { id: "live", label: "Open & Active" },
                    { id: "mine", label: "My Pools" },
                    { id: "all", label: "All" },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setPoolFilter(tab.id)}
                    className={`px-2.5 py-1 text-xs font-semibold border transition-colors ${
                      poolFilter === tab.id
                        ? "border-accent bg-accent text-paper"
                        : "border-rule text-muted hover:text-ink"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>
            <a
              href={`https://explorer.solana.com/address/${PROGRAM_ID.toBase58()}?cluster=devnet`}
              target="_blank"
              rel="noreferrer"
              className="eq-measure text-xs text-muted hover:text-accent inline-flex items-center gap-1"
            >
              Program: {PROGRAM_ID.toBase58().slice(0, 6)}…
              <ExternalLink className="w-3 h-3" aria-hidden="true" />
            </a>
          </div>

          {loadingPools && pools.length === 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {[0, 1].map((i) => (
                <div
                  key={i}
                  className="eq-panel p-6 space-y-4"
                  aria-busy="true"
                >
                  <div className="h-5 w-32 bg-paper-3" />
                  <div className="h-14 border-y border-rule bg-paper-3/60" />
                  <div className="h-24 bg-paper-3/40" />
                </div>
              ))}
            </div>
          ) : filteredPools.length === 0 ? (
            <div className="eq-panel p-10 text-center space-y-3">
              <p className="text-sm font-bold text-ink">
                {pools.length === 0
                  ? "No Equb pools found yet."
                  : "No pools match this filter."}
              </p>
              <p className="text-xs text-muted">
                {pools.length === 0
                  ? 'Connect your wallet and click "New Equb Pool" to create the first one.'
                  : poolFilter === "mine" && !wallet
                    ? "Connect your wallet to view pools you created or joined."
                    : "Create a new pool or switch to All to view completed pools."}
              </p>
              {pools.length > 0 && poolFilter !== "all" && (
                <button
                  type="button"
                  onClick={() => setPoolFilter("all")}
                  className="eq-btn"
                >
                  Show All Pools ({pools.length})
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {filteredPools.map((item) => (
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
          <section className="eq-panel p-4 space-y-3">
            <h3 className="text-sm font-bold text-ink flex items-center gap-2">
              <span className="inline-block w-2.5 h-2.5 bg-accent-2" aria-hidden="true" />
              Live session log (step-by-step)
            </h3>
            <div className="divide-y divide-rule-2 border-t border-rule-2 max-h-48 overflow-y-auto">
              {sessionLogs.map((log, i) => (
                <div
                  key={`${log.time}-${i}`}
                  className="flex items-center justify-between gap-2 py-2 px-1 text-xs"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="eq-measure text-muted shrink-0">
                      {log.time}
                    </span>
                    <span
                      className={`truncate font-medium ${
                        log.ok ? "text-accent" : "text-error"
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
                      className="text-ink-2 hover:text-accent underline shrink-0"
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
