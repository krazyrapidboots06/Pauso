// netlify/functions/forms.mjs — Proxy for Netlify Forms API
// Runs server-side so the API token stays secret

export const handler = async (event) => {
  const headers = {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*",
  };

  if (event.httpMethod === "OPTIONS") {
    return { statusCode: 204, headers };
  }

  const token = process.env.NETLIFY_TOKEN;
  const siteId = process.env.NETLIFY_SITE_ID || "46e9825c-e859-401c-abaa-a4cc17fde997";

  if (!token) {
    return { statusCode: 500, headers, body: JSON.stringify({ error: "NETLIFY_TOKEN not configured" }) };
  }

  try {
    // Step 1: Get forms for this site
    const formsRes = await fetch(
      `https://api.netlify.com/api/v1/sites/${siteId}/forms`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    if (!formsRes.ok) {
      return { statusCode: formsRes.status, headers, body: JSON.stringify({ error: `Netlify API error: ${formsRes.status}` }) };
    }
    const forms = await formsRes.json();
    const appForm = forms.find(f => f.name === "student-application");
    if (!appForm) {
      return { statusCode: 200, headers, body: JSON.stringify({ submissions: [], message: "No student-application form found" }) };
    }

    // Step 2: Get submissions
    const subsRes = await fetch(
      `https://api.netlify.com/api/v1/forms/${appForm.id}/submissions?per_page=100`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    if (!subsRes.ok) {
      return { statusCode: subsRes.status, headers, body: JSON.stringify({ error: `Cannot fetch submissions: ${subsRes.status}` }) };
    }
    const submissions = await subsRes.json();

    return { statusCode: 200, headers, body: JSON.stringify({ submissions }) };
  } catch (e) {
    return { statusCode: 500, headers, body: JSON.stringify({ error: e.message }) };
  }
};
