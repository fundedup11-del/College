import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import { userFromToken } from "@/lib/coins";

export const dynamic = "force-dynamic";

const OPENAI_API_KEY = process.env.OPENAI_API_KEY;

export async function POST(req: Request) {
  try {
    const supabase = await createServerSupabase();
    const { data: { user } } = await supabase.auth.getUser();
    const headerToken = (req.headers.get("Authorization") || "").replace("Bearer ", "").trim();
    const resolvedUserId = user?.id || (headerToken ? await userFromToken(headerToken) : null);
    if (!resolvedUserId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { moduleId, topic, count = 5 } = await req.json();

    if (!moduleId || !topic) {
      return NextResponse.json({ error: "Missing moduleId or topic" }, { status: 400 });
    }

    const forceMock = (req.headers.get("x-dev-mock") || "").toString() === "1";
    let questions: any[] = [];
    if (forceMock || !OPENAI_API_KEY) {
      // Local/dev fallback: generate simple mock questions so the endpoint can be exercised
      for (let i = 0; i < count; i++) {
        questions.push({
          question: `${topic} question ${i + 1}`,
          options: ["Option A", "Option B", "Option C", "Option D"],
          correct_answer_idx: i % 4,
        });
      }
    } else {
      // Call OpenAI API
      const prompt = `Generate ${count} multiple-choice questions for an educational quiz on the topic: "${topic}". 
Each question should have exactly 4 options. Return ONLY a valid JSON array of objects. 
Each object MUST have the exact following structure: 
{ 
  "question": "the question text", 
  "options": ["option 1", "option 2", "option 3", "option 4"], 
  "correct_answer_idx": 0 
} 
where correct_answer_idx is the 0-based index (0, 1, 2, or 3) of the correct option. Return ONLY the raw JSON array with no markdown, no code blocks, no extra text.`;

      const response = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${OPENAI_API_KEY}`
        },
        body: JSON.stringify({
          model: "gpt-4o-mini",
          messages: [
            {
              role: "system",
              content: "You are an expert educational quiz creator. You always respond with valid JSON only — no markdown, no code blocks, no extra text."
            },
            {
              role: "user",
              content: prompt
            }
          ],
          temperature: 0.7,
          response_format: { type: "json_object" }
        })
      });

      const data = await response.json();

      if (!response.ok) {
        console.error("OpenAI error:", data);
        throw new Error(data.error?.message || "Failed to generate quiz with AI");
      }

      const rawContent = data.choices?.[0]?.message?.content;
      if (!rawContent) {
        throw new Error("Empty response from AI");
      }

      // Parse the JSON — OpenAI json_object mode wraps array in an object
      let parsed: any;
      try {
        parsed = JSON.parse(rawContent);
      } catch {
        throw new Error("AI returned invalid JSON");
      }

      // Handle both {questions: [...]} and direct array responses
      questions = Array.isArray(parsed)
        ? parsed
        : parsed.questions || parsed.quiz || Object.values(parsed)[0];

      if (!Array.isArray(questions) || questions.length === 0) {
        throw new Error("AI did not return any questions");
      }
    }

    // Insert Quiz into Supabase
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
      console.error("Quiz insert error:", quizError);
      throw quizError;
    }

    // Insert Quiz Questions
    const now = Date.now();
    const questionsToInsert = questions.map((q: any, index: number) => ({
      id: `qq_${now}_${Math.random().toString(36).substring(2, 9)}_${index}`,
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
      console.error("Quiz questions insert error:", questionsError);
      throw questionsError;
    }

    // Return success
    return NextResponse.json({
      success: true,
      quiz: {
        ...quizData,
        questions: questionsToInsert
      }
    });

  } catch (error: any) {
    console.error("AI Quiz Error:", error);
    return NextResponse.json({ error: error.message || "Failed to generate quiz" }, { status: 500 });
  }
}
