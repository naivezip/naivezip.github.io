---
title: 用两套不同的 pstack 工作流提了两个 PR，记录一下截然不同的体感
date: 2026-12-07 14:10:00
categories:
  - AI 实践
  - Agent
tags:
  - 开源协作
  - PR
  - pstack
  - Swarm
  - agent-manager
---

最近给 `wainmann/agent-manager` 连续提了两个修 bug 的 PR：[#1228](https://github.com/wainmann/agent-manager/pull/1228) 和 [#1236](https://github.com/wainmann/agent-manager/pull/1236)。

两个 PR 目前都还没合并，我也暂时不打算下什么结论。只是这两次我用的是完全不同的两套工作流——大体都节选自 `pstack` 这个 skill 集合——跑完之后，我对这两个 PR 的体感反差挺大的，趁着记忆还新鲜，把两种情况如实记录下来。

---

## 情况一：PR #1228（`reframe` + `sharpen` → `swarm`）

[#1228](https://github.com/wainmann/agent-manager/pull/1228) 对应的是 Issue [#483](https://github.com/wainmann/agent-manager/issues/483)：在 `agent-manager` 里通过 Quick Prompt 给 OpenCode 发斜杠命令（比如 `/init`）时，OpenCode 2 会弹出 `/` 命令菜单，把第一下 `Enter` 吃掉，导致命令没真正执行；新建会话传 `--prompt "/init"` 也只是预填在输入框里，不会触发执行。

这次我走了一套比较偏 SOP 的流程：先用 `reframe` 和 `sharpen` 把问题重写、细化一遍，然后再开 `swarm` 去拆解实现。

最后跑出来的结果有点出乎意料——**一开始整个改动飙到了两千多行**。我看着实在太大，让 AI 把不必要的测试和注释砍了一轮，压缩完之后，提上去的版本依然是 **24 个文件，`+722 / -66`**：

- 在 `internal/config/builtin.go` 里给 `opencode` 加了 `slash_command_menu` 标记，还把 `minimum_version` 提到了 `"2.0.0"`；
- 在 `internal/status/composer.go` 里加了基于光标位置的输入框状态和文本解析（还要排除宽屏侧栏、底栏和命令菜单弹窗行）；
- 扩展了 `internal/tmux/input.go`，新增 `SubmitWithOptionsContext`，支持发前加锁检查、回显前校验和最多两次 `Enter`；
- 新建了一个 `internal/delivery` 包统一接管斜杠命令发送，并顺带改了 `tools/architecture/check-ui-boundaries/boundaries.go` 的架构依赖白名单；
- 把 Quick Prompt（`internal/ui/quick/send`）、`agent-manager type`（`internal/sessioncmd`）、后台 `PendingInputs` / inbox 投递（`internal/execution`）、`internal/store/pending_inputs.go` 和 `internal/launch` 全部串了一遍。

推上去之后，CodeRabbit 对这个 PR 的评估是 **Complex（约 45 分钟 review 成本）**，连续给了 **3 轮 `CHANGES_REQUESTED`**，目前还留着 9 个未关闭的 review thread，问的也大多是跨层边界细节——比如 `load-buffer` 失败返回 `SendPhaseLoadStarted` 时是否释放 claim、发送 deadline 传递、弹窗行误判之类的问题。

说实话，做完这个 PR 我自己最大的感受就是**有点看不懂**。最直接的困惑是：**我不太理解，为了修这一个 bug，改动为什么会大到这种程度**——哪怕砍掉了一千多行多余的测试和注释，剩下的 24 个文件、700 多行改动摆在眼前，我依然很难一眼分辨哪些是非改不可的，哪些是在 `reframe`、`sharpen` 和 `swarm` 几层流转里滚雪球滚出来的。

---

## 情况二：PR #1236（`in-your-own-words` → 复现 → 定位 → 修复 → 回归测试）

隔了一天提的 [#1236](https://github.com/wainmann/agent-manager/pull/1236) 对应 Issue [#1072](https://github.com/wainmann/agent-manager/issues/1072)：在 focus 模式下，`EncodeKey` 只映射了 `ctrl+a` 到 `ctrl+z` 和少数命名按键，导致 `ctrl+]`、`ctrl+\`、`ctrl+^`、`ctrl+_`、`ctrl+@` 全被悄悄吞掉，哪怕在设置里关掉 `resize` 或改掉 `detach` 快捷键，这些键还是到不了底层的 agent（比如 Vim 里的 `ctrl+]` 跳转）。

这次我没有再套重流程，而是换成了很直接的一条线：

1. 先用 `in-your-own-words`，让 AI 用自己的话把问题和目标复述出来；
2. 让 AI 先复现这个 bug；
3. 定位源码位置并做修复；
4. 补上回归测试，顺带在真实会话里验证一遍。

过程中有一个很具体的收获：Issue #1072 原作者在描述里猜测“把这几个键加到 `namedKeys` 就行”。但实际复现下来发现 `ctrl+\` 是个坑——在 tmux 的 control mode 下，传 `C-\` 会因为末尾反斜杠直接触发 `parse error: syntax error`；如果转义写成 `C-\\`，又会把直传 argv 的 `SendRaw` 搞坏，直接把字面量 `C-\\` 打进 pane 里。

拿到这个真实报错之后，改法就很明确了：其余四个键（`C-@`、`C-]`、`C-^`、`C-_`）放进 `namedKeys`，`ctrl+\` 单独走已有的 `send-keys -H` 发原始字节 `0x1c`（带 Alt 时发 `0x1b 0x1c`）。最后在 WSL2 的真实 `tmux 3.4` 会话里依次按下五个键，pane 里准确收到了 `1d 1c 1e 1f 00`。

整个 PR 提交上去只有 **1 个 commit，3 个文件，`+125 / -36`**：

- 生产代码只动了 `internal/ui/focus/encode.go`（`+48 / -35`）；
- 其余两处都是测试：`internal/ui/focus/encode_test.go` 和回归测试 `internal/ui/focus_adapter_keys_test.go`。

CodeRabbit 扫了一遍，首次审查直接给了 **APPROVED**。

我对 #1236 心里要踏实得多。倒不是敢打包票绝对零瑕疵，而是全程跟下来，**我觉得 AI 拿到了足够、对路的上下文，所以它的修补大概率是没问题的**。这种一步步对齐、复现、定位、修补、补测试的节奏，也更贴近我自己平时对 fix bug 的掌握感。

---

## 两个 PR 的现状对照

把两边的基本信息并排摆在一起看，反差更直观一些：

| 对比项 | PR #1228（Closes #483） | PR #1236（Closes #1072） |
| :--- | :--- | :--- |
| **工作流** | `reframe` + `sharpen` → `swarm` | `in-your-own-words` → 复现 → 定位源码 → 修复 → 回归测试 |
| **改动规模** | 最初 2000+ 行；砍掉冗余测试和注释后 **24 文件，+722 / -66** | **3 文件，+125 / -36**（生产代码仅 1 个文件） |
| **CodeRabbit 反馈** | Complex（~45m），3 轮 `CHANGES_REQUESTED`，9 个未关闭 thread | 1 个 commit，直接 `APPROVED` |
| **当前状态** | Open（待维护者 review） | Open（待维护者 review） |
| **个人体感** | 不太理解为什么改这么大，有点看不懂 | 感觉 AI 上下文够了，修补大概率稳，更贴合修 bug 的直觉 |

当然，#483 和 #1072 这两个 Issue 本身的复杂度也不在一个量级上——OpenCode 的命令菜单确实横跨了 Quick Prompt、启动参数和后台队列，不像按键编码那么集中，不能把所有差异都直接归到工作流上。

不过，同样是用 AI 提 PR，一种是走完一整套 SOP 后对着 24 个文件发懵，另一种是跟着复现和定位一步步收口、对那 100 多行改动心里有数，这两种体验本身就很值得记一笔。至于两个 PR 后面维护者会怎么看、最后能不能合，就等后续反馈了。
