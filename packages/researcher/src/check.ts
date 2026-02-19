import { appendFileSync } from "node:fs";
import { closeClient, getMetadata, getMissingBenchmarkCount } from "@moderu/db";

function requireEnv(name: string): string {
	const value = process.env[name];
	if (!value) throw new Error(`Environment variable ${name} is required`);
	return value;
}

export const THREE_DAYS_MS = 3 * 24 * 60 * 60 * 1000;

interface CheckDeps {
	getMissingBenchmarkCount?: typeof getMissingBenchmarkCount;
	getMetadata?: typeof getMetadata;
}

export async function shouldRunResearch(
	now: number = Date.now(),
	deps?: CheckDeps,
): Promise<boolean> {
	const _getMissingBenchmarkCount =
		deps?.getMissingBenchmarkCount ?? getMissingBenchmarkCount;
	const _getMetadata = deps?.getMetadata ?? getMetadata;

	const missingCount = await _getMissingBenchmarkCount();
	if (missingCount === 0) {
		console.log("Skip: all benchmarks filled");
		return false;
	}

	const fetchNewCount = parseInt(
		(await _getMetadata("fetch_new_count")) ?? "0",
		10,
	);
	const lastResearchedStr = await _getMetadata("last_researched_at");

	if (fetchNewCount === 0 && lastResearchedStr) {
		const lastResearched = new Date(lastResearchedStr);
		if (Number.isNaN(lastResearched.getTime())) {
			console.warn(`Invalid last_researched_at value: ${lastResearchedStr}`);
		} else {
			const elapsed = now - lastResearched.getTime();
			if (elapsed < THREE_DAYS_MS) {
				console.log("Skip: no new models and last research within 3 days");
				return false;
			}
		}
	}

	return true;
}

function writeOutput(key: string, value: string): void {
	const out = process.env.GITHUB_OUTPUT;
	if (out) appendFileSync(out, `${key}=${value}\n`);
	console.log(`${key}=${value}`);
}

async function main(): Promise<void> {
	requireEnv("DATABASE_URL");

	const result = await shouldRunResearch();
	writeOutput("should_research", result ? "true" : "false");
	await closeClient();
}

if (import.meta.main) {
	main().catch((err) => {
		console.error("Check failed:", err);
		process.exit(1);
	});
}
