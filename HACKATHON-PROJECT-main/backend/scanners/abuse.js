import axios from "axios";
import dns from "dns/promises";

export default async function getAbuse(domain) {
  try {
    const apiKey = process.env.ABUSE_API;

    // resolve domain → IP
    const addresses = await dns.resolve4(domain);
    const ip = addresses[0];

    const res = await axios.get(
      `https://api.abuseipdb.com/api/v2/check?ipAddress=${ip}&maxAgeInDays=90`,
      {
        headers: {
          Key: apiKey,
          Accept: "application/json"
        }
      }
    );

    return {
      ip,
      abuseScore: res.data.data.abuseConfidenceScore,
      country: res.data.data.countryCode,
      isp: res.data.data.isp
    };

  } catch (err) {
    return {
      ip: null,
      abuseScore: 0,
      country: null,
      isp: null
    };
  }
} 