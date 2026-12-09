import { execFileSync, spawnSync } from "node:child_process";
import { extname, resolve } from "node:path";
import { getFileInfo } from "prettier";

function git(args: string[]): string {
  return execFileSync("git", args, { encoding: "utf8" }).trim();
}

function changedFiles(base: string, head: string): string[] {
  const committed = git([
    "diff",
    "--name-only",
    "--diff-filter=ACMR",
    `${base}...${head}`,
  ]);
  const workingTree = git(["diff", "--name-only", "--diff-filter=ACMR", base]);
  const untracked = git(["ls-files", "--others", "--exclude-standard"]);

  return [
    ...new Set(
      `${committed}\n${workingTree}\n${untracked}`.split(/\r?\n/u).filter(Boolean),
    ),
  ];
}

const imageAssetExtensions = new Set([
  ".avif",
  ".bmp",
  ".gif",
  ".ico",
  ".jpeg",
  ".jpg",
  ".png",
  ".svg",
  ".tif",
  ".tiff",
  ".webp",
]);

async function checkFormatting(files: string[]): Promise<number> {
  const filesToFormat: string[] = [];

  for (const file of files) {
    const fileInfo = await getFileInfo(file, { ignorePath: ".prettierignore" });
    if (fileInfo.ignored) continue;

    if (
      fileInfo.inferredParser === null ||
      imageAssetExtensions.has(extname(file).toLowerCase())
    ) {
      console.log(`Skipping unsupported or image asset: ${file}`);
      continue;
    }

    filesToFormat.push(file);
  }

  if (filesToFormat.length === 0) {
    console.log("No changed files to format-check.");
    return 0;
  }

  const prettierCli = resolve("node_modules", "prettier", "bin", "prettier.cjs");
  const result = spawnSync(
    process.execPath,
    [prettierCli, "--check", ...filesToFormat],
    {
      stdio: "inherit",
    },
  );

  if (result.error) {
    console.error("Unable to run Prettier:", result.error.message);
    return 1;
  }

  return result.status ?? 1;
}

async function main(): Promise<void> {
  const base = process.env.FORMAT_BASE_SHA;
  const head = process.env.FORMAT_HEAD_SHA ?? "HEAD";

  if (!head) {
    console.error("FORMAT_HEAD_SHA must be provided.");
    process.exitCode = 1;
    return;
  }

  let resolvedBase = base;
  if (!resolvedBase || /^0+$/u.test(resolvedBase)) {
    try {
      resolvedBase = git(["rev-parse", "--verify", "HEAD^"]);
    } catch {
      const files = git(["show", "--pretty=format:", "--name-only", "HEAD"])
        .split(/\r?\n/u)
        .filter(Boolean);
      process.exitCode = await checkFormatting(files);
      return;
    }
  }

  process.exitCode = await checkFormatting(changedFiles(resolvedBase, head));
}

main().catch((error: unknown) => {
  console.error("Unable to check changed-file formatting:", error);
  process.exitCode = 1;
});
