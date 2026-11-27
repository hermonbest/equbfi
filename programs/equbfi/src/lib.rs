use anchor_lang::prelude::*;
use anchor_lang::system_program;

declare_id!("sqBMpsDpiJvyP8hyt1MqLa1cc4JjYHtAd1njRzKxqbV");

pub const MAX_MEMBERS: usize = 10;
pub const MIN_CONTRIBUTION: u64 = 10_000_000; // 0.01 SOL
pub const MIN_ROUND_DURATION: i64 = 15; // 15 seconds for devnet/demo

#[program]
pub mod equbfi {
    use super::*;

    /// Creates a new Equb savings pool and auto-joins the creator as member 0.
    pub fn create_pool(
        ctx: Context<CreatePool>,
        pool_id: u64,
        max_members: u8,
        contribution: u64,
        round_duration: i64,
    ) -> Result<()> {
        require!(
            (2..=MAX_MEMBERS as u8).contains(&max_members),
            ErrorCode::InvalidMemberCount
        );
        require!(
            contribution >= MIN_CONTRIBUTION,
            ErrorCode::ContributionTooSmall
        );
        require!(
            round_duration >= MIN_ROUND_DURATION,
            ErrorCode::RoundDurationTooShort
        );

        let pool_key = ctx.accounts.pool.key();
        let creator_key = ctx.accounts.creator.key();

        let pool = &mut ctx.accounts.pool;
        pool.creator = creator_key;
        pool.pool_id = pool_id;
        pool.max_members = max_members;
        pool.contribution = contribution;
        pool.round_duration = round_duration;
        pool.current_round = 0;
        pool.round_deadline = 0;
        pool.status = PoolStatus::Open;
        pool.round_pot = 0;
        pool.forfeited_pot = 0;
        pool.bump = ctx.bumps.pool;
        pool.vault_bump = ctx.bumps.vault;

        // Auto-join creator as member 0
        pool.members.push(creator_key);
        pool.stakes.push(contribution);
        pool.paid_this_round.push(false);
        pool.defaulted.push(false);
        pool.has_won.push(false);
        pool.claimed.push(false);

        transfer_to_vault(
            &ctx.accounts.system_program,
            &ctx.accounts.creator,
            &ctx.accounts.vault,
            contribution,
        )?;

        emit!(PoolCreated {
            pool: pool_key,
            creator: creator_key,
            max_members,
            contribution,
            round_duration,
        });

        Ok(())
    }

    /// Joins an Open pool by paying the 1x contribution security stake.
    pub fn join_pool(ctx: Context<JoinPool>) -> Result<()> {
        let pool_key = ctx.accounts.pool.key();
        let member_key = ctx.accounts.member.key();
        let pool = &mut ctx.accounts.pool;

        require!(pool.status == PoolStatus::Open, ErrorCode::PoolNotOpen);
        require!(
            pool.members.len() < pool.max_members as usize,
            ErrorCode::PoolFull
        );
        require!(
            !pool.members.contains(&member_key),
            ErrorCode::AlreadyJoined
        );

        let contribution = pool.contribution;
        pool.members.push(member_key);
        pool.stakes.push(contribution);
        pool.paid_this_round.push(false);
        pool.defaulted.push(false);
        pool.has_won.push(false);
        pool.claimed.push(false);

        let member_count = pool.members.len() as u8;
        let activated = member_count == pool.max_members;
        let mut deadline = 0;

        if activated {
            let now = Clock::get()?.unix_timestamp;
            deadline = now
                .checked_add(pool.round_duration)
                .ok_or(ErrorCode::MathOverflow)?;
            pool.status = PoolStatus::Active;
            pool.round_deadline = deadline;
        }

        transfer_to_vault(
            &ctx.accounts.system_program,
            &ctx.accounts.member,
            &ctx.accounts.vault,
            contribution,
        )?;

        emit!(MemberJoined {
            pool: pool_key,
            member: member_key,
            member_count,
        });

        if activated {
            emit!(PoolActivated {
                pool: pool_key,
                round_deadline: deadline,
            });
        }

        Ok(())
    }

