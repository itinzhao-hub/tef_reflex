# Core 0.7.1 — Cloud Sync & Mobile

适用：已经稳定运行的0.7.0。此补丁不修改题库、源文、评分/晋级规则、MP3或生成器。Firebase配置为空，未配置时可继续本地训练。

## 1. 备份和安装

1. 在当前PC打开原来使用的0.7.0网页，导出最新曝光日志到仓库**之外**，并备份项目目录。保留 `audio/` 和 `_tts_manifest.json`。
2. 解压增量热更新，将根目录文件合并覆盖到当前项目根目录（不要再创建一个子目录）。不用重新生成音频。
3. 运行原来的 `start_broad_local.bat`。继续使用原浏览器、原地址（通常 `http://127.0.0.1:8766/exposure.html`）。0.7.1会先读自己的历史；首次自动读取0.7.0历史或更早的旧键。0.7.0历史保留，不覆盖。若地址、浏览器或配置文件变更，先在尚未绑定云账户的0.7.1导入备份。
4. 确认标题0.7.1，云同步显示尚未配置Firebase，现有进度、音频和调度仍正常。

## 2. 建立独立免费 Firebase 项目

进入 https://console.firebase.google.com/ ，创建独立项目（例如 tef-mining-sync），保留 Spark（免费）计划，不升级 Blaze、不绑定结算账户，不需要启用 Google Analytics。无需将原有 Google Cloud TTS 项目与其合并。

- Build / Authentication → Get started → Sign-in method → Email/Password → 启用 Email/Password（不是 Email link）。Users → Add user：创建自己的专用账户，设置强且独立的密码，复制该用户 UID。不要把密码发给他人或写入项目文件。
- Build / Firestore Database → Create database → 选择默认数据库 `(default)`，Standard / Native 模式（不是 MongoDB 兼容模式），Production mode。选择合适的北美位置，位置创建后不能直接修改。不要启用其他付费产品。
- Firestore → Rules：打开本补丁的 `firestore.rules.txt`，将 `PASTE_YOUR_FIREBASE_USER_UID` 替换成上一步复制的**实际 UID**，把整个规则内容粘贴到控制台并 Publish。规则默认拒绝其他用户及未登录访问；不要保留 `allow read, write: if true` 之类的测试规则。
- Project settings（齿轮）→ General → Your apps → Web (`</>`) → Register app。不需要勾选 Firebase Hosting。复制网页 SDK config 中的配置对象（不是安装 npm 命令）。
- Authentication → Settings → Authorized domains：如果登录出现 `auth/unauthorized-domain`，添加实际站点主机名，如 `YOURNAME.github.io`，本地可按需添加 `localhost`（如果控制台接受，添加 `127.0.0.1`）。不要填路径、协议或仓库名。邮箱密码登录通常不需要 OAuth 重定向。

## 3. 填写 `cloud-config.js`

用记事本/VS Code打开项目根目录的文件，保留其 JavaScript 结构，把 Firebase 控制台网页配置与 UID 填入相应字段，例如：

```js
window.TEF_CLOUD_CONFIG = {
  ownerUid: "你的实际用户UID",
  firebase: {
    apiKey: "从Firebase网页config复制",
    authDomain: "实际项目.firebaseapp.com",
    projectId: "实际项目ID",
    appId: "从Firebase网页config复制"
  }
};
```

也可将 Firebase 提供的完整 `firebaseConfig` 对象作为 `firebase` 的值（不要复制 `const firebaseConfig =`、import 或初始化代码）。Firebase Web API key 是客户端配置，不是管理员凭证；安全性依赖上一步的UID规则。**不要**粘贴 TTS API key、服务账户 JSON、管理员私钥、密码。推荐单独的 Firebase 项目以避免混用密钥。保存 UTF-8，确认文件名不是 `.js.txt`。

## 4. PC 第一次同步（权威种子）

1. 刷新原本地地址；展开「云同步」。首次载入需要联网访问 Firebase SDK CDN。
2. 输入自己创建的邮箱、密码，点击「登录并同步」，确认合并提示。
3. 确认题库、进度和统计不变。第一次会把现有每条历史的旧评分基线、真实评分事件、跳过标记逐条上传。同步完成以「已同步」为准，不以登录成功为准。未完成前不要关闭页面或登录手机。
4. 在 Firestore Data 页面检查 `users / 你的UID / tefClips / clipID` 有记录，`users / 你的UID / tefSettings / schedule` 有调度设置。无历史的clip无需上传。首次仅上传本机真实已有记录（含退役ID），不是全部3455条。

如果两份旧0.6.x历史对同一clip存在不同的迁移基线，程序拒绝静默覆盖；请保留两份导出，使用含权威历史的PC先同步，再让空历史的设备接收。若只有0.7.x新增事件不同而旧基线相同，正常去重合并。

## 5. GitHub Pages 部署

- 确认自己有权发布真题转录及衍生MP3。GitHub Pages 静态文件通常公开可访问，Firebase登录只保护云端训练记录，不保护静态语料。若不宜公开，先不要发布，需另选受访问控制的静态托管。
- 在现有仓库根目录检查 `git status --short`、`git ls-files`，确保没有曝光日志、密码、Google TTS key 或服务账户文件。原 `push_github.bat` 会 `git add -A`，因此务必先移走私密文件。可先 `git remote -v` 确认远端正确。
- 如果0.7.0有尚未上传的语料/MP3，需与本次更新一起推送。运行 `check_broad_audio_remaining.bat` 仅检查；若为0不用生成。确认所有需要的文件都在正确根目录后运行 `push_github.bat`。
- 在 GitHub 仓库 Settings → Pages 确认部署分支及根目录（一般 main / root）。以 Actions / Pages 部署成功为准。补丁包含 `.nojekyll`。使用页面实际 URL，例如 `https://YOURNAME.github.io/YOURREPO/exposure.html`。
- 若旧浏览器仍显示0.7.0，联网重新加载一次；不要清除站点数据来刷新版本（可能删除本地未同步历史）。

