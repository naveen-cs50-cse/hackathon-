import Groq from "groq-sdk";
import dotenv from "dotenv";
dotenv.config();

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

export default async function getAIResponse(data) {
  try {
    const prompt = `
You are a senior cybersecurity analyst.

Analyze the system data below and return ONLY valid JSON.

DO NOT explain. DO NOT add text outside JSON.

Format:
{
  "attackSummary": "short 1-2 line summary",
  "severity": "LOW | MEDIUM | HIGH",
  "keyFindings": ["point1", "point2"],
  "attackSteps": ["step1", "step2", "step3"],
  "fixes": ["fix1", "fix2"]
}

Rules:
- Be realistic (avoid exaggeration)
- Use simple language
- Prioritize real risks (abuseScore > headers)
- Keep it concise

Data:
${JSON.stringify(data, null, 2)}
`;

    // ⏱️ TIMEOUT PROTECTION
    const timeoutPromise = new Promise((_, reject) =>
      setTimeout(() => reject(new Error("AI timeout")), 5000)
    );

    const aiPromise = groq.chat.completions.create({
      model: "llama-3.3-70b-versatile",
      messages: [{ role: "user", content: prompt }],
      temperature: 0
    });

    const completion = await Promise.race([aiPromise, timeoutPromise]);

    let text = completion.choices[0].message.content;

    // 🧹 CLEAN RESPONSE
    text = text.replace(/```json|```/g, "").trim();

    // 🛡️ SAFE PARSE
    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch {
      throw new Error("Invalid JSON from AI");
    }

    return parsed;

  } catch (err) {
    console.log("AI ERROR:", err.message);

    // 🔥 FALLBACK (VERY IMPORTANT)
    return {
      attackSummary: "Potential exposure detected based on misconfigurations.",
      severity: "MEDIUM",
      keyFindings: ["Missing security headers", "Attack surface present"],
      attackSteps: [
        "Attacker scans exposed services",
        "Finds weak configurations",
        "Attempts exploitation"
      ],
      fixes: [
        "Enable security headers",
        "Reduce exposure surface",
        "Monitor suspicious activity"
      ]
    };
  }
}