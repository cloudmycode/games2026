# 帮我点爆他 · Pop It for Me

游戏工程使用 **Cocos Creator 3.8.8** 和 TypeScript。入口为 `assets/scenes/Main.scene`。语言、独立通关评分和音效设置在本机保存。

## 运行与构建

1. 在 Cocos Creator 3.8.8 中打开 `CocosGame`，打开 `Main.scene` 后运行预览。
2. 网页构建配置在 `build-config/web-mobile.json`。构建后执行 `node tools/preview.cjs`，可在本机打开 `http://127.0.0.1:17888/`。
3. Android 构建配置在 `build-config/android.json`，支持 arm64 与 x86_64。通过 Creator 的外部程序设置提供 SDK、NDK 和 JDK，或将 `sdkPath`、`ndkPath` 和 `javaHome` 填入该配置的 `packages.android`。命令行配置方法见 [Creator Android 构建说明](https://docs.cocos.com/creator/3.8/manual/en/editor/publish/android/build-options-android.html)。
4. 若 Windows 上的项目目录含中文，请从项目原路径运行 Creator 生成 Android 工程，再执行 `node tools/stage-android.cjs`。在输出目录中使用 Gradle 8.11.1 执行 `assembleDebug`。Android 原生库按 [16 KB 内存页](https://developer.android.com/guide/practices/page-sizes) 对齐。

## 游戏与画面

- 100 关顺序解锁。第 3 关练起爆位置，第 4 关练充水和两步顺序，第 5 关用小手引导转挡板。前十关都可用一组固定朝向完成每盘的点水步骤。配额内独立通关为 3 星，使用提示后为 2 星，补水通关为 1 星。辅助线免费。
- 第 11 关首次出现 T 型管，第 15 关首次出现 Y 型管。首次遇到新道具时，小手先引导转动道具，再提示起爆位置。第 14 关组合挡板与 T 管，第 21 关组合挡板与 Y 管，第 26 关安排两种管件接力，之间穿插单道具和纯水珠关卡。
- 水花从管件的单支端进入，经另外两端分流。T 型走正交方向，Y 型沿斜向格心飞行。点击两种管件都能顺时针转 90°，不消耗水滴。每次点水每根管最多触发一次，两股水花命中各加 1。第 18、24 关需要在两次点水之间再变更管口方向。
- 有挡板的关卡可开启辅助线。反射虚线经过挡板中心并向两端渐隐，转动挡板会更新虚线。点击水珠直接加水。
- 水滴由原版的透明素材、动态亮斑和错峰回弹组成。爆破使用柔边飞珠、渐隐水尾和高低错落的涟漪。游戏默认开启动效，可在设置中单独切换。设置也支持中英文、音效和震动。
- 布局按可见区域与安全区计算。竖屏把工具排在棋盘下方，宽屏将工具放到右侧。棋盘和水滴使用等比尺寸。
- 补水入口仅在一滴水可以救局时出现。Android 使用 AdMob，微信小游戏使用微信激励视频。平台确认奖励且广告关闭后补 1 滴，同一局限一次。网页预览使用本地广告流程演示。

## Android 广告

- 正式应用 ID 和激励单元 ID 位于 `native/engine/android/res/values/strings.xml`。Android Debug 构建使用 Google 测试应用 ID 和测试激励单元，Release 构建使用正式 ID。
- 安卓最低版本为 Android 6.0（API 23）。启动时通过 Google UMP 更新同意状态，只在允许请求广告时加载广告。UMP 要求隐私选项入口时，游戏设置里会显示「广告隐私选项」。
- 正式投放由 AdMob 的商店关联、应用审核及适用的 `app-ads.txt` 验证状态决定。[AdMob 应用审核说明](https://support.google.com/admob/answer/10564477) · [测试广告说明](https://developers.google.com/admob/android/test-ads)

## 微信小游戏广告

1. 在微信公众平台的小游戏后台开通流量主，创建激励视频广告位，复制 `adunit-…` ID。
2. 将广告位 ID 填入 `assets/game/WeChatRefillAds.ts` 的 `WECHAT_REFILL_AD_UNIT_ID`，将小游戏 AppID 填入 `build-config/wechatgame.json` 的 `packages.wechatgame.appid`。构建配置里预填的是 Creator 的测试 AppID。
3. 用微信小游戏配置构建，把 `build/wechatgame` 导入微信开发者工具。使用同一个小游戏 AppID 进行真机预览，在第 4 关触发「获得一滴水」，分别验证完整观看和提前关闭。

- 缺少广告位 ID 或当前环境没有广告 API 时，失败弹窗直接提供重开和返回关卡。广告暂时无法播放时仍可重开或返回。只有微信回调的 `isEnded` 为 `true` 才结算补水。
- 棋盘、音效等 `resources` 资源作为微信本地分包。分包设置在 `settings/v2/packages/builder.json`，输出以 `build/wechatgame/game.json` 为准。[Creator 微信小游戏构建说明](https://docs.cocos.com/creator/3.8/manual/zh/editor/publish/publish-wechatgame.html)

## 校验

`node tools/check.cjs` 复走 100 关的参考解法并验算最少用水，检查新手关卡首点、管道必要性、反射、补水、星级和布局。换一台电脑时，可以把 Creator 自带的 TypeScript 模块路径作为参数传给该命令。

水滴与浅水材质取自本项目已选定的 ImageGen 视觉提案。界面字体使用 Noto Sans SC 子集，授权见 `NotoSansSC-OFL.txt`。