    /// Leaves an Open pool and refunds the member's security stake.
    pub fn leave_pool(ctx: Context<LeavePool>) -> Result<()> {
        let pool_key = ctx.accounts.pool.key();
        let member_key = ctx.accounts.member.key();
        let pool = &mut ctx.accounts.pool;

        require!(pool.status == PoolStatus::Open, ErrorCode::PoolNotOpen);

        let idx = pool
            .members
            .iter()
            .position(|&m| m == member_key)
            .ok_or(ErrorCode::NotAMember)?;

        // Creator can only leave if they are the last remaining member.
        if member_key == pool.creator && pool.members.len() > 1 {
            return err!(ErrorCode::CreatorCannotLeaveWithMembers);
        }

        let refund = *pool.stakes.get(idx).ok_or(ErrorCode::InvalidIndex)?;
        let vault_bump = pool.vault_bump;

        // Effects before interaction
        pool.members.remove(idx);
        pool.stakes.remove(idx);
        pool.paid_this_round.remove(idx);
        pool.defaulted.remove(idx);
        pool.has_won.remove(idx);
        pool.claimed.remove(idx);

        transfer_from_vault(
            &ctx.accounts.system_program,
            &ctx.accounts.vault,
            &ctx.accounts.member.to_account_info(),
            &pool_key,
            vault_bump,
            refund,
        )?;

        emit!(MemberLeft {
            pool: pool_key,
            member: member_key,
        });

        Ok(())
    }

    /// Pays the current round contribution (prior winners draw from their prepaid holdback stake).
    pub fn contribute(ctx: Context<Contribute>) -> Result<()> {
        let pool_key = ctx.accounts.pool.key();
        let member_key = ctx.accounts.member.key();
        let pool = &mut ctx.accounts.pool;

        require!(pool.status == PoolStatus::Active, ErrorCode::PoolNotActive);

        let idx = pool
            .members
            .iter()
            .position(|&m| m == member_key)
            .ok_or(ErrorCode::NotAMember)?;

        let already_paid = *pool
            .paid_this_round
            .get(idx)
            .ok_or(ErrorCode::InvalidIndex)?;
        require!(!already_paid, ErrorCode::AlreadyPaidThisRound);

        let contribution = pool.contribution;
        let has_won = *pool.has_won.get(idx).ok_or(ErrorCode::InvalidIndex)?;
        let mut from_wallet = contribution;

        if has_won {
            let stake = pool.stakes.get_mut(idx).ok_or(ErrorCode::InvalidIndex)?;
            let from_stake = (*stake).min(contribution);
            *stake = stake.checked_sub(from_stake).ok_or(ErrorCode::MathOverflow)?;
            from_wallet = contribution
                .checked_sub(from_stake)
                .ok_or(ErrorCode::MathOverflow)?;
        }

        let paid_flag = pool
            .paid_this_round
            .get_mut(idx)
            .ok_or(ErrorCode::InvalidIndex)?;
        *paid_flag = true;

        pool.round_pot = pool
            .round_pot
            .checked_add(contribution)
            .ok_or(ErrorCode::MathOverflow)?;

        let round = pool.current_round;

        transfer_to_vault(
            &ctx.accounts.system_program,
            &ctx.accounts.member,
            &ctx.accounts.vault,
            from_wallet,
        )?;

        emit!(ContributionPaid {
            pool: pool_key,
            member: member_key,
            round,
        });

        Ok(())
    }

