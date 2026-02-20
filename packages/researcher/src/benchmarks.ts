import { tool } from "@langchain/core/tools";
import { ChatOpenAI } from "@langchain/openai";
import { upsertBenchmark } from "@moderu/db";
import { z } from "zod";

function requireEnv(name: string): string {
	const value = process.env[name];
	if (!value) throw new Error(`Environment variable ${name} is required`);
	return value;
}

const saveBenchmarkTool = tool(async (_input) => "saved", {
	name: "save_benchmark_result",
	description: "Save a benchmark score with its source",
	schema: z.object({
		score: z.number().nullable().describe("Numeric score, null if not found"),
		unit: z.string().nullable().describe("Score unit (e.g., '%')"),
		sourceUrl: z.string().nullable().describe("Source URL"),
	}),
});

export async function searchBenchmark(
	modelId: string,
	modelName: string,
	benchmarkName: string,
): Promise<void> {
	const searchModel = new ChatOpenAI({
		model: requireEnv("SEARCH_MODEL"),
		configuration: {
			apiKey: requireEnv("OPENROUTER_API_KEY"),
			baseURL: "https://openrouter.ai/api/v1",
		},
	});

	const summaryModel = new ChatOpenAI({
		model: requireEnv("SUMMARY_MODEL"),
		configuration: {
			apiKey: requireEnv("OPENROUTER_API_KEY"),
			baseURL: "https://openrouter.ai/api/v1",
		},
	});

	let score: number | null = null;
	let unit: string | null = null;
	let sourceUrl: string | null = null;

	try {
		const modelWithTools = searchModel.bindTools([saveBenchmarkTool]);
		const result = await modelWithTools.invoke(
			`Search for "${modelName}" (model ID: ${modelId}) ${benchmarkName} benchmark score. ` +
				`Find the official or well-known benchmark result and call save_benchmark_result with the result. ` +
				`If no score is found, call save_benchmark_result with score: null.`,
		);

		const toolCall = result.tool_calls?.[0];
		if (toolCall?.args) {
			const rawScore = toolCall.args.score;
			score = typeof rawScore === "number" ? rawScore : null;
			const rawUnit = toolCall.args.unit;
			unit = typeof rawUnit === "string" && rawUnit !== "" ? rawUnit : null;
			const rawUrl = toolCall.args.sourceUrl;
			sourceUrl = typeof rawUrl === "string" && rawUrl !== "" ? rawUrl : null;
		} else {
			// Fallback: use summary model for extraction
			const BenchmarkResultSchema = z.object({
				score: z
					.number()
					.nullable()
					.describe("Numeric score, null if not found"),
				unit: z.string().nullable().describe("Score unit (e.g., '%')"),
				sourceUrl: z.string().nullable().describe("Source URL"),
			});

			const structuredModel = summaryModel.withStructuredOutput(
				BenchmarkResultSchema,
			);
			const fallbackResult = await structuredModel.invoke(
				`What is the ${benchmarkName} benchmark score for the AI model "${modelName}" (ID: ${modelId})? ` +
					`Return the score as a number, the unit (e.g., '%'), and the source URL. ` +
					`If no reliable data is found, return null for all fields.`,
			);

			score =
				typeof fallbackResult.score === "number" ? fallbackResult.score : null;
			unit =
				typeof fallbackResult.unit === "string" && fallbackResult.unit !== ""
					? fallbackResult.unit
					: null;
			sourceUrl =
				typeof fallbackResult.sourceUrl === "string" &&
				fallbackResult.sourceUrl !== ""
					? fallbackResult.sourceUrl
					: null;
		}
		await upsertBenchmark({
			model_id: modelId,
			benchmark_name: benchmarkName,
			score,
			score_unit: unit,
			source_url: sourceUrl,
		});
	} catch (err) {
		console.error(
			`Error searching benchmark ${benchmarkName} for ${modelId}:`,
			err,
		);
	}
}
