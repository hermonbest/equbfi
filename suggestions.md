# Hackathon Project Proposals and Analysis

This document contains researched project proposals for the **Dev3pack Global Hackathon (27–29 November 2026)**.
Each proposal is designed to solve a real, documented problem, pass the Dev3pack judging rubric, and compete for both the **$500 Ethiopia Local Track** and **Global Sponsor Tracks**.

---

## 1. Project Evaluation Framework

Every project concept in this document is tested against the four Dev3pack criteria:
1. **Product (30%):** Can a beginner build a working, clickable end-to-end prototype in 3 days?
2. **Use of Solana (25%):** Does the application break if you remove the blockchain?
3. **Problem and User (25%):** Is the problem real, painful, and explainable in 10 seconds?
4. **Presentation (20%):** Does the product produce an obvious, memorable demo under 3 minutes?

---

## 2. The 5 Researched Project Proposals

---

### Concept 1: EqubFi — Decentralized Inflation-Proof Rotating Savings (ROSCA)
*Target Tracks: Best Overall Solana ($5,000), Ethiopia Local Track ($500), Supabase ($100/member)*

#### A. One-Sentence Problem
> Traditional Ethiopian rotating savings groups (*Equb*) lose purchasing power to local currency inflation and suffer from organizer default and manual tracking disputes.

#### B. The Real-World Context
- In Ethiopia and East Africa, millions of people (especially women entrepreneurs, students, and merchants) save money through an **Equb** (community rotating savings pool).
- Every week or month, members contribute fixed cash. One member wins the pool each round.
- **Pain Points:** 
  1. Cash loses value quickly due to local currency inflation.
  2. The organizer can steal or mismanage the money.
  3. Members who receive their payout early sometimes stop paying future rounds.

#### C. The Solana Engine (What runs on-chain)
1. **Pool Contract (Escrow):** A smart contract locks USDC contributions automatically for each round.
2. **Transparent Rotation Schedule:** Round payout dates and winners are permanently recorded on-chain.
3. **Collateralized / Reputation Staking:** Members lock a small stake; payouts release automatically to the scheduled member via Solana smart contract.

#### D. The Essential Blockchain Test
*If we remove blockchain:* A regular bank account or SQL database cannot provide trustless custody without an intermediary taking custody of everyone's money. Solana provides non-custodial custody and inflation protection through USDC.

#### E. Feasibility for 3-Day Build
- **Frontend:** Clean web dashboard showing current round, countdown timer, pool balance, and member list.
- **Backend / Database:** Supabase for member profiles and email/phone notifications.
- **Solana Devnet:** Anchor escrow contract or SPL token escrow wallet that accepts deposits and triggers automated payouts.

---

### Concept 2: ZaraPay / HabeshaGig — Voice-Powered Milestone Escrow for Remote Freelancers
*Target Tracks: Best Overall Solana ($5,000), Ethiopia Local Track ($500), ElevenLabs ($1,197/member), Supabase ($100/member)*

#### A. One-Sentence Problem
> African freelancers cannot receive payments via PayPal or Stripe, while international clients fear paying upfront without verified milestones.

#### B. The Real-World Context
- Over 100,000 young Ethiopians work as digital freelancers (designers, coders, translators, data labelers).
- PayPal and Stripe do not allow incoming commercial payouts into Ethiopian bank accounts.
- Local banks force foreign currency conversion at official rates, reducing real earnings.
- Freelancers need non-custodial USDC payment links with trustless milestone escrows.

#### C. The ElevenLabs + Solana Engine
1. **Invoice by Voice (ElevenLabs):** A freelancer speaks or dictates an agreement: *"Invoice John $150 for logo design, two milestones of $75."* An AI voice agent structures the contract.
2. **Escrow Contract:** The client clicks a single link, deposits USDC into the Solana escrow contract.
3. **Milestone Verification & Release:** When milestone 1 is approved, the contract releases 50% USDC directly to the freelancer's Solana wallet in under 1 second.
4. **Voice Audio Receipts (ElevenLabs):** Both client and freelancer receive an audio settlement confirmation.

#### D. The Essential Blockchain Test
*If we remove blockchain:* Cross-border payments between the US/Europe and Ethiopia fail due to banking sanctions and lack of international payment rails. Solana provides instant settlement and trustless escrow.

