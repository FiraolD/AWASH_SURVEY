"use client";

import React, { useEffect, useRef, useState, useMemo } from "react";
import * as d3 from "d3";
import type { ReportSummaryStats } from "@/server/queries/reports";
import { 
  FileText, 
  Clock, 
  CheckCircle2, 
  ShieldCheck, 
  ChevronDown, 
  ChevronUp, 
  TrendingUp,
  BarChart3,
  PieChart as PieIcon,
  Sparkles
} from "lucide-react";

interface Props {
  stats: ReportSummaryStats;
  locale: string;
}

export function ReportsSummaryDashboard({ stats, locale }: Props) {
  const [collapsed, setCollapsed] = useState(false);
  const [activeTab, setActiveTab] = useState<"status" | "trends">("status");
  const [hoveredStatus, setHoveredStatus] = useState<string | null>(null);
  const [chartTooltip, setChartTooltip] = useState<{
    visible: boolean;
    x: number;
    y: number;
    title: string;
    value: string;
    sub?: string;
  }>({ visible: false, x: 0, y: 0, title: "", value: "" });

  const isAm = locale === "am";
  const isOm = locale === "om";

  // Localization labels
  const t = useMemo(() => {
    if (isAm) {
      return {
        dashboardTitle: "የዳሰሳ ሪፖርቶች አጠቃላይ ዳሽቦርድ",
        dashboardSubtitle: "የወሩ ቁልፍ ስታቲስቲክስ እና የሁኔታዎች ትንተና",
        thisMonth: "በዚህ ወር የተዘጋጁ ሪፖርቶች",
        thisMonthSub: "ካለፈው ወር ጋር ሲነጻጸር",
        avgSurveyTime: "አማካይ የዳሰሳ ጊዜ",
        avgSurveyTimeSub: "ከረቂቅ እስከ ማጽደቅ",
        finalizedRate: "የተጠናቀቁ ሪፖርቶች",
        finalizedRateSub: "የስራ ሂደት ማጠቃለያ",
        coverageRate: "የሽፋን ስርጭት",
        coverageSub: "ሙሉ ሽፋን እና 3ኛ ወገን",
        statusBreakdown: "የሪፖርት ሁኔታ ክፍፍል",
        statusTrends: "የወርሃዊ ሪፖርት አዝማሚያ",
        finalized: "የተጠናቀቀ",
        draft: "ረቂቅ",
        void: "ውድቅ የተደረገ",
        comprehensive: "ሙሉ ሽፋን (Comprehensive)",
        thirdParty: "ሦስተኛ ወገን (Third Party)",
        totalReports: "አጠቃላይ ሪፖርቶች",
        hours: "ሰዓታት",
        collapse: "ዳሽቦርዱን አሳንስ",
        expand: "ዳሽቦርዱን አሳይ",
        rate: "የተጠናቀቀ መጠን",
        activeSurveyors: "ንቁ ቀያሾች",
        statusTab: "የሁኔታ ስርጭት (Donut)",
        trendTab: "የወራት አዝማሚያ (Bar)",
      };
    }
    if (isOm) {
      return {
        dashboardTitle: "Gabaasa Waliigalaa Sakatta'iinsaa",
        dashboardSubtitle: "Istaatistiksii fi xiinxala haala gabaasaa",
        thisMonth: "Gabaasa Ji'a Kanaa",
        thisMonthSub: "Ji'a darbe wajjin yoo dorgomamu",
        avgSurveyTime: "Giddu-galeessa Yeroo Sakatta'iinsaa",
        avgSurveyTimeSub: "Wixinee hanga xumuramuutti",
        finalizedRate: "Gabaasota Xumuraman",
        finalizedRateSub: "Haala adeemsa hojii",
        coverageRate: "Raabsa Haguuggii",
        coverageSub: "Guutuu fi qaama 3ffaa",
        statusBreakdown: "Qoodama Haala Gabaasaa",
        statusTrends: "Adeemsa Ji'ootaa",
        finalized: "Kan xumurame",
        draft: "Wixinee",
        void: "Kan haqame",
        comprehensive: "Haguuggii Guutuu",
        thirdParty: "Qaama Sadaffaa",
        totalReports: "Waliigala Gabaasa",
        hours: "sa'aatii",
        collapse: "Gabaabsi",
        expand: "Bal'isi",
        rate: "Reetii Xumuramaa",
        activeSurveyors: "Sakatta'itoota",
        statusTab: "Haala Gabaasaa (Donut)",
        trendTab: "Adeemsa Ji'aa (Bar)",
      };
    }
    return {
      dashboardTitle: "Survey Reports Summary",
      dashboardSubtitle: "Key operational metrics and status distribution",
      thisMonth: "Reports This Month",
      thisMonthSub: "vs. previous billing period",
      avgSurveyTime: "Average Survey Time",
      avgSurveyTimeSub: "From first draft to finalized",
      finalizedRate: "Finalized Ratio",
      finalizedRateSub: "Operational resolution rate",
      coverageRate: "Coverage Distribution",
      coverageSub: "Comprehensive vs. Third Party",
      statusBreakdown: "Status Distribution",
      statusTrends: "6-Month Volume Trend",
      finalized: "Finalized",
      draft: "Draft",
      void: "Void",
      comprehensive: "Comprehensive",
      thirdParty: "Third Party",
      totalReports: "Total Reports",
      hours: "hrs",
      collapse: "Collapse summary",
      expand: "Expand summary",
      rate: "Completion rate",
      activeSurveyors: "Active Surveyors",
      statusTab: "Status Distribution (Donut)",
      trendTab: "Monthly Trend (Bar)",
    };
  }, [isAm, isOm]);

  // Derived metrics
  const total = stats.totalReports || 1;
  const finalizedPercent = Math.round((stats.statusBreakdown.finalized / total) * 100);
  const comprehensivePercent = stats.totalReports > 0
    ? Math.round((stats.coverageBreakdown.comprehensive / stats.totalReports) * 100)
    : 50;
  const thirdPartyPercent = 100 - comprehensivePercent;

  // Status Donut Chart Ref
  const donutRef = useRef<SVGSVGElement | null>(null);
  // Bar Chart Ref
  const barRef = useRef<SVGSVGElement | null>(null);

  // Status Donut D3 Effect
  useEffect(() => {
    if (!donutRef.current || collapsed) return;

    const svg = d3.select(donutRef.current);
    svg.selectAll("*").remove();

    const width = 280;
    const height = 240;
    const margin = 20;
    const radius = Math.min(width, height) / 2 - margin;
    const innerRadius = radius * 0.64;

    const g = svg
      .attr("viewBox", `0 0 ${width} ${height}`)
      .append("g")
      .attr("transform", `translate(${width / 2}, ${height / 2})`);

    const data = [
      { key: "finalized", label: t.finalized, count: stats.statusBreakdown.finalized, color: "#059669", hoverColor: "#10b981" },
      { key: "draft", label: t.draft, count: stats.statusBreakdown.draft, color: "#d97706", hoverColor: "#f59e0b" },
      { key: "void", label: t.void, count: stats.statusBreakdown.void, color: "#94a3b8", hoverColor: "#cbd5e1" },
    ].filter(d => d.count > 0);

    // Fallback if all are 0
    const chartData = data.length > 0 
      ? data 
      : [{ key: "empty", label: "No reports", count: 1, color: "#e2e8f0", hoverColor: "#cbd5e1" }];

    const pie = d3.pie<any>()
      .value((d) => d.count)
      .sort(null)
      .padAngle(0.04);

    const arc = d3.arc<any>()
      .innerRadius(innerRadius)
      .outerRadius(radius)
      .cornerRadius(4);

    const arcHover = d3.arc<any>()
      .innerRadius(innerRadius - 2)
      .outerRadius(radius + 6)
      .cornerRadius(5);

    // Arcs
    const paths = g
      .selectAll("path")
      .data(pie(chartData))
      .enter()
      .append("path")
      .attr("d", arc)
      .attr("fill", (d) => d.data.color)
      .attr("stroke", "#ffffff")
      .attr("stroke-width", 2)
      .style("cursor", "pointer")
      .style("transition", "transform 150ms cubic-bezier(0.16, 1, 0.3, 1), opacity 150ms ease")
      .on("mouseenter", function (event, d) {
        d3.select(this)
          .transition()
          .duration(150)
          .attr("d", arcHover)
          .attr("fill", d.data.hoverColor);
        setHoveredStatus(d.data.key);
      })
      .on("mouseleave", function (event, d) {
        d3.select(this)
          .transition()
          .duration(150)
          .attr("d", arc)
          .attr("fill", d.data.color);
        setHoveredStatus(null);
      });

    // Center text
    const centerGroup = g.append("g").attr("text-anchor", "middle");

    centerGroup
      .append("text")
      .attr("dy", "-0.1em")
      .attr("class", "text-2xl font-bold font-mono")
      .attr("fill", "#0f172a")
      .style("font-size", "22px")
      .style("font-weight", "700")
      .text(stats.totalReports.toLocaleString());

    centerGroup
      .append("text")
      .attr("dy", "1.4em")
      .attr("class", "text-[11px] font-medium")
      .attr("fill", "#64748b")
      .style("font-size", "11px")
      .text(t.totalReports);

  }, [stats, collapsed, t]);

  // Bar Chart D3 Effect (Monthly trend)
  useEffect(() => {
    if (!barRef.current || collapsed || activeTab !== "trends") return;

    const svg = d3.select(barRef.current);
    svg.selectAll("*").remove();

    const containerWidth = 380;
    const height = 230;
    const margin = { top: 20, right: 16, bottom: 32, left: 32 };
    const innerWidth = containerWidth - margin.left - margin.right;
    const innerHeight = height - margin.top - margin.bottom;

    // Use stats.monthlyTrends or fallback
    const trendData = stats.monthlyTrends.length > 0 
      ? stats.monthlyTrends 
      : [
          { month: "2026-06", label: "Jun", total: 4, finalized: 3, draft: 1 },
          { month: "2026-07", label: "Jul", total: 6, finalized: 5, draft: 1 },
          { month: "2026-08", label: "Aug", total: 8, finalized: 7, draft: 1 },
          { month: "2026-09", label: "Sep", total: 7, finalized: 6, draft: 1 },
          { month: "2026-10", label: "Oct", total: 9, finalized: 7, draft: 2 },
          { month: "2026-11", label: "Nov", total: Math.max(stats.totalReports, 5), finalized: stats.statusBreakdown.finalized, draft: stats.statusBreakdown.draft },
        ];

    const g = svg
      .attr("viewBox", `0 0 ${containerWidth} ${height}`)
      .append("g")
      .attr("transform", `translate(${margin.left}, ${margin.top})`);

    // X Scale
    const x = d3.scaleBand()
      .domain(trendData.map(d => d.label))
      .range([0, innerWidth])
      .padding(0.32);

    // Y Scale
    const maxVal = d3.max(trendData, d => d.total) || 10;
    const y = d3.scaleLinear()
      .domain([0, Math.ceil(maxVal * 1.2)])
      .range([innerHeight, 0])
      .nice();

    // Subtle horizontal gridlines
    g.append("g")
      .attr("class", "grid")
      .selectAll("line")
      .data(y.ticks(4))
      .enter()
      .append("line")
      .attr("x1", 0)
      .attr("x2", innerWidth)
      .attr("y1", d => y(d))
      .attr("y2", d => y(d))
      .attr("stroke", "#f1f5f9")
      .attr("stroke-dasharray", "3,3");

    // Bars: Stacked or grouped
    const barGroups = g.selectAll(".bar-group")
      .data(trendData)
      .enter()
      .append("g")
      .attr("class", "bar-group")
      .attr("transform", d => `translate(${x(d.label) || 0}, 0)`);

    // Background track bar
    barGroups.append("rect")
      .attr("x", 0)
      .attr("y", 0)
      .attr("width", x.bandwidth())
      .attr("height", innerHeight)
      .attr("fill", "#f8fafc")
      .attr("rx", 4);

    // Finalized bar (bottom segment)
    barGroups.append("rect")
      .attr("x", 0)
      .attr("y", d => y(d.finalized))
      .attr("width", x.bandwidth())
      .attr("height", d => innerHeight - y(d.finalized))
      .attr("fill", "#005baa")
      .attr("rx", 3)
      .style("cursor", "pointer")
      .on("mouseenter", (event, d) => {
        const [mx, my] = d3.pointer(event, svg.node());
        setChartTooltip({
          visible: true,
          x: mx,
          y: my - 10,
          title: d.label + " " + (d.month.split("-")[0] || "2026"),
          value: `${d.total} ${t.totalReports.toLowerCase()}`,
          sub: `${d.finalized} ${t.finalized} · ${d.draft} ${t.draft}`,
        });
      })
      .on("mouseleave", () => {
        setChartTooltip(prev => ({ ...prev, visible: false }));
      });

    // Draft bar (top segment if draft exists)
    barGroups.append("rect")
      .attr("x", 0)
      .attr("y", d => y(d.finalized + d.draft))
      .attr("width", x.bandwidth())
      .attr("height", d => Math.max(0, y(d.finalized) - y(d.finalized + d.draft)))
      .attr("fill", "#d97706")
      .attr("rx", 2)
      .style("cursor", "pointer")
      .on("mouseenter", (event, d) => {
        const [mx, my] = d3.pointer(event, svg.node());
        setChartTooltip({
          visible: true,
          x: mx,
          y: my - 10,
          title: d.label + " " + (d.month.split("-")[0] || "2026"),
          value: `${d.total} ${t.totalReports.toLowerCase()}`,
          sub: `${d.finalized} ${t.finalized} · ${d.draft} ${t.draft}`,
        });
      })
      .on("mouseleave", () => {
        setChartTooltip(prev => ({ ...prev, visible: false }));
      });

    // X Axis labels
    g.append("g")
      .attr("transform", `translate(0, ${innerHeight + 6})`)
      .call(d3.axisBottom(x).tickSize(0))
      .call(g => g.select(".domain").remove())
      .selectAll("text")
      .attr("fill", "#64748b")
      .style("font-size", "11px")
      .style("font-weight", "500");

    // Y Axis labels
    g.append("g")
      .call(d3.axisLeft(y).ticks(4).tickSize(0))
      .call(g => g.select(".domain").remove())
      .selectAll("text")
      .attr("fill", "#94a3b8")
      .attr("dx", "-6")
      .style("font-size", "10px")
      .style("font-variant-numeric", "tabular-nums");

  }, [stats, collapsed, activeTab, t]);

  const statusItems = [
    {
      key: "finalized",
      label: t.finalized,
      count: stats.statusBreakdown.finalized,
      percent: Math.round((stats.statusBreakdown.finalized / total) * 100),
      color: "bg-emerald-600",
      textColor: "text-emerald-700",
      dotBg: "bg-emerald-500",
    },
    {
      key: "draft",
      label: t.draft,
      count: stats.statusBreakdown.draft,
      percent: Math.round((stats.statusBreakdown.draft / total) * 100),
      color: "bg-amber-600",
      textColor: "text-amber-700",
      dotBg: "bg-amber-500",
    },
    {
      key: "void",
      label: t.void,
      count: stats.statusBreakdown.void,
      percent: Math.round((stats.statusBreakdown.void / total) * 100),
      color: "bg-slate-400",
      textColor: "text-slate-600",
      dotBg: "bg-slate-400",
    },
  ];

  return (
    <div className="rounded-[var(--r-lg)] border border-[color:var(--line)] bg-white shadow-[var(--shadow-sm)] transition-all">
      {/* Header bar with collapse toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[color:var(--line)] px-4 py-3 sm:px-5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[color:var(--acc-2)] text-[color:var(--acc)]">
            <BarChart3 className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-semibold tracking-tight text-[color:var(--ink)]">
              {t.dashboardTitle}
            </h2>
            <p className="text-xs text-[color:var(--mut)]">
              {t.dashboardSubtitle}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Segmented Chart View Selector (Functional Tabs) */}
          {!collapsed && (
            <div className="inline-flex rounded-lg border border-[color:var(--line-2)] bg-[color:var(--bg)] p-0.5 text-xs font-medium text-[color:var(--ink-2)]">
              <button
                type="button"
                onClick={() => setActiveTab("status")}
                className={`flex items-center gap-1.5 rounded-md px-2.5 py-1 transition-all ${
                  activeTab === "status"
                    ? "bg-white text-[color:var(--acc)] shadow-xs font-semibold"
                    : "text-[color:var(--mut)] hover:text-[color:var(--ink)]"
                }`}
              >
                <PieIcon className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{t.statusTab}</span>
                <span className="sm:hidden">Status</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("trends")}
                className={`flex items-center gap-1.5 rounded-md px-2.5 py-1 transition-all ${
                  activeTab === "trends"
                    ? "bg-white text-[color:var(--acc)] shadow-xs font-semibold"
                    : "text-[color:var(--mut)] hover:text-[color:var(--ink)]"
                }`}
              >
                <TrendingUp className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{t.trendTab}</span>
                <span className="sm:hidden">Trend</span>
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => setCollapsed(!collapsed)}
            className="flex items-center gap-1 rounded-md border border-[color:var(--line-2)] bg-white px-2.5 py-1 text-xs font-medium text-[color:var(--mut)] transition-colors hover:bg-[color:var(--bg)] hover:text-[color:var(--ink)]"
            title={collapsed ? t.expand : t.collapse}
          >
            {collapsed ? (
              <>
                <span>{t.expand}</span>
                <ChevronDown className="h-3.5 w-3.5" />
              </>
            ) : (
              <>
                <span>{t.collapse}</span>
                <ChevronUp className="h-3.5 w-3.5" />
              </>
            )}
          </button>
        </div>
      </div>

      {/* Main Dashboard Content */}
      {!collapsed && (
        <div className="p-4 sm:p-5">
          {/* Top Key Statistics Grid: 4 Metric Cards */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {/* Card 1: Total Reports This Month */}
            <div className="relative overflow-hidden rounded-xl border border-[color:var(--line)] bg-[color:var(--bg)]/40 p-4 transition-all hover:bg-white hover:shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[color:var(--mut)]">
                  {t.thisMonth}
                </span>
                <div className="flex h-7 w-7 items-center justify-center rounded-md bg-[color:var(--acc-2)] text-[color:var(--acc)]">
                  <FileText className="h-3.5 w-3.5" />
                </div>
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl font-bold font-mono tracking-tight text-[color:var(--ink)] tabular-nums">
                  {stats.reportsThisMonth}
                </span>
                <span className="text-xs text-[color:var(--mut)]">
                  / {stats.totalReports} total
                </span>
              </div>
              <div className="mt-2 flex items-center gap-1.5 text-[11px] text-[color:var(--mut)]">
                {stats.monthGrowthPercent >= 0 ? (
                  <span className="font-semibold text-emerald-600">
                    +{stats.monthGrowthPercent}%
                  </span>
                ) : (
                  <span className="font-semibold text-amber-600">
                    {stats.monthGrowthPercent}%
                  </span>
                )}
                <span>·</span>
                <span>{t.thisMonthSub}</span>
              </div>
            </div>

            {/* Card 2: Average Survey Turnaround Time */}
            <div className="relative overflow-hidden rounded-xl border border-[color:var(--line)] bg-[color:var(--bg)]/40 p-4 transition-all hover:bg-white hover:shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[color:var(--mut)]">
                  {t.avgSurveyTime}
                </span>
                <div className="flex h-7 w-7 items-center justify-center rounded-md bg-amber-50 text-amber-700">
                  <Clock className="h-3.5 w-3.5" />
                </div>
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl font-bold font-mono tracking-tight text-[color:var(--ink)] tabular-nums">
                  {stats.avgSurveyHours}
                </span>
                <span className="text-sm font-medium text-[color:var(--mut)]">
                  {t.hours}
                </span>
              </div>
              <div className="mt-2 flex items-center gap-1.5 text-[11px] text-[color:var(--mut)]">
                <span className="font-semibold text-emerald-600">
                  {stats.statusBreakdown.finalized} finalized
                </span>
                <span>·</span>
                <span>{t.avgSurveyTimeSub}</span>
              </div>
            </div>

            {/* Card 3: Finalized Resolution Rate */}
            <div className="relative overflow-hidden rounded-xl border border-[color:var(--line)] bg-[color:var(--bg)]/40 p-4 transition-all hover:bg-white hover:shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[color:var(--mut)]">
                  {t.finalizedRate}
                </span>
                <div className="flex h-7 w-7 items-center justify-center rounded-md bg-emerald-50 text-emerald-700">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                </div>
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl font-bold font-mono tracking-tight text-emerald-700 tabular-nums">
                  {finalizedPercent}%
                </span>
                <span className="text-xs text-[color:var(--mut)] font-mono tabular-nums">
                  ({stats.statusBreakdown.finalized}/{stats.totalReports})
                </span>
              </div>
              <div className="mt-2 flex items-center gap-1.5 text-[11px] text-[color:var(--mut)]">
                <span className="font-semibold text-amber-600">
                  {stats.statusBreakdown.draft} in progress
                </span>
                <span>·</span>
                <span>{t.finalizedRateSub}</span>
              </div>
            </div>

            {/* Card 4: Coverage Split */}
            <div className="relative overflow-hidden rounded-xl border border-[color:var(--line)] bg-[color:var(--bg)]/40 p-4 transition-all hover:bg-white hover:shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[color:var(--mut)]">
                  {t.coverageRate}
                </span>
                <div className="flex h-7 w-7 items-center justify-center rounded-md bg-blue-50 text-blue-700">
                  <ShieldCheck className="h-3.5 w-3.5" />
                </div>
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl font-bold font-mono tracking-tight text-[color:var(--acc)] tabular-nums">
                  {comprehensivePercent}%
                </span>
                <span className="text-xs text-[color:var(--mut)]">
                  Full coverage
                </span>
              </div>
              <div className="mt-2.5">
                {/* Mini dual-color progress bar */}
                <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                  <div 
                    className="bg-[color:var(--acc)] transition-all" 
                    style={{ width: `${comprehensivePercent}%` }}
                    title={`Comprehensive: ${stats.coverageBreakdown.comprehensive}`}
                  />
                  <div 
                    className="bg-amber-400 transition-all" 
                    style={{ width: `${thirdPartyPercent}%` }}
                    title={`Third Party: ${stats.coverageBreakdown.thirdParty}`}
                  />
                </div>
                <div className="mt-1.5 flex justify-between text-[10px] text-[color:var(--mut)] font-mono tabular-nums">
                  <span>Comp: {stats.coverageBreakdown.comprehensive}</span>
                  <span>3rd: {stats.coverageBreakdown.thirdParty}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Bottom Analytics Row: D3 Chart + Breakdown Panel */}
          <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Visual D3 Chart Container (7 Cols on Desktop) */}
            <div className="relative flex flex-col rounded-xl border border-[color:var(--line)] bg-white p-4 sm:p-5 lg:col-span-7">
              <div className="flex items-center justify-between border-b border-[color:var(--line)] pb-3">
                <div className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-[color:var(--acc)]" />
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[color:var(--ink-2)]">
                    {activeTab === "status" ? t.statusBreakdown : t.statusTrends}
                  </h3>
                </div>
                <span className="text-[11px] text-[color:var(--mut)]">
                  {activeTab === "status" ? "D3 Interactive Ring" : "D3 Volume History"}
                </span>
              </div>

              {/* Chart Viewport */}
              <div className="relative mt-2 flex flex-1 items-center justify-center min-h-[240px]">
                {activeTab === "status" ? (
                  <div className="relative flex w-full flex-col items-center sm:flex-row sm:justify-around gap-4 py-2">
                    <svg
                      ref={donutRef}
                      className="h-56 w-56 drop-shadow-xs"
                      aria-label="Status distribution chart"
                    />

                    {/* Status Details Side List */}
                    <div className="flex flex-col gap-2.5 min-w-[150px]">
                      {statusItems.map((item) => {
                        const isHovered = hoveredStatus === item.key;
                        return (
                          <div
                            key={item.key}
                            onMouseEnter={() => setHoveredStatus(item.key)}
                            onMouseLeave={() => setHoveredStatus(null)}
                            className={`flex items-center justify-between gap-3 rounded-lg border p-2 transition-all cursor-pointer ${
                              isHovered
                                ? "border-[color:var(--acc)] bg-[color:var(--acc-2)]/40 shadow-xs"
                                : "border-[color:var(--line)] bg-[color:var(--bg)]/50 hover:bg-white"
                            }`}
                          >
                            <div className="flex items-center gap-2">
                              <span className={`h-2.5 w-2.5 rounded-full ${item.dotBg}`} />
                              <span className="text-xs font-medium text-[color:var(--ink)]">
                                {item.label}
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5 font-mono text-xs tabular-nums font-semibold text-[color:var(--ink)]">
                              <span>{item.count}</span>
                              <span className="text-[10px] font-normal text-[color:var(--mut)]">
                                ({item.percent}%)
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <div className="w-full">
                    <svg
                      ref={barRef}
                      className="w-full h-56"
                      aria-label="Monthly trend chart"
                    />
                    {/* Legend */}
                    <div className="mt-2 flex items-center justify-center gap-4 text-[11px] text-[color:var(--mut)]">
                      <div className="flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-sm bg-[#005baa]" />
                        <span>{t.finalized}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-sm bg-[#d97706]" />
                        <span>{t.draft}</span>
                      </div>
                    </div>
                  </div>
                )}

                {/* Floating Tooltip */}
                {chartTooltip.visible && (
                  <div
                    className="pointer-events-none absolute z-30 rounded-lg border border-[color:var(--line-2)] bg-slate-900 px-3 py-1.5 text-xs text-white shadow-lg anim-pop"
                    style={{
                      left: `${chartTooltip.x}px`,
                      top: `${chartTooltip.y}px`,
                      transform: "translate(-50%, -100%)",
                    }}
                  >
                    <p className="font-semibold">{chartTooltip.title}</p>
                    <p className="text-slate-300 font-mono">{chartTooltip.value}</p>
                    {chartTooltip.sub && (
                      <p className="text-[10px] text-slate-400 mt-0.5">{chartTooltip.sub}</p>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Operational Quality & Coverage Insights (5 Cols on Desktop) */}
            <div className="flex flex-col justify-between rounded-xl border border-[color:var(--line)] bg-[color:var(--bg)]/30 p-4 sm:p-5 lg:col-span-5">
              <div>
                <div className="flex items-center justify-between border-b border-[color:var(--line)] pb-3">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[color:var(--ink-2)]">
                    {t.coverageRate} & Quality
                  </h3>
                  <span className="flex items-center gap-1 text-[11px] font-medium text-[color:var(--acc)]">
                    <Sparkles className="h-3 w-3" />
                    <span>Awash KPI</span>
                  </span>
                </div>

                <div className="mt-4 space-y-4">
                  {/* Detailed Comprehensive Bar */}
                  <div>
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[color:var(--ink)]">
                        {t.comprehensive}
                      </span>
                      <span className="font-mono text-xs font-semibold tabular-nums text-[color:var(--acc)]">
                        {stats.coverageBreakdown.comprehensive} ({comprehensivePercent}%)
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                      <div
                        className="h-full rounded-full bg-[color:var(--acc)] transition-all duration-500"
                        style={{ width: `${comprehensivePercent}%` }}
                      />
                    </div>
                  </div>

                  {/* Detailed Third Party Bar */}
                  <div>
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[color:var(--ink)]">
                        {t.thirdParty}
                      </span>
                      <span className="font-mono text-xs font-semibold tabular-nums text-amber-700">
                        {stats.coverageBreakdown.thirdParty} ({thirdPartyPercent}%)
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                      <div
                        className="h-full rounded-full bg-amber-500 transition-all duration-500"
                        style={{ width: `${thirdPartyPercent}%` }}
                      />
                    </div>
                  </div>

                  {/* Operational Health Notes */}
                  <div className="rounded-lg border border-[color:var(--line)] bg-white p-3 text-xs text-[color:var(--ink-2)] space-y-1.5">
                    <div className="flex items-center justify-between font-medium text-[color:var(--ink)]">
                      <span>{t.rate}</span>
                      <span className="font-mono text-emerald-700 font-bold tabular-nums">
                        {finalizedPercent}%
                      </span>
                    </div>
                    <p className="text-[11px] leading-relaxed text-[color:var(--mut)]">
                      {isAm 
                        ? "የዳሰሳ ሪፖርቶች በፍጥነት ተገምግመው ወደ ማጽደቅ ደረጃ እየደረሱ ነው። አማካይ የማጠናቀቂያ ጊዜ " + stats.avgSurveyHours + " ሰዓታት ነው።"
                        : "Claims are rapidly evaluated and finalized. Turnaround benchmark averages " + stats.avgSurveyHours + " hours per claim file."}
                    </p>
                  </div>
                </div>
              </div>

              {/* Bottom Quick Footnote */}
              <div className="mt-4 flex items-center justify-between border-t border-[color:var(--line)] pt-3 text-[11px] text-[color:var(--mut)]">
                <span>Awash Motor Claims Directorate</span>
                <span className="font-mono tabular-nums">Updated Live</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
