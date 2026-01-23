import { debug } from "../utils/logger";

export interface ProviderInfo {
  name: string;
  url: string | null;
}

export class ProviderProvider {
  private static readonly PROVIDER_ALIASES: Record<string, string> = {
    "api.anthropic.com": "Anthropic",
    "api.openai.com": "OpenAI",
    "api.deepseek.com": "DeepSeek",
    "api.moonshot.cn": "Moonshot",
    "api.qwen.ai": "Qwen",
    "api.groq.com": "Groq",
    "api.cerebras.ai": "Cerebras",
    "generativelanguage.googleapis.com": "Gemini",
  };

  /**
   * Extract a meaningful name from a hostname.
   * For example: "api.example.com" -> "example"
   *              "abc.def.ghi.com" -> "def"
   */
  private extractNameFromHostname(hostname: string): string {
    const parts = hostname.split(".");

    // If only 2 parts (e.g., "example.com"), use the first part
    if (parts.length === 2) {
      return parts[0];
    }

    // If more than 2 parts, use the second part (e.g., "api.example.com" -> "example")
    // Skip "www" if it's the first part
    if (parts[0] === "www" && parts.length > 2) {
      return parts[1];
    }

    // For 3+ parts, use the second-to-last part (e.g., "api.example.com" -> "example")
    if (parts.length >= 3) {
      return parts[parts.length - 2];
    }

    // Fallback to first part
    return parts[0];
  }

  /**
   * Detect API provider from environment variables.
   * Checks ANTHROPIC_BASE_URL, OPENAI_BASE_URL, and other common env vars.
   */
  getProviderInfo(): ProviderInfo {
    // Check common environment variables for API base URL
    const baseUrl =
      process.env.ANTHROPIC_BASE_URL ||
      process.env.OPENAI_API_BASE ||
      process.env.OPENAI_BASE_URL ||
      process.env.BASE_URL ||
      "";

    if (!baseUrl) {
      return { name: "Anthropic", url: null };
    }

    // Parse URL to extract hostname
    let hostname: string;
    try {
      const url = new URL(baseUrl);
      hostname = url.hostname;
    } catch {
      // If URL parsing fails, try to extract hostname from string
      hostname = baseUrl
        .replace(/^https?:\/\//, "")
        .replace(/^www\./, "")
        .split("/")[0]
        .split(":")[0];
    }

    debug(`Detected API hostname: ${hostname}`);

    // Check if it's a known provider
    const alias = ProviderProvider.PROVIDER_ALIASES[hostname];
    if (alias) {
      return { name: alias, url: hostname };
    }

    // Extract meaningful name from hostname
    const name = this.extractNameFromHostname(hostname);

    return { name, url: hostname };
  }
}
