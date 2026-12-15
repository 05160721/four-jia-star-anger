# 宣传片工程

这是 `卫戍协议·规程 ban 位模拟器` 40 秒宣传片的 Remotion 4 工程。成片位于仓库根目录的 `assets/promo.mp4`。

- 分辨率：1920×1080
- 帧率：30fps
- 时长：40 秒
- 配乐：`generate_music.py` 合成，可重新生成

## 重新渲染

```powershell
npm install
npm run render
```

Remotion 会在首次渲染时下载兼容的 headless Chrome；也可以用 `--browser-executable` 指定本机浏览器。`npm run render` 已带上 H.264、AAC 和 `--disallow-parallel-encoding` 参数。

预览与静帧：

```powershell
npm run studio
npm run still
```

重新生成配乐：

```powershell
python generate_music.py
```

请保留 Remotion 的许可证声明；视频工程依赖的许可证信息见根目录 `THIRD_PARTY_NOTICES.md`。
