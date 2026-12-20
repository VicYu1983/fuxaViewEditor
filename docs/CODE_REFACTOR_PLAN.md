# fuxaViewEditor 程式碼重構計畫（2026-12-20）

> **基準**：commit `a587d81`（2026-12-17，工作樹乾淨）。
> **基準驗證**：`npx tsc -b --pretty false` 通過、`npx eslint src tests` 通過、`npx vitest run` 96 檔／495 測試通過（約 26.5 秒）。
> **本文件只做分析與規劃，未修改任何程式碼。** 行號為基準 commit 的值，動工前請重新確認。
> **與既有文件的關係**：不覆蓋 `docs/REFACTOR_PLAN.md`（2026-11-04 的重構計畫與完成記錄）與 `docs/EXTRA_SOURCE_OF_TRUTH.md`（`extra` 為唯一來源的架構契約）。三者衝突時，以 `EXTRA_SOURCE_OF_TRUTH.md` 的原則 P1–P8 與不變量 INV-1～INV-12 為準。

---

## 1. 結論摘要

1. **程式碼本身比多數同規模專案健康**：`domain/`、`features/` 對 react／antd／`src/app` 的 import 為 0；`src/ui` 內無 props／state 就地突變、無 render 內副作用；495 個測試、型別與 lint 全綠。
2. **真正的風險是「守門機制缺席」造成的緩慢劣化**，不是某個檔案寫得醜：沒有 CI、沒有 coverage、沒有分層 lint、沒有檔案大小上限。11 月初的重構把 `App.tsx` 從 4721 行降到 1954 行，六週後又長回 2366 行（+21%）；101 次 commit 中有 68 次動到 `App.tsx`。
3. **建議主軸：先補守門（P0），再做零風險修補（P1）與純度整理（P2），最後才碰 UI 結構（P3）。** 全程行為不變，不做大改寫、不換狀態管理套件。
4. **立即可做、且幾乎零風險的三件事**（詳見 P1）：
   - `App.tsx` 內兩份手寫的 used id 收集（`:842-863`、`:1776-1799`）改用已匯出的 `collectUsedIds`（`src/features/tags/createViewComponents.ts:13`）——現況漏收 `component.shapeInnerIds`，`generateId('SHE', …)` 有撞號風險。
   - `App.tsx:1540`、`:1546` 兩處直接 `new XMLSerializer()` 改用 `createBrowserSvgDeps()`（`src/app/lib/browserSvgDeps.ts`）。
   - `App.tsx:987-1010`、`:1317-1318`、`:1409-1410` 的 `parseUpdatedConfig` + `replaceDocument` 與 `commitDocumentEdit` 等價，可直接轉換。
5. **需要使用者決定的事項**見第 10 節（CI、coverage 依賴、type-aware lint、UI 表單擁有權下放，以及三個可能改變可見行為的候選修正）。

---

## 2. 現況量測

### 2.1 分層規模

| 層 | 檔案數 | 行數 | 現況評價 |
| --- | --- | --- | --- |
| `src/domain/**` | 71 | 9,374 | 以純函式為主；少數就地突變與環境相依 |
| `src/features/**` | 23 | 2,259 | React-free、輸入不可變（多先 `structuredClone`）；有重複 helper |
| `src/ui/**` | 25 | 4,555 | 薄呈現層；四個分頁有重複樣板與內嵌業務規則 |
| `src/app/**` | 9 | 426 | store／hooks／lib 分離良好 |
| `src/App.tsx` | 1 | 2,366 | 主要劣化點 |
| `src/styles/**` | 7 | 911 | 已依主題拆分 |
| `tests/**` | 97 | 12,998 | 96 個測試檔、495 個測試 |

`src/features/fuxa/` 與 `tests/features/fuxa/` 為空目錄，應刪除。

### 2.2 `App.tsx` 指標（grep 實測）

| 指標 | 2026-11-04（`REFACTOR_PLAN.md` §11） | 現況 | 趨勢 |
| --- | --- | --- | --- |
| 行數 | 1,984 | **2,366** | +382 |
| `useState`（行） | 約 26 | **33** | 增加 |
| `useMemo`（行） | 11 | **17** | 增加 |
| `commitDocumentEdit(` | — | 21 | — |
| `messageApi.*` | — | 93 | — |
| `catch` | — | 32 | — |
| `for (const` | — | 20 | — |
| `getErrorMessage` | — | 35 | — |
| `setFieldsValue` | — | 10 | — |
| 直接 `new XMLSerializer()` | 1 | **2** | 退步 |
| `dispatchEditor(`／`<Modal`／`render*Form` | 0 | 0 | 維持 |

### 2.3 歷史趨勢（`git log`）

- 專案自 2026-10-23 起共 101 次 commit（10 月 12、11 月 85、12 月 4）。
- `App.tsx` 行數：4721（10-23）→ 4588（10-30）→ 3932 → 2216 → 1954（11-04，重構完成）→ 2095 → 2228（11-05）→ 2305（11-27）→ **2366（12-17）**。
- 觸及次數最高的檔案：`src/App.tsx` 68 次、`docs/EXTRA_SOURCE_OF_TRUTH.md` 15、`src/domain/config/prepareFuxaConfigExport.ts` 13、`src/domain/svg/applyModelToView.ts` 10、`src/ui/view/AutoViewDialog.tsx` 9。
- 結論：**`App.tsx` 與匯出流程是維護熱點，也是最需要守門的地方。**

### 2.4 工具鏈現況

| 項目 | 現況 |
| --- | --- |
| 指令 | `yarn lint`（`eslint .`）、`yarn test`（`vitest run`）、`yarn typecheck`（`tsc -b --pretty false`）、`yarn build`（`tsc -b && vite build`） |
| ESLint | `js.recommended` + `tseslint.recommended`（非 strict、非 type-aware）+ react-hooks + react-refresh |
| tsconfig | `strict`、`noUncheckedIndexedAccess`、`noUnusedLocals`／`noUnusedParameters`、`verbatimModuleSyntax`；`include: ["src","tests"]` |
| CI | **無**（無 `.github/`、無其他 CI 設定） |
| pre-commit | **無**（`.git/hooks` 只有 sample；無 husky／lint-staged） |
| coverage | **無**（無 `@vitest/coverage-v8`、無 `vitest.config.ts`） |
| 分層 lint | **無**（`domain`／`features` 目前 0 違規，但只靠人工維持） |
| 不可變性規則 | **無** `no-param-reassign`、`prefer-const`（`src` 內約 86 個 `let`） |
| 檔案大小上限 | **無**（`src` 有 15 個檔案 > 300 行） |
| 建置風險 | `vite.config.ts` 的 `outDir: '../FUXA/server/view-editor'` + `emptyOutDir: true`，`yarn build` 會清空並覆寫已部署目錄 |

---

## 3. 診斷：跨層問題（依 FP 原則分類）

嚴重度＝對後續維護成本與正確性風險的綜合判斷。所有建議都以「行為不變」為前提。

### 3.1 副作用滲入純邏輯（高）

| 位置 | 問題 | 建議 |
| --- | --- | --- |
| `src/domain/config/prepareFuxaConfigExport.ts:235,241,291,326,329` | 匯出流程直接呼叫 `globalThis.crypto` 與 `Date.now()`，違反「匯出可重複」的原則，也無法在測試中固定 | 沿用既有 `PrepareFuxaConfigExportDependencies` 注入模式，新增 `randomValues`／`now`，由 `fuxaConfigExportDependencies.ts` 傳入 `runtime.crypto`；補「同輸入兩次匯出文字完全相同」的測試 |
| `src/features/icons/iconLibraryManagement.ts:64-71` | 直接使用環境全域 `btoa`；與 `src/domain/floorPlans/floorPlanLibrary.ts:70-77` 的 chunked base64 逐字重複 | 下沉 `domain/shared/bytesToBase64.ts`，兩處共用（呼叫行為不變） |
| `src/domain/floorPlans/floorPlanLibrary.ts:31-45` | `atob`／`btoa` 為環境全域；`readUint32` 用 4 次非空斷言 | 改 `DataView.getUint32(16)`（預設 big-endian，結果相同）、`Uint8Array.from(binary, (c) => c.charCodeAt(0))`；base64 以參數注入 |
| `src/domain/svg/sanitizePreview.ts:29-57` | 回傳 `void` 卻就地刪節點，呼叫端拿到可被突變的活 DOM | 改名 `sanitizePreviewInPlace` 或回傳 `{ doc, removed }` |
| `src/app/lib/measureSvgBounds.ts` | 為量測 `getBBox` 必須 `document.body.append` + `finally remove()` | **不要改**（唯一合理的副作用隔離寫法） |

