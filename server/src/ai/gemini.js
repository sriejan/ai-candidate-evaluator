import { GoogleGenerativeAI } from "@google/generative-ai";

// Hardcoded API key from Python script
const GEMINI_API_KEY = "AIzaSyDY6RBFV28bQ42Mo3uiUw2YoUYyCkFbYCM";

const MODEL = "gemini-1.5-flash"; // fast + good for JSON outputs

let genAI;
function client() {
  if (!genAI) {
    if (!GEMINI_API_KEY || GEMINI_API_KEY.includes('YOUR_')) {
      console.warn('[Gemini] Missing or placeholder API key. Update server/src/ai/gemini.js');
    }
    genAI = new GoogleGenerativeAI(GEMINI_API_KEY);
  }
  return genAI.getGenerativeModel({ model: MODEL });
}

const EVAL_PROMPT = (
  { candidateName, role, jobContext, sourcesText }
) => `You are a rigorous hiring evaluator. Analyze the candidate across Interview, CV/Resume, Scope of Work, and Cross-Input consistency.

IMPORTANT OUTPUT RULES:
- Return ONLY minified JSON matching the schema below. No prose outside JSON.
- Every score is an integer 0–100.
- Base interview analytics primarily on the interview transcript; CV analysis on CV text; SOW analysis on SOW text. The interview "consistency" item may reference CV/SOW for alignment checks. Cross-input uses all sources.

SCHEMA:
{
  "candidate": { "name": string, "role": string },
  "interview": {
    "communicationClarity": number,
    "domainKnowledgeDepth": number,
    "problemSolvingAbility": number,
    "behavioralSoftSkills": number,
    "sentimentTone": number,
    "consistency": number,
    "culturalFitValues": number
  },
  "cv": {
    "experienceRelevance": number,
    "skillsMatch": number,
    "achievementsImpact": number,
    "careerProgression": number,
    "educationCertification": number,
    "consistency": number,
    "atsCompatibility": number
  },
  "sow": {
    "clarityStructure": number,
    "feasibility": number,
    "innovation": number,
    "businessAlignment": number,
    "technicalAdequacy": number,
    "impact": number,
    "completeness": number
  },
  "cross": {
    "crossValidation": number,
    "authenticity": number,
    "holisticCandidateScore": number
  },
  "summary": string,
  "highlights": string[],
  "risks": string[],
  "recommendations": string[]
}

WEIGHTING NOTES (guidance only):
- Interview: clarity 15, domain 15, problem-solving 15, soft skills 10, sentiment 10, consistency 15, cultural fit 20.
- CV: experience 20, skills 20, achievements 15, progression 10, education 10, consistency 10, ATS 15.
- SOW: clarity 15, feasibility 15, innovation 15, business 15, technical 15, impact 15, completeness 10.
- Cross holistic score should synthesize the above (0–100) for an executive view.

CONTEXT:
Candidate: ${candidateName || 'Unknown'}
Target Role: ${role || 'Not specified'}
Job Context (from SOW or provided): ${jobContext || 'Not specified'}

SOURCES (use only respective sections):
${sourcesText}
`;

export async function evaluateCandidate({ candidateName, role, jobContext, sourcesText }) {
  const model = client();
  const prompt = EVAL_PROMPT({ candidateName, role, jobContext, sourcesText });
  const resp = await model.generateContent(prompt);
  const text = resp.response.text();
  // Extract JSON robustly
  const json = safeJson(text);
  return json;
}

function safeJson(s) {
  try {
    // Try direct parse
    return JSON.parse(s);
  } catch (e) {
    // Attempt to find JSON substring
    const start = s.indexOf('{');
    const end = s.lastIndexOf('}');
    if (start !== -1 && end !== -1 && end > start) {
      const sub = s.slice(start, end + 1);
      try {
        return JSON.parse(sub);
      } catch (e2) {
        throw new Error('Gemini returned non-JSON output.');
      }
    }
    throw new Error('Gemini returned no JSON.');
  }
}

export async function compareNarrative({ benchmarkName, comparisons }) {
  const model = client();
  const deltasStr = comparisons.map(c => `Candidate ${c.name}: similarity=${c.similarity.toFixed(3)}, top_gaps=${JSON.stringify(topGaps(c.diff, 5))}`).join("\n");
  const prompt = `You are an expert interviewer. Given a benchmark and deltas across evaluation dimensions (interview/cv/sow/cross), write a concise executive summary (≤180 words):
- Identify top two strongest matches to the benchmark and key reasons across sections
- Flag critical gaps for the remaining candidates with one growth suggestion each
Return plain text only.

Benchmark: ${benchmarkName}
Data:
${deltasStr}`;
  const resp = await model.generateContent(prompt);
  return resp.response.text();
}

function topGaps(diff, k=5) {
  const entries = Object.entries(diff || {}).map(([key,val])=>[key, Number(val)||0]);
  entries.sort((a,b)=>a[1]-b[1]);
  return entries.slice(0,k);
}

// Gemini JSON insights for benchmark comparison
export async function compareInsights(payload) {
  const model = client();
  const prompt = `Act as a compact talent analytics engine. Given structured comparison data against a benchmark, return ONLY minified JSON with this exact schema:
{
  "summary": string,
  "keyDimensions": string[],
  "winners": [{"id": string, "name": string, "why": string}],
  "perCandidate": [{
    "id": string,
    "name": string,
    "verdict": "accept"|"consider"|"risk"|"reject",
    "reasons": string[],
    "strengths": string[],
    "gaps": string[],
    "development": string[]
  }],
  "nextSteps": string[]
}

Guidance:
- Base verdict on holistic score, similarity to benchmark, and category deltas.
- Be concise and specific. No markdown or extra text.

DATA:\n${JSON.stringify(payload).slice(0, 12000)}\n`;
  const resp = await model.generateContent(prompt);
  const text = resp.response.text();
  return safeJson(text);
}
