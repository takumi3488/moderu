export interface Model {
	id: string;
	name: string;
	created: number;
	description: string | null;
	context_length: number | null;
	modality: string | null;
	tokenizer: string | null;
	instruct_type: string | null;
	pricing_prompt: number | null;
	pricing_completion: number | null;
	pricing_image: number | null;
	pricing_request: number | null;
	summary_ja: string | null;
	fetched_at: Date;
	updated_at: Date;
}

export interface Benchmark {
	id: number;
	model_id: string;
	benchmark_name: string;
	score: number | null;
	score_unit: string | null;
	source_url: string | null;
	searched_at: Date;
}

export interface Metadata {
	key: string;
	value: string;
	updated_at: Date;
}