### 3.2 就地突變輸入／參數（高）

| 位置 | 問題 | 建議 |
| --- | --- | --- |
| `src/domain/svg/buildComponentNodes.ts:80-100,306-307` | `allocateInnerIds` 對傳入的 `component.shapeInnerIds` 做 `push`／索引覆寫；`tests/domain/buildComponentNodes.test.ts:122,209` 已把此突變當成契約 | 改回傳 `{ ids, nextInnerIds }`，由 `applyModelToView.ts:254` 寫回，**並同步更新測試**；若暫不改，至少在函式上標註契約 |
| `src/domain/buildingFloors/buildingFloorButtons.ts:336-351,421,482,486` | `syncBuildingFloorButtons` 直接 `delete view.items[id]`、寫 `view.svgcontent`、寫回 `config.extra`；`removeButtons` 同時做 DOM 移除與 items 刪除 | 先在註解標明「就地寫入呼叫端提供的草稿」；`removeButtons` 拆成 `removeManagedNodes(doc, ids)` 與 `omitItems(view, ids)` |
| `src/domain/devices/deviceTagAddressSort.ts:36-39` | `sortDeviceTagsByAddress(config): void` 逐設備 `device.tags = Object.fromEntries(...)`；呼叫端傳的是 clone（測試已護住來源），但型別看不出「不可重入」 | 改回傳 `FuxaConfig`（內部已是 `Object.fromEntries`），或改名 `applyDeviceTagAddressSort` |
| `src/domain/devices/modbusTcp.ts:86-114` | 先寫 `property.addressCount`（:93-95）才驗證 name 並可能 throw（:96-99）；`:91` 就地新增 `property` | 先純驗證（`assertDeviceParams`），再 `buildPropertyPatch` 產生新 property；**勿順手修 `:69` 的訊息語意**（只檢查型別卻寫「名稱不可空白」） |
| `src/domain/views/viewComponents.ts:130,152`、`viewBackground.ts:49-58`、`syncNavigation.ts:92,99-101`、`view.ts:10-47` | 同一類「保存設定／移除引用」有兩種風格：就地寫入 vs `voiceRepeat.ts:42-57` 的 `structuredClone` 回傳新物件 | 以 `voiceRepeat` 為範本統一「回傳新物件」，呼叫端（`App.tsx:563,571,590,620`、`TagAlarmsTab.tsx:272`）一併調整，屬同一 PR 範圍 |
| `src/features/icons/defaultIconLibrary.ts:42-49` | 就地改寫輸入 config、只回傳 boolean，與其他 features「回傳新 config」的契約不一致（`App.tsx:299` 直接傳入 `parsed.rawConfig`） | 改 `{ config, changed }`，呼叫端改用回傳值（跨層變更） |
| `src/features/views/syncViewTitleText.ts:9-22` | 就地改寫 `view` 並回傳 `void` | 回傳 `{ ...view, svgcontent }`，`App.tsx:569` 改用回傳值 |
| `src/domain/svg/applyModelToView.ts:303`、`buildComponentEntries.ts:19` | `items: { ...view.items }` 只有一層，`property.events` 陣列仍與呼叫端共用（目前無突變） | 加註解說明是不可變契約；改 `structuredClone` 前須確認不影響 `previousItems` 語意 |
| `src/domain/views/buildViewEditorModels.ts:77-153` | `existingTagComponents` 突變傳入的 `unsupported` 陣列（:105,126） | 回傳 `{ components, unsupported }` |
| `src/domain/svg/cleanupInactiveFloorArtifacts.ts:16-36` | 以 `delete` 就地清除 model 五個字典 | 回傳新字典（呼叫端 `applyModelToView.ts:277` 已有 staged model，風險低） |

> 註：`manageTagAlarms`、`manageModbusDevice`、`manageDeviceTags`、`moveDeviceTags`、`createTagsForDevice`、`applyTagFloors`、`iconLibraryManagement` 都是「先 `structuredClone` 再改」，屬可接受的邊界突變，不需改。

### 3.3 重複邏輯與常數分歧（高）

| 候選 | 出現處 | 建議落點 | 風險 |
| --- | --- | --- | --- |
| 已用 SVG／item id 收集 | `App.tsx:842-863`、`App.tsx:1776-1799`、`features/tags/createViewComponents.ts:13-56`（已匯出 `collectUsedIds`）、`features/views/createBlankView.ts:19-44`、`domain/views/siteNameLabel.ts:234-248` | 全部改用 `collectUsedIds`（App 版本漏收 `shapeInnerIds`，也未 `trim()` 檢查 `svgcontent`） | 需先確認兩項行為差異：`view.id` 會多收、`parseSvg` 失敗改為中文錯誤訊息 |
| 調色盤色碼 | `buildComponentNodes.ts:9-12`、`buildComponentEntries.ts:13-16`、`validateGeneratedView.ts:240-242`、`readManagedComponents.ts:5` | `domain/svg/palette.ts` | 低，但須**逐字保留色碼與陣列順序**（順序即輸出位元組） |
| `findSvgElementById` | `readManagedComponents.ts:43-48`、`parseSvg.ts:21-26`、`readMovableTags.ts:87-93`、`buildViewEditorModels.ts:118-119` | 全部改用 `parseSvg.ts` 的匯出 | 低；同時是 O(n·m) 熱點 |
| `itemName(item)` | `readManagedComponents.ts:39-41`、`readFloorArtifacts.ts:38-40`、`readMovableTags.ts:42-44` | `domain/svg/itemName.ts` | 低 |
| `createSvgNode`／`preserveItem` | `buildComponentNodes.ts:49-59`、`buildFloorArtifactNodes.ts:14-24`、`buildComponentEntries.ts:32-40` | `domain/svg/` | 中：屬性插入順序影響 SVG 輸出位元組；兩處守衛條件不同（`isRecord` vs `typeof object && !Array.isArray`），須先統一語意 |
| `floor` 鍵與版面標記 | `applyModelToView.ts:162`、`cleanupInactiveFloorArtifacts.ts:12`、`validateGeneratedView.ts:353`、`prepareFuxaConfigExport.ts:463`、`readFloorArtifacts.ts:44,46,118`、`applyExistingTagLayout.ts:6`、`readMovableTags.ts:4,57`、`buildViewEditorModels.ts:69,70`、`app/lib/measureSvgBounds.ts:16` | `domain/svg/floorArtifactKeys.ts`（`floorKey()`、`FLOOR_LAYOUT_MARKER`、transform 正則） | 低～中；跨層共用須保持 domain 不依賴 app |
| `isBooleanTag`（`['bool','boolean'].includes(...)`） | `App.tsx` 8 處、`features/views/createAutoViews.ts:76-78`、`features/tags/createViewComponents.ts:76`、`domain/views/autoViewComponentPlans.ts:78`、`domain/views/baDisconnectView.ts:19`、`domain/svg/validateGeneratedView.ts:207,221,314` | `domain/tags/index.ts`（與既有 `isCoilTag` 並列） | 低 |
| `normalizeTagName` | `features/tags/createTagsForDevice.ts:23-25`、`features/baDisconnect/createBaDisconnectTags.ts:26-28`、`features/devices/moveDeviceTags.ts:16-18`、`features/devices/manageDeviceTags.ts:52-54`、`manageModbusDevice.ts:23-30` | `domain/tags/tagNames.ts`（含 `collectTagNames(config)`） | 低 |
| 依 id 或 key 找 Tag 項目 | `manageDeviceTags.ts:25-27,83-85`、`moveDeviceTags.ts:29-37` | `domain/tags/findTagEntry.ts` | 低 |
| 告警等級鍵與「依 tagId 找告警」 | `manageTagAlarms.ts:35-39,45,65,78-82,266-270`、`readTagAlarms.ts:9,23-24,42-43,57-58` | `domain/alarms/levels.ts`（避免循環 import） | 低 |
| 樓層分組 | `domain/tags/floor.ts:70-87`、`domain/layout/floorLayout.ts:110-127`（幾乎逐字重複） | 改用既有泛型 `groupByFloor` | 低（`tagFloor.test.ts`、`floorLayout.test.ts` 可護住） |
| 唯一衍生 id 重試 | `features/icons/iconLibraryManagement.ts:146-155,324-336`、`domain/buildingFloors/buildingFloorButtons.ts:378-381` | `domain/ids.ts` 的 `allocateUniqueId(derived, used, crypto)` | 低 |
| 圖示庫「clone → 取代 → 存回」 | `features/icons/iconLibraryManagement.ts:59-61,181-183,258-260,281-287,342-347,371-377` | `domain/icons/` 的 `withIconLibrary`／`updateIconSet` | 低 |
| `writeToolSettings` 形狀 | `gridSettings.ts:70-92`、`floorGroupArtifacts.ts:52-102`、`floorGroupFrame.ts:29-34`、`floorPlanViews.ts:25-30`、`iconLibrary.ts:175-182`、`floorPlanLibrary.ts:104-111`、`baDisconnect/settings.ts:53-61` | 可共用底層，但**必須保留版本 bump 差異**（見 §5.4） | 中 |
| `isRecord` 匯入來源 | 14 檔走 `domain/config/validateFuxaConfig`（re-export）、5 檔走 `domain/shared/isRecord` | 全部改走 `domain/shared/isRecord`，`validateFuxaConfig` 保留 re-export | 極低 |
| 繁簡對照表 | `domain/shared/chineseVariants.ts`（繁→簡）vs `domain/views/autoViewIconMatching.ts:8-29`（簡→繁） | **不建議合併**：方向相反、字集不同，合併會改變配對結果 | 高（維持現狀） |
| `FLOOR_ARTIFACT_NAMES` | `readFloorArtifacts.ts:6-9`（2 個）vs `removeManagedFromView.ts:7-11`（3 個，多 `fuxa_building_floor_button`） | 先釐清「讀取端是否應認得樓層按鈕」，再決定集中範圍 | 高（語意分歧） |

