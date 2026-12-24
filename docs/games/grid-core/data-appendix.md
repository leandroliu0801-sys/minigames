# 附：grid_core 标准数据表（原版《电力公司》数值 1:1）

> 本附录是 `packages/games/grid-core/src/data.ts` 的唯一数据来源，全部为抽象 ID 与数值，不含任何主题文案。规则语义见 [rules-and-state-spec.md](./rules-and-state-spec.md)。默认主题《经典电网》如何把这些 ID 渲染成玩家看到的中文名称，见 [theme-grid-classic.md](../../design/theme-grid-classic.md)。

---

## A. 电厂卡（42 张）

- 编号范围：3–40、42、44、46、50（缺 41、43、45、47、48、49 共 6 个编号，与原版一致）。
- 「类型」对应 `PlantKind`：煤炭 `fuel_1`、石油 `fuel_2`、垃圾 `fuel_3`、铀 `fuel_4`、煤/油 `hybrid`、环保 `eco`。
- 「燃料」= `fuelCost`（每次发电消耗的燃料数）；「可供」= `capacity`（可供城市数）；「储存」= `storage = fuelCost × 2`（`eco` 为 0）。
- **13 号（环保 0→1）** 开局置于牌堆顶；初始市场固定占用 3–10 共 8 张；其余 33 张（11、12、14–40、42、44、46、50）洗牌后随机移出 `plantsToRemove` 张（2/3 人 8 张、4 人 4 张）永久移出游戏；**Step 3 卡**置于牌堆底。牌堆初始张数 = 1 + (33 − plantsToRemove) = 26/26/30（见附录 G）。
- 初始市场固定为 `[3,4,5,6]`（当前）+ `[7,8,9,10]`（未来）。

| 编号 | 类型 | 燃料 | 可供 | 储存 | 编号 | 类型 | 燃料 | 可供 | 储存 |
| :-: | :--- | :-: | :-: | :-: | :-: | :--- | :-: | :-: | :-: |
| 3 | 石油 | 2 | 1 | 4 | 24 | 垃圾 | 2 | 4 | 4 |
| 4 | 煤炭 | 2 | 1 | 4 | 25 | 煤炭 | 2 | 5 | 4 |
| 5 | 煤/油 | 2 | 1 | 4 | 26 | 石油 | 2 | 5 | 4 |
| 6 | 垃圾 | 1 | 1 | 2 | 27 | 环保 | 0 | 3 | 0 |
| 7 | 石油 | 3 | 2 | 6 | 28 | 铀 | 1 | 4 | 2 |
| 8 | 煤炭 | 3 | 2 | 6 | 29 | 煤/油 | 1 | 4 | 2 |
| 9 | 石油 | 1 | 1 | 2 | 30 | 垃圾 | 3 | 6 | 6 |
| 10 | 煤炭 | 2 | 2 | 4 | 31 | 煤炭 | 3 | 6 | 6 |
| 11 | 铀 | 1 | 2 | 2 | 32 | 石油 | 3 | 6 | 6 |
| 12 | 煤/油 | 2 | 2 | 4 | 33 | 环保 | 0 | 4 | 0 |
| 13 | 环保 | 0 | 1 | 0 | 34 | 铀 | 1 | 5 | 2 |
| 14 | 垃圾 | 2 | 2 | 4 | 35 | 石油 | 1 | 5 | 2 |
| 15 | 煤炭 | 2 | 3 | 4 | 36 | 煤炭 | 3 | 7 | 6 |
| 16 | 石油 | 2 | 3 | 4 | 37 | 环保 | 0 | 4 | 0 |
| 17 | 铀 | 1 | 2 | 2 | 38 | 垃圾 | 3 | 7 | 6 |
| 18 | 环保 | 0 | 2 | 0 | 39 | 铀 | 1 | 6 | 2 |
| 19 | 垃圾 | 2 | 3 | 4 | 40 | 石油 | 2 | 6 | 4 |
| 20 | 煤炭 | 3 | 5 | 6 | 42 | 煤炭 | 2 | 6 | 4 |
| 21 | 煤/油 | 2 | 4 | 4 | 44 | 环保 | 0 | 5 | 0 |
| 22 | 环保 | 0 | 2 | 0 | 46 | 煤/油 | 3 | 7 | 6 |
| 23 | 铀 | 1 | 3 | 2 | 50 | 环保 | 0 | 6 | 0 |

