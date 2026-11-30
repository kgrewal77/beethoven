import Anthropic from "@anthropic-ai/sdk";
import { oidcFederationProvider } from "@anthropic-ai/sdk/lib/credentials/oidc-federation";

// Audience requested on the Google ID token; the Claude federation rule
// must match this exact value.
const AUDIENCE = "https://api.anthropic.com";

const METADATA_TOKEN_URL =
  "http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/identity?" +
  new URLSearchParams({ audience: AUDIENCE, format: "full" });

/** Fresh Google ID token for the Cloud Run service's own service account. */
const fetchGoogleIdentityToken = async () => {
  const res = await fetch(METADATA_TOKEN_URL, {
    headers: { "Metadata-Flavor": "Google" },
  });
  if (!res.ok) throw new Error(`Metadata server returned ${res.status}`);
  return res.text();
};

const required = (name: string) => {
  const value = process.env[name];
  if (!value) throw new Error(`${name} must be set for workload identity federation`);
  return value;
};

/**
 * On Cloud Run (K_SERVICE is set there): workload identity federation, using
 * the service account's Google ID token from the metadata server. No key.
 *
 * Elsewhere (local dev): the SDK's own lookup, e.g. an `ant auth login` profile.
 */
export const createClaudeClient = () => {
  if (!process.env.K_SERVICE) return new Anthropic();

  return new Anthropic({
    credentials: oidcFederationProvider({
      identityTokenProvider: fetchGoogleIdentityToken,
      federationRuleId: required("ANTHROPIC_FEDERATION_RULE_ID"),
      organizationId: required("ANTHROPIC_ORGANIZATION_ID"),
      serviceAccountId: process.env.ANTHROPIC_SERVICE_ACCOUNT_ID || undefined,
      workspaceId: process.env.ANTHROPIC_WORKSPACE_ID || undefined,
      baseURL: "https://api.anthropic.com",
      fetch,
    }),
  });
};
