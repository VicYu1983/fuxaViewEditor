# FUXA View Editor

FUXA 配置編輯工具，使用 React、TypeScript、Ant Design 與 Vite。View、Tag、ModbusTCP、圖示庫、Tag 群組管理與跨 View 樓層導覽功能已接入工作台；舊版原生工具仍保留在上一層目錄，供比對與回退使用。

## 與 FUXA 的關係

本專案是獨立的 React 編輯器，也是未來在 FUXA 開源專案中新增功能時，供使用者與 AI 查閱的操作及功能參考。它不是要整體移植成 FUXA 的 Angular 功能，也不代表其中每項功能都需要搬到 FUXA。目前 React 編輯器由 FUXA server 同源提供，並透過 FUXA 的 Angular 路由與 iframe 在同一個視窗中使用；React 工具仍與 Angular 用戶端分開建置。從 FUXA 開啟時，工具會載入目前專案，並可將整份修改後的配置同步回 FUXA。

未來的 FUXA 功能會依實際操作需求逐項決定並原生實作於 FUXA 的 Angular 用戶端。使用本專案作為參考時：

- 先確認使用者當次提出的操作需求，再參考本專案對應的功能與行為。
- 可參考 `domain/`、`features/` 中的資料處理邏輯及 `App.tsx` 中的操作流程；不應因此直接移植整個 React 應用、UI 架構或依賴。
- 需依 FUXA 現有的 Angular 架構、資料模型與執行行為重新確認實作方式；不可假設本專案產生的 JSON 或 SVG 結構必然適用於目標 FUXA 版本。
- 除非使用者明確要求，僅閱讀或參考本專案不表示要修改本專案或 FUXA。

## 目前功能

