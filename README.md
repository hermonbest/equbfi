# EqubFi

**Collateral-protected rotating savings (ROSCA / *Equb*) on Solana** — non-custodial group savings powered by security stakes, winner holdbacks, and permissionless default protection.

| Network | Program ID | Explorer |
| :--- | :--- | :--- |
| **Solana Devnet** | `sqBMpsDpiJvyP8hyt1MqLa1cc4JjYHtAd1njRzKxqbV` | [View on Solana Explorer](https://explorer.solana.com/address/sqBMpsDpiJvyP8hyt1MqLa1cc4JjYHtAd1njRzKxqbV?cluster=devnet) |

---

## Why EqubFi?

Traditional rotating savings groups (*Equb*, *Tanda*, *Chama*) break down around two trust failures:

1. **Custody Risk** — A single organizer holds the group's cash and can mismanage or steal it.
2. **Early-Winner Default** — A member wins the pot in Round 1 and stops contributing in later rounds.

EqubFi eliminates both on-chain:

- **Non-Custodial Vault PDA** — Funds live in a program-controlled Vault PDA (`["vault", pool]`), never in a human wallet.
- **1x Security Stake** — Every member locks one round's contribution when joining.
- **Winner Holdback** — Early winners automatically prepay remaining rounds into their Vault stake (`holdback = contribution × remaining_rounds`), removing the incentive to walk away early.
- **Permissionless `slash_default`** — If any member misses `round_deadline`, anyone can call `slash_default` to move their stake into `round_pot` and forfeit their payout slot so the pool never stalls.

---

## Architecture & Lifecycle

```text
[Open] ──(last member joins)──▶ [Active] ──(last round paid out)──▶ [Completed] ──(all claimed)──▶ [Closed]
```

**Vault Invariant** (preserved after every instruction):

```text
Vault Lamports = Σ stakes + round_pot + forfeited_pot
```

### Program Instructions (`programs/equbfi/src/lib.rs`)

| Instruction | Access | Description |
| :--- | :--- | :--- |
| `create_pool` | Creator | Initializes pool (`2–10` members, `≥ 0.01 SOL`, `≥ 15s` round) and auto-joins creator with 1x stake. |
| `join_pool` | Member | Deposits 1x security stake; activates pool when `max_members` is reached. |
| `leave_pool` | Member | Exits an `Open` pool and refunds the 1x stake. |
| `contribute` | Member | Pays the current round's contribution (deducts from winner holdback first if already won). |
| `slash_default` | Permissionless | Slashes an overdue member's stake into `round_pot` after `round_deadline` and forfeits their payout. |
| `payout_round` | Permissionless | Pays `round_pot` to the round winner (with holdback retained) or rolls it into `forfeited_pot` if defaulted. |
| `claim_stake` | Member | Withdraws remaining stake and pro-rata share of `forfeited_pot` once `Completed`. |
| `close_pool` | Creator | Closes the `Completed` pool once all stakes are claimed and reclaims rent. |

> For full account layouts, PDA seeds, and edge-case rules, see [`design.md`](./design.md).

---

## Project Structure

```text
.
├── programs/equbfi/src/lib.rs   # Anchor program (8 instructions + invariant logic)
├── tests/equbfi.ts              # Anchor TypeScript tests (happy path, slash path, invariants)
├── app/                         # Next.js 16 + Tailwind v4 + Solana Wallet Adapter frontend
├── design.md                    # Full state machine, PDA seeds, and vault invariant spec
└── Anchor.toml                  # Anchor 0.30.1 configuration (Devnet)
```

---

## Getting Started

### Prerequisites

- **Frontend:** Node.js & npm, plus Phantom or Solflare wallet switched to **Devnet**
- **Program (optional, for local build/test):** Rust, Solana CLI, and Anchor CLI `0.30.1`

### 1. Run the Web App

```bash
cd app
npm install --legacy-peer-deps
npm run dev
```

Open [http://localhost:3000](http://localhost:3000), connect your wallet on **Devnet**, and create or join a pool.

### 2. Build & Test the Solana Program

```bash
anchor build
anchor test
```

---

## Known Limitations (Hackathon MVP)

- **Devnet SOL:** Uses SOL on Devnet (`MIN_CONTRIBUTION = 0.01 SOL`, `MIN_ROUND_DURATION = 15s` for fast demos). Production targets SPL USDC with day/week round durations.
- **Pre-Win Default Shortfall:** If a member defaults *before* their payout turn, their 1x stake covers one missed round; subsequent missed rounds before their turn can leave the pot short by up to `1 × contribution` per round while forfeiting their payout slot.
- **Payout Order:** Currently follows join order; future versions will support creator-defined or VRF-randomized order.
