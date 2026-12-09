import "server-only";
import { and, eq, isNull, sql } from "drizzle-orm";
import { db } from "~db/index";
import {
  appSettings,
  partTranslations,
  parts,
  reportItems,
  users,
} from "~db/schema";
import type { Tx } from "@/server/audit";

export const AUTO_PROMOTE_SETTING_KEY = "parts_auto_promote";

export type AutoPromoteSettings = {
  enabled: boolean;
  threshold: number;
};

export const DEFAULT_AUTO_PROMOTE_SETTINGS: AutoPromoteSettings = {
  enabled: false,
  threshold: 3,
};

type DbExecutor = typeof db | Tx;

export function normalizePartName(value: string | null | undefined): string {
  return (value ?? "").trim().replace(/\s+/g, " ").toLowerCase();
}

export function clampThreshold(value: unknown): number {
  const num = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(num)) return DEFAULT_AUTO_PROMOTE_SETTINGS.threshold;
  return Math.min(100, Math.max(1, Math.round(num)));
}

export async function ensureAppSettingsTable(executor: DbExecutor = db) {
  await executor.execute(sql`
    CREATE TABLE IF NOT EXISTS app_settings (
      key text PRIMARY KEY,
      value jsonb NOT NULL,
      updated_at timestamptz NOT NULL DEFAULT now()
    )
  `);
}

export async function getAutoPromoteSettings(
  executor: DbExecutor = db,
): Promise<AutoPromoteSettings> {
  await ensureAppSettingsTable(executor);

  const [row] = await executor
    .select({ value: appSettings.value })
    .from(appSettings)
    .where(eq(appSettings.key, AUTO_PROMOTE_SETTING_KEY))
    .limit(1);

  if (!row || !row.value || typeof row.value !== "object") {
    return { ...DEFAULT_AUTO_PROMOTE_SETTINGS };
  }

  const raw = row.value as Record<string, unknown>;
  return {
    enabled: Boolean(raw.enabled),
    threshold: clampThreshold(raw.threshold),
  };
}

export async function saveAutoPromoteSettingsTx(
  tx: Tx,
  input: AutoPromoteSettings,
): Promise<AutoPromoteSettings> {
  await ensureAppSettingsTable(tx);

  const normalized: AutoPromoteSettings = {
    enabled: Boolean(input.enabled),
    threshold: clampThreshold(input.threshold),
  };

  await tx
    .insert(appSettings)
    .values({
      key: AUTO_PROMOTE_SETTING_KEY,
      value: normalized as unknown as Record<string, unknown>,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: appSettings.key,
      set: {
        value: normalized as unknown as Record<string, unknown>,
        updatedAt: new Date(),
      },
    });

  return normalized;
}

export async function findMatchingCatalogPartIdTx(
  tx: Tx,
  names: { en?: string; am?: string },
): Promise<string | null> {
  for (const [lang, rawName] of [
    ["en", names.en ?? ""],
    ["am", names.am ?? ""],
  ] as const) {
    const cleaned = rawName.trim();
    if (!cleaned) continue;

    const existing = await tx.execute<{ id: string }>(sql`
      SELECT p.id
      FROM parts p
      JOIN part_translations pt ON pt.part_id = p.id
      WHERE pt.lang = ${lang}
        AND lower(regexp_replace(trim(pt.name), '\s+', ' ', 'g')) =
            lower(regexp_replace(${cleaned}, '\s+', ' ', 'g'))
      ORDER BY p.is_active DESC, p.usage_count DESC
      LIMIT 1
    `);

    if (existing.rows.length > 0) {
      return existing.rows[0].id;
    }
  }

  return null;
}

async function getUnmatchedItemsForMatching(executor: DbExecutor = db) {
  return executor
    .select({
      id: reportItems.id,
      reportId: reportItems.reportId,
      names: reportItems.names,
    })
    .from(reportItems)
      .where(
        and(
          isNull(reportItems.partId),
          sql`NOT EXISTS (
            SELECT 1
            FROM part_translations pt
            JOIN parts p ON p.id = pt.part_id
            WHERE (
              pt.lang = 'en'
              AND NULLIF(trim(report_items.names->>'en'), '') IS NOT NULL
              AND lower(regexp_replace(trim(pt.name), '\s+', ' ', 'g')) =
                  lower(regexp_replace(trim(report_items.names->>'en'), '\s+', ' ', 'g'))
            ) OR (
              pt.lang = 'am'
              AND NULLIF(trim(report_items.names->>'am'), '') IS NOT NULL
              AND lower(regexp_replace(trim(pt.name), '\s+', ' ', 'g')) =
                  lower(regexp_replace(trim(report_items.names->>'am'), '\s+', ' ', 'g'))
            )
          )`,
        ),
      );
}

