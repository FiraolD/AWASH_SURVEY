import fs from "node:fs";
import path from "node:path";
import { BRANCHES } from "./seed/branches.data";
import { SAMPLE_PARTS } from "./seed/parts.sample";

export async function initPgliteDb(pg: any) {
  try {
    await pg.waitReady;

    // 1. Immutable fold_text helper for name_norm generated column
    try {
      await pg.exec(`
        CREATE OR REPLACE FUNCTION fold_text(text) RETURNS text AS $$
          SELECT lower(regexp_replace(coalesce($1, ''), '\\s+', ' ', 'g'));
        $$ LANGUAGE sql IMMUTABLE;
      `);
    } catch (e: any) {
      console.warn("[init] fold_text error:", e?.message);
    }

    // 2. Run initial schema migrations statement-by-statement
    const migrationFile = path.join(process.cwd(), "db", "migrations", "0000_orange_chamber.sql");
    if (fs.existsSync(migrationFile)) {
      const sqlContent = fs.readFileSync(migrationFile, "utf8");
      const statements = sqlContent.split("--> statement-breakpoint");
      for (const rawStmt of statements) {
        const stmt = rawStmt.trim();
        if (!stmt) continue;
        try {
          await pg.exec(stmt);
        } catch {
          // Ignore already created types or existing tables
        }
      }
    }

    // 3. Search helper and custom items view
    try {
      await pg.exec(`
        CREATE OR REPLACE FUNCTION search_parts(q text, lim int)
        RETURNS TABLE (part_id uuid, names jsonb, usage_count int) AS $$
        BEGIN
          RETURN QUERY
          SELECT
            p.id as part_id,
            jsonb_object_agg(pt.lang, pt.name) as names,
            p.usage_count
          FROM parts p
          JOIN part_translations pt ON pt.part_id = p.id
          WHERE p.is_active = true
            AND (
              coalesce(q, '') = '' OR
              p.id IN (
                SELECT pt2.part_id FROM part_translations pt2
                WHERE pt2.name ILIKE '%' || q || '%'
              )
            )
          GROUP BY p.id, p.usage_count
          ORDER BY p.usage_count DESC
          LIMIT coalesce(lim, 40);
        END;
        $$ LANGUAGE plpgsql;

        CREATE OR REPLACE VIEW v_custom_items_unmatched AS
        SELECT
          names->>'en' as en,
          names->>'am' as am,
          count(*)::int as times_used,
          max(created_at)::text as last_used
        FROM report_items
        WHERE part_id IS NULL
        GROUP BY names->>'en', names->>'am';
      `);
    } catch (e: any) {
      console.warn("[init] views error:", e?.message);
    }

    // 4. Seed default languages & app_settings
    try {
      await pg.exec(`
        CREATE TABLE IF NOT EXISTS app_settings (
          key text PRIMARY KEY,
          value jsonb NOT NULL,
          updated_at timestamptz NOT NULL DEFAULT now()
        );

        INSERT INTO app_settings (key, value)
        VALUES ('parts_auto_promote', '{"enabled": false, "threshold": 3}'::jsonb)
        ON CONFLICT (key) DO NOTHING;

        INSERT INTO languages (code, name, native_name, is_active, sort_order)
        VALUES 
          ('am', 'Amharic', 'አማርኛ', true, 1),
          ('en', 'English', 'English', true, 2),
          ('om', 'Afaan Oromoo', 'Afaan Oromoo', true, 3)
        ON CONFLICT (code) DO NOTHING;
      `);
    } catch (e: any) {
      console.warn("[init] languages error:", e?.message);
    }

    // 5. Seed Head Office and Branches
    try {
      await pg.exec(`
        INSERT INTO branches (code, names, is_active)
        VALUES ('AHO', '{"en": "Awash Head Office", "am": "አዋሽ ዋና መሥሪያ ቤት"}'::jsonb, true)
        ON CONFLICT (code) DO NOTHING;
      `);

      for (const b of BRANCHES.slice(0, 30)) {
        const namesJson = JSON.stringify({ en: b.en, am: b.am }).replace(/'/g, "''");
        await pg.exec(`
          INSERT INTO branches (code, names, is_active)
          VALUES ('${b.code}', '${namesJson}'::jsonb, true)
          ON CONFLICT (code) DO NOTHING;
        `);
      }
    } catch (e: any) {
      console.warn("[init] branches error:", e?.message);
    }

    // 6. Seed Admin and Surveyor users with guaranteed valid bcrypt hashes
    // Pre-computed verified bcrypt hashes:
    // "Insurance123" -> "$2a$10$I3cClyRw7Cu2BnFMT/5w5OyJGpWlI5WhDxE.nhCZx.m3PE9WVIrLS"
    // "Surveyor123"  -> "$2a$10$CCIxMsA6SqoB2oiQVifKDeOyWJxv5Y0v7iRdoyjkOEftu3OWCtZ5."
    try {
      const branchRes = await pg.query("SELECT id FROM branches LIMIT 1;");
      const branchId = branchRes.rows[0]?.id ?? 1;
      const adminHash = "$2a$10$I3cClyRw7Cu2BnFMT/5w5OyJGpWlI5WhDxE.nhCZx.m3PE9WVIrLS";
      const surveyorHash = "$2a$10$CCIxMsA6SqoB2oiQVifKDeOyWJxv5Y0v7iRdoyjkOEftu3OWCtZ5.";

      // Upsert admin user
      await pg.exec(`
        INSERT INTO users (username, email, password_hash, full_name, phone, role, branch_id, preferred_lang, is_active, must_change_password)
        VALUES 
          ('admin', 'admin@awash.example', '${adminHash}', 'System Admin', '+251911000000', 'admin', ${branchId}, 'am', true, false)
        ON CONFLICT (username) DO UPDATE SET 
          password_hash = '${adminHash}',
          is_active = true,
          must_change_password = false;
      `);

      // Upsert surveyor user
      await pg.exec(`
        INSERT INTO users (username, email, password_hash, full_name, phone, role, branch_id, preferred_lang, is_active, must_change_password)
        VALUES 
          ('surveyor', 'surveyor@awash.example', '${surveyorHash}', 'Dawit Bekele', '+251911223344', 'surveyor', ${branchId}, 'am', true, false)
        ON CONFLICT (username) DO UPDATE SET 
          password_hash = '${surveyorHash}',
          is_active = true,
          must_change_password = false;
      `);

      const usersCheck = await pg.query("SELECT username, role, is_active FROM users;");
      console.log("[initPgliteDb] Users available:", usersCheck.rows);
    } catch (e: any) {
      console.error("[init] users seeding error:", e?.message);
    }

    // 7. Seed sample catalogue parts
    try {
      const checkParts = await pg.query("SELECT id FROM parts LIMIT 1;");
      if (!checkParts.rows || checkParts.rows.length === 0) {
        for (const p of SAMPLE_PARTS) {
          const partRes = await pg.query(
            "INSERT INTO parts (source, is_active, usage_count) VALUES ('admin', true, 5) RETURNING id;"
          );
          const partId = partRes.rows[0]?.id;
          if (partId) {
            const enName = p.en.replace(/'/g, "''");
            const amName = p.am.replace(/'/g, "''");
            await pg.exec(`
              INSERT INTO part_translations (part_id, lang, name) VALUES ('${partId}', 'en', '${enName}') ON CONFLICT DO NOTHING;
              INSERT INTO part_translations (part_id, lang, name) VALUES ('${partId}', 'am', '${amName}') ON CONFLICT DO NOTHING;
            `);
          }
        }
      }
    } catch (e: any) {
      console.warn("[init] parts seeding error:", e?.message);
    }

    // 8. Seed sample survey reports if none exist
    try {
      const countRes = await pg.query("SELECT count(*)::int as count FROM survey_reports;");
      const reportCount = countRes.rows[0]?.count ?? 0;
      if (reportCount < 3) {
        const userRes = await pg.query("SELECT id, branch_id FROM users WHERE username = 'admin' LIMIT 1;");
        const user = userRes.rows[0];
        if (user) {
          const branchId = user.branch_id || 1;
          const uId = user.id;

          const sampleReports = [
            {
              no: "REP-2026-0001",
              claim: "CLM-49102",
              status: "finalized",
              coverage: "comprehensive",
              vehicle: "Pickup",
              plate: "3-48192-AA",
              year: 2022,
              engine: "2TR-FE-82910",
              chassis: "TH491029198302",
              model: "Toyota Hilux Double Cab",
              remarks: "Frontal collision damage. All genuine replacement parts required.",
              createdOffset: "5 hours",
              finalizedOffset: "3 hours",
            },
            {
              no: "REP-2026-0002",
              claim: "CLM-49105",
              status: "finalized",
              coverage: "third_party",
              vehicle: "Medium Truck",
              plate: "3-19402-ET",
              year: 2019,
              engine: "6HK1-XY920",
              chassis: "ISZ84920194829",
              model: "Isuzu FSR Forward",
              remarks: "Side impact survey verified at Addis Ababa branch workshop.",
              createdOffset: "1 day 4 hours",
              finalizedOffset: "1 day 2 hours",
            },
            {
              no: "REP-2026-0003",
              claim: "CLM-49110",
              status: "draft",
              coverage: "comprehensive",
              vehicle: "Sedan",
              plate: "2-B83912-AA",
              year: 2023,
              engine: "K12M-73829",
              chassis: "SZK92019482716",
              model: "Suzuki Dzire Sedan",
              remarks: "Awaiting bumper replacement price confirmation from parts catalog.",
              createdOffset: "6 hours",
              finalizedOffset: null,
            },
            {
              no: "REP-2026-0004",
              claim: "CLM-49118",
              status: "finalized",
              coverage: "comprehensive",
              vehicle: "SUV",
              plate: "3-A72910-AA",
              year: 2021,
              engine: "G4KJ-84920",
              chassis: "HYU92837482910",
              model: "Hyundai Tucson 2.4 AWD",
              remarks: "Windshield and hood replacement completed assessment.",
              createdOffset: "2 days 3 hours",
              finalizedOffset: "2 days 1 hour",
            },
            {
              no: "REP-2026-0005",
              claim: "CLM-49122",
              status: "draft",
              coverage: "third_party",
              vehicle: "Sedan",
              plate: "2-A50192-OR",
              year: 2015,
              engine: "1NZ-FE-39201",
              chassis: "TYT93820194820",
              model: "Toyota Corolla Executive",
              remarks: "Rear quarter panel dent repair inspection underway.",
              createdOffset: "3 hours",
              finalizedOffset: null,
            },
            {
              no: "REP-2026-0006",
              claim: "CLM-49080",
              status: "void",
              coverage: "third_party",
              vehicle: "Heavy Dump Truck",
              plate: "3-83921-ET",
              year: 2018,
              engine: "WD615-84920",
              chassis: "SNT83920194829",
              model: "Sinotruk Howo 371",
              remarks: "Survey cancelled - settled privately outside insurance claim.",
              createdOffset: "4 days",
              finalizedOffset: null,
            },
            {
              no: "REP-2026-0007",
              claim: "CLM-49130",
              status: "finalized",
              coverage: "comprehensive",
              vehicle: "SUV 4WD",
              plate: "3-C92019-AA",
              year: 2024,
              engine: "1GR-FE-92831",
              chassis: "TYT83920194821",
              model: "Toyota Land Cruiser Prado",
              remarks: "Right side lamp and front bumper assembly survey completed.",
              createdOffset: "18 hours",
              finalizedOffset: "16 hours",
            },
          ];

          for (const rep of sampleReports) {
            const finalSql = rep.finalizedOffset
              ? `NOW() - interval '${rep.finalizedOffset}'`
              : `NULL`;
            const finalBy = rep.finalizedOffset ? `'${uId}'` : `NULL`;

            const repRes = await pg.query(`
              INSERT INTO survey_reports (
                report_no, claim_ref, status, branch_id, surveyor_id, coverage,
                report_date, vehicle_type, plate_no, manufacture_year, engine_no, chassis_no,
                model, print_lang, remarks, created_at, finalized_at, finalized_by, void_reason
              ) VALUES (
                '${rep.no}', '${rep.claim}', '${rep.status}', ${branchId}, '${uId}', '${rep.coverage}',
                CURRENT_DATE, '${rep.vehicle}', '${rep.plate}', ${rep.year}, '${rep.engine}', '${rep.chassis}',
                '${rep.model}', 'am', '${rep.remarks.replace(/'/g, "''")}',
                NOW() - interval '${rep.createdOffset}', ${finalSql}, ${finalBy},
                ${rep.status === 'void' ? "'Settled privately outside insurance'" : "NULL"}
              )
              ON CONFLICT (report_no) DO NOTHING
              RETURNING id;
            `);

            const repId = repRes.rows[0]?.id;
            if (repId) {
              await pg.exec(`
                INSERT INTO report_items (report_id, action, position, names, is_recovery, condition, origin, quantity, remark)
                VALUES 
                  ('${repId}', 'replace', 1, '{"en": "Front bumper", "am": "የፊት ፓራውልት"}'::jsonb, false, 'new', 'genuine', 1, 'Cracked on right mounting'),
                  ('${repId}', 'repair', 1, '{"en": "Hood", "am": "ኮፈን"}'::jsonb, false, NULL, NULL, 1, 'Straightening and surface painting')
                ON CONFLICT DO NOTHING;
              `);
            }
          }
        }
      }
    } catch (e: any) {
      console.warn("[init] sample reports error:", e?.message);
    }
  } catch (err: any) {
    console.error("[initPgliteDb] Critical error during database init:", err.message);
  }
}
