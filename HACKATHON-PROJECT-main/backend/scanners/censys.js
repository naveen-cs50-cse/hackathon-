import axios from "axios";

export default async function getCensys(ip) {
  try {
    if (!ip) return {};

    // Note: v3 uses a Bearer token in the headers
    const res = await axios.get(
      `https://api.platform.censys.io/v3/global/asset/host/${ip}`,
      {
        headers: {
          'accept': 'application/json',
          'Authorization': `Bearer ${process.env.CENSYS_TOKEN}`
        }
      }
    );

    const data = res.data;

    return {
      ip: data.ip || ip,
      ports: data.services?.map(s => s.port) || [],
      services: data.services?.map(s => s.service_name) || [],
      location: data.location || {},
      autonomous_system: data.autonomous_system?.name || "Unknown"
    };

  } catch (err) {
    console.error("Censys Scan Error:", err.response?.data || err.message);
    return {
      ip,
      ports: [],
      services: [],
      location: {},
      error: true
    };
  }
}