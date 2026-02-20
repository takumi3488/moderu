import { describe, expect, it } from "bun:test";
import { formatContext, formatDate, formatPrice } from "../formatters";

describe("formatDate", () => {
	it("returns a non-empty string", () => {
		const result = formatDate(1700000000);
		expect(typeof result).toBe("string");
		expect(result.length).toBeGreaterThan(0);
	});

	it("includes the correct year", () => {
		// Unix timestamp 1700000000 = Nov 14, 2023
		const result = formatDate(1700000000);
		expect(result).toContain("2023");
	});

	it("formats different timestamps to different dates", () => {
		const nov2023 = formatDate(1700000000); // Nov 2023
		const jan2024 = formatDate(1704067200); // Jan 2024
		expect(nov2023).not.toBe(jan2024);
	});

	it("handles Unix epoch (0) without throwing", () => {
		expect(() => formatDate(0)).not.toThrow();
	});
});

describe("formatPrice", () => {
	it("returns dash for null price", () => {
		expect(formatPrice(null)).toBe("–");
	});

	it("returns 無料 for zero price", () => {
		expect(formatPrice(0)).toBe("無料");
	});

	it("formats $1.00 per million tokens correctly", () => {
		// 0.000001 per token = 1.00 per million
		expect(formatPrice(0.000001)).toBe("$1.00/Mトークン");
	});

	it("formats $0.50 per million tokens correctly", () => {
		// 0.0000005 per token = 0.50 per million
		expect(formatPrice(0.0000005)).toBe("$0.50/Mトークン");
	});

	it("formats a typical input price (GPT-4o: $5/M)", () => {
		// 0.000005 per token = 5.00 per million
		expect(formatPrice(0.000005)).toBe("$5.00/Mトークン");
	});

	it("formats a typical output price (GPT-4o: $15/M)", () => {
		// 0.000015 per token = 15.00 per million
		expect(formatPrice(0.000015)).toBe("$15.00/Mトークン");
	});

	it("always shows exactly 2 decimal places", () => {
		const result = formatPrice(0.000001);
		expect(result).toMatch(/\$\d+\.\d{2}\/Mトークン/);
	});
});

describe("formatContext", () => {
	it("returns dash for null context", () => {
		expect(formatContext(null)).toBe("–");
	});

	it("formats 1 million as 1.0M", () => {
		expect(formatContext(1_000_000)).toBe("1.0M");
	});

	it("formats 2 million as 2.0M", () => {
		expect(formatContext(2_000_000)).toBe("2.0M");
	});

	it("formats 128 million as 128.0M", () => {
		expect(formatContext(128_000_000)).toBe("128.0M");
	});

	it("formats 1.5 million as 1.5M", () => {
		expect(formatContext(1_500_000)).toBe("1.5M");
	});

	it("formats 128 thousand as 128K", () => {
		expect(formatContext(128_000)).toBe("128K");
	});

	it("formats 32 thousand as 32K", () => {
		expect(formatContext(32_000)).toBe("32K");
	});

	it("formats 999 thousand as 999K", () => {
		expect(formatContext(999_000)).toBe("999K");
	});

	it("returns raw number for small values (< 1000)", () => {
		expect(formatContext(512)).toBe("512");
		expect(formatContext(1)).toBe("1");
	});

	it("uses M suffix at exactly 1,000,000 boundary", () => {
		const result = formatContext(1_000_000);
		expect(result).toContain("M");
		expect(result).not.toContain("K");
	});

	it("uses K suffix at exactly 1,000 boundary", () => {
		const result = formatContext(1_000);
		expect(result).toContain("K");
	});
});