    /// Permissionless instruction to slash a non-payer after round_deadline.
    /// Slashes min(stake, contribution) and forfeits the member's payout slot.
    pub fn slash_default(ctx: Context<SlashDefault>, member_index: u8) -> Result<()> {
        let pool_key = ctx.accounts.pool.key();
        let pool = &mut ctx.accounts.pool;

        require!(pool.status == PoolStatus::Active, ErrorCode::PoolNotActive);

        let now = Clock::get()?.unix_timestamp;
        require!(now > pool.round_deadline, ErrorCode::DeadlineNotPassed);

        let idx = member_index as usize;
        require!(idx < pool.members.len(), ErrorCode::InvalidIndex);

        let already_paid = *pool
            .paid_this_round
            .get(idx)
            .ok_or(ErrorCode::InvalidIndex)?;
        require!(!already_paid, ErrorCode::AlreadyPaidThisRound);

        let member_key = *pool.members.get(idx).ok_or(ErrorCode::InvalidIndex)?;
        let contribution = pool.contribution;

        let stake = pool.stakes.get_mut(idx).ok_or(ErrorCode::InvalidIndex)?;
        let slash_amount = (*stake).min(contribution);
        *stake = stake
            .checked_sub(slash_amount)
            .ok_or(ErrorCode::MathOverflow)?;

        pool.round_pot = pool
            .round_pot
            .checked_add(slash_amount)
            .ok_or(ErrorCode::MathOverflow)?;

        *pool
            .paid_this_round
            .get_mut(idx)
            .ok_or(ErrorCode::InvalidIndex)? = true;
        *pool
            .defaulted
            .get_mut(idx)
            .ok_or(ErrorCode::InvalidIndex)? = true;

        emit!(MemberSlashed {
            pool: pool_key,
            member: member_key,
            round: pool.current_round,
            slashed_amount: slash_amount,
        });

        Ok(())
    }

    /// Permissionless instruction to pay out the current round once all members are paid or slashed.
    /// Non-defaulted winners receive (pot - holdback); defaulted winners forfeit into forfeited_pot.
    pub fn payout_round(ctx: Context<PayoutRound>) -> Result<()> {
        let pool_key = ctx.accounts.pool.key();
        let pool = &mut ctx.accounts.pool;

        require!(pool.status == PoolStatus::Active, ErrorCode::PoolNotActive);
        require!(
            pool.paid_this_round.iter().all(|&paid| paid),
            ErrorCode::RoundIncomplete
        );

        let winner_idx = pool.current_round as usize;
        let expected_winner = *pool
            .members
            .get(winner_idx)
            .ok_or(ErrorCode::InvalidIndex)?;
        require!(
            ctx.accounts.winner.key() == expected_winner,
            ErrorCode::InvalidWinner
        );

        let total_available = pool
            .round_pot
            .checked_add(pool.forfeited_pot)
            .ok_or(ErrorCode::MathOverflow)?;
        let is_defaulted = *pool
            .defaulted
            .get(winner_idx)
            .ok_or(ErrorCode::InvalidIndex)?;
        let round = pool.current_round;
        let vault_bump = pool.vault_bump;

        let payout_amount: u64;
        if is_defaulted {
            pool.forfeited_pot = total_available;
            pool.round_pot = 0;
            payout_amount = 0;
        } else {
            let remaining_rounds = (pool.max_members as u64)
                .checked_sub(1)
                .and_then(|v| v.checked_sub(pool.current_round as u64))
                .ok_or(ErrorCode::MathOverflow)?;
            let desired_holdback = pool
                .contribution
                .checked_mul(remaining_rounds)
                .ok_or(ErrorCode::MathOverflow)?;
            let actual_holdback = total_available.min(desired_holdback);
            payout_amount = total_available
                .checked_sub(actual_holdback)
                .ok_or(ErrorCode::MathOverflow)?;

            let winner_stake = pool
                .stakes
                .get_mut(winner_idx)
                .ok_or(ErrorCode::InvalidIndex)?;
            *winner_stake = winner_stake
                .checked_add(actual_holdback)
                .ok_or(ErrorCode::MathOverflow)?;

            *pool
                .has_won
                .get_mut(winner_idx)
                .ok_or(ErrorCode::InvalidIndex)? = true;
            pool.round_pot = 0;
            pool.forfeited_pot = 0;
        }

        // Advance round and reset flags before CPI transfer (CEI)
        for paid in pool.paid_this_round.iter_mut() {
            *paid = false;
        }
        pool.current_round = pool
            .current_round
            .checked_add(1)
            .ok_or(ErrorCode::MathOverflow)?;

        let completed = pool.current_round == pool.max_members;
        if completed {
            pool.status = PoolStatus::Completed;
        } else {
            let now = Clock::get()?.unix_timestamp;
            pool.round_deadline = now
                .checked_add(pool.round_duration)
                .ok_or(ErrorCode::MathOverflow)?;
        }

        transfer_from_vault(
            &ctx.accounts.system_program,
            &ctx.accounts.vault,
            &ctx.accounts.winner.to_account_info(),
            &pool_key,
            vault_bump,
            payout_amount,
        )?;

        emit!(RoundPaidOut {
            pool: pool_key,
            winner: expected_winner,
            round,
            amount: payout_amount,
            forfeited: is_defaulted,
        });

        if completed {
            emit!(PoolCompleted { pool: pool_key });
        }

        Ok(())
    }

