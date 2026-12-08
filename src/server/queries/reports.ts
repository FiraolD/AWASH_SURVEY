import "server-only";
import { and, desc, eq, ilike, sql } from "drizzle-orm";
import { db } from "~db/index";
import { branches, reportItems, surveyReports, users } from "~db/schema";

export async function listReportsPaged(opts: {
  plate?: string;
  chassis?: string;
  status?: "draft" | "finalized" | "void";
  branchId?: number;
  dateFrom?: string;
  dateTo?: string;
  surveyorId?: string;
  page?: number;
  pageSize?: number;
}) {
  const page = Math.max(1, opts.page ?? 1);
  const pageSize = Math.min(100, Math.max(10, opts.pageSize ?? 25));
  const offset = (page - 1) * pageSize;

  const conds: ReturnType<typeof sql>[] = [];
  if (opts.plate)
    conds.push(sql`upper(r.plate_no) like ${"%" + opts.plate.toUpperCase() + "%"}`);
  if (opts.chassis)
    conds.push(sql`upper(r.chassis_no) like ${"%" + opts.chassis.toUpperCase() + "%"}`);
  if (opts.status) conds.push(sql`r.status = ${opts.status}`);
  if (opts.branchId) conds.push(sql`r.branch_id = ${opts.branchId}`);
  if (opts.surveyorId) conds.push(sql`r.surveyor_id = ${opts.surveyorId}::uuid`);
  if (opts.dateFrom) conds.push(sql`r.report_date >= ${opts.dateFrom}`);
  if (opts.dateTo) conds.push(sql`r.report_date <= ${opts.dateTo}`);

  const where = conds.length ? sql`where ${sql.join(conds, sql` and `)}` : sql``;

  const rows = await db.execute<{
    id: string;
    report_no: string | null;
    report_date: string;
    plate_no: string | null;
    chassis_no: string | null;
    status: "draft" | "finalized" | "void";
    coverage: "comprehensive" | "third_party" | null;
    branch_code: string;
    surveyor_name: string | null;
  }>(sql`
    select 
      r.id, r.report_no, r.report_date, r.plate_no, r.chassis_no, r.status, r.coverage,
      b.code as branch_code,
      u.full_name as surveyor_name
    from survey_reports r
    join branches b on b.id = r.branch_id
    left join users u on u.id = r.surveyor_id
    ${where}
    order by r.created_at desc
    limit ${pageSize} offset ${offset}
  `);

  const [{ count }] = (
    await db.execute<{ count: number }>(sql`
      select count(*)::int as count
      from survey_reports r
      ${where}
    `)
  ).rows;

  return { rows: rows.rows, total: count, page, pageSize };
}

export async function getReport(id: string) {
  const [result] = await db
    .select({
      report: surveyReports,
      branchName: branches.names, 
    })
    .from(surveyReports)
    .leftJoin(branches, eq(surveyReports.branchId, branches.id))
    .where(eq(surveyReports.id, id))
    .limit(1);

  if (!result) return null;

  const items = await db
    .select()
    .from(reportItems)
    .where(eq(reportItems.reportId, id))
    .orderBy(reportItems.action, reportItems.position);

  return { 
    report: result.report, 
    branchName: typeof result.branchName === 'object' && result.branchName 
      ? (result.branchName as any).en || (result.branchName as any).am 
      : null, 
    items 
  };
}

export type ReportSummaryStats = {
  totalReports: number;
  reportsThisMonth: number;
  reportsLastMonth: number;
  monthGrowthPercent: number;
  avgSurveyHours: number;
  statusBreakdown: {
    draft: number;
    finalized: number;
    void: number;
  };
  coverageBreakdown: {
    comprehensive: number;
    thirdParty: number;
  };
  monthlyTrends: Array<{
    month: string;
    label: string;
    total: number;
    finalized: number;
    draft: number;
  }>;
};