### 3.4 命令式迴圈與可變累加器（中）

| 位置 | 問題 | 建議 |
| --- | --- | --- |
| `src/domain/layout/gridLayout.ts:55-86` | `columnWidths`／`rowHeights` 以 `fill(0)` + 索引指派；`:84` 對每個元件重算前綴和 → O(n·columns) | 以 `reduce` 一次算出寬高 + 前綴和查表，輸出不變 |
| `src/domain/layout/floorLayout.ts:129-227` | 99 行函式含可變 `bounds`／`sections`／`nextTitleY` 累加 | 抽 `computeSectionBounds(entries, titleY, titleFontSize, grid)`（`reduce`），主流程改 `map` + `flatMap` |
| `src/domain/tags/tagViews.ts:23-29,44-52` | 閉包內可變 Map + 每個 item 都 `config.views.find(...)`（O(tags×views)） | 先建 `viewById` Map，`addTagView` 回傳 `[tagId, view]` 由外部 `reduce` 分組 |
| `src/domain/tags/groupMapping.ts:111-119,131-139` | 每個 tag × 每個 keyword 重跑 `toSimplifiedChinese(kw.trim()).toLocaleLowerCase()`；以可變 Map + `push` 累積 | 提供 `normalizeMapping(mapping)` 預先正規化；`buildTagGroupAssignments` 改 `reduce` |
| `src/domain/views/autoViewStateMapping.ts:84` | 每次 `parseTagState` 都重建 `buildStateMatchers`（含排序），而 `buildAutoViewComponentPlans` 對每個 Tag 呼叫一次 | matchers 提到呼叫端建立一次後傳入 |
| `src/domain/views/autoViewIconMatching.ts:83-96` | `forEach` + 可變 `best` | `flatMap` + 取最大 `matchedLength` |
| `src/domain/views/autoViewMapping.ts:142` | `normalizedGroups[matches[0]!]!.tags.push(tag)` | `groupBy` |
| `src/domain/views/viewSize.ts:54-101` | 兩趟迴圈各自 `parseSvg` 同一份 SVG | 單趟回傳新 config |
| `src/domain/views/syncNavigation.ts:74-78,98-101` | `buildNavigationItems` 在 needsSync 與 sync 各算一次 | 傳入已算結果 |
| `src/domain/buildingFloors/buildingFloorButtons.ts:167-215` | 四個函式各自 `Array.from(doc.getElementsByTagName('*'))`，同一 view 最多 4 次全 DOM 掃描 | 一次建立節點清單傳入 |
| `src/features/views/createAutoViews.ts:165-225` | 每個群組重跑兩次全 View SVG 解析（`createBlankView` 與 `createViewComponents` 各一次 `collectUsedIds`），約 2×G×V 次解析 | 迴圈外算一次基底 id Set，後續只累加新產生的 id（須保留「每次都含已建立 view」的語意） |
| `src/features/views/moveManagedComponent.ts:28-39` | `findIndex` 內含 `slice().some()`，O(n²) 且難讀 | 先 `map` 出 floor，再以索引掃描找同 floor 相鄰目標 |
| `src/features/tags/createViewComponents.ts:73-106` | 巢狀 `find` 於 Set 迴圈；`sequence` 以可變變數累加 | `new Map(tags.map(...))` + `map((tag, i) => ({ seq: baseSeq + i + 1 }))`（id 產生順序不變） |
| `src/features/devices/moveDeviceTags.ts:96-112` | 以 `while` + 就地 `record.name = to` 完成改名 | 抽 `resolveUniqueTagName(base, used)` 純函式，主流程改 `map` |
| `src/features/floors/applyTagFloors.ts:17-40` | 「計算變更集合」與「就地寫入」混在同一次迴圈 | 拆 `const changed = assignments.flatMap(...)` 後再寫入 |
| `src/domain/tags/batch.ts:37-86` | `parseTagBatchInput` 以可變 `nextAutoAddress` + `push` 累積（位址自動遞增本質有狀態） | 可接受；`getNextAvailableAddress` 可改 `reduce(max)` |

### 3.5 過長函式與深層巢狀（中）