    /// Claims remaining security stake (and pro-rata forfeited_pot share if non-defaulted) after completion.
    pub fn claim_stake(ctx: Context<ClaimStake>) -> Result<()> {
        let pool_key = ctx.accounts.pool.key();
        let member_key = ctx.accounts.member.key();
        let pool = &mut ctx.accounts.pool;

        require!(
            pool.status == PoolStatus::Completed,
            ErrorCode::PoolNotCompleted
        );

        let idx = pool
            .members
            .iter()
            .position(|&m| m == member_key)
            .ok_or(ErrorCode::NotAMember)?;

        let already_claimed = *pool.claimed.get(idx).ok_or(ErrorCode::InvalidIndex)?;
        require!(!already_claimed, ErrorCode::AlreadyClaimed);

        let base_stake = *pool.stakes.get(idx).ok_or(ErrorCode::InvalidIndex)?;
        let is_defaulted = *pool.defaulted.get(idx).ok_or(ErrorCode::InvalidIndex)?;

        let mut bonus: u64 = 0;
        if !is_defaulted && pool.forfeited_pot > 0 {
            let unclaimed_eligible = pool
                .defaulted
                .iter()
                .zip(pool.claimed.iter())
                .filter(|(&d, &c)| !d && !c)
                .count() as u64;

            if unclaimed_eligible > 0 {
                bonus = pool
                    .forfeited_pot
                    .checked_div(unclaimed_eligible)
                    .ok_or(ErrorCode::MathOverflow)?;
                // Last eligible claimer receives any integer division remainder, leaving 0 dust.
                if unclaimed_eligible == 1 {
                    bonus = pool.forfeited_pot;
                }
                pool.forfeited_pot = pool
                    .forfeited_pot
                    .checked_sub(bonus)
                    .ok_or(ErrorCode::MathOverflow)?;
            }
        }

        let total_refund = base_stake
            .checked_add(bonus)
            .ok_or(ErrorCode::MathOverflow)?;
        let vault_bump = pool.vault_bump;

        *pool.stakes.get_mut(idx).ok_or(ErrorCode::InvalidIndex)? = 0;
        *pool.claimed.get_mut(idx).ok_or(ErrorCode::InvalidIndex)? = true;

        transfer_from_vault(
            &ctx.accounts.system_program,
            &ctx.accounts.vault,
            &ctx.accounts.member.to_account_info(),
            &pool_key,
            vault_bump,
            total_refund,
        )?;

        emit!(StakeClaimed {
            pool: pool_key,
            member: member_key,
            amount: total_refund,
        });

        Ok(())
    }

    /// Closes the Pool account to reclaim rent after all members have claimed (or if Open & empty).
    pub fn close_pool(ctx: Context<ClosePool>) -> Result<()> {
        let pool = &ctx.accounts.pool;
        let can_close_completed =
            pool.status == PoolStatus::Completed && pool.claimed.iter().all(|&c| c);
        let can_close_empty = pool.status == PoolStatus::Open && pool.members.is_empty();

        require!(
            can_close_completed || can_close_empty,
            ErrorCode::PoolCannotClose
        );

        Ok(())
    }
}

fn transfer_to_vault<'info>(
    system_program: &Program<'info, System>,
    from: &Signer<'info>,
    vault: &SystemAccount<'info>,
    amount: u64,
) -> Result<()> {
    if amount == 0 {
        return Ok(());
    }
    let cpi_ctx = CpiContext::new(
        system_program.to_account_info(),
        system_program::Transfer {
            from: from.to_account_info(),
            to: vault.to_account_info(),
        },
    );
    system_program::transfer(cpi_ctx, amount)
}

