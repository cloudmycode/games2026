火力突围音效整理包
共 20 个原始音频，文件未做归一化、裁剪或替换。

打开 index.html 可分类搜索、试听、调节试听音量、循环播放及下载单个文件。
manifest.json 包含 UUID、SHA256、有效代码调用位置和直接场景引用；音效清单.csv 可用 Excel 打开。
meanDb / peakDb 为 FFmpeg volumedetect 测得的平均音量与峰值（dBFS），不是 LUFS；跨音色不可仅凭峰值判断主观响度。

替换流程：
1. 先试听并按武器、音乐、界面分别调整；原始素材保留在 clips。
2. 将成品保留相同文件名、扩展名和大小写，替换项目 assets/AudioAssets 中对应的音频。
3. 保留项目原来的 .meta 文件以维持 UUID，勿用新 UUID 覆盖。
4. 回 Cocos 刷新资源、重新构建并运行 node tools/prepare-web.cjs；重新发布后在密集战斗场景验证叠加响度。

待核对：AudioEnum.Sandan 没有对应文件，目前未发现有效调用。未发现调用不代表可直接删除，包含历史/候选素材。
代码优化线索：AudioSystem.playEffectLimit 每次请求均写入时间戳，连续高频请求可能持续被抑制；后续优化应只在实际允许播放时更新时间戳。
同一循环 AudioSource 会互相替换，音乐与音效目前共用一个开关。此次仅整理素材，未改变听感。
