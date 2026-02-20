import { afterAll, beforeEach, describe, expect, it } from "bun:test";
import { __setClientForTesting, closeClient } from "../../client";
import { BENCHMARK_NAMES } from "../../constants";
import {
	getBenchmarksByModelId,
	getMissingBenchmarkCount,
	getMissingBenchmarksForModel,
	getModelsWithMissingBenchmarks,
	upsertBenchmark,
} from "../../queries/benchmarks";

// --- sql モックのセットアップ ---
const sqlQueue: unknown[][] = [];

const mockSql = Object.assign(
	async (_strings: TemplateStringsArray, ..._values: unknown[]) =>
		sqlQueue.shift() ?? [],
	{ end: async () => {} },
) as unknown as import("postgres").Sql;

function enqueue(...results: unknown[][]): void {
	sqlQueue.push(...results);
}

const sampleBenchmark = {
	id: 1,
	model_id: "openai/gpt-4o",
	benchmark_name: "SWE-Bench Verified",
	score: 49.0,
	score_unit: "%",
	source_url: "https://example.com/swe-bench",
	searched_at: new Date(),
};

describe("upsertBenchmark", () => {
	beforeEach(async () => {
		sqlQueue.length = 0;
		await __setClientForTesting(mockSql);
	});

	it("calls sql to upsert a benchmark with score", async () => {
		enqueue([]);
		await expect(
			upsertBenchmark({
				model_id: "openai/gpt-4o",
				benchmark_name: "SWE-Bench Verified",
				score: 49.0,
				score_unit: "%",
				source_url: "https://example.com",
			}),
		).resolves.toBeUndefined();
	});

	it("calls sql to upsert a benchmark with null score (not found)", async () => {
		enqueue([]);
		await expect(
			upsertBenchmark({
				model_id: "openai/gpt-4o",
				benchmark_name: "SWE-Bench Pro",
				score: null,
				score_unit: null,
				source_url: null,
			}),
		).resolves.toBeUndefined();
	});
});

describe("getBenchmarksByModelId", () => {
	beforeEach(async () => {
		sqlQueue.length = 0;
		await __setClientForTesting(mockSql);
	});

	it("returns benchmarks for a given model", async () => {
		enqueue([sampleBenchmark]);
		const benchmarks = await getBenchmarksByModelId("openai/gpt-4o");
		expect(benchmarks).toHaveLength(1);
		expect(benchmarks[0]?.model_id).toBe("openai/gpt-4o");
		expect(benchmarks[0]?.benchmark_name).toBe("SWE-Bench Verified");
	});

	it("returns empty array when model has no benchmarks", async () => {
		enqueue([]);
		const benchmarks = await getBenchmarksByModelId("new/model");
		expect(benchmarks).toHaveLength(0);
	});
});

describe("getMissingBenchmarkCount", () => {
	beforeEach(async () => {
		sqlQueue.length = 0;
		await __setClientForTesting(mockSql);
	});

	it("calculates correct missing count", async () => {
		// 5モデル × 8ベンチマーク = 40件期待、20件存在 → 20件不足
		enqueue([{ count: "5" }], [{ count: "20" }]);
		const count = await getMissingBenchmarkCount();
		expect(count).toBe(5 * BENCHMARK_NAMES.length - 20);
	});

	it("returns 0 when all benchmarks are filled", async () => {
		// 2モデル × 8ベンチマーク = 16件期待、16件存在 → 0件不足
		enqueue([{ count: "2" }], [{ count: "16" }]);
		const count = await getMissingBenchmarkCount();
		expect(count).toBe(0);
	});

	it("returns 0 when there are no models", async () => {
		enqueue([{ count: "0" }], [{ count: "0" }]);
		const count = await getMissingBenchmarkCount();
		expect(count).toBe(0);
	});

	it("never returns a negative number", async () => {
		// エッジケース: 期待より多くのベンチマーク (通常起きないが防御的チェック)
		enqueue([{ count: "1" }], [{ count: "100" }]);
		const count = await getMissingBenchmarkCount();
		expect(count).toBe(0);
	});
});

describe("getModelsWithMissingBenchmarks", () => {
	beforeEach(async () => {
		sqlQueue.length = 0;
		await __setClientForTesting(mockSql);
	});

	it("returns model IDs that have incomplete benchmarks", async () => {
		enqueue([
			{ model_id: "openai/gpt-4o" },
			{ model_id: "anthropic/claude-3-5-sonnet" },
		]);
		const modelIds = await getModelsWithMissingBenchmarks();
		expect(modelIds).toHaveLength(2);
		expect(modelIds).toContain("openai/gpt-4o");
	});

	it("returns empty array when all models have complete benchmarks", async () => {
		enqueue([]);
		const modelIds = await getModelsWithMissingBenchmarks();
		expect(modelIds).toHaveLength(0);
	});
});

describe("getMissingBenchmarksForModel", () => {
	beforeEach(async () => {
		sqlQueue.length = 0;
		await __setClientForTesting(mockSql);
	});

	it("returns all benchmark names when model has none", async () => {
		enqueue([]); // 既存ベンチマークなし
		const missing = await getMissingBenchmarksForModel("new/model");
		expect(missing).toHaveLength(BENCHMARK_NAMES.length);
		expect(missing).toEqual([...BENCHMARK_NAMES]);
	});

	it("returns only missing benchmarks when some exist", async () => {
		enqueue([
			{ benchmark_name: "SWE-Bench Pro" },
			{ benchmark_name: "SWE-Bench Verified" },
		]);
		const missing = await getMissingBenchmarksForModel("openai/gpt-4o");
		expect(missing).toHaveLength(BENCHMARK_NAMES.length - 2);
		expect(missing).not.toContain("SWE-Bench Pro");
		expect(missing).not.toContain("SWE-Bench Verified");
	});

	it("returns empty array when all benchmarks exist", async () => {
		const allBenchmarks = BENCHMARK_NAMES.map((name) => ({
			benchmark_name: name,
		}));
		enqueue(allBenchmarks);
		const missing = await getMissingBenchmarksForModel("openai/gpt-4o");
		expect(missing).toHaveLength(0);
	});
});

afterAll(async () => {
	await closeClient();
});