fn transfer_from_vault<'info>(
    system_program: &Program<'info, System>,
    vault: &SystemAccount<'info>,
    to: &AccountInfo<'info>,
    pool_key: &Pubkey,
    vault_bump: u8,
    amount: u64,
) -> Result<()> {
    if amount == 0 {
        return Ok(());
    }
    let seeds: &[&[u8]] = &[b"vault", pool_key.as_ref(), &[vault_bump]];
    let signer_seeds = &[seeds];
    let cpi_ctx = CpiContext::new_with_signer(
        system_program.to_account_info(),
        system_program::Transfer {
            from: vault.to_account_info(),
            to: to.clone(),
        },
        signer_seeds,
    );
    system_program::transfer(cpi_ctx, amount)
}

#[derive(Accounts)]
#[instruction(pool_id: u64)]
pub struct CreatePool<'info> {
    #[account(
        init,
        payer = creator,
        space = 8 + Pool::INIT_SPACE,
        seeds = [b"pool", creator.key().as_ref(), &pool_id.to_le_bytes()],
        bump
    )]
    pub pool: Account<'info, Pool>,
    #[account(
        mut,
        seeds = [b"vault", pool.key().as_ref()],
        bump
    )]
    pub vault: SystemAccount<'info>,
    #[account(mut)]
    pub creator: Signer<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct JoinPool<'info> {
    #[account(
        mut,
        seeds = [b"pool", pool.creator.as_ref(), &pool.pool_id.to_le_bytes()],
        bump = pool.bump
    )]
    pub pool: Account<'info, Pool>,
    #[account(
        mut,
        seeds = [b"vault", pool.key().as_ref()],
        bump = pool.vault_bump
    )]
    pub vault: SystemAccount<'info>,
    #[account(mut)]
    pub member: Signer<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct LeavePool<'info> {
    #[account(
        mut,
        seeds = [b"pool", pool.creator.as_ref(), &pool.pool_id.to_le_bytes()],
        bump = pool.bump
    )]
    pub pool: Account<'info, Pool>,
    #[account(
        mut,
        seeds = [b"vault", pool.key().as_ref()],
        bump = pool.vault_bump
    )]
    pub vault: SystemAccount<'info>,
    #[account(mut)]
    pub member: Signer<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct Contribute<'info> {
    #[account(
        mut,
        seeds = [b"pool", pool.creator.as_ref(), &pool.pool_id.to_le_bytes()],
        bump = pool.bump
    )]
    pub pool: Account<'info, Pool>,
    #[account(
        mut,
        seeds = [b"vault", pool.key().as_ref()],
        bump = pool.vault_bump
    )]
    pub vault: SystemAccount<'info>,
    #[account(mut)]
    pub member: Signer<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct SlashDefault<'info> {
    #[account(
        mut,
        seeds = [b"pool", pool.creator.as_ref(), &pool.pool_id.to_le_bytes()],
        bump = pool.bump
    )]
    pub pool: Account<'info, Pool>,
}

#[derive(Accounts)]
pub struct PayoutRound<'info> {
    #[account(
        mut,
        seeds = [b"pool", pool.creator.as_ref(), &pool.pool_id.to_le_bytes()],
        bump = pool.bump
    )]
    pub pool: Account<'info, Pool>,
    #[account(
        mut,
        seeds = [b"vault", pool.key().as_ref()],
        bump = pool.vault_bump
    )]
    pub vault: SystemAccount<'info>,
    /// CHECK: Validated in handler against pool.members[pool.current_round]
    #[account(mut)]
    pub winner: UncheckedAccount<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct ClaimStake<'info> {
    #[account(
        mut,
        seeds = [b"pool", pool.creator.as_ref(), &pool.pool_id.to_le_bytes()],
        bump = pool.bump
    )]
    pub pool: Account<'info, Pool>,
    #[account(
        mut,
        seeds = [b"vault", pool.key().as_ref()],
        bump = pool.vault_bump
    )]
    pub vault: SystemAccount<'info>,
    #[account(mut)]
    pub member: Signer<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct ClosePool<'info> {
    #[account(
        mut,
        close = creator,
        has_one = creator,
        seeds = [b"pool", pool.creator.as_ref(), &pool.pool_id.to_le_bytes()],
        bump = pool.bump
    )]
    pub pool: Account<'info, Pool>,
    #[account(mut)]
    pub creator: Signer<'info>,
}