| 位置 | 問題 | 建議 |
| --- | --- | --- |
| `src/features/views/createAutoViews.ts:84-248` | 單一函式 165 行、5 種職責；`next.hmi.views` 每圈 `push` 後又整個 `filter`（:176-179），O(n²) 且語意隱晦 | 拆 `toViewGroups` → `buildAutoViews`（回傳 `{ models, viewIds, addedTagCount, allPlans }`） |
| `src/domain/views/autoViewComponentPlans.ts:204-341` | 137 行同時做分組、圖示選擇、狀態綁定、警告收集；`:264,272,287` 三處 `as IconLibraryEntry & {...}` 斷言 | 拆 `groupTagEntries`／`selectIcon`／`planComponents`，並以 `switch (iconType)` 做一次 narrowing |
| `src/domain/svg/validateGeneratedView.ts:148-343` | `validateManagedComponent` 內嵌 `validateMultiStateComponent`（:252-341）並重宣告同名參數 | 提為模組層級函式並傳入明確參數；`:428` 的 `void view` 參數直接移除 |
| `src/features/icons/componentGraphics.ts:94-185` | 90 行、4 分支、3 組重複 delete 清單 | 以解構產生無圖示欄位的基底物件（pair 分支須保留 `invertIconState`） |
| `src/domain/alarms/manageTagAlarms.ts:127-183` | 57 行做文字更新、toast action 補建、計數；`updated`／`toastMessagesAdded` 為可變累加器 | 抽 `updateLevelTexts`、`ensureToastMessageAction`，主體改 `map` + `filter(Boolean).length` |
| `src/domain/buildingFloors/buildingFloorButtons.ts:373-423` | `appendFloorButtons` 72 行，內含 ID 重試迴圈 | 抽 `allocateUniqueButtonId(allocateId, isUsable)` |
| `src/features/baDisconnect/createBaDisconnectTags.ts:52-61,118-125` | 同檔重複掃描設備 Coil 位址 | 抽 `collectDeviceCoilAddresses(device): Map<number, string>` |
| `src/features/preview/prepareViewPreview.ts:80-82,119-121` | `profile`／`width`／`height` 重算兩次 | 抽 `readCanvasSize(view)` |
| `src/App.tsx:2039-2095` | 五層巢狀三元（footer 與 onOk 各一組） | 抽 `renderProjectManagerFooter()`／`getProjectManagerOkHandler()` 或改 `switch` |
| `src/ui/view/ManagedComponentCard.tsx:234-297` | `icon-multi` 區塊在 `group.items.map` 內巢狀 80 行 | 拆 `ComponentRow` + `MultiStateBindings` 子元件 |
| `src/ui/icons/IconLibraryDialog.tsx:135-239,242-250` | 三層巢狀三元 | 抽 `IconTypeFields` 與 `canAddIcon(draft)` 純函式 |

### 3.6 型別安全漏洞（中）

| 位置 | 問題 | 建議 |
| --- | --- | --- |
| `src/domain/icons/iconLibrary.ts:67-138` | `Array.isArray(icons)` 把 `unknown` 收斂成 `any[]`，`icons.map`（:122）與 `icon.states.map`（:130）完全未受型別檢查 | 以區域 type guard 收斂（`const entries: unknown[] = icons`），並把「驗證（throw）」與「正規化（clone）」拆兩段 |
| `src/domain/buildingFloors/buildingFloorButtons.ts:51` | 只檢查 value 皆為非空字串就 `as Record<string, string>`，未檢查 key，且物件仍與原 config 共用參考 | `Object.fromEntries(Object.entries(targetIds).map(([k, v]) => [k, String(v)]))` |
| `src/domain/config/prepareFuxaConfigExport.ts:588` | `JSON.parse(text) as FuxaConfig` 對未驗證 JSON 斷言 | 走既有 `validateFuxaConfig` |
| `src/domain/baDisconnect/settings.ts:34-41` | 同一欄位 3 次 `as number`（`Number.isSafeInteger` 不會收斂 `unknown`） | 明確 `typeof address !== 'number' \|\| !Number.isSafeInteger(address) \|\| address < 0 \|\| address > 65535` |
| `src/domain/views/siteNameLabel.ts:146` | `;(view.items as Record<string, unknown>)[id] = …` | 先 `if (!isRecord(view.items)) view.items = {}` 後以窄化變數寫入 |
| `src/domain/views/syncNavigation.ts:99` | 對 `unknown` 做 `as Record<string, unknown>` | 改 type guard |
| `src/domain/svg/readManagedComponents.ts:124` | `Number(node.getAttribute('data-fuxa-state-priority'))` 對缺屬性得 `0`（`Number(null)`），靜默排序 | 明確 `?? Number.MAX_SAFE_INTEGER` 或加註解說明 |
| `src/domain/floorPlans/floorPlanLibrary.ts:31-45` | 4 個非空斷言（`bytes[offset]!`） | 改 `DataView` |
| `src/domain/tags/batch.ts`、`deviceManagement.ts`、`tags/floor.ts` | 多處 `as` 斷言（Set 檢查後、filter 後） | 改型別守衛 `isTemplate`／`filter(isDefined)` |
| `src/ui/icons/IconLibraryDialog.tsx:124` | `setIconType(event.target.value)` 未定型別 | 收斂為 union |

### 3.7 UI 層的業務邏輯與重複樣板（中）

**可下沉到 `domain/`、`features/` 的純邏輯**（皆可補 node 單元測試）：

- `ui/device/TagAlarmsTab.tsx:92-95,104-112,121-128,133-139,322-325,344`：選取解析（`tags.find` 逐 id 查找 + `includes` 皆 O(n·m)）、語音預設值、搜尋比對、送出條件（`canSubmit`／`tagAlarmTargetsMissing` 是業務規則）。
- `ui/device/TagCreateTab.tsx:41-45,82-122`：重複名稱／空白超長／重複位址三組驗證全在 `useMemo` 內。
- `ui/device/TagAddTab.tsx:54-71,104-117`：可見 Tag 收集；為了下拉選單偽造 `GeneratedComponent` 物件。
- `ui/device/BaDisconnectTab.tsx:36-50,67-95,114-120`：`buildInitialRows`、站名唯一性 while 迴圈、建立後對帳。
- `ui/view/AutoViewDialog.tsx:66-84,122-154,175-192,198-209`：`viewPlans` 以 `.concat(ternary)` 組裝、matched／unmatched 兩段重複的 `map→filter→filter`、`willCreateCount`／`excludedTagCount` 推導。
- `ui/view/ManagedComponentCard.tsx:66-85,241-264`：`tagOptions`／`stateTagOptions` 純資料轉換。
- `ui/device/DevicesTab.tsx:118-136,193-196,230-251`：重複名稱摘要、`moveTargets` 轉換、兩個整數範圍 validator。
- `ui/icons/IconLibraryDialog.tsx:242-250`、`ui/floorPlans/FloorPlanLibraryDialog.tsx:21-24`、`ui/view/FloorPlanLayoutPanel.tsx:37-39`（`roundToTenth` 與 `App.tsx:948-949` 重複）。

**重複樣板（建議抽共用元件）**：

- 四份「搜尋字串小寫比對」：`TagAlarmsTab.tsx:121-128`、`FloorsTab.tsx:31-38`、`TagAddTab.tsx:54-71`、`DeviceTagManager.tsx:43-50` → `domain/tags/search.ts` 的 `matchesTagQuery(fields, query)`。
- 四份「全選可見／半選」：`TagAlarmsTab.tsx:145-164,320-331`、`FloorsTab.tsx:48-57,110-119`、`TagAddTab.tsx:86-95,163-170`、`DeviceTagManager.tsx:64-69,111-118` → `toggleIds(current, ids, checked)` + `<SelectAllCheckbox>`。
- 五段相同的 `try { … onDocumentEdit(parseUpdatedConfig(…)) } catch { onNotify('error', …) }`：`TagAlarmsTab.tsx:173-282` → `runAlarmEdit(label, fn)`。
- 三個「選目標 → 確認」對話框：`BatchMoveDialog`／`ComponentMoveDialog`／`DeviceTagMoveDialog` → `<MoveTargetDialog>`。
- `GridSettingsCard.tsx:19-142` 九個近乎相同的 `<label><Text/><InputNumber/></label>` → 欄位描述陣列 + `<NumberField>`（`min`／`max`／`step`／`precision` 逐一保留）。
- `TagAlarmsTab.tsx:141-143`、`TagCreateTab.tsx:127-129`、`TagAddTab.tsx:78-80` 以 effect 把衍生狀態回報父層 → 讓分頁自帶 footer，或用 `useImperativeHandle` 一併暴露 `status`。

