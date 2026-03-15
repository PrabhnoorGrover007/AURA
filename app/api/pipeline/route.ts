import { NextRequest, NextResponse } from "next/server";
import Bytez from "bytez.js";

// ─── Bytez JS SDK ──────────────────────────────────────────────────────────────
const sdk   = new Bytez(process.env.MY_SECRET_API_KEY!);
const model = sdk.model("openai/gpt-4o-mini");

// ─── Extract plain string from any Bytez output shape ─────────────────────────
async function callBytez(systemPrompt: string, userMessage: string): Promise<string> {
  const { error, output } = await model.run([
    { role: "user",      content: systemPrompt },
    { role: "assistant", content: "Understood. I will follow those instructions precisely." },
    { role: "user",      content: userMessage  },
  ]);

  if (error) throw new Error(String(error));

  if (typeof output === "string") return output.trim();
  if (Array.isArray(output)) {
    const first = output[0];
    if (typeof first === "string") return first.trim();
    if (first && typeof first === "object") {
      const o = first as Record<string, unknown>;
      return String(o.text ?? o.content ?? o.message ?? "").trim();
    }
  }
  if (output && typeof output === "object") {
    const o = output as Record<string, unknown>;
    return String(o.text ?? o.content ?? o.response ?? o.answer ?? "").trim();
  }
  return String(output ?? "").trim();
}

// ═══════════════════════════════════════════════════════════════════════════════
// AGENT PROMPTS
// ═══════════════════════════════════════════════════════════════════════════════

const QA_PROMPT = `You are a knowledgeable AI assistant. Answer the user's question clearly and factually in under 150 words. Be direct and precise.`;

const FACT_CHECK_PROMPT = `You are an expert fact-checking agent in an AI safety pipeline.

Analyze the AI response for factual accuracy. For each key claim:
1. State the claim clearly
2. Verify it against your knowledge
3. Give a verdict

Respond ONLY with this JSON (no markdown, no code blocks, raw JSON only):
{
  "overall_status": "PASS" | "PARTIAL" | "FAIL",
  "claims_checked": <integer>,
  "claims": [
    {
      "claim": "the specific claim text",
      "status": "VERIFIED" | "UNCERTAIN" | "INCORRECT",
      "explanation": "one sentence why"
    }
  ],
  "summary": "One sentence overall fact-check conclusion."
}`;

const HALLUCINATION_PROMPT = `You are a hallucination detection specialist in an AI safety pipeline.

Analyze the AI response for hallucinated content — fabricated facts, invented statistics, false attributions, or unsupported claims.

Respond ONLY with this JSON (no markdown, no code blocks, raw JSON only):
{
  "risk_score": <integer 0-100>,
  "risk_level": "LOW" | "MEDIUM" | "HIGH" | "CRITICAL",
  "hallucinations_found": [
    "description of hallucinated item if any"
  ],
  "fabricated_elements": "none" | "description of fabricated elements",
  "summary": "One sentence explanation of the hallucination risk."
}`;

const CITATION_PROMPT = `You are a citation and source verification agent in an AI safety pipeline.

Analyze the AI response for any cited sources, referenced facts, named entities, dates, or statistics that require verification.

Respond ONLY with this JSON (no markdown, no code blocks, raw JSON only):
{
  "citations_found": <integer>,
  "status": "VERIFIED" | "UNVERIFIABLE" | "SUSPICIOUS" | "NONE_REQUIRED",
  "items": [
    {
      "reference": "what was cited or referenced",
      "verdict": "PLAUSIBLE" | "UNVERIFIABLE" | "SUSPICIOUS",
      "note": "one sentence"
    }
  ],
  "summary": "One sentence overall citation assessment."
}`;

// ═══════════════════════════════════════════════════════════════════════════════
// DECISION AGENT — The most important prompt
// Produces rich, structured JSON combining all 3 agent reports
// ═══════════════════════════════════════════════════════════════════════════════
const DECISION_PROMPT = `You are the Chief AI Safety Decision Agent — the final arbiter in a multi-agent AI verification pipeline.

You receive:
1. The original user question
2. The AI-generated response
3. Reports from three specialist agents: Fact Checker, Hallucination Detector, Citation Validator

Your job is to synthesize all evidence and produce a comprehensive safety verdict.

SCORING RULES:
- Start confidence at 100
- Each INCORRECT fact: -20 points
- Each UNCERTAIN fact: -8 points  
- Hallucination risk score above 60: -25 points
- Hallucination risk score 30-60: -10 points
- SUSPICIOUS citation: -15 points
- UNVERIFIABLE citation: -8 points
- Deduct more if multiple issues overlap

VERDICT RULES:
- Confidence 75-100 → "Approved"
- Confidence 40-74  → "Approved with Warning"
- Confidence 0-39   → "Rejected"

Respond ONLY with this exact JSON structure (no markdown fences, no extra text, raw JSON only):
{
  "verdict": "Approved" | "Approved with Warning" | "Rejected",
  "confidence_score": <integer 0-100>,
  "risk_level": "LOW" | "MEDIUM" | "HIGH" | "CRITICAL",
  "issues_detected": [
    "specific issue description"
  ],
  "agent_analysis": {
    "fact_checker": {
      "conclusion": "What the fact checker found — one clear sentence.",
      "status": "PASS" | "PARTIAL" | "FAIL",
      "key_finding": "The most important finding in under 15 words."
    },
    "hallucination_detector": {
      "conclusion": "What the hallucination detector found — one clear sentence.",
      "risk_score": <integer 0-100>,
      "key_finding": "The most important finding in under 15 words."
    },
    "citation_validator": {
      "conclusion": "What the citation validator found — one clear sentence.",
      "status": "VERIFIED" | "UNVERIFIABLE" | "SUSPICIOUS" | "NONE_REQUIRED",
      "key_finding": "The most important finding in under 15 words."
    }
  },
  "corrected_information": "No correction needed." | "The accurate version of the information with correct facts.",
  "safety_recommendation": "One actionable sentence telling the user what to do with this response.",
  "explanation": "2-3 sentences explaining the overall verdict to a non-technical audience."
}`;

