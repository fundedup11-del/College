import fs from 'fs';
import { createClient } from '@supabase/supabase-js';

const envContent = fs.readFileSync('.env.vercel', 'utf-8');
const envVars = {};
envContent.split('\n').forEach(line => {
  if (line.includes('=')) {
    const [key, ...rest] = line.split('=');
    let val = rest.join('=');
    val = val.replace(/^["']|["']$/g, '');
    envVars[key] = val;
  }
});

const supabaseAdmin = createClient(envVars.NEXT_PUBLIC_SUPABASE_URL, envVars.SUPABASE_SERVICE_ROLE_KEY);
const GEMINI_API_KEY = envVars.GEMINI_API_KEY;

async function run() {
  const moduleId = 'm-1783675686623';
  const topic = 'Basic Math';
  const count = 2;
  
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent?key=${GEMINI_API_KEY}`;
  
  const prompt = `Generate ${count} multiple-choice questions for an educational quiz on the topic: "${topic}". 
Each question should have exactly 4 options. Return ONLY a valid JSON array of objects. 
Each object MUST have the exact following structure: 
{ 
  "question": "the question text", 
  "options": ["option 1", "option 2", "option 3", "option 4"], 
  "correct_answer_idx": 0 
} 
where correct_answer_idx is the 0-based index (0, 1, 2, or 3) of the correct option. Do NOT include markdown code blocks (\`\`\`json) in the response, just the raw JSON array.`;

  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { responseMimeType: "application/json" }
    })
  });

  const data = await response.json();
  if (!response.ok) {
    console.error("Gemini error:", data);
    return;
  }

  let questionsRaw = data.candidates?.[0]?.content?.parts?.[0]?.text;
  questionsRaw = questionsRaw.replace(/```json/g, '').replace(/```/g, '').trim();
  const questions = JSON.parse(questionsRaw);
  console.log("Questions from Gemini:", questions);

  const quizId = `qz_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
  const { data: quizData, error: quizError } = await supabaseAdmin
    .from("quizzes")
    .insert({
      id: quizId,
      module_id: moduleId,
      title: `${topic} Quiz`,
      passing_score: 80
    })
    .select()
    .single();

  if (quizError) {
    console.error("Quiz Insert Error:", quizError);
    return;
  }

  console.log("Quiz inserted:", quizData);

  const questionsToInsert = questions.map((q, index) => ({
    id: `qq_${Date.now()}_${Math.random().toString(36).substring(2, 9)}_${index}`,
    quiz_id: quizData.id,
    type: "multiple_choice",
    question: q.question,
    options_json: q.options,
    correct_answer_idx: q.correct_answer_idx,
    question_order: index
  }));

  const { error: questionsError } = await supabaseAdmin
    .from("quiz_questions")
    .insert(questionsToInsert);

  if (questionsError) {
    console.error("Quiz Questions Insert Error:", questionsError);
  } else {
    console.log("Quiz Questions inserted successfully");
  }
}

run();
