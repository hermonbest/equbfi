# EqubFi — Collateral-Protected Rotating Savings (ROSCA) on Solana

**One-liner:** Trustless group savings (*Equb* / ROSCA) on Solana with security stakes, winner holdbacks, and permissionless default protection.

## Deployed Contract (Solana Devnet)
- **Program ID:** `sqBMpsDpiJvyP8hyt1MqLa1cc4JjYHtAd1njRzKxqbV`
- **Explorer:** [View on Solana Explorer (Devnet)](https://explorer.solana.com/address/sqBMpsDpiJvyP8hyt1MqLa1cc4JjYHtAd1njRzKxqbV?cluster=devnet)

---

## Problem & Solution

Traditional rotating savings groups (*Equb*, *Tanda*, *Chama*) suffer from two major trust failures:
1. **Custody Risk:** A single organizer holds the group's cash and can mismanage or steal it.
2. **Early-Winner Default:** A member wins the pot in Round 1 and stops contributing in later rounds.

**EqubFi solves both on-chain:**
- **Non-Custodial Vault PDA:** Funds live in a program-controlled Solana Vault PDA (`["vault", pool]`), never in a human's wallet.
- **1x Security Stake:** Every member locks one round's contribution when joining.
- **Winner Holdback:** Early winners automatically prepay remaining rounds into their Vault stake (`holdback = contribution * remaining_rounds`), removing the incentive to walk away after winning early.
- **Permissionless `slash_default`:** If any member misses the `round_deadline`, anyone can call `slash_default` to forfeit their stake into `round_pot` and revoke their payout slot so the group never gets stuck.

---

## Project Structure

- `programs/equbfi/src/lib.rs` — Anchor Rust program (8 instructions: `create_pool`, `join_pool`, `leave_pool`, `contribute`, `slash_default`, `payout_round`, `claim_stake`, `close_pool`).
- `tests/equbfi.ts` — Anchor TypeScript tests (happy path + default/slash path + vault invariant checks).
- `app/` — Mobile-first Next.js + Tailwind + Solana Wallet Adapter frontend.
- `design.md` — Full state machine, PDA seeds, and vault invariant specification.

---

## Setup & Run Locally

### 1. Run the Frontend Web App
```bash
cd app
npm install --legacy-peer-deps
npm run dev
```
Open [http://localhost:3000](http://localhost:3000), switch your Phantom or Solflare wallet to **Devnet**, and create or join a pool.

### 2. Build & Test the Solana Program (Anchor 0.30.1)
```bash
anchor build
anchor test
```

---

## Known Limitations (Hackathon MVP)
1. **Devnet Currency:** Uses SOL on Devnet (`MIN_CONTRIBUTION = 0.01 SOL`, `MIN_ROUND_DURATION = 15s` for fast demos); production uses USDC (SPL Token) with day/week round durations.
2. **Pre-Win Default Shortfall:** If a member defaults *before* their payout turn, their 1x stake covers one missed round; subsequent missed rounds before their turn can leave the pot short by up to `1c` per round, while forfeiting their payout slot.
3. **Payout Order:** Currently follows join order; future versions will support creator-defined or VRF-randomized order.
