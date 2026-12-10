# API 機

API 機好似 Postman 同 Newman 咁傳送 HTTP 請求同運行集合，用嘅檔案都一樣。可以喺本機工具或者工具選單打開。

## 集合同請求

- 集合用 Postman Collection v2.1 格式儲存，所以匯出之後喺 Postman 可以直接開。
- 每個請求有方法、網址、查詢參數同路徑變數（`/orders/:id`）、標頭、內容、授權、腳本同設定。內容類型有原始（JSON、文字、XML、HTML、JavaScript）、表單 URL 編碼、連檔案嘅表單資料，同 GraphQL。
- **API machine example** 係程式附帶嘅唯讀集合。開咗佢嘅模擬伺服器之後，入面每個請求同測試都會通過。**複製一份** 就有一份可以改嘅副本。
- 請求列表有搜尋框，可以用正規表達式。

## 變數同環境

變數寫做 `{{name}}`。同一個名喺多過一個範圍出現時，好似 Postman 咁由最窄嘅範圍話事：

1. 本地（腳本設定）
2. 迭代資料
3. 環境
4. 集合
5. 全域

支援 `{{$guid}}`、`{{$timestamp}}`、`{{$randomInt}}` 等動態值。冇喺任何範圍設定嘅變數會保持顯示做 `{{name}}`，回應面板亦會列出佢。

環境變數可以標做 **秘密**。秘密值用 Windows 受保護儲存，唔會再傳返去頁面。每次匯出都會留空；喺標頭、網址、記錄、測試訊息、請求歷史同 HAR 檔案入面會遮蓋做 `•••`，就算 API 將佢原樣傳返嚟都一樣。

## 授權

支援嘅類型有：

- Basic
- Bearer 權杖
- API 金鑰，放喺標頭或者查詢
- OAuth 2.0 存取權杖
- OAuth 1.0a，HMAC-SHA1 或 HMAC-SHA256
- AWS 簽章第 4 版
- Digest，MD5 或 SHA-256，會回應伺服器嘅挑戰一次
- JWT bearer，HS256、HS384 或 HS512

請求亦可以跟上層資料夾或者集合嘅授權。Hawk、NTLM、Akamai EdgeGrid 同 ASAP 仲未支援；用咗呢啲類型嘅請求會講明，唔會唔簽署就傳出去。

## 腳本

請求前同回應後腳本用 Postman 嘅 `pm` API，包括：

- `pm.test`
- `pm.expect`，有 `to.equal`、`deep.equal`、`be.above`、`include`、`have.property`、`have.lengthOf` 等等
- `pm.response.to.have.status` 同 `pm.response.json()`
- `pm.environment`、`pm.collectionVariables`、`pm.globals`、`pm.variables` 同 `pm.iterationData`
- `pm.request.headers`
- `pm.execution.setNextRequest`
- 舊式嘅 `tests[...]` 同 `postman.setEnvironmentVariable`

每個腳本喺自己嘅工作執行緒運行，喺一個全新嘅 JavaScript 環境入面，`pm` 物件喺嗰個環境入面建立。腳本接觸唔到 `require`、`process`、檔案、網絡或者程式。由字串建立程式碼（例如 `Function(...)`）已經關閉。運行超過 5 秒嘅腳本會被停止。

`pm.sendRequest` 同 `pm.require` 唔提供，非同步測試會報告做唔支援。

## 集合運行器

**運行集合** 會按次序運行每個請求。每個請求都會先後運行集合、資料夾同請求嘅腳本，上一個請求設定嘅變數下一個請求用得到。

CSV（有標題行同引號欄位）或者 JSON 物件陣列，冇設定次數嘅話每行就係一次迭代。`pm.execution.setNextRequest(name)` 會跳去另一個請求，`setNextRequest(null)` 會結束今次迭代。每個請求完成就會即時顯示結果。運行完可以匯出 HAR。

同一個引擎可以好似 Newman 咁喺命令列運行：

