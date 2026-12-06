import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function sanitizeString(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function sanitizeStringArray(
  value: unknown,
  maxItems: number,
  maxItemLen: number
): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .slice(0, maxItems)
    .map((item) => sanitizeString(item, maxItemLen))
    .filter(Boolean);
}

function sanitizeIndexArray(value: unknown, maxLen: number): number[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((n): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 0 && n < maxLen)
    .slice(0, maxLen);
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });
  app.use(express.json({ limit: '64kb' }));

  // Health check
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, coachEnabled: Boolean(getGeminiClient()) });
  });

  // 1. Targeted Mistake Diagnosis ("Coach Me on This Miss")
  app.post('/api/coach/diagnose', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'Gemini Coach is not configured yet. Add GEMINI_API_KEY in Settings > Secrets to enable AI mistake diagnosis.',
      });
      return;
    }

    const examCode = sanitizeString(req.body?.examCode, 64);
    const domainName = sanitizeString(req.body?.domainName, 180);
    const prompt = sanitizeString(req.body?.prompt, 2000);
    const options = sanitizeStringArray(req.body?.options, 6, 500);
    const correctIndices = sanitizeIndexArray(req.body?.correctIndices, options.length);
    const userIndices = sanitizeIndexArray(req.body?.userIndices, options.length);
    const explanation = sanitizeString(req.body?.explanation, 1500);

    if (!prompt || options.length < 2 || correctIndices.length === 0) {
      res.status(400).json({ error: 'Invalid question payload for diagnosis.' });
      return;
    }

    const formattedOptions = options
      .map((opt, idx) => `${String.fromCharCode(65 + idx)}. ${opt}`)
      .join('\n');
    const chosenText =
      userIndices.length > 0
        ? userIndices.map((i) => `${String.fromCharCode(65 + i)} (${options[i]})`).join('; ')
        : 'None selected (missed/skipped)';
    const correctText = correctIndices
      .map((i) => `${String.fromCharCode(65 + i)} (${options[i]})`)
      .join('; ');

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Exam: ${examCode || 'IT Certification'} | Domain: ${domainName || 'Core Blueprint'}
Question: ${prompt}
Options:
${formattedOptions}

Learner chose: ${chosenText}
Correct answer: ${correctText}
Official rationale: ${explanation}

Diagnose this exact mistake concisely so the learner never falls for this exam trap again.`,
        config: {
          systemInstruction:
            'You are a strict, concise IT certification exam coach. Keep each JSON field to 1–2 crisp, technical sentences. Never pad or flatter.',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              whyWrongWasTempting: {
                type: Type.STRING,
                description:
                  'Why the learner choice looked plausible and the exact constraint it violates.',
              },
              decisiveRule: {
                type: Type.STRING,
                description:
                  'The single authoritative vendor rule that decides this scenario.',
              },
              eliminationCheck: {
                type: Type.STRING,
                description:
                  'A fast keyword cue to spot and eliminate the distractor in under 10 seconds.',
              },
              memoryHook: {
                type: Type.STRING,
                description: 'One short memorable rule-of-thumb sentence.',
              },
            },
            required: [
              'whyWrongWasTempting',
              'decisiveRule',
              'eliminationCheck',
              'memoryHook',
            ],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json({ diagnosis: parsed });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unable to reach Gemini Coach right now.';
      res.status(502).json({ error: message });
    }
  });

  // 2. Fresh Lookalike Practice Scenario Generator
  app.post('/api/coach/lookalike', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'Gemini Coach is not configured yet. Add GEMINI_API_KEY in Settings > Secrets to generate lookalike drills.',
      });
      return;
    }

    const examCode = sanitizeString(req.body?.examCode, 64);
    const domainName = sanitizeString(req.body?.domainName, 180);
    const prompt = sanitizeString(req.body?.prompt, 2000);
    const explanation = sanitizeString(req.body?.explanation, 1500);
    const examTrap = sanitizeString(req.body?.examTrap, 600);

    if (!prompt) {
      res.status(400).json({ error: 'Missing source question context.' });
      return;
    }

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Exam: ${examCode || 'IT Certification'} | Domain: ${domainName || 'Core Blueprint'}
Original missed scenario: ${prompt}
Core rule tested: ${explanation}
Exam trap: ${examTrap}

Create ONE brand-new, original single-select certification scenario (4 options, 1 correct index 0-3) testing the exact same underlying technical rule in a fresh enterprise situation.`,
        config: {
          systemInstruction:
            'You are a senior certification item writer. Author realistic, unambiguous 4-option single-select scenarios with clear per-option rationales. Return valid JSON matching the schema.',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              prompt: { type: Type.STRING },
              options: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              correctIndex: { type: Type.INTEGER },
              explanation: { type: Type.STRING },
              optionReasons: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              examTrap: { type: Type.STRING },
            },
            required: [
              'prompt',
              'options',
              'correctIndex',
              'explanation',
              'optionReasons',
              'examTrap',
            ],
          },
        },
      });

      const raw = JSON.parse((response.text ?? '{}').trim()) as {
        prompt?: string;
        options?: string[];
        correctIndex?: number;
        explanation?: string;
        optionReasons?: string[];
        examTrap?: string;
      };

      const options = Array.isArray(raw.options) ? raw.options.slice(0, 4) : [];
      const correctIdx =
        typeof raw.correctIndex === 'number' &&
        raw.correctIndex >= 0 &&
        raw.correctIndex < options.length
          ? raw.correctIndex
          : 0;

      if (!raw.prompt || options.length < 4) {
        res.status(502).json({ error: 'Generated scenario was incomplete. Please try again.' });
        return;
      }

      res.json({
        scenario: {
          prompt: raw.prompt,
          options,
          correctIndices: [correctIdx],
          explanation: raw.explanation ?? '',
          optionReasons:
            Array.isArray(raw.optionReasons) && raw.optionReasons.length === options.length
              ? raw.optionReasons
              : options.map((_, i) =>
                  i === correctIdx
                    ? 'Correct: satisfies all stated technical constraints.'
                    : 'Incorrect: fails a key requirement in the scenario.'
                ),
          examTrap: raw.examTrap ?? 'Check the exact scope and least-privilege requirement.',
        },
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unable to generate lookalike scenario.';
      res.status(502).json({ error: message });
    }
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/')) return next();
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CertForge server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
