import { beforeEach, describe, expect, it, mock } from "bun:test";

import { shouldRunResearch, THREE_DAYS_MS } from "../check";

const mockGetMissingBenchmarkCount = mock(async () => 0 as number);
const mockGetMetadata = mock(async (_key: string) => null as string | null);

const testDeps = {
	getMissingBenchmarkCount: mockGetMissingBenchmarkCount,
	getMetadata: mockGetMetadata,
};

const ONE_DAY_MS = 24 * 60 * 60 * 1000;
const FOUR_DAYS_MS = 4 * 24 * 60 * 60 * 1000;

describe("shouldRunResearch", () => {
	beforeEach(() => {
		mockGetMissingBenchmarkCount.mockClear();
		mockGetMetadata.mockClear();
	});

	it("returns false when all benchmarks are filled (missingCount === 0)", async () => {
		mockGetMissingBenchmarkCount.mockResolvedValue(0);

		const result = await shouldRunResearch(Date.now(), testDeps);
		expect(result).toBe(false);
		// Should not need to check metadata when already done
		expect(mockGetMetadata.mock.calls.length).toBe(0);
	});

	it("returns true when there are missing benchmarks and no previous research", async () => {
		mockGetMissingBenchmarkCount.mockResolvedValue(10);
		mockGetMetadata
			.mockResolvedValueOnce("0") // fetch_new_count
			.mockResolvedValueOnce(null); // last_researched_at (never researched)

		const result = await shouldRunResearch(Date.now(), testDeps);
		expect(result).toBe(true);
	});

	it("returns true when new models were fetched (fetchNewCount > 0)", async () => {
		const now = Date.now();
		const recentResearch = new Date(now - ONE_DAY_MS).toISOString();

		mockGetMissingBenchmarkCount.mockResolvedValue(5);
		mockGetMetadata
			.mockResolvedValueOnce("3") // fetch_new_count = 3 (new models!)
			.mockResolvedValueOnce(recentResearch); // researched 1 day ago

		const result = await shouldRunResearch(now, testDeps);
		expect(result).toBe(true);
	});

	it("returns false when no new models and researched within 3 days", async () => {
		const now = Date.now();
		const recentResearch = new Date(now - ONE_DAY_MS).toISOString();

		mockGetMissingBenchmarkCount.mockResolvedValue(5);
		mockGetMetadata
			.mockResolvedValueOnce("0") // fetch_new_count = 0
			.mockResolvedValueOnce(recentResearch); // researched 1 day ago

		const result = await shouldRunResearch(now, testDeps);
		expect(result).toBe(false);
	});

	it("returns true when no new models but last research was more than 3 days ago", async () => {
		const now = Date.now();
		const oldResearch = new Date(now - FOUR_DAYS_MS).toISOString();

		mockGetMissingBenchmarkCount.mockResolvedValue(5);
		mockGetMetadata
			.mockResolvedValueOnce("0") // fetch_new_count = 0
			.mockResolvedValueOnce(oldResearch); // researched 4 days ago

		const result = await shouldRunResearch(now, testDeps);
		expect(result).toBe(true);
	});

	it("returns true exactly at the 3-day boundary", async () => {
		const now = Date.now();
		// Exactly 3 days ago → NOT within the 3-day threshold → should research
		const exactlyThreeDaysAgo = new Date(now - THREE_DAYS_MS).toISOString();

		mockGetMissingBenchmarkCount.mockResolvedValue(5);
		mockGetMetadata
			.mockResolvedValueOnce("0")
			.mockResolvedValueOnce(exactlyThreeDaysAgo);

		const result = await shouldRunResearch(now, testDeps);
		// elapsed >= THREE_DAYS_MS → NOT skipped → should_research = true
		expect(result).toBe(true);
	});

	it("returns false just inside the 3-day threshold", async () => {
		const now = Date.now();
		// 1ms less than 3 days ago → still within 3 days → skip
		const justInsideThreshold = new Date(now - THREE_DAYS_MS + 1).toISOString();

		mockGetMissingBenchmarkCount.mockResolvedValue(5);
		mockGetMetadata
			.mockResolvedValueOnce("0")
			.mockResolvedValueOnce(justInsideThreshold);

		const result = await shouldRunResearch(now, testDeps);
		expect(result).toBe(false);
	});
});

describe("THREE_DAYS_MS", () => {
	it("equals exactly 3 days in milliseconds", () => {
		expect(THREE_DAYS_MS).toBe(3 * 24 * 60 * 60 * 1000);
	});
});
