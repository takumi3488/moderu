import type { Benchmark, BenchmarkName, Model } from "@moderu/db";
import { BENCHMARK_NAMES, getBenchmarksByModelId, getModels } from "@moderu/db";
import { Hono } from "hono";
import { formatContext, formatDate, formatPrice } from "./formatters";

type BenchmarkMap = Record<string, Benchmark | undefined>;

function BenchmarkBadge({
	name,
	benchmark,
}: {
	name: string;
	benchmark: Benchmark | undefined;
}) {
	const shortName = name
		.replace("SWE-Bench ", "SWE-")
		.replace("SWE-bench ", "SWE-")
		.replace("Terminal-Bench ", "TB-")
		.replace(" Pro", "-Pro")
		.replace(" Verified", "-V")
		.replace(" Multilingual", "-ML");

	if (!benchmark || benchmark.score === null) {
		return (
			<span
				style={{
					display: "inline-block",
					padding: "2px 8px",
					borderRadius: "4px",
					fontSize: "11px",
					background: "#1e293b",
					color: "#64748b",
					border: "1px solid #334155",
				}}
			>
				{shortName}: –
			</span>
		);
	}

	const score = Number(benchmark.score);
	const unit = benchmark.score_unit ?? "%";
	const badge = (
		<span
			style={{
				display: "inline-block",
				padding: "2px 8px",
				borderRadius: "4px",
				fontSize: "11px",
				background: "#312e81",
				color: "#a5b4fc",
				border: "1px solid #4338ca",
			}}
		>
			{shortName}: {score.toFixed(1)}
			{unit}
		</span>
	);
	return benchmark.source_url ? (
		<a
			href={benchmark.source_url}
			target="_blank"
			rel="noopener noreferrer"
			style={{ textDecoration: "none" }}
		>
			{badge}
		</a>
	) : (
		badge
	);
}

function ModelCard({
	model,
	benchmarks,
}: {
	model: Model;
	benchmarks: BenchmarkMap;
}) {
	return (
		<div
			style={{
				background: "#1e293b",
				border: "1px solid #334155",
				borderRadius: "12px",
				padding: "20px",
				marginBottom: "16px",
			}}
		>
			<div
				style={{
					display: "flex",
					justifyContent: "space-between",
					alignItems: "flex-start",
					marginBottom: "8px",
				}}
			>
				<div>
					<h2
						style={{
							margin: "0 0 4px 0",
							fontSize: "18px",
							fontWeight: "600",
							color: "#f1f5f9",
						}}
					>
						{model.name}
					</h2>
					<div
						style={{
							fontSize: "12px",
							color: "#64748b",
							fontFamily: "monospace",
						}}
					>
						{model.id}
					</div>
				</div>
				<div style={{ fontSize: "12px", color: "#475569", textAlign: "right" }}>
					{formatDate(model.created)}
				</div>
			</div>

			{model.summary_ja && (
				<p
					style={{
						margin: "8px 0",
						fontSize: "14px",
						color: "#94a3b8",
						lineHeight: "1.6",
					}}
				>
					{model.summary_ja}
				</p>
			)}

			<div
				style={{
					display: "flex",
					gap: "16px",
					margin: "12px 0",
					fontSize: "13px",
					color: "#64748b",
				}}
			>
				<span>入力: {formatPrice(model.pricing_prompt)}</span>
				<span>出力: {formatPrice(model.pricing_completion)}</span>
				<span>CTX: {formatContext(model.context_length)}</span>
			</div>

			<div style={{ display: "flex", flexWrap: "wrap", gap: "4px" }}>
				{BENCHMARK_NAMES.map((name) => (
					<BenchmarkBadge key={name} name={name} benchmark={benchmarks[name]} />
				))}
			</div>
		</div>
	);
}