async function lockDraftUnmatchedItemIds(
  tx: Tx,
  itemIds: string[],
): Promise<Set<string>> {
  if (itemIds.length === 0) return new Set();
  const itemIdList = sql.join(
    itemIds.map((id) => sql`${id}::uuid`),
    sql`, `,
  );

  const rows = await tx.execute<{ id: string }>(sql`
    SELECT ri.id
    FROM report_items ri
    JOIN survey_reports sr ON sr.id = ri.report_id
    WHERE ri.id IN (${itemIdList})
      AND ri.part_id IS NULL
      AND sr.status = 'draft'
    ORDER BY sr.id, ri.id
    FOR UPDATE OF sr, ri
  `);

  return new Set(rows.rows.map((row) => row.id));
}

function doesUnmatchedItemMatch(
  itemNames: Record<string, string>,
  targetEnNorm: string,
  targetAmNorm: string,
): boolean {
  const itemEnNorm = normalizePartName(itemNames?.en);
  const itemAmNorm = normalizePartName(itemNames?.am);

  if (targetEnNorm && itemEnNorm && itemEnNorm === targetEnNorm) {
    return true;
  }
  if (targetAmNorm && itemAmNorm && itemAmNorm === targetAmNorm) {
    return true;
  }
  return false;
}

export async function countMatchingUnmatchedItemsTx(
  tx: Tx,
  names: { en?: string; am?: string },
): Promise<number> {
  const targetEnNorm = normalizePartName(names.en);
  const targetAmNorm = normalizePartName(names.am);
  if (!targetEnNorm && !targetAmNorm) return 0;

  const rows = await getUnmatchedItemsForMatching(tx);
  let count = 0;
  for (const r of rows) {
    if (doesUnmatchedItemMatch(r.names ?? {}, targetEnNorm, targetAmNorm)) {
      count += 1;
    }
  }
  return count;
}

export async function promoteCustomPartTx(
  tx: Tx,
  opts: {
    en?: string;
    am?: string;
    om?: string;
    actorId?: string | null;
    extraCount?: number;
  },
): Promise<{
  id: string;
  names: Record<string, string>;
  created: boolean;
  linkedCount: number;
}> {
  const cleanedNames: Record<string, string> = {};
  if (opts.en?.trim()) cleanedNames.en = opts.en.trim();
  if (opts.am?.trim()) cleanedNames.am = opts.am.trim();
  if (opts.om?.trim()) cleanedNames.om = opts.om.trim();

  if (Object.keys(cleanedNames).length === 0) {
    throw new Error("Part name is required");
  }

  const targetEnNorm = normalizePartName(cleanedNames.en);
  const targetAmNorm = normalizePartName(cleanedNames.am);

  // Find all existing unmatched report_items matching these names
  const unmatchedRows = await getUnmatchedItemsForMatching(tx);
  const matchingUnmatched = unmatchedRows.filter((r) =>
    doesUnmatchedItemMatch(r.names ?? {}, targetEnNorm, targetAmNorm),
  );
  const linkableItemIds = await lockDraftUnmatchedItemIds(
    tx,
    matchingUnmatched.map((row) => row.id),
  );
  const linkableUnmatched = matchingUnmatched.filter((row) =>
    linkableItemIds.has(row.id),
  );

  // Merge any additional translations discovered on matching unmatched rows
  for (const row of matchingUnmatched) {
    const rNames = row.names ?? {};
    for (const lang of ["en", "am", "om"] as const) {
      const val = rNames[lang]?.trim();
      if (val && !cleanedNames[lang]) {
        cleanedNames[lang] = val;
      }
    }
  }

  let partId = await findMatchingCatalogPartIdTx(tx, cleanedNames);
  let created = false;
  const extraCount = opts.extraCount ?? 0;

  if (!partId) {
    let validActorId: string | null = null;
    if (opts.actorId) {
      const [actorExists] = await tx
        .select({ id: users.id })
        .from(users)
        .where(eq(users.id, opts.actorId))
        .limit(1);
      validActorId = actorExists ? actorExists.id : null;
    }

    const initialUsageCount = Math.max(1, linkableUnmatched.length + extraCount);

    const [createdPart] = await tx
      .insert(parts)
      .values({
        source: "promoted_custom",
        isActive: true,
        usageCount: initialUsageCount,
        searchText: Object.values(cleanedNames).join(" "),
        createdBy: validActorId,
      })
      .returning({ id: parts.id });

    partId = createdPart.id;
    created = true;
  } else {
    await tx
      .update(parts)
      .set({
        isActive: true,
        usageCount: sql`${parts.usageCount} + ${linkableUnmatched.length + extraCount}`,
        updatedAt: new Date(),
      })
      .where(eq(parts.id, partId));
  }

  for (const [lang, name] of Object.entries(cleanedNames)) {
    if (lang === "en" || lang === "am" || lang === "om") {
      await tx
        .insert(partTranslations)
        .values({ partId, lang, name })
        .onConflictDoNothing();
    }
  }

  const storedTranslations = await tx
    .select({
      lang: partTranslations.lang,
      name: partTranslations.name,
    })
    .from(partTranslations)
    .where(eq(partTranslations.partId, partId));

  const mergedNames: Record<string, string> = {};
  for (const t of storedTranslations) {
    mergedNames[t.lang] = t.name;
  }
  for (const [lang, name] of Object.entries(cleanedNames)) {
    if (!mergedNames[lang]) mergedNames[lang] = name;
  }

  // Link all matching unmatched report_items to this catalog part
  for (const item of linkableUnmatched) {
    const nextItemNames: Record<string, string> = { ...mergedNames };
    for (const [lang, val] of Object.entries(item.names ?? {})) {
      if (val?.trim() && !nextItemNames[lang]) {
        nextItemNames[lang] = val.trim();
      }
    }
    await tx
      .update(reportItems)
      .set({
        partId,
        names: nextItemNames,
      })
      .where(and(eq(reportItems.id, item.id), isNull(reportItems.partId)));
  }

  return {
    id: partId,
    names: mergedNames,
    created,
    linkedCount: linkableUnmatched.length,
  };
}

