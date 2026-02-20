import fs from "node:fs/promises";
import path from "node:path";
import { closeClient } from "@moderu/db";
import { toSSG } from "hono/ssg";
import app from "./app";

const DEFAULT_OUTPUT_DIR = path.resolve(import.meta.dir, "../../../docs");

export async function buildSite(outputDir = DEFAULT_OUTPUT_DIR): Promise<void> {
	console.log("Building static HTML...");
	await toSSG(app, fs, { dir: outputDir });
	console.log(
		`Build completed: ${outputDir}/index.html, ${outputDir}/table.html`,
	);
}

if (import.meta.main) {
	buildSite()
		.then(() => closeClient())
		.catch((err) => {
			console.error("Build failed:", err);
			process.exit(1);
		});
}