- 在瀏覽器本機開啟 FUXA JSON，不上傳配置。專案名稱會優先讀取 JSON 最外層的 `name`（沒有時使用匯入檔名）；工作台修改名稱後，匯出時會同步更新最外層的 `name`。
- 可按「清空專案」以內建空白 FUXA 範本建立新工作區；初始 View 使用既有 FUXA JSON 的 SVG 根節點與 `Layer 1` 圖層結構。已有載入專案時會先確認，未匯出的修改將被捨棄，但不會修改原始檔。新專案預設名稱為「新專案」，另存後檔名為 `新專案.json`。
- 驗證配置需包含 `devices` 與 `hmi.views`。
- 顯示 View 清單及選取 View 的基本資訊。
- 新增空白 View、重新命名及刪除 View；刪除時會清理起始頁與導覽引用，並保留至少一個 View。
- View 名稱符合「系統/樓層」（例如 `排風系統/B1F`、`排風系統/2F`）時會啟用跨 View 樓層導覽：同系統有多個樓層時，在 View 上方產生切換按鈕並標示目前樓層；按鈕列會避開 View 標題標籤。導覽列每個系統只保留一筆並指向最低樓層；單一樓層不產生切換按鈕。編輯器會顯示「樓層功能已開啟」提示，並將按鈕索引保存在 `extra.fuxaSetting.buildingFloorButtons`，供 FUXA 往返匯入後修復按鈕；匯出時保留平面圖及其他既有 SVG 元件。
- 在選取的 View 批次加入既有 Tag，支援搜尋、全選搜尋結果，並沿用 Tag 已設定的群組；Boolean Coil 可建立綁定 click 事件的 Switch，並以 Tag 名稱作為文字標籤，也可關閉此行為改用一般元件。
- 提供「一鍵配置」：以工具內固定的分類表（`views/autoViewMapping.ts`）依 Tag 名稱包含的關鍵字分組，預覽每組 Tag 數量後，清除所有 View 並自動建立對應 View、加入 Tag 元件；未命中的 Tag 集中到「未分類」，Boolean Coil 可選擇建立 Switch，並可使用 Undo 復原。分類表與狀態關鍵字表固定為消防、給排水、風機、發電機、電梯、門禁求救、通訊狀態、照明等項目，不提供使用者編輯；兩張表以繁體中文顯示，比對 Tag 名稱時同時接受繁體與簡體寫法。
- 新增、修改、刪除 ModbusTCP 設備；管理 addressCount 補位及整台設備 Tag 位址 ±1，越界時整批取消；設備管理可一次移除該設備所有自動補位 Tag。- 「設備與 Tag 管理」會依數值 address 由小到大列出所選 ModbusTCP 設備的 Tag；匯出 JSON 時也會依相同規則排列設備 Tag，無效或空白位址排在最後。同位址 Tag 保留原順序。管理畫面會檢查全專案已建立 Tag 的重複名稱，標示重名 Tag 並列出所在設備；可修改名稱、位址、型別、記憶體區段、備註與群組，儲存時不可使用其他 Tag 已使用的名稱，或刪除 Tag。刪除時會同步移除引用該 Tag 的受管理元件，唯讀元件仍有引用時會阻止刪除。
- 可在「設備與 Tag 管理」中批次建立 Tag；支援逐行名稱或 CSV／Tab 欄位、起始位址／步長、型別、記憶體區段、群組預設及建立預覽，也可選擇同步加入目前 View。預覽會檢查全專案 Tag 名稱是否重複，可直接修改名稱，名稱重複或空白時不可建立；位址重複會提示但不阻擋。ModbusTCP 設備會依 addressCount 自動補齊缺漏位址，自動補位名稱也會避開全專案既有名稱。
- 可由「設備與 Tag 管理」開啟獨立的「批次設定 Tag 告警」視窗，多選 Tag 後一次設定共用告警文字與等級，並為每個 Tag 指定觸發時要跳轉的 View。Tag 只出現在一個 View 時會自動帶入；出現在多個 View 時需明確選擇。已存在的 Tag 告警會更新而不重複新增。
- 管理 Tag 群組（沿用 FUXA 配置中的 `extra.floor` 資料欄位），支援搜尋、多選、全選可見項目、批次套用及依群組／平面清單切換。
- 管理圖示庫中的一般圖示、正常／告警圖示組與多狀態圖示組；支援 PNG、JPEG、GIF 原始資料保存、預覽，以及阻止刪除仍被 View 使用的圖示或狀態。重新匯入經 FUXA 匯出的配置時，即使 SVG 擴充屬性被移除，也會依內嵌圖片、項目名稱及 FUXA actions 還原多狀態元件關聯。
- 設定所有 View 共用的 Tag 群組底框底色、透明度、邊框、圓角及上下內距；框框左右固定對齊畫面邊緣並各內縮 10px。舊專案既有底框會在下一次匯出時同步校正。
- 「View 屬性」可設定所有 View 的背景色，以及 View 名稱標籤的顏色與字級；背景保存於 `profile.bkcolor`，名稱標籤設定保存於 `extra.fuxaSetting.viewTitleLabel`，並同步更新標題 SVG。
- 編輯可管理元件的標籤、Tag 綁定、圖形（矩形、圓柱、一般圖示、正常／告警圖示組或多狀態圖示組）、狀態配色及圖示組狀態反轉，或移除元件。
- 可在「已管理元件」清單中使用上移／下移按鈕調整同一群組內的排列順序；變更會反映在預覽及匯出配置中。
- 多狀態圖示組可設定正常圖與最多 8 個具優先順序的狀態圖；元件各狀態個別綁定不同的 Boolean Tag。狀態重疊時由較高優先的圖層顯示；尚未綁定的狀態會阻止預覽／匯出。
- 批次加入 Tag 可套用多狀態圖示組；每筆 Tag 仍各自建立一個元件，並先綁定至圖示組的最高優先狀態。
- 批次建立並同步加入 View 的 Boolean Coil Tag 會建立為 Switch，並顯示 Tag 名稱標籤。
- 調整每個 View 的 Grid 排版設定，包含欄數、起點、間距、標籤位置、標籤與圖示距離、標籤字級，以及圖示大小（百分比，25%–300%，套用於同一 View 內的矩形、圓柱與 Switch）。
- 預覽目前 View 與編輯後的佈局；預覽為唯讀，排版超出畫布時會提示，並移除危險 SVG 元素、事件處理器與外部資源連結。可切換即時預覽或手動更新；即時預覽會在編輯停止約 180 毫秒後重繪。
- Undo/Redo 編輯，載入新檔與成功匯出後清空編輯歷程。
- 未匯出修改時，重新載入檔案及離開頁面會提示確認。
- 匯出前套用 SVG 變更並驗證輸出；無修改時保留原始配置文字另存。
- 保留原始配置物件與輸入文字，未修改時可依原始位元組另存。
- 修改配置時的 JSON 序列化工具會保留來源換行格式與結尾換行策略。

## 使用方式

需要 Node.js（內含 npm）。從此目錄安裝依賴並啟動獨立開發伺服器：

```powershell
npm install
npm run dev
```

Vite 會顯示本機網址；在瀏覽器開啟後，使用「開啟 JSON」選擇配置，或按「清空專案」從空白範本開始。編輯及匯出都在瀏覽器本機完成，配置不會上傳。匯出會下載新 JSON，不會覆寫來源檔。

