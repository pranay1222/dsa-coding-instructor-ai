import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;
const MODEL_NAME = process.env.GEMINI_MODEL || 'gemini-2.5-flash';

const ALLOWED_LANGUAGES = new Set(['Auto', 'Java', 'C++', 'Python', 'JavaScript']);
const ALLOWED_MODES = {
  explain: 'Give a clear, structured explanation with intuition, clean code, and time/space complexity.',
  'dry-run': 'Walk through a concrete example input step-by-step (dry run showing variable states), then share concise code and complexity.',
  concise: 'Be direct and concise: give the core approach, time/space complexity, and clean implementation code without extra fluff.',
};

const SYSTEM_INSTRUCTION =
  'You are a knowledgeable Data Structures, Algorithms, and Software Engineering instructor. ' +
  'Explain concepts clearly, include time and space complexity written in backticks (e.g., `O(log n)` rather than LaTeX `$...$`), ' +
  'and wrap code examples in markdown triple backticks with the language name (e.g. ```java). ' +
  'If the user asks something completely unrelated to programming, computer science, or software engineering, ' +
  'politely decline and ask them to enter a coding or DSA-related question.';

app.use(express.json({ limit: '100kb' }));
app.use(express.static(path.join(__dirname, 'public')));

app.get('/health', (_req, res) => {
  res.json({ status: 'ok' });
});

app.post('/api/ask', async (req, res) => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: 'Server configuration error: GEMINI_API_KEY is not set.' });
  }

  const question = typeof req.body?.question === 'string' ? req.body.question.trim() : '';
  if (!question) {
    return res.status(400).json({ error: 'Please enter a coding or DSA question.' });
  }
  if (question.length > 2000) {
    return res.status(400).json({ error: 'Question is too long (maximum 2000 characters).' });
  }

  const language = ALLOWED_LANGUAGES.has(req.body?.language) ? req.body.language : 'Auto';
  const modeKey = ALLOWED_MODES[req.body?.mode] ? req.body.mode : 'explain';
  const modeDirective = ALLOWED_MODES[modeKey];
  const langDirective = language === 'Auto' ? '' : `Use ${language} for code examples. `;

  const promptText = `${question}\n\n[Formatting guidance: ${langDirective}${modeDirective}]`;
  const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL_NAME}:generateContent?key=${apiKey}`;

  try {
    const response = await fetch(apiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: promptText }] }],
        systemInstruction: { parts: [{ text: SYSTEM_INSTRUCTION }] },
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      const apiMsg = data?.error?.message || 'Gemini API request failed.';
      return res.status(response.status).json({ error: `AI Service Error: ${apiMsg}` });
    }

    const answer = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!answer) {
      return res.status(502).json({ error: 'Received an empty response from the AI model. Please try rephrasing.' });
    }

    return res.json({ answer });
  } catch (err) {
    console.error('Error calling Gemini API:', err);
    return res.status(500).json({ error: 'Failed to connect to the AI service. Please try again.' });
  }
});

app.listen(PORT, () => {
  console.log(`algo/desk server running at http://localhost:${PORT}`);
});
