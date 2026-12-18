---
title: 从 pstack 到 pstack，我不知道我在学什么
date: 2026-12-18 21:40:00
categories:
  - AI 实践
  - Agent
tags:
  - 开源协作
  - PR
  - pstack
  - 复盘
---

这一个多月给几个开源项目提了修 bug 的 PR，目前有结果的四个：两个合了，两个被关了。整个过程我都在用 `pstack`，主要是 `/in-your-own-words`、`/poteto-mode`、`/teach`、`/unslop` 这几个。

今天想认真复盘一下自己到底学到了什么。结果复盘出来的每一条结论，最后都指回了 `pstack` 本身。

## 四个 PR

| PR | 结果 | 改动规模 |
| :--- | :--- | :--- |
| [open-code-review#1925](https://github.com/alibaba/open-code-review/pull/1925) | 关闭，维护者合了更窄的 #1922 | 27 个文件，+1030 / -168 |
| [open-code-review#1947](https://github.com/alibaba/open-code-review/pull/1947) | 关闭，not planned | 16 个文件，+1095 / -170 |
| [OpenCLI#2844](https://github.com/jackwener/OpenCLI/pull/2844) | 合入，作者补了几个边界 | 首个提交 4 个文件，+159 / -6 |
| [nsh#6581](https://github.com/longbridge/nsh/pull/6581) | 合入，第一轮 review 通过 | 7 个文件，+288 / -13 |

被关的两个，问题都出在范围上。`#1925` 要做的只是工作区模式的 `--resume`，我一路加了增量复用、参数推断，改到 27 个文件。`#1947` 是我自己读代码发现的一个内部不一致，当时我问过 AI：现在没人提 issue，是不是根本触发不了？它说很值得提，我就做了，最后动了 9 个业务文件。维护者关掉它的理由是，没有证明真实用户能走到这条路径。

合进去的两个都压得很小。`#2844` 业务代码改了 20 行左右。`#6581` 是 Windows 双显卡下窗口白屏，主对话里 AI 给的方案要跨模块传显卡 LUID，我嫌重，开了个侧边对话问有没有能复用的现成机制，问出了 `PowerPreference::None`。最后核心改动五十行左右，本机两种显卡模式下报错从 335 次降到 0。

## 复盘出来的工作流

我让 AI 把这四个 PR 的过程整理成一套工作流，它给的是这样一条线：

1. 先确认这个 bug 值得修，真实用户能触发；
2. 在本机复现，搞清楚根因再动手；
3. 方案压到最小，跨模块的重方案要砍；
4. 先写修复前会挂的测试，再改代码让它变绿；
5. 在真实环境验证，拿数字说话；
6. 清理 diff，按贡献规范提 PR。

看着挺像回事。然后我打开了 `pstack` 里的 `poteto-mode/playbooks/bug-fix.md`，一共 15 行：

> Every shipped line traces to runtime evidence. ... The smallest change the evidence justifies ships, nothing more.
>
> 1. Reproduce it yourself on the matching surface ...
> 3. Plan the fix. If it crosses a function boundary, `architect` first. ...
> 4. Verify on the same surface. ...
> 5. Stage the commits so the failing repro lands before the fix in git history. ...
> 6. Run **Opening a PR**.

第 2 到第 6 步基本一一对应。第 1 步也有，在 `principle-subtract-before-you-add` 里：Design for observed usage, not speculative edge cases。说的就是 `#1947`。

后来 AI 又建议我往人机协作的方向练几样能力。我回头一对：

| 复盘结论 | pstack 里已有的 |
| :--- | :--- |
| 控制改动范围 | `principle-laziness-protocol`：Minimize the diff |
| 别信“修好了”，要看真东西 | `principle-prove-it-works` |
| 提 PR 前找第二个视角挑刺 | `/interrogate`、`/blast-radius` |
| 开侧边对话问有没有可复用的 | `/how`、`/arena` |
| 把踩过的坑沉淀下来 | `/reflect`、`/automate-me` |

我自己总结的东西，`pstack` 都写好了。

## 更尴尬的一点

`#1925` 和 `#1947` 的实现阶段，本来就是 `/poteto-mode` 跑的。也就是说，“证据能支撑的最小改动，多一行都不上”这句话当时就在 AI 的上下文里，改动照样滚到了一千多行。

`#6581` 能压下来，是因为我自己觉得方案不对劲，停下来去问了。可是“觉得不对劲就换个视角再问”这件事，`pstack` 里也有现成的 skill，我当时不知道用。

从 `pstack` 出发，绕一圈复盘，又回到 `pstack`。

## 我在学什么

说实话，我不太确定。

一种说法是我在学怎么用 `pstack`：每个 skill 防的是什么坑，得自己先踩过才看得懂。那 15 行 `bug-fix.md` 一直在硬盘里，没被关过两个 PR 之前，它对我来说就只是 15 行。

另一种说法是我什么新东西都没学到，只是从“会按几个命令”变成了“知道还有别的命令”。

两种说法我现在都没法反驳。先记一笔，下一个 PR 试试把 `/how` 和 `/interrogate` 接进去，看看结果会不会不一样。
