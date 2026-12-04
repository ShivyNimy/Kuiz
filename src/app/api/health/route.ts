import { NextResponse } from "next/server";
import {
  detectServerEnvProvider,
  getDefaultOpenRouterModel,
  resolveOpenRouterServerKey,
} from "@/lib/serverLlm";

export const dynamic = "force-dynamic";

export async function GET() {
  const serverProvider = detectServerEnvProvider();
  const hasOpenRouterServerKey = Boolean(resolveOpenRouterServerKey());

  return NextResponse.json({
    ok: true,
    hasServerProvider: Boolean(serverProvider),
    hasOpenRouterServerKey,
    activeProvider: serverProvider?.provider || null,
    serverProviderName: serverProvider
      ? serverProvider.provider === "openrouter"
        ? `OpenRouter (${serverProvider.model})`
        : `${serverProvider.provider} (${serverProvider.model})`
      : null,
    defaultOpenRouterModel: getDefaultOpenRouterModel(),
  });
}
