# Virtual Location Camera

**Google Mapsで実在の場所を指定し、利用許諾のある現地写真と自分の人物・商品写真を合成するバーチャルカメラ。**

[Webデモ（地図・2D画像合成）](https://virtual-location-camera.vercel.app)

## 動作方式（2026年11月）

このアプリは2つのモードで動作します。

| 機能 | Webデモ（Vercel） | ローカルAI（GPU搭載PC） |
| --- | --- | --- |
| WGS84座標・3D建物・カメラ移動 | 対応 | 対応 |
| Google Maps公式地点URLの座標取り込み | 対応 | 対応 |
| Google Maps/Street Viewの公式リンク | 対応 | 対応 |
| 利用許諾のある現地写真を撮影背景にする | 対応 | 対応 |
| Wikimedia Commonsの位置付きCC0/PD写真の検索 | 対応（ネット接続時） | 対応（ネット接続時） |
| **Panoramaxの現地写真・方位・撮影日時（APIキー不要）** | 対応（Node/Vercel） | Python版では未対応 |
| Mapillaryの撮影位置・方向つき実景探索 | トークン設定時に対応 | 現時点では非対応 |
| 現地写真＋人物の合成（地図通信不要） | 対応 | 対応 |
| 360°実写カメラ（視線回転・画角・ドラッグ） | 対応 | 対応 |
| 複数写真の3D点群・自由カメラ・世界固定の人物 | PLY読み込み・撮影対応 | PLY読み込み・撮影対応 |
| MapAnythingの画像→3D復元推論 | 外部ローカルCUDA実行 | 別途CUDA環境が必要 |
| Panoramax撮影シーケンスの前後画像に移動 | 対応 | Python単独版は未対応 |
| 明るさ・暖色補正・接地影・写真トリミング | 対応 | 対応 |
| 手動ブラシ・深度PNGによる前景遮蔽 | 対応 | 対応 |
| Depth Anything V2 Smallによるローカル深度推定 | 非対応 | 対応（実機GPU未検証） |
| 人物/商品画像アップロード・配置 | 対応 | 対応 |
| PNG 1600×900 合成撮影 | 対応 | 対応 |
| シーンJSON保存/読込 | 対応 | 対応 |
| Hugging Faceモデルで写真風生成 | **非対応** | **対応** |
| OpenAI/HF推論APIキー | 不要 | 不要 |

**公開Web版から有料画像生成APIへの依存を削除しました。** ローカルAI版は Hugging Face Hub から公開モデルをダウンロードし、CUDA GPUまたはApple Silicon MPS上のDiffusersで推論します。Hugging Faceのサーバー推論、ZeroGPU、OpenAI APIは呼びません。初回ダウンロードはインターネット接続が必要です。その後は既に取得した重みを再利用します。

選定モデル：
- [stable-diffusion-v1-5/stable-diffusion-v1-5](https://huggingface.co/stable-diffusion-v1-5/stable-diffusion-v1-5)
- ライセンス：**CreativeML OpenRAIL-M**（ソースコードのMITライセンスとは別。禁止用途や再配布条件を確認してください）
- 手法：Stable Diffusion Image-to-Image（入力の地図背景から夜の都市の質感を補完）＋**元の被写体画像を画素レベルで再合成**
- 出力：768×432 WebP。実写のような生成を試すためのMVP設定で、現地の事実を保証するものではありません。

**これはゼロから学習したAIワールドモデルではありません。** 位置・地形・建物・カメラ構図は地理空間エンジン、写真風の画素生成は公開Diffusersモデル、人物・商品の保持は2Dアルファ合成が担当します。影、遮蔽、実際の夜景、建物の外観は厳密には再現されません。

## 実景を位置・方向で確認する（Scene Grounding）

撮影地点を指定したら「**現地の実景画像を探す**」を押します。単なる地図の3Dモデルではなく、**観測済みの写真に撮影位置・方向・時刻を紐付けます**。これは現地の実景を理解するための第一段階であり、AIが世界を完全に復元するものではありません。

### Panoramax（APIキー不要・現実の街路画像）

**初期状態で利用できるのがPanoramaxの公開・分散型STAC画像カタログです。** Mapillaryのトークンが未設定、または近傍画像がない場合、Panoramaxを検索し、見つからなければWikimedia Commonsへフォールバックします。

- [Panoramax API](https://docs.panoramax.fr/backend/api/api/)へ緯度経度と撮影方位を送り、最大200m範囲の実際の観測写真を検索。方位・撮影日・原作者・出典・画像ライセンスを比較。
- 撮影者や視点の高さ・レンズ・夜景は必ずしも一致しません。画像の存在はその座標に正確な3Dシーンがあることを意味しません。
- カタログはライセンスが混在するため、Etalab Open Licence 2.0またはCC BY-SA 4.0と画像固有の利用条件が確認できる候補のみ表示し、それ以外は除外。
- Etalabは原作者・出典・更新日等の帰属表示が必要です。CC BY-SAは帰属表示・改変明示・ShareAlike条件に従う必要があります。
- 画像を選択すると、サーバーでUUIDとライセンスを再確認し、許可済み配信先から画像データを取得。第三者URLを任意に取得するオープンプロキシではありません。
- ブラウザでの撮影は通常の合成PNG（1600×900）。元画像の出典を撮影条件JSONと画像に示します。
- GitHub Actions上でパリ付近の実際のPanoramax画像とJPEGデータを取得済み。世界のすべての場所に画像があるわけではありません。

Panoramaxは学習型ワールドモデルではありません。**実景を場所・方向と紐づける情報基盤**です。多視点の完全な3D再構築や深度遮蔽は別途必要です。
### Mapillary（オプション・街路画像API）

[Mapillary](https://www.mapillary.com/)のAPI v4には撮影座標、計算済み方位角、撮影時刻、360°カメラ種別などがあります。位置を中心に25–200 mの範囲で画像を検索します。ブラウザ画面には候補写真ごとの「地点からの距離」「カメラ方向の差」「撮影日」「投稿者」「オリジナル画像へのリンク」を表示します。

**設定手順：**
1. Mapillary開発者コンソール（[Mapillary developer](https://www.mapillary.com/developer)）で自分のAPIトークンを取得する。公開リポジトリへ貼らない。
2. Vercel本番で使う場合、VercelのプロジェクトEnvironment Variablesに `MAPILLARY_ACCESS_TOKEN` を登録して再デプロイする。ローカルNodeサーバーの場合、`.env`へ同名で設定する。
3. もう一度「現地の実景画像を探す」。未設定のままでも、PanoramaxやWikimediaの候補を表示できます。

**モデルや有料画像生成APIのトークンではありません。** Mapillaryの画像探索用のキーであり、ブラウザへ露出しません。サーバーはAPIのクエリ範囲・上限を制限し、サムネイルは同一オリジンの画像プロキシから取得します。公開サービスとして大量アクセスを許す場合は、共有レート制限・クォータ監視・配信コストの管理が別途必要です。

Mapillaryの街路画像は **CC BY-SA** で提供されています。改変・再配布には原作者、原画像URL、ライセンス、改変の明示とShareAlike条件に注意が必要です。使用前に「写真の権利を確認」と「CC BY-SAの改変・共有条件を確認」の**両方**への同意を要求します。生成PNGと撮影条件JSONには元画像への帰属表示を付けますが、公開する作品の最終的なライセンス適合性は利用者が確認してください。第三者の人物や商品画像との権利関係も別途検討してください。

**重要な制限：** 指定座標から50 m以内、方位差35°以内でも、それは**位置・方向が近い観測画像**というだけで、要求された仮想カメラと写真の視点や道路・看板が厳密に一致したことを意味しません。別の高さ・レンズ・季節・日時の画像が混ざる場合があります。

### Wikimedia Commons（APIキー不要）

MapillaryとPanoramaxの両方で利用可能な画像が見つからない場合は、Wikimedia Commonsの位置情報付きCC0／パブリックドメイン画像を探します。画像自体の方位角は取得できない場合が多く、**方位の一致は不明**と表示します。撮影者・ライセンスを画像ページで必ず確認してください。両ソースに現地情報がない場合は「データ不足」と表示し、存在しない景色を事実として生成しません。

**ローカルHugging Face実行版（Pythonサーバー）**は現段階でMapillary・Panoramaxの画像プロキシを備えていないため、Wikimediaの公開画像やユーザーが提供する写真で動作します。

### 見え方の限界

この機能は、地理情報（座標）、写真測量/コンピュータビジョン（撮影方向・日時）、画像合成の橋渡しです。**複数画像からの3D復元、深度推定、物体遮蔽、ワールドモデルによる未観測角度の生成はまだ実装していません。** 地図と合成写真の出力成功を、実景の厳密な再現成功とは扱いません。

## 複数の現地写真から3D世界を復元する（MapAnything）

**今回実装した3Dワールドモデル経路です。** 緯度経度を指定して街路画像を集め、オープンウェイトのMapAnything（Apache 2.0版）で重複写真の3D点群と推定カメラ姿勢を生成し、ブラウザで3Dカメラを実際に動かします。写真がない空間は未観測のまま表示します。**街全体をGoogle Street Viewと同等の忠実度で再構築したものではありません。**

### 1. 準備するもの

- Node.js 22（点群のWebGLビューア、無料Panoramax収集CLI）。最新のWeb公開版は3D PLYの閲覧・合成・撮影まで対応し、Vercel上でのGPU復元は行いません。
- NVIDIA CUDA GPUを備えたPC（画像からの本格3D再構築）。GPUを持たない場合は既に生成されたPLYをインポートするか、架空の3Dデモで操作できます。CPU実験には`--allow-cpu`がありますが非常に時間がかかる場合があります。
- Python 3.12、PyTorch（GPUに合うCUDAビルド）、numpy、Pillow。Metaの[MapAnything公式リポジトリ](https://github.com/facebookresearch/map-anything)をインストールします。
- **モデル指定は `facebook/map-anything-apache` に固定**。通常モデル`facebook/map-anything`はCC BY-NC 4.0であるため、デフォルトとして使用しません。
- 同じ街路を数メートルずつ移動して撮った重複する2〜12枚の画像。元写真の各ライセンス・人物写り込み・商用利用条件を確認してください。

### 2. 実際の街路写真を集める（APIキー不要）

```bash
node world/collect_street_images.mjs \
  --lat 48.859870109 --lon 2.29472254 \
  --radius 150 --count 6 --output ./data/paris \
  --accept-image-rights
```

公開PanoramaxのSTAC APIと**実際の撮影シーケンスの前後リンク**を使用し、Etalab 2.0等のライセンスが確認できた観測写真のみダウンロードします。`data/paris/sources.json`に撮影者・写真ID・ライセンス・元画像へのリンクを記録します。必要な写真が2枚未満なら、架空の画像で補完せずエラーで終了します。

CC BY-SA 4.0写真も使用する場合はライセンス条件を理解した上で`--accept-sharealike`を追加してください。生成する3D派生データや作品の配布条件については原ライセンスに従います。複数の画像が別地点・別方向に向いていて十分に重なっていない場合、3D復元の品質は低下します。

### 3. ローカルで3D復元（最初の実行では重みを取得）

```bash
python3.12 -m venv .venv-world
source .venv-world/bin/activate
git clone https://github.com/facebookresearch/map-anything.git external/map-anything
pip install -e external/map-anything
python world/reconstruct_world.py \
  --images data/paris --output data/paris-world.ply \
  --lat 48.859870109 --lon 2.29472254 \
  --accept-image-rights
```

CUDA対応PyTorchのセットアップはGPU/ドライバ環境によって異なるため[PyTorch公式案内](https://pytorch.org/get-started/locally/)を利用してください。モデルの重みは初回にHugging Faceから取得します。**GPU実モデルの実行時間・出力品質はこの開発環境で未検証です**。推定カメラは最初の画像を基準に正規化し、出力はバイナリPLY（xyz float32、RGB uint8、15バイト／点、上限15MB）です。地理座標は使用者が設定したラベルであり、実測GNSSや基準点に3D点群を自動整合したわけではありません。

### 4. 3D世界内で自由に撮影

```bash
npm run dev
```

`http://localhost:8000` または公開Web版を開き、「3D世界を復元」→利用権チェック→生成した`paris-world.ply`をアップロードします。画面の**復元3D**を選び、マウスドラッグで向きを変え、W/Sで前後、A/Dで左右、Q/Eで上下に移動します。人物はブラウザ内で切り抜き、3D人物の左右・高さ・奥行き・身長を調整できます。人物は**世界座標に固定した2Dビルボード**で、移動すると画角に応じてサイズと位置が変化し、点群との前後関係はWebGL深度テストで判定します。

「写真を保存」で1600×900の合成PNGに変換します。「シーンJSON」を出力すると3Dカメラ・人物座標と出典ラベルを保存しますが、PLY本体は含まれません。ユーザーの点群はブラウザ内で読み込み、Vercelへアップロードしません。

**3Dデモは架空の点群**です。実在する街並みの再現例ではありません。実際の街路画像がない場所は正しく再現できないため、観測データ不足を表示する方針です。

### 5. 3D点群・撮影者・GPS推定誤差を照合する

MapAnythingが生成する **PLYと同名のJSON** には、PLYのSHA-256、ファイルサイズ、点の数、原画像（最大12枚）、ライセンス、ユーザーが付けたGPS基準点、および写真の位置情報から推定した2D位置合わせの残差RMSEが含まれます。写真の並びとGPSが一致しない場合、位置合わせは中止して理由を記録します。

アプリの「3D復元の出典・GPS誤差データを読み込む」からJSONを指定すると、**現に読み込んだPLYのSHA-256がJSONと一致する場合だけ**出典を受け付けます。SHA-256一致が確認できても、元画像の撮影者情報・権利・GPS精度の第三者保証はありません。表示されるRMSEは、カメラ予測軌跡とローカル平面GPS基準との差を示す**推定残差**であり、真の位置精度ではありません。高さ・地表面・世界方位は測量済みではありません。

この照合情報は撮影条件JSONにも含まれます。元画像自体やPLYのバイト列は含まないため、再読み込みには元ファイルが必要です。
### 現時点の制約と検証

本機能はGIS（位置・出典）、写真測量／コンピュータビジョン（カメラ姿勢・点群）、コンピュータグラフィックス（3Dレイ投影と深度テスト）の連結です。MapAnythingの出力は**点群**であり、忠実なテクスチャ付きメッシュやGaussian Splattingではありません。点が存在しない部分には穴が残ります。別の写真が同じ建物を写しているか、MapAnythingの位置・奥行きが正しいかを自動で検証する測量工程は未実装です。人物の全周3Dモデルも未実装です。GPS地理的位置と点群の尺度・回転を校正していないため、モデル座標と実際の緯度経度を同一視しないでください。

## 現実の場所で撮影する手順

Google Mapsは撮影場所を調べるために使用します。**地図・ストリートビュー画像を無断で保存・抽出して生成AIに利用する機能はありません。**

1. 画面の「Google Mapsで場所を確認」または「Street Viewを確認」を押して、公式Google Mapsを別タブで開く。
2. Google MapsのURLに数値座標が含まれる場合、アプリへ貼り付け「URLから座標を取り込む」。短縮URLと地名だけのURLは解析しません。URL中の @緯度,経度 は地図の表示中心であり、厳密な写真撮影位置ではありません。
3. 現地で撮影された**使用許諾のある画像**を準備する（自分の撮影物、または合成・公開・商用利用に適したライセンスの素材）。「写真の使用権を確認」にチェックしてアップロード。必要な撮影者名・ライセンスをクレジット欄に入力。
4. 画面が「現地写真」に切り替わり、背景に現地写真が表示される。人物・商品画像を上から重ね、位置・サイズを調整。
5. 「写真を保存」で地理座標とは別に、実際の写真のピクセルと自分の被写体を合成したPNGを保存する。**地図がロードできなくてもこの操作は可能です。**

現地写真はローカルのブラウザメモリだけで処理され、公開Vercelサーバーへアップロードされません。アプリは写真が指定の位置で撮られたかを自動検証しません。人物を自由な3Dアングルで回す、背景建物による遮蔽を自動推定する、同じ位置の別アングルを完全生成する機能は未実装です。

Google Mapsの公式 Maps URLs はAPIキーなしで使えますが、Google Mapsコンテンツのスクレイピング・無断の派生利用・AI学習にはGoogle Maps Platformの利用規約による制約があります。

## 位置付きの公開写真を検索（任意）

地点の緯度経度を指定後、「指定地点の近くの公開写真を探す」から[Wikimedia Commons](https://commons.wikimedia.org/)のGeoSearch APIで半径1kmのファイルを検索できます。APIキーは不要です。

- **CC0 1.0またはPublic domainとメタデータに表示される写真だけ**を自動取り込みの候補にします。CC BY-SA等の帰属・継承条件がある画像は自動取り込み対象にしません。
- 画像のファイル説明ページを別タブで開いて、撮影者・ライセンス・内容・人物等の権利関係を確認してください。メタデータが正しいことを保証できないため、利用権の確認チェックが必要です。
- 写真の地理タグは**カメラ方向・撮影時刻・同じ住所の別建物を保証しません**。実際の現地視点かどうか、利用者が確認してください。
- サービス側のCORS制約やライセンス表示によっては自動取り込みできません。その場合はファイルページを確認して、許諾された画像を手動でアップロードしてください。
- 検索結果の写真URLはWikimedia Commons APIに基づいています。Google Mapsのスクリーンショットや画像の抽出・保存は一切していません。

Wikimediaの検索APIと各画像のライセンスは別です。[Commonsの位置検索](https://commons.wikimedia.org/wiki/Commons:Search_by_location)と[Wikimediaのライセンス説明](https://attribution.wikimedia.org/attribution-signals/license.html)を参照してください。

## 実際の360°写真からカメラ視点を変更する

**Google Maps画像は抽出せず**、撮影位置に紐づくPanoramax／Mapillaryの全天球写真、またはユーザー自身が使用権を持つ2:1全天球画像を使います。

- **360°回転**：PanoramaxではSTACの全天球メタデータ（`pers:projection`、`pers:interior_orientation.field_of_view`、`Xmp.GPano.ProjectionType`）を確認し、実際の写真が2:1比率の場合だけ360°カメラを使います。本人提供の2:1画像では、ユーザーが全天球だと確認してから有効化してください。
- **カメラ**：ブラウザのWebGL1レイ投影で視線の左右360°、上下±65°、水平画角35～110°を制御します。ドラッグで視線を回転できます。撮影地点は固定で、Yaw=0°は**画像の中央**に向く相対角度です。実世界の真北向きは自動では校正しません。
- **別の観測位置へ**：Panoramax STACで前後の撮影済み写真が記録されていれば「前の実写地点」「次の実写地点」へ切り替えます。前後の実際の画像・座標・権利をそれぞれ検証します。写真が存在しない空間を補間・生成するものではありません。
- **写真を保存**：プレビューと1600×900の合成PNGで同じ球面投影を使用し、人物・商品の配置と簡易照明・遮蔽を組み合わせます。角度を変えた場合、前の画角用の深度マスクは解除します。
- **保存する情報**：シーンJSONの`background.panorama`にYaw・Pitch・画角・固定視点の情報を保存します。写真ピクセルは含まれないため再度読み込みが必要です。

### 未解決の研究課題

これは**撮影済み画像による視線回転と観測地点の切り替え**であり、学習型ワールドモデルでも、任意の未観測3D位置への自由視点再構築でもありません。画像間の街並み・人物の3D座標の連続整合、物理照明、未知の道路景観の厳密な復元は未実装です。現在の人物は画面上の2D配置です。
## 前景の遮蔽と相対奥行き（Depth + Occlusion）

建物の柱、街路の手すり、植木などを**人物の手前**に配置するために、オリジナルの実景画像を合成後の人物の上へ戻す機能を追加しました。

1. 地点を選択し、利用権のある背景写真を取り込み、人物・商品を配置する。
2. 「奥行き・前景の遮蔽」の「前景ブラシを開始」から、人物より前に見せるべき物体を写真上で塗る。ブラシの「前景の指定を消す」で解除可能。
3. プレビューと「写真を保存」の両方に前景指定が反映される。**Web版ではAIモデルやAPIキーは不要**。
4. さらに自動化する場合は、Hugging Face [depth-anything/Depth-Anything-V2-Small-hf](https://huggingface.co/depth-anything/Depth-Anything-V2-Small-hf) の相対深度モデルをローカル推論する（以下）。
5. モデルが予測した奥行きPNGを自動取り込みし、閾値・白黒反転・手動ブラシで誤判定を補正する。**深度PNGを事前に作成して、Web版に読み込むこともできます**。

### ローカル深度推定（外部API送信なし）

Python 3.11/3.12、CUDAまたはApple Silicon MPSのGPU（または低速なCPU実験モード）を使います。既存の画像生成用Pythonサーバーに \`GET /api/depth-health\` と \`POST /api/depth\` を追加しました。従来の \`/api/render\` と同じく127.0.0.1へバインドするため、公開インターネットには直接公開しないでください。

\`\`\`bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements-ai.txt
python server/local_ai.py
\`\`\`

初回だけ公開モデルの重みをHugging Faceから取得し、その後はローカルGPUで深度を推論します。画像の利用権とローカル推論への同意が必要です。

- Depth Anything V2 **Small** のライセンスはApache 2.0です。Base/Largeなど別サイズの重みには異なる非商用ライセンスがあるため、同一視しないでください。
- 深度画像は**相対奥行き**であり、メートル単位の距離、壁・道路の正確な位置、3Dメッシュではありません。白を近距離とみなす初期設定は、元モデルの出力やシーンによって誤る場合があります。必ずプレビューで確認し、反転・手動修正してください。
- 深度を推定した後に背景の写真やトリミング範囲を変更すると、マスクの位置がずれるため自動解除します。
- 合成写真のPNGには前景の見え方が**焼き込まれます**。シーンJSONにはマスクの画素データを含めないため、復元後は深度PNGを再読み込み・再編集してください。
- ローカルDiffusers画像生成では、生成後の背景から近い領域を再び人物の手前に合成します。実景画像を別の背景にそのまま重ねず、**生成された同一背景の画素**を利用します。
- ただし、照明・物体の幾何学的一致、カメラを動かした場合の未知の景色、複数視点間の一貫性は保証しません。

### 検証条件

**T:** Node標準ランナーで深度閾値・反転・マスクRGBAをユニットテスト、Python/PillowでモデルモックからPNG生成と遮蔽合成を確認します。GitHub Actions上のChromiumでは外部通信を遮断し、合成用背景・赤い被写体・相対深度PNGを人工生成して画素色を比較します。

**D:** 深度を有効化すると被写体より手前の背景色が出力され、反転またはクリアすると被写体色が再表示されることをPASSとします。実モデル重みの推論実行、深度の計測誤差、人間が評価する合成品質は別途検証が必要です。

**実行結果（2026-11-08）：** [GitHub Actions CI #124](https://github.com/Unjuno/virtual-location-camera/actions/runs/42430916285) でNode.js単体74件（73件PASS・任意ライブ1件スキップ）、Python/Pillow 13件PASS、Chromium実ブラウザ5件PASSを確認しました。白い深度PNGで赤い被写体が青い背景に隠れ、深度を反転すると再び赤く見え、手動マスクでも隠せることを実際の保存PNG画素で検証しています。Hugging Faceの本番モデル重みの実GPU推論は未検証です。


## 人物写真の背景を自動で削除（ブラウザ内AI）

普通のJPEG/PNG/WebPの人物写真をアップロードした後、**「人物の背景を自動で切り抜く」**を押すと、MediaPipeの[Image Segmenter](https://developers.google.com/edge/mediapipe/solutions/vision/image_segmenter/web_js)がブラウザ内で人物領域を推定し、背景を透過したPNGに変換します。失敗した場合は元の写真を保持し、**「元の写真に戻す」**で戻せます。**人物画像を生成APIへアップロードすることはありません。**

- モデル：GoogleのSelfieSegmenter（float16、256×256入力）、推論：MediaPipe Tasks Vision 1.2.2 / WebAssembly CPU。初回のみライブラリ・モデルファイルを公式配信先から取得します。
- 高解像度の元画像は長辺1600px以下に縮小して切り抜きます。髪の毛、手指、全身写真、小さな人物、複数人物では失敗する場合があるため、結果を確認してください。
- 商品・複雑形状の切り抜きには専用モデルを使っていません。商品の場合は背景透過PNGを推奨します。
- SDKはApache 2.0ですが、同梱・配信モデルの利用条件は別途確認してください。MediaPipeの利用状況メトリクスについては[パッケージのプライバシー通知](https://www.npmjs.com/package/@mediapipe/tasks-vision)を確認してください。
- ブラウザのCSPはMediaPipeのCDN、モデル配信ホストとWebAssemblyコンパイルのみを追加許可しています。処理に失敗しても通常の手動写真合成は利用できます。
## 写真合成の品質調整（今回追加）

地図・実景写真のどちらでも、次の操作を使えます。

- **被写体の明るさ（50～150%）**：人物・商品の露光を調整。背景の明るさとは独立。
- **暖色補正（0～30%）**：簡易セピア変換。色温度の厳密な推定ではありません。
- **接地影（0～80%）**：被写体の足元付近に、ぼかした楕円影を描画。影の位置は画像全体の矩形から推定するため、被写体が透明余白の多い写真や地面から浮いた商品だと手動調整が必要です。
- **背景写真の拡大（100～250%）と縦横の切り取り位置**：元の写真から16:9の領域を選び、出力画像へそのまま描画。不存在の建物や街路を生成しません。

各設定は**プレビューと保存PNGに反映**され、撮影条件JSONに保存されます。ただし、撮影場所の実景画像・元の被写体画像のバイト列はJSONには含めません。復元時は画像を再選択してください。

ローカルのHugging Face画像生成では、背景をDiffusersのImage-to-Imageで生成し、元の被写体を再合成するときに簡易的な明るさ・暖色補正・接地影を適用します。ブラウザのCanvasフィルターとPillowによる色変換は**近似的に同等であり、ピクセル単位で一致しません**。

本処理はグラフィックスと写真編集に基づく2D合成であり、3Dの光源推定・深度遮蔽・世界モデルの学習を行ったことにはなりません。人物の顔や商品のロゴを変更せずに自然な照明まで一致させるには、追加のデータと知覚評価が必要です。

## A. 公開Webデモ（GPU不要）

https://virtual-location-camera.vercel.app

WebGL対応ブラウザとネット接続が必要です。OpenFreeMapとMapLibre GL JS **5.17.0**（Worker読み込み問題を避けるための固定版）を使って地理空間の3D建物を描画します。夜景はダーク地図の近似で、衛星写真ではありません。

1. ニューヨーク・東京などの地点を選ぶか、Google Maps URL・緯度経度を入力。
2. 3D地図で構図を選ぶか、**利用許諾のある現地写真**を背景にアップロード。
3. 透明PNGまたはWebPの人物・商品を追加し、位置とサイズを調整。
4. 「写真を保存」で、背景＋被写体の合成PNG（1600×900）を保存。

VercelはGPU推論用に設定していないため、**「ローカルAIで写真化する」ボタンは無効**です。

## B. Hugging Face公開モデルをローカルで動かす

前提：
- Python 3.11または3.12
- CUDA対応GPU（NVIDIA）またはApple Silicon MacのMPS
- PyTorch、Diffusers、Transformers、Pillowをインストール
- モデル重みを保存する空きディスク領域と十分なRAM/VRAM
- モデルの利用規約に同意できること

GPUの必要メモリや速度は解像度・PyTorch・ドライバ・環境で異なります。**このリポジトリでは特定GPUでの推論ベンチマークを測定していません。** GPU非搭載PCで `VLC_ALLOW_CPU=1` を指定することもできますが、大幅に低速になる場合があります。

```bash
git clone https://github.com/Unjuno/virtual-location-camera.git
cd virtual-location-camera
python3 -m venv .venv
source .venv/bin/activate
# Windows PowerShell: .venv\Scripts\Activate.ps1

# CUDA環境では先に公式手順に沿ってCUDA対応PyTorchをインストール:
# https://pytorch.org/get-started/locally/
python -m pip install -r requirements-ai.txt
python server/local_ai.py
```

**http://127.0.0.1:8000** を開きます。

`/api/health` が `aiConfigured: true` を返すと、画像生成が有効になります。最初の生成時にHugging Faceから公開モデルの重みがダウンロードされ、その後はローカルのGPUで推論します。**画像自体はHugging Face Inference Providersに送信されません。**

ローカルサーバーは安全のため `127.0.0.1` にのみバインドし、同一オリジン以外のリクエストを拒否します。公開インターネットへ直接転送・公開しないでください。ユーザー認証・共有レート制限・ジョブキューなどはありません。

通常の無料デモをローカルで動かすだけならNode.js 22で `npm run dev` を利用できます（このNodeサーバーはAI生成に対応しません）。

### 画像の参照について

- 参照写真なし：地図の背景画像をImg2Imgの初期画像として使います。地図は低詳細度のため、**実写の建築物と一致するとは限りません**。
- 現地写真モード：ユーザーが読み込んだ現地写真をImg2Imgの背景として使います。Google Mapsの画像を取得することはありません。指定座標と写真の撮影地点が一致する保証はありません。
- 被写体：元のPNG/WebPを前面に上書き合成します。透明背景なら輪郭・色・ラベルを維持できますが、**周囲の自然な影・遮蔽・視点変化は自動では生成されません**。非透過JPEGは矩形の背景が残ります。

この方式は「実写感」と「同じ人/商品を正確に残すこと」の初期トレードオフを検証するMVPです。より自然な照明や3D遮蔽には、局所inpainting、深度推定、ControlNet、IP-Adapterなどの追加開発が必要です。

## テスト

Node.js 22 + Python 3.11:

```bash
npm run check
npm test
python -m compileall -q server tests/test_local_ai.py
python -m unittest discover -s tests -p 'test_local_ai.py' -v
```

### 実ブラウザE2Eテスト

Chromiumを使用した2種類のE2Eテストを実行します。

- **オンライン3D地図**：MapLibre/CDN/OpenFreeMapから地図を読み込み、1600×900 PNGを保存し、東京への地点変更後も撮影可能に戻ることを検証。
- **地図通信遮断**：元の現地写真と透明被写体を読み込み、光量・影・トリミングを調整して1600×900 PNGを保存できることを検証。テスト画像はブラウザが自作する非実在の画像です。

```bash
python -m pip install 'playwright==1.57.0'
python -m playwright install chromium
python -m unittest discover -s tests -p 'test_browser_e2e.py' -v
```

GitHub ActionsではNodeの静的/スモーク検証とPythonリクエスト検証に加え、Playwright 1.57.0 + Chromiumを**Ubuntu 24.04**で実行します。Ubuntu 26.04では当該バージョンのPlaywrightブラウザのインストールが失敗するため、OSを固定しています。

**検証実績：** [PRのCI実行 #90](https://github.com/Unjuno/virtual-location-camera/actions/runs/42406333361) ではunit / browser両ジョブがPASSしました。Chromiumでオンライン3D地図・実地図PNG保存・都市間移動、および地図通信遮断下の写真合成PNG保存を検証しています。

GitHub Actionsで、座標境界、Google Maps URL解析と悪意あるホストの除外、WikimediaのCC0/PDメタデータとHTTPSホスト検証、現地写真のアスペクト比・クロップ計算、ライセンス確認、地図未接続でも写真からPNGを書き出す操作（Canvasモック）、画像バリデーション、UIイベント、公開版の有料API無効化、ローカルサーバーのリクエスト検証・同一オリジン制限を確認します。

**未検証の事項**：実GPUでのモデル重みのダウンロード/推論、OS/ドライバ別動作、Chromium以外の実ブラウザ動作、保存画像の人間による画質評価、地理的精度、実写への類似性。地図と合成画像が出力できても、実際の街並みとの一致や人物の自然な照明を保証するものではありません。

## 技術構成

```text
Browser
  ├─ MapLibre GL JS + OpenFreeMap → 3D地理データ・カメラ
  ├─ PNG/WebP主体の2D被写体オーバーレイ → 即時合成PNG
  └─ Local-only POST /api/render
                    ↓
Python 3.11+ 127.0.0.1:8000
  ├─ 画像・位置情報・利用同意の検証
  ├─ Diffusers AutoPipelineForImage2Image
  ├─ Stable Diffusion 1.5 weights from Hugging Face Hub
  ├─ CUDA/MPS (CPUはオプション)
  └─ PILによる元の被写体の再合成 → WebP
```

ファイル一覧：
- `index.html` / `styles.css`：撮影UI
- `src/core.mjs`：カメラ・配置計算
- `src/location.mjs`：Google Maps地点URL解析、公式リンク、実景写真の中心クロップ計算
- `src/scenes.mjs`：WGS84上の距離・方位差・撮影位置を付与した街路画像候補の並べ替え
- `src/depth.mjs`：相対深度からの前景アルファマスク計算
- `src/depth-ui.mjs`：ブラウザの前景ペイント・深度推定UI
- `api/depth.js` / `api/depth-health.js`：Web公開版ではGPU推論を無効化するAPI
- `api/scenes.js`：Mapillaryトークンをサーバー側に保持する街路画像検索API
- `api/scene-image.js`：許可したCDNの画像だけを扱うストリート写真プロキシ
- `src/compositor.mjs`：明るさ・接地影の計算とCanvas合成
- `src/commons.mjs`：GeoSearchによる位置付き公開写真検索と許諾条件による選別
- `src/app.mjs`：WebGL地図・シーン撮影・ローカルAI接続
- `server/local_ai.py`：ローカル推論サーバー
- `server/dev.mjs`：無料デモのNode開発サーバー
- `api/render.js`：Vercelでは501を返し、外部課金推論を行わない
- `api/health.js`：VercelではAI生成が無効と通知
- `tests/`：Node/Pythonユニットテスト
- `LICENSE`：アプリのMITライセンス

Panoramax実装は src/panoramax.mjs、api/panoramax-scenes.js、api/panoramax-image.js を参照してください。

## ライセンスとデータ使用上の注意

- このリポジトリで制作したコード：MIT
- Stable Diffusion v1.5モデル重み：CreativeML OpenRAIL-M（商用利用の可否と条件を含め、全文を確認）
- OpenFreeMap / OpenMapTiles / © OpenStreetMap contributors：地図の利用条件・ODbLと表示要件
- アップロード写真：利用する人が権利を持つものに限定

写真の実在性を誤認させないよう、UIと保存画像に「AI GENERATED / NOT ON LOCATION」の表記を加えています。生成結果を現地で撮った証明写真として扱わないでください。

## 一次資料

- Hugging Face Diffusers [Image-to-image](https://huggingface.co/docs/diffusers/using-diffusers/img2img)
- [Stable Diffusion v1.5 model card](https://huggingface.co/stable-diffusion-v1-5/stable-diffusion-v1-5)
- [OpenFreeMap](https://openfreemap.org/)
- [MapLibre](https://maplibre.org/maplibre-gl-js/docs/)
- [OpenStreetMap attribution](https://www.openstreetmap.org/copyright)
- [Google Maps URLs — official guide](https://developers.google.com/maps/documentation/urls/get-started)
- [Google Maps Platform Terms](https://cloud.google.com/maps-platform/terms)
- [Mapillary API overview](https://help.mapillary.com/hc/en-us/articles/360010234680-Accessing-imagery-and-data-through-the-Mapillary-API)
- [Mapillary imagery CC BY-SA](https://help.mapillary.com/hc/en-us/articles/115001770409-CC-BY-SA-license-for-open-data)
- [Wikimedia Commons location search](https://commons.wikimedia.org/wiki/Commons:Search_by_location)
- [MediaWiki cross-origin API](https://www.mediawiki.org/wiki/API:Cross-site_requests)
