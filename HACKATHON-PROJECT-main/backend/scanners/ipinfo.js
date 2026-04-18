import axios from "axios";

export default async function getIPInfo(ip) {
  try {
    const token = process.env.IPINFO_TOKEN;

    const res = await axios.get(`https://ipinfo.io/${ip}?token=${token}`);

    return {
      ip,
      city: res.data.city || "Unknown",
      region: res.data.region || "Unknown",
      country: res.data.country || "Unknown",
      location: res.data.loc || null,
      org: res.data.org || "Unknown",
      isp: res.data.org || "Unknown",
      timezone: res.data.timezone || "Unknown"
    };

  } catch (err) {
    return {
      ip,
      city: null,
      region: null,
      country: null,
      location: null,
      org: null,
      isp: null,
      timezone: null
    };
  }
}