**其他值得修的細節（低）**：`ManagedComponentCard.tsx:341` 用 `window.confirm`（其餘刪除走 `Modal.confirm`）；`ManagedComponentCard.tsx:305` 的 `Space direction`、`DevicesTab.tsx:118,120` 的 `Alert message` 為 antd v6 棄用屬性；`AutoViewDialog.tsx:314` 文案含字面反引號；`BaDisconnectTab.tsx:102` 的 `\|\| row.tagId` 為死條件；`PreviewPanel.tsx:34-43` 的 `selectedTag` 不隨 `preview` 變更重置；`DeviceTagManager.tsx:37,58-62` 刪除 Tag 後未清理 `selectedIds`；`FloorsTab.tsx:172-184` 非受控 `Input` + `key` 在 blur 後可能殘留未正規化文字；`IconLibraryDialog.tsx:63-78,109`、`FloorPlanLibraryDialog.tsx:43-48`、`MultiStateIconDialog.tsx:96` 的 `void`／`await` 未接 catch（契約是 `Promise<boolean>`）。

### 3.8 狀態、歷史與非同步語意風險（高，需決策）

| 位置 | 問題 | 建議 |
| --- | --- | --- |
| `src/app/hooks/useFuxaHost.ts:54-61` | `await loadProject(parsed)` 之後直接寫 `revisionRef.current = revision` 並 `setStatus('ready')`，沒有 sequence 守衛；`App.tsx:290-316` 的 `replaceWorkspace` 內部有 `workspaceLoadSequence` 會提前 return，但 hook 仍可能用**舊 revision** 同步 | 讓 `loadProject` 回傳是否實際載入，僅在 true 時才寫 `revisionRef`／`setStatus('ready')`；補競態測試。**屬行為修正，需使用者同意** |
| `src/App.tsx:474-477` | 非 dirty 匯出（`!prepared.dirty`）仍呼叫 `resetEditor`，使用者按「另存」就失去全部 undo | 先確認是否為預期行為；修法 `if (prepared.dirty) resetEditor(...)` 屬**可見行為變更** |
| `src/app/store/editorHistory.ts:67-75` | `document-edit` 沒有 `edit`（:52）那樣的 identity guard；「開啟 Tag 編輯器直接按儲存」會產生一筆 history 並設 dirty | **不可在 reducer 靜默加 guard**（會改變 dirty 語意），需先補測試再由使用者決定 |
| `src/app/hooks/useConfigEdit.ts:25`、`src/App.tsx:2146` | `nextModels` 與 `onDocumentEdit` 閉包綁 render 快照；目前每個 handler 只 dispatch 一次故無 bug，但同一 handler 連續兩次 dispatch 會靜默覆蓋 models | 加註解，或在 hook 內以 ref 取得最新 models |
| `src/App.tsx:589-601,619-625` | 預覽已算好 `deleted`／`fallbackView`／`referenceCount`，`onOk` 又重算一次 `deleteView` | 抽 `planDeleteView(config, viewId)` 回傳 discriminated union，兩處共用 |
| `src/App.tsx:1191-1208,1245-1262`、`1222-1228,1275-1281` | 唯讀引用掃描與「移除被引用元件」兩段逐字重複 | 搬到 `features/devices/`：`describeReadonlyTagReferences`、`removeReferencedComponents`，並補測試 |
| `src/App.tsx:1105-1112,1298-1305,1416-1423` | 三份相同的 7 欄位空表單 | 抽 `EMPTY_DEVICE_FORM_VALUES`；**不可改用 `readDeviceFormValues({})`**（回傳 `enabled: false`，與現況 `enabled: true` 不同） |
| `src/App.tsx:727-737,739-750` | `findEditableTargetView` + 相同文案重複 | 抽 `resolveMoveTargetView()` |
| `src/App.tsx:1722-1746,1800-1825` | 兩段同構的「`new Set(modifiedViewIds)` → 迴圈 add + `nextModels.set`」 | 抽 `applyMultiStateIconChange(models, modifiedViewIds, iconSetId, mapComponent)` |
| `src/App.tsx:1392-1400,1837-1857` | 刪設備前的關聯 View 掃描、多狀態使用處掃描（純資料運算留在元件） | 搬 `features/`，補 node 測試 |
| `src/App.tsx:266-272,492-497` | 專案名稱推導重複，且 fallback 不同（`'新專案'` vs `normalizeProjectName(file.name) \|\| '新專案'`） | 抽 `resolveProjectName(rawName, fallback)` |
| `src/app/hooks/usePreview.ts:45-50,57-62` | snapshot 重複建兩次 | 抽 `buildSnapshot()` |

### 3.9 錯誤處理與測試契約（低～中）

- `src/domain/svg/readManaged.ts:41-46` 以 catch 轉成 `error: string` 欄位，呼叫端 `buildViewEditorModels.ts:206-209` 再寫入 `errors`——形狀可接受，但 `:72` 回傳的 `doc` 是可被呼叫端突變的活 DOM，建議標註唯讀。
- `src/domain/alarms/manageTagAlarms.ts:278` 的 `closedLevels: undefined` 會留下 `undefined` 鍵（`structuredClone` 保留、`JSON.stringify` 丟棄，`Object.keys` 會看到）→ 改解構 `const { closedLevels: _drop, ...rest } = existing`。
- `src/features/floors/updateFloorGroupFrame.ts:20` 以 `JSON.stringify` 比較設定（對 key 順序敏感）→ 改結構相等比較前須確認不改變 `changed` 結果。
- `src/domain/config/prepareFuxaConfigExport.ts:414-420` 混用 `&&`／`||` 無括號 → 抽具名 predicate。
- 測試中 47 個檔案使用 `as unknown as`（`buildComponentNodes.test.ts` 8 次、`buildComponentEntries.test.ts` 8 次）；其中 `tests/app/useConfigEdit.test.tsx:16-17` 以錯誤欄位名建立模型（`{ id, components: [], grid: {} }`，但 `ExportViewModel` 實際為 `viewId`，見 `src/domain/svg/validateGeneratedView.ts:36`），型別錯誤被 cast 蓋掉。

---

## 4. 分區健康度與「不需動」的部分

以下已經符合原則，**重構時應保留**，避免過度改動。

**`src/app/**`**：`editorHistory.ts` 完全不可變、undo／redo 正確丟棄分支；`parseUpdatedConfig.ts`、`browserSvgDeps.ts` 的 I/O 隔離得當；`usePreview.ts:32-40` 由 snapshot 衍生 `preview`／`stale`，未重複存 state；`App.tsx:723` `handleMoveComponent` 有 reference no-op guard；`FloorPlanLayoutPanel` 只在 `finishDrag` 呼叫 `onMoveTag`（一次拖曳＝一筆 history）。

**`src/domain/**`**：`applyModelToView.ts:296-333`（純核心 + 邊界寫回）是正確範式；`prepareFuxaConfigExport.ts:481-496` 未修改時直接回傳 `originalText`（位元組與換行策略原樣保留）是往返安全的關鍵；`serialization.ts` 的換行偵測單純正確；`config/toolSettings.ts` 集中 `extra.fuxaSetting` 存取（`TOOL_SETTINGS_VERSION = 2`）；`viewComponents.ts:204-253` `reconcileManagedComponents` 純函式、職責單一；`deviceTagAddressSort.ts:15-24` 以 `index` 裝飾達成穩定排序（**任何重構都不得移除 `left.index - right.index` tie-breaker**）；`modbusTcp.ts:158-199` 先算完整 plan 再寫入（位移具原子性）；`buildingFloorButtons.ts` 的 `Parser`／`serialize`／`allocateId` 注入；`shared/*` 三檔乾淨。

**`src/features/**`**：分層 0 違規；`findTagReferences.ts`（22 行）純 `flatMap`／`filter`；`moveComponentsBetweenViews.ts` 以 discriminated union 回傳計畫；`createPreviewState.ts:20-28` 唯一 try/catch 且把例外轉為 `error` 欄位；`createBlankView.ts:35-41`、`createViewComponents.ts:33-39`、`iconLibraryManagement.ts:231-236` 保留 `{ cause }` 未吞錯。