匯出檔名使用專案名稱並加上 `.json` 副檔名；專案名稱不包含副檔名時請直接輸入名稱。

### 從 FUXA 開啟

在此目錄執行正式建置：

```powershell
npm run build
```

建置檔會輸出到相鄰的 `FUXA/server/view-editor/` 目錄，由 FUXA server 同源提供。重啟 FUXA 後，在編輯器設定中的「視圖編輯工具」入口開啟，即會在目前視窗切換至 View Editor 路由並於 iframe 中載入工具；每次修改 React 工具後，重新執行 `npm run build` 以更新頁面。此輸出目錄是產生檔且已加入 FUXA 的 Git 忽略清單，因此在乾淨環境或部署時需先建置。

由 FUXA 開啟時，工具會自動載入當前專案；編輯完成後按「同步至 FUXA」會儲存整份專案並透過 Angular 路由返回編輯器，不會另開視窗或重新載入整個 FUXA 頁面。若 FUXA 專案在工具開啟期間已有變更，為避免覆蓋資料，該次同步會被拒絕；請關閉工具並從 FUXA 重新開啟。獨立開啟工具時仍可使用 JSON 匯入與下載匯出。

如需本機預覽建置結果，可在此目錄執行：

```powershell
npm run preview
```

Vite 使用相對資產路徑，適用於 FUXA 的子路徑部署；目前尚未驗證直接以 `file://` 開啟或單檔 HTML 部署。

## 範圍與注意事項

- 設備、Tag、Tag 群組與 View 管理功能已可在新版工作台使用；其他設備通訊類型及進階 Tag 維護尚未遷移。
- 編輯歷程使用 reducer 管理並支援 Undo/Redo，但完整應用 Store 尚未依設計文件的完整架構拆分。
- 新舊版本輸出尚未完成黃金檔逐位元組比對；產生的配置仍需在目標 FUXA 環境驗證。
- 多狀態圖示組的輸出結構已加入編輯器驗證；FUXA 執行期的初始可見性、圖層順序及 Boolean 狀態切換仍待在目標 FUXA 環境確認。
- E2E、完整鍵盤／無障礙檢查，以及離線網路請求驗證仍待補齊。
- SVG 預覽會複製並套用目前 View／模型、建立預覽 SVG 並清理危險內容；大型配置或頻繁編輯時可能增加主執行緒工作量。即時模式採短暫 debounce；若仍覺得操作卡頓，可關閉即時更新並用「更新預覽」手動刷新。
- 未修改的配置會沿用原始 JSON 文字；有修改時會套用變更、驗證並另存為新檔。

## 功能流程索引

路徑皆相對於 `fuxaViewEditor/src/`。`App.tsx` 負責組裝工作台與狀態；以下列出各功能的主要實作位置，供查閱與參考。