## 6. 手机接入与验证

1. 在手机Chrome打开实际GitHub Pages的 `exposure.html`，确认0.7.1标题。展开「云同步」，使用同一Firebase邮箱和密码登录。手机最好为空历史，不需要导入PC日志。
2. 等「已同步」，对比相同筛选条件下的已见/未学习/学习中/W0/W1/已熟练数量、今日新旧配额。设置两端均为系统自动时间。
3. 手机正常评分一条新题，确认PC在联网状态下更新进度；PC评分另一条，确认手机更新。测试前后都等状态为已同步。检查文本有误也同步，但不要为了测试而错误标记真实语料。
4. 断网测试：先正常联网打开应用并播放过音频。断网时仅已缓存的页面、语料和MP3可离线使用，浏览器离线TTS是否可用依赖设备。评分本地保存；恢复联网后检查补传。不要为测试清除站点数据或重置历史。
5. 可选：Chrome菜单 → 添加到主屏幕 / 安装应用（由Chrome版本决定菜单）。新 `exposure.webmanifest` 直接从听力矿池启动。手机若阻止自动播放，点击「听一次」即可；此类拒绝不会误启动TTS或计为识别失败。可开启「训练时屏幕常亮」，支持情况由浏览器决定。

## 7. 同步机制和边界

- 云端每个已见/已跳过clip一个Firestore文档，包含旧迁移基线、唯一事件ID的独立评分及跳过时间。评分先保存到本机0.7.1历史，再通过事务按clip合并。相同事件去重，互相独立的事件保留，按时间顺序重放状态和每日配额。双CLEAR的旧推定不计入真实REFLEX率。文本错误标记保持排除，纠错新ID依旧未学习。
- 同一clip文档采用事务读取/写入防止最后写入覆盖。Firestore Web事务离线不能提交，本地历史本身就是持久化待上传队列；重连或重新打开页面对照云端补传。云端接收后仍保存到本地。为减轻手机启动压力，并不把全库音频预下载。
- 每日训练日固定为 America/Toronto；0.7.0已记录的真实训练日保持原值。两端按同一事件历史重新计算今日配额和掌握状态。不同设备的同日重复轮次与当前卡片不共享。配额、调度预设、顺序、复习权重共享；来源、长度、状态筛选、同日强化开关、声音、播放和屏幕常亮设置本地独立。共享调度最后修改者生效，依赖设备时间正确。
- 两台设备同时离线无法锁定同一条题；可能重复或超配额。合并会保留真实的两次事件，并重算哪次是新刺激/复习。正常联网且已同步时顺序切换设备最可靠。建议每台设备只开一个训练页面，不在同一浏览器多个标签页同时训练。
- 云账户绑定后禁止清空历史及覆盖式导入；保留导出，避免同步误删除。退出登录不清除本机记录。公共设备请勿使用个人账户同步。
- 本机仍采用紧凑 localStorage（与0.7.0兼容），有浏览器存储容量限制；长期日志增长或缓存配额不足时需关注保存提示。保存失败不要继续/刷新，立即导出备份。云端已经成功同步的记录可在新浏览器中恢复，尚未同步的记录依赖本地和JSON备份。建议定期导出日志至仓库外。
- Firestore Spark Standard免费额度通常远高于250条/日单人使用。每条评分约一次写入、一次事务读，另有客户端监听读取；每次重连可能读取全部已见clip文档。实际用量在Firestore Usage查看。不需要给音频开云存储。

## 8. 排查

| 现象 | 处理 |
| --- | --- |
| 尚未配置Firebase | 检查 cloud-config.js 文件名、占位符、部署是否为0.7.1；联网刷新 |
| auth/invalid-credential | 核对Authentication里创建的邮箱/密码、项目配置 |
| permission-denied | 检查Firestore规则是否发布、是否替换了真正的用户UID、是否为同一项目/default数据库 |
| 等待服务器/同步异常 | 检查网络，点击立即重试；保留本地记录，不清站点数据 |
| 旧版基线冲突 | 不覆盖；导出两份日志，用干净浏览器接收已同步权威数据；必要时单独审计合并 |
| 手机与PC数量不一致 | 确认同一UID、两端已同步、相同来源/长度筛选、0.7.1版本一致 |
| 手机缺音频、回退TTS | 检查PC文件存在、GitHub Pages部署和MP3路径；不能仅凭手机TTS判断本地文件缺失 |
| 本地保存失败 | 立即导出，避免刷新；先检查云同步与备份，再处理空间问题 |

## 9. 测试边界

已通过 Node 识别/调度、原语料+模拟DOM播放器回归、实际12月13日317条旧历史迁移、同步合并及双客户端模拟Firebase测试。390px Chromium 静态布局测试无横向溢出。真实HTTP浏览器导航在构建环境被策略阻止；真实Firebase项目、权限规则、登录、联网/离线和手机音频行为未经过端到端验证，请执行上述验收。题库与音频生成器保持原样。
