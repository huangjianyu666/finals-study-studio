# 期末研习室 · Finals Study Studio

一套可以带走、修改和离线使用的中文期末复习网站。课程册把上课节次、考核方式和资料出处放在一起。每道自测都可以先答再核对，标记「再练一次」后会出现在错题本。个人考期与添加的试卷由当前浏览器保管。

## 本地运行

下载源码 ZIP 并解压，或克隆本仓库。从项目根目录启动静态服务器：

```sh
python -m http.server 8000 --bind 127.0.0.1 --directory dist
```

打开 <http://127.0.0.1:8000>。网站使用原生 HTML、CSS、JavaScript，无需安装前端依赖。部署时把 `dist/` 的内容交给任一支持 HTTPS 的静态托管服务。

## 修改入口

| 想改什么 | 文件 |
| --- | --- |
| 页面骨架、导航、视觉设计 | `dist/index.html`、`dist/style.css` |
| 交互、路由、本机保存 | `dist/app.js` |
| 课程、考核方式、上课节次 | `dist/timetable.js` |
| 复习提示、自测题、参考答案 | `dist/science.js`、`dist/humanities.js` |
| 公开材料与来源链接 | `dist/school.js` |

公开版使用示例课表。正式考期、个人登记日期、往年试卷和原创自测要分别标注。替换资料时请先确认使用范围。错题和个人日期保存在本机 localStorage，个人试卷保存在 IndexedDB；换浏览器或清理站点数据会影响这些记录。

## 验证

使用 Node 18 或更新版，从项目根目录运行：

```sh
node scripts/smoke.mjs
```

浏览器中任选一门课，展开参考答案并点「再练一次」，再去错题本重做。另试一次修改教学周、登记考期和添加 PDF，刷新后检查记录。桌面和手机各走一遍。

## 许可

源代码及本项目原创内容采用 [MIT](LICENSE) 许可。字体遵循随附的 [SIL Open Font License](dist/font-license.txt)。公开资料通过链接引用，外部文件由各自权利人管理。

[Grok 修改交接说明](GROK.md)
