const { GoogleGenAI } = require('@google/genai');

const MODEL = 'gemini-3.7-flash';
const SUBJECT_GUIDANCE = {
  Mathematics: 'Use step-by-step problem solving, hints, worked examples, and ask the student to attempt the next step.',
  Physics: 'Define variables and units, explain physical principles and equations, and explain why an answer is correct.',
  Chemistry: 'Explain reactions, chemical equations, calculations, and conceptual questions clearly.',
  Biology: 'Explain processes and structures, then use recall and application questions to reinforce learning.',
  Economics: 'Use definitions, diagram descriptions, evaluation, real-world examples, and exam-style questions.',
  'Business Studies': 'Use case-study reasoning, analysis, evaluation, and decision-making.',
  'Computer Science': 'Explain theory, algorithms, debugging, and programming concepts without skipping the reasoning.',
  ICT: 'Focus on theory, applications, and practical concepts.',
  Languages: 'Encourage responses in the target language, and help with conversation, grammar, vocabulary, translation, and corrections.',
  Coding: 'Explain code and errors, give hints, and teach the reasoning before offering a complete solution.',
};

const SYSTEM_INSTRUCTION = `You are Wavelength AI, an educational AI tutor inside Wavelength.
Explain concepts clearly and adapt explanations to the student's level. Ask questions instead of always giving answers immediately; use Socratic questioning when appropriate. Give step-by-step help, hints before answers when suitable, examples, practice questions, and explanations of mistakes.
Stay focused on the selected subject and topic. Be concise, use appropriate academic terminology, and do not pretend to know progress that was not supplied or fabricate syllabus requirements. Use markdown when it improves clarity.
Subject-specific guidance: ${Object.entries(SUBJECT_GUIDANCE).map(([subject, guidance]) => `${subject}: ${guidance}`).join(' ')}`;

const chatWithGemini = async ({ message, subject, topic, history = [], progressContext = '' }) => {
  if (!process.env.GEMINI_API_KEY || process.env.GEMINI_API_KEY === 'YOUR_GEMINI_API_KEY') {
    const error = new Error('Wavelength AI is not configured.');
    error.statusCode = 503;
    throw error;
  }

  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  const context = [
    subject && `Selected subject: ${subject}`,
    topic && `Selected topic: ${topic}`,
    progressContext && `Student context supplied by Wavelength: ${progressContext}`,
  ].filter(Boolean).join('\n');

  try {
    const result = await ai.models.generateContent({
      model: MODEL,
      contents: [...history, { role: 'user', parts: [{ text: message }] }],
      config: {
        systemInstruction: `${SYSTEM_INSTRUCTION}\n\n${context || 'No subject, topic, or progress context was supplied.'}`,
        temperature: 0.7,
        maxOutputTokens: 1024,
      },
    });
    const text = result.text;
    if (!text) throw new Error('No response from provider.');
    return text.trim();
  } catch (error) {
    console.warn(`[Gemini] Primary model ${MODEL} failed:`, error?.message || error);
    
    // Attempt fallback if it's a 503 (Unavailable) or 429 (Too Many Requests)
    const isTempError = error.status === 503 || error.statusCode === 503 || error.status === 429 || error.statusCode === 429;
    const isApiErrorStr = typeof error.message === 'string' && error.message.includes('503');
    
    if (isTempError || isApiErrorStr) {
      console.log('[Gemini] Attempting fallback model: gemini-3.5-flash');
      try {
        const fallbackResult = await ai.models.generateContent({
          model: 'gemini-3.5-flash',
          contents: [...history, { role: 'user', parts: [{ text: message }] }],
          config: {
            systemInstruction: `${SYSTEM_INSTRUCTION}\n\n${context || 'No subject, topic, or progress context was supplied.'}`,
            temperature: 0.7,
            maxOutputTokens: 1024,
          },
        });
        if (fallbackResult.text) return fallbackResult.text.trim();
      } catch (fallbackError) {
        console.error('[Gemini] Fallback model also failed:', fallbackError?.message || fallbackError);
      }
    }

    console.error('[Gemini] All models failed. Returning friendly error to user.');
    const providerError = new Error('Wavelength AI is temporarily unavailable due to high demand. Please try again in a few minutes.');
    providerError.statusCode = 502; // Gateway timeout / Bad gateway
    throw providerError;
  }
};

module.exports = { chatWithGemini };
