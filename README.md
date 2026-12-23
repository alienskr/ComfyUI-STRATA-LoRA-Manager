# STRATA LoRA Manager for ComfyUI

![STRATA](web/layers.svg)

通过一个下拉菜单切换整套 LoRA，保留每个模型的顺序、权重和启用状态。节点界面为中文。 [English instructions](#english)

## 安装

1. 从 [Releases](https://github.com/alienskr/ComfyUI-STRATA-LoRA-Manager/releases/latest) 下载 STRATA-LoRA-Manager-v1.4.zip，解压。
2. 把包含 __init__.py 和 web 的整个 STRATA-LoRA-Manager 文件夹放进 ComfyUI/custom_nodes/。如果已有旧版本，请先备份并移出旧目录，避免同时加载两个版本。
3. 重启 ComfyUI 后端，刷新网页，双击画布搜索 STRATA。

安装后的文件结构应为

    ComfyUI/
      custom_nodes/
        STRATA-LoRA-Manager/
          __init__.py
          web/

也可以在 ComfyUI/custom_nodes/ 目录运行以下命令安装，然后重启。

    git clone https://github.com/alienskr/ComfyUI-STRATA-LoRA-Manager.git STRATA-LoRA-Manager

在 ComfyUI 搜索 STRATA LoRA 管理器，或在 STRATA 分类中添加。首次安装后需要重新启动 ComfyUI，刷新已有浏览器标签页。插件自带前端依赖，无需 pip 或 npm。

## 使用

1. 把 MODEL 接在底模加载器和采样器之间。如果已有其他 LoRA 加载器，留意相同模型是否重复加载。
2. CLIP 为可选输入。如需 LoRA 作用于文本编码器，请连接 CLIP，并将输出接到文本编码节点。未接 CLIP 时请勿使用 CLIP 输出。
3. 新节点初始为空，不改变底模。下拉菜单中有五套 Krea2 示例预设，请根据实际底模选择。示例权重仅供起点参考。
4. 铅笔编辑当前配置，下拉行内的铅笔能编辑其他预设。加号新建，编辑器中可以另存为、改名或删除。模型库支持路径搜索、目录过滤、收藏、最近使用、多选和列表视图。打开时先显示已有清单，再在后台刷新 ComfyUI 模型列表。滚动时按需加载可见封面。缩略图由本地 ComfyUI 提供，缺少封面时显示几何图形。
5. 展开后可以临时修改，点击保存修改才更新共享预设。拖动编辑器左侧的点阵可调整顺序。MODEL 和 CLIP 使用同一权重，范围 -2 到 2，步进 0.05。零权重与禁用项跳过。启用项缺失会终止加载并列出文件名。
6. 切换预设后按 ComfyUI 常规操作排队。节点不会自动提交任务。

## 保存与恢复

工作流保存当前节点的模型相对路径、顺序、开关及权重快照，包含尚未写回预设的调整。其他节点继续使用各自的快照。修改或删除预设不会覆盖旧工作流。需要采用预设的最新设置时，请在下拉框重新选择。

共享库通过 ComfyUI 用户数据接口保存到当前用户的 hana-lora-presets-v1.json，默认位于 user/default 下。首次保存时创建。不要在多个浏览器标签页同时编辑同一预设库，后一次保存会覆盖前一次。迁移或备份时请单独保存此文件和模型。只在工作流中使用快照不依赖该文件。

本地验证环境为 ComfyUI 0.48.2、前端 1.61.16。经典和 Nodes 2.0 画布均已验证基本交互。后端使用内置 LoraLoader。字体许可见 web/Saira-OFL.txt，GSAP 许可见 web/motion.mjs 文件头。



## English

STRATA is a ComfyUI custom node for switching between ordered LoRA presets. The UI is in Chinese.

1. Download the plugin ZIP from [Releases](https://github.com/alienskr/ComfyUI-STRATA-LoRA-Manager/releases/latest). Extract the folder containing __init__.py and web directly into ComfyUI/custom_nodes/. Keep only one copy. No extra pip or npm dependencies are needed.
2. Restart ComfyUI, refresh your browser and search for STRATA. Connect MODEL between the loader and the sampler. Optionally route CLIP through the node before text encoding. Both inputs use the same weight.
3. Choose a preset or click + to create one. Open 模型库 to add local models. Use the pencil to edit and reorder the stack. Use the slider, type a value or click − / + to adjust weights in 0.05 steps from −2 to 2.
4. Click 保存修改 to update the shared preset. Workflows store their own snapshots. The shared library is stored in the current ComfyUI user's hana-lora-presets-v1.json for compatibility with earlier versions.

The library opens with the cached model list and refreshes it in the background. Only visible thumbnails load.

The five example presets use matching local filenames. No model weights are distributed. Check compatibility with your base model before running. Tested with ComfyUI 0.48.2 and frontend 1.61.16.

## Third-party components

- [GSAP 3.13.0](https://gsap.com/standard-license/) is bundled in web/motion.mjs under its own license.
- [Saira](web/Saira-OFL.txt) is bundled under the SIL Open Font License 1.1.
