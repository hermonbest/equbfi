import * as anchor from "@coral-xyz/anchor";
import { Program } from "@coral-xyz/anchor";
import { Equbfi } from "../target/types/equbfi";
import { assert } from "chai";

describe("equbfi", () => {
  const provider = anchor.AnchorProvider.env();
  anchor.setProvider(provider);

  const program = anchor.workspace.Equbfi as Program<Equbfi>;
  const LAMPORTS = anchor.web3.LAMPORTS_PER_SOL;
  const CONTRIBUTION = new anchor.BN(0.02 * LAMPORTS); // 0.02 SOL
  const ROUND_DURATION = new anchor.BN(15); // 15 seconds

  async function fundWallet(kp: anchor.web3.Keypair, sol = 1) {
    const tx = new anchor.web3.Transaction().add(
      anchor.web3.SystemProgram.transfer({
        fromPubkey: provider.wallet.publicKey,
        toPubkey: kp.publicKey,
        lamports: sol * LAMPORTS,
      })
    );
    await provider.sendAndConfirm(tx);
  }

  function getPoolPda(creator: anchor.web3.PublicKey, poolId: anchor.BN) {
    return anchor.web3.PublicKey.findProgramAddressSync(
      [
        Buffer.from("pool"),
        creator.toBuffer(),
        poolId.toArrayLike(Buffer, "le", 8),
      ],
      program.programId
    )[0];
  }

  function getVaultPda(pool: anchor.web3.PublicKey) {
    return anchor.web3.PublicKey.findProgramAddressSync(
      [Buffer.from("vault"), pool.toBuffer()],
      program.programId
    )[0];
  }

  async function assertVaultInvariant(
    poolPda: anchor.web3.PublicKey,
    vaultPda: anchor.web3.PublicKey
  ) {
    const pool = await program.account.pool.fetch(poolPda);
    const vaultBalance = await provider.connection.getBalance(vaultPda);
    const sumStakes = pool.stakes.reduce(
      (acc: anchor.BN, s: anchor.BN) => acc.add(s),
      new anchor.BN(0)
    );
    const expected = sumStakes.add(pool.roundPot).add(pool.forfeitedPot);
    assert.equal(
      vaultBalance.toString(),
      expected.toString(),
      "Vault invariant failed: balance != sum(stakes) + round_pot + forfeited_pot"
    );
  }

  it("Happy path: 3-member pool completes all rounds, claims stakes, and closes", async () => {
    const creator = anchor.web3.Keypair.generate();
    const m1 = anchor.web3.Keypair.generate();
    const m2 = anchor.web3.Keypair.generate();
    await Promise.all([fundWallet(creator), fundWallet(m1), fundWallet(m2)]);

    const poolId = new anchor.BN(1);
    const poolPda = getPoolPda(creator.publicKey, poolId);
    const vaultPda = getVaultPda(poolPda);

    // 1. Create pool (creator auto-joins)
    await program.methods
      .createPool(poolId, 3, CONTRIBUTION, ROUND_DURATION)
      .accounts({ pool: poolPda, vault: vaultPda, creator: creator.publicKey })
      .signers([creator])
      .rpc();
    await assertVaultInvariant(poolPda, vaultPda);

    // 2. Members join
    await program.methods
      .joinPool()
      .accounts({ pool: poolPda, vault: vaultPda, member: m1.publicKey })
      .signers([m1])
      .rpc();
    await assertVaultInvariant(poolPda, vaultPda);

    await program.methods
      .joinPool()
      .accounts({ pool: poolPda, vault: vaultPda, member: m2.publicKey })
      .signers([m2])
      .rpc();
    await assertVaultInvariant(poolPda, vaultPda);

    const members = [creator, m1, m2];

    // 3. Run 3 rounds
    for (let r = 0; r < 3; r++) {
      for (const m of members) {
        await program.methods
          .contribute()
          .accounts({ pool: poolPda, vault: vaultPda, member: m.publicKey })
          .signers([m])
          .rpc();
        await assertVaultInvariant(poolPda, vaultPda);
      }

      await program.methods
        .payoutRound()
        .accounts({ pool: poolPda, vault: vaultPda, winner: members[r].publicKey })
        .rpc();
      await assertVaultInvariant(poolPda, vaultPda);
    }

    // 4. Claim stakes
    for (const m of members) {
      await program.methods
        .claimStake()
        .accounts({ pool: poolPda, vault: vaultPda, member: m.publicKey })
        .signers([m])
        .rpc();
      await assertVaultInvariant(poolPda, vaultPda);
    }

    // Vault should be 0 lamports
    const finalVaultBalance = await provider.connection.getBalance(vaultPda);
    assert.equal(finalVaultBalance, 0);

    // 5. Close pool
    await program.methods
      .closePool()
      .accounts({ pool: poolPda, creator: creator.publicKey })
      .signers([creator])
      .rpc();
  });

  it("Default path: non-payer is slashed after deadline, forfeits payout, and non-defaulters split pot", async () => {
    const creator = anchor.web3.Keypair.generate();
    const defaulter = anchor.web3.Keypair.generate();
    const m2 = anchor.web3.Keypair.generate();
    await Promise.all([
      fundWallet(creator),
      fundWallet(defaulter),
      fundWallet(m2),
    ]);

    const poolId = new anchor.BN(2);
    const poolPda = getPoolPda(creator.publicKey, poolId);
    const vaultPda = getVaultPda(poolPda);

    await program.methods
      .createPool(poolId, 3, CONTRIBUTION, ROUND_DURATION)
      .accounts({ pool: poolPda, vault: vaultPda, creator: creator.publicKey })
      .signers([creator])
      .rpc();
    await program.methods
      .joinPool()
      .accounts({ pool: poolPda, vault: vaultPda, member: defaulter.publicKey })
      .signers([defaulter])
      .rpc();
    await program.methods
      .joinPool()
      .accounts({ pool: poolPda, vault: vaultPda, member: m2.publicKey })
      .signers([m2])
      .rpc();

    // Round 0: creator and m2 pay, defaulter does NOT pay
    await program.methods
      .contribute()
      .accounts({ pool: poolPda, vault: vaultPda, member: creator.publicKey })
      .signers([creator])
      .rpc();
    await program.methods
      .contribute()
      .accounts({ pool: poolPda, vault: vaultPda, member: m2.publicKey })
      .signers([m2])
      .rpc();

    // Wait for round_deadline (15s + buffer)
    await new Promise((res) => setTimeout(res, 17000));

    // Slash defaulter (index 1)
    await program.methods
      .slashDefault(1)
      .accounts({ pool: poolPda })
      .rpc();
    await assertVaultInvariant(poolPda, vaultPda);

    let poolState = await program.account.pool.fetch(poolPda);
    assert.isTrue(poolState.defaulted[1]);
    assert.equal(poolState.stakes[1].toString(), "0");

    // Payout round 0 to creator
    await program.methods
      .payoutRound()
      .accounts({ pool: poolPda, vault: vaultPda, winner: creator.publicKey })
      .rpc();
    await assertVaultInvariant(poolPda, vaultPda);

    // Round 1: defaulter's turn! creator (via holdback) and m2 pay; defaulter misses again
    await program.methods
      .contribute()
      .accounts({ pool: poolPda, vault: vaultPda, member: creator.publicKey })
      .signers([creator])
      .rpc();
    await program.methods
      .contribute()
      .accounts({ pool: poolPda, vault: vaultPda, member: m2.publicKey })
      .signers([m2])
      .rpc();

    await new Promise((res) => setTimeout(res, 17000));
    await program.methods
      .slashDefault(1)
      .accounts({ pool: poolPda })
      .rpc();
    await assertVaultInvariant(poolPda, vaultPda);

    // Payout round 1: defaulter forfeits payout into forfeited_pot
    await program.methods
      .payoutRound()
      .accounts({ pool: poolPda, vault: vaultPda, winner: defaulter.publicKey })
      .rpc();
    await assertVaultInvariant(poolPda, vaultPda);

    poolState = await program.account.pool.fetch(poolPda);
    assert.isTrue(poolState.forfeitedPot.gt(new anchor.BN(0)));

    // Round 2: creator and m2 pay, defaulter misses; m2 wins round 2 + forfeited_pot
    await program.methods
      .contribute()
      .accounts({ pool: poolPda, vault: vaultPda, member: creator.publicKey })
      .signers([creator])
      .rpc();
    await program.methods
      .contribute()
      .accounts({ pool: poolPda, vault: vaultPda, member: m2.publicKey })
      .signers([m2])
      .rpc();

    await new Promise((res) => setTimeout(res, 17000));
    await program.methods
      .slashDefault(1)
      .accounts({ pool: poolPda })
      .rpc();
    await program.methods
      .payoutRound()
      .accounts({ pool: poolPda, vault: vaultPda, winner: m2.publicKey })
      .rpc();
    await assertVaultInvariant(poolPda, vaultPda);

    // All members claim stakes (defaulter gets 0, creator & m2 get their stakes)
    for (const m of [creator, defaulter, m2]) {
      await program.methods
        .claimStake()
        .accounts({ pool: poolPda, vault: vaultPda, member: m.publicKey })
        .signers([m])
        .rpc();
      await assertVaultInvariant(poolPda, vaultPda);
    }

    const finalVaultBalance = await provider.connection.getBalance(vaultPda);
    assert.equal(finalVaultBalance, 0);
  });
});
