# Christmas Mode / 圣诞模式

A lightweight, HUD-friendly Christmas mode plugin for any Homecraft site. Opens directly in instant snow cover (preserving live day/night) with a glowing red countdown toggle (`16d` / `16天`), warm-lit voxel Christmas trees, eaves icicles, fireplace stockings, an interactive snowman, Santa hats & pet antlers, a classic *We Wish You a Merry Christmas* soundtrack unified with the built-in top-right sound switch (`preload="none"`, `0.95x` tempo), walk-friendly snowball throwing (tap trees/snowman, press the snowball button / `B`, or right-click on desktop), and a Christmas-tree camera angle inside Photo Studio.<br>
轻量不侵入原站 UI 的圣诞模式插件。默认开屏直接进入瞬时洁白厚雪（自动跟随实时昼夜），右上角配备红底流光倒计时开关（点一下即可退出），包含暖金呼吸体素圣诞树、屋檐冰棱、壁炉圣诞袜、互动雪人、主角与宠物圣诞装扮、与自带喇叭开关合一的经典《We Wish You a Merry Christmas》音乐（按需加载、`0.95x` 节奏）、不影响点击走路的扔雪球玩法（点圣诞树/雪人直接砸、点雪球键或按 `B` 一键连发、桌面端支持右键指哪砸哪）以及拍照模式圣诞树专属机位。

| 中文 | English |
| :---: | :---: |
| <img src="preview-zh.webp" width="320" alt="圣诞模式"> | <img src="preview-en.webp" width="320" alt="Christmas Mode"> |

## Installation / 安装

See [AGENTS.md](AGENTS.md), or install via CLI:

```sh
npx --yes github:terryHu7/homecraft-plugins add christmas-mode
```

Then enable it in `home.config.js`:

```js
plugins: ['christmas-mode'],
```

## Options / 配置项

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `startActive` | `boolean` | `true` | Start directly in Christmas mode on load / 是否进站默认开启圣诞模式 |
| `aurora` | `boolean` | `true` | Night aurora sky ribbon / 夜间北境极光 |
| `snowball` | `boolean` | `true` | Walk-friendly snowball throwing (tap targets, button/`B`, right-click) / 扔雪球互动 |
| `tracks` | `array` | bundled CC-BY track | Custom audio URLs or `[{ title, artist?, src }]` / 自定义圣诞背景音乐 |
| `volume` | `number` | `0.44` | Soundtrack volume (`0.05`–`1.0`) / 圣诞音乐音量 |
| `playbackRate` | `number` | `0.95` | Soundtrack tempo (`0.5`–`1.5`, pitch preserved) / 音乐倍速（保音高） |
| `icicles` | `boolean` | `true` | Roofline icicles / 屋檐冰棱 |
| `stockings` | `boolean` | `true` | Auto fireplace stockings / 自动壁炉圣诞袜 |
| `mailboxDecor` | `boolean` | `true` | Mailbox snow cap & ribbon / 邮箱积雪帽与红丝带 |
| `trees` | `array` | auto | Custom `[{ x, z, y?, scale?, outdoor? }]` / 自定义圣诞树坐标 |
| `snowman` | `object \| false` | auto | Custom `{ x, z, y?, yaw? }` or `false` / 自定义雪人坐标 |
| `wreaths` | `array` | auto | Custom door garlands & wreaths / 自定义门廊花环 |

## Music Credit / 音乐署名

Bundled audio is licensed under [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/):

- *We Wish You a Merry Christmas* by Kevin MacLeod ([incompetech.com](https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1100369), ISRC `USUAN1100369`)