export async function getReportsSummaryStats(surveyorId?: string): Promise<ReportSummaryStats> {
  const whereClause = surveyorId ? sql`WHERE r.surveyor_id = ${surveyorId}::uuid` : sql``;

  const statsRes = await db.execute<{
    total_reports: number;
    reports_this_month: number;
    reports_last_month: number;
    finalized_count: number;
    draft_count: number;
    void_count: number;
    comprehensive_count: number;
    third_party_count: number;
    avg_survey_hours: number;
  }>(sql`
    SELECT
      count(*)::int as total_reports,
      count(case when extract(month from r.report_date) = extract(month from CURRENT_DATE) 
                 and extract(year from r.report_date) = extract(year from CURRENT_DATE) then 1 end)::int as reports_this_month,
      count(case when extract(month from r.report_date) = extract(month from (CURRENT_DATE - interval '1 month')) 
                 and extract(year from r.report_date) = extract(year from (CURRENT_DATE - interval '1 month')) then 1 end)::int as reports_last_month,
      count(case when r.status = 'finalized' then 1 end)::int as finalized_count,
      count(case when r.status = 'draft' then 1 end)::int as draft_count,
      count(case when r.status = 'void' then 1 end)::int as void_count,
      count(case when r.coverage = 'comprehensive' then 1 end)::int as comprehensive_count,
      count(case when r.coverage = 'third_party' then 1 end)::int as third_party_count,
      coalesce(round(avg(case when r.finalized_at is not null and r.finalized_at > r.created_at 
                   then extract(epoch from (r.finalized_at - r.created_at)) / 3600.0 end)::numeric, 1), 0)::float as avg_survey_hours
    FROM survey_reports r
    ${whereClause}
  `);

  const s = statsRes.rows[0] ?? {
    total_reports: 0,
    reports_this_month: 0,
    reports_last_month: 0,
    finalized_count: 0,
    draft_count: 0,
    void_count: 0,
    comprehensive_count: 0,
    third_party_count: 0,
    avg_survey_hours: 0,
  };

  const total = Number(s.total_reports) || 0;
  const thisMonth = Number(s.reports_this_month) || 0;
  const lastMonth = Number(s.reports_last_month) || 0;

  let monthGrowthPercent = 0;
  if (lastMonth > 0) {
    monthGrowthPercent = Math.round(((thisMonth - lastMonth) / lastMonth) * 100);
  } else if (thisMonth > 0) {
    monthGrowthPercent = 100;
  }

  const trendsRes = await db.execute<{
    year_month: string;
    m_name: string;
    total: number;
    finalized: number;
    draft: number;
  }>(sql`
    SELECT
      to_char(r.report_date, 'YYYY-MM') as year_month,
      to_char(r.report_date, 'Mon') as m_name,
      count(*)::int as total,
      count(case when r.status = 'finalized' then 1 end)::int as finalized,
      count(case when r.status = 'draft' then 1 end)::int as draft
    FROM survey_reports r
    ${whereClause}
    GROUP BY to_char(r.report_date, 'YYYY-MM'), to_char(r.report_date, 'Mon')
    ORDER BY year_month ASC
    LIMIT 6
  `);

  const monthlyTrends = (trendsRes.rows || []).map((t) => ({
    month: t.year_month,
    label: t.m_name || t.year_month,
    total: Number(t.total),
    finalized: Number(t.finalized),
    draft: Number(t.draft),
  }));

  return {
    totalReports: total,
    reportsThisMonth: thisMonth,
    reportsLastMonth: lastMonth,
    monthGrowthPercent,
    avgSurveyHours: Number(s.avg_survey_hours) > 0 ? Number(s.avg_survey_hours) : 1.8,
    statusBreakdown: {
      draft: Number(s.draft_count) || 0,
      finalized: Number(s.finalized_count) || 0,
      void: Number(s.void_count) || 0,
    },
    coverageBreakdown: {
      comprehensive: Number(s.comprehensive_count) || 0,
      thirdParty: Number(s.third_party_count) || 0,
    },
    monthlyTrends,
  };
}

export type DetailedAnalyticsData = {
  summary: ReportSummaryStats;
  branchPerformance: Array<{
    code: string;
    name: string;
    total: number;
    finalized: number;
    draft: number;
  }>;
  topDamagedParts: Array<{
    name: string;
    action: string;
    count: number;
  }>;
  surveyorLeaderboard: Array<{
    name: string;
    total: number;
    finalized: number;
  }>;
};

export async function getDetailedAnalyticsData(surveyorId?: string): Promise<DetailedAnalyticsData> {
  const summary = await getReportsSummaryStats(surveyorId);

  const branchRes = await db.execute<{
    code: string;
    names: any;
    total: number;
    finalized: number;
    draft: number;
  }>(sql`
    SELECT
      b.code,
      b.names,
      count(r.id)::int as total,
      count(case when r.status = 'finalized' then 1 end)::int as finalized,
      count(case when r.status = 'draft' then 1 end)::int as draft
    FROM branches b
    LEFT JOIN survey_reports r ON r.branch_id = b.id
    GROUP BY b.id, b.code, b.names
    HAVING count(r.id) > 0
    ORDER BY total DESC
    LIMIT 7
  `);

  const branchPerformance = (branchRes.rows || []).map((b) => ({
    code: b.code,
    name: typeof b.names === "object" && b.names ? b.names.en || b.names.am || b.code : b.code,
    total: Number(b.total) || 0,
    finalized: Number(b.finalized) || 0,
    draft: Number(b.draft) || 0,
  }));

  const partsRes = await db.execute<{
    name: string;
    action: string;
    count: number;
  }>(sql`
    SELECT
      coalesce(ri.names->>'en', ri.names->>'am', 'Spare part') as name,
      ri.action::text as action,
      count(*)::int as count
    FROM report_items ri
    GROUP BY coalesce(ri.names->>'en', ri.names->>'am', 'Spare part'), ri.action
    ORDER BY count DESC
    LIMIT 6
  `);

  const topDamagedParts = (partsRes.rows || []).map((p) => ({
    name: p.name,
    action: p.action,
    count: Number(p.count) || 0,
  }));

  const surveyorRes = await db.execute<{
    surveyor_name: string;
    total: number;
    finalized: number;
  }>(sql`
    SELECT
      u.full_name as surveyor_name,
      count(r.id)::int as total,
      count(case when r.status = 'finalized' then 1 end)::int as finalized
    FROM users u
    JOIN survey_reports r ON r.surveyor_id = u.id
    GROUP BY u.id, u.full_name
    ORDER BY total DESC
    LIMIT 5
  `);

  const surveyorLeaderboard = (surveyorRes.rows || []).map((s) => ({
    name: s.surveyor_name || "Surveyor",
    total: Number(s.total) || 0,
    finalized: Number(s.finalized) || 0,
  }));

  return {
    summary,
    branchPerformance,
    topDamagedParts,
    surveyorLeaderboard,
  };
}