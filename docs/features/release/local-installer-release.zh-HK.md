# 由本機建立發佈版本

喺 Windows 電腦行 `build-installer.bat`，最後會建立一個正常嘅 GitHub 發行版，同 Windows 工作流程發佈嘅一樣：版本標籤、安裝程式、`RELEASES` 索引同套件，仲有附 SHA-256 雜湊值同嗰個提交嘅行數統計嘅發行說明。

## 上載之前

遇到以下情況會拒絕發佈，乜都唔會上載：

- 工作目錄有未提交嘅改動；
- HEAD 仲未推上遠端；
- 版本標籤或者同名發行版已經存在；
- 冇安裝程式、`RELEASES` 或者完整套件；
- 套件嘅大細或者 SHA-1 同 `RELEASES` 記錄唔夾；
- 安裝程式有簽署（呢個項目只發佈未簽署嘅安裝程式）；
- GitHub CLI 未登入。

行 `node scripts/publish-local-release.mjs --check` 可以睇吓準備好未，唔會上載任何嘢。

## 上載之後

發行版會綁定 HEAD。宣佈發佈之前會讀返轉頭檢查：每個檔案都要喺度而且大細啱、標籤要指住 HEAD，仲會重新下載每個檔案用 SHA-256 比對。收據會寫入 `out/local-release/publication-receipt.json`。

## 關閉

設定 `MFE_LOCAL_RELEASE=0` 就只建立唔發佈。喺 GitHub Actions 入面會跳過，因為工作流程自己會發佈。
