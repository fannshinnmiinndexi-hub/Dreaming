# Dreaming

[English](README.md) | 中文

<p>
  <a href="https://github.com/fannshinnmiinndexi-hub/Dreaming/releases/latest"><img alt="版本 0.6.21" src="https://img.shields.io/badge/version-0.6.21-d97757?style=flat-square"></a>
  <img alt="Windows x64" src="https://img.shields.io/badge/Windows-x64-3b82c4?style=flat-square">
  <img alt="支持 Claude Code、Codex 和 Grok" src="https://img.shields.io/badge/for-Claude%20Code%20%7C%20Codex%20%7C%20Grok-3a9f6b?style=flat-square">
  <a href="https://claude.com/claude-code"><img alt="用 Claude Code 制作" src="https://img.shields.io/badge/built%20with-Claude%20Code-d97757?style=flat-square"></a>
  <a href="LICENSE"><img alt="MIT 许可证" src="https://img.shields.io/badge/license-MIT-7a7870?style=flat-square"></a>
</p>

给 Claude Code、Codex 和 Grok 的长久记忆，就放在你自己电脑的一个文件夹里。对话一结束，AI 就把它忘了。Dreaming 会留下要紧的事，用你的原话；其余的像沉进海里一样，慢慢往下沉。什么都不会删除。你说一句「做个好梦」，它还会真的做一个梦。

<a href="https://youtu.be/qTUfAgJGtAA"><img alt="一只猫走过海上的满月。Dreaming：会做梦的 AI 记忆。观看短片，2 分 08 秒" src="docs/images/film-zh.jpg"></a>

## 它能做什么

- **记住要紧的事。** 每次新对话开始时，它先读一小页眼下最要紧的记忆，需要时才往深处找。
- **你的话，还是你的话。** 每条记忆都写明出自哪一句，程序会逐字核对引用的原话。
- **七层，像海一样。** 常用的留在水面附近，用不上的慢慢下沉，最后进入档案。记忆从不删除。
- **它会做梦。** 梦取自当天和几条正在淡去的记忆，只给你看，不会变成记忆。
- **你可以打开看。** 在应用里能看到各层记忆、人物、日记、里程碑和梦，记错了可以改。

| | |
|---|---|
| <img alt="Levels：眼下最要紧的记忆，每条旁边的月亮表示它有多新鲜" src="docs/images/zh/levels.png"> | <img alt="Dreams：一个梦，海是一面鼓" src="docs/images/zh/dreams.png"> |
| <img alt="Milestones：学打鼓，从借来的哑鼓垫到自己的舞台" src="docs/images/zh/milestones.png"> | <img alt="People：生活里的人，连成一张网" src="docs/images/zh/people.png"> |

图片和短片里的鼓手 Nia 是虚构的。应用界面目前只有英文，记忆可以是中文。

**第一次来？** 下载 [How Dreaming remembers](docs/how-dreaming-works.html)（英文），用浏览器打开：用简单的话和图画讲清楚它的想法。

## 安装

需要 Windows（x64，在 Windows 11 上制作和测试），以及 Claude Code、Codex、Grok 中的至少一个。

1. 从[最新版本](https://github.com/fannshinnmiinndexi-hub/Dreaming/releases/latest)下载 `Dreaming-Setup-0.6.21-x64.exe` 并运行。只为当前用户安装，不需要管理员权限。安装包没有代码签名，Windows 可能提示「Windows 已保护你的电脑」：点**更多信息**，再点**仍要运行**。
2. 打开 Dreaming，选择 **Settings › Memory setup**，在你平时工作的文件夹里新建一个记忆。它会先列出要在电脑上改动什么，等你点 **Agree** 才动手。
3. Codex 会请你批准一次新的钩子：打开 Codex，输入 `/hooks`，选择信任。

Dreaming 自带 Python 和搜索模型，不用另外安装。更新时先退出 Dreaming，运行新的安装包，再做一次 **Memory setup**。

## 每天怎么用

照常在那个文件夹里工作。一天结束时，对你的 AI 说：

| 你说 | 它做 |
|---|---|
| **/summarize** | 写下当天对话里值得留下的内容。 |
| **wrap up** | 把这些记忆放进各层。 |
| **have a good dream** | 做个好梦。 |

**第一周是彩排。** 新记忆一开始开着 **Dry run**：「wrap up」只写一份报告，说明它打算怎么做。看着没问题了，就在 **Settings** 里关掉它，前几天的记忆会一次放好。

其余内容见[使用指南](memory-system/docs/GUIDE.md)（英文）。

## 记忆在你自己手里

- 它就是你电脑上的一个 `.dreaming` 文件夹，都是普通文件。Dreaming 没有账号，也没有服务器。
- 你用的 AI 在工作时会读到其中一部分，这些内容会和对话里的其他内容一样，发给那个 AI 的服务。
- 除了你封存的记忆，文件都没有加密，能读你文件的人就能读到它们。千万不要把 `.dreaming` 文件夹放进公开的仓库。
- 卸载 Dreaming 不会删除任何记忆。

## 它是怎么做的

见英文版的 [How it is built](README.md#how-it-is-built)。

## 致谢

Fangxin Mingdi 设计，用 [Claude Code](https://claude.com/claude-code) 制作。短片由 Claude 完成，每一个画面、每一个声音都是用代码做出来的。

MIT 许可证。安装包里还有 Electron、Python 等开源组件，各自遵循自己的许可证。
