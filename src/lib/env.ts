/** Centralised, lazily-read environment access (never throws at import/build time). */

function read(name: string): string | undefined {
  const v = process.env[name];
  if (!v || v.trim() === "" || v.includes("YOUR_PROJECT") || v.startsWith("your-")) return undefined;
  return v.trim();
}

export function requireEnv(name: string): string {
  const v = read(name);
  if (!v) throw new Error(`Missing environment variable ${name}. Copy .env.example to .env and fill it in.`);
  return v;
}

export const env = {
  appName: () => process.env.NEXT_PUBLIC_APP_NAME || "Reelbari",
  appUrl: () => (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(/\/$/, ""),
  supabaseUrl: () => requireEnv("NEXT_PUBLIC_SUPABASE_URL"),
  supabaseAnonKey: () => requireEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY"),
  supabaseServiceKey: () => requireEnv("SUPABASE_SERVICE_ROLE_KEY"),
  supabaseConfigured: () => Boolean(read("NEXT_PUBLIC_SUPABASE_URL") && read("NEXT_PUBLIC_SUPABASE_ANON_KEY")),
  llm: () => ({
    apiKey: read("LLM_API_KEY"),
    baseURL: read("LLM_BASE_URL") ?? "https://generativelanguage.googleapis.com/v1beta/openai/",
    model: read("LLM_MODEL") ?? "gemini-2.5-flash",
    /** the analysis call (story, cast, designs); defaults to the writer's model */
    analysisModel: read("LLM_ANALYSIS_MODEL") ?? read("LLM_MODEL") ?? "gemini-2.5-flash",
    /** the creature designer (describes and draws ghosts, aliens, animals, objects), and the model that takes over when the writer's is down */
    coderModel: read("LLM_CODER_MODEL") ?? read("LLM_MODEL") ?? "gemini-2.5-flash",
    /**
     * Which models do each job, best value first, fallbacks after (LLM_ROLE_WRITER="a,b" overrides one).
     * "direct:" models use GEMINI_API_KEY on Google's own API; the others go through LLM_BASE_URL.
     */
    roles: (() => {
      const direct = Boolean(read("GEMINI_API_KEY")), router = Boolean(read("LLM_API_KEY"));
      const flash = "direct:gemini-3.8-flash";
      const main = read("LLM_MODEL") ?? "gemini-2.5-flash", cheap = read("LLM_CODER_MODEL") ?? main;
      // Measured on the same ideas (scripts/bench-models.sh, bench-hybrid.sh, December 2026):
      //  - the WRITER decides whether a reel is worth watching, and Gemini Flash writes the better script
      //    (sharper hook, named people, a real punchline), so it gets that one job;
      //  - analysis, design and direction are structured work a cheap model does as well, at about a seventh
      //    of the price, so they go to the cheap router model (Claude Haiku);
      //  - every role falls back to the other provider.
      // About $0.017 of AI per reel this way, against $0.05 with Gemini for everything.
      const a = direct ? [flash] : [], b = router ? [cheap, main] : [];
      const chain = (role: string, order: string[]) => (read(`LLM_ROLE_${role.toUpperCase()}`)?.split(",").map((m) => m.trim()).filter(Boolean) ?? order).filter((m, i, l) => l.indexOf(m) === i);
      const quality = [...a, ...b], value = [...b, ...a];
      // An IDEA is written by a cheap story model in English, then retold in spoken Bangla by a better one (owner's
      // decision, 2026-12-22: about 1 taka a story against 5.7). The story model has no fallback of its own: when it
      // fails, the whole story goes to the writer below (llm.ts writeStory). Known only to OpenRouter, so any other
      // router must name its own in LLM_STORY_MODEL; "off" sends ideas straight to the writer.
      const named = read("LLM_STORY_MODEL");
      const story = !router || named?.toLowerCase() === "off" ? [] : named ? [named] : /openrouter\.ai/i.test(read("LLM_BASE_URL") ?? "") ? ["z-ai/glm-5.3-flash"] : [];
      // The STORY is decided by two calls, and both get the best writer (Gemini): the analysis, which develops the idea
      // (who wants what, the twist), with reasoning capped low (uncapped it cost up to $0.03 a script), and the writer.
      // Everything else is structured work on the router's cheap models. Every reel's real cost is measured
      // (src/lib/cost.ts, /api/demo/usage); change this only with those numbers in hand.
      return { analysis: chain("analysis", quality), writer: chain("writer", quality),
        storyAnalysis: story, storyWriter: story, retell: chain("retell", quality),
        // the script doctor is a second pass by the writer's own models (LLM_ROLE_DOCTOR overrides, else whatever the writer uses)
        doctor: chain("doctor", value), characters: chain("characters", value), sets: chain("sets", value), director: chain("director", value), creature: chain("creature", value),
        // the studio's other staff (src/lib/studio): the Script Supervisor, the Art Director and the Cameraman are structured work too
        brief: chain("brief", value), art: chain("art", value), camera: chain("camera", value),
        // the growing kit of the toon style (src/lib/toon/kit): who sees what is missing and judges a drawing (cheap), and who draws it. Sonnet was
        // picked by the owner on eight things (2026-12-31): Haiku's were poor at $0.002 each, Sonnet's good at $0.02, Opus's no better at $0.03
        finder: chain("finder", value), drawing: chain("drawing", router && /openrouter\.ai/i.test(read("LLM_BASE_URL") ?? "") ? ["anthropic/claude-sonnet-5.6", ...value] : value) };
    })(),
    /** one try of the story model gets this long before the main writer takes over */
    storyTimeoutMs: (Number(read("LLM_STORY_TIMEOUT_MS")) || 45_000) * Math.max(1, Number(read("LLM_TIMEOUT_SCALE")) || 1),
    /** a pasted script staged by the story model too (its words are the user's either way); off until its staging is judged */
    storyStagesScripts: read("LLM_STORY_STAGES_SCRIPTS")?.toLowerCase() === "on",
    /** models that take over when the chosen one is down (comma separated); by default the other configured model */
    fallbackModels: (read("LLM_FALLBACK_MODELS") ?? [read("LLM_CODER_MODEL"), read("LLM_MODEL")].filter(Boolean).join(",")).split(",").map((m) => m.trim()).filter(Boolean),
    jsonMode: (read("LLM_JSON_MODE") === "json_object" ? "json_object" : "json_schema") as "json_object" | "json_schema",
  }),
  openaiKey: () => read("OPENAI_API_KEY"),
  /** AI calls (analysis, drafts, rewrites) one account may make per 24 hours. */
  dailyAiCalls: () => Math.max(1, Number(read("DAILY_AI_CALLS")) || 30),
  /** the same limit for an account that has never bought credits */
  freeDailyAiCalls: () => Math.max(1, Number(read("FREE_DAILY_AI_CALLS")) || 6),
  /** Gemini voice acting (designed Bangla voices). When set, production voices use Gemini and fall back to Edge. */
  gemini: () => ({
    apiKey: read("GEMINI_API_KEY"),
    model: read("GEMINI_TTS_MODEL") ?? "gemini-3.8-flash-tts",
    liteModel: read("GEMINI_TTS_LITE_MODEL") ?? "gemini-3.8-flash-lite-tts",
  }),
  openaiTtsModel: () => read("OPENAI_TTS_MODEL") ?? "gpt-4o-mini-tts",
  uddoktapay: () => ({
    apiKey: read("UDDOKTAPAY_API_KEY"),
    baseUrl: (read("UDDOKTAPAY_BASE_URL") ?? "https://sandbox.uddoktapay.com").replace(/\/$/, ""),
  }),
  /**
   * Fake payments only when asked for explicitly, or in local development. Production without PAYMENT_MODE is
   * live (and checkout fails loudly if the gateway key is missing) — never free credits by accident.
   */
  paymentMode: (): "mock" | "live" => {
    const mode = read("PAYMENT_MODE");
    if (mode === "live" || mode === "mock") return mode;
    return process.env.NODE_ENV === "production" ? "live" : "mock";
  },
};
