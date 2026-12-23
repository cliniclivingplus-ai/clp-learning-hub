import { getActor, isStaff } from "@/lib/auth";
import { driveConfigured, listDriveMediaFiles } from "@/lib/googleDrive";
import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const actor = await getActor();
  if (!actor) return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  if (!isStaff(actor)) return NextResponse.json({ message: "Forbidden" }, { status: 403 });

  if (!driveConfigured()) {
    return NextResponse.json({ message: "Google Drive is not configured", files: [] }, { status: 501 });
  }

  const { searchParams } = new URL(request.url);
  const kind = searchParams.get("kind") || "all";
  const refresh = searchParams.get("refresh") === "1";

  try {
    let files = await listDriveMediaFiles(refresh);
    if (kind === "video") files = files.filter((f) => f.mimeType.startsWith("video/"));
    else if (kind === "audio") files = files.filter((f) => f.mimeType.startsWith("audio/"));
    return NextResponse.json({ files });
  } catch (err: any) {
    return NextResponse.json({ message: err?.message || "Could not list Drive files" }, { status: 502 });
  }
}
