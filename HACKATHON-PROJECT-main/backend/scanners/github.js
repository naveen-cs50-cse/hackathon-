import axios from "axios";

const patterns = [
  { name: "AWS Key", regex: /AKIA[0-9A-Z]{16}/ },
  { name: "Google API Key", regex: /AIza[0-9A-Za-z-_]{35}/ },
  { name: "JWT Token", regex: /eyJ[a-zA-Z0-9-_]+\.[a-zA-Z0-9-_]+\.[a-zA-Z0-9-_]+/ },
  { name: "Private Key", regex: /-----BEGIN PRIVATE KEY-----/ },
  { name: "Password in code", regex: /(password\s*=\s*["']).+?(["'])/i }
];

export default async function getGithubLeaks(domain) {
  try {
    const token = process.env.GITHUB_TOKEN;

    const query = `${domain} password OR api_key OR secret`;

    const res = await axios.get(
      `https://api.github.com/search/code?q=${encodeURIComponent(query)}&per_page=5`,
      {
        headers: {
          Authorization: `token ${token}`
        }
      }
    );

    const findings = [];

    for (const item of res.data.items) {
      const fileRes = await axios.get(item.url, {
        headers: { Authorization: `token ${token}` }
      });

      const content = Buffer.from(fileRes.data.content, "base64").toString();

      for (const p of patterns) {
        if (p.regex.test(content)) {
          findings.push({
            type: p.name,
            repo: item.repository.full_name,
            file: item.name,
            url: item.html_url
          });
        }
      }
    }

    return {
      totalFindings: findings.length,
      leaks: findings.slice(0, 5)
    };

  } catch (err) {
    return {
      totalFindings: 0,
      leaks: []
    };
  }
}