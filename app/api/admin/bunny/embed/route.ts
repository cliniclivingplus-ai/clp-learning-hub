import { getActor, isStaff } from "@/lib/auth";
import { buildBunnyEmbedUrl } from "@/lib/bunnyStream";
import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const actor = await getActor();
  if (!actor) return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  if (!isStaff(actor)) return NextResponse.json({ message: "Forbidden" }, { status: 403 });

  const { searchParams } = new URL(request.url);
  const videoId = (searchParams.get("videoId") || "").trim();
  if (!videoId) {
    return NextResponse.json({ embedUrl: null }, { status: 400 });
  }

  const embedUrl = buildBunnyEmbedUrl(videoId);
  return NextResponse.json({ embedUrl });
}
