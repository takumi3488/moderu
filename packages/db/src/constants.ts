export const BENCHMARK_NAMES = [
	"SWE-Bench Pro",
	"SWE-Bench Verified",
	"SWE-bench Multilingual",
	"Terminal-Bench 2.0",
	"BrowseComp",
	"MMMLU Pro",
	"CyberGym",
	"OSWorld-Verified",
] as const;

export type BenchmarkName = (typeof BENCHMARK_NAMES)[number];
