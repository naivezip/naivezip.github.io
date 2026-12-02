---
title: 关于
date: 2026-03-24 21:11:28
---

这里是 **naive** 的个人技术博客，记录 AI-Native 工程实践、Agent 工作流实验，以及日常踩坑与排障复盘。

## 开源贡献

- [ZJU-REAL/Easel #63](https://github.com/ZJU-REAL/Easel/pull/63)（已合并）：隔离测试环境中的 `openclaw.json`，避免测试用例改写用户真实配置
- [ZJU-REAL/Easel #60](https://github.com/ZJU-REAL/Easel/pull/60)（已合并）：修复非默认 profile 下端口写死 `18789` 导致网关离线、对话静默退回 CLI 的问题
- [openpi-dev/openpi #491](https://github.com/openpi-dev/openpi/pull/491)（已合并）：在 `explicit` 模式下启动或恢复 Goal 后开放生命周期工具（#464）
- [jackwener/OpenCLI #2844](https://github.com/jackwener/OpenCLI/pull/2844)（进行中）：修复浏览器 `get text` 默认返回可见 `innerText`

## 原创项目

- [pi-swarm](https://github.com/naivezip/pi-swarm)（TypeScript）：受 Antigravity Swarm 启发、为 Pi Coding Agent 构建的多智能体协作工具
- [learn-with-obsidian](https://github.com/naivezip/learn-with-obsidian)（Agent Skill）：在多轮会话中通过 `opencli` 获取课程或原始学习资料的完整内容，整理为自洽、教材级质量的 Obsidian Markdown 讲义笔记库，可通过 `npx skills add naivezip/learn-with-obsidian -g -y` 安装
