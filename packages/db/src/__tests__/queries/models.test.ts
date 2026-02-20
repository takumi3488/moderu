import { beforeEach, describe, expect, it } from "bun:test";
import { __setClientForTesting, closeClient } from "../../client";
import {
	getModelById,
	getModels,
	getModelsWithNullSummary,
	updateSummaryJa,
	upsertModel,
} from "../../queries/models";

// --- sql モックのセットアップ ---
// モジュールモックを使わず、テスト用セッタを使って直接注入する
const sqlQueue: unknown[][] = [];

// タグ付きテンプレートリテラル呼び出しに対応したモック関数
const mockSql = Object.assign(
	async (_strings: TemplateStringsArray, ..._values: unknown[]) =>
		sqlQueue.shift() ?? [],
	{ end: async () => {} },
) as unknown as import("postgres").Sql;

function enqueue(...results: unknown[][]): void {
	sqlQueue.push(...results);
}

const sampleModel = {
	id: "openai/gpt-4o",
	name: "GPT-4o",
	created: 1715000000,
	description: "OpenAI flagship model",
	context_length: 128000,
	modality: "text",
	tokenizer: "cl100k",
	instruct_type: "openai",
	pricing_prompt: 0.000005,
	pricing_completion: 0.000015,
	pricing_image: null,
	pricing_request: null,
	summary_ja: null,
	fetched_at: new Date(),
	updated_at: new Date(),
};

describe("upsertModel", () => {
	beforeEach(async () => {
		sqlQueue.length = 0;
		await __setClientForTesting(mockSql);
	});

	it("returns true when a new model is inserted", async () => {
		enqueue([{ id: "openai/gpt-4o" }]); // RETURNING id → 行あり
		const result = await upsertModel({
			id: "openai/gpt-4o",
			name: "GPT-4o",
			created: 1715000000,
		});
		expect(result).toBe(true);
	});

	it("returns false when model already exists (ON CONFLICT DO NOTHING)", async () => {
		enqueue([]); // RETURNING id → 空 = 競合
		const result = await upsertModel({
			id: "openai/gpt-4o",
			name: "GPT-4o",
			created: 1715000000,
		});
		expect(result).toBe(false);
	});

	it("accepts null optional fields", async () => {
		enqueue([{ id: "test/model" }]);
		const result = await upsertModel({
			id: "test/model",
			name: "Test Model",
			created: 1000000,
			description: null,
			context_length: null,
			pricing_prompt: null,
			pricing_completion: null,
		});
		expect(result).toBe(true);
	});
});

describe("getModels", () => {
	beforeEach(async () => {
		sqlQueue.length = 0;
		await __setClientForTesting(mockSql);
	});

	it("returns all models from query result", async () => {
		enqueue([
			sampleModel,
			{ ...sampleModel, id: "anthropic/claude-3-5-sonnet" },
		]);
		const models = await getModels();
		expect(models).toHaveLength(2);
		expect(models[0]?.id).toBe("openai/gpt-4o");
	});

	it("returns empty array when no models exist", async () => {
		enqueue([]);
		const models = await getModels();
		expect(models).toHaveLength(0);
	});
});

describe("getModelById", () => {
	beforeEach(async () => {
		sqlQueue.length = 0;
		await __setClientForTesting(mockSql);
	});

	it("returns the model when found", async () => {
		enqueue([sampleModel]);
		const model = await getModelById("openai/gpt-4o");
		expect(model).not.toBeNull();
		expect(model?.id).toBe("openai/gpt-4o");
	});

	it("returns null when model not found", async () => {
		enqueue([]);
		const model = await getModelById("nonexistent/model");
		expect(model).toBeNull();
	});
});

describe("getModelsWithNullSummary", () => {
	beforeEach(async () => {
		sqlQueue.length = 0;
		await __setClientForTesting(mockSql);
	});

	it("returns models that have null summary_ja", async () => {
		const modelWithNullSummary = { ...sampleModel, summary_ja: null };
		enqueue([modelWithNullSummary]);
		const models = await getModelsWithNullSummary();
		expect(models).toHaveLength(1);
		expect(models[0]?.summary_ja).toBeNull();
	});

	it("returns empty array when all summaries are filled", async () => {
		enqueue([]);
		const models = await getModelsWithNullSummary();
		expect(models).toHaveLength(0);
	});
});

describe("updateSummaryJa", () => {
	beforeEach(async () => {
		sqlQueue.length = 0;
		await __setClientForTesting(mockSql);
	});

	it("calls sql to update the summary", async () => {
		enqueue([]); // UPDATE は行を返さない
		// エラーなく完了すればOK
		await expect(
			updateSummaryJa("openai/gpt-4o", "GPT-4oは強力なマルチモーダルモデル"),
		).resolves.toBeUndefined();
	});
});

// テスト終了後にクライアントをクリーンアップ
import { afterAll } from "bun:test";

afterAll(async () => {
	await closeClient();
});
