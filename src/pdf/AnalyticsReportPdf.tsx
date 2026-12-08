import {
  Document,
  Page,
  Text,
  View,
  StyleSheet,
  Font,
  Image,
} from "@react-pdf/renderer";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { DetailedAnalyticsData } from "@/server/queries/reports";

const FONT_REGULAR = join(
  process.cwd(),
  "public",
  "fonts",
  "NotoSansEthiopic-Regular.ttf",
);
const FONT_BOLD = join(
  process.cwd(),
  "public",
  "fonts",
  "NotoSansEthiopic-Bold.ttf",
);

const FONT_KEY = "__awash_ethiopic_font_registered__";
if (!(globalThis as any)[FONT_KEY] && existsSync(FONT_REGULAR)) {
  Font.register({
    family: "Ethiopic",
    fonts: [
      { src: FONT_REGULAR, fontWeight: 400 },
      ...(existsSync(FONT_BOLD)
        ? [{ src: FONT_BOLD, fontWeight: 700 as const }]
        : []),
    ],
  });
  (globalThis as any)[FONT_KEY] = true;
}

const LOGO_KEY = "__awash_logo_data_url__";
function loadLogo(): string | null {
  const candidates = [
    join(process.cwd(), "public", "logo.jpg"),
    join(process.cwd(), "public", "logo.jpeg"),
    join(process.cwd(), "public", "logo.png"),
  ];
  for (const p of candidates) {
    if (!existsSync(p)) continue;
    try {
      const buf = readFileSync(p);
      const isPng = buf[0] === 0x89 && buf[1] === 0x50;
      const mime = isPng ? "image/png" : "image/jpeg";
      return `data:${mime};base64,${buf.toString("base64")}`;
    } catch {
      // ignore
    }
  }
  return null;
}

const LOGO_DATA = (globalThis as any)[LOGO_KEY] ?? ((globalThis as any)[LOGO_KEY] = loadLogo());

const S = StyleSheet.create({
  page: {
    paddingTop: "12mm",
    paddingBottom: "12mm",
    paddingHorizontal: "14mm",
    fontSize: 9,
    fontFamily: existsSync(FONT_REGULAR) ? "Ethiopic" : "Helvetica",
    color: "#1e293b",
    backgroundColor: "#ffffff",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderBottomWidth: 1.5,
    borderBottomColor: "#005baa",
    paddingBottom: "4mm",
    marginBottom: "5mm",
  },
  brandLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  logo: {
    width: "16mm",
    height: "16mm",
    objectFit: "contain",
  },
  titleCol: {
    marginLeft: "3mm",
  },
  companyName: {
    fontSize: 13,
    fontWeight: 700,
    color: "#005baa",
  },
  reportTitle: {
    fontSize: 10,
    fontWeight: 700,
    color: "#0f172a",
    marginTop: "1mm",
  },
  subtitle: {
    fontSize: 7.5,
    color: "#64748b",
    marginTop: "0.5mm",
  },
  metaRight: {
    alignItems: "flex-end",
  },
  metaText: {
    fontSize: 7.5,
    color: "#64748b",
  },
  badge: {
    marginTop: "1.5mm",
    backgroundColor: "#eff6ff",
    borderWidth: 0.5,
    borderColor: "#bfdbfe",
    borderRadius: 3,
    paddingHorizontal: 5,
    paddingVertical: 2,
    fontSize: 7.5,
    color: "#1d4ed8",
    fontWeight: 700,
  },
  sectionTitle: {
    fontSize: 10,
    fontWeight: 700,
    color: "#005baa",
    marginTop: "3mm",
    marginBottom: "2.5mm",
    borderLeftWidth: 3,
    borderLeftColor: "#005baa",
    paddingLeft: "2.5mm",
  },
  kpiGrid: {
    flexDirection: "row",
    gap: "3mm",
    marginBottom: "4mm",
  },
  kpiCard: {
    flex: 1,
    backgroundColor: "#f8fafc",
    borderWidth: 0.5,
    borderColor: "#e2e8f0",
    borderRadius: 4,
    padding: "3mm",
  },
  kpiLabel: {
    fontSize: 7.5,
    color: "#64748b",
    marginBottom: "1mm",
  },
  kpiValue: {
    fontSize: 13,
    fontWeight: 700,
    color: "#0f172a",
  },
  kpiSub: {
    fontSize: 7,
    color: "#059669",
    marginTop: "0.5mm",
  },
  table: {
    width: "100%",
    borderWidth: 0.5,
    borderColor: "#e2e8f0",
    borderRadius: 3,
    marginBottom: "4mm",
    overflow: "hidden",
  },
  tableRow: {
    flexDirection: "row",
    borderBottomWidth: 0.5,
    borderBottomColor: "#f1f5f9",
    paddingVertical: "2mm",
    paddingHorizontal: "2.5mm",
    alignItems: "center",
  },
  tableHeader: {
    backgroundColor: "#f1f5f9",
    borderBottomWidth: 1,
    borderBottomColor: "#cbd5e1",
    paddingVertical: "2mm",
    paddingHorizontal: "2.5mm",
    fontWeight: 700,
  },
  thText: {
    fontSize: 7.5,
    fontWeight: 700,
    color: "#475569",
  },
  tdText: {
    fontSize: 8,
    color: "#334155",
  },
  twoCol: {
    flexDirection: "row",
    gap: "4mm",
  },
  halfCol: {
    flex: 1,
  },
  footer: {
    position: "absolute",
    bottom: "8mm",
    left: "14mm",
    right: "14mm",
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderTopWidth: 0.5,
    borderTopColor: "#e2e8f0",
    paddingTop: "2mm",
  },
  footerText: {
    fontSize: 7,
    color: "#94a3b8",
  },
});

