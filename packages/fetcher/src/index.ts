import {
	closeClient,
	getModelById,
	setMetadata,
	upsertModel,
} from "@moderu/db";

function requireEnv(name: string): string {
	const value = process.env[name];
	if (!value) throw new Error(`Environment variable ${name} is required`);
	return value;
}

export interface OpenRouterModel {
	id: string;
	name: string;
	created: number;
	description?: string;
	context_length?: number;
	architecture?: {
		modality?: string;
		tokenizer?: string;
		instruct_type?: string;
	};
	pricing?: {
		prompt?: string;
		completion?: string;
		image?: string;
		request?: string;
	};
}

interface OpenRouterResponse {
	data: OpenRouterModel[];
}

export const MAX_NEW_MODELS = 15;

interface FetchDeps {
	getModelById?: typeof getModelById;
	upsertModel?: typeof upsertModel;
	setMetadata?: typeof setMetadata;
}

export async function fetchModels(deps?: FetchDeps): Promise<number> {
	const _getModelById = deps?.getModelById ?? getModelById;
	const _upsertModel = deps?.upsertModel ?? upsertModel;
	const _setMetadata = deps?.setMetadata ?? setMetadata;

	const apiKey = requireEnv("OPENROUTER_MANAGEMENT_KEY");

	const response = await fetch(
		"https://openrouter.ai/api/v1/models?sort=newest",
		{
			headers: {
				Authorization: `Bearer ${apiKey}`,
				"Content-Type": "application/json",
			},
		},
	);

	if (!response.ok) {
		throw new Error(
			`Failed to fetch models: ${response.status} ${response.statusText}`,
		);
	}

	const data = (await response.json()) as OpenRouterResponse;
	const models = data.data;

	console.log(`Fetched ${models.length} models from OpenRouter`);

	let newCount = 0;

	for (const model of models) {
		if (newCount >= MAX_NEW_MODELS) {
			console.log(`Reached max new models limit (${MAX_NEW_MODELS}), stopping`);
			break;
		}

		const existing = await _getModelById(model.id);
		if (existing) {
			console.log(`Found existing model ${model.id}, stopping`);
			break;
		}

		const inserted = await _upsertModel({
			id: model.id,
			name: model.name,
			created: model.created,
			description: model.description,
			context_length: model.context_length,
			modality: model.architecture?.modality,
			tokenizer: model.architecture?.tokenizer,
			instruct_type: model.architecture?.instruct_type,
			pricing_prompt: model.pricing?.prompt
				? parseFloat(model.pricing.prompt)
				: null,
			pricing_completion: model.pricing?.completion
				? parseFloat(model.pricing.completion)
				: null,
			pricing_image: model.pricing?.image
				? parseFloat(model.pricing.image)
				: null,
			pricing_request: model.pricing?.request
				? parseFloat(model.pricing.request)
				: null,
		});

		if (inserted) {
			newCount++;
			console.log(`Saved new model: ${model.id}`);
		}
	}

	await _setMetadata("fetch_new_count", newCount.toString());
	console.log(`Fetch completed: ${newCount} new models saved`);

	return newCount;
}

if (import.meta.main) {
	fetchModels()
		.then(() => closeClient())
		.catch(async (err) => {
			console.error("Fetch failed:", err);
			await closeClient();
			process.exit(1);
		});
}