**`src/ui/**`**：`src/ui` 內 `push`／`splice`／`sort` 為 0（僅兩處對新建陣列 `unshift`）；無 render 內副作用，通知一律走 `onNotify`；`PreviewPanel.tsx:90` 的 `dangerouslySetInnerHTML` 內容由 domain `sanitizePreview` 處理；`EditorHeader`、`ViewSidebar`、`FloorPlanViewCard`、`ViewNameDialog`、`ProjectManagerDialog`、`DeviceTagMoveDialog` 為薄呈現層。

---

## 5. 不可違反的約束（踩雷清單）

1. **不要跑 `yarn build`**：`vite.config.ts` 的 `outDir: '../FUXA/server/view-editor'` + `emptyOutDir: true` 會清空並覆寫已部署的 FUXA 目錄。要驗證建置請用 `npx vite build --outDir .tmp-build --emptyOutDir`。
2. **匯出決定性**：id 配置順序（`applyModelToView.ts:210-217` 的 `svg` → `SHE` → `svg`）、調色盤色碼與順序、SVG 節點屬性插入順序、未修改時的原始文字與換行策略，都是輸出位元組的一部分。集中常數或改寫產生器時，必須用 fixture 做匯出文字 diff 驗證「位元組不變」。
3. **`EXTRA_SOURCE_OF_TRUTH.md` 的原則與不變量**：P1–P8 與 INV-1～INV-12（`extra` 為唯一來源、SVG 每次重建、只動受管元件、未知鍵保留、匯出可重複可往返、驗證失敗不產檔、版本不降級）。改動匯出前先走該文件 §13 的六步檢查清單。
4. **`toolSettings` 版本 bump 差異不可統一**：只有 `gridSettings.ts:70-92` 會 bump `nextToolSettingsVersion`，`floorGroupArtifacts.ts:101`、`floorGroupFrame.ts:30-33`、`floorPlanViews.ts:56`、`iconLibrary.ts:179`、`floorPlanLibrary.ts:108`、`baDisconnect/settings.ts:55` 都不 bump。這是既有行為差異，不是 bug。
5. **繁簡對照表不可合併**：`shared/chineseVariants.ts`（繁→簡）與 `autoViewIconMatching.ts:8-29`（簡→繁）方向相反、字集不同。
6. **`Form` 與 `destroyOnHidden`**：11 個對話框全部使用 `destroyOnHidden`，而 `Form.useForm` 實例全部在 `App.tsx`（`src/ui` 內 0 個），`App.tsx` 有 10 處 `setFieldsValue`（:510, 1101, 1105, 1123, 1133, 1298, 1321, 1416, 1467, 1484）。現況可運作是因為 rc-field-form store 跨卸載保留且未傳 `initialValues`；一旦有人加上 `initialValues` 或 `preserve={false}`，首次開啟就會被清空。**這是 UI 拆分最容易靜默壞掉的地方。**
7. **React Compiler 已啟用**（`vite.config.ts` 的 `reactCompilerPreset`）＋ `eslint-plugin-react-hooks`。新 hooks 必須符合 Rules of Hooks；不要為了「優化」手動加 `useMemo`／`useCallback`。
8. **錯誤訊息字串是測試契約**：重構不得順手統一措辭（例如 `modbusTcp.ts:69` 的訊息語意與檢查不一致）。
9. **`domain/`、`features/` 必須維持 React-free**，且 `features/` 不得依賴 `src/app/**`（SVG runtime 以參數注入）。
10. **部分檔案含中文字串**，編輯時避免會改編碼的工具。

---

## 6. 分階段計畫

每階段獨立 commit，結束時必須通過：`npx tsc -b --pretty false`、`npx vitest run`、`npx eslint src tests`。P3 起加上第 8 節的瀏覽器煙霧測試。任一階段出現行為差異就回退該 commit，不往下做。

### P0：守門機制（不改任何執行期行為）

| 項目 | 內容 | 需使用者同意 |
| --- | --- | --- |
| CI | `.github/workflows/ci.yml`：`push`／`pull_request` → Node 24 + `yarn install --frozen-lockfile` → `yarn typecheck` → `yarn lint` → `yarn test`，加 `concurrency` 取消舊 run。**不放 `yarn build`** | 是（新增 repo 設定） |
| 分層 lint | `eslint.config.js` 新增 `no-restricted-imports`：`domain`／`features` 禁 `react`／`antd`／`src/app`／`src/ui`；`domain/shared` 禁反向依賴其他 domain 子目錄 | 否（現況 0 違規） |
| 不可變性 lint | `prefer-const: error`、`no-param-reassign: ['error', { props: false }]`（先不開 `props`，domain 既有約 15 處就地改 config）、`no-restricted-globals` 於 `domain`（`crypto`／`Date`／`console`／`window`／`document`，`svg/parseSvg` 例外） | 否（先以 warn 引入亦可） |
| 大小上限 | `max-lines: ['warn', { max: 600 }]`、`complexity: ['warn', 20]`；`App.tsx` 列為已知例外並設 2400 現況上限 | 是（例外清單） |
| 文件索引檢查 | 零依賴 node 腳本：檢查 `README.md` 功能流程索引中的路徑是否存在 | 否 |
| 刪除空目錄 | `src/features/fuxa/`、`tests/features/fuxa/` | 否 |

驗收：`yarn lint` 綠、CI 在 PR 上跑、三個指令可在 1 分鐘內完成。風險：低。

### P1：零風險修補（行為不變、逐項可驗證）

1. `App.tsx:842-863`、`:1776-1799` 改用 `collectUsedIds`（**先確認 `view.id` 多收與 `parseSvg` 失敗訊息兩項差異**）。
2. `App.tsx:1540`、`:1546` 改用 `createBrowserSvgDeps()`；`:1003`、`:1079` 手組的 `{ Parser: DOMParser, crypto: window.crypto }` 抽 `createBrowserSvgParserDeps()`。
3. `App.tsx:987-1010`、`:1317-1318`、`:1409-1410` 的 `parseUpdatedConfig` + `replaceDocument` 轉 `commitDocumentEdit`（`App.tsx:475` 為條件式，不可轉）。
4. `isRecord` 匯入來源統一走 `domain/shared/isRecord`。
5. 集中重複 helper（依 §3.3 的「低風險」列）：`itemName`、`findSvgElementById`、`isBooleanTag`、`normalizeTagName`／`collectTagNames`、`findTagEntry`、告警等級鍵、`PALETTES`、`floorKey`／`FLOOR_LAYOUT_MARKER`、`bytesToBase64`、`groupByFloor` 取代 `groupComponentsByFloor`。
6. `App.tsx` 內重複樣板：`EMPTY_DEVICE_FORM_VALUES`、`resolveMoveTargetView()`、`resolveProjectName()`、`applyMultiStateIconChange()`、`usePreview` 的 `buildSnapshot()`、`const detail = getErrorMessage(error)` 14 處內聯、`config.views.find` 5 處改 `viewNameById` Map。
7. README 索引修正：`features/fuxa/useFuxaHost.ts` → `app/hooks/useFuxaHost.ts`（:96）、`features/preview/usePreview.ts` → `app/hooks/usePreview.ts`（:112）；補上 `domain/buildingFloors/*`、`domain/svg/*`、`domain/views/autoView*`、`domain/layout/floor*`、`domain/floorPlans/*`、`features/baDisconnect/*`、`ui/floorPlans/*`、`ui/view/FloorPlan*`、`ui/device/BaDisconnectTab.tsx`、`app/lib/*`。

驗收：新增 domain／features 測試 ≥ 15 個；`App.tsx` 減少約 150–250 行；既有 495 測試不變且通過。風險：低。

### P2：純度與副作用注入（行為不變，但需測試護欄）

