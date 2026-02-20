import { getClient } from "../client";
import { BENCHMARK_NAMES } from "../constants";
import type { Benchmark } from "../schema";

export interface UpsertBenchmarkInput {
	model_id: string;
	benchmark_name: string;
	score?: number | null;
	score_unit?: string | null;
	source_url?: string | null;
}

export async function upsertBenchmark(
	input: UpsertBenchmarkInput,
): Promise<void> {
	const sql = getClient();
	await sql`
		INSERT INTO benchmarks (model_id, benchmark_name, score, score_unit, source_url, searched_at)
		VALUES (${input.model_id}, ${input.benchmark_name}, ${input.score ?? null}, ${input.score_unit ?? null}, ${input.source_url ?? null}, NOW())
		ON CONFLICT (model_id, benchmark_name) DO UPDATE SET
			score = EXCLUDED.score,
			score_unit = EXCLUDED.score_unit,
			source_url = EXCLUDED.source_url,
			searched_at = NOW()
	`;
}

export async function getBenchmarksByModelId(
	modelId: string,
): Promise<Benchmark[]> {
	const sql = getClient();
	return sql<Benchmark[]>`
		SELECT * FROM benchmarks WHERE model_id = ${modelId}
	`;
}

export async function getMissingBenchmarkCount(): Promise<number> {
	const sql = getClient();
	const totalModels = await sql`SELECT COUNT(*) as count FROM models`;
	const totalBenchmarks = BENCHMARK_NAMES.length;
	const expectedTotal = Number(totalModels[0]?.count ?? 0) * totalBenchmarks;

	const existingCount = await sql`SELECT COUNT(*) as count FROM benchmarks`;
	const existing = Number(existingCount[0]?.count ?? 0);

	return Math.max(0, expectedTotal - existing);
}

export async function getModelsWithMissingBenchmarks(): Promise<string[]> {
	const sql = getClient();
	const benchmarkNames = [...BENCHMARK_NAMES];
	const rows = await sql<{ model_id: string }[]>`
		SELECT DISTINCT m.id as model_id
		FROM models m
		WHERE (
			SELECT COUNT(*) FROM benchmarks b
			WHERE b.model_id = m.id
		) < ${benchmarkNames.length}
	`;
	return rows.map((r) => r.model_id);
}

export async function getMissingBenchmarksForModel(
	modelId: string,
): Promise<string[]> {
	const sql = getClient();
	const existing = await sql<{ benchmark_name: string }[]>`
		SELECT benchmark_name FROM benchmarks WHERE model_id = ${modelId}
	`;
	const existingNames = new Set(existing.map((r) => r.benchmark_name));
	return BENCHMARK_NAMES.filter((name) => !existingNames.has(name));
}
