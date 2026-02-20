# moderu

OpenRouter APIで最新のAIモデル情報を自動収集し、ベンチマーク調査・日本語概要生成を行い、GitHub Pages公開可能な静的HTMLを生成するツール。

## デモ

GitHub Pages: https://[your-username].github.io/moderu/

## 機能

- **自動収集**: OpenRouter APIから最新AIモデル情報を毎日取得
- **ベンチマーク調査**: LangChain.js + Web検索対応モデルでSWE-Bench等のスコアを自動収集
- **日本語概要生成**: 各モデルの特徴を日本語100〜150字でまとめ
- **静的HTML生成**: Hono SSGでカード表示・テーブル表示のHTMLを生成、GitHub Pagesで公開

## セットアップ

### 前提条件

- [Bun](https://bun.sh/) v1.0 以上
- リモートPostgreSQL接続先（ローカルインストール不要）

### インストール

```bash
git clone https://github.com/[your-username]/moderu.git
cd moderu
bun install
cp .env.example .env
# .env を編集して各APIキーを設定
```

### DBマイグレーション

```bash
bun run migrate
```

## 使い方

```bash
# OpenRouterから最新モデルを取得してDBに保存
bun run fetch

# ベンチマーク調査・日本語概要生成が必要か判定
bun run check-research

# ベンチマーク調査・日本語概要生成を実行
bun run research

# 静的HTMLを生成 (docs/ に出力)
bun run build

# fetch → research → build を一括実行
bun run all
```

生成されたHTMLは `docs/` ディレクトリに出力されます。ローカルで確認する場合:

```bash
open docs/index.html
open docs/table.html
```

> **注意:** `bun run check-research` は GitHub Actions 用のスキップ判定コマンドです。ローカルでは `bun run research` を直接実行してください。
>
> **コスト注意:** `bun run research` は LLM API を呼び出すため費用が発生します。動作確認目的であれば `bun run fetch` と `bun run build` だけでも基本的な流れを確認できます。

### ローカル動作確認の手順

1. `bun run fetch` 実行後、DBの `models` テーブルにレコードが増えることを確認
2. `bun run build` 実行後、`docs/index.html` が生成・更新されることを確認
3. `open docs/index.html` でカード表示が正しく出ることを確認

## 環境変数

`.env.example` を参照してください。

| 変数名 | 説明 |
|--------|------|
| `DATABASE_URL` | PostgreSQL接続文字列 |
| `OPENROUTER_MANAGEMENT_KEY` | OpenRouterモデル一覧取得用APIキー |
| `OPENROUTER_API_KEY` | OpenRouter LLM呼び出し用APIキー |
| `SEARCH_MODEL` | ベンチマーク検索モデル (Web検索内蔵を推奨: `perplexity/sonar`) |
| `SUMMARY_MODEL` | 日本語概要生成モデル (例: `anthropic/claude-opus-4-6`) |

## GitHub Actions

`.github/workflows/update-models.yml` が毎日 UTC 00:00 に自動実行されます。

### 必要なRepository Secrets / Variables

**Settings → Secrets and variables → Actions** で設定:

**Secrets:**
- `DATABASE_URL` — 外部本番PostgreSQL接続文字列
- `OPENROUTER_MANAGEMENT_KEY` — モデル一覧取得用
- `OPENROUTER_API_KEY` — LLM呼び出し用

**Variables:**
- `SEARCH_MODEL` — ベンチマーク検索モデル
- `SUMMARY_MODEL` — 概要生成モデル

### GitHub Pages設定

リポジトリの **Settings → Pages** で Branch: `main`, Folder: `/docs` に設定してください。Actions が毎日 `docs/` を更新するたびに本番サイトに自動反映されます。

## テスト

```bash
# 全テストを実行
bun test

# パッケージ単体でテスト
bun test packages/db
bun test packages/fetcher
bun test packages/researcher
```

### テスト方針

- **`packages/db`**: `__setClientForTesting()` でモックSQLクライアントを直接注入し、実DBなしでクエリロジックを検証
- **`packages/fetcher`**: `fetchModels(deps)` に依存関数を直接渡すことで `mock.module` 不使用
- **`packages/researcher`**: `shouldRunResearch(now, deps)` に依存関数を直接渡すことで `mock.module` 不使用

## 技術スタック

- **Bun** — ランタイム・パッケージマネージャー・テストランナー
- **PostgreSQL** — モデル情報・ベンチマーク・メタデータの永続化
- **LangChain.js** — Tool Use/構造化出力によるベンチマーク検索・概要生成
- **Hono SSG** — 静的HTML生成
- **Biome** — Linter/Formatter
