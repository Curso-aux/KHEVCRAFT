import { NextResponse } from "next/server";
import { readUserReservationAttachment } from "@/lib/reservations-store";
import { getVerifiedReviewer } from "@/lib/supabase-auth";
import {
  getAllowedAttachmentExt,
  sanitizeAttachmentFilename,
} from "@/lib/validation";

function buildAttachmentResponse(
  fileName: string,
  mimeType: string,
  contentBase64: string,
  forceDownload: boolean
) {
  const ext = getAllowedAttachmentExt(fileName, mimeType) ?? ".pdf";
  const safeName = sanitizeAttachmentFilename(fileName, ext);
  const asciiFallback = safeName.replace(/[^\x20-\x7E]/g, "_").replace(/"/g, "");
  const encoded = encodeURIComponent(safeName);
  const isPdf = ext === ".pdf" || mimeType === "application/pdf";
  const disposition = forceDownload || !isPdf ? "attachment" : "inline";
  const buffer = Buffer.from(contentBase64, "base64");

  return new NextResponse(buffer, {
    status: 200,
    headers: {
      "Content-Type": mimeType || "application/pdf",
      "Content-Length": String(buffer.length),
      "Content-Disposition": `${disposition}; filename="${asciiFallback}"; filename*=UTF-8''${encoded}`,
      "X-Content-Type-Options": "nosniff",
      "X-Frame-Options": "SAMEORIGIN",
      "Cache-Control": "private, no-store",
      "Referrer-Policy": "no-referrer",
    },
  });
}

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const verifiedUser = await getVerifiedReviewer();
  if (!verifiedUser) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const reservationId = Number(id);
  if (!Number.isInteger(reservationId) || reservationId <= 0) {
    return NextResponse.json(
      { error: "Invalid inquiry ID." },
      { status: 400 }
    );
  }

  try {
    const attachment = await readUserReservationAttachment(
      reservationId,
      verifiedUser.userId
    );
    if (!attachment) {
      return NextResponse.json(
        { error: "Attachment not found." },
        { status: 404 }
      );
    }

    const url = new URL(request.url);
    const download = url.searchParams.get("download") === "1";
    return buildAttachmentResponse(
      attachment.fileName,
      attachment.mimeType,
      attachment.contentBase64,
      download
    );
  } catch (err) {
    console.error(
      JSON.stringify({
        message: "Failed to fetch client inquiry attachment",
        reservationId,
        error: err instanceof Error ? err.message : String(err),
      })
    );
    return NextResponse.json(
      { error: "Could not load your attached document." },
      { status: 500 }
    );
  }
}
