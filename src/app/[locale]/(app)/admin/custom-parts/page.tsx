import { can, requireCapability } from "@/server/permissions";
import {
  getAutoPromoteConfigAndStats,
  listUnmatchedCustomParts,
} from "@/server/queries/parts";
import { AutoPromoteCard } from "@/components/AutoPromoteCard";
import { CustomPartsReviewTable } from "@/components/CustomPartsReviewTable";

export default async function CustomParts({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const user = await requireCapability("parts.view");
  const canEdit = can(user.role, "parts.edit");

  const [rows, autoPromote] = await Promise.all([
    listUnmatchedCustomParts(),
    getAutoPromoteConfigAndStats(),
  ]);

  return (
    <section className="space-y-4">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">
          Manually typed parts awaiting promotion
        </h1>
        <p className="text-sm text-[color:var(--mut)]">
          Custom part names entered on survey reports that are not yet linked to the master parts table.
        </p>
      </header>

      <AutoPromoteCard
        locale={locale}
        initialEnabled={autoPromote.enabled}
        initialThreshold={autoPromote.threshold}
        unmatchedGroups={autoPromote.unmatchedGroups}
        qualifyingGroups={autoPromote.qualifyingGroups}
        canEdit={canEdit}
        context="custom-parts"
      />

      <CustomPartsReviewTable
        rows={rows}
        threshold={autoPromote.threshold}
        canEdit={canEdit}
      />
    </section>
  );
}