const styles = `
  * { box-sizing: border-box; }
  body {
    margin: 0;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
    background: #0f172a;
    color: #f1f5f9;
  }
  a { color: #a78bfa; text-decoration: none; }
  a:hover { text-decoration: underline; }
  .container { max-width: 900px; margin: 0 auto; padding: 24px 16px; }
  .header { text-align: center; margin-bottom: 32px; }
  .header h1 { font-size: 32px; font-weight: 700; color: #f1f5f9; margin: 0 0 8px 0; }
  .header p { color: #64748b; margin: 0; }
  .nav { display: flex; gap: 16px; justify-content: center; margin-bottom: 32px; }
  .nav a {
    padding: 8px 20px;
    border-radius: 8px;
    background: #1e293b;
    border: 1px solid #334155;
    color: #94a3b8;
    font-size: 14px;
  }
  .nav a.active {
    background: #312e81;
    border-color: #4338ca;
    color: #a5b4fc;
  }
`;

const app = new Hono();

app.get("/", async (c) => {
	const models = await getModels();
	const modelBenchmarks: Array<{ model: Model; benchmarks: BenchmarkMap }> = [];

	for (const model of models) {
		const benchmarkList = await getBenchmarksByModelId(model.id);
		const benchmarkMap: BenchmarkMap = {};
		for (const b of benchmarkList) {
			benchmarkMap[b.benchmark_name] = b;
		}
		modelBenchmarks.push({ model, benchmarks: benchmarkMap });
	}

	return c.html(
		<html lang="ja">
			<head>
				<meta charset="UTF-8" />
				<meta name="viewport" content="width=device-width, initial-scale=1.0" />
				<title>moderu - AI Model Directory</title>
				<style>{styles}</style>
			</head>
			<body>
				<div class="container">
					<div class="header">
						<h1>moderu</h1>
						<p>OpenRouterの最新AIモデルカタログ</p>
					</div>
					<nav class="nav">
						<a href="/" class="active">
							カード表示
						</a>
						<a href="/table">テーブル表示</a>
					</nav>
					{modelBenchmarks.map(({ model, benchmarks }) => (
						<ModelCard key={model.id} model={model} benchmarks={benchmarks} />
					))}
					{models.length === 0 && (
						<div
							style={{
								textAlign: "center",
								color: "#64748b",
								padding: "48px",
							}}
						>
							モデルデータがありません。bun run fetch を実行してください。
						</div>
					)}
				</div>
			</body>
		</html>,
	);
});