#[account]
#[derive(InitSpace)]
pub struct Pool {
    pub creator: Pubkey,
    pub pool_id: u64,
    pub max_members: u8,
    pub contribution: u64,
    pub round_duration: i64,
    pub current_round: u8,
    pub round_deadline: i64,
    pub status: PoolStatus,
    #[max_len(10)]
    pub members: Vec<Pubkey>,
    #[max_len(10)]
    pub stakes: Vec<u64>,
    #[max_len(10)]
    pub paid_this_round: Vec<bool>,
    #[max_len(10)]
    pub defaulted: Vec<bool>,
    #[max_len(10)]
    pub has_won: Vec<bool>,
    #[max_len(10)]
    pub claimed: Vec<bool>,
    pub round_pot: u64,
    pub forfeited_pot: u64,
    pub bump: u8,
    pub vault_bump: u8,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, InitSpace)]
pub enum PoolStatus {
    Open,
    Active,
    Completed,
}

#[event]
pub struct PoolCreated {
    pub pool: Pubkey,
    pub creator: Pubkey,
    pub max_members: u8,
    pub contribution: u64,
    pub round_duration: i64,
}

#[event]
pub struct MemberJoined {
    pub pool: Pubkey,
    pub member: Pubkey,
    pub member_count: u8,
}

#[event]
pub struct MemberLeft {
    pub pool: Pubkey,
    pub member: Pubkey,
}

#[event]
pub struct PoolActivated {
    pub pool: Pubkey,
    pub round_deadline: i64,
}

#[event]
pub struct ContributionPaid {
    pub pool: Pubkey,
    pub member: Pubkey,
    pub round: u8,
}

#[event]
pub struct MemberSlashed {
    pub pool: Pubkey,
    pub member: Pubkey,
    pub round: u8,
    pub slashed_amount: u64,
}

#[event]
pub struct RoundPaidOut {
    pub pool: Pubkey,
    pub winner: Pubkey,
    pub round: u8,
    pub amount: u64,
    pub forfeited: bool,
}

#[event]
pub struct PoolCompleted {
    pub pool: Pubkey,
}

#[event]
pub struct StakeClaimed {
    pub pool: Pubkey,
    pub member: Pubkey,
    pub amount: u64,
}

#[error_code]
pub enum ErrorCode {
    #[msg("Member count must be between 2 and 10.")]
    InvalidMemberCount,
    #[msg("Contribution must be at least 0.01 SOL.")]
    ContributionTooSmall,
    #[msg("Round duration must be at least 15 seconds.")]
    RoundDurationTooShort,
    #[msg("Pool is not open for joining or leaving.")]
    PoolNotOpen,
    #[msg("Pool is already full.")]
    PoolFull,
    #[msg("User has already joined this pool.")]
    AlreadyJoined,
    #[msg("User is not a member of this pool.")]
    NotAMember,
    #[msg("Creator cannot leave while other members are in the pool.")]
    CreatorCannotLeaveWithMembers,
    #[msg("Pool is not active.")]
    PoolNotActive,
    #[msg("Member has already paid for this round.")]
    AlreadyPaidThisRound,
    #[msg("Round deadline has not passed yet.")]
    DeadlineNotPassed,
    #[msg("Not all members have paid or been slashed this round.")]
    RoundIncomplete,
    #[msg("Winner account does not match current round recipient.")]
    InvalidWinner,
    #[msg("Pool is not completed yet.")]
    PoolNotCompleted,
    #[msg("Stake has already been claimed.")]
    AlreadyClaimed,
    #[msg("Pool cannot be closed until all members claim or pool is empty.")]
    PoolCannotClose,
    #[msg("Invalid member index.")]
    InvalidIndex,
    #[msg("Arithmetic overflow or underflow.")]
    MathOverflow,
}
