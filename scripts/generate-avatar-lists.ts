/**
 * generate-avatar-lists.ts
 *
 * Writes each hair asset's supported-avatar list as CSV, joined from its
 * Profiles/ directory and avatar-list.json. Same columns and encoding as the
 * `*.avatarlist.csv` files used in the dev project (UTF-8 with BOM, CRLF):
 *
 *   jpName,name,itemId,itemUrl
 *
 * Output goes to avatar-lists/{Asset}.avatarlist.csv. The repo's .gitignore
 * allowlist does not include *.csv, so the output is a local artifact that can
 * always be regenerated.
 *
 * Usage:
 *   tsx scripts/generate-avatar-lists.ts                        # all assets
 *   tsx scripts/generate-avatar-lists.ts StylizedDullTwintails  # specific asset(s)
 */

import fs from "node:fs";
import path from "node:path";
import { hairsDir, loadAvatarList, profilesSubdir, resolveAssetNames } from "./common.ts";

const outDir = "avatar-lists";
const avatarList = loadAvatarList();
const assetNames = resolveAssetNames(process.argv.slice(2));

const csvField = (v: string) => (/[",\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

let hasError = false;
fs.mkdirSync(outDir, { recursive: true });

for (const assetName of assetNames) {
  const profilesDir = path.join(hairsDir, assetName, profilesSubdir);
  if (!fs.existsSync(profilesDir)) {
    console.error(`ERROR: Profiles directory not found: ${profilesDir}`);
    hasError = true;
    continue;
  }

  const avatarNames = fs
    .readdirSync(profilesDir)
    .filter((f) => f.endsWith(".json"))
    .map((f) => f.slice(0, -5))
    .sort((a, b) => a.localeCompare(b));

  const problems: string[] = [];
  const rows = avatarNames.map((n) => {
    const entry = avatarList[n];
    if (!entry) {
      problems.push(`${n} (missing from avatar-list.json)`);
      return ["", n, "", ""];
    }
    const itemId = entry.itemUrl.match(/\/items\/(\d+)/)?.[1] ?? "";
    if (!itemId) problems.push(`${n} (no item id in itemUrl)`);
    return [entry.name, n, itemId, entry.itemUrl];
  });

  if (problems.length > 0) {
    console.error(`ERROR: ${assetName}: ${problems.join(", ")}`);
    hasError = true;
  }

  const lines = [["jpName", "name", "itemId", "itemUrl"], ...rows].map((r) =>
    r.map(csvField).join(","),
  );
  const outPath = path.join(outDir, `${assetName}.avatarlist.csv`);
  fs.writeFileSync(outPath, `﻿${lines.join("\r\n")}\r\n`, "utf-8");
  console.log(`Generated ${outPath} (${avatarNames.length} avatars)`);
}

if (hasError) process.exit(1);
