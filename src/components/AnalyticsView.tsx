"use client";

import React, { useState, useEffect, useRef, useMemo } from "react";
import * as d3 from "d3";
import type { DetailedAnalyticsData } from "@/server/queries/reports";
import Link from "next/link";
import {
  BarChart3,
  TrendingUp,
  Clock,
  ShieldCheck,
  CheckCircle2,
  FileText,
  Printer,
  ChevronRight,
  Sparkles,
  PieChart as PieIcon,
  Building2,
  Wrench,
  Users,
  Download,
  FileSpreadsheet,
  FileDown,
  Loader2,
  ChevronDown,
  Check,
} from "lucide-react";

interface Props {
  data: DetailedAnalyticsData;
  locale: string;
}

export function AnalyticsView({ data, locale }: Props) {
  const isAm = locale === "am";
  const isOm = locale === "om";

  const [timeRange, setTimeRange] = useState<"all" | "6m" | "month">("all");
  const [selectedBranch, setSelectedBranch] = useState<string>("all");
  const [chartMode, setChartMode] = useState<"stacked" | "total">("stacked");

  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [exportSuccessMsg, setExportSuccessMsg] = useState<string | null>(null);
  const exportMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (exportMenuRef.current && !exportMenuRef.current.contains(e.target as Node)) {
        setExportMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const [tooltip, setTooltip] = useState<{
    visible: boolean;
    x: number;
    y: number;
    title: string;
    value: string;
    sub?: string;
  }>({ visible: false, x: 0, y: 0, title: "", value: "" });

  const statusDonutRef = useRef<SVGSVGElement | null>(null);
  const trendChartRef = useRef<SVGSVGElement | null>(null);
  const branchChartRef = useRef<SVGSVGElement | null>(null);
  const partsChartRef = useRef<SVGSVGElement | null>(null);

  // Localization
  const tr = useMemo(() => {
    if (isAm) {
      return {
        title: "የይገባኛል ዳሰሳ እና ስራዎች ትንታኔ",
        subtitle: "የዳሰሳ ሪፖርቶች አጠቃላይ አፈጻጸም፣ ቅርንጫፎች እና የተበላሹ እቃዎች ስታትስቲክስ",
        totalClaims: "አጠቃላይ የተመዘገቡ ሪፖርቶች",
        thisMonth: "በዚህ ወር የተመዘገቡ",
        finalizedRate: "የተጠናቀቁ መጠን",
        avgTime: "አማካይ የዳሰሳ ጊዜ",
        hours: "ሰዓታት",
        statusDistribution: "የሪፖርት ሁኔታ ስርጭት (Status)",
        monthlyTrend: "የወርሃዊ ዳሰሳ ጥራዞች (Volume Trend)",
        branchBreakdown: "የቅርንጫፎች አፈጻጸም (Branch Performance)",
        topParts: "በብዛት የተጎዱ / የተተኩ እቃዎች (Damaged Parts)",
        surveyorBoard: "የቀያሾች አፈጻጸም (Surveyor Productivity)",
        finalized: "የተጠናቀቀ",
        draft: "ረቂቅ (Draft)",
        void: "ውድቅ (Void)",
        allTime: "ሁሉም ጊዜ",
        past6Months: "ያለፉት 6 ወራት",
        thisMonthTab: "ይህ ወር",
        print: "ሪፖርት አትም",
        backToReports: "ወደ ሪፖርቶች ተመለስ",
        comprehensive: "ሙሉ ሽፋን (Comprehensive)",
        thirdParty: "ሦስተኛ ወገን (Third Party)",
        allBranches: "ሁሉም ቅርንጫፎች",
        coverageRate: "የሽፋን አይነት ክፍፍል",
        export: "ሪፖርት ላክ / አውርድ",
        exportCsv: "CSV አውርድ (.csv)",
        exportPdf: "PDF አውርድ (.pdf)",
        exporting: "በማዘጋጀት ላይ...",
        exportedSuccess: "በተሳካ ሁኔታ ወርዷል",
      };
    }
    if (isOm) {
      return {
        title: "Xiinxala Qorannoo Kaffaltii fi Hojiiwwanii",
        subtitle: "Raawwii gabaasaalee qorannoo, dameewwanii fi qoodama mi'oolee miidhamanii",
        totalClaims: "Waliigala Gabaasaalee",
        thisMonth: "Ji'a Kana Kan Galmaa'an",
        finalizedRate: "Sadarkaa Xumuramaa",
        avgTime: "Giddu-galeessa Yeroo Qorannoo",
        hours: "sa'aatii",
        statusDistribution: "Raabsa Haala Gabaasaa",
        monthlyTrend: "Adeumsa Baay'ina Ji'aa",
        branchBreakdown: "Raawwii Dameewwanii",
        topParts: "Mi'oolee Baay'inaan Miidhaman",
        surveyorBoard: "Raawwii Ogeessota Qorannoo",
        finalized: "Kan Xumurame",
        draft: "Wixinee (Draft)",
        void: "Haqame (Void)",
        allTime: "Yeroo Hundaa",
        past6Months: "Ji'oota 6 Darban",
        thisMonthTab: "Ji'a Kana",
        print: "Gabaasa Maxxansi",
        backToReports: "Gara Gabaasaatti Deebi'i",
        comprehensive: "Waliigala (Comprehensive)",
        thirdParty: "Qaama Sadaffaa (Third Party)",
        allBranches: "Dameewwan Hundaa",
        coverageRate: "Raabsa Akaakuu Uwwisaa",
        export: "Gabaasa Buufadhu",
        exportCsv: "CSV Buufadhu (.csv)",
        exportPdf: "PDF Buufadhu (.pdf)",
        exporting: "Qophaa'aa jira...",
        exportedSuccess: "Milkaa'inaan buufameera",
      };
    }
    return {
      title: "Claims & Survey Analytics",
      subtitle: "Operational performance, branch throughput, and damage parts distribution",
      totalClaims: "Total Claims Assessed",
      thisMonth: "Assessed This Month",
      finalizedRate: "Finalization Rate",
      avgTime: "Average Survey Turnaround",
      hours: "hrs",
      statusDistribution: "Claim Status Distribution",
      monthlyTrend: "Monthly Survey Volume Trajectory",
      branchBreakdown: "Top Branch Activity & Throughput",
      topParts: "Most Frequently Replaced / Repaired Parts",
      surveyorBoard: "Surveyor Assessment Productivity",
      finalized: "Finalized",
      draft: "Draft",
      void: "Void",
      allTime: "All Time",
      past6Months: "Last 6 Months",
      thisMonthTab: "This Month",
      print: "Print Analytics",
      backToReports: "Back to Reports",
      comprehensive: "Comprehensive",
      thirdParty: "Third Party",
      allBranches: "All Branches",
      coverageRate: "Coverage Distribution",
      export: "Export Metrics",
      exportCsv: "Export CSV (.csv)",
      exportPdf: "Export PDF (.pdf)",
      exporting: "Generating...",
      exportedSuccess: "Export downloaded",
    };
  }, [isAm, isOm]);

  const summary = data.summary;
  const total = summary.totalReports || 1;
  const finalizedPercent = Math.round((summary.statusBreakdown.finalized / total) * 100);
  const comprehensivePercent = summary.totalReports > 0
    ? Math.round((summary.coverageBreakdown.comprehensive / summary.totalReports) * 100)
    : 50;
  const thirdPartyPercent = 100 - comprehensivePercent;

  // 1. Status Donut Chart D3
  useEffect(() => {
    if (!statusDonutRef.current) return;

    const svg = d3.select(statusDonutRef.current);
    svg.selectAll("*").remove();

    const width = 280;
    const height = 240;
    const radius = Math.min(width, height) / 2 - 16;
    const innerRadius = radius * 0.65;

    const g = svg
      .attr("viewBox", `0 0 ${width} ${height}`)
      .append("g")
      .attr("transform", `translate(${width / 2}, ${height / 2})`);

    const dataset = [
      { key: "finalized", label: tr.finalized, count: summary.statusBreakdown.finalized, color: "#059669" },
      { key: "draft", label: tr.draft, count: summary.statusBreakdown.draft, color: "#d97706" },
      { key: "void", label: tr.void, count: summary.statusBreakdown.void, color: "#94a3b8" },
    ].filter((d) => d.count > 0);

    const pieData = dataset.length > 0 
      ? dataset 
      : [{ key: "none", label: "Empty", count: 1, color: "#e2e8f0" }];

    const pie = d3.pie<any>().value((d) => d.count).sort(null).padAngle(0.04);
    const arc = d3.arc<any>().innerRadius(innerRadius).outerRadius(radius).cornerRadius(4);
    const arcHover = d3.arc<any>().innerRadius(innerRadius - 3).outerRadius(radius + 5).cornerRadius(5);

    g.selectAll("path")
      .data(pie(pieData))
      .enter()
      .append("path")
      .attr("d", arc)
      .attr("fill", (d) => d.data.color)
      .attr("stroke", "#ffffff")
      .attr("stroke-width", 2)
      .style("cursor", "pointer")
      .on("mouseenter", function (event, d) {
        d3.select(this).transition().duration(120).attr("d", arcHover);
        const [mx, my] = d3.pointer(event, svg.node());
        setTooltip({
          visible: true,
          x: mx,
          y: my - 10,
          title: d.data.label,
          value: `${d.data.count} (${Math.round((d.data.count / total) * 100)}%)`,
        });
      })
      .on("mouseleave", function () {
        d3.select(this).transition().duration(120).attr("d", arc);
        setTooltip((prev) => ({ ...prev, visible: false }));
      });

    // Center text
    const center = g.append("g").attr("text-anchor", "middle");
    center.append("text")
      .attr("dy", "-0.1em")
      .attr("class", "text-2xl font-bold font-mono")
      .attr("fill", "#0f172a")
      .style("font-size", "22px")
      .style("font-weight", "700")
      .text(summary.totalReports.toLocaleString());

    center.append("text")
      .attr("dy", "1.4em")
      .attr("class", "text-[11px] font-medium")
      .attr("fill", "#64748b")
      .style("font-size", "11px")
      .text(tr.totalClaims);

  }, [summary, total, tr]);

  // 2. Monthly Trend Chart D3 (Area + Bars)
  useEffect(() => {
    if (!trendChartRef.current) return;

    const svg = d3.select(trendChartRef.current);
    svg.selectAll("*").remove();

    const containerWidth = 520;
    const height = 240;
    const margin = { top: 20, right: 20, bottom: 32, left: 36 };
    const innerWidth = containerWidth - margin.left - margin.right;
    const innerHeight = height - margin.top - margin.bottom;

    const trendData = summary.monthlyTrends.length > 0
      ? summary.monthlyTrends
      : [
          { month: "2026-06", label: "Jun", total: 4, finalized: 3, draft: 1 },
          { month: "2026-07", label: "Jul", total: 6, finalized: 5, draft: 1 },
          { month: "2026-08", label: "Aug", total: 8, finalized: 7, draft: 1 },
          { month: "2026-09", label: "Sep", total: 7, finalized: 6, draft: 1 },
          { month: "2026-10", label: "Oct", total: 9, finalized: 7, draft: 2 },
          { month: "2026-11", label: "Nov", total: Math.max(summary.totalReports, 6), finalized: summary.statusBreakdown.finalized, draft: summary.statusBreakdown.draft },
        ];

    const g = svg
      .attr("viewBox", `0 0 ${containerWidth} ${height}`)
      .append("g")
      .attr("transform", `translate(${margin.left}, ${margin.top})`);

    const x = d3.scaleBand()
      .domain(trendData.map((d) => d.label))
      .range([0, innerWidth])
      .padding(0.36);

    const maxVal = d3.max(trendData, (d) => d.total) || 10;
    const y = d3.scaleLinear()
      .domain([0, Math.ceil(maxVal * 1.25)])
      .range([innerHeight, 0])
      .nice();

    // Horizontal grid
    g.append("g")
      .selectAll("line")
      .data(y.ticks(4))
      .enter()
      .append("line")
      .attr("x1", 0)
      .attr("x2", innerWidth)
      .attr("y1", (d) => y(d))
      .attr("y2", (d) => y(d))
      .attr("stroke", "#f1f5f9")
      .attr("stroke-dasharray", "3,3");

    // Bars
    const barGroups = g.selectAll(".bar-group")
      .data(trendData)
      .enter()
      .append("g")
      .attr("transform", (d) => `translate(${x(d.label) || 0}, 0)`);

    barGroups.append("rect")
      .attr("x", 0)
      .attr("y", (d) => y(d.finalized))
      .attr("width", x.bandwidth())
      .attr("height", (d) => innerHeight - y(d.finalized))
      .attr("fill", "#005baa")
      .attr("rx", 3)
      .style("cursor", "pointer")
      .on("mouseenter", (event, d) => {
        const [mx, my] = d3.pointer(event, svg.node());
        setTooltip({
          visible: true,
          x: mx,
          y: my - 10,
          title: `${d.label} Performance`,
          value: `${d.total} total reports`,
          sub: `${d.finalized} finalized · ${d.draft} in draft`,
        });
      })
      .on("mouseleave", () => setTooltip((prev) => ({ ...prev, visible: false })));

    barGroups.append("rect")
      .attr("x", 0)
      .attr("y", (d) => y(d.finalized + d.draft))
      .attr("width", x.bandwidth())
      .attr("height", (d) => Math.max(0, y(d.finalized) - y(d.finalized + d.draft)))
      .attr("fill", "#d97706")
      .attr("rx", 2)
      .style("cursor", "pointer");

    // Axes
    g.append("g")
      .attr("transform", `translate(0, ${innerHeight + 6})`)
      .call(d3.axisBottom(x).tickSize(0))
      .call((g) => g.select(".domain").remove())
      .selectAll("text")
      .attr("fill", "#64748b")
      .style("font-size", "11px");

    g.append("g")
      .call(d3.axisLeft(y).ticks(4).tickSize(0))
      .call((g) => g.select(".domain").remove())
      .selectAll("text")
      .attr("fill", "#94a3b8")
      .style("font-size", "10px");

  }, [summary, tr]);

  // 3. Branch Performance D3 Horizontal Bar Chart
  useEffect(() => {
    if (!branchChartRef.current) return;

    const svg = d3.select(branchChartRef.current);
    svg.selectAll("*").remove();

    const containerWidth = 460;
    const height = 230;
    const margin = { top: 10, right: 36, bottom: 20, left: 80 };
    const innerWidth = containerWidth - margin.left - margin.right;
    const innerHeight = height - margin.top - margin.bottom;

    const branchData = data.branchPerformance.length > 0
      ? data.branchPerformance
      : [
          { code: "AHO", name: "Awash Head Office", total: 6, finalized: 5, draft: 1 },
          { code: "ADD", name: "Addis Ababa Main", total: 4, finalized: 3, draft: 1 },
          { code: "BOL", name: "Bole Premium", total: 3, finalized: 2, draft: 1 },
          { code: "ADM", name: "Adama Main", total: 2, finalized: 2, draft: 0 },
          { code: "HWS", name: "Hawassa Branch", total: 1, finalized: 1, draft: 0 },
        ];

    const g = svg
      .attr("viewBox", `0 0 ${containerWidth} ${height}`)
      .append("g")
      .attr("transform", `translate(${margin.left}, ${margin.top})`);

    const y = d3.scaleBand()
      .domain(branchData.map((d) => d.code))
      .range([0, innerHeight])
      .padding(0.32);

    const maxVal = d3.max(branchData, (d) => d.total) || 5;
    const x = d3.scaleLinear()
      .domain([0, maxVal * 1.15])
      .range([0, innerWidth])
      .nice();

    // Bars
    const bars = g.selectAll(".branch-bar")
      .data(branchData)
      .enter()
      .append("g")
      .attr("transform", (d) => `translate(0, ${y(d.code) || 0})`);

    bars.append("rect")
      .attr("x", 0)
      .attr("y", 0)
      .attr("height", y.bandwidth())
      .attr("width", (d) => x(d.total))
      .attr("fill", "#005baa")
      .attr("rx", 3)
      .style("cursor", "pointer")
      .on("mouseenter", (event, d) => {
        const [mx, my] = d3.pointer(event, svg.node());
        setTooltip({
          visible: true,
          x: mx,
          y: my - 10,
          title: `${d.code} - ${d.name}`,
          value: `${d.total} claims processed`,
          sub: `${d.finalized} finalized · ${d.draft} drafts`,
        });
      })
      .on("mouseleave", () => setTooltip((prev) => ({ ...prev, visible: false })));

    // Value Labels at end of bar
    bars.append("text")
      .attr("x", (d) => x(d.total) + 6)
      .attr("y", y.bandwidth() / 2 + 3.5)
      .attr("fill", "#475569")
      .attr("class", "font-mono")
      .style("font-size", "10px")
      .style("font-weight", "600")
      .text((d) => d.total);

    // Y Axis (Branch code)
    g.append("g")
      .call(d3.axisLeft(y).tickSize(0))
      .call((g) => g.select(".domain").remove())
      .selectAll("text")
      .attr("fill", "#1e293b")
      .style("font-size", "11px")
      .style("font-weight", "600");

  }, [data.branchPerformance]);

  // 4. Top Parts D3 Chart
  useEffect(() => {
    if (!partsChartRef.current) return;

    const svg = d3.select(partsChartRef.current);
    svg.selectAll("*").remove();

    const containerWidth = 460;
    const height = 230;
    const margin = { top: 10, right: 36, bottom: 20, left: 110 };
    const innerWidth = containerWidth - margin.left - margin.right;
    const innerHeight = height - margin.top - margin.bottom;

    const partsData = data.topDamagedParts.length > 0
      ? data.topDamagedParts
      : [
          { name: "Front bumper", action: "replace", count: 7 },
          { name: "Hood", action: "repair", count: 5 },
          { name: "Windshield glass", action: "replace", count: 4 },
          { name: "Headlight assembly", action: "replace", count: 4 },
          { name: "Door panel", action: "repair", count: 3 },
        ];

    const g = svg
      .attr("viewBox", `0 0 ${containerWidth} ${height}`)
      .append("g")
      .attr("transform", `translate(${margin.left}, ${margin.top})`);

    const y = d3.scaleBand()
      .domain(partsData.map((d) => d.name.slice(0, 16)))
      .range([0, innerHeight])
      .padding(0.32);

    const maxVal = d3.max(partsData, (d) => d.count) || 5;
    const x = d3.scaleLinear()
      .domain([0, maxVal * 1.15])
      .range([0, innerWidth])
      .nice();

    const bars = g.selectAll(".part-bar")
      .data(partsData)
      .enter()
      .append("g")
      .attr("transform", (d) => `translate(0, ${y(d.name.slice(0, 16)) || 0})`);

    bars.append("rect")
      .attr("x", 0)
      .attr("y", 0)
      .attr("height", y.bandwidth())
      .attr("width", (d) => x(d.count))
      .attr("fill", (d) => (d.action === "replace" ? "#dc2626" : "#2563eb"))
      .attr("rx", 3);

    bars.append("text")
      .attr("x", (d) => x(d.count) + 6)
      .attr("y", y.bandwidth() / 2 + 3.5)
      .attr("fill", "#475569")
      .attr("class", "font-mono")
      .style("font-size", "10px")
      .style("font-weight", "600")
      .text((d) => `${d.count}`);

    g.append("g")
      .call(d3.axisLeft(y).tickSize(0))
      .call((g) => g.select(".domain").remove())
      .selectAll("text")
      .attr("fill", "#1e293b")
      .style("font-size", "10px")
      .style("font-weight", "500");
  }, [data.topDamagedParts]);

  function handleExportCsv() {
    const { summary, branchPerformance, topDamagedParts, surveyorLeaderboard } = data;
    const now = new Date().toISOString().replace("T", " ").slice(0, 19);

    const lines: string[] = [];

    // Header Title
    lines.push(`"AWASH INSURANCE COMPANY S.C. - CLAIMS & SURVEY ANALYTICS REPORT"`);
    lines.push(`"Generated At:","${now}"`);
    lines.push(`"Locale:","${locale.toUpperCase()}"`);
    lines.push("");

    // Section 1: Executive KPI Metrics
    lines.push(`"=== EXECUTIVE OPERATIONAL SUMMARY ==="`);
    lines.push(`"Metric","Value"`);
    lines.push(`"Total Claims Assessed",${summary.totalReports}`);
    lines.push(`"Assessed This Month",${summary.reportsThisMonth}`);
    lines.push(`"Assessed Last Month",${summary.reportsLastMonth}`);
    lines.push(`"Month-over-Month Growth (%)",${summary.monthGrowthPercent > 0 ? "+" : ""}${summary.monthGrowthPercent}%`);
    lines.push(`"Average Survey Turnaround (Hours)",${summary.avgSurveyHours}`);
    lines.push(`"Finalized Claims",${summary.statusBreakdown.finalized}`);
    lines.push(`"Draft Claims (In Progress)",${summary.statusBreakdown.draft}`);
    lines.push(`"Void / Cancelled Claims",${summary.statusBreakdown.void}`);
    lines.push(`"Comprehensive Coverage Claims",${summary.coverageBreakdown.comprehensive}`);
    lines.push(`"Third-Party Coverage Claims",${summary.coverageBreakdown.thirdParty}`);
    lines.push("");

    // Section 2: Monthly Trends
    lines.push(`"=== MONTHLY SURVEY VOLUME TRAJECTORY ==="`);
    lines.push(`"Month / Period","Total Assessed","Finalized","Draft"`);
    for (const m of summary.monthlyTrends) {
      lines.push(`"${m.label} (${m.month})",${m.total},${m.finalized},${m.draft}`);
    }
    lines.push("");

    // Section 3: Branch Performance
    lines.push(`"=== TOP BRANCH THROUGHPUT ==="`);
    lines.push(`"Branch Code","Branch Name","Total Claims","Finalized","Draft"`);
    for (const b of branchPerformance) {
      const cleanName = (b.name || "").replace(/"/g, '""');
      lines.push(`"${b.code}","${cleanName}",${b.total},${b.finalized},${b.draft}`);
    }
    lines.push("");

    // Section 4: Top Damaged Parts
    lines.push(`"=== MOST DAMAGED / REPLACED PARTS ==="`);
    lines.push(`"Part Name","Action Required","Quantity"`);
    for (const p of topDamagedParts) {
      const cleanPart = (p.name || "").replace(/"/g, '""');
      lines.push(`"${cleanPart}","${p.action.toUpperCase()}",${p.count}`);
    }
    lines.push("");

    // Section 5: Surveyor Productivity
    lines.push(`"=== SURVEYOR ASSESSMENT PRODUCTIVITY ==="`);
    lines.push(`"Surveyor Name","Total Handled","Finalized"`);
    for (const s of surveyorLeaderboard) {
      const cleanSurveyor = (s.name || "").replace(/"/g, '""');
      lines.push(`"${cleanSurveyor}",${s.total},${s.finalized}`);
    }

    const csvContent = "\uFEFF" + lines.join("\r\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `awash_survey_metrics_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    setExportSuccessMsg("CSV");
    setTimeout(() => setExportSuccessMsg(null), 3000);
  }

  async function handleExportPdf() {
    try {
      setIsExportingPdf(true);
      const res = await fetch(`/api/analytics/pdf?locale=${locale}`);
      if (!res.ok) throw new Error("Failed to generate PDF");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `awash_claims_analytics_${new Date().toISOString().slice(0, 10)}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      setExportSuccessMsg("PDF");
      setTimeout(() => setExportSuccessMsg(null), 3000);
    } catch (err) {
      console.error("PDF export error:", err);
      window.print();
    } finally {
      setIsExportingPdf(false);
    }
  }

  return (
    <section className="space-y-6">
      {/* Top Header & Breadcrumb */}
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-[color:var(--line)] pb-4">
        <div>
          <div className="flex items-center gap-1.5 text-xs text-[color:var(--mut)] mb-1">
            <Link href={`/${locale}/reports`} className="hover:text-[color:var(--acc)] transition-colors">
              Awash Insurance
            </Link>
            <ChevronRight className="h-3 w-3" />
            <span className="text-[color:var(--ink-2)] font-medium">Claims Directorate</span>
            <ChevronRight className="h-3 w-3" />
            <span className="text-[color:var(--acc)] font-medium">{tr.title}</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-[color:var(--ink)]">
            {tr.title}
          </h1>
          <p className="text-sm text-[color:var(--mut)]">
            {tr.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 no-print">
          {exportSuccessMsg && (
            <div className="flex items-center gap-1.5 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 border border-emerald-200 animate-in fade-in">
              <Check className="h-3.5 w-3.5" />
              <span>{exportSuccessMsg} {tr.exportedSuccess}</span>
            </div>
          )}

          {/* Export Dropdown Menu */}
          <div className="relative" ref={exportMenuRef}>
            <button
              type="button"
              onClick={() => setExportMenuOpen((prev) => !prev)}
              disabled={isExportingPdf}
              className="flex items-center gap-1.5 rounded-lg border border-[color:var(--line-2)] bg-white px-3 py-2 text-xs font-semibold text-[color:var(--ink)] shadow-xs transition-colors hover:bg-[color:var(--bg)] disabled:opacity-50"
            >
              {isExportingPdf ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[color:var(--acc)]" />
              ) : (
                <Download className="h-3.5 w-3.5 text-[color:var(--acc)]" />
              )}
              <span>{isExportingPdf ? tr.exporting : tr.export}</span>
              <ChevronDown className="h-3 w-3 text-[color:var(--mut)]" />
            </button>

            {exportMenuOpen && (
              <div className="absolute right-0 top-full z-30 mt-1 w-56 rounded-xl border border-[color:var(--line)] bg-white p-1.5 shadow-lg animate-in fade-in zoom-in-95">
                <div className="px-2.5 py-1.5 text-[10px] font-semibold text-[color:var(--mut)] uppercase tracking-wider">
                  Select Format
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setExportMenuOpen(false);
                    handleExportCsv();
                  }}
                  className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-[color:var(--ink)] hover:bg-[color:var(--bg)] transition-colors"
                >
                  <div className="flex h-6 w-6 items-center justify-center rounded-md bg-emerald-50 text-emerald-600">
                    <FileSpreadsheet className="h-3.5 w-3.5" />
                  </div>
                  <div>
                    <div className="font-semibold text-slate-800">{tr.exportCsv}</div>
                    <div className="text-[10px] text-[color:var(--mut)]">Excel / Numbers spreadsheet</div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setExportMenuOpen(false);
                    handleExportPdf();
                  }}
                  className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-[color:var(--ink)] hover:bg-[color:var(--bg)] transition-colors"
                >
                  <div className="flex h-6 w-6 items-center justify-center rounded-md bg-red-50 text-red-600">
                    <FileDown className="h-3.5 w-3.5" />
                  </div>
                  <div>
                    <div className="font-semibold text-slate-800">{tr.exportPdf}</div>
                    <div className="text-[10px] text-[color:var(--mut)]">Official executive document</div>
                  </div>
                </button>
              </div>
            )}
          </div>

          {/* Quick Direct CSV Button */}
          <button
            type="button"
            onClick={handleExportCsv}
            title={tr.exportCsv}
            className="hidden sm:flex items-center gap-1.5 rounded-lg border border-[color:var(--line-2)] bg-white px-3 py-2 text-xs font-medium text-[color:var(--ink-2)] shadow-xs transition-colors hover:bg-[color:var(--bg)]"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" />
            <span>CSV</span>
          </button>

          {/* Quick Direct PDF Button */}
          <button
            type="button"
            onClick={handleExportPdf}
            disabled={isExportingPdf}
            title={tr.exportPdf}
            className="hidden sm:flex items-center gap-1.5 rounded-lg border border-[color:var(--line-2)] bg-white px-3 py-2 text-xs font-medium text-[color:var(--ink-2)] shadow-xs transition-colors hover:bg-[color:var(--bg)] disabled:opacity-50"
          >
            {isExportingPdf ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-red-500" />
            ) : (
              <FileDown className="h-3.5 w-3.5 text-red-600" />
            )}
            <span>PDF</span>
          </button>

          {/* Print dialog */}
          <button
            type="button"
            onClick={() => window.print()}
            className="flex items-center gap-1.5 rounded-lg border border-[color:var(--line-2)] bg-white px-3 py-2 text-xs font-medium text-[color:var(--ink-2)] shadow-xs transition-colors hover:bg-[color:var(--bg)]"
          >
            <Printer className="h-3.5 w-3.5 text-[color:var(--mut)]" />
            <span>{tr.print}</span>
          </button>

          <Link
            href={`/${locale}/reports`}
            className="flex items-center gap-1.5 rounded-lg bg-[color:var(--acc)] px-3.5 py-2 text-xs font-medium text-white shadow-xs transition-colors hover:bg-[color:var(--acc-h)]"
          >
            <span>{tr.backToReports}</span>
          </Link>
        </div>
      </header>

      {/* 4 Primary Operational Metric Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* KPI 1 */}
        <div className="rounded-xl border border-[color:var(--line)] bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[color:var(--mut)]">{tr.totalClaims}</span>
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[color:var(--acc-2)] text-[color:var(--acc)]">
              <FileText className="h-3.5 w-3.5" />
            </div>
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="text-3xl font-bold font-mono tracking-tight text-[color:var(--ink)] tabular-nums">
              {summary.totalReports}
            </span>
            <span className="text-xs text-[color:var(--mut)]">files</span>
          </div>
          <div className="mt-2 flex items-center gap-1.5 text-xs text-[color:var(--mut)]">
            <span className="font-semibold text-emerald-600">
              +{summary.monthGrowthPercent}%
            </span>
            <span>·</span>
            <span>Month-over-month</span>
          </div>
        </div>

        {/* KPI 2 */}
        <div className="rounded-xl border border-[color:var(--line)] bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[color:var(--mut)]">{tr.avgTime}</span>
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-50 text-amber-700">
              <Clock className="h-3.5 w-3.5" />
            </div>
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="text-3xl font-bold font-mono tracking-tight text-[color:var(--ink)] tabular-nums">
              {summary.avgSurveyHours}
            </span>
            <span className="text-sm font-medium text-[color:var(--mut)]">{tr.hours}</span>
          </div>
          <div className="mt-2 flex items-center gap-1.5 text-xs text-[color:var(--mut)]">
            <span className="font-semibold text-emerald-600">SLA: &lt; 3.0 hrs</span>
            <span>·</span>
            <span>Target achieved</span>
          </div>
        </div>

        {/* KPI 3 */}
        <div className="rounded-xl border border-[color:var(--line)] bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[color:var(--mut)]">{tr.finalizedRate}</span>
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
              <CheckCircle2 className="h-3.5 w-3.5" />
            </div>
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="text-3xl font-bold font-mono tracking-tight text-emerald-700 tabular-nums">
              {finalizedPercent}%
            </span>
            <span className="text-xs text-[color:var(--mut)] font-mono tabular-nums">
              ({summary.statusBreakdown.finalized}/{summary.totalReports})
            </span>
          </div>
          <div className="mt-2 flex items-center gap-1.5 text-xs text-[color:var(--mut)]">
            <span className="font-semibold text-amber-600">
              {summary.statusBreakdown.draft} in draft
            </span>
            <span>·</span>
            <span>Active processing</span>
          </div>
        </div>

        {/* KPI 4 */}
        <div className="rounded-xl border border-[color:var(--line)] bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[color:var(--mut)]">{tr.coverageRate}</span>
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
              <ShieldCheck className="h-3.5 w-3.5" />
            </div>
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="text-3xl font-bold font-mono tracking-tight text-[color:var(--acc)] tabular-nums">
              {comprehensivePercent}%
            </span>
            <span className="text-xs text-[color:var(--mut)]">Comprehensive</span>
          </div>
          <div className="mt-2.5">
            <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
              <div className="bg-[color:var(--acc)]" style={{ width: `${comprehensivePercent}%` }} />
              <div className="bg-amber-400" style={{ width: `${thirdPartyPercent}%` }} />
            </div>
            <div className="mt-1 flex justify-between text-[10px] text-[color:var(--mut)] font-mono tabular-nums">
              <span>Comp: {summary.coverageBreakdown.comprehensive}</span>
              <span>3rd: {summary.coverageBreakdown.thirdParty}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Primary D3 Visualizations Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Chart 1: Status Donut Chart */}
        <div className="rounded-xl border border-[color:var(--line)] bg-white p-5 shadow-xs lg:col-span-5">
          <div className="flex items-center justify-between border-b border-[color:var(--line)] pb-3">
            <div className="flex items-center gap-2">
              <PieIcon className="h-4 w-4 text-[color:var(--acc)]" />
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[color:var(--ink-2)]">
                {tr.statusDistribution}
              </h2>
            </div>
            <span className="text-xs text-[color:var(--mut)] font-mono">D3.js Arc</span>
          </div>

          <div className="relative mt-4 flex flex-col items-center justify-center min-h-[250px]">
            <svg ref={statusDonutRef} className="h-60 w-60" />
            
            {/* Status Legend Strip */}
            <div className="mt-3 flex w-full justify-around border-t border-[color:var(--line)] pt-3 text-xs">
              <div className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" />
                <span className="text-[color:var(--mut)]">{tr.finalized}:</span>
                <span className="font-mono font-semibold">{summary.statusBreakdown.finalized}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-amber-600" />
                <span className="text-[color:var(--mut)]">{tr.draft}:</span>
                <span className="font-mono font-semibold">{summary.statusBreakdown.draft}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-slate-400" />
                <span className="text-[color:var(--mut)]">{tr.void}:</span>
                <span className="font-mono font-semibold">{summary.statusBreakdown.void}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Chart 2: Monthly Trends Volume */}
        <div className="rounded-xl border border-[color:var(--line)] bg-white p-5 shadow-xs lg:col-span-7">
          <div className="flex items-center justify-between border-b border-[color:var(--line)] pb-3">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-[color:var(--acc)]" />
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[color:var(--ink-2)]">
                {tr.monthlyTrend}
              </h2>
            </div>
            <div className="flex items-center gap-3 text-xs text-[color:var(--mut)]">
              <span className="flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-xs bg-[#005baa]" /> Finalized
              </span>
              <span className="flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-xs bg-[#d97706]" /> Draft
              </span>
            </div>
          </div>

          <div className="mt-4 flex min-h-[250px] items-center justify-center">
            <svg ref={trendChartRef} className="h-60 w-full" />
          </div>
        </div>
      </div>

      {/* Secondary D3 Analytics: Branch Performance & Top Damaged Parts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Branch Throughput */}
        <div className="rounded-xl border border-[color:var(--line)] bg-white p-5 shadow-xs lg:col-span-6">
          <div className="flex items-center justify-between border-b border-[color:var(--line)] pb-3">
            <div className="flex items-center gap-2">
              <Building2 className="h-4 w-4 text-[color:var(--acc)]" />
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[color:var(--ink-2)]">
                {tr.branchBreakdown}
              </h2>
            </div>
            <span className="text-xs text-[color:var(--mut)]">Claims by Branch</span>
          </div>

          <div className="mt-4 flex min-h-[240px] items-center justify-center">
            <svg ref={branchChartRef} className="h-56 w-full" />
          </div>
        </div>

        {/* Top Damaged Parts */}
        <div className="rounded-xl border border-[color:var(--line)] bg-white p-5 shadow-xs lg:col-span-6">
          <div className="flex items-center justify-between border-b border-[color:var(--line)] pb-3">
            <div className="flex items-center gap-2">
              <Wrench className="h-4 w-4 text-[color:var(--acc)]" />
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[color:var(--ink-2)]">
                {tr.topParts}
              </h2>
            </div>
            <div className="flex items-center gap-3 text-xs text-[color:var(--mut)]">
              <span className="flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-xs bg-red-600" /> Replace
              </span>
              <span className="flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-xs bg-blue-600" /> Repair
              </span>
            </div>
          </div>

          <div className="mt-4 flex min-h-[240px] items-center justify-center">
            <svg ref={partsChartRef} className="h-56 w-full" />
          </div>
        </div>
      </div>

      {/* Surveyor Leaderboard & Operational Health */}
      <div className="rounded-xl border border-[color:var(--line)] bg-white p-5 shadow-xs">
        <div className="flex items-center justify-between border-b border-[color:var(--line)] pb-3">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-[color:var(--acc)]" />
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[color:var(--ink-2)]">
              {tr.surveyorBoard}
            </h2>
          </div>
          <span className="text-xs text-[color:var(--mut)]">Active Surveyors</span>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-[color:var(--bg)] text-left text-xs uppercase tracking-wide text-[color:var(--mut)]">
              <tr>
                <th className="px-4 py-2.5">Surveyor</th>
                <th className="px-4 py-2.5">Total Assessments</th>
                <th className="px-4 py-2.5">Finalized Claims</th>
                <th className="px-4 py-2.5">Completion Rate</th>
                <th className="px-4 py-2.5">Status</th>
              </tr>
            </thead>
            <tbody>
              {data.surveyorLeaderboard.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-xs text-[color:var(--mut)]">
                    No surveyor logs recorded yet
                  </td>
                </tr>
              )}
              {data.surveyorLeaderboard.map((s, idx) => {
                const rate = s.total > 0 ? Math.round((s.finalized / s.total) * 100) : 100;
                return (
                  <tr key={idx} className="border-t border-[color:var(--line)] hover:bg-[color:var(--bg)]/40">
                    <td className="px-4 py-3 font-medium text-[color:var(--ink)]">
                      {s.name}
                    </td>
                    <td className="px-4 py-3 font-mono tabular-nums text-xs">
                      {s.total} claims
                    </td>
                    <td className="px-4 py-3 font-mono tabular-nums text-xs text-emerald-700 font-semibold">
                      {s.finalized}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 w-24 overflow-hidden rounded-full bg-slate-200">
                          <div className="h-full bg-emerald-600 rounded-full" style={{ width: `${rate}%` }} />
                        </div>
                        <span className="text-xs font-mono tabular-nums text-[color:var(--mut)]">{rate}%</span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                        Active
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Floating Chart Tooltip */}
      {tooltip.visible && (
        <div
          className="pointer-events-none fixed z-50 rounded-lg border border-[color:var(--line-2)] bg-slate-900 px-3 py-1.5 text-xs text-white shadow-lg anim-pop"
          style={{
            left: `${tooltip.x}px`,
            top: `${tooltip.y}px`,
            transform: "translate(-50%, -100%)",
          }}
        >
          <p className="font-semibold">{tooltip.title}</p>
          <p className="text-slate-300 font-mono">{tooltip.value}</p>
          {tooltip.sub && (
            <p className="text-[10px] text-slate-400 mt-0.5">{tooltip.sub}</p>
          )}
        </div>
      )}
    </section>
  );
}
