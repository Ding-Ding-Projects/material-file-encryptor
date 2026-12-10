# 功能文件

## 儲存同磁碟

- [帳戶發布同瀏覽器下载交接](workflows/README.zh-HK.md)

- [加密儲存同離線快取](storage/native-vault.md)
- [歷史同資源回收筒](storage/history-and-recycle-bin.md)
- [所選檔案版本同加密活動](storage/file-history-activity.md)
- [受管理傳輸、日誌同安全生命週期](storage/transfer-lifecycle.md)
- [加密 Git 傳輸](storage/git-transport.md)
- [Windows Explorer 磁碟同原生協定](drive/README.md)

## 桌面工作流程

- [共用分頁、搜尋、命令選單同通知](surface-foundation/README.md)
- [語言、旁白、排程同注意力模式](interface/local-personalization.md)
- [元素外觀編輯器同標誌自訂](interface/appearance-editor.md)
- [本機個人用語](interface/personal-vocabulary.md)
- [存取、驗證器同支援台](access/local-access.md)
- [本機檔案轉換器](converter/README.md)
- [已審閱精簡媒體元件](converter/minimal-component.md)
- [外部排程來源](schedules/external-sources.md)
- [本機模型套件](ollama/README.md)
- [離線文件、變更記錄、狀態同交付清單](platform/documentation-and-status.md)
- [現代介面同可清除欄位](interface/modern-fields.md)
- [啟動註冊讀回](interface/startup-registration.md)

## 驗證同交付

- [原生輔助程式測量同嚴格限制](performance/native-helper.md)
- [桌面封裝同驗證](desktop/README.md)
- [預覽驗證同交付](release/preview-verification.md)
- [目前整合狀態](platform/current-integration.md)
- [原生更新控制器同復原邊界](release/native-update-controller.md)
- [桌面更新工作區](surface-foundation/updates-panel.md)
- [介面設計](../../DESIGN.md)

## 工具、指引同專案紀錄

- [型別產生器](batch-j/quicktype-studio.zh-HK.md)、[Base64 工具](batch-j/base64-tools.zh-HK.md)、[畫板](batch-j/drawing-board.zh-HK.md) 同 [虛擬磁碟管理](batch-j/virtual-disks.zh-HK.md)
- [新手設定精靈](batch-j/onboarding-wizard.zh-HK.md)、[導覽](batch-j/take-a-tour.zh-HK.md)、[瀏覽器式分頁](batch-j/tabs.zh-HK.md)、[指令面板](batch-j/command-palette.zh-HK.md) 同 [右鍵選單](batch-j/context-menus.zh-HK.md)
- [內置驗證器](batch-j/authenticator.zh-HK.md)、[解鎖階梯](batch-j/unlock-ladder.zh-HK.md)、[學校模式](batch-j/school-mode.zh-HK.md)、[語音旁白](batch-j/narration.zh-HK.md) 同 [點心驚喜同目錄](batch-j/dim-sum.zh-HK.md)
- [狀態頁面同 Status Hub](batch-j/status-hub.zh-HK.md)
- [檔案寄存設定指令](batch-j/file-hosting-setup.zh-HK.md) 同 [發行版行數](batch-j/release-line-counts.zh-HK.md)
- 進行中：[虛擬機管理](batch-j/vm-manager.zh-HK.md)、[Minecraft 白名單批核](batch-j/minecraft-whitelist.zh-HK.md) 同 [應用程式擴充功能](batch-j/extension-support.zh-HK.md)

## 所有類別

- [存取、鎖同支援](access/README.zh-HK.md)
- [外觀](appearance/README.zh-HK.md)
- [瀏覽器擴充功能](browser/README.zh-HK.md)
- [檔案轉換器](converter/README.zh-HK.md)
- [API 機](tools/api-machine.zh-HK.md)
- [網站建置器](tools/site-builder.zh-HK.md)
- [安裝程式建置器](release/installer-builder.zh-HK.md)
- [設定指令](release/setup-command.zh-HK.md)
- [桌面封裝](desktop/README.zh-HK.md)
- [磁碟](drive/README.zh-HK.md)
- [介面](interface/README.zh-HK.md)
- [本機模型](ollama/README.zh-HK.md)
- [效能](performance/README.zh-HK.md)
- [平台同文件](platform/README.zh-HK.md)
- [發行同更新](release/README.zh-HK.md)
- [排程](schedules/README.zh-HK.md)
- [伺服器管理](server-manager/README.zh-HK.md)
- [儲存](storage/README.zh-HK.md)
- [共用介面](surface-foundation/README.zh-HK.md)
- [工作流程](workflows/README.zh-HK.md)
- [工具、指引同專案紀錄](batch-j/README.zh-HK.md)

每篇文章分清來源實作、專項檢查、主程序整合同真實執行驗收。功能交付清單（`contracts/feature-delivery.json`，桌面、網站同擴充功能三個介面上嘅 133 個功能）將每一列保留為未驗證，直到佢嘅完整證據存在。歷史畫面擷取同發行版保留原始來源邊界。

本應用程式冇引入公開 HTTP API。原生 JSONL 通道同有權限功能橋接都係本機協定，唔係公開網絡 API。本機模型服務使用 Ollama API，狀態模組使用已設定服務。呢啲模組唔適用新 Postman collection。

- [瀏覽器工作流程](browser/README.zh-HK.md)
