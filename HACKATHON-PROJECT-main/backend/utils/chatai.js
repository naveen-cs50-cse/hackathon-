import Groq from "groq-sdk";
import dotenv from "dotenv";
dotenv.config();

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });


export async function getChatResponse(question, scanResults) {
  try {
    const prompt = `
You are a cybersecurity analyst assistant helping a user understand their security scan.

User Question: "${question}"

Based on these scan results, provide a helpful and concise answer:
${JSON.stringify(scanResults, null, 2)}

Be practical, security-focused, and avoid jargon where possible.

only answer about cyber security or domain related etc etc only when user asks about it 
when user greets or talks normal , talk good
`;

    const timeoutPromise = new Promise((_, reject) =>
      setTimeout(() => reject(new Error("AI timeout")), 5000)
    );

    const aiPromise = groq.chat.completions.create({
      model: "llama-3.3-70b-versatile",
      messages: [{ role: "user", content: prompt }],
      temperature: 0.7
    });

    const completion = await Promise.race([aiPromise, timeoutPromise]);
    const response = completion.choices[0].message.content.trim();
    return response;

  } catch (err) {
    console.log("Chat AI ERROR:", err.message);
    return "Sorry, I couldn't process that. Try rephrasing your question.";
  }
}