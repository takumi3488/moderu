import { describe, expect, it } from "bun:test";
import { BENCHMARK_NAMES } from "../constants";

describe("BENCHMARK_NAMES", () => {
	it("has exactly 8 benchmarks", () => {
		expect(BENCHMARK_NAMES.length).toBe(8);
	});

	it("contains SWE-Bench Pro", () => {
		expect(BENCHMARK_NAMES).toContain("SWE-Bench Pro");
	});

	it("contains SWE-Bench Verified", () => {
		expect(BENCHMARK_NAMES).toContain("SWE-Bench Verified");
	});

	it("contains SWE-Bench Multilingual", () => {
		expect(BENCHMARK_NAMES).toContain("SWE-Bench Multilingual");
	});

	it("contains Terminal-Bench 2.0", () => {
		expect(BENCHMARK_NAMES).toContain("Terminal-Bench 2.0");
	});

	it("contains BrowseComp", () => {
		expect(BENCHMARK_NAMES).toContain("BrowseComp");
	});

	it("contains MMMLU Pro", () => {
		expect(BENCHMARK_NAMES).toContain("MMMLU Pro");
	});

	it("contains CyberGym", () => {
		expect(BENCHMARK_NAMES).toContain("CyberGym");
	});

	it("contains OSWorld-Verified", () => {
		expect(BENCHMARK_NAMES).toContain("OSWorld-Verified");
	});

	it("is an Array-like structure", () => {
		expect(Array.isArray(BENCHMARK_NAMES)).toBe(true);
	});

	it("has no duplicate entries", () => {
		const unique = new Set(BENCHMARK_NAMES);
		expect(unique.size).toBe(BENCHMARK_NAMES.length);
	});
});