export function AnalyticsReportPdf({
  data,
  locale = "en",
}: {
  data: DetailedAnalyticsData;
  locale?: string;
}) {
  const isAm = locale === "am";
  const { summary, branchPerformance, topDamagedParts, surveyorLeaderboard } = data;
  const genDate = new Date().toLocaleDateString(isAm ? "en-GB" : "en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });

  const total = summary.totalReports || 1;
  const finalizedRate = Math.round((summary.statusBreakdown.finalized / total) * 100);

  return (
    <Document title="Awash Insurance - Claims Analytics" author="Awash Insurance Company">
      <Page size="A4" style={S.page}>
        {/* Header */}
        <View style={S.header}>
          <View style={S.brandLeft}>
            {LOGO_DATA && <Image src={LOGO_DATA} style={S.logo} />}
            <View style={S.titleCol}>
              <Text style={S.companyName}>AWASH INSURANCE COMPANY S.C.</Text>
              <Text style={S.reportTitle}>
                {isAm ? "የይገባኛል እና የዳሰሳ ሪፖርቶች አጠቃላይ ትንታኔ" : "Claims Directorate - Executive Operational & Survey Analytics"}
              </Text>
              <Text style={S.subtitle}>
                Motor Claims Assessment & Damage Analytics System
              </Text>
            </View>
          </View>
          <View style={S.metaRight}>
            <Text style={S.metaText}>{isAm ? "የተዘጋጀበት ቀን:" : "Generated:"} {genDate}</Text>
            <Text style={S.metaText}>{isAm ? "ቋንቋ:" : "Locale:"} {locale.toUpperCase()}</Text>
            <Text style={S.badge}>{isAm ? "ኦፊሴላዊ የስታትስቲክስ ሪፖርት" : "OFFICIAL METRICS REPORT"}</Text>
          </View>
        </View>

        {/* Executive KPI Cards */}
        <View style={S.kpiGrid}>
          <View style={S.kpiCard}>
            <Text style={S.kpiLabel}>{isAm ? "አጠቃላይ ሪፖርቶች" : "Total Claims Assessed"}</Text>
            <Text style={S.kpiValue}>{summary.totalReports.toLocaleString()}</Text>
            <Text style={S.kpiSub}>
              {summary.statusBreakdown.finalized} {isAm ? "የተጠናቀቁ" : "finalized"}
            </Text>
          </View>
          <View style={S.kpiCard}>
            <Text style={S.kpiLabel}>{isAm ? "በዚህ ወር የተመዘገቡ" : "Assessed This Month"}</Text>
            <Text style={S.kpiValue}>{summary.reportsThisMonth.toLocaleString()}</Text>
            <Text style={S.kpiSub}>
              {summary.monthGrowthPercent >= 0 ? "+" : ""}{summary.monthGrowthPercent}% {isAm ? "ከባለፈው ወር" : "vs last mo."}
            </Text>
          </View>
          <View style={S.kpiCard}>
            <Text style={S.kpiLabel}>{isAm ? "የተጠናቀቁ መጠን" : "Finalization Rate"}</Text>
            <Text style={S.kpiValue}>{finalizedRate}%</Text>
            <Text style={S.kpiSub}>
              {summary.statusBreakdown.draft} {isAm ? "በሂደት ላይ" : "in draft"}
            </Text>
          </View>
          <View style={S.kpiCard}>
            <Text style={S.kpiLabel}>{isAm ? "አማካይ የዳሰሳ ጊዜ" : "Avg. Turnaround"}</Text>
            <Text style={S.kpiValue}>{summary.avgSurveyHours} {isAm ? "ሰዓት" : "hrs"}</Text>
            <Text style={S.kpiSub}>Standard SLA target</Text>
          </View>
        </View>

        {/* Status & Coverage Breakdown */}
        <Text style={S.sectionTitle}>{isAm ? "የሪፖርት ሁኔታ እና ሽፋን ስርጭት" : "Claim Status & Coverage Breakdown"}</Text>
        <View style={S.table}>
          <View style={[S.tableRow, S.tableHeader]}>
            <Text style={[S.thText, { flex: 2 }]}>{isAm ? "መለኪያ" : "Classification Category"}</Text>
            <Text style={[S.thText, { flex: 1, textAlign: "right" }]}>{isAm ? "ብዛት" : "Count"}</Text>
            <Text style={[S.thText, { flex: 1, textAlign: "right" }]}>{isAm ? "ድርሻ (%)" : "Proportion (%)"}</Text>
          </View>
          <View style={S.tableRow}>
            <Text style={[S.tdText, { flex: 2, fontWeight: 700, color: "#059669" }]}>Finalized (የተጠናቀቀ)</Text>
            <Text style={[S.tdText, { flex: 1, textAlign: "right" }]}>{summary.statusBreakdown.finalized}</Text>
            <Text style={[S.tdText, { flex: 1, textAlign: "right" }]}>{Math.round((summary.statusBreakdown.finalized / total) * 100)}%</Text>
          </View>
          <View style={S.tableRow}>
            <Text style={[S.tdText, { flex: 2, fontWeight: 700, color: "#d97706" }]}>Draft / In Progress (ረቂቅ)</Text>
            <Text style={[S.tdText, { flex: 1, textAlign: "right" }]}>{summary.statusBreakdown.draft}</Text>
            <Text style={[S.tdText, { flex: 1, textAlign: "right" }]}>{Math.round((summary.statusBreakdown.draft / total) * 100)}%</Text>
          </View>
          <View style={S.tableRow}>
            <Text style={[S.tdText, { flex: 2, color: "#64748b" }]}>Void / Cancelled (ውድቅ)</Text>
            <Text style={[S.tdText, { flex: 1, textAlign: "right" }]}>{summary.statusBreakdown.void}</Text>
            <Text style={[S.tdText, { flex: 1, textAlign: "right" }]}>{Math.round((summary.statusBreakdown.void / total) * 100)}%</Text>
          </View>
          <View style={S.tableRow}>
            <Text style={[S.tdText, { flex: 2, color: "#005baa" }]}>Comprehensive Coverage (ሙሉ ሽፋን)</Text>
            <Text style={[S.tdText, { flex: 1, textAlign: "right" }]}>{summary.coverageBreakdown.comprehensive}</Text>
            <Text style={[S.tdText, { flex: 1, textAlign: "right" }]}>{Math.round((summary.coverageBreakdown.comprehensive / total) * 100)}%</Text>
          </View>
          <View style={S.tableRow}>
            <Text style={[S.tdText, { flex: 2, color: "#b45309" }]}>Third Party Coverage (ሦስተኛ ወገን)</Text>
            <Text style={[S.tdText, { flex: 1, textAlign: "right" }]}>{summary.coverageBreakdown.thirdParty}</Text>
            <Text style={[S.tdText, { flex: 1, textAlign: "right" }]}>{Math.round((summary.coverageBreakdown.thirdParty / total) * 100)}%</Text>
          </View>
        </View>

        {/* 2-Column Section: Monthly Trends + Top Branches */}
        <View style={S.twoCol}>
          {/* Monthly Trajectory */}
          <View style={S.halfCol}>
            <Text style={S.sectionTitle}>{isAm ? "የወርሃዊ ዳሰሳ ጥራዞች" : "Monthly Volume History"}</Text>
            <View style={S.table}>
              <View style={[S.tableRow, S.tableHeader]}>
                <Text style={[S.thText, { flex: 2 }]}>Month</Text>
                <Text style={[S.thText, { flex: 1, textAlign: "right" }]}>Total</Text>
                <Text style={[S.thText, { flex: 1, textAlign: "right" }]}>Fin.</Text>
                <Text style={[S.thText, { flex: 1, textAlign: "right" }]}>Draft</Text>
              </View>
              {summary.monthlyTrends.map((m, i) => (
                <View key={i} style={S.tableRow}>
                  <Text style={[S.tdText, { flex: 2 }]}>{m.label}</Text>
                  <Text style={[S.tdText, { flex: 1, textAlign: "right", fontWeight: 700 }]}>{m.total}</Text>
                  <Text style={[S.tdText, { flex: 1, textAlign: "right", color: "#059669" }]}>{m.finalized}</Text>
                  <Text style={[S.tdText, { flex: 1, textAlign: "right", color: "#d97706" }]}>{m.draft}</Text>
                </View>
              ))}
            </View>
          </View>

          {/* Branch Performance */}
          <View style={S.halfCol}>
            <Text style={S.sectionTitle}>{isAm ? "የቅርንጫፎች አፈጻጸም" : "Branch Activity"}</Text>
            <View style={S.table}>
              <View style={[S.tableRow, S.tableHeader]}>
                <Text style={[S.thText, { flex: 2 }]}>Branch</Text>
                <Text style={[S.thText, { flex: 1, textAlign: "right" }]}>Total</Text>
                <Text style={[S.thText, { flex: 1, textAlign: "right" }]}>Fin.</Text>
              </View>
              {branchPerformance.slice(0, 6).map((b, i) => (
                <View key={i} style={S.tableRow}>
                  <Text style={[S.tdText, { flex: 2 }]}>{b.code} - {b.name.slice(0, 14)}</Text>
                  <Text style={[S.tdText, { flex: 1, textAlign: "right", fontWeight: 700 }]}>{b.total}</Text>
                  <Text style={[S.tdText, { flex: 1, textAlign: "right", color: "#059669" }]}>{b.finalized}</Text>
                </View>
              ))}
            </View>
          </View>
        </View>

        {/* 2-Column Section: Top Damaged Parts + Surveyor Productivity */}
        <View style={S.twoCol}>
          {/* Top Parts */}
          <View style={S.halfCol}>
            <Text style={S.sectionTitle}>{isAm ? "በብዛት የተጎዱ እቃዎች" : "Most Damaged / Replaced Parts"}</Text>
            <View style={S.table}>
              <View style={[S.tableRow, S.tableHeader]}>
                <Text style={[S.thText, { flex: 2.5 }]}>Part Item</Text>
                <Text style={[S.thText, { flex: 1.2 }]}>Action</Text>
                <Text style={[S.thText, { flex: 0.8, textAlign: "right" }]}>Qty</Text>
              </View>
              {topDamagedParts.slice(0, 5).map((p, i) => (
                <View key={i} style={S.tableRow}>
                  <Text style={[S.tdText, { flex: 2.5 }]}>{p.name.slice(0, 20)}</Text>
                  <Text style={[S.tdText, { flex: 1.2, color: p.action === "replace" ? "#dc2626" : "#2563eb", fontWeight: 700 }]}>
                    {p.action.toUpperCase()}
                  </Text>
                  <Text style={[S.tdText, { flex: 0.8, textAlign: "right", fontWeight: 700 }]}>{p.count}</Text>
                </View>
              ))}
            </View>
          </View>

          {/* Surveyor Leaderboard */}
          <View style={S.halfCol}>
            <Text style={S.sectionTitle}>{isAm ? "የቀያሾች አፈጻጸም" : "Surveyor Productivity"}</Text>
            <View style={S.table}>
              <View style={[S.tableRow, S.tableHeader]}>
                <Text style={[S.thText, { flex: 2 }]}>Surveyor</Text>
                <Text style={[S.thText, { flex: 1, textAlign: "right" }]}>Handled</Text>
                <Text style={[S.thText, { flex: 1, textAlign: "right" }]}>Finalized</Text>
              </View>
              {surveyorLeaderboard.slice(0, 5).map((s, i) => (
                <View key={i} style={S.tableRow}>
                  <Text style={[S.tdText, { flex: 2 }]}>{s.name}</Text>
                  <Text style={[S.tdText, { flex: 1, textAlign: "right", fontWeight: 700 }]}>{s.total}</Text>
                  <Text style={[S.tdText, { flex: 1, textAlign: "right", color: "#059669" }]}>{s.finalized}</Text>
                </View>
              ))}
            </View>
          </View>
        </View>

        {/* Footer */}
        <View style={S.footer}>
          <Text style={S.footerText}>Awash Insurance Company S.C. | Claims Directorate</Text>
          <Text style={S.footerText}>Confidential - Internal Operational Survey Statistics</Text>
        </View>
      </Page>
    </Document>
  );
}