```
node scripts/api-machine-run.mjs run collection.json -e environment.json -d data.csv -n 2 --reporter-json-export report.json
```

佢會列出每個請求同測試，最後印出總結。有請求或者測試失敗就以 1 結束，用法有問題就以 2 結束。JSON 報告入面嘅秘密值會遮蓋。

## 匯入同匯出

**匯入** 讀得：

- Postman 集合（v2.0 同 v2.1）同環境
- cURL 指令
- JSON 格式嘅 OpenAPI 3 或 Swagger 2（YAML 要先轉換）
- HAR 1.2
- Insomnia v4 匯出

每次匯入都會列出帶唔到過嚟嘅嘢，例如 curl 嘅 `--proxy` 選項、雙向 TLS 方案、XML 請求內容或者 Insomnia 外掛。

集合可以匯出做 Postman v2.1 或 OpenAPI 3.0，環境匯出做 Postman 環境，單一請求可以匯出做 cURL 指令。

## 程式碼片段

**程式碼** 分頁可以將請求寫成 14 種形式：

- cURL
- HTTPie
- JavaScript fetch
- Node.js axios
- Python requests
- Go
- C#
- Java
- Kotlin OkHttp
- PowerShell
- PHP
- Ruby
- Rust
- Swift

變數會變成讀取環境變數，例如 `API_TOKEN` 或 `process.env.API_TOKEN`，所以片段入面一定冇金鑰。成個資料夾都可以寫成一個腳本。

## 即時連線

**即時連線** 會開長時間嘅連線，可以同時開幾條，並記錄每個收發嘅訊息：

- **WebSocket**（`ws://`、`wss://`），可以揀子協定。佢唔可以加自訂標頭，所以權杖要放喺地址或者子協定。
- **Server-Sent Events**，按 HTML 標準讀取 `event`、`data`、`id` 同註解。
- **Socket.IO v4**，有命名空間，兩個方向都可以用具名事件。伺服器嘅 ping 會自動回應。
- **MQTT 3.1.1**（`mqtt://`、`mqtts://`），有用戶名同密碼、訂閱同發佈到主題。代理拒絕連線嘅原因會顯示出嚟。

地址可以用環境變數。地址入面用到嘅秘密值，或者喺訊息入面被傳返嚟，都會顯示做 `•••`。gRPC 呼叫喺下一節。

## gRPC

**載入 .proto 檔** 會讀取 proto3 檔案，包括套件、訊息、巢狀類型、列舉，同 repeated、map、oneof 欄位。之後會列出啲服務畀你呼叫。

- 揀方法，輸入伺服器 `grpc://host:port`（明文）或者 `grpcs://host:port`（TLS），再用 JSON 改請求。程式會由訊息填好一個骨架。
- 有需要就加中繼資料，然後撳 **呼叫**。會顯示狀態名稱、伺服器訊息同解碼咗嘅回應。
- 訊息跟 proto3 JSON：64 位元數字係字串，bytes 係 base64，列舉用名稱。
- 地址、請求同中繼資料都可以用環境變數，傳返嚟嘅秘密值會被遮蓋。

所有方法類型都可以呼叫。方法清單會標明伺服器串流、用戶端串流同雙向串流。用戶端或者雙向串流嘅請求係一個 JSON 清單，每一項會順序作為一個訊息送出，之後呼叫會等伺服器完成。想逐個訊息輸入嘅話，揀**開串流**：呼叫會喺即時連線入面出現，你傳送嘅每個訊息會即刻寫出，回應一到就會列出，**完成傳送**會關閉你嗰邊。伺服器或者雙向串流收到嘅每個訊息都會連同到達時間列出，包括錯誤狀態之前收到嘅訊息。`google.protobuf.Timestamp` 呢類常用類型要另外載入佢哋嘅 .proto 檔，壓縮咗嘅回應亦唔會讀取。

## 文件

**匯出文件** 會儲存一頁獨立嘅 HTML，記錄每個請求嘅方法、網址、查詢參數、標頭、授權、內容同儲存咗嘅範例。佢離線都用得，會跟系統嘅淺色或者深色設定。**匯出 Markdown** 會用 Markdown 寫出同樣內容。變數保持做 `{{名}}`，秘密變數只會列明係秘密。

