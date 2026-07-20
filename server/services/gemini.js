// services/gemini.js
// Wraps the Google Gemini REST API.
// Gracefully stubs when GEMINI_API_KEY is not configured.

const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta';
const MODEL = 'gemini-1.5-flash';

const isConfigured = () => {
  const key = process.env.GEMINI_API_KEY;
  return key && key !== 'REPLACE_WITH_YOUR_GEMINI_KEY';
};

/**
 * Send a message to Gemini and get a response.
 * @param {string} userMessage - The user's latest message
 * @param {Array}  history     - Previous conversation [{ role, parts }]
 * @param {string} subjectContext - Optional subject name for system context
 * @returns {Promise<string>} Gemini's text response
 */
const chatWithGemini = async (userMessage, history = [], subjectContext = null) => {
  if (!isConfigured()) {
    return "⚠️ The AI Tutor isn't set up yet. Add your GEMINI_API_KEY to the .env file to enable it.";
  }

  const apiKey = process.env.GEMINI_API_KEY;
  const url = `${GEMINI_API_BASE}/models/${MODEL}:generateContent?key=${apiKey}`;

  // Build system instruction
  let systemInstruction =
    'You are Wavelength AI, a friendly and knowledgeable study assistant. ' +
    'Help students understand topics clearly, provide detailed explanations, and encourage effective study habits. ' +
    'Be concise but thorough. Use markdown formatting when helpful.';

  if (subjectContext) {
    systemInstruction += ` The student is currently studying: ${subjectContext}.`;
  }

  const contents = [
    ...history,
    { role: 'user', parts: [{ text: userMessage }] },
  ];

  const body = {
    system_instruction: { parts: [{ text: systemInstruction }] },
    contents,
    generationConfig: {
      temperature: 0.7,
      maxOutputTokens: 1024,
    },
  };

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(`Gemini API error: ${error?.error?.message || response.statusText}`);
  }

  const data = await response.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;

  if (!text) {
    throw new Error('No response from Gemini API.');
  }

  return text;
};

module.exports = { chatWithGemini };