type UnmatchedCluster = {
  en: string;
  am: string;
  om: string;
  count: number;
};

function clusterUnmatchedRows(
  rows: Array<{ id: string; names: Record<string, string> | null }>,
): UnmatchedCluster[] {
  const clusters: Array<{
    enNorms: Set<string>;
    amNorms: Set<string>;
    en: string;
    am: string;
    om: string;
    count: number;
  }> = [];

  for (const row of rows) {
    const names = row.names ?? {};
    const en = names.en?.trim() ?? "";
    const am = names.am?.trim() ?? "";
    const om = names.om?.trim() ?? "";
    const enNorm = normalizePartName(en);
    const amNorm = normalizePartName(am);

    if (!enNorm && !amNorm) continue;

    const existing = clusters.find(
      (c) =>
        (enNorm && c.enNorms.has(enNorm)) ||
        (amNorm && c.amNorms.has(amNorm)),
    );

    if (existing) {
      if (enNorm) existing.enNorms.add(enNorm);
      if (amNorm) existing.amNorms.add(amNorm);
      if (!existing.en && en) existing.en = en;
      if (!existing.am && am) existing.am = am;
      if (!existing.om && om) existing.om = om;
      existing.count += 1;
    } else {
      clusters.push({
        enNorms: new Set(enNorm ? [enNorm] : []),
        amNorms: new Set(amNorm ? [amNorm] : []),
        en,
        am,
        om,
        count: 1,
      });
    }
  }

  return clusters.map(({ en, am, om, count }) => ({ en, am, om, count }));
}

export async function promoteHighFrequencyCustomPartsTx(
  tx: Tx,
  threshold: number,
  actorId?: string | null,
): Promise<{ promotedParts: number; linkedItems: number }> {
  const safeThreshold = clampThreshold(threshold);
  const rows = await getUnmatchedItemsForMatching(tx);
  const clusters = clusterUnmatchedRows(rows);

  let promotedParts = 0;
  let linkedItems = 0;

  for (const cluster of clusters) {
    if (cluster.count < safeThreshold) continue;
    const res = await promoteCustomPartTx(tx, {
      en: cluster.en,
      am: cluster.am,
      om: cluster.om,
      actorId,
      extraCount: 0,
    });
    promotedParts += 1;
    linkedItems += res.linkedCount;
  }

  return { promotedParts, linkedItems };
}

export async function getUnmatchedCustomPartsStats(
  threshold: number,
  executor: DbExecutor = db,
): Promise<{
  unmatchedGroups: number;
  qualifyingGroups: number;
  qualifyingItems: number;
}> {
  const safeThreshold = clampThreshold(threshold);
  const rows = await getUnmatchedItemsForMatching(executor);
  const clusters = clusterUnmatchedRows(rows);

  let qualifyingGroups = 0;
  let qualifyingItems = 0;
  for (const c of clusters) {
    if (c.count >= safeThreshold) {
      qualifyingGroups += 1;
      qualifyingItems += c.count;
    }
  }

  return {
    unmatchedGroups: clusters.length,
    qualifyingGroups,
    qualifyingItems,
  };
}
