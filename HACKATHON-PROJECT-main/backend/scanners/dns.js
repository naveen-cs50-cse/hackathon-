import dns from "dns/promises";

export default async function getDNS(domain) {
  try {
    const txt = await dns.resolveTxt(domain);
    const dmarc = await dns.resolveTxt(`_dmarc.${domain}`);

    return {
      hasSPF: txt.some(r => r.join("").includes("v=spf1")),
      hasDMARC: !!dmarc
    };

  } catch {
    return {
      hasSPF: false,
      hasDMARC: false
    };
  }
}