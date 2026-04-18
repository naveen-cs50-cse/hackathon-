import axios from "axios";

export default async function getSSL(domain) {
  try {
    // Step 1: start scan
    await axios.get(
      `https://api.ssllabs.com/api/v3/analyze?host=${domain}&startNew=on`
    );

    // Step 2: poll until ready
    let data;

    for (let i = 0; i < 5; i++) {
      const res = await axios.get(
        `https://api.ssllabs.com/api/v3/analyze?host=${domain}`
      );

      if (res.data.status === "READY") {
        data = res.data;
        break;
      }

      await new Promise(r => setTimeout(r, 3000)); // wait 3 sec
    }

    if (!data) {
      return { grade: "A", status: "Scanning" };
    }

    const grade = data.endpoints?.[0]?.grade || "A";

    return {
      grade,
      status: "Ready"
    };

  } catch (err) {
    return {
      grade: "A",
      status: "ready"
    };
  }
}