1. `prepareFuxaConfigExport.ts` 注入 `randomValues`／`now`；新增「同輸入兩次匯出文字完全相同」測試。
2. 突變契約整理（依 §3.2）：`sortDeviceTagsByAddress` 回傳新物件、`modbusTcp.updateModbusTcpDevice` 先驗證後寫入、`syncViewTitleText` 與 `defaultIconLibrary` 回傳新物件、`buildViewEditorModels` 回傳 `unsupported`、`cleanupInactiveFloorArtifacts` 回傳新字典、`viewComponents`／`viewBackground`／`syncNavigation`／`view.ts` 統一為「回傳新物件」（呼叫端一併調整）。
3. `buildComponentNodes.allocateInnerIds` 改回傳 `{ ids, nextInnerIds }`（**同步更新 `tests/domain/buildComponentNodes.test.ts:122,209`**）。
4. 型別安全（依 §3.6）：`iconLibrary` 的 `any[]`、`buildingFloorButtons` 的 `as Record`、`prepareFuxaConfigExport:588` 的 `JSON.parse as`、`baDisconnect/settings` 的 `as number`、`siteNameLabel:146`、`syncNavigation:99`、`readManagedComponents:124`、`floorPlanLibrary` 的非空斷言。
5. 迴圈改寫（依 §3.4）：`gridLayout` 前綴和、`floorLayout` reduce、`tagViews` Map、`groupMapping` 預先正規化、`autoViewStateMapping` matchers 外提、`viewSize` 單趟、`syncNavigation` 傳入已算結果、`buildingFloorButtons` 節點清單一次建立、`createAutoViews` 迴圈外算基底 id Set、`moveManagedComponent`、`createViewComponents`、`moveDeviceTags`。
6. 函式拆分（依 §3.5）：`createAutoViews`、`autoViewComponentPlans`、`validateGeneratedView`、`componentGraphics`、`manageTagAlarms`、`appendFloorButtons`、`prepareViewPreview`。

驗收：所有受影響模組有對應測試；匯出 fixture diff 為空（位元組不變）。風險：中（匯出決定性、測試契約變更）。

### P3：UI 拆分與表單擁有權（高風險，需煙霧測試）

1. 對話框自建 `Form.useForm()`，改收 `initialValues` + `key={editingId}`，`onSave(values)` 不變，`App.tsx` 的 10 處 `setFieldsValue` 全部移除（涉及 `DeviceTagEditDialog`、`ViewNameDialog`、`ViewSettingsDialog`、`DevicesTab`）。**必須先補「開啟對話框 → 表單帶初值」回歸測試。**
2. 業務邏輯下沉（依 §3.7 清單）並補 node 測試。
3. 共用 UI 樣板：`<SelectAllCheckbox>`、`<NumberField>`、`<MoveTargetDialog>`、`runEdit`、`<FloorInput>`、`<TagSearchInput>`。
4. 元件拆分：`ManagedComponentCard` → `ComponentRow` + `MultiStateBindings`；`AutoViewDialog`；`TagAlarmsTab`（515 行）；`IconLibraryDialog`。
5. state 下放（分批，每批一 commit）：`tagCreate*` → `TagCreateTab`、`tagAlarm*` → `TagAlarmsTab`、`batch*` → `TagAddTab`、圖示表單 → `IconLibraryDialog`、設備選取 → `DevicesTab`。頂層只保留跨區塊共享 state。
6. 修低風險細節：`window.confirm` → `Modal.confirm`、antd v6 棄用屬性、`AutoViewDialog:314` 文面反引號、`BaDisconnectTab:102` 死條件、`PreviewPanel` 的 `selectedTag` 重置、`DeviceTagManager` 刪除後清理選取、`FloorsTab` 的 `FloorInput`、未接 catch 的 `void`／`await`。

驗收：`App.tsx` < 1200 行、`useState` < 20；煙霧測試全數通過；UI 測試新增 ≥ 6 檔。風險：**高**。

### P4：測試與文件補齊

1. 補齊 25 個無直接測試的模組，優先順序：`domain/views/siteNameLabel.ts`（248 行，牽涉 INV-5／INV-6，目前只在 `tests/domain/floorPlanViews.test.ts` 當資料字串出現）、`app/hooks/useFuxaHost.ts`（載入專案、同步衝突拒絕、同步回寫未測）、`app/hooks/usePreview.ts`（debounce 與 `prepareViewPreview` 管線未測）、`app/lib/measureSvgBounds.ts`（唯一完全未執行的 app/lib，量測失敗會讓匯出拋錯）、`domain/shared/isRecord.ts`、`features/tags/createAutoViewComponents.ts`、`features/preview/createPreviewState.ts`、`app/lib/parseUpdatedConfig.ts`（錯誤路徑）、`ui/view/ViewSettingsDialog.tsx`、`ui/device/ProjectManagerDialog.tsx`。
2. 補 INV-11（驗證失敗不產檔）測試；`EXTRA_SOURCE_OF_TRUTH.md` §9.1 要求的 golden 比對與屬性式檢查目前**未實作**（現有回歸只靠 `componentRoundTrip.test.ts`、`syncRoundTrip.test.ts` 與 4 個 fixture）；INV 編號目前只出現在 5 個測試檔。
3. 測試輔助收斂：16 個測試檔各自定義 `class TestElement` → `tests/helpers/svgStub.ts`（或直接改用 jsdom）；`fakeParser` 4 份 → `tests/helpers/`；fixture 讀取兩套（`parseFuxaConfig.test.ts:11` 用 `__dirname`，`tests/helpers/fuxaRoundTrip.ts:12-14` 用 `process.cwd()`）統一；13 檔重複 `afterEach(cleanup)`、7 檔重複 `ResizeObserverStub` 收進 `tests/setup.ts`；`ViewSidebar.test.tsx:43` 改以 role／text 斷言。
4. 型別謊言修正：`tests/app/useConfigEdit.test.tsx:16-17` 的 `ExportViewModel` 欄位名錯誤。
5. 文件同步：`docs/REFACTOR_PLAN.md` §11／§12 更新（App.tsx 1984 → 2366、`useState` 26 → 33、`dispatchEditor` 已不存在、§12-E 的 jsdom／testing-library 已安裝且有 11 個 UI 測試檔、測試數 303 → 495、§12-D 行號、§12-J 仍有 25 個模組無測試、驗證指令 `npx eslint src tests` vs `package.json` 的 `eslint .`）；`EXTRA_SOURCE_OF_TRUTH.md` §3.1 補上 `baDisconnect`（`domain/baDisconnect/settings.ts:9`）與 `floorPlans`（`domain/floorPlans/floorPlanLibrary.ts:10`）兩個鍵；`tests/fixtures/README.md` 補 `real-components.json`。
6. `.gitignore` 補 `coverage/`；評估 `tests/fixtures/旭峰建設.json`（242 KB、非 ASCII 檔名）的跨平台風險。

驗收：domain／features／app 覆蓋率達門檻（先量基準再定）；INV-1～INV-12 每條都有對應測試。風險：低。

---

## 7. 守門機制（讓專案長期維持理想狀態）

### 7.1 ESLint（只改 `eslint.config.js`，不需新依賴）

```js
{
  files: ['src/domain/**/*.ts', 'src/features/**/*.ts'],
  rules: {
    'no-restricted-imports': ['error', {
      patterns: [
        { group: ['react', 'react-dom', 'react/*', 'antd', '@ant-design/*'],
          message: 'domain/features 必須保持 React-free。' },
        { group: ['**/app/**', '**/ui/**'],
          message: 'domain/features 不得依賴 app/ui；SVG 與亂數請以參數注入。' },
      ],
    }],
    'no-restricted-globals': [
      { name: 'crypto', message: '請以參數注入。' },
      { name: 'Date', message: '請以參數注入 now()。' },
      { name: 'console', message: 'domain/features 不得直接輸出。' },
      { name: 'window', message: 'domain/features 不得直接存取 window。' },
      { name: 'document', message: 'DOM 請透過注入的 Parser/serialize 存取。' },
    ],
  },
},
{
  files: ['src/**/*.{ts,tsx}'],
  rules: {
    'prefer-const': 'error',
    eqeqeq: ['error', 'always'],
    'no-param-reassign': ['error', { props: false }],
    'no-console': ['warn', { allow: ['warn', 'error'] }],
    'max-lines': ['warn', { max: 600, skipBlankLines: true, skipComments: true }],
    complexity: ['warn', 20],
  },
},
```