app.get("/table", async (c) => {
	const models = await getModels();
	const modelBenchmarks: Array<{ model: Model; benchmarks: BenchmarkMap }> = [];

	for (const model of models) {
		const benchmarkList = await getBenchmarksByModelId(model.id);
		const benchmarkMap: BenchmarkMap = {};
		for (const b of benchmarkList) {
			benchmarkMap[b.benchmark_name] = b;
		}
		modelBenchmarks.push({ model, benchmarks: benchmarkMap });
	}

	const tableStyles = `
    ${styles}
    table {
      width: 100%;
      border-collapse: collapse;
      font-size: 13px;
    }
    th, td {
      padding: 10px 12px;
      text-align: left;
      border-bottom: 1px solid #1e293b;
      white-space: nowrap;
    }
    th {
      background: #1e293b;
      color: #94a3b8;
      font-weight: 600;
      cursor: pointer;
      user-select: none;
      position: sticky;
      top: 0;
    }
    th:hover { color: #f1f5f9; }
    th::after { content: ' ↕'; color: #475569; }
    th.asc::after { content: ' ↑'; color: #a78bfa; }
    th.desc::after { content: ' ↓'; color: #a78bfa; }
    tr:hover td { background: #1e293b; }
    td { color: #94a3b8; }
    td.model-name { color: #f1f5f9; font-weight: 500; max-width: 200px; overflow: hidden; text-overflow: ellipsis; }
    .score { color: #a5b4fc; }
    .no-score { color: #475569; }
    .table-wrapper { overflow-x: auto; }
  `;

	const sortScript = `
    document.addEventListener('DOMContentLoaded', () => {
      const table = document.querySelector('table');
      const headers = table.querySelectorAll('th[data-col]');
      let sortCol = null;
      let sortDir = 1;

      headers.forEach(th => {
        th.addEventListener('click', () => {
          const col = parseInt(th.dataset.col);
          if (sortCol === col) {
            sortDir *= -1;
          } else {
            sortCol = col;
            sortDir = 1;
          }
          headers.forEach(h => h.classList.remove('asc', 'desc'));
          th.classList.add(sortDir === 1 ? 'asc' : 'desc');

          const tbody = table.querySelector('tbody');
          const rows = Array.from(tbody.querySelectorAll('tr'));
          rows.sort((a, b) => {
            const aVal = a.cells[col].dataset.val || a.cells[col].textContent;
            const bVal = b.cells[col].dataset.val || b.cells[col].textContent;
            const aNum = parseFloat(aVal);
            const bNum = parseFloat(bVal);
            if (!isNaN(aNum) && !isNaN(bNum)) {
              return (aNum - bNum) * sortDir;
            }
            return aVal.localeCompare(bVal, 'ja') * sortDir;
          });
          rows.forEach(r => tbody.appendChild(r));
        });
      });
    });
  `;

	const shortNames: Record<BenchmarkName, string> = {
		"SWE-Bench Pro": "SWE-Pro",
		"SWE-Bench Verified": "SWE-V",
		"SWE-Bench Multilingual": "SWE-ML",
		"Terminal-Bench 2.0": "TB-2.0",
		BrowseComp: "Browse",
		"MMMLU Pro": "MMMLU",
		CyberGym: "Cyber",
		"OSWorld-Verified": "OSW",
	};

	return c.html(
		<html lang="ja">
			<head>
				<meta charset="UTF-8" />
				<meta name="viewport" content="width=device-width, initial-scale=1.0" />
				<title>moderu - テーブル表示</title>
				<style>{tableStyles}</style>
			</head>
			<body>
				<div class="container" style={{ maxWidth: "100%", padding: "24px" }}>
					<div class="header">
						<h1>moderu</h1>
						<p>OpenRouterの最新AIモデルカタログ</p>
					</div>
					<nav class="nav">
						<a href="/">カード表示</a>
						<a href="/table" class="active">
							テーブル表示
						</a>
					</nav>
					<div class="table-wrapper">
						<table>
							<thead>
								<tr>
									<th data-col="0">モデル名</th>
									<th data-col="1">入力料金</th>
									<th data-col="2">出力料金</th>
									<th data-col="3">CTX</th>
									{BENCHMARK_NAMES.map((name, i) => (
										<th key={name} data-col={i + 4}>
											{shortNames[name]}
										</th>
									))}
								</tr>
							</thead>
							<tbody>
								{modelBenchmarks.map(({ model, benchmarks }) => (
									<tr key={model.id}>
										<td class="model-name" title={model.id}>
											{model.name}
										</td>
										<td data-val={model.pricing_prompt ?? ""}>
											{formatPrice(model.pricing_prompt)}
										</td>
										<td data-val={model.pricing_completion ?? ""}>
											{formatPrice(model.pricing_completion)}
										</td>
										<td data-val={model.context_length ?? ""}>
											{formatContext(model.context_length)}
										</td>
										{BENCHMARK_NAMES.map((name) => {
											const b = benchmarks[name];
											const score = b?.score != null ? Number(b.score) : null;
											return (
												<td
													key={name}
													data-val={score ?? ""}
													class={score !== null ? "score" : "no-score"}
												>
													{score !== null ? (
														b?.source_url ? (
															<a
																href={b.source_url}
																target="_blank"
																rel="noopener noreferrer"
															>
																{score.toFixed(1)}
																{b?.score_unit ?? "%"}
															</a>
														) : (
															`${score.toFixed(1)}${b?.score_unit ?? "%"}`
														)
													) : (
														"–"
													)}
												</td>
											);
										})}
									</tr>
								))}
							</tbody>
						</table>
					</div>
					{models.length === 0 && (
						<div
							style={{
								textAlign: "center",
								color: "#64748b",
								padding: "48px",
							}}
						>
							モデルデータがありません。bun run fetch を実行してください。
						</div>
					)}
				</div>
				<script>{sortScript}</script>
			</body>
		</html>,
	);
});

export default app;
