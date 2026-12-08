import { renderToBuffer } from "@react-pdf/renderer";
import { NextRequest } from "next/server";
import { getDetailedAnalyticsData } from "@/server/queries/reports";
import { AnalyticsReportPdf } from "@/pdf/AnalyticsReportPdf";
import { auth } from "@/server/auth";

export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session?.user) {
    return new Response("Unauthorized", { status: 401 });
  }

  const role = session.user.role;
  const surveyorId = role === "surveyor" ? session.user.id : undefined;

  const searchParams = req.nextUrl.searchParams;
  const locale = searchParams.get("locale") || "en";

  const data = await getDetailedAnalyticsData(surveyorId);

  const buffer = await renderToBuffer(
    AnalyticsReportPdf({
      data,
      locale,
    }),
  );

  const body = new Uint8Array(buffer);

  return new Response(body, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="awash_claims_analytics_${new Date().toISOString().slice(0, 10)}.pdf"`,
      "Cache-Control": "no-store",
    },
  });
}
