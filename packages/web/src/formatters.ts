export function formatDate(ts: number): string {
	return new Date(ts * 1000).toLocaleDateString("ja-JP", {
		year: "numeric",
		month: "short",
		day: "numeric",
	});
}

export function formatPrice(price: number | null): string {
	if (price === null) return "–";
	if (price === 0) return "無料";
	const perMillion = price * 1_000_000;
	return `$${perMillion.toFixed(2)}/Mトークン`;
}

export function formatContext(ctx: number | null): string {
	if (ctx === null) return "–";
	if (ctx >= 1_000_000) return `${(ctx / 1_000_000).toFixed(1)}M`;
	if (ctx >= 1_000) return `${(ctx / 1_000).toFixed(0)}K`;
	return ctx.toString();
}
