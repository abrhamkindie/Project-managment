#!/usr/bin/env node
// Install git hooks when Husky is available.
//
// `prepare` also runs during CI installs that omit devDependencies (Vercel does
// this for some monorepo installs). Husky is a dev-only convenience, so a
// missing binary must not fail the install; a present-but-broken Husky still
// propagates its error.
import { existsSync } from "node:fs";
import { execFileSync } from "node:child_process";

const huskyBin =
  process.platform === "win32"
    ? "node_modules/.bin/husky.cmd"
    : "node_modules/.bin/husky";

if (existsSync(huskyBin)) {
  execFileSync(huskyBin, {
    stdio: "inherit",
    shell: process.platform === "win32",
  });
}