**类型统计**：煤炭 9 · 石油 8 · 垃圾 6 · 铀 6 · 煤/油 5 · 环保 8 = **42**。

---

## B. 美国地图（6 区域 × 7 城 = 42 城，87 条连接）

> 本作支持 2～4 人：**每局在玩 3～4 个区域（21～28 城）**，未入选区域的城市不可建造、不可作为连接中转。地图数据保留完整 6 区 42 城，供 2/3/4 人抽选与未来扩展。

### B.1 区域与城市（`region_1..6`、`city_01..42`）

| 区域 ID | 经典名（版图色） | 城市数 | 城市（ID · 经典名） |
| :--- | :--- | :---: | :--- |
| `region_1` | Purple（西北） | 7 | city_01 · Seattle、city_02 · Portland、city_03 · Boise、city_04 · Billings、city_05 · Cheyenne、city_06 · Omaha、city_07 · Denver |
| `region_2` | Dark Green（西南） | 7 | city_08 · San Francisco、city_09 · Los Angeles、city_10 · San Diego、city_11 · Las Vegas、city_12 · Phoenix、city_13 · Santa Fe、city_14 · Salt Lake City |
| `region_3` | Yellow（北） | 7 | city_15 · Fargo、city_16 · Duluth、city_17 · Minneapolis、city_18 · Chicago、city_19 · St. Louis、city_20 · Cincinnati、city_21 · Knoxville |
| `region_4` | Red（南） | 7 | city_22 · Kansas City、city_23 · Oklahoma City、city_24 · Dallas、city_25 · Houston、city_26 · Memphis、city_27 · New Orleans、city_28 · Birmingham |
| `region_5` | Brown（东北） | 7 | city_29 · Detroit、city_30 · Buffalo、city_31 · Pittsburgh、city_32 · Boston、city_33 · New York、city_34 · Philadelphia、city_35 · Washington, D.C. |
| `region_6` | Light Green（东南） | 7 | city_36 · Atlanta、city_37 · Norfolk、city_38 · Raleigh、city_39 · Savannah、city_40 · Jacksonville、city_41 · Tampa、city_42 · Miami |

### B.2 区域邻接（`regionAdjacency`，共 9 条跨区邻接边）

```text
region_1 — region_2（5 条连接）   region_1 — region_3（5）   region_1 — region_4（2）
region_2 — region_4（4）
region_3 — region_4（3）          region_3 — region_5（4）   region_3 — region_6（3）
region_4 — region_6（3）
region_5 — region_6（2）
```

> 3/4 区域抽选时需保证所选区域诱导子图**整体连通**（任意两入选区域之间可沿跨区连接互达）；仅要求「每区至少有一个入选邻居」并不够——例如 `{region_1, region_2, region_5, region_6}` 中 1–2 相邻、5–6 相邻，但两组之间没有跨区连接，地图会断成两半，一侧的城市永远无法到达。抽选算法：随机选 1 个起点区域，之后每次从「与已选集合相邻的未选区域」中随机加入 1 个，重复到选满 N 个（天然连通，无需重抽）。

### B.3 连接表（87 条，费用单位：电力币）

