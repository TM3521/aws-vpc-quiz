# AWS VPCクイズ

AWSのネットワーキング領域(VPC・Client VPNなど)を学習するための、自分専用クイズサイト。
サーバー不要で動く静的サイトで、GitHub Pagesで公開している。

## 使い方

- トップページでカテゴリを選ぶか「ランダム出題」を押す
- 4択で回答すると、直後に正誤と解説が表示される
- 最後に結果画面(正解数・間違えた問題一覧)が表示される
- 一度でも間違えた問題は、トップページの「復習モード」から再挑戦できる
- 正答率・回答数はブラウザのlocalStorageに保存される(他の端末とは同期されない)

## 問題を追加する方法

`data/` フォルダ内の各カテゴリJSONファイルに、`questions` 配列の要素として追加するだけでよい。コードの修正は不要。

```json
{
  "id": "vpc-011",
  "question": "問題文",
  "choices": ["選択肢1", "選択肢2", "選択肢3", "選択肢4"],
  "answerIndex": 1,
  "explanation": "解説文"
}
```

- `id`: カテゴリ内で一意な文字列
- `answerIndex`: `choices` 配列中の正解のインデックス(0始まり)

新しいカテゴリを追加したい場合は、`data/categories.json` にカテゴリ情報を追加し、対応するJSONファイルを `data/` に作成する。

## ローカルでの動作確認

`fetch` でJSONを読み込むため、`index.html` を直接ブラウザで開くのではなく、簡易サーバーを立てて確認する。

```powershell
python -m http.server 8000
```

ブラウザで `http://localhost:8000` を開く。

## 技術構成

- プレーンHTML / CSS / JavaScript(フレームワークなし)
- 問題データはJSONファイル
- 進捗・正答率はlocalStorageに保存
- GitHub Pagesで公開(静的ホスティング)
