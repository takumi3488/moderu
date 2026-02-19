import fs from "node:fs/promises";
import { closeClient } from "@moderu/db";
import { toSSG } from "hono/ssg";
import app from "./app";

export async function buildSite(outputDir = "../../docs"): Promise<void> {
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
