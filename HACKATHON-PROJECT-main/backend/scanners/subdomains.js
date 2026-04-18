import axios from "axios";

export default async function getSubdomains(domain) {
  try {
    const res = await axios.get(`https://crt.sh/?q=%.${domain}&output=json`);

    const raw = res.data.map(r => r.name_value);

    // 🔥 CLEANING LOGIC
    const cleaned = raw
      .flatMap(entry => entry.split("\n")) // split multiple domains
      .map(sub => sub.trim())
      .filter(sub => 
        sub.endsWith(domain) &&     // keep only valid domains
        !sub.includes("@")          // remove emails
      );

    return [...new Set(cleaned)];

  } catch (err) {
    return [];
  }
}