| # | 城市 A | 城市 B | 费用 | # | 城市 A | 城市 B | 费用 |
| :-: | :--- | :--- | :-: | :-: | :--- | :--- | :-: |
| 1 | Seattle | Portland | 3 | 45 | Denver | Kansas City | 16 |
| 2 | Seattle | Billings | 9 | 46 | Omaha | Kansas City | 5 |
| 3 | Seattle | Boise | 12 | 47 | Chicago | Kansas City | 8 |
| 4 | Portland | Boise | 13 | 48 | St. Louis | Kansas City | 6 |
| 5 | Boise | Billings | 12 | 49 | St. Louis | Memphis | 7 |
| 6 | Boise | Cheyenne | 24 | 50 | Kansas City | Oklahoma City | 8 |
| 7 | Billings | Cheyenne | 9 | 51 | Oklahoma City | Dallas | 3 |
| 8 | Cheyenne | Omaha | 14 | 52 | Dallas | Houston | 5 |
| 9 | Cheyenne | Denver | 0 | 53 | Kansas City | Memphis | 12 |
| 10 | Portland | San Francisco | 24 | 54 | Oklahoma City | Memphis | 14 |
| 11 | Boise | San Francisco | 23 | 55 | Dallas | Memphis | 12 |
| 12 | Boise | Salt Lake City | 8 | 56 | Dallas | New Orleans | 12 |
| 13 | Denver | Salt Lake City | 21 | 57 | Houston | New Orleans | 8 |
| 14 | San Francisco | Salt Lake City | 27 | 58 | Memphis | New Orleans | 7 |
| 15 | San Francisco | Las Vegas | 14 | 59 | Memphis | Birmingham | 6 |
| 16 | San Francisco | Los Angeles | 9 | 60 | New Orleans | Birmingham | 11 |
| 17 | Los Angeles | Las Vegas | 9 | 61 | Duluth | Detroit | 15 |
| 18 | Los Angeles | San Diego | 3 | 62 | Chicago | Detroit | 7 |
| 19 | San Diego | Las Vegas | 9 | 63 | Cincinnati | Detroit | 4 |
| 20 | San Diego | Phoenix | 14 | 64 | Cincinnati | Pittsburgh | 7 |
| 21 | Las Vegas | Phoenix | 15 | 65 | Detroit | Buffalo | 7 |
| 22 | Las Vegas | Salt Lake City | 18 | 66 | Detroit | Pittsburgh | 6 |
| 23 | Las Vegas | Santa Fe | 27 | 67 | Buffalo | New York | 8 |
| 24 | Phoenix | Santa Fe | 18 | 68 | Buffalo | Pittsburgh | 7 |
| 25 | Salt Lake City | Santa Fe | 28 | 69 | Pittsburgh | Washington, D.C. | 6 |
| 26 | Denver | Santa Fe | 13 | 70 | Boston | New York | 3 |
| 27 | Billings | Fargo | 17 | 71 | New York | Philadelphia | 0 |
| 28 | Billings | Minneapolis | 18 | 72 | Philadelphia | Washington, D.C. | 3 |
| 29 | Cheyenne | Minneapolis | 18 | 73 | New Orleans | Jacksonville | 16 |
| 30 | Omaha | Minneapolis | 8 | 74 | Birmingham | Jacksonville | 9 |
| 31 | Omaha | Chicago | 13 | 75 | Birmingham | Atlanta | 3 |
| 32 | Fargo | Duluth | 6 | 76 | St. Louis | Atlanta | 12 |
| 33 | Fargo | Minneapolis | 6 | 77 | Knoxville | Atlanta | 5 |
| 34 | Duluth | Minneapolis | 5 | 78 | Cincinnati | Raleigh | 15 |
| 35 | Duluth | Chicago | 12 | 79 | Pittsburgh | Raleigh | 7 |
| 36 | Minneapolis | Chicago | 8 | 80 | Washington, D.C. | Norfolk | 5 |
| 37 | Chicago | St. Louis | 10 | 81 | Norfolk | Raleigh | 3 |
| 38 | Chicago | Cincinnati | 7 | 82 | Atlanta | Raleigh | 7 |
| 39 | St. Louis | Cincinnati | 12 | 83 | Atlanta | Savannah | 7 |
| 40 | Cincinnati | Knoxville | 6 | 84 | Raleigh | Savannah | 7 |
| 41 | Santa Fe | Houston | 21 | 85 | Savannah | Jacksonville | 0 |
| 42 | Santa Fe | Dallas | 16 | 86 | Jacksonville | Tampa | 4 |
| 43 | Santa Fe | Oklahoma City | 15 | 87 | Tampa | Miami | 4 |
| 44 | Santa Fe | Kansas City | 16 |  |  |  |  |

