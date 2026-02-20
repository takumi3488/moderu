import {
	closeClient,
	getMissingBenchmarksForModel,
	getModelById,
	getModelsWithMissingBenchmarks,
	getModelsWithNullSummary,
	setMetadata,
} from "@moderu/db";
import { searchBenchmark } from "./benchmarks";
import { generateSummary } from "./summarizer";

export async function runResearch(): Promise<void> {
	console.log("Starting research...");

	const modelsWithMissingBenchmarks = await getModelsWithMissingBenchmarks();
	console.log(
		`Found ${modelsWithMissingBenchmarks.length} models with missing benchmarks`,
	);

	for (const modelId of modelsWithMissingBenchmarks) {
		const model = await getModelById(modelId);
		if (!model) continue;

		const missingBenchmarks = await getMissingBenchmarksForModel(modelId);
		console.log(
			`Researching ${missingBenchmarks.length} benchmarks for ${modelId}`,
		);

		for (const benchmarkName of missingBenchmarks) {
			console.log(`  Searching: ${benchmarkName}`);
			await searchBenchmark(modelId, model.name, benchmarkName);
			await new Promise((resolve) => setTimeout(resolve, 1000));
		}
	}

	const modelsNeedingSummary = await getModelsWithNullSummary();
	console.log(`Found ${modelsNeedingSummary.length} models needing summary`);

	for (const model of modelsNeedingSummary) {
		console.log(`Generating summary for ${model.id}`);
		await generateSummary(model);
		await new Promise((resolve) => setTimeout(resolve, 500));
	}

	await setMetadata("last_researched_at", new Date().toISOString());
	console.log("Research completed successfully");
}

if (import.meta.main) {
	runResearch()
		.then(() => closeClient())
		.catch(async (err) => {
			console.error("Research failed:", err);
			await closeClient();
			process.exit(1);
		});
}
