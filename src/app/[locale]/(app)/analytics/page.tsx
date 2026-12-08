import { auth } from "@/server/auth";
import { redirect } from "next/navigation";
import { getDetailedAnalyticsData } from "@/server/queries/reports";
import { AnalyticsView } from "@/components/AnalyticsView";

export default async function AnalyticsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const session = await auth();
  if (!session?.user) redirect(`/${locale}/login`);

  const role = session.user.role;
  const surveyorId = role === "surveyor" ? session.user.id : undefined;
  const data = await getDetailedAnalyticsData(surveyorId);

  return <AnalyticsView data={data} locale={locale} />;
}
