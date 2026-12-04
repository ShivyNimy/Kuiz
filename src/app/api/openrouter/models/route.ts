import { NextRequest, NextResponse } from "next/server";
import { fetchOpenRouterLiveInfo } from "@/lib/serverLlm";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

export async function GET() {
  const data = await fetchOpenRouterLiveInfo();
  return NextResponse.json(data);
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const clientApiKey =
      typeof body?.apiKey === "string" ? body.apiKey : undefined;
    const data = await fetchOpenRouterLiveInfo(clientApiKey);
    return NextResponse.json(data);
  } catch {
    const data = await fetchOpenRouterLiveInfo();
    return NextResponse.json(data);
  }
}
