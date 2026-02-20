import { afterAll, beforeEach, describe, expect, it } from "bun:test";
import { __setClientForTesting, closeClient } from "../../client";
import { getMetadata, setMetadata } from "../../queries/metadata";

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

describe("getMetadata", () => {
	beforeEach(async () => {
		sqlQueue.length = 0;
		await __setClientForTesting(mockSql);
	});

	it("returns the value when key exists", async () => {
		enqueue([{ value: "42" }]);
		const result = await getMetadata("fetch_new_count");
		expect(result).toBe("42");
	});

	it("returns null when key does not exist", async () => {
		enqueue([]);
		const result = await getMetadata("nonexistent_key");
		expect(result).toBeNull();
	});

	it("returns ISO timestamp string for last_researched_at", async () => {
		const isoStr = "2024-01-15T00:00:00.000Z";
		enqueue([{ value: isoStr }]);
		const result = await getMetadata("last_researched_at");
		expect(result).toBe(isoStr);
	});
});

describe("setMetadata", () => {
	beforeEach(async () => {
		sqlQueue.length = 0;
		await __setClientForTesting(mockSql);
	});

	it("resolves without error on upsert", async () => {
		enqueue([]);
		await expect(setMetadata("fetch_new_count", "5")).resolves.toBeUndefined();
	});

	it("resolves without error for timestamp values", async () => {
		enqueue([]);
		await expect(
			setMetadata("last_researched_at", "2024-01-15T00:00:00.000Z"),
		).resolves.toBeUndefined();
	});
});

afterAll(async () => {
	await closeClient();
});
