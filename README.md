# KingKongKing

互動網頁藝術初版。固定頁首，每行 50 個字元（含標點），初次進入呈現亂序，上滑時，原先位於視窗上方的文字恢復原文；當時視窗內的文字保留亂序，約往回一個視窗高度即可完全看到原文。慢速下滑延續正序至後方及新生成的經文，快速下滑才全局打亂。接近底部時追加經文，停止維持當前狀態，刷新返回首頁並清除累積長度。

速度判斷採 150 ms 的移動視窗，累積下滑至少 72 px（或可視區高度的 9%，取較大值），且估計速度至少 650 px/s（或可視區高度的 0.85 倍每秒，取較大值），才將全局字序切回亂序。

## 啟動

在 VS Code 開啟專案，以終端機執行：

```sh
npm install
npm start
```

瀏覽 http://localhost:3000 。停止伺服器可按 Control+C。

## 架構

- server.js：Express 提供靜態 HTML、CSS、JS 與經文資料。
- public/script.js：Fisher–Yates 洗牌、捲動方向偵測、經文循環、虛擬化渲染。
- public/style.css：以固定 50 欄佔滿視窗寬度，響應視窗尺寸。
- source/T08n0235.xml：CBETA 原始 XML 與完整來源標頭。

## 經文來源

《金剛般若波羅蜜經》，鳩摩羅什譯，CBETA 大正藏 T08 No. 235。保留原文正文的 5,129 個漢字，及 1,314 個原文標點，移除空白及 XML 編輯標記。標點與漢字均參與循環與洗牌。原始 XML 含 CBETA 版本、授權及出處資訊，供非商業課程使用。

https://cbetaonline.dila.edu.tw/zh/T0235

https://github.com/cbeta-org/xml-p5/blob/master/T/T08/T08n0235.xml
