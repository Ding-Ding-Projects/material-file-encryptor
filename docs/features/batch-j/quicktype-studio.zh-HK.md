# 型別產生器

## 功能

型別產生器將範例 JSON，或者一份 JSON Schema 文件，變成有型別嘅程式碼。貼上一個或者幾個同一形狀嘅範例，揀目標語言同最頂層型別嘅名，頁面就會產生 class、interface 或者 struct，可以複製或者匯出。

## 運作方式

- **來源。** JSON 範例（最多 8 個，每個最多 200 KiB）或者一份 JSON Schema。可以選擇接受寬鬆 JSON：解析之前會刪走註解同尾隨逗號。
- **語言。** 先列出 TypeScript、C#、Python、Go、Rust、Java、Swift 同 Kotlin；內置引擎支援嘅其他語言跟住列出，每個都有自己嘅輸出選項。
- **推斷開關。** 例如偵測日期、列舉同對照表嘅選項，會以有型別嘅開關傳俾引擎，唔會係自由文字。
- **喺邊度運行。** 產生過程喺主程序運行，永遠唔會喺介面執行緒。Schema 參照唔會被下載，所以產生器唔會發出任何網絡請求。
- **元件缺少。** 產生器套件係分開提供嘅。冇咗佢嘅時候，頁面會用平常說話講清楚，唔會顯示模組錯誤。

## 目前狀況

已完成：JSON 同 JSON Schema 來源、每種內置語言同佢嘅選項、推斷開關、寬鬆 JSON、複製同匯出。

進行中：以 TypeScript 同 GraphQL 做來源、表單式 JSON 編輯器、推斷型別檢視器，以及用如實嘅空白開始，取代而家頁面一開就有嘅範例文件。網站仲未有自己嘅工具版本。

## 驗證

`test/quicktype-studio.test.js` 覆蓋寬鬆 JSON、語言同選項列表、選項驗證、頂層型別命名同主程序服務。佢冇驅動建置後嘅頁面。

## 建議閱讀

- [Base64 工具](base64-tools.zh-HK.md)
- [本機工具同工作區](../interface/local-tools-workspaces.zh-HK.md)
- [指令面板](command-palette.zh-HK.md)
