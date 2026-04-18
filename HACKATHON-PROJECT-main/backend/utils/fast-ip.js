import dns from "dns/promises";

/**
 * Resolves a domain to an IPv4 address as fast as possible.
 */
export const getFastIP = async (domain) => {
  try {
    const addresses = await dns.resolve4(domain);
    return addresses[0]; 
  } catch (err) {
    console.error(`DNS resolution failed for ${domain}:`, err.message);
    return null; 
  }
};