| 功能 | 介面元件 | 流程／邏輯 |
| --- | --- | --- |
| 開啟 JSON、清空專案、匯出 | `ui/layout/EditorHeader.tsx` | `domain/config/parseFuxaConfig.ts`、`prepareFuxaConfigExport.ts`、`createEmptyFuxaConfig.ts`、`features/views/createBlankView.ts` |
| FUXA 同源開啟與同步至 FUXA | `App.tsx` | `app/hooks/useFuxaHost.ts` |
| 編輯歷程（Undo/Redo） | `App.tsx` | `app/store/editorHistory.ts`、`app/store/EditorProvider.tsx`、`app/hooks/useConfigEdit.ts` |
| View 清單、新增、重新命名、刪除 | `ui/view/ViewSidebar.tsx`、`ViewNameDialog.tsx` | `domain/views/viewManagement.ts`、`domain/views/syncNavigation.ts` |
| View 屬性（背景、名稱標籤） | `ui/view/ViewSettingsDialog.tsx` | `domain/views/viewBackground.ts`、`viewTitleLabel.ts` |
| Grid 排版設定 | `ui/view/GridSettingsCard.tsx` | `domain/layout/gridSettings.ts`、`gridLayout.ts` |
| 已管理元件清單、排序、移動 | `ui/view/ManagedComponentCard.tsx`、`ComponentMoveDialog.tsx`、`BatchMoveDialog.tsx` | `features/views/moveManagedComponent.ts`、`moveComponentsBetweenViews.ts`、`domain/svg/readManagedComponents.ts` |
| 批次加入 Tag 至 View | `ui/device/TagAddTab.tsx` | `features/tags/createViewComponents.ts`、`domain/tags/batch.ts` |
| 一鍵配置（依 Tag 名稱重建 View） | `ui/view/AutoViewDialog.tsx` | `domain/views/autoViewMapping.ts`、`autoViewComponentPlans.ts`、`autoViewIconMatching.ts`、`autoViewStateMapping.ts`、`features/views/createAutoViews.ts` |
| ModbusTCP 設備管理 | `ui/device/DevicesTab.tsx` | `features/devices/manageModbusDevice.ts`、`domain/devices/modbusTcp.ts`、`readModbusDevices.ts` |
| 設備 Tag 管理、重名檢查、刪除 | `ui/device/DeviceTagManager.tsx`、`DeviceTagEditDialog.tsx` | `features/devices/manageDeviceTags.ts`、`findTagReferences.ts`、`domain/devices/deviceTagAddressSort.ts` |
| 設備 Tag 批次移動（位址 ±1） | `ui/device/DeviceTagMoveDialog.tsx` | `features/devices/moveDeviceTags.ts` |
| 批次建立 Tag | `ui/device/TagCreateTab.tsx` | `features/tags/createTagsForDevice.ts` |
| Tag 群組管理 | `ui/device/FloorsTab.tsx` | `features/floors/applyTagFloors.ts`、`features/floors/updateFloorGroupFrame.ts`、`domain/tags/floor.ts`、`domain/layout/floorLayout.ts` |
| Tag 告警設定 | `ui/device/TagAlarmsTab.tsx` | `domain/alarms/manageTagAlarms.ts`、`readTagAlarms.ts` |
| 專案管理 | `ui/device/ProjectManagerDialog.tsx` | `domain/config/` |
| 圖示庫、多狀態圖示組 | `ui/icons/IconLibraryDialog.tsx`、`MultiStateIconDialog.tsx` | `features/icons/iconLibraryManagement.ts`、`componentGraphics.ts`、`defaultIconLibrary.ts`、`domain/icons/iconLibrary.ts` |
| 樓層群組版面與平面圖切換 | `ui/view/FloorPlanLayoutPanel.tsx`、`FloorPlanViewCard.tsx` | `domain/buildingFloors/buildingFloorButtons.ts`、`buildingFloors.ts`、`domain/layout/floorGroupArtifacts.ts`、`floorGroupFrame.ts`、`floorPlanViews.ts`、`domain/svg/buildFloorPlanNode.ts`、`insertFloorFrame.ts`、`alignFloorFramesToCanvas.ts`、`readFloorArtifacts.ts`、`cleanupInactiveFloorArtifacts.ts` |
| 樓層平面圖底圖 | `ui/floorPlans/FloorPlanLibraryDialog.tsx` | `domain/floorPlans/floorPlanLibrary.ts` |
| BA 斷線 | `ui/device/BaDisconnectTab.tsx` | `features/baDisconnect/createBaDisconnectTags.ts`、`domain/baDisconnect/settings.ts`、`domain/views/baDisconnectView.ts` |
| 案場名稱標籤 | — | `domain/views/siteNameLabel.ts` |
| 預覽（即時／手動、唯讀） | `ui/preview/PreviewPanel.tsx` | `app/hooks/usePreview.ts`、`features/preview/prepareViewPreview.ts`、`createPreviewState.ts`、`drawPreviewSwitchArtwork.ts`、`drawPreviewTagTargets.ts`、`domain/svg/sanitizePreview.ts` |
| SVG 寫入與驗證 | — | `domain/svg/applyModelToView.ts`、`buildComponentNodes.ts`、`validateGeneratedView.ts`、`domain/config/validateFuxaConfig.ts` |
| 配置序列化（保留換行與原始文字） | — | `domain/config/serialization.ts`、`app/lib/parseUpdatedConfig.ts` |
| 共用工具（React-free） | — | `domain/shared/`（`isRecord.ts`、`getErrorMessage.ts`、`chineseVariants.ts`）、`domain/ids.ts`、`app/lib/browserSvgDeps.ts`、`measureSvgBounds.ts` |
| 樣式 | — | `styles/index.css`（匯入順序即層疊順序，請勿任意重排）；`index.css` 為全域基礎樣式 |

## 開發

使用 npm（Node.js 內建）。上述開發指令需在 `fuxaViewEditor/` 目錄執行；若環境已安裝 Yarn，也可將下方指令中的 `npm run` 換成 `yarn`。

## 驗證與建置

```powershell
npm run lint
npm run test
npm run typecheck
npm run check:readme
npm run build
```

`npm run check:readme` 會檢查上方「功能流程索引」列出的路徑仍存在於 `src/`。

Vite 使用相對資產路徑；建置目前會顯示 JavaScript chunk 大於 500 kB 的提醒，不影響建置成功。