**连接表备注**

- 0 费用连接 3 条：Cheyenne–Denver（#9）、New York–Philadelphia（#71）、Savannah–Jacksonville（#85）。
- 度为 1 的城市只有 Miami（仅接 Tampa，费用 4）。
- 最贵连接：Salt Lake City–Santa Fe（28）；其次 San Francisco–Salt Lake City（27）、Las Vegas–Santa Fe（27）。
- 数据来源：`andrewswan/power-grid` 的 `USABoard.java`，与实体版美国地图核对一致（42 城 / 87 连接 / 6 区各 7 城）。

---

## C. 支付表（`PAYMENT_TABLE`，下标 = 供电城市数）

| 供电城市 | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 |
| :--- | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: |
| 收入 | 10 | 22 | 33 | 44 | 54 | 64 | 73 | 82 | 90 | 98 | 105 |

| 供电城市 | 11 | 12 | 13 | 14 | 15 | 16 | 17 | 18 | 19 | 20+ |
| :--- | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: |
| 收入 | 112 | 118 | 124 | 129 | 134 | 138 | 142 | 145 | 148 | 150 |

```ts
export const PAYMENT_TABLE = [10, 22, 33, 44, 54, 64, 73, 82, 90, 98, 105, 112, 118, 124, 129, 134, 138, 142, 145, 148, 150];
```

---

## D. 人数变体表（`PLAYER_COUNT_RULES`）

| 人数 | `regionsInPlay` | `plantsToRemove` | `maxPlants` | `step2Cities` | `endCities` |
| :---: | :---: | :---: | :---: | :---: | :---: |
| 2 | 3 | 8 | 4 | 10 | 21 |
| 3 | 3 | 8 | 3 | 7 | 17 |
| 4 | 4 | 4 | 3 | 7 | 17 |

> 仅保留 2/3/4 三档（`meta.maxPlayers = 4`）。原版 5 人（5/0/3/7/15）与 6 人（5/0/3/6/14）不在本作范围；日后要支持只需补两行并放开 `maxPlayers`。

---

## E. 资源补充表（阶段 5，按人数 × 步骤；顺序：煤 `fuel_1` / 油 `fuel_2` / 垃圾 `fuel_3` / 铀 `fuel_4`）

| 人数 | Step 1 | Step 2 | Step 3 |
| :---: | :--- | :--- | :--- |
| 2 | 3 / 2 / 1 / 1 | 4 / 2 / 2 / 1 | 3 / 4 / 3 / 1 |
| 3 | 4 / 2 / 1 / 1 | 5 / 3 / 2 / 1 | 3 / 4 / 3 / 1 |
| 4 | 5 / 3 / 2 / 1 | 6 / 4 / 3 / 2 | 4 / 5 / 4 / 2 |

```ts
export const RESTOCK: Record<number, Record<Step, [number, number, number, number]>> = {
  2: { 1: [3, 2, 1, 1], 2: [4, 2, 2, 1], 3: [3, 4, 3, 1] },
  3: { 1: [4, 2, 1, 1], 2: [5, 3, 2, 1], 3: [3, 4, 3, 1] },
  4: { 1: [5, 3, 2, 1], 2: [6, 4, 3, 2], 3: [4, 5, 4, 2] },
};
```

> 数据来源：`andrewswan/power-grid` 的 `StandardResourceMarket.java`（经典版规则书附表）。原版 5 人（`5/3/2/1 · 6/4/3/2 · 4/5/4/2`）与 6 人（`7/5/3/2 · 9/6/5/3 · 6/7/6/3`）两行不在本作范围；实体版若有差异只改此表。

---

## F. 资源市场：容量、初始存量与价格阶梯

### F.1 常量

