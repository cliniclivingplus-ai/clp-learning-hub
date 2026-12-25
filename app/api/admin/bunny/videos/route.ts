import { getActor, isStaff } from "@/lib/auth";
import {
  bunnyConfigured,
  createBunnyVideoForTusUpload,
  listBunnyVideos,
} from "@/lib/bunnyStream";
import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const actor = await getActor();
  if (!actor) return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  if (!isStaff(actor)) return NextResponse.json({ message: "Forbidden" }, { status: 403 });

  if (!bunnyConfigured()) {
    return NextResponse.json(
      { configured: false, message: "Bunny Stream is not configured yet.", videos: [] },
      { status: 200 }
    );
  }

  const { searchParams } = new URL(request.url);
  const search = searchParams.get("search") || "";
  const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10) || 1);

  try {
    const videos = await listBunnyVideos(page, 100, search);
    return NextResponse.json({ configured: true, videos });
  } catch (err: any) {
    return NextResponse.json(
      { configured: true, message: err?.message || "Could not load Bunny Stream library." },
      { status: 502 }
    );
  }
}

export async function POST(request: Request) {
  const actor = await getActor();
  if (!actor) return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  if (!isStaff(actor)) return NextResponse.json({ message: "Forbidden" }, { status: 403 });

  if (!bunnyConfigured()) {
    return NextResponse.json(
      { message: "Bunny Stream is not configured yet. Add BUNNY_STREAM_LIBRARY_ID and BUNNY_STREAM_API_KEY." },
      { status: 501 }
    );
  }

  const body = await request.json().catch(() => ({}));
  const title = String(body.title || "Lesson Video").trim();

  try {
    const upload = await createBunnyVideoForTusUpload(title);
    return NextResponse.json(upload, { status: 201 });
  } catch (err: any) {
    return NextResponse.json(
      { message: err?.message || "Could not create Bunny video." },
      { status: 502 }
    );
  }
}
