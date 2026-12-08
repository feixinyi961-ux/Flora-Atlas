export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin");
    if (!env.APP_ORIGIN || origin !== env.APP_ORIGIN) return new Response(null, { status: 403 });
    const headers = {
      "Access-Control-Allow-Origin": origin,
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Cache-Control": "no-store",
      Vary: "Origin"
    };
    const reply = (body, status = 200) => Response.json(body, { status, headers });
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
    if (request.method !== "POST") return reply({ error: "method" }, 405);
    if (!env.PLANTNET_API_KEY) return reply({ error: "unconfigured" }, 503);
    if (request.headers.get("Content-Type") !== "image/jpeg" || !request.body) return reply({ error: "image" }, 415);
    const reader = request.body.getReader();
    const chunks = [];
    let size = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > 5 * 1024 * 1024) {
          await reader.cancel();
          return reply({ error: "size" }, 413);
        }
        chunks.push(value);
      }
      if (!size) return reply({ error: "image" }, 400);
      const url = new URL("https://my-api.plantnet.org/v2/identify/all");
      url.searchParams.set("api-key", env.PLANTNET_API_KEY);
      url.searchParams.set("lang", "zh");
      const form = new FormData();
      form.append("images", new Blob(chunks, { type: "image/jpeg" }), "plant.jpg");
      const result = await fetch(url, { method: "POST", body: form, signal: AbortSignal.timeout(15000) });
      if (result.status === 404) return reply({ matches: [] });
      if (!result.ok) return reply({ error: "upstream" }, 502);
      const { results } = await result.json();
      const matches = (results || []).slice(0, 3).flatMap(({ species, score }) => {
        const scientific = species?.scientificNameWithoutAuthor;
        return scientific ? [{ scientific, name: species.commonNames?.[0] || scientific, family: species.family?.scientificNameWithoutAuthor || "", score: Number.isFinite(score) ? score : null }] : [];
      });
      return reply({ matches });
    } catch {
      return reply({ error: "unavailable" }, 502);
    }
  }
};