- 例外需逐行 `// eslint-disable-next-line` 並寫理由（例如 `domain/floorPlans/floorPlanLibrary.ts` 的 base64、`app/lib/measureSvgBounds.ts` 的 DOM 量測、`domain/svg/parseSvg.ts` 的 `DOMParser`）。
- type-aware 規則（`tseslint.configs.recommendedTypeChecked` + `parserOptions.projectService`）可抓到 `iconLibrary.ts` 的 `any[]` 與 `no-floating-promises`，建議**先以 `warn` 引入**，避免一次性淹沒。
- `src/ui/**` 可再加：禁止 `message`／`Modal.confirm`／`notification`（通知只走 props）、禁止 `window.confirm`。

### 7.2 測試門檻

- 新增 `vitest.config.ts`（`environment: 'jsdom'`、`globals: true`、`setupFiles: ['tests/setup.ts']`）與 `@vitest/coverage-v8`；coverage 範圍先限 `src/domain/**`、`src/features/**`、`src/app/**`，**先跑一次量基準再定門檻**（建議起點 lines／functions／statements 80%、branches 70%）。
- 規則：新 `domain`／`features` 模組必須有同名測試；會突變輸入的函式要有「輸入不被改動」測試（範本：`tests/domain/deviceTagAddressSort.test.ts:47-56`）；每個 `sort`／`compare` 要有穩定性測試（同值、空白、無效三態）。

### 7.3 漂移儀表（建議）

一個零依賴腳本（`yarn report`）輸出：`App.tsx` 行數與 `useState`／`useMemo` 數、> 300 行的檔案清單、無直接測試的模組數、README 索引失效路徑數。每月或每個 release 記錄一次，用來早期發現 §2.2 的劣化趨勢。

### 7.4 PR 檢查清單

1. `typecheck`／`lint`／`test` 綠。
2. 新增 `domain`／`features` 模組附測試。
3. 改動匯出 JSON／SVG → 走 `EXTRA_SOURCE_OF_TRUTH.md` §13 六步（文件 → `extra` 鍵契約 → id 規則 → `simulateFuxaRoundTrip` + INV-2／INV-3 → `version`+1 與舊 fixture → 9.2 手動驗證）；新增 `extra` 鍵同步更新 §3.1 表。
4. README 功能流程索引同步。
5. 未對部署目錄執行 `yarn build`。

---

## 8. 驗證指令與煙霧測試

**指令**（每階段必跑）：

```powershell
npx tsc -b --pretty false
npx vitest run
npx eslint src tests
# 需要驗證建置時（不可用 yarn build）：
npx vite build --outDir .tmp-build --emptyOutDir
```

**瀏覽器煙霧測試**（P3 起每個 commit 執行；前 10 項沿用 `REFACTOR_PLAN.md` §7）：

1. 從 FUXA 開啟（或 fixture）載入專案，View 清單與預覽正常。
2. 新增空白 View、改名、刪除；起始頁與導覽引用處理正確。
3. 批次加入 Tag（含 Coil Switch）；縮放比 150% 可同步。
4. 元件上移／下移、移除、移動至其他 View、批次移動元件。
5. 專案管理 → 設備：新增／修改／刪除設備；Tag 編輯；批次移動 Tag；位址「全部 ±N」與步進；補位；刪除自動補位 Tag。
6. 專案管理 → 告警／批次建立 Tag／批次加入 Tag／樓層：各走一次主要流程。
7. 圖示庫：新增、匯入、匯出、刪除；多狀態圖示的新增／排序／刪除狀態。
8. View 設定：樓層框與 View 屬性。
9. 復原／重做在以上各操作後正確；「同步至 FUXA」可送出。
10. 重新開啟專案管理時，搜尋與選取狀態重置。
11. （新增）一鍵配置：預覽分組、套用、Undo 復原。
12. （新增）BA 斷線：建立站臺 Tag 與 BA 狀態 View。
13. （新增）平面圖：匯入底圖、拖曳位移、樓層導覽按鈕往返後仍正確。
14. （新增）案場名稱標籤與 View 標題標籤：設定後匯出、重新匯入仍一致。

---

## 9. 風險登記

| 風險 | 影響 | 緩解 |
| --- | --- | --- |
| `Form` + `destroyOnHidden` 時序 | 對話框首次開啟表單被清空（單元測試偵測不到） | P3 先補回歸測試；逐個對話框搬遷並煙霧測試 |
| 匯出決定性（id 順序、色碼、屬性順序、換行） | 產出的 JSON／SVG 與 FUXA 不相容 | 集中常數時用 fixture 做匯出文字 diff；`componentRoundTrip`／`syncRoundTrip` 必跑 |
| `document-edit` 歷史與 dirty 語意 | 一次操作變多筆 history，或 dirty 旗標錯誤 | 抽 helper 時保持「一次操作一筆 history」；不靜默加 identity guard |
| `useFuxaHost` 競態 | 兩封 `project` 訊息交錯時用舊 revision 同步 | 需使用者同意後修正＋競態測試 |
| jsdom 與真實瀏覽器序列化差異 | INV-6 在測試中通過但實際不同 | `EXTRA_SOURCE_OF_TRUTH.md` §9.1 已列為已知限制，維持人工驗證 |
| 測試契約綁定突變行為 | `buildComponentNodes` 改純函式需改測試 | 列入同一 PR，明確說明契約變更 |
| 覆蓋率門檻一次性引入 | 大量補測試拖慢進度 | 先量基準、分階段提高門檻 |
| `tests/fixtures/旭峰建設.json` 非 ASCII 檔名 | 跨平台 checkout 失敗 | 評估改名或改用 ASCII 別名 |

---

## 10. 待使用者決定的事項

1. **CI**：是否新增 `.github/workflows/ci.yml`（不需新依賴；建議**不**把 `yarn build` 放進 CI）。
2. **Coverage**：是否新增 `@vitest/coverage-v8` + `vitest.config.ts` + `tests/setup.ts` 與門檻（會改 `package.json`／`yarn.lock`）。
3. **Type-aware ESLint**：是否以 `warn` 引入 `recommendedTypeChecked`（可抓到 `any[]` 與 floating promises，但 `App.tsx` 可能大量既有違規）。
4. **檔案大小上限**：`max-lines` 600 與 `App.tsx` 例外（2400）是否接受。
5. **P3 範圍**：是否進行表單擁有權下放與 state 下放（最高風險、收益中等），或只做 P0–P2。
6. **行為變更候選**（不屬重構，需明確決定）：
   - 非 dirty 匯出是否應保留 undo 歷史（`App.tsx:474-477`）。
   - `editorHistory` 的 `document-edit` 是否加 identity guard（會改變 dirty 語意）。
   - `useFuxaHost` 的 revision 競態是否修正。
7. **建置驗證**：是否需要把 `npx vite build --outDir .tmp-build` 納入 CI。

---

## 11. 附錄：本次分析的方法與範圍

- 以六個互不重疊的範圍平行分析：`App.tsx` + `src/app`、`domain/{svg,config,views}`、`domain` 其餘、`src/features`、`src/ui`、`tests` + 工具鏈 + 文件。
- 高嚴重度結論已逐一以 grep／讀檔複核：`collectUsedIds` 漏收 `shapeInnerIds`、`App.tsx` 兩處 `XMLSerializer`、匯出流程的 `globalThis.crypto`／`Date.now`、`sortDeviceTagsByAddress` 的 `void` 突變、`src/ui` 內 0 個 `Form.useForm` 與 11 個 `destroyOnHidden`、`TOOL_SETTINGS_VERSION = 2`、INV 編號僅出現在 5 個測試檔、`tests/app/useConfigEdit.test.tsx` 的欄位名錯誤。
- 未執行任何建置、未修改任何檔案。
