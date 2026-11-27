# Hackathon Knowledge and Winning Patterns

This document records research, judging rubrics, winner case studies, and strategic execution principles for the **Dev3pack Global Hackathon**.

---

## 1. Key Event Information (Dev3pack Global Hackathon 2026)

- **Dates:** 27–29 November 2026 (Application deadline: 26 November 2026).
- **Format:** Hybrid worldwide.
- **Your Specific Location:** Addis Ababa build station (Ethiopia).
- **Prizes & Pathways:**
  - $15,000+ total cash prizes.
  - $5,000 Best App Overall on Solana.
  - **$500 Local Track Prize (Ethiopia)**.
  - Solana Mobile (Seeker phone prizes).
  - Sponsor tracks (ElevenLabs, Supabase, Firecrawl, Pollar, Byte).
  - The Bridge Accelerator entry (starts 7 December 2026).

---

## 2. Dev3pack Official Judging Rubric

Every project receives scores based on four core criteria:

| Criterion | Weight | Requirement |
| :--- | :--- | :--- |
| **Product** | **30%** | The product works end-to-end. A judge can click and test it. Figma mockups and slide decks fail. |
| **Use of Solana** | **25%** | Solana is non-negotiable. If the app functions identically on a normal SQL database, points are lost. |
| **Problem and User** | **25%** | The problem is real, painful, and explained in one sentence for a specific user group. |
| **Presentation** | **20%** | A clean video demo under 3 minutes showing problem, demo, architecture, and team. |

### Two-Stage Review Process
1. **Stage 1:** Initial scoring across all submitted projects.
2. **Stage 2:** The top 100 projects undergo code inspection, founder-market fit review, and live demo verification.

---

## 3. The Core Winning Formula

Winning projects do not win because they use complex code.
They follow this formula:

$$\text{Problem} \longrightarrow \text{Product} \longrightarrow \text{Proof} \longrightarrow \text{Adoption}$$

1. **Problem:** A real person has a real difficulty.
2. **Product:** A focused tool that solves that difficulty.
3. **Proof:** An end-to-end working demonstration on devnet.
4. **Adoption:** Clear evidence that people need it and will use it.

### The Essential Blockchain Test
Ask this question before writing code:
> **"If I remove the blockchain, does the product lose a fundamental capability?"**
- If yes: The integration is legitimate (e.g. non-custodial inheritance, micro-staking, cross-border settlement, trustless escrow).
- If no: The integration is superficial.

---

## 4. Case Studies: What Actually Won Dev3pack (May 2026)

| Rank / Track | Project | Mechanism | Why It Won |
| :--- | :--- | :--- | :--- |
| **1st Overall** | **Afterlife** | Non-custodial crypto inheritance with an inactive check-in timer. | Clear real-world problem. Automated on-chain execution on devnet. Anyone understands it immediately. |
| **2nd Overall** | **Protocol 01 (Styx)** | Privacy-focused Solana protocol using zero-knowledge proofs. | Deep technical engineering solving a fundamental infrastructure need. |
| **3rd Overall** | **Commit** | Habit-staking protocol. Users lock USDC behind habits; AI verifies check-in photos. | Simple human incentive. Easy to understand without knowing blockchain first. |
| **Special** | **x402Warden** | x402 micropayments implementation. | Built directly on a technology the competition actively promoted. |
| **Mobile 1st** | **Study Chain** | Mobile-first educational and credential platform. | Optimized for mobile UX and student workflow. |
| **Mobile 2nd** | **Kumupay** | Mobile payment integration. | Fast real-world transactions on Solana Mobile. |
| **Mobile 3rd** | **GEODROP** | Location-based drop and discovery app. | Strong mobile-native mechanics for Seeker phone. |
| **Voice / AI** | **ChickenPicks** | Voice-driven soccer prediction pools using ElevenLabs + Privy OTP wallet. | Built solo. Eliminated crypto confusion with voice and seedless login. |

---

## 5. Lessons from Regional and Emerging Market Winners

- **WestToEast (1st Place, Bitcoin++ Nairobi):** Built a Lightning bridge between West African CFA francs and Kenyan shillings.
  - **Lesson:** Solving a real, local financial pain point in Africa beats building a generic global product.
- **empower_fi (1st Place, Dev3pack LATAM):** Monthly check-in credit records for women microentrepreneurs.
  - **Lesson:** Practical financial inclusion for underserved groups scores very high with Dev3pack judges.

---

## 6. Official Bootcamp Advice and Operational Rules

1. **Validate Before Building:**
   - Review past Solana and Colosseum project directories and MagicBlock ideas.
   - Find gaps in existing products rather than rebuilding what already exists.
2. **Build from Personal Experience and Local Context:**
   - Do not pick a random idea. Solve a problem you, your network, or people in your city (Addis Ababa / Ethiopia) personally face.
   - You must be excited to use the product yourself.
3. **Build a Usable Product, Not Just a Program:**
   - A raw Rust program on Github is not enough. Deliver a product that attracts real users and has a path to generate revenue.
   - High-value examples: stablecoin payments/subscriptions, real-world asset provenance, AI-agent mini-apps with guardrails, or consumer tools.
4. **Devnet Deployment is Mandatory:**
   - A verified deployed program address on Solana DevNet is required for certification and submission verification.
5. **Complete Logistics Early:**
   - Submit your application and claim AI credits before the build window opens.
   - Existing codebases are permitted as long as you add new features during the hackathon.
6. **Leverage the In-Person Community:**
   - Attend the Addis Ababa station if possible to build connections, find teammates, and get immediate feedback.

---

## 7. Recommended Execution Strategy (27–29 November)

Do not build five partial features. Build **one complete workflow** end-to-end:

1. **Problem Selection:** State the user and problem in one clear sentence (under 10 seconds to grasp).
2. **Single Core Flow:**
   - User opens the app.
   - User performs the central action.
   - Solana smart contract / transaction executes.
   - Verifiable result appears on screen.
3. **Stack Sponsor & Regional Tracks:**
   - Primary: Best Overall Solana App.
   - Local: **Ethiopia Track ($500)** (high win probability).
   - Sponsor: ElevenLabs (Voice) or Supabase (Backend/Auth).
4. **Investor-Quality 3-Minute Video:**
   - 0:00–0:30: Real problem and specific user.
   - 0:30–2:00: Live working software demonstration.
   - 2:00–2:30: Solana architecture and devnet transactions.
   - 2:30–3:00: Local relevance, traction plan, and next steps.