## 擷取代理

**開擷取代理** 會喺 `127.0.0.1` 聽，直至你停咗佢。將程式或者瀏覽器指去佢嘅地址。

- HTTP 請求會被轉送同記錄。**儲存做集合** 會將佢哋變成請求，`Authorization`、`Cookie` 同 `X-API-Key` 嘅值會變成 `{{captured_…}}` 變數。
- HTTPS 請求會直接通過，只會按主機列出，因為讀取佢哋需要一張你冇安裝嘅憑證。

## 容器運行

**喺用完即棄嘅容器運行** 會用 Docker，喺 `node:22-alpine` 入面用程式自己嘅運行器運行集合。運行時：

- 網絡由你揀：容器自己嘅網絡、呢部電腦嘅網絡，或者冇網絡
- 用唯讀檔案系統，移除所有權限，並有記憶體上限
- 集合、環境同資料檔由一個臨時資料夾唯讀掛載入去，用完會刪除

運行完或者停止時，容器會被移除。完整輸出會保留做記錄檔，秘密值會被遮蓋，**開記錄檔** 就睇得到。要安裝並開住 Docker Desktop。

## 喺 SSH 主機運行

**喺 SSH 主機運行** 會喺另一部電腦（例如實驗室伺服器）運行集合，只用你嘅 SSH 金鑰或者代理登入。程式唔會幫你喺 SSH 輸入密碼。

1. 喺主機嘅 `/tmp` 開一個私人資料夾。
2. 用 `scp` 將運行器同工作檔案複製過去。
3. 主機有運行緊嘅 Docker 就喺用完即棄嘅 `node:22-alpine` 容器運行，否則用主機嘅 Node.js 18 或以上。兩樣都可以指定。
4. 之後刪除個資料夾，失敗或者停止都一樣會刪。

主機兩樣都冇嘅話會報告出嚟，唔會喺上面安裝任何嘢。輸出會保留喺本機記錄檔，秘密值會被遮蓋。呢部電腦要裝 OpenSSH 用戶端（`ssh` 同 `scp`）。

## 模擬伺服器

**由呢個集合開模擬** 會喺 `127.0.0.1` 聽，用集合儲存咗嘅範例回應回答。路徑參數同 `{{變數}}` 配合任何值。`x-mock-response-name` 或者 `x-mock-response-code` 標頭可以揀用邊個範例。最近嘅請求會列喺模擬下面。

## 喺瀏覽器入面

說明網站嘅工作區同已解鎖嘅桌面程式配對之後，會有一個**API 機**分頁，用同一個頁面。請求、腳本、運行、模擬、即時連線同 gRPC 呼叫都喺桌面程式入面運行；頁面顯示結果，並大約每秒向程式查詢一次，攞運行同即時連線嘅更新。

- 匯入、載入 .proto 檔同揀資料檔用瀏覽器嘅檔案揀選器，最大 200 KB。匯出會經瀏覽器下載。
- 瀏覽器入面冇擷取代理、容器運行同 SSH 主機運行，桌面程式亦會拒絕配對頁面嘅呢啲請求。
- 秘密值同桌面頁面一樣，留喺桌面程式入面。

## 仲未驗證

上面講嘅所有部分都已經建好。以下檢查仲未做：

- 瀏覽器頁面仲未喺上線網站同配對咗嘅程式一齊檢查過

請求引擎、腳本、運行器、匯入、片段、模擬、即時連線、對住本機 HTTP/2 伺服器嘅 gRPC、文件、擷取代理同容器參數都有腳本測試，對住本機測試伺服器運行過，包括細型嘅 WebSocket、事件串流、Socket.IO 同 MQTT 伺服器。因為測試環境冇運行緊嘅 Docker 引擎，所以仲未真正喺容器運行過；仲未喺 Windows 上建置好嘅程式入面運行過。
