import { getClient } from "../client";

export async function getMetadata(key: string): Promise<string | null> {
	const sql = getClient();
	const rows = await sql<{ value: string }[]>`
		SELECT value FROM metadata WHERE key = ${key}
	`;
	return rows[0]?.value ?? null;
}

export async function setMetadata(key: string, value: string): Promise<void> {
	const sql = getClient();
	await sql`
		INSERT INTO metadata (key, value, updated_at)
		VALUES (${key}, ${value}, NOW())
		ON CONFLICT (key) DO UPDATE SET
			value = EXCLUDED.value,
			updated_at = NOW()
	`;
}
