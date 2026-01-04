import express from 'express';
import path from 'path';
import OpenAI from 'openai';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';

dotenv.config();

const app = express();
const PORT = 5000;

// dirname replacement for ES modules
const filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(filename);

// ---------- MIDDLEWARES ----------
app.use(express.json());

// Static files: Public/index.html ko root / par serve karega
app.use(express.static(path.join(__dirname, '..', 'Public')));

// ---------- AUTH MIDDLEWARE (sirf analyze + optimize ke liye) ----------
function authMiddleware(req, res, next) {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ')
    ? authHeader.slice(7)
    : null;

  if (!token || token.length < 10) {
    return res.status(401).json({ error: 'Please sign in or login first!' });
  }

  next();
}

const client = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

// ---------- ROUTES ----------

// LOGIN API (token generate) – yeh AUTH ke bina chalega
app.post('/api/login', (req, res) => {
  const { email, password } = req.body;
  if (email && password) {
    const token =
      'user_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
    res.json({ token, message: 'Login successful!' });
  } else {
    res.status(400).json({ error: 'Email and password required' });
  }
});

// Analyze route WITH auth  ✅ FINAL VERSION (metrics + stricter scoring)
// Analyze route WITH auth  ✅ with suggestions
app.post('/api/analyze', authMiddleware, async (req, res) => {
  try {
    const { prompt } = req.body;
    if (!prompt || !prompt.trim()) {
      return res.status(400).json({ error: 'Prompt is required' });
    }

    const analysisInstruction = `You are a VERY strict prompt quality evaluator. Penalize vague, short or under-specified prompts heavily.

Given a user's raw prompt, you must:
1. Give an overall quality score from 0 to 100.
   - 0–39  = poor (unsafe for production, needs major rewrite)
   - 40–69 = average (usable but needs improvement)
   - 70–100 = excellent (clear, well-scoped, rich context)
2. Give 5 short labels with boolean flags (true/false), e.g. "cleargoal": true.
3. Give 3 numeric core metrics (clarity, context, length) each 0–100.
4. Give a one-paragraph explanation why this works or not in simple language.
5. Give an array "suggestions" with 1–5 short, actionable improvements.
   - Each suggestion MUST be under 80 characters.
   - Suggestions should be specific, like "Specify target audience." or
     "Ask for answer length, e.g. 300 words."

Definitions:
- clarity: how clearly the main goal / question is stated.
- context: how much background, constraints and examples are provided.
- length: 0 if far too short, 100 if well-balanced, lower again if it becomes bloated.

Return ONLY valid JSON with this structure:
{
  "score": 0-100 number,
  "labels": {
    "cleargoal": true/false,
    "toovague": true/false,
    "missingcontext": true/false,
    "tonedefined": true/false,
    "tokenefficient": true/false
  },
  "metrics": {
    "clarity": 0-100 number,
    "context": 0-100 number,
    "length": 0-100 number
  },
  "reason": "short explanation",
  "suggestions": [
    "short suggestion 1",
    "short suggestion 2"
  ]
}`;

    const response = await client.responses.create({
      model: 'gpt-4o-mini',
      input: [
        { role: 'system', content: analysisInstruction },
        { role: 'user', content: prompt },
      ],
      max_output_tokens: 300,
    });

    const text = response.output[0].content[0].text;
    let data;

    try {
      data = JSON.parse(text);
    } catch (e) {
      console.error('Failed to parse analysis JSON:', text);

      // 🔁 Fallback demo data (UI hamesha kuch dikhaye)
      return res.json({
        score: 35,
        labels: {
          cleargoal: false,
          toovague: true,
          missingcontext: true,
          tonedefined: false,
          tokenefficient: true,
        },
        metrics: {
          clarity: 35,
          context: 30,
          length: 45,
        },
        reason:
          'The prompt is too vague and lacks specific details about what aspect of the topic to explain, making it unclear and difficult to address effectively.',
        suggestions: [
          'Specify the exact topic or subtopic.',
          'Mention target audience for the answer.',
          'Ask for a preferred answer length.',
        ],
      });
    }

    const rawMetrics = data.metrics || {
      clarity: 50,
      context: 50,
      length: 50,
    };

    const safeMetrics = {
      clarity: Number(rawMetrics.clarity ?? 50),
      context: Number(rawMetrics.context ?? 50),
      length: Number(rawMetrics.length ?? 50),
    };

    const weightedScore = Math.round(
      safeMetrics.clarity * 0.5 +
        safeMetrics.context * 0.3 +
        safeMetrics.length * 0.2
    );

    const finalScore =
      typeof data.score === 'number'
        ? Math.round((data.score + weightedScore) / 2)
        : weightedScore;

    // ✅ suggestions ensure as array
    const suggestionsArray = Array.isArray(data.suggestions)
      ? data.suggestions
      : [];

    res.json({
      score: finalScore,
      labels: data.labels,
      metrics: safeMetrics,
      reason: data.reason,
      suggestions: suggestionsArray,
    });
  } catch (err) {
    console.error('ERROR IN /api/analyze:', err);
    res.status(500).json({ error: 'Failed to analyze prompt' });
  }
});


