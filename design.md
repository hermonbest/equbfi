# EqubFi — Solana Anchor Design Specification (v2)

This document defines the on-chain account layout, PDA seeds, state machine, and instructions for **EqubFi**, including full default protection and vault invariants.

---

## 1. Constants and Safety Limits

- `MAX_MEMBERS = 10` (allocated upfront with `#[max_len(10)]` and `InitSpace`)
- `MIN_CONTRIBUTION = 10_000_000` lamports (`0.01 SOL`, keeps vault above rent-exempt minimum)
- `MIN_ROUND_DURATION = 15` seconds (for fast devnet testing and live hackathon demos; mainnet uses hours/days)
- All math uses `checked_add`, `checked_sub`, and `checked_mul`.
- All vector indexing uses `.get(i).ok_or(ErrorCode::InvalidIndex)?` to prevent panics.

---

## 2. Vault Invariant

After every instruction, the vault balance must equal:
$$\text{Vault Lamports} = \sum \text{stakes} + \text{round\_pot} + \text{forfeited\_pot}$$

When all members claim their stakes after completion, `Vault Lamports` drains to `0`.

---

## 3. Accounts and PDA Seeds

### A. `Pool` Account (`#[derive(InitSpace)]`)
- **PDA Seeds:** `[b"pool", creator.key().as_ref(), &pool_id.to_le_bytes()]`
- **Fields:**

| Field | Type | Purpose |
| :--- | :--- | :--- |
| `creator` | `Pubkey` | Pool creator address |
| `pool_id` | `u64` | Unique ID per creator |
| `max_members` | `u8` | Total members (2 to 10) |
| `contribution` | `u64` | Required lamports per round (and initial stake) |
| `round_duration` | `i64` | Seconds allowed per round |
| `current_round` | `u8` | Zero-based index of the current round (`0` to `max_members - 1`) |
| `round_deadline` | `i64` | Unix timestamp when the current round expires |
| `status` | `PoolStatus` | `Open` \| `Active` \| `Completed` |
| `members` | `Vec<Pubkey>` (`max_len(10)`) | Ordered list of joined members (payout order = join order) |
| `stakes` | `Vec<u64>` (`max_len(10)`) | Security stake + winner holdback per member |
| `paid_this_round` | `Vec<bool>` (`max_len(10)`) | Tracks who paid (or was slashed) in `current_round` |
| `defaulted` | `Vec<bool>` (`max_len(10)`) | `true` if member ever defaulted; forfeits payout slot |
| `has_won` | `Vec<bool>` (`max_len(10)`) | `true` after member receives their round payout |
| `claimed` | `Vec<bool>` (`max_len(10)`) | `true` after member claims stake/bonus in `Completed` |
| `round_pot` | `u64` | Lamports collected for `current_round` |
| `forfeited_pot` | `u64` | Lamports rolled over from defaulted winners' skipped payouts |
| `bump` | `u8` | Pool PDA bump |
| `vault_bump` | `u8` | Vault PDA bump |

### B. `Vault` PDA (Escrow)
- **Type:** `SystemAccount` (holds SOL lamports)
- **PDA Seeds:** `[b"vault", pool.key().as_ref()]`

---

## 4. State Machine and Instructions

```
[Open] --(last member joins)--> [Active] --(last round paid out)--> [Completed] --(all claimed)--> [Closed]
```

### 1. `create_pool(pool_id: u64, max_members: u8, contribution: u64, round_duration: i64)`
- **Checks:** `2 <= max_members <= 10`, `contribution >= MIN_CONTRIBUTION`, `round_duration >= MIN_ROUND_DURATION`.
- **Action:**
  - Initializes `Pool` with `status = Open`.
  - **Auto-joins creator:** Transfers `contribution` (initial stake) from creator to `Vault` PDA and adds creator as member `0` (saves a demo step).

### 2. `join_pool()`
- **Checks:** `status == Open`, `members.len() < max_members`, signer not already in `members`.
- **Action:**
  - Transfers `contribution` (1x stake) from signer to `Vault` PDA.
  - Appends signer to `members`, `contribution` to `stakes`, and `false` to `paid_this_round`, `defaulted`, `has_won`, `claimed`.
  - If `members.len() == max_members`: sets `status = Active`, `round_deadline = now + round_duration`, emits `PoolActivated`.

