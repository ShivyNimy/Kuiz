import { NextResponse } from "next/server";
import { detectServerEnvProvider } from "@/lib/serverLlm";

export async function GET() {
  const serverProvider = detectServerEnvProvider();
  return NextResponse.json({
    ok: true,
    hasServerProvider: Boolean(serverProvider),
    serverProviderName: serverProvider
      ? `${serverProvider.provider} (${serverProvider.model})`
      : null,
  });
}