| 燃料 | 总数量 | 容量 `CAP` | 初始上架 `fuelMarket` | 初始供应 `fuelSupply` | 初始最便宜单价 |
| :--- | :-: | :-: | :-: | :-: | :-: |
| `fuel_1` 煤 | 24 | 24 | 24（1–8 号格各 3） | 0 | 1 |
| `fuel_2` 油 | 24 | 24 | 18（3–8 号格各 3） | 6 | 3 |
| `fuel_3` 垃圾 | 24 | 24 | 6（7–8 号格各 3） | 18 | 7 |
| `fuel_4` 铀 | 12 | 12 | 2（14、16 号格各 1） | 10 | 14 |

### F.2 价格阶梯（存量 → 下一个（最便宜的）燃料单价）

| 存量 `stock` | 煤 / 油 / 垃圾（每 3 个一档） | 铀（每格 1 个） |
| :--- | :--- | :--- |
| 22–24 | 1 | — |
| 19–21 | 2 | — |
| 16–18 | 3 | — |
| 13–15 | 4 | — |
| 10–12 | 5 | — |
| 7–9 | 6 | — |
| 4–6 | 7 | — |
| 1–3 | 8 | — |
| 12 | — | 1 |
| 11 | — | 2 |
| 10 | — | 3 |
| 9 | — | 4 |
| 8 | — | 5 |
| 7 | — | 6 |
| 6 | — | 7 |
| 5 | — | 8 |
| 4 | — | 10 |
| 3 | — | 12 |
| 2 | — | 14 |
| 1 | — | 16 |

- 非铀公式：`unitPrice = 8 − floor((stock − 1) / 3)`；铀：`URANIUM_PRICES[stock − 1]`，`URANIUM_PRICES = [16,14,12,10,8,7,6,5,4,3,2,1]`。
- 买入 `k` 个的累计价：`Σ_{i=0}^{k−1} unitPrice(stock − i)`。
- 补充规则：`add = min(restockAmount, CAP − stock, fuelSupply)`（从最贵端向上补，等价于存量直接相加）。

---

## G. 开局牌堆与校验摘要

| 人数 | 牌堆初始张数（含顶牌 13） | 开局移出游戏 | 说明 |
| :---: | :---: | :---: | :--- |
| 2 | 26 | 8 | 1 + (33 − 8)；`deck[0] === 13` |
| 3 | 26 | 8 | 同上 |
| 4 | 30 | 4 | 1 + (33 − 4)；`deck[0] === 13` |

> 牌堆构成：42 张电厂卡 − 初始市场 8 张（3–10）− 顶牌 13 号 = 33 张洗牌后随机移出 `plantsToRemove` 张，再把 13 号放回牌堆顶。核算：2/3 人 8（市场）+ 26（牌堆）+ 8（移出）= 42；4 人 8 + 30 + 4 = 42。

**校验摘要（编码后由单测断言）**

| 项 | 期望 |
| :--- | :--- |
| 电厂卡 | 42 张；编号集合 `{3..40, 42, 44, 46, 50}`；类型统计 9/8/6/6/5/8 |
| 地图 | 6 区域 × 7 城 = 42；连接 87 条；0 费用连接 3 条；跨区邻接 9 对；每局在玩 3～4 区（21～28 城） |
| 初始市场 | `[3,4,5,6,7,8,9,10]`；初始当前市场 `[3,4,5,6]` |
| 初始资源 | 市场 `{24,18,6,2}`；供应 `{0,6,18,10}`；合计 `{24,24,24,12}` |
| 支付表 | 长度 21；`PAYMENT_TABLE[0] === 10`；`PAYMENT_TABLE[20] === 150` |
| 人数表 | 3 档（2/3/4 人），与第 D 节一致 |
| 牌堆 | `setup` 后 `deck.length` 26/26/30（2/3/4 人）；`deck[0] === 13`；`deck` 与初始市场无重复编号；`market ∪ deck ∪ step3Stash ∪ 玩家持有` 无重复 |
| 补充表 | 3 档 × 3 步 × 4 燃料，与第 E 节一致 |
