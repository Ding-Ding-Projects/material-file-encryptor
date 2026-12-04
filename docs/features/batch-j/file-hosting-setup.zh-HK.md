# 檔案寄存設定指令

## 功能

檔案寄存伺服器為分享嘅檔案提供下載連結。平時桌面應用程式會幫你設定。想唔用應用程式設定，例如喺屋企嘅伺服器，一個指令就會問晒所有問題、寫好檔案、開伺服器，並印出有回應嘅地址。

```
cd file-hosting
node setup.mjs
```

需要 Node.js 20 或以上，同有 compose 外掛嘅 Docker。

## 問題

| 步驟 | 預設 | 檢查 |
| --- | --- | --- |
| 實例名稱 | `file-hosting` | 3 至 32 個細楷字母、數字同連字號 |
| 連接埠 | `8790` | 1024 至 65535 |
| 快取大小（GB） | `10` | 1 至 2000 |
| 人哋點樣連到 | 只限本地網絡 | 本地網絡、臨時 trycloudflare.com 地址，或者你自己嘅 Cloudflare 隧道 |
| 公開地址 | 冇 | 一個普通 `https://` 地址（只限自己嘅隧道） |
| 隧道權杖 | 冇 | Cloudflare 用嘅格式；輸入會隱藏（只限自己嘅隧道） |
| 伺服器映像 | 已發佈嘅映像 | 有效嘅映像名 |

撳 Enter 保留顯示嘅值，打 **b** 返上一步，最後喺檢查畫面：Enter 確認、打步驟號碼改嗰個答案、打 **q** 離開而唔改任何嘢。

## 會寫同執行乜

- `.env` 放設定，`hosting.env` 放管理員權杖，用自己嘅隧道仲有 `tunnel.env` 放隧道權杖。兩個機密檔只有擁有者可以讀，`file-hosting/.gitignore` 令三個檔都唔會入 Git。
- 管理員權杖第一次會產生（32 個隨機位元組），之後每次重新執行都會保留。除非用 `--print-admin-token`，否則永遠唔會印出嚟。
- 跟住會用啱嘅設定檔執行 `docker compose up -d`、等伺服器嘅健康檢查，然後印出有回應嘅地址；揀 trycloudflare.com 嘅話仲會印臨時公開地址。

## 其他執行方式

- `node setup.mjs --plain` 用普通提示問同樣嘅問題，亦可以讀經管道傳入嘅答案。
- `node setup.mjs --yes --name home-files --port 9300 --tunnel quick` 乜都唔問：先用參數，再用現有值，最後用預設。隧道權杖嚟自 `--tunnel-token-file` 或者 `FILE_HOSTING_TUNNEL_TOKEN` 環境變數，永遠唔會由指令行值攞。
- `--no-start` 只寫檔案，唔開任何嘢。

## 驗證

`test/file-hosting-setup.test.js` 覆蓋讀取現有值、每個欄位檢查、權杖產生、寫出嘅檔案、上一步、檢查、修改同離開路徑、隱藏機密，以及喺臨時資料夾真正執行指令：用參數、重新執行保留值，同經管道傳入普通答案。測試入面冇真正開 Docker，喺全新主機上執行嘅紀錄仲未有。

## 建議閱讀

- [分享檔案嘅檔案寄存](../storage/file-hosting.md)
- [經 Docker Hub 分享檔案](../storage/share-via-docker-hub.md)
- [發行版行數](release-line-counts.zh-HK.md)
