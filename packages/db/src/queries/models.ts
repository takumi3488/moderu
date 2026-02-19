import { getClient } from "../client";
import type { Model } from "../schema";

export interface UpsertModelInput {
	id: string;
	name: string;
	created: number;
	description?: string | null;
	context_length?: number | null;
	modality?: string | null;
	tokenizer?: string | null;
	instruct_type?: string | null;
	pricing_prompt?: number | null;
	pricing_completion?: number | null;
	pricing_image?: number | null;
	pricing_request?: number | null;
}

export async function upsertModel(input: UpsertModelInput): Promise<boolean> {
	const sql = getClient();
	const result = await sql`
		INSERT INTO models (
			id, name, created, description, context_length, modality, tokenizer,
			instruct_type, pricing_prompt, pricing_completion, pricing_image, pricing_request,
			fetched_at, updated_at
		) VALUES (
			${input.id}, ${input.name}, ${input.created},
			${input.description ?? null}, ${input.context_length ?? null},
			${input.modality ?? null}, ${input.tokenizer ?? null},
			${input.instruct_type ?? null}, ${input.pricing_prompt ?? null},
			${input.pricing_completion ?? null}, ${input.pricing_image ?? null},
			${input.pricing_request ?? null},
			NOW(), NOW()
		)
		ON CONFLICT (id) DO NOTHING
		RETURNING id
	`;
	return result.length > 0;
}

export async function getModels(): Promise<Model[]> {
	const sql = getClient();
	return sql<Model[]>`
		SELECT * FROM models ORDER BY created DESC
	`;
}

export async function getModelById(id: string): Promise<Model | null> {
	const sql = getClient();
	const rows = await sql<Model[]>`
		SELECT * FROM models WHERE id = ${id}
	`;
	return rows[0] ?? null;
}

export async function getModelsNeedingResearch(): Promise<Model[]> {
	const sql = getClient();
	return sql<Model[]>`
		SELECT DISTINCT m.* FROM models m
		WHERE m.summary_ja IS NULL
		UNION
		SELECT DISTINCT m.* FROM models m
		INNER JOIN (
			SELECT model_id FROM models
			EXCEPT
			SELECT DISTINCT model_id FROM benchmarks
		) missing ON m.id = missing.model_id
		ORDER BY created DESC
	`;
}

export async function updateSummaryJa(
	id: string,
	summaryJa: string,
): Promise<void> {
	const sql = getClient();
	await sql`
		UPDATE models SET summary_ja = ${summaryJa}, updated_at = NOW()
		WHERE id = ${id}
	`;
}

export async function getModelsWithNullSummary(): Promise<Model[]> {
	const sql = getClient();
	return sql<Model[]>`
		SELECT * FROM models WHERE summary_ja IS NULL ORDER BY created DESC
	`;
}