#### E. Feasibility for 3-Day Build
- **Frontend:** Mobile-friendly dashboard with "Record Voice Agreement" button.
- **Integration:** ElevenLabs conversational or speech-to-text API + Supabase database.
- **Solana Devnet:** Standard 2-party milestone escrow contract on Solana Devnet.

---

### Concept 3: AgentCart / MicroBazaar — HTTP x402 Micropayment API Store for AI Agents
*Target Tracks: Best Agentic App on Solana, Best App Overall ($5,000), Ethiopia Local Track ($500)*

#### A. One-Sentence Problem
> AI agents cannot hold bank accounts or credit cards, making it impossible for them to buy individual API queries, local dataset access, or translation tasks autonomously.

#### B. The Real-World Context
- Dev3pack scheduled an official workshop on **x402 micropayments** on Wednesday, 25 November.
- The previous Dev3pack competition explicitly awarded **x402Warden**.
- In Africa, local digital creators and data providers (e.g. Amharic language datasets, local market price feeds) have no way to monetize their data globally to autonomous AI agents.

#### C. The Solana Engine (HTTP 402 + Solana)
1. An AI agent requests data from an endpoint: `GET /api/amharic-market-data`.
2. The server responds with `HTTP 402 Payment Required` and a Solana micro-price ($0.01 USDC).
3. The AI agent signs a sub-second Solana transaction from its embedded wallet.
4. The server verifies the on-chain signature and immediately streams the data.

#### D. The Essential Blockchain Test
*If we remove blockchain:* Traditional credit cards cannot process $0.005 or $0.01 payments because minimum credit card processing fees are $0.30. Solana sub-cent fees make true micropayments possible.

#### E. Feasibility for 3-Day Build
- **Backend:** Node.js Express server with x402 middleware.
- **Solana Devnet:** Solana Web3.js transaction verification.
- **Demo:** Split screen showing an AI agent terminal requesting paid data, receiving `402`, signing on Solana, and displaying the unlocked data in real time.

---

### Concept 4: VeriTrust — Voice-Verified Coffee & Agriculture Origin Protocol
*Target Tracks: Best Overall Solana ($5,000), ElevenLabs ($1,197/member), Firecrawl, Ethiopia Track ($500)*

#### A. One-Sentence Problem
> Premium Ethiopian coffee farmers receive low commodity prices because international buyers cannot verify direct trade origin and farmer compensation.

#### B. The Real-World Context
- Ethiopia is the birthplace of coffee (Yirgacheffe, Sidama, Harar).
- Specialty buyers want proof that beans are single-origin and that farmers received fair payment.
- Smallholder farmers do not have computers or crypto wallets, but they have basic phones.

#### C. The Solana + Voice Engine
1. **Farmer Audio Attestation (ElevenLabs):** A cooperative officer records the farmer's voice confirming batch delivery and price received.
2. **On-Chain Origin Hash:** Batch details, farm location, and voice recording hash are minted as a verifiable Solana token or digital receipt.
3. **Consumer Verification:** A coffee bag QR code lets global consumers scan, hear the translated farmer story via ElevenLabs, and see on-chain settlement records.

#### D. The Essential Blockchain Test
*If we remove blockchain:* Paper certificates and centralized databases are easily forged by middlemen in the export supply chain.

#### E. Feasibility for 3-Day Build
- High impact narrative, but slightly more complex data flow for a 3-day beginner build.

---

### Concept 5: PulseBounty — Micro-Survey & Public Sentiment Bounties on Solana
*Target Tracks: Best App Powered by Pollar ($500), Supabase ($100/member), Best Overall ($5,000)*

#### A. One-Sentence Problem
> Organizations cannot get verified survey feedback from emerging-market youth because traditional payment rails cannot send $0.20 micro-rewards.

#### B. The Real-World Context
- Pollar is a featured sponsor with a dedicated $500 track for polls and surveys.
- Researchers, startups, and NGOs need fast feedback from university students and consumers in developing markets.
- Students are willing to answer 3 questions for $0.25 USDC if settlement is instant and free.

#### C. The Solana Engine
1. Creator creates a poll and funds a USDC prize pool on Solana.
2. Verified users submit survey answers.
3. Solana smart contract or automated relayer pays $0.20 USDC directly to the respondent's wallet instantly upon completion.

#### D. The Essential Blockchain Test
*If we remove blockchain:* International payment rails cannot send twenty cents across borders without losing 100% of the value in bank fees.

