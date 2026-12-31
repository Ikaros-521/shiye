---
name: 拾页 · AI 对话档案
description: 在同一处按来源查找、阅读和导出对话。
colors:
  ink: "#20263a"
  soft: "#5e677d"
  paper: "#fff"
  rail: "#f1f3fb"
  line: "#e4e7f0"
  indigo: "#4a4fc9"
  light: "#e1e5fe"
  ghost: "#f5f6fb"
  focus: "#686de5"
  gold: "#b47004"
  match: "#ffeba4"
  hit: "#ffcd52"
  selected: "#eef0ff"
  question: "#f4f5fb"
typography:
  headline: {fontSize: "21px", fontWeight: 625, lineHeight: 1.5}
  section: {fontSize: "19px", fontWeight: 640, lineHeight: 1.5}
  title: {fontSize: "15px", fontWeight: 600, lineHeight: 1.6}
  body:
    fontFamily: '-apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif'
    fontSize: "15px"
    lineHeight: 1.9
  control: {fontSize: "14px", fontWeight: 500, lineHeight: 1.5}
  preview: {fontSize: "13px", fontWeight: 400, lineHeight: 1.7}
  label: {fontSize: "12px", fontWeight: 450, lineHeight: 1.5}
  code: {fontFamily: "Menlo, monospace", fontSize: "13px", lineHeight: 1.65}
rounded:
  mark: "3px"
  button: "9px"
  field: "11px"
  group: "15px"
  dialog: "19px"
spacing:
  nav-gap: "4px"
  tool-gap: "9px"
  inset: "14px"
  gutter: "16px"
  message-gap: "32px"
components:
  button-primary: {backgroundColor: "{colors.indigo}", textColor: "{colors.paper}", rounded: "{rounded.button}", padding: "0 14px", typography: "{typography.control}"}
  button-primary-hover: {backgroundColor: "#3d42b1"}
  button-secondary: {backgroundColor: "{colors.paper}", textColor: "#39435d", rounded: "{rounded.button}", padding: "0 14px", typography: "{typography.control}"}
  button-link: {textColor: "{colors.indigo}", padding: "0 14px", rounded: "{rounded.button}"}
  button-favorite: {textColor: "{colors.gold}", rounded: "{rounded.button}", padding: "0"}
  nav-active: {backgroundColor: "{colors.light}", textColor: "#383fb6", rounded: "{rounded.button}", padding: "0 14px"}
  search: {backgroundColor: "{colors.ghost}", rounded: "{rounded.field}", padding: "0 13px", height: "43px"}
  row-selected: {backgroundColor: "{colors.selected}", textColor: "#25285d", rounded: "{rounded.field}", padding: "14px 14px 15px"}
  question: {backgroundColor: "{colors.question}", textColor: "{colors.ink}", rounded: "{rounded.field}", padding: "15px 18px", typography: "{typography.body}"}
  dialog: {width: "520px", padding: "28px", rounded: "{rounded.dialog}", textColor: "{colors.ink}"}
---

# Design System: 拾页 · AI 对话档案

## Overview

**Creative North Star: "彩签档案夹"**

雾蓝侧栏列出来源，白色纸面并排放置对话目录和原文。选中一条记录时，左侧仍能看见所属平台，中间保留摘要，右侧展开完整问答。

靛蓝标记当前范围，暖黄标出值得回看的词句。空库用档案夹插图引出添加方式，有记录后让出空间给文字。

**Key Characteristics:**
- 来源、日期和标题分层排列。
- 搜索结果与原文使用相同的黄色标记。
- 问题带浅底，回答直接排在白底上。

## Colors

### Primary

靛蓝（indigo）用于主操作、链接与输入光标。浅靛蓝（light）标记导航范围，颜色更浅的 selected 标记当前记录。键盘焦点使用独立的 focus 描边。

### Secondary

金褐色（gold）勾出收藏星标，内部填充暖黄。淡黄（match）覆盖所有命中词，金黄（hit）指明正文当前位置。

**The 双层标记 Rule.** 用整行浅蓝标出当前对话，只给命中的字词铺黄色。

### Neutral

墨蓝（ink）用于正文，灰蓝（soft）用于日期和摘要。纸白（paper）承载内容，雾蓝（rail）区分侧栏，细线（line）分隔栏位。搜索框（ghost）与问题底色（question）都比侧栏浅。

## Typography

正文使用系统无衬线字体，中文回退至苹方、微软雅黑。日期与计数采用等宽数字，代码使用 Menlo 和等宽后备字体。

对话标题、列表栏名、记录标题依次使用 headline、section、title。记录标题和正文同为 15px，前者加粗，后者以 1.9 倍行高留出阅读空间。控件、摘要、时间依次缩小至 14、13、12px。

## Layout

桌面侧栏宽度为 clamp(220px, 17.2vw, 260px)，目录为 clamp(300px, 27vw, 420px)，阅读区占余宽。顶部工具栏高 82px，搜索框最宽 625px。目录和原文独立滚动，单条消息最宽 74ch，消息间隔 32px。

窗口缩至 1100px 时阅读工具可换行，1090px 时侧栏收至 190px，945px 时改用 235px 抽屉。725px 及以下，顶部降至 66px，列表与原文切换显示，阅读页提供返回按钮。

## Elevation & Depth

常驻区域用底色和 1px 分隔线划界。对话框配半透明遮罩与 `0 24px 90px #1919192b` 阴影，底部状态提示使用 `0 10px 30px #16204921`。减少动态效果时关闭过渡、弹窗入场和同步旋转。

## Shapes

圆角随容器增大，从文字标记、按钮、输入框到来源组和弹窗逐级展开。来源组共用一圈外框，内部按行分隔。工具图标用圆头线条绘制，平台图标保留各自配色。

## Components

- **操作按钮**　常规最小高度 38px。添加和同步用靛蓝实底，文件导入与批量导出用白底描边。悬停时主按钮加深，普通按钮按下时底色加深。键盘焦点外扩 2px，描边 3px，禁用时不透明度为 52%。
- **搜索框**　放大镜在左，快捷键提示在右。聚焦时底色转白并显示 2px 焦点环。正文匹配数与前后跳转放在阅读标题下。
- **导航与目录**　平台名称和数量左右对齐。记录行依次展示出处、单行标题、单行摘要，超长内容以省略号收尾。悬停底色浅于选中底色。
- **问答**　每段上方列出说话人、时间和复制按钮。保留正文换行，代码块独立横向滚动。
- **添加与设置**　空库和添加弹窗共用三行来源选择器。同步期间禁用重复操作。底部提示显示进度与结果，失败时改为深红底并延长至 7 秒。

## Do's and Don'ts

### Do:
- **Do** 在来源图标旁保留平台名，计数靠右对齐。
- **Do** 保留正文的 74ch 宽度上限和 1.9 倍行高。

### Don't:
- **Don't** 把整条命中记录涂成黄色。
- **Don't** 给常驻目录行或每段回答添加浮层阴影。
