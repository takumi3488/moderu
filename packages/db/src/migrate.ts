import { closeClient, getClient } from "./client";

export async function migrate(): Promise<void> {
	const sql = getClient();

	await sql`
		CREATE TABLE IF NOT EXISTS metadata (
			key TEXT PRIMARY KEY,
			value TEXT NOT NULL,
			updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
		)
	`;

	await sql`
		CREATE TABLE IF NOT EXISTS models (
			id TEXT PRIMARY KEY,
			name TEXT NOT NULL,
			created INTEGER NOT NULL,
			description TEXT,
			context_length INTEGER,
			modality TEXT,
			tokenizer TEXT,
			instruct_type TEXT,
			pricing_prompt NUMERIC,
			pricing_completion NUMERIC,
			pricing_image NUMERIC,
			pricing_request NUMERIC,
			summary_ja TEXT,
			fetched_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
			updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
		)
	`;

	await sql`
		CREATE TABLE IF NOT EXISTS benchmarks (
			id SERIAL PRIMARY KEY,
			model_id TEXT NOT NULL REFERENCES models(id) ON DELETE CASCADE,
			benchmark_name TEXT NOT NULL,
			score NUMERIC,
			score_unit TEXT,
			source_url TEXT,
			searched_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
			UNIQUE(model_id, benchmark_name)
		)
	`;

	console.log("Migration completed successfully");
}

if (import.meta.main) {
	try {
		await migrate();
		await closeClient();
	} catch (err) {
		console.error("Migration failed:", err);
		await closeClient();
		process.exit(1);
	}
}
