<a id="desktop-packaging"></a>

# 桌面封裝

- [套件完整性與本機安裝程式驗證](package-integrity.zh-HK.md)：私人目錄排除、ASAR 內容及區塊雜湊驗證、固定封存寫入器、完整項目完整性，以及隔離本機 Squirrel 生命週期。
- [執行期拒絕證據](runtime-evidence.zh-HK.md)：私人確切邊保留，以及不變的生命週期拒絕。
- [預先保留正常退出驗證所需的程序控制代碼](owned-exit-handles.zh-HK.md)：確切程序身份保留、原有確認、有界私人診斷及獨佔嘗試收據。
- [渲染器解譯器命令驗證](renderer-interpreter-admission.zh-HK.md)：完整支援轉向器命令格式，同時鎖定執行檔、參數同父子程序證據。

- [已安裝桌面圖示](installed-icons.zh-HK.md)：可重建透明 ICO、固定 Squirrel 網址、封裝執行路徑及安裝後驗證界線。

- [安裝時加入 PATH 指令](install-on-path.zh-HK.md)：用戶層級 `mfe` 啟動器、安全修改 PATH、更新時保持穩定，以及解除安裝只移除自己嘅項目。

呢個類別冇 HTTP API，唔適用 Postman collection。
