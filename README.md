# 奇案小镇

一款原创的单人逻辑推演。你是镇长，不参加夜里的行动。把编号拖到中间问询，再决定处刑。城镇说真话，黑手党会伪装，处刑和死亡给出的身份是真的。

这不是任何商业作品的复刻，也没有使用其名称、人物或文案。身份、镇名和界面都是为本作写的。


在线试玩：https://08102317cdw-art.github.io/qingshi-gongduan-play/

## 协同开发

```bash
git clone https://github.com/08102317cdw-art/bianhao-xiaozhen.git
cd bianhao-xiaozhen
npm install
npm run dev
```

提交前请跑 `npm test`。需要邀请协作者时，在仓库的 Settings → Collaborators 里添加对方的 GitHub 账号即可。

主要目录：`src/game` 是规则与引擎，`src/ui` 是对局界面，`src/App.tsx` 是关卡、图鉴和开局页。

## 环境

需要 Node.js 22 左右。安装与启动：

```bash
npm install
npm run dev
```

浏览器打开终端里给出的本地地址。默认端口是 `4317`。

检查与构建：

```bash
npm test
npm run build
```

`npm test` 覆盖夜间结算（优先序、教父继任、守护、拜访、伪装口供）以及教学关的完整胜局。`npm run build` 先做类型检查，再打包静态页面。资源路径是相对的，适合静态托管。

## 怎么玩

1. 从关卡路径上的「教学」开始。
2. 把左边的编号拖到中间问询，也可以点编号再按问询。
3. 底部进入处刑，处理一名活人，或跳过。
4. 黑手党全部死亡即胜。若邪恶人数 ≥ 非邪恶人数 + 今天还能处刑的次数，则败。

教学通关后，主线第一关和自制关卡会解锁。自制关卡可以编辑角色名册、种子和每日问询次数，编辑草稿随游戏进度保存在当前浏览器。案件简报里点角色牌可以查看技能。
