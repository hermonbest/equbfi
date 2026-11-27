import { AnchorProvider, BN, Idl, Program } from "@coral-xyz/anchor";
import { AnchorWallet } from "@solana/wallet-adapter-react";
import { Connection, LAMPORTS_PER_SOL, PublicKey } from "@solana/web3.js";
import idl from "@/idl/equbfi.json";

export const PROGRAM_ID = new PublicKey(
  "sqBMpsDpiJvyP8hyt1MqLa1cc4JjYHtAd1njRzKxqbV"
);

export type PoolStatusType = { open?: {} } | { active?: {} } | { completed?: {} };

export interface PoolAccount {
  creator: PublicKey;
  poolId: BN;
  maxMembers: number;
  contribution: BN;
  roundDuration: BN;
  currentRound: number;
  roundDeadline: BN;
  status: PoolStatusType;
  members: PublicKey[];
  stakes: BN[];
  paidThisRound: boolean[];
  defaulted: boolean[];
  hasWon: boolean[];
  claimed: boolean[];
  roundPot: BN;
  forfeitedPot: BN;
  bump: number;
  vaultBump: number;
}

export interface PoolWithKey {
  publicKey: PublicKey;
  account: PoolAccount;
  vaultBalance: number;
}

export function getProgram(connection: Connection, wallet?: AnchorWallet) {
  const dummyWallet = {
    publicKey: PublicKey.default,
    signTransaction: async <T,>(tx: T) => tx,
    signAllTransactions: async <T,>(txs: T[]) => txs,
  };
  const provider = new AnchorProvider(
    connection,
    (wallet ?? dummyWallet) as AnchorWallet,
    { commitment: "confirmed" }
  );
  return new Program(idl as Idl, provider);
}

export function getPoolPda(creator: PublicKey, poolId: BN): PublicKey {
  const [pda] = PublicKey.findProgramAddressSync(
    [
      Buffer.from("pool"),
      creator.toBuffer(),
      poolId.toArrayLike(Buffer, "le", 8),
    ],
    PROGRAM_ID
  );
  return pda;
}

export function getVaultPda(pool: PublicKey): PublicKey {
  const [pda] = PublicKey.findProgramAddressSync(
    [Buffer.from("vault"), pool.toBuffer()],
    PROGRAM_ID
  );
  return pda;
}

export function getStatusLabel(status: PoolStatusType): "Open" | "Active" | "Completed" {
  if ("open" in status) return "Open";
  if ("active" in status) return "Active";
  return "Completed";
}

export function formatSol(lamports: BN | number): string {
  const val = typeof lamports === "number" ? lamports : lamports.toNumber();
  return (val / LAMPORTS_PER_SOL).toFixed(3).replace(/\.?0+$/, "");
}

export function shortenKey(key: PublicKey | string): string {
  const str = typeof key === "string" ? key : key.toBase58();
  return `${str.slice(0, 4)}...${str.slice(-4)}`;
}
