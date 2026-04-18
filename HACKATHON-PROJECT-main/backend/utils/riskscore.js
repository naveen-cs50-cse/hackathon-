export function calculateRisk(data) {
  let score = 0;

  // Headers
  if (data.headers?.missing?.includes("HSTS")) score += 10;
  if (data.headers?.missing?.includes("CSP")) score += 10;

  // DNS
  if (!data.dns?.hasSPF) score += 20;
  if (!data.dns?.hasDMARC) score += 20;

  // Abuse (HIGH IMPACT)
  if (data.abuse?.abuseScore > 50) score += 30;
  if (data.abuse?.abuseScore > 80) score += 50;

  // 🔥 GitHub leaks (CRITICAL FEATURE)
  if (data.github?.totalFindings > 0) score += 40;

  // Subdomains
  if (data.subdomains?.length > 50) score += 10;

  let level = "LOW";
  if (score >= 60) level = "HIGH";
  else if (score >= 30) level = "MEDIUM";

  return { score: Math.min(score, 100), level };
}