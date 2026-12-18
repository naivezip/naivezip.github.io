---
title: 从 pstack 到 pstack，我不知道我在学什么
date: 2026-12-18 21:30:00
categories:
  - AI 实践
  - Agent
tags:
  - 开源协作
  - PR
  - pstack
  - 工作流
---

过去一个月，我一直在用 `pstack` 提开源 PR。两笔在 `alibaba/open-code-review` 被关，分别是 [#1925](https://github.com/alibaba/open-code-review/pull/1925) 和 [#1947](https://github.com/alibaba/open-code-review/pull/1947)；两笔合进去了，分别是 [jackwener/OpenCLI#2844](https://github.com/jackwener/OpenCLI/pull/2844) 和 [longbridge/nsh#6581](https://github.com/longbridge/nsh/pull/6581)。

平时用得很固定，基本就是那几个熟面孔：`/in-your-own-words` 看问题，`/poteto-mode` 干活，`/teach` 补课，`/bro` 和 `/unslop` 改 PR 文案。

跑完四笔，我以为自己拿踩坑换出了一套土办法。`#1925` 跟着 AI 一路加码，滚出 27 个文件 1000 多行，最后被对面一个两百多行的 PR 截胡；`#1947` 自己看代码翻出 `nil Runner` 的边缘问题，问 AI 值不值得提，AI 一顿夸，跑完却顺手重构了 9 个业务文件、复制出 1000 行测试，最后因为没有真实用户触发路径被关 `not planned`。

后面做 `#2844` 和 `#6581` 学乖了。范围死按最小改动，只要觉得主聊天的方案太重或者拿不准选项，我就狂开侧边聊天，换个干净窗口问有没有更轻、能复用的改法。`#6581` 主聊天原本要跨模块传 LUID，就是侧边问出 `PowerPreference::None` 才压成约 50 行业务代码、零公开 API 改动，双显卡实测报错从 335 次掉到 0，当天过审合入。

复盘完这四个 PR，我反而有点虚。代码全是 AI 敲的，流程是套别人的，连最关键的简化思路也是开侧边问出来的。我无非是在主聊天和侧边之间当传话筒，真要把网拔了，这几段代码我一行也写不出来。我一边怀疑自己到底有没有长进，一边还盘算着把这一个月的经验攒成自己的工作流。

然后顺手把早就装在本地的 `pstack` 剩下没动过的目录扫了一遍，直接坐那儿不动了。

我一直拿它当执行器和润色工具，结果自己手动开侧边补位、拿两笔被关 PR 换来的每一条经验，人家早就全写进去了，直接覆盖整条全栈工程流：

- **摸代码与历史**：`/how` 起一个干净只读子代理查架构和归属，`/why` 翻 commit 和 PR 历史挖动机，`/recall` 捞回上下文。
- **压方案与多视角对抗**：`/architect` 强迫先出两套方案比边界，`/arena` 多模型背靠背赛马再跨厂商打分嫁接，嫌重直接喊 `Laziness Protocol` 压回最小改动。
- **找暗病与真验收**：`/blast-radius` 盯小 diff 并跑真实代码证明安全前提，`/interrogate` 派多模型反派往死里打崩分支、只认实锤报错，还有 `/benchmark-checklist` 和 `/create-verification-skill`，连并发状态机都能上 `/create-formal-verification-skill` 和 `/statechart`。
- **发 PR 到合并**：`Opening a PR`、`Babysit` 盯 CI 和评论、`Shipping` 独立验完再合，配 `comment-sicko` 删废话注释。
- **把别人的工作流变成自己的**：`/reflect` 复盘单次会话给 skill 打补丁，`/correct` 把重复错固化进仓库检查，`/automate-me` 直接扫历史聊天生成属于自己的个人模式。

绕了一大圈，从 `pstack` 出发，踩完坑总结完土办法，最后原封不动绕回了 `pstack`。

代码不是自己写的，连自己摸出来的方法论也早被人拆成模块躺在了硬盘里。说实话，我现在还是不太确定自己这一个月到底在学什么。唯一有点实感的是：要不是被关过那两笔千行 PR、在 `#6581` 里手动开侧边把重方案压下来，目录里这几十个名字看一百遍我也不知道它们各自在防什么。

以后代码大概率真是 AI 写了。刚顺手把本地 `pstack` 更新到最新，正好刚补上官方的 Antigravity 适配。下一步少当传话筒，直接拿真实 PR 把 `/how`、`/blast-radius`、`/interrogate` 和 `/reflect` 接进流程里试试看。
