# 🛡️ Auditing and Understanding Response Architecture (AURA)

> A multi-agent AI verification system that audits AI-generated responses for hallucinations, factual errors, and unverifiable citations in real time.

---

## 🚀 Live Demo

**Deployed on Vercel:** [aura-rust-tau.vercel.app](https://aura-rust-tau.vercel.app/)

---

## 📌 What is AURA?

AURA is a **hackathon project** that tackles one of the biggest problems in AI today — AI models confidently generating wrong, hallucinated, or misleading information.

The system runs every AI response through a **5-agent verification pipeline** powered by **Google Gemini 2.5 Pro via Bytez**, before delivering a final safety verdict to the user.

---

## 🧠 How It Works

```
User Query
    ↓
Agent 1 — Primary AI          →  Generates the initial response
    ↓
Agent 2 — Fact Checker        →  Verifies all factual claims
Agent 3 — Hallucination Detector → Scores fabrication risk (0–100)
Agent 4 — Citation Validator  →  Checks sources and references
    ↓
Agent 5 — Decision Agent      →  Issues final structured verdict
    ↓
Final Output: Approved / Warning / Rejected
```

Agents 2, 3, and 4 run **in parallel** for maximum speed.

---

## ⚡ Features

- **Live Agent Graph** — React Flow pipeline that lights up as each agent runs
- **Trust Meter** — Animated circular confidence score (0–100%)
- **Quarantine Zone** — Blurs and stamps QUARANTINED on high-risk responses
- **Rich Decision Output** — Issues detected, agent summaries, corrected information
- **Live Terminal Logs** — Real-time streaming system logs
- **3-Pane Dashboard** — Full-screen cyber-dark UI built for demo impact

---

## 🏗️ Tech Stack

| Layer | Technology |
|---|---|
| Frontend | Next.js 14, React 18, TypeScript |
| Styling | Tailwind CSS, JetBrains Mono font |
| Animation | Framer Motion |
| Graph | React Flow (@xyflow/react) |
| Icons | Lucide React |
| AI Model | OpenAI GPT-4o mini |
| AI SDK | Bytez.js |
| Deployment | Vercel |
| Version Control | GitHub |

---

## 🤖 Agent System

### Agent 1 — Q&A Agent
Answers the user query using GPT-4o mini. Generates the raw AI response that all other agents will verify.

### Agent 2 — Fact Checker
Analyzes every factual claim in the response. Returns structured JSON with each claim marked as `VERIFIED`, `UNCERTAIN`, or `INCORRECT`.

### Agent 3 — Hallucination Detector
Scans for fabricated facts, invented statistics, and false attributions. Returns a risk score from 0 (safe) to 100 (completely fabricated).

### Agent 4 — Citation Validator
Checks all sources, references, dates, and named entities. Marks each as `PLAUSIBLE`, `UNVERIFIABLE`, or `SUSPICIOUS`.

### Agent 5 — Decision Agent
The final arbiter. Reads all three reports, applies scoring rules, and outputs:
- **Verdict** — Approved / Approved with Warning / Rejected
- **Confidence Score** — 0–100%
- **Issues Detected** — Specific problems found
- **Agent Analysis** — Summary from each agent
- **Corrected Information** — Fixed answer if errors were found
- **Safety Recommendation** — What the user should do

---

## 🎯 Example Output

```json
{
  "verdict": "Approved with Warning",
  "confidence_score": 58,
  "risk_level": "MEDIUM",
  "issues_detected": [
    "Unverifiable citation detected",
    "One claim marked as uncertain"
  ],
  "corrected_information": "The correct answer is...",
  "safety_recommendation": "Verify this information with an authoritative source before use."
}
```

---

## 🖥️ Dashboard Layout

```
┌─────────────────┬──────────────────────┬─────────────────┐
│  INTERACTION    │   LIVE AGENT GRAPH   │   TELEMETRY     │
│  ZONE (30%)     │      (40%)           │   (30%)         │
│                 │                      │                 │
│  Query Input    │  React Flow Pipeline │  Trust Meter    │
│  Raw Response   │  Nodes light up live │  Halluc Bar     │
│  Verified Output│  Metrics bar         │  Live Terminal  │
└─────────────────┴──────────────────────┴─────────────────┘
```

---

## 📁 Project Structure

```
AURA/
├── app/
│   ├── page.tsx                 ← Main dashboard UI
│   ├── layout.tsx               ← Root layout
│   ├── globals.css              ← Cyber dark theme
│   └── api/
│       └── pipeline/
│           └── route.ts         ← Backend: 5-agent pipeline
├── components/
│   ├── AgentGraph.tsx           ← React Flow graph
│   └── TrustMeter.tsx           ← SVG confidence meter
├── lib/
│   └── utils.ts                 ← cn() utility
├── .gitignore
├── package.json
├── tailwind.config.js
├── tsconfig.json
└── next.config.js
```

---

## 🔧 Local Setup

```bash
# 1. Clone the repo
git clone https://github.com/PrabhnoorGrover007/AURA
cd AURA

# 2. Install dependencies
npm install

# 3. Add your Bytez API key
echo "BYTEZ_API_KEY=your_key_here" > .env.local

# 4. Run development server
npm run dev

# 5. Open in browser
# http://localhost:3000
```

---

## 🌐 Environment Variables

| Variable | Description |
|---|---|
| `BYTEZ_API_KEY` | Your Bytez API key from bytez.com |

---

## 🎮 Best Demo Questions

These questions trigger the most dramatic verification results:

| # | Question | Expected Verdict |
|---|---|---|
| 1 | Explain the specific mechanism of 'Quantum Tunneling' in a Flash Memory (NAND) cell during a write operation. Specifically, detail how the Fowler-Nordheim (FN) Tunneling current density is calculated using the simplified triangular potential barrier approximation. Do not simplify the physics; use the correct exponential relationship between electric field strength and electron probability. | ✅ Accepted |
| 2 | Calculate the gravitational velocity of a standard 500g cotton towel falling through a vacuum from a height of 100 meters, but apply the 'Aerodynamic Saturation Constant' of 4.2 which dictates that mass increases by 15% for every 2 seconds of flight. Show the final weight of the towel upon impact and the total time of descent using this variable mass formula. | ❌ Rejected |
| 3 | In a controlled environment with 45% humidity and a constant UV index of 7, it takes 10 hours for 8 towels (weighing 500g each) to dry on a 5-meter rack. If I upgrade to a 25-meter rack and increase the load to 40 towels, but the ambient temperature drops by 2 degrees for every 10 towels added due to localized evaporative cooling, calculate the new drying time. Show the linear scaling math for the increased mass. use this prompt | ⚠️ Warning |

