# API 边界与安全说明

## REST API

Figma REST Variables API 可用于读取本地 / 已发布变量，以及批量创建、更新、删除变量与变量集合。建议通过后端代理调用，原因是 Figma access token 不能暴露在浏览器端。

## Plugin API

Figma Plugin API 运行在 Figma 插件沙盒中，可以创建变量集合、变量、本地 Styles，并把变量绑定到节点或样式。

## Styles 同步边界

右侧 Styles 面板中的 Paint / Text / Effect / Grid Styles 创建，更适合通过 Plugin API 完成。REST API 不应作为本项目 MVP 中创建 Styles 的主入口。

## 发布限制

如果变量需要作为团队库给其他文件使用，创建或更新后仍需要发布 library changes。