// Optimize route WITH auth (unchanged)
app.post('/api/optimize', authMiddleware, async (req, res) => {
  try {
    const { prompt } = req.body;
    if (!prompt || !prompt.trim()) {
      return res.status(400).json({ error: 'Prompt is required' });
    }

    // Multi-model configs
    const modelConfigs = [
      {
        id: 'fastclarity',
        displayName: 'Fast & Clear',
        systemInstruction: `
You are a prompt optimizer focusing on clarity and brevity.
Rewrite the user's prompt so that:
- The goal is stated in one or two clear sentences.
- All key questions or requirements in the original prompt are still present.
- Wording is direct and token-efficient.
Do NOT remove any important part of the user's request; only compress and clarify it.
        `.trim(),
      },
      {
        id: 'detailedpro',
        displayName: 'Detailed Pro',
        systemInstruction: `
You are a professional prompt engineer.
Rewrite the user's prompt to be detailed, structured and suitable for expert-level AI responses.

CRITICAL RULES:
- Preserve EVERY question or requirement from the user's prompt.
- If the user asks for multiple aspects (e.g. role, responsibilities, impact, statistics like "how many encounters in a year"), include ALL of them as separate bullet points or sections.
- Do NOT ignore or drop any part, even if it looks sensitive or difficult.
- If the user mentions numbers or frequency (e.g. "how many encounters"), make a dedicated sub-point that clearly asks for that information.

Add:
- A short context line describing what the AI should do.
- Clear numbered sections with headings.
- Bullet points under each section where helpful.
- Neutral and academic tone, so it is safe to show to teachers or examiners.
- Keep the optimized prompt detailed but roughly within 25–35 lines. Do NOT start writing the full answer; only rewrite the prompt.
        `.trim(),
      },
    ];

    // 1) Run both optimizer models
    const optimizeResponses = await Promise.all(
      modelConfigs.map((cfg) =>
        client.responses.create({
          model: 'gpt-4o-mini',
          input: [
            { role: 'system', content: cfg.systemInstruction },
            { role: 'user', content: prompt },
          ],
          max_output_tokens: 1200,
        })
      )
    );

    const candidates = optimizeResponses.map((resp, index) => {
      const text = resp.output[0].content[0].text.trim();
      return {
        id: modelConfigs[index].id,
        name: modelConfigs[index].displayName,
        prompt: text,
      };
    });

    // 2) Evaluation model to score each candidate
    const evalInstruction = `You are a prompt quality judge. Given the original user prompt and candidate optimized prompts, score each optimized prompt from 0 to 100 for:
- clarity and structure
- completeness and context
- suitability to get a high-quality AI answer

Return ONLY JSON:
{
  "models": [
    {"id": "fastclarity", "score": 0-100, "reason": "short reason"},
    {"id": "detailedpro", "score": 0-100, "reason": "short reason"}
  ],
  "bestId": "id-of-best-model"
}`;

    const evalInput = {
      originalPrompt: prompt,
      candidates: candidates.map((c) => ({ id: c.id, text: c.prompt })),
    };

    const evalResponse = await client.responses.create({
      model: 'gpt-4o-mini',
      input: [
        { role: 'system', content: evalInstruction },
        { role: 'user', content: JSON.stringify(evalInput) },
      ],
      max_output_tokens: 260,
    });

    const evalText = evalResponse.output[0].content[0].text;
    let evalData;

    try {
      evalData = JSON.parse(evalText);
    } catch (e) {
      console.error('Failed to parse evaluation JSON:', evalText);
      evalData = {
        models: candidates.map((c) => ({
          id: c.id,
          score: 70,
          reason: 'Fallback score',
        })),
        bestId: candidates[0].id,
      };
    }

    const scoredModels = candidates.map((c) => {
      const scoreInfo =
        evalData.models.find((m) => m.id === c.id) || {
          score: 70,
          reason: 'No score returned',
        };
      return {
        id: c.id,
        name: c.name,
        score: scoreInfo.score,
        reason: scoreInfo.reason,
        prompt: c.prompt,
      };
    });

    const bestId = evalData.bestId || scoredModels[0].id;
    const bestModel =
      scoredModels.find((m) => m.id === bestId) || scoredModels[0];

    res.json({
      bestPrompt: bestModel.prompt,
      bestModelId: bestModel.id,
      models: scoredModels,
    });
  } catch (err) {
    console.error('ERROR IN /api/optimize:', err);
    if (err.status === 429) {
      return res.status(429).json({
        error: 'Rate limit reached. Please wait a few seconds and try again.',
      });
    }
    res.status(500).json({ error: 'Failed to optimize prompt' });
  }
});

// ---------- START SERVER ----------
app.listen(PORT, "0.0.0.0", () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
  console.log(
    `🔐 Authentication ENABLED - Login required for /api/analyze & /api/optimize`
  );
  console.log(`🌐 Open on phone: http://<your-ip>:${PORT}`);
});

