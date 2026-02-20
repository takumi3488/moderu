import postgres from "postgres";

function requireEnv(name: string): string {
	const value = process.env[name];
	if (!value) throw new Error(`Environment variable ${name} is required`);
	return value;
}

let _sql: postgres.Sql | null = null;

export function getClient(): postgres.Sql {
	if (!_sql) {
		_sql = postgres(requireEnv("DATABASE_URL"));
	}
	return _sql;
}

export async function closeClient(): Promise<void> {
	if (_sql) {
		await _sql.end();
		_sql = null;
	}
}

/**
 * テスト専用: sqlクライアントを直接注入してシングルトンを上書きする
 */
export async function __setClientForTesting(sql: postgres.Sql): Promise<void> {
	if (_sql) {
		await _sql.end();
	}
	_sql = sql;
}