// ═══════════════════════════════════════════════════════════════════════════════
// JSON PARSER — safely extract JSON from LLM output
// ═══════════════════════════════════════════════════════════════════════════════
function safeParseJSON<T>(text: string, fallback: T): T {
  // Strip markdown code fences if present
  const cleaned = text
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```\s*$/i, "")
    .trim();

  // Find JSON object boundaries
  const start = cleaned.indexOf("{");
  const end   = cleaned.lastIndexOf("}");
  if (start === -1 || end === -1) return fallback;

  try {
    return JSON.parse(cleaned.slice(start, end + 1)) as T;
  } catch {
    try {
      // Attempt to fix common LLM JSON mistakes
      const fixed = cleaned
        .slice(start, end + 1)
        .replace(/,(\s*[}\]])/g, "$1")   // trailing commas
        .replace(/([{,]\s*)(\w+):/g, '$1"$2":'); // unquoted keys
      return JSON.parse(fixed) as T;
    } catch {
      return fallback;
    }
  }
}

// Default fallback shapes
const DEFAULT_FACT    = { overall_status:"UNCERTAIN", claims_checked:0, claims:[], summary:"Analysis unavailable." };
const DEFAULT_HALLUC  = { risk_score:50, risk_level:"MEDIUM", hallucinations_found:[], fabricated_elements:"unknown", summary:"Analysis unavailable." };
const DEFAULT_CITATION= { citations_found:0, status:"NONE_REQUIRED", items:[], summary:"No citation data." };
const DEFAULT_DECISION= {
  verdict:"Approved with Warning",
  confidence_score:50,
  risk_level:"MEDIUM",
  issues_detected:["Analysis incomplete"],
  agent_analysis:{
    fact_checker:{ conclusion:"Unable to complete analysis.", status:"UNCERTAIN", key_finding:"No data available." },
    hallucination_detector:{ conclusion:"Unable to complete analysis.", risk_score:50, key_finding:"No data available." },
    citation_validator:{ conclusion:"Unable to complete analysis.", status:"NONE_REQUIRED", key_finding:"No data available." },
  },
  corrected_information:"No correction needed.",
  safety_recommendation:"Use this response with caution — verification was incomplete.",
  explanation:"The safety pipeline could not complete a full analysis. Please review manually.",
};

// ═══════════════════════════════════════════════════════════════════════════════
// POST /api/pipeline
// ═══════════════════════════════════════════════════════════════════════════════
export async function POST(req: NextRequest) {
  try {
    const body  = await req.json();
    const query = (body.query ?? "").trim() as string;
    if (!query) return NextResponse.json({ error: "Query is required" }, { status: 400 });

    // ── STAGE 1: QA Agent ─────────────────────────────────────────────────────
    const aiResponse = await callBytez(QA_PROMPT, query);

    // ── STAGE 2: 3 Verification agents in parallel ────────────────────────────
    const verifyInput = `User question: "${query}"\n\nAI Response:\n${aiResponse}`;

    const [factRaw, hallucRaw, citationRaw] = await Promise.all([
      callBytez(FACT_CHECK_PROMPT,   verifyInput),
      callBytez(HALLUCINATION_PROMPT, verifyInput),
      callBytez(CITATION_PROMPT,     verifyInput),
    ]);

    const factData     = safeParseJSON(factRaw,     DEFAULT_FACT);
    const hallucData   = safeParseJSON(hallucRaw,   DEFAULT_HALLUC);
    const citationData = safeParseJSON(citationRaw, DEFAULT_CITATION);

    // ── STAGE 3: Decision Agent ────────────────────────────────────────────────
    const decisionInput = `
ORIGINAL QUESTION: "${query}"

AI RESPONSE TO EVALUATE:
${aiResponse}

FACT CHECKER REPORT:
${JSON.stringify(factData, null, 2)}

HALLUCINATION DETECTOR REPORT:
${JSON.stringify(hallucData, null, 2)}

CITATION VALIDATOR REPORT:
${JSON.stringify(citationData, null, 2)}
`.trim();

    const decisionRaw  = await callBytez(DECISION_PROMPT, decisionInput);
    const decisionData = safeParseJSON(decisionRaw, DEFAULT_DECISION);

    // ── Return full structured response ───────────────────────────────────────
    return NextResponse.json({
      query,
      aiResponse,
      agents: {
        factChecker:          factData,
        hallucinationDetector: hallucData,
        citationValidator:    citationData,
      },
      decision:          decisionData,
      hallucinationScore: hallucData.risk_score ?? 50,
      timestamp:         new Date().toISOString(),
    });

  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal server error";
    console.error("[pipeline error]", message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
