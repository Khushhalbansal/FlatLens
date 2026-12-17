import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const outDir = path.join(root, ".tmp-tests");
fs.rmSync(outDir, { recursive: true, force: true });

execSync(
  `npx tsc --module commonjs --moduleResolution node --target es2022 --esModuleInterop --skipLibCheck --outDir .tmp-tests src/lib/url-parser.ts src/lib/lease-scanner.ts src/lib/moderation.ts src/lib/forensics.ts src/lib/image-metadata.ts src/lib/rate-limit.ts src/lib/poi-classifier.ts`,
  { cwd: root, stdio: "inherit" }
);

try {
  execSync(`node --test tests/unit.test.mjs`, { cwd: root, stdio: "inherit" });
} finally {
  fs.rmSync(outDir, { recursive: true, force: true });
}
