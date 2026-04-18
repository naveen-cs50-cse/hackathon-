import axios from "axios";

export default async function getHeaders(domain) {
  try {
    const res = await axios.get(`https://${domain}`, { timeout: 5000 });

    const h = res.headers;

    const missing = [];

    if (!h["strict-transport-security"]) missing.push("HSTS");
    if (!h["x-frame-options"]) missing.push("Clickjacking Protection");
    if (!h["content-security-policy"]) missing.push("CSP");

    return { missing };

  } catch (err) {
    return { missing: [] };
  }
}
