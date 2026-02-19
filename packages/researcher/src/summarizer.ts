import { ChatOpenAI } from "@langchain/openai";
import type { Model } from "@moderu/db";
import { updateSummaryJa } from "@moderu/db";
import { z } from "zod";

function requireEnv(name: string): string {
	const value = process.env[name];
	if (!value) throw new Error(`Environment variable ${name} is required`);
	return value;
}

const SummarySchema = z.object({
	summary: z.string().describe("日本語100〜150字の概要"),
});

export async function generateSummary(model: Model): Promise<void> {
	const summaryModel = new ChatOpenAI({
		model: requireEnv("SUMMARY_MODEL"),
		configuration: {
			apiKey: requireEnv("OPENROUTER_API_KEY"),
			baseURL: "https://openrouter.ai/api/v1",
		},
	});

	const structuredModel = summaryModel.withStructuredOutput(SummarySchema);

	const prompt =
		`以下のAIモデルについて、日本語で100〜150字の簡潔な概要を生成してください。\n\n` +
		`モデル名: ${model.name}\n` +
		`モデルID: ${model.id}\n` +
		`説明: ${model.description ?? "不明"}\n` +
		`コンテキスト長: ${model.context_length ?? "不明"}\n` +
		`モダリティ: ${model.modality ?? "不明"}\n` +
		`入力料金: ${model.pricing_prompt ?? "不明"} USD/token\n` +
		`出力料金: ${model.pricing_completion ?? "不明"} USD/token\n\n` +
		`このモデルの特徴、用途、強みを簡潔にまとめてください。`;

	const { summary } = await structuredModel.invoke(prompt);
	await updateSummaryJa(model.id, summary);
	console.log(`Generated summary for ${model.id}`);
}
