import express from "express";
import getSubdomains from "../scanners/subdomains.js";
import getHeaders from "../scanners/headers.js";
import getDNS from "../scanners/dns.js";
import getShodan from "../scanners/shodan.js";
import getAbuse from "../scanners/abuse.js";
import getGithubLeaks from "../scanners/github.js";
import getIPInfo from "../scanners/ipinfo.js";
import getHIBP from "../scanners/hibp.js";
import getSSL from "../scanners/ssl.js";
import { calculateRisk } from "../utils/riskscore.js";
import getAIResponse from "../utils/ai.js";
import { getFastIP } from "../utils/fast-ip.js";
import getCensys from "../scanners/censys.js";
import { getChatResponse } from "../utils/chatai.js";
const router = express.Router();

router.get("/scan", async (req, res) => {
  const domain = req.query.domain;

  if (!domain) {
    return res.status(400).json({ error: "Domain is required" });
  }

  // --- 1. Set SSE Headers ---
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders(); 

  const sendUpdate = (key, data) => {
    res.write(`data: ${JSON.stringify({ key, data })}\n\n`);
  };

  try {
    console.log("🚀 Live Scan started:", domain);
    const results = {};

    // --- 2. Stage 1: Get IP Address (High Speed) ---
    // We await this because the IP scanners need this value to start.
    const resolvedIp = await getFastIP(domain);
    if (resolvedIp) {
      results.ip = resolvedIp;
      sendUpdate('ip_found', resolvedIp);
    }

    // --- 3. Stage 2: Run All Scanners in Parallel ---
    const scannerTasks = [
      { name: 'subdomains', fn: () => getSubdomains(domain) },
      { name: 'headers',    fn: () => getHeaders(domain) },
      { name: 'dns',        fn: () => getDNS(domain) },
      { name: 'github',     fn: () => getGithubLeaks(domain) },
      { name: 'hibp',       fn: () => getHIBP(domain) },
      { name: 'ssl',        fn: () => getSSL(domain) },
      // IP-dependent scanners
      { name: 'abuse',      fn: () => resolvedIp ? getAbuse(resolvedIp) : Promise.resolve({ error: "No IP found" }) },
      { name: 'shodan',     fn: () => resolvedIp ? getShodan(resolvedIp) : Promise.resolve({ error: "No IP found" }) },
      { name: 'ipinfo',     fn: () => resolvedIp ? getIPInfo(resolvedIp) : Promise.resolve({ error: "No IP found" }) }
    ];

    // Map tasks to promises that update the UI as they finish
    const scannerPromises = scannerTasks.map(async (task) => {
      try {
        const val = await task.fn();
        results[task.name] = val;
        sendUpdate(task.name, val);
      } catch (e) {
        console.error(`Error in scanner [${task.name}]:`, e.message);
        sendUpdate(task.name, { error: true });
      }
    });

    // Wait for all technical data collection to complete
    await Promise.all(scannerPromises);

    // --- 4. Stage 3: Risk Calculation ---
    const risk = calculateRisk(results);
    sendUpdate('risk', { score: risk.score, level: risk.level });

    // --- 5. Stage 4: AI Response (Slowest) ---
    // We send this last so it doesn't block the rest of the scan results
    const ai = await getAIResponse(results);
    sendUpdate('ai', ai);

    // --- 6. End the stream ---
    res.write('event: end\ndata: done\n\n');
    res.end();

  } catch (err) {
    console.error("❌ Global Scan Error:", err.message);
    res.write(`data: ${JSON.stringify({ error: "Scan interrupted" })}\n\n`);
    res.end();
  }
});


router.post('/chat', async (req, res) => {
  try {
    const { question, scanResults } = req.body;

    if (!question) {
      return res.status(400).json({ error: "Question is required" });
    }

    const response = await getChatResponse(question, scanResults || {});
    res.json({ reply: response });

  } catch (err) {
    console.error("Chat Error:", err.message);
    res.status(500).json({ error: "Failed to process chat request" });
  }
});

export default router;