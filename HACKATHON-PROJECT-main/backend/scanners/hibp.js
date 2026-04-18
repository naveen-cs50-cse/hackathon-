import axios from "axios";

export default async function getHIBP(domain) {
  try {
    const res = await axios.get(
      `https://haveibeenpwned.com/api/v3/breacheddomain/${domain}`,
      {
        headers: {
          "hibp-api-key": process.env.HIBP_KEY,
          "user-agent": "hackathon-project"
        }
      }
    );

    return {
      breaches: res.data.length,
      details: res.data.slice(0, 3)
    };

  } catch (err) {
    return {
      breaches: 0,
      details: []
    };
  }
}