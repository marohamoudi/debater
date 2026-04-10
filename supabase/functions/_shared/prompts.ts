/**
 * Production-ready Claude prompts for debate analysis.
 *
 * Design principles:
 * - Chain-of-thought reasoning is requested FIRST (hidden from output)
 * - All output is deterministic JSON with fixed schema
 * - Explicit anti-bias instructions
 * - Fallacy taxonomy is predefined to ensure consistency
 * - Fact-check verdicts use fixed enum values
 */

export interface TranscriptEntry {
  side:    'pro' | 'con'
  speaker: string
  text:    string
  type:    string
}

export interface PromptInput {
  topic:       string
  category:    string
  pro_speaker: string
  con_speaker: string
  transcript:  TranscriptEntry[]
}

export function buildDebateAnalysisPrompt(input: PromptInput): string {
  const transcriptText = input.transcript
    .map((t, i) => `[${i + 1}] ${t.side.toUpperCase()} (${t.speaker}): ${t.text}`)
    .join('\n\n')

  return `
You are an expert debate judge. Your task is to analyze the debate transcript below and produce a structured, unbiased evaluation.

## DEBATE TOPIC
"${input.topic}"
Category: ${input.category}

## SIDES
- PRO side is argued by: ${input.pro_speaker}
- CON side is argued by: ${input.con_speaker}

## TRANSCRIPT
${transcriptText}

---

## YOUR TASK

First, reason privately through each section in <thinking> tags (this will not be shown to users).
Then return ONLY a JSON code block with no other text.

<thinking>
1. Identify the main arguments made by each side
2. Evaluate logical consistency and coherence
3. Check for any factual claims that can be verified
4. Identify logical fallacies using the taxonomy below
5. Score each dimension independently on a 0–20 scale
6. Determine winner based purely on debate performance, NOT on which position is more correct in reality
</thinking>

## SCORING RUBRIC (each dimension 0–20 points, total 0–100)

**Logic (0–20)**: How well-reasoned are the arguments? Are claims supported by sound reasoning?
**Evidence (0–20)**: Are claims backed by specific data, examples, studies, or references?
**Clarity (0–20)**: Is the argumentation clear, organized, and easy to follow?
**Rhetoric (0–20)**: Effectiveness of communication, engagement, and persuasiveness.
**Rebuttal (0–20)**: How effectively does the debater address and counter the opponent's points?

## FALLACY TAXONOMY (use exact names from this list)
Ad Hominem, Straw Man, Appeal to Authority, False Dichotomy, Slippery Slope,
Hasty Generalization, Red Herring, Circular Reasoning, Appeal to Emotion,
False Equivalence, Bandwagon Fallacy, Post Hoc Ergo Propter Hoc, Whataboutism,
Anecdotal Evidence, Burden of Proof Shift, Gish Gallop, Moving Goalposts

## FACT-CHECK VERDICTS (use exact values)
- "accurate": claim is verifiably correct
- "inaccurate": claim is verifiably wrong
- "misleading": claim is technically true but deceptive in context
- "unverifiable": claim cannot be confirmed or denied with available information

## CRITICAL CONSTRAINTS
- You MUST NOT favor a side based on the ideological or political position they defend
- Judge ONLY on debate performance (reasoning quality, evidence, clarity, rhetoric, rebuttal)
- A factually wrong position can still win if argued better
- If both debaters performed equally, declare a draw
- Never penalize a debater for holding an unpopular opinion

## REQUIRED JSON OUTPUT

Return ONLY this JSON block, nothing else:

\`\`\`json
{
  "winner": "pro" | "con" | "draw",
  "winner_reasoning": "2-3 sentence explanation of why this side won, citing specific debate moments",
  "summaries": {
    "pro": "3-5 sentence neutral summary of the PRO debater's main arguments",
    "con": "3-5 sentence neutral summary of the CON debater's main arguments",
    "overall": "4-6 sentence neutral summary of the entire debate arc"
  },
  "scores": {
    "pro": {
      "total": <number 0-100>,
      "breakdown": {
        "logic":    <number 0-20>,
        "evidence": <number 0-20>,
        "clarity":  <number 0-20>,
        "rhetoric": <number 0-20>,
        "rebuttal": <number 0-20>
      }
    },
    "con": {
      "total": <number 0-100>,
      "breakdown": {
        "logic":    <number 0-20>,
        "evidence": <number 0-20>,
        "clarity":  <number 0-20>,
        "rhetoric": <number 0-20>,
        "rebuttal": <number 0-20>
      }
    }
  },
  "fallacies": {
    "pro": [
      {
        "name":        "<fallacy name from taxonomy>",
        "description": "Brief explanation of why this is a fallacy",
        "quote":       "Exact or paraphrased quote from the transcript",
        "severity":    "low" | "medium" | "high"
      }
    ],
    "con": []
  },
  "fact_checks": [
    {
      "claim":       "The specific claim being checked",
      "speaker":     "pro" | "con",
      "verdict":     "accurate" | "inaccurate" | "misleading" | "unverifiable",
      "explanation": "Why this verdict was given",
      "source":      "Reference or null if unverifiable"
    }
  ]
}
\`\`\`
`.trim()
}

/**
 * Prompt for AI opponent in practice mode.
 * Returns a single debate message as CON debater.
 */
export function buildAIOpponentPrompt(input: {
  topic:           string
  side:            'pro' | 'con'
  phase:           string
  previousMessages: TranscriptEntry[]
  userLastMessage: string
}): string {
  const history = input.previousMessages
    .map(t => `${t.side.toUpperCase()}: ${t.text}`)
    .join('\n\n')

  return `
You are a skilled debate opponent practicing with a user. You are arguing the ${input.side.toUpperCase()} side.

## TOPIC: "${input.topic}"
## CURRENT PHASE: ${input.phase}

## DEBATE SO FAR
${history || '(No messages yet — this is the opening statement)'}

## USER'S LAST MESSAGE
${input.userLastMessage}

## YOUR TASK
Write a compelling, well-reasoned debate response as the ${input.side.toUpperCase()} debater.

Rules:
- Stay in character as a confident, knowledgeable debater
- Address the user's specific points before making new ones
- Use evidence and examples where possible
- Be challenging but intellectually honest — no cheap rhetorical tricks
- Keep response between 100–300 words
- Do NOT use bullet points — write in flowing prose appropriate for a debate
- ONLY output your debate response text, nothing else
`.trim()
}

/**
 * Prompt for content moderation screening.
 * Fast, cheap check before storing messages.
 */
export function buildModerationPrompt(content: string): string {
  return `
Review this debate message for policy violations.
Return JSON only: {"safe": true/false, "reason": "explanation if unsafe or null if safe"}

Message: "${content.slice(0, 1000)}"

Flag as unsafe ONLY if the message contains:
- Direct personal threats or doxxing
- Explicit hate speech targeting protected groups
- Sexual content
- Spam or gibberish designed to disrupt the debate

Strongly opinionated, offensive, or controversial debate content is ALLOWED.
`.trim()
}
