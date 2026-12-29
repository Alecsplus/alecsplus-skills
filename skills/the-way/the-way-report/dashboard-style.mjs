// The inline CSS of the dashboard page, light and dark.
export const STYLE = `
:root{--bg:#F4F3EF;--card:#FFFFFF;--line:#E3E1DA;--control:#C9C6BC;--text:#1E1E1C;--muted:#5F5F5A;--faint:#6B6B66;--grid:#ECEAE3;--axis:#C9C6BC;--rowline:#F0EEE8;--chip:#EEF2FB;--chipText:#1E3A8A;--soft:#F9F8F5;--blue:#2457C5;--green:#1F8A70;--orange:#C2410C;--activeBg:#1E1E1C;--activeText:#FFFFFF;--tipBg:#1E1E1C;--tipText:#F4F3EF;--link:#2457C5;--linkHover:#163B8C;--spark:#8A8A84;--shadow:rgba(0,0,0,0.18)}
[data-theme="dark"]{--bg:#15151A;--card:#1F1F26;--line:#2E2E36;--control:#3A3A42;--text:#ECEAE3;--muted:#A3A19A;--faint:#A3A19A;--grid:#2E2E36;--axis:#5C5C66;--rowline:#2E2E36;--chip:#243457;--chipText:#C9D8FB;--soft:#1A1A20;--blue:#8FB0F5;--green:#5FD3B5;--orange:#F5A26B;--activeBg:#ECEAE3;--activeText:#15151A;--tipBg:#ECEAE3;--tipText:#15151A;--link:#8FB0F5;--linkHover:#B7CCF9;--spark:#A3A19A;--shadow:rgba(0,0,0,0.5)}
*{box-sizing:border-box}
body{margin:0;font-family:Inter,system-ui,sans-serif;color:var(--text);background:var(--bg);font-size:14px;line-height:1.45}
a,.link{color:var(--link)}a:hover,.link:hover{color:var(--linkHover)}
.link{border:0;background:none;padding:0;font:inherit;text-decoration:underline;cursor:pointer}
.page{max-width:1360px;margin:0 auto;padding:28px 40px 48px;display:flex;flex-direction:column;gap:26px}
h1,h2,h3{margin:0}h1{font-size:26px;font-weight:700;letter-spacing:-0.01em}h2{font-size:18px;font-weight:600}h3{font-size:15px;font-weight:600}
header{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px}
.titleRow{display:flex;align-items:baseline;gap:14px}.titleRow span,.muted{color:var(--muted)}.faint{color:var(--faint);font-size:12px}
.tools{display:flex;align-items:center;gap:14px}
.seg{display:inline-flex;border:1px solid var(--control);border-radius:8px;overflow:hidden}
.seg button{height:36px;padding:0 14px;border:0;border-left:1px solid var(--control);background:var(--card);color:var(--text);font:inherit;cursor:pointer;display:inline-flex;align-items:center;justify-content:center}
.seg button:first-child{border-left:0}
.seg.small button{height:34px}.seg.icons button{width:40px;padding:0}.seg.tight button{padding:0 12px}
.seg button.on{background:var(--activeBg);color:var(--activeText);font-weight:500}
.card{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:16px 20px;display:flex;flex-direction:column;gap:14px}
.filters{display:grid;grid-template-columns:minmax(0,3fr) minmax(0,2fr);gap:20px}
.cardHead,.rowHead{display:flex;align-items:center;gap:8px}
.eyebrow{font-size:12px;font-weight:600;letter-spacing:0.06em;text-transform:uppercase;color:var(--faint)}
.fields{display:flex;flex-direction:column;gap:10px}
.fieldRow{display:flex;align-items:center;gap:10px;flex-wrap:wrap}.fieldRow.wide{gap:24px}
.fieldRow .label{width:72px;color:var(--muted)}.fieldRow .labelShort{color:var(--muted)}.whenCard .fieldRow .label{width:64px}
.pair{display:flex;align-items:center;gap:10px}
.projectField{position:relative;flex:1 1 320px}
.projectBox{display:flex;flex-wrap:wrap;align-items:center;gap:6px;padding:4px 6px;border:1px solid var(--control);border-radius:8px;background:var(--card);min-height:36px}
.chips{display:contents}
.chip{display:inline-flex;align-items:center;gap:6px;padding:3px 10px;border-radius:999px;background:var(--chip);color:var(--chipText);font-size:13px;font-weight:500}
.chip button{width:18px;height:18px;margin-right:-6px;border:0;border-radius:50%;background:transparent;color:var(--chipText);font:inherit;font-size:14px;line-height:1;padding:0;cursor:pointer}
.projectBox input{flex:1 1 140px;min-width:120px;height:26px;border:0;font:inherit;font-size:13px;color:var(--text);background:transparent;outline:none}
.matches{display:none;position:absolute;left:0;right:0;top:100%;margin-top:4px;max-height:260px;overflow:auto;background:var(--card);border:1px solid var(--control);border-radius:8px;box-shadow:0 6px 20px var(--shadow);z-index:6}
.projectField:focus-within .matches{display:block}
.matches button{display:flex;justify-content:space-between;width:100%;padding:8px 12px;border:0;background:transparent;color:var(--text);font:inherit;text-align:left;cursor:pointer}
.matches button:hover{background:var(--soft)}.matches .count,.matches .empty{color:var(--faint);font-size:12px}.matches .empty{padding:8px 12px}
.plain{height:36px;padding:0 12px;border:1px solid var(--control);border-radius:8px;background:var(--card);font:inherit;color:var(--text);cursor:pointer}
label.date{display:inline-flex;align-items:center;gap:6px;color:var(--muted)}
input[type=date]{height:36px;padding:0 8px;border:1px solid var(--control);border-radius:8px;font:inherit;color:var(--text);background:var(--card);color-scheme:light}
[data-theme="dark"] input[type=date]{color-scheme:dark}
.infoWrap{position:relative;display:inline-flex}
.info{width:20px;height:20px;border:1px solid var(--control);border-radius:50%;background:var(--card);color:var(--faint);font:inherit;font-size:11px;font-weight:600;padding:0;cursor:pointer}
.infoWrap.open .info,.info:hover{background:var(--activeBg);color:var(--activeText)}
.infoText{display:none;position:absolute;top:28px;width:260px;padding:10px 12px;background:var(--tipBg);color:var(--tipText);border-radius:8px;font-size:13px;font-weight:400;line-height:1.4;text-transform:none;letter-spacing:0;box-shadow:0 6px 20px var(--shadow);z-index:8}
.infoWrap.left .infoText{left:0}.infoWrap.right .infoText{right:0}
.infoWrap:hover .infoText,.infoWrap:focus-within .infoText,.infoWrap.open .infoText{display:block}
section{display:flex;flex-direction:column;gap:14px}
.sectionHead{display:flex;flex-wrap:wrap;align-items:baseline;justify-content:space-between;gap:12px}.sectionHead .lead{display:flex;align-items:baseline;gap:12px}
.tiles3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:20px}
.tile{padding:20px 22px;gap:10px}
.tileHead{display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:14px;font-weight:600}
.big{display:flex;align-items:baseline;gap:10px}.big b{font-size:40px;font-weight:700;line-height:1}.big span{color:var(--muted)}
.c0.big b{color:var(--blue)}.c1.big b{color:var(--green)}.c2.big b{color:var(--orange)}
.tileScale{display:flex;justify-content:space-between;font-size:12px;color:var(--faint)}
.note{font-size:12px;color:var(--faint)}
.habit{display:flex;flex-wrap:wrap;align-items:center;gap:8px;color:var(--muted);padding:0 4px}.habit .habitTitle{font-weight:600;color:var(--text)}.habit b{color:var(--text)}
svg text{font-family:inherit}
.base{stroke:var(--line);stroke-width:0.5}
.trend{fill:none;stroke-width:1.6;vector-effect:non-scaling-stroke;stroke-linecap:round;stroke-linejoin:round}
.c0.trend,.c0.line{stroke:var(--blue)}.c1.trend,.c1.line{stroke:var(--green)}.c2.trend,.c2.line{stroke:var(--orange)}
.c0.bar,.c0.dot,.c0.swatch,.c0.swatchLine{fill:var(--blue)}.c1.bar,.c1.dot,.c1.swatch,.c1.swatchLine{fill:var(--green)}.c2.bar,.c2.dot,.c2.swatch,.c2.swatchLine{fill:var(--orange)}
i.swatch,i.swatchLine{display:inline-block}
i.c0{background:var(--blue)}i.c1{background:var(--green)}i.c2{background:var(--orange)}
.swatch{width:12px;height:12px;border-radius:2px}.swatchLine{width:18px;height:3px;border-radius:2px}.swatchOutline{background:none!important;border:1px solid var(--axis);box-sizing:border-box}
.chartHead{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px}
.legend{display:flex;flex-wrap:wrap;gap:18px;font-size:13px;color:var(--muted)}.legend span{display:inline-flex;align-items:center;gap:6px}
.chartCard{padding:20px 22px;gap:12px}.chartCard h2{font-size:16px}.hint{font-size:12px;color:var(--faint)}
.gridLine{stroke:var(--grid)}.axisLine{stroke:var(--axis)}.axisText{font-size:11px;fill:var(--faint)}.xText{font-size:12px;fill:var(--muted)}
.line{fill:none;stroke-width:2.5}.outline{fill:none;stroke:var(--axis)}.valueLabel{font-size:12px;font-weight:600}.c0.valueLabel{fill:var(--blue)}.c1.valueLabel{fill:var(--green)}.c2.valueLabel{fill:var(--orange)}.outlineLabel{font-size:11px;fill:var(--faint)}
.band{fill:transparent}.dotEmpty{fill:transparent}.hit .tip{opacity:0;pointer-events:none}.hit:hover .tip{opacity:1}
.tip rect{fill:var(--tipBg)}.tip text{font-size:12px;fill:var(--tipText)}.tip .tipHead{font-weight:600}
.whereGrid{display:grid;grid-template-columns:minmax(0,3fr) minmax(0,2fr);gap:20px}.stack{display:flex;flex-direction:column;gap:20px}
.panel{padding:18px 22px;gap:8px}
table{width:100%;border-collapse:collapse}
th{padding:8px 6px;font-weight:500;font-size:12px;color:var(--faint);text-align:left;border-bottom:1px solid var(--line)}
td{padding:8px 6px;border-bottom:1px solid var(--rowline)}tr:last-child td{border-bottom:0}
th.n,td.n{text-align:right}td.hot{color:var(--orange);font-weight:600}td.zero{color:var(--faint)}
.collapsed .extra{display:none}
.nameCell{display:inline-flex;align-items:center;gap:6px}
.globeMark{display:inline-flex;color:var(--blue)}.globeMark svg{fill:none;stroke:var(--blue);stroke-width:1.2}
.legendGlobal{font-size:13px;color:var(--muted);display:inline-flex;align-items:center;gap:6px}
.pairs{list-style:none;margin:0;padding:0;display:flex;flex-direction:column}
.pairs li{display:flex;justify-content:space-between;align-items:center;padding:8px 0;border-bottom:1px solid var(--rowline)}.pairs li:last-child{border-bottom:0}.pairs b.hot{color:var(--orange)}
.chips2{display:flex;flex-wrap:wrap;gap:8px}.chips2 span{padding:4px 10px;border:1px solid var(--line);border-radius:999px;font-size:13px}
.way{padding-top:20px;border-top:1px solid var(--line);gap:12px}.way h2{font-size:16px;color:var(--muted)}.way .sectionHead .lead{align-items:center;gap:8px}
.wayTiles{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:14px}
.wayTile{background:var(--soft);border:1px solid var(--line);border-radius:10px;padding:12px 14px;display:flex;flex-direction:column;gap:6px}.wayTile.dashed{border-style:dashed;border-color:var(--control)}
.wayTile .name{font-size:12px;color:var(--muted)}.wayTile .row{display:flex;align-items:baseline;justify-content:space-between}.wayTile .count{font-size:22px;font-weight:600}.wayTile.dashed .count{color:var(--muted)}
.spark{fill:none;stroke:var(--spark);stroke-width:1.5;vector-effect:non-scaling-stroke;stroke-linecap:round}.spark.dashed{stroke-dasharray:3 2}.rowSpark{fill:none;stroke:var(--blue);stroke-width:1.5;vector-effect:non-scaling-stroke;stroke-linecap:round}
footer{color:var(--faint);font-size:12px}
@media (max-width:1000px){.page{padding:20px 16px 40px}.filters,.whereGrid,.tiles3{grid-template-columns:minmax(0,1fr)}.wayTiles{grid-template-columns:repeat(2,minmax(0,1fr))}}
`;
