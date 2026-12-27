# 片场 · Windows 本地试用版

本目录独立运行，不需要原版 backend、frontend、数据库或账号。下载并解压 codex/studio-local-v1 分支 ZIP 后，进入 studio-local。首次启动会从 npm 和 PyPI 下载并校验 MediaPipe 及 FFmpeg，约 45 MB，后续可离线使用。若网络中断，请联网重试。请解压到可写目录。

双击 Studio 文件夹里的 Start.cmd，保留命令行窗口，用 Chrome 或 Edge 访问 http://127.0.0.1:18863/ 。关闭窗口即可停止服务。不要直接双击 index.html。请使用 Windows 10/11 x64，安装 Python 3.11 或 3.12（勾选 Add Python to PATH），并确保系统具有简体中文 SAPI 语音。无需 API 密钥，无需安装显卡驱动。

## 跑通一条口播

1. 先用示例，修改右侧标题和文案，点「生成中文配音」。时长会自动跟随配音，修改文案后需重新生成。系统语音不克隆本人声音。
2. 左侧导入商家有权限使用的视频或图片，优先采用竖屏 H.264 MP4。背景会居中裁切铺满。多选素材后，勾选「多素材按顺序等时混剪」可生成一条组合视频。取消勾选后点「批量导出」可让每个背景单独出一条。商家原声仅适用于单背景。
3. 导入已授权的真人出镜视频，选「真人视频原声」可保留真实口型。透明 PNG 可直接使用。绿幕选「去绿幕」，普通背景选「智能人像抠图」。该模式用本机 MediaPipe，头发、快速动作、遮挡和全身远景可能抠不干净。导入后先预览效果。
4. 直接拖动人物，左侧滑杆缩放。存入人物库会将原文件保存在当前浏览器的 IndexedDB 中。模板仅保存一组布局、标题、文案、时长、标识和抠像选项，重新打开时需重新选素材与音频。清理网站数据会清空收藏和模板。
5. 点击播放检查字幕和原声。字幕按文案字数估算时间，未做语音识别。若视频无声，需另选配音。视频比设定时长短时会循环。超过 180 秒的素材只取设定时间段。导出期间保持页面在前台，等录制和转码结束。成片为 1080×1920、25 fps、H.264 MP4，有音源时使用 AAC。单个导出请求（录制数据加原始音源文件）须小于 600 MB。批量完成后从右侧逐一下载，刷新页面会清空未下载的作品。

## 可选模型接口

默认关闭，未附权重。没有配置时，界面会提示缺少服务。示例人物的嘴随音量开合，仅供演示。替换音轨不会改变真人口型。

- MuseTalk 对口型需要本机另行部署官方 MuseTalk 1.5 仓库、Python 环境和完整模型。启动前设置环境变量 MUSETALK_DIR 为仓库绝对路径，MUSETALK_PYTHON 为模型 Python 可执行文件的绝对路径。此版本按官方命令行 scripts.inference 调用，建议 NVIDIA CUDA 环境。导入本人或获授权的视频、生成配音后点「真人对口型」。本机没有完成该模型实测。商业使用前核实模型、素材和声音授权。
- LiveTalking 试读仅向已配置的本机服务 127.0.0.1:8010 的 /human 发送 echo 文本。需以 virtualcam 模式启动独立服务，确保会话 0 存在，再设置 LIVETALKING_ENABLED=1 后启动工作台。请仅在未连接公开直播的本机环境试读。没有自动推流、互动、挂载商品、发布、选品或结算能力。
- 以上模型接口依据源码编写，尚未实际联调。没有绑定第三方云服务。本版是独立 Canvas 编辑器，未直接嵌入 AigcPanel 或 WebAV。未实现语义选镜、真人克隆或自动直播。

## 验证与第三方

在本机 Chrome 自动化测试中通过了系统语音、示例单片导出、再次导入 MP4、人物库保存、模板恢复、智能蒙版返回、两个素材批量导出及等时混剪。抠像测试输入为插画样片，不能证明真人效果。系统语音、转码不需联网。

- 抠像使用 @mediapipe/selfie_segmentation 0.1.1675465747，Apache-2.0，见 Studio/Apache-2.0.txt 和 https://github.com/google-ai-edge/mediapipe 。
- FFmpeg 9.0.2 独立程序来自 imageio-ffmpeg 0.8.2 Windows wheel，此构建启用了 GPLv3。见 Studio/GPL-3.txt、Studio/imageio-LICENSE.txt、https://ffmpeg.org/download.html 和 https://github.com/imageio/imageio-ffmpeg 。本目录供本机试用，对外分发前需另行处理对应源代码与许可义务。
- 对口型和直播接口参考 https://github.com/TMElyralab/MuseTalk 和 https://github.com/lipku/LiveTalking 。

