import { afterEach, beforeEach, describe, expect, it, mock } from "bun:test";

// 各 postgres() 呼び出しごとに新しい接続オブジェクトを生成するためのリスト
const createdConnections: Array<{ end: ReturnType<typeof mock> }> = [];

const mockEnd = mock(async () => {});

mock.module("postgres", () => ({
	default: (..._args: unknown[]) => {
		// postgres() が呼ばれるたびに新しいオブジェクトを作成
		const conn = Object.assign(
			mock(async (..._a: unknown[]) => []),
			{
				end: mockEnd,
			},
		);
		createdConnections.push(conn);
		return conn;
	},
}));

describe("getClient / closeClient", () => {
	beforeEach(async () => {
		createdConnections.length = 0;
		// シングルトンをリセット (closeClient後にmockClearして呼び出し数をリセット)
		const { closeClient } = await import("../client");
		await closeClient();
		mockEnd.mockClear();
	});

	afterEach(() => {
		delete process.env.DATABASE_URL;
	});

	it("throws when DATABASE_URL is not set", async () => {
		delete process.env.DATABASE_URL;
		const { getClient } = await import("../client");
		expect(() => getClient()).toThrow("DATABASE_URL");
	});

	it("returns a postgres client when DATABASE_URL is set", async () => {
		process.env.DATABASE_URL = "postgres://localhost/test";
		const { getClient } = await import("../client");
		const client = getClient();
		expect(client).toBeDefined();
		expect(createdConnections).toHaveLength(1);
	});

	it("returns the same instance on repeated calls (singleton)", async () => {
		process.env.DATABASE_URL = "postgres://localhost/test";
		const { getClient } = await import("../client");

		const client1 = getClient(); // 初回: 新しい接続を作成
		const client2 = getClient(); // キャッシュを返す
		const client3 = getClient(); // キャッシュを返す

		// 同じインスタンスであることを確認
		expect(client1).toBe(client2);
		expect(client2).toBe(client3);
		// postgres() は1回だけ呼ばれるべき
		expect(createdConnections).toHaveLength(1);
	});

	it("closeClient resets the singleton so next getClient() creates a new connection", async () => {
		process.env.DATABASE_URL = "postgres://localhost/test";
		const { getClient, closeClient } = await import("../client");

		const client1 = getClient(); // 1回目: 新しい接続
		expect(createdConnections).toHaveLength(1);

		await closeClient(); // シングルトンをリセット、end()を呼ぶ
		expect(mockEnd.mock.calls.length).toBe(1);

		const client2 = getClient(); // 2回目: 新しい接続
		expect(createdConnections).toHaveLength(2);
		expect(client2).not.toBe(client1); // 別のインスタンス
	});

	it("closeClient is a no-op when no client is open", async () => {
		const { closeClient } = await import("../client");
		// 接続がない状態で呼んでもエラーにならない
		await expect(closeClient()).resolves.toBeUndefined();
		expect(mockEnd.mock.calls.length).toBe(0);
	});
});