#### E. Feasibility for 3-Day Build
- Very easy and fast to build. Low technical risk for a beginner.
- Matches Pollar sponsor track directly.

---

## 3. Comparison and Scoring Matrix

| Criterion | Concept 1: EqubFi (ROSCA) | Concept 2: ZaraPay (Freelance Escrow) | Concept 3: x402 Agent Store | Concept 4: VeriTrust (Coffee) | Concept 5: PulseBounty (Surveys) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Problem Urgency (25%)** | 9.5 / 10 | 10 / 10 | 8.5 / 10 | 8.0 / 10 | 8.0 / 10 |
| **Product Feasibility (30%)** | 9.0 / 10 | 9.0 / 10 | 8.5 / 10 | 7.0 / 10 | 9.5 / 10 |
| **Solana Necessity (25%)** | 9.5 / 10 | 9.5 / 10 | 10 / 10 | 8.5 / 10 | 9.5 / 10 |
| **Demo Impact (20%)** | 9.5 / 10 | 10 / 10 | 9.0 / 10 | 8.5 / 10 | 8.5 / 10 |
| **Local Track Fit (Ethiopia)** | Exceptional | Exceptional | Moderate | High | Moderate |
| **Sponsor Prize Stack** | Supabase ($100) | ElevenLabs ($1.1k) + Supabase ($100) | Agentic Track | ElevenLabs | Pollar ($500) + Supabase |
| **Total Estimated Score** | **94 / 100** | **96 / 100** | **89 / 100** | **80 / 100** | **88 / 100** |

---

## 4. Top Recommendation

### Primary Recommendation: **Concept 2 (ZaraPay / HabeshaGig — Voice-Powered Freelance Escrow)**
- **Why it wins:**
  1. Solves the #1 documented economic problem for Ethiopian tech youth: receiving international payments safely.
  2. Combines the **Ethiopia Local Track ($500)** + **Best Overall Solana ($5,000)** + **ElevenLabs Track ($1,197/person)** + **Supabase Track**.
  3. The demo is magic in a 2-minute video: A freelancer speaks an invoice, ElevenLabs structures the agreement, the foreign client clicks and deposits USDC, and the freelancer receives instant settlement.

### Secondary Recommendation: **Concept 1 (EqubFi — Decentralized Community Savings)**
- **Why it wins:**
  1. Massive cultural resonance in Ethiopia and Dev3pack's women/community focus.
  2. Direct precedent: *Commit* (habit staking) and *Afterlife* (inheritance) won top 3 in May 2026 with similar automated pool mechanics.


---

## 5. Globally-Framed Project Proposals (The Judges' Perspective)

International judges look for **massive market size**, **universal user friction**, and **cutting-edge Web3/AI meta**.
The following proposals remove hyper-local jargon and solve problems that any judge in Silicon Valley, London, or Singapore immediately understands.

---

### Concept 6: EchoWallet / VoxSol — Conversational Voice Agent for Frictionless Solana Payments
*Target Tracks: Best App Overall ($5,000), Best Agentic App, ElevenLabs ($1,197/member), Supabase ($100/member)*

#### A. One-Sentence Problem (Universal)
> Non-technical users abandon Web3 because wallet interfaces, public addresses, and manual swaps are complex and prone to expensive human error.

#### B. The Global Context (Why Judges Care)
- There are over 500 million crypto users, but 95% struggle with hex addresses, slippage settings, and signing raw transactions.
- Conversational AI (voice-first interfaces) is the proven future of human-computer interaction.
- Precedent: *ChickenPicks* won ElevenLabs prizes in May 2026 by using voice to replace complex forms. *FluxBot* won Hyperdrive Grand Prize ($50k) with conversational interaction.

#### C. The Solana + ElevenLabs Engine
1. **Natural Voice Input:** The user presses one microphone button and talks naturally:
   - *"Send 20 USDC to Sarah for dinner."*
   - *"What is my balance, and what was my last transaction?"*
   - *"Swap 0.2 SOL to USDC if SOL price is above $210."*
2. **AI Intent Parsing & Safety Guardrails:** The LLM translates speech into a precise Solana transaction payload.
3. **Voice Confirmation (ElevenLabs):** The ElevenLabs agent reads back the exact details out loud: *"You are sending 20 USDC to Sarah. Network fee is 0.00005 SOL. Confirm?"*
4. **Biometric / Single-Tap Signing:** User approves with one click or passkey.