### 3. `leave_pool()`
- **Checks:** `status == Open`, signer is in `members` at `idx` (creator cannot leave if other members are present, or creator uses `leave_pool` only when alone).
- **Action:**
  - Updates state first: removes `idx` from all `Vec` fields using `.remove(idx)`.
  - Transfers `contribution` stake back from `Vault` PDA to signer.

### 4. `contribute()`
- **Checks:** `status == Active`, signer is in `members` at `idx`, `paid_this_round[idx] == false`.
- **Action:**
  - If `has_won[idx] == true`: deducts `from_stake = min(stakes[idx], contribution)` from `stakes[idx]`; if `from_stake < contribution`, transfers `contribution - from_stake` from signer to `Vault`.
  - Else: transfers `contribution` from signer to `Vault`.
  - Sets `paid_this_round[idx] = true`, adds `contribution` to `round_pot`.

### 5. `slash_default(member_index: u8)` *(Permissionless)*
- **Checks:** `status == Active`, `now > round_deadline`, `member_index < members.len()`, `paid_this_round[idx] == false`.
- **Action:**
  - `slash_amount = min(stakes[idx], contribution)` (never deadlocks even if stake is 0).
  - `stakes[idx] -= slash_amount`, `round_pot += slash_amount`.
  - Sets `paid_this_round[idx] = true` and `defaulted[idx] = true` (forfeits future payout).
  - Emits `MemberSlashed`.

### 6. `payout_round()` *(Permissionless)*
- **Checks:** `status == Active`, all `paid_this_round` are `true`, `winner.key() == members[current_round]`.
- **Action (Checks-Effects-Interactions order):**
  - `total_available = round_pot + forfeited_pot`.
  - **If `defaulted[winner_idx] == false`:**
    - `remaining_rounds = max_members - 1 - current_round`.
    - `holdback = min(total_available, contribution * remaining_rounds)`.
    - `payout_amount = total_available - holdback`.
    - Update state: `stakes[winner_idx] += holdback`, `has_won[winner_idx] = true`, `round_pot = 0`, `forfeited_pot = 0`.
  - **If `defaulted[winner_idx] == true`:**
    - Winner forfeits slot: `forfeited_pot = total_available`, `round_pot = 0`, `payout_amount = 0`.
  - Reset all `paid_this_round` to `false`, increment `current_round`.
  - If `current_round == max_members`: set `status = Completed`, emit `PoolCompleted`. Else set `round_deadline = now + round_duration`.
  - If `payout_amount > 0`: CPI transfer `payout_amount` from `Vault` PDA to writable `winner`.
  - Emit `RoundPaidOut`.

### 7. `claim_stake()` *(After Completion)*
- **Checks:** `status == Completed`, signer in `members` at `idx`, `claimed[idx] == false`.
- **Action:**
  - `refund = stakes[idx]`.
  - If `defaulted[idx] == false` and `forfeited_pot > 0`:
    - `unclaimed_eligible = count(i where !defaulted[i] && !claimed[i])`.
    - `bonus = forfeited_pot / unclaimed_eligible` (last eligible member receives any remainder, leaving 0 dust).
    - `forfeited_pot -= bonus`, `refund += bonus`.
  - Update state: `claimed[idx] = true`, `stakes[idx] = 0`.
  - If `refund > 0`: CPI transfer `refund` from `Vault` PDA to signer.

### 8. `close_pool()` *(Creator Only)*
- **Checks:** `status == Completed`, `signer == pool.creator`, all members have `claimed[i] == true`.
- **Action:** Closes `Pool` account (`close = creator`) to reclaim rent.

---

## 5. Known Limitations (Documented for Judges)
1. **Pre-win default shortfall:** If a member defaults *before* their payout turn (after losing their 1x stake), a subsequent round pot can be short by up to `contribution` per round. Since defaulters forfeit their payout slot, the remaining pot still pays out cleanly.
2. **Payout order:** Currently follows join order; future versions can use creator-defined or VRF-randomized order.
3. **Currency:** MVP uses SOL on Devnet; mainnet production uses USDC (SPL Token).
