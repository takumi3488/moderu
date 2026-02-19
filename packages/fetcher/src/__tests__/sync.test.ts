import { afterEach, beforeEach, describe, expect, it, mock } from "bun:test";

import { fetchModels, MAX_NEW_MODELS } from "../index";

const mockGetModelById = mock(async (_id: string) => null as null);
const mockUpsertModel = mock(async (_input: unknown) => true as boolean);
const mockSetMetadata = mock(async (_key: string, _value: string) => {});

function makeModel(id: string, index = 0) {
	return {
		id,
		name: `Model ${id}`,
		created: 1700000000 + index,
		description: "Test model",
		context_length: 128000,
		architecture: {
			modality: "text",
			tokenizer: "cl100k",
			instruct_type: "openai",
		},
		pricing: {
			prompt: "0.000005",
			completion: "0.000015",
			image: null,
			request: null,
		},
	};
}

function makeApiResponse(models: ReturnType<typeof makeModel>[]) {
	return {
		ok: true,
		json: async () => ({ data: models }),
	} as Response;
}

const testDeps = {
	getModelById: mockGetModelById,
	upsertModel: mockUpsertModel,
	setMetadata: mockSetMetadata,
};

describe("fetchModels", () => {
	beforeEach(() => {
		process.env.OPENROUTER_MANAGEMENT_KEY = "test-key-12345";
		mockGetModelById.mockClear();
		mockUpsertModel.mockClear();
		mockSetMetadata.mockClear();
	});

	afterEach(() => {
		delete process.env.OPENROUTER_MANAGEMENT_KEY;
	});

	it("throws when OPENROUTER_MANAGEMENT_KEY is not set", async () => {
		delete process.env.OPENROUTER_MANAGEMENT_KEY;
		globalThis.fetch = mock(async () => makeApiResponse([]));
		await expect(fetchModels(testDeps)).rejects.toThrow(
			"OPENROUTER_MANAGEMENT_KEY",
		);
	});

	it("throws when the API returns a non-OK status", async () => {
		globalThis.fetch = mock(async () => ({
			ok: false,
			status: 401,
			statusText: "Unauthorized",
		})) as unknown as typeof fetch;
		await expect(fetchModels(testDeps)).rejects.toThrow(
			"Failed to fetch models: 401",
		);
	});

	it("saves new models and records count in metadata", async () => {
		const models = [makeModel("openai/new-1", 0), makeModel("openai/new-2", 1)];
		globalThis.fetch = mock(async () => makeApiResponse(models));
		mockGetModelById.mockResolvedValue(null); // All are new
		mockUpsertModel.mockResolvedValue(true); // All inserted

		const count = await fetchModels(testDeps);

		expect(count).toBe(2);
		expect(mockUpsertModel.mock.calls.length).toBe(2);
		expect(mockSetMetadata.mock.calls[0]).toEqual(["fetch_new_count", "2"]);
	});

	it("stops when an existing model is found", async () => {
		const models = [
			makeModel("openai/new-1", 0),
			makeModel("openai/existing", 1), // This one exists in DB
			makeModel("openai/new-2", 2),
		];
		globalThis.fetch = mock(async () => makeApiResponse(models));

		// First call (new-1) → null, second call (existing) → returns existing
		mockGetModelById.mockResolvedValueOnce(null).mockResolvedValueOnce({
			id: "openai/existing",
			name: "Existing",
		} as never);

		const count = await fetchModels(testDeps);

		// Should only save "new-1", then stop at "existing"
		expect(count).toBe(1);
		expect(mockUpsertModel.mock.calls.length).toBe(1);
	});

	it(`stops after ${MAX_NEW_MODELS} new models even if more are available`, async () => {
		const models = Array.from({ length: MAX_NEW_MODELS + 5 }, (_, i) =>
			makeModel(`vendor/model-${i}`, i),
		);
		globalThis.fetch = mock(async () => makeApiResponse(models));
		mockGetModelById.mockResolvedValue(null); // All are new
		mockUpsertModel.mockResolvedValue(true);

		const count = await fetchModels(testDeps);

		expect(count).toBe(MAX_NEW_MODELS);
		expect(mockUpsertModel.mock.calls.length).toBe(MAX_NEW_MODELS);
	});

	it("returns 0 and records 0 when API returns empty list", async () => {
		globalThis.fetch = mock(async () => makeApiResponse([]));

		const count = await fetchModels(testDeps);

		expect(count).toBe(0);
		expect(mockUpsertModel.mock.calls.length).toBe(0);
		expect(mockSetMetadata.mock.calls[0]).toEqual(["fetch_new_count", "0"]);
	});

	it("correctly parses pricing strings to floats", async () => {
		const models = [makeModel("openai/priced", 0)];
		globalThis.fetch = mock(async () => makeApiResponse(models));
		mockGetModelById.mockResolvedValue(null);
		mockUpsertModel.mockResolvedValue(true);

		await fetchModels(testDeps);

		const upsertCall = mockUpsertModel.mock.calls[0]?.[0] as Record<
			string,
			unknown
		>;
		expect(upsertCall?.pricing_prompt).toBe(0.000005);
		expect(upsertCall?.pricing_completion).toBe(0.000015);
	});

	it("sets pricing to null when not provided", async () => {
		const model = {
			id: "free/model",
			name: "Free Model",
			created: 1700000000,
		};
		globalThis.fetch = mock(async () => ({
			ok: true,
			json: async () => ({ data: [model] }),
		})) as unknown as typeof fetch;
		mockGetModelById.mockResolvedValue(null);
		mockUpsertModel.mockResolvedValue(true);

		await fetchModels(testDeps);

		const upsertCall = mockUpsertModel.mock.calls[0]?.[0] as Record<
			string,
			unknown
		>;
		expect(upsertCall?.pricing_prompt).toBeNull();
		expect(upsertCall?.pricing_completion).toBeNull();
	});
});