#### D. The Essential Blockchain Test
*If we remove blockchain:* Traditional voice banking (Siri/Alexa bank skills) is locked behind closed bank silos and credit card fees. EchoWallet gives non-custodial, permissionless voice control over global digital dollars.

#### E. Feasibility for 3-Day Build
- **Frontend:** Ultra-clean, modern mobile-friendly interface with an animated voice wave.
- **AI Stack:** ElevenLabs Conversational / Speech API + Gemini/Claude API for transaction intent parsing.
- **Solana Devnet:** Solana Web3.js transaction builder executing real transfers on Devnet.

---

### Concept 7: PayFlow x402 — Machine-to-Machine Micropayment Proxy for Autonomous AI Agents
*Target Tracks: Best Agentic App on Solana, Best App Overall ($5,000), Dev3pack x402 Ecosystem*

#### A. One-Sentence Problem (Universal)
> Autonomous AI agents cannot hold credit cards or bank accounts, making it impossible for them to pay for paywalled APIs, live data feeds, or micro-services on demand.

#### B. The Global Context (Why Judges Care)
- The internet is rapidly filling with autonomous AI agents (coding agents, research bots, trading agents).
- Traditional payment rails (Stripe, Visa) require human identity and charge $0.30 minimum fees, which breaks machine micropayments.
- Dev3pack is hosting an official workshop on **x402 micropayments** on Wednesday, 25 November. Judges are actively looking for x402 use cases.

#### C. The Solana Engine (HTTP 402 Standard)
1. **The Request:** An autonomous agent requests premium data (e.g., real-time market sentiment or a web scraping query): `GET /api/deep-research`.
2. **The 402 Paywall:** PayFlow responds with `HTTP 402 Payment Required` with a price of `$0.005 USDC` and a Solana recipient address.
3. **Sub-Second Settlement:** The agent's embedded wallet signs a Solana micro-transaction in 400 milliseconds.
4. **Instant Unlock:** The PayFlow middleware detects the on-chain signature and streams the data immediately.

#### D. The Essential Blockchain Test
*If we remove blockchain:* You cannot execute a $0.005 payment with fiat banking. Solana is the only major chain with the throughput, sub-second finality, and sub-cent fees required for machine-to-machine economies.

#### E. Feasibility for 3-Day Build
- **Middleware:** Lightweight Node.js/Express proxy implementing the x402 standard.
- **Demo Dashboard:** Shows a live split-screen: Agent terminal making API calls on the left $\rightarrow$ Solana block explorer confirming 400ms micro-settlement on the right.

---

### Concept 8: TrustMile — Universal Milestone Escrow for the Global Remote Economy
*Target Tracks: Best App Overall ($5,000), Supabase ($100/member), Seeker Mobile*

#### A. One-Sentence Problem (Universal)
> Centralized freelance platforms charge 10%–20% in fees and hold worker earnings for two weeks, while direct contracts risk client non-payment.

#### B. The Global Context (Why Judges Care)
- The global freelance and remote contract market is worth over $500 Billion.
- Workers in Latin America, Eastern Europe, Asia, and Africa lose billions annually to intermediary cuts (Upwork, Fiverr) and international wire delays.
- A trustless, zero-fee milestone escrow is universally understood by any international judge.

#### C. The Solana Engine
1. **Contract Generation:** Client and freelancer agree on deliverables and milestones (e.g. Milestone 1: 50% deposit, Milestone 2: 50% completion).
2. **Non-Custodial Escrow:** Client deposits USDC into a Solana smart contract.
3. **Instant Milestone Release:** When client signs off on deliverables, USDC releases to the worker's wallet in 400 milliseconds with zero platform fees.
4. **Decentralized Dispute Resolver:** If disagreement occurs, trusted third-party arbiters review submitted work proof.

#### D. The Essential Blockchain Test
*If we remove blockchain:* Traditional escrow services require expensive legal contracts and multi-day wire transfers. Solana provides programmatic, trustless escrow with zero banking intermediaries.

#### E. Feasibility for 3-Day Build
- **Frontend:** Professional SaaS dashboard (Project Overview, Milestone Cards, Deposit/Release Buttons).
- **Backend:** Supabase for user profiles and contract metadata.
- **Solana Devnet:** Anchor milestone escrow contract on Devnet.
