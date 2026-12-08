"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowUpCircle } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { toast } from "@/components/ui/Toast";
import { promoteCustomPart } from "@/server/actions/parts";

export type UnmatchedCustomPartRow = {
  en: string | null;
  am: string | null;
  timesUsed: number;
  lastUsed: string | null;
};

export function CustomPartsReviewTable({
  rows,
  threshold,
  canEdit = true,
}: {
  rows: UnmatchedCustomPartRow[];
  threshold: number;
  canEdit?: boolean;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [promotingKey, setPromotingKey] = useState<string | null>(null);

  const handlePromote = (row: UnmatchedCustomPartRow, key: string) => {
    if (!canEdit || pending) return;
    setPromotingKey(key);
    start(async () => {
      try {
        const res = await promoteCustomPart(row.en ?? "", row.am ?? "");
        toast.success(
          `Promoted to master parts catalogue (${res.linkedCount} linked)`,
        );
        router.refresh();
      } catch (err) {
        toast.error(
          err instanceof Error ? err.message : "Failed to promote part",
        );
      } finally {
        setPromotingKey(null);
      }
    });
  };

  return (
    <div className="overflow-hidden rounded-[var(--r-lg)] border border-[color:var(--line)] bg-white shadow-[var(--shadow-sm)]">
      <table className="w-full text-sm">
        <thead className="bg-[color:var(--bg)] text-left text-xs uppercase tracking-wide text-[color:var(--mut)]">
          <tr>
            <th className="px-4 py-3">English</th>
            <th className="px-4 py-3">አማርኛ</th>
            <th className="px-4 py-3 text-right">Times used</th>
            <th className="hidden px-4 py-3 md:table-cell">Last used</th>
            <th className="w-36 px-4 py-3 text-right">Action</th>
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 && (
            <tr>
              <td
                colSpan={5}
                className="px-4 py-12 text-center text-[color:var(--mut)]"
              >
                Nothing to review. All custom parts have been promoted or matched.
              </td>
            </tr>
          )}
          {rows.map((r, i) => {
            const key = `${r.en ?? ""}__${r.am ?? ""}__${i}`;
            const meetsThreshold = r.timesUsed >= threshold;
            return (
              <tr
                key={key}
                className="border-t border-[color:var(--line)] hover:bg-[color:var(--bg)]/50"
              >
                <td className="px-4 py-3 font-medium">{r.en || "—"}</td>
                <td className="px-4 py-3">{r.am || "—"}</td>
                <td className="px-4 py-3 text-right tabular-nums">
                  <span
                    className={
                      "inline-flex items-center rounded px-2 py-0.5 text-xs font-medium " +
                      (meetsThreshold
                        ? "bg-[color:var(--success-2)] text-[color:var(--success)]"
                        : "bg-[color:var(--bg)] text-ink")
                    }
                  >
                    {r.timesUsed}
                  </span>
                </td>
                <td className="hidden px-4 py-3 text-xs text-[color:var(--mut)] md:table-cell">
                  {r.lastUsed ? String(r.lastUsed).slice(0, 16) : "—"}
                </td>
                <td className="px-4 py-3 text-right">
                  {canEdit && (
                    <Button
                      size="xs"
                      variant="secondary"
                      loading={pending && promotingKey === key}
                      disabled={pending}
                      icon={<ArrowUpCircle className="h-3.5 w-3.5" />}
                      onClick={() => handlePromote(r, key)}
                    >
                      Promote
                    </Button>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
