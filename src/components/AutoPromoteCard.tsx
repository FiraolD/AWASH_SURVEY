"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowUpRight, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { toast } from "@/components/ui/Toast";
import {
  runAutoPromoteNow,
  updateAutoPromoteSettings,
} from "@/server/actions/parts";

export function AutoPromoteCard({
  locale,
  initialEnabled,
  initialThreshold,
  unmatchedGroups,
  qualifyingGroups,
  canEdit = true,
  context = "parts",
}: {
  locale: string;
  initialEnabled: boolean;
  initialThreshold: number;
  unmatchedGroups: number;
  qualifyingGroups: number;
  canEdit?: boolean;
  context?: "parts" | "custom-parts";
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [enabled, setEnabled] = useState(initialEnabled);
  const [thresholdInput, setThresholdInput] = useState(String(initialThreshold));
  const [savedThreshold, setSavedThreshold] = useState(initialThreshold);

  const parsedThreshold = Math.min(
    100,
    Math.max(1, Math.round(Number(thresholdInput) || savedThreshold)),
  );
  const thresholdDirty = parsedThreshold !== savedThreshold;

  const handleToggle = () => {
    if (!canEdit || pending) return;
    const nextEnabled = !enabled;
    const prevEnabled = enabled;
    setEnabled(nextEnabled);

    start(async () => {
      try {
        const res = await updateAutoPromoteSettings({
          enabled: nextEnabled,
          threshold: parsedThreshold,
        });
        setEnabled(res.settings.enabled);
        setSavedThreshold(res.settings.threshold);
        setThresholdInput(String(res.settings.threshold));

        if (res.settings.enabled) {
          if (res.promotedParts > 0) {
            toast.success(
              `Auto-promote enabled · ${res.promotedParts} high-frequency ${res.promotedParts === 1 ? "part" : "parts"} promoted`,
            );
          } else {
            toast.success(
              `Auto-promote enabled (min ${res.settings.threshold} uses)`,
            );
          }
        } else {
          toast.success(
            "Auto-promote disabled · new manual parts will await review",
          );
        }
        router.refresh();
      } catch (err) {
        setEnabled(prevEnabled);
        toast.error(
          err instanceof Error
            ? err.message
            : "Failed to update auto-promote setting",
        );
      }
    });
  };

  const handleSaveThreshold = () => {
    if (!canEdit || pending) return;
    start(async () => {
      try {
        const res = await updateAutoPromoteSettings({
          enabled,
          threshold: parsedThreshold,
        });
        setSavedThreshold(res.settings.threshold);
        setThresholdInput(String(res.settings.threshold));
        if (enabled && res.promotedParts > 0) {
          toast.success(
            `Threshold saved (${res.settings.threshold}) · ${res.promotedParts} ${res.promotedParts === 1 ? "part" : "parts"} promoted`,
          );
        } else {
          toast.success(
            `Usage threshold updated to ${res.settings.threshold} uses`,
          );
        }
        router.refresh();
      } catch (err) {
        toast.error(
          err instanceof Error ? err.message : "Failed to save threshold",
        );
      }
    });
  };

  const handlePromoteQualifyingNow = () => {
    if (!canEdit || pending) return;
    start(async () => {
      try {
        const res = await runAutoPromoteNow();
        if (res.promotedParts > 0) {
          toast.success(
            `Promoted ${res.promotedParts} high-frequency ${res.promotedParts === 1 ? "part" : "parts"}`,
          );
        } else {
          toast.success("No custom parts currently meet the usage threshold");
        }
        router.refresh();
      } catch (err) {
        toast.error(
          err instanceof Error ? err.message : "Failed to promote custom parts",
        );
      }
    });
  };

  return (
    <div className="rounded-[var(--r-lg)] border border-[color:var(--line)] bg-white p-4 shadow-[var(--shadow-sm)]">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-start gap-3">
          <div
            className={
              "mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--r)] border " +
              (enabled
                ? "border-[color:var(--success)]/25 bg-[color:var(--success-2)] text-[color:var(--success)]"
                : "border-[color:var(--line)] bg-[color:var(--bg)] text-[color:var(--mut)]")
            }
          >
            <Sparkles className="h-4 w-4" />
          </div>

          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-semibold text-ink">
                Auto-promote manual parts
              </h2>
              <span
                className={
                  "inline-flex items-center gap-1.5 rounded px-2 py-0.5 text-xs font-medium " +
                  (enabled
                    ? "bg-[color:var(--success-2)] text-[color:var(--success)]"
                    : "bg-[color:var(--bg)] text-[color:var(--mut)]")
                }
              >
                <span
                  className={
                    "h-1.5 w-1.5 rounded-full " +
                    (enabled
                      ? "bg-[color:var(--success)]"
                      : "bg-[color:var(--mut)]")
                  }
                />
                {enabled ? "Enabled" : "Disabled"}
              </span>
            </div>

            <p className="text-xs leading-relaxed text-[color:var(--mut)]">
              {enabled
                ? `Manually typed parts are automatically promoted to the master parts table once used ${savedThreshold} or more ${savedThreshold === 1 ? "time" : "times"}.`
                : "Manually typed parts stay in the review queue until an admin promotes them or Auto-promote is enabled."}
            </p>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-0.5 text-xs">
              <span className="text-[color:var(--mut)]">
                Review queue:{" "}
                <strong className="font-semibold text-ink tabular-nums">
                  {unmatchedGroups}
                </strong>{" "}
                {unmatchedGroups === 1 ? "custom part" : "custom parts"}
              </span>

              {qualifyingGroups > 0 && (
                <span className="text-[color:var(--acc)] font-medium tabular-nums">
                  {qualifyingGroups} {qualifyingGroups === 1 ? "part meets" : "parts meet"} &ge;{" "}
                  {savedThreshold} uses
                </span>
              )}

              {context === "parts" ? (
                <Link
                  href={`/${locale}/admin/custom-parts`}
                  className="inline-flex items-center gap-1 font-medium text-[color:var(--acc)] hover:underline"
                >
                  Review custom parts
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              ) : (
                <Link
                  href={`/${locale}/admin/parts`}
                  className="inline-flex items-center gap-1 font-medium text-[color:var(--acc)] hover:underline"
                >
                  Master parts catalogue
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 border-t border-[color:var(--line)] pt-3 lg:border-t-0 lg:pt-0">
          <div className="flex items-center gap-2">
            <label
              htmlFor="auto-promote-threshold"
              className="text-xs font-medium text-[color:var(--mut)] whitespace-nowrap"
            >
              Min uses
            </label>
            <input
              id="auto-promote-threshold"
              type="number"
              min={1}
              max={100}
              disabled={!canEdit || pending}
              value={thresholdInput}
              onChange={(e) => setThresholdInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && thresholdDirty) {
                  e.preventDefault();
                  handleSaveThreshold();
                }
              }}
              className="h-8 w-16 rounded-[var(--r)] border border-[color:var(--line-2)] bg-white px-2 text-center text-sm tabular-nums focus:border-[color:var(--acc)] focus:outline-none focus:ring-2 focus:ring-[color:var(--acc-ring)] disabled:opacity-60"
            />
            {thresholdDirty && canEdit && (
              <Button
                size="xs"
                variant="secondary"
                loading={pending}
                onClick={handleSaveThreshold}
              >
                Apply
              </Button>
            )}
          </div>

          {!enabled && qualifyingGroups > 0 && canEdit && (
            <Button
              size="xs"
              variant="secondary"
              loading={pending}
              onClick={handlePromoteQualifyingNow}
            >
              Promote {qualifyingGroups} ready
            </Button>
          )}

          <div className="flex items-center gap-2.5 pl-1">
            <span className="text-xs font-medium text-ink">Auto-promote</span>
            <button
              type="button"
              role="switch"
              aria-checked={enabled}
              aria-label="Toggle Auto-promote"
              disabled={!canEdit || pending}
              onClick={handleToggle}
              className={
                "relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors focus:outline-none focus:ring-2 focus:ring-[color:var(--acc-ring)] disabled:cursor-not-allowed disabled:opacity-60 " +
                (enabled ? "bg-[color:var(--acc)]" : "bg-[color:var(--line-2)]")
              }
            >
              <span
                className={
                  "pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow transition-transform " +
                  (enabled ? "translate-x-5" : "translate-x-0")
                }
              />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
