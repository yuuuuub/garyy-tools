// Selected dsh-liuyao 0.2.2 engine modules, commit 264ddddf6c6fd0bf9e741b7a4a67629c0b018e50 (MIT, see NAJIA-LICENSE.txt).
var Najia = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // selected.js
  var selected_exports = {};
  __export(selected_exports, {
    elementOfBranch: () => elementOfBranch,
    najiaOf: () => najiaOf,
    palaceOf: () => palaceOf,
    relativeOf: () => relativeOf,
    trigramOf: () => trigramOf
  });

  // lib/engine/tables.js
  var BRANCH_ELEMENT = {
    子: "水",
    丑: "土",
    寅: "木",
    卯: "木",
    辰: "土",
    巳: "火",
    午: "火",
    未: "土",
    申: "金",
    酉: "金",
    戌: "土",
    亥: "水"
  };
  var TRIGRAMS = [
    { name: "乾", symbol: "☰", lines: [1, 1, 1], element: "金", nature: "天" },
    { name: "兑", symbol: "☱", lines: [1, 1, 0], element: "金", nature: "泽" },
    { name: "离", symbol: "☲", lines: [1, 0, 1], element: "火", nature: "火" },
    { name: "震", symbol: "☳", lines: [1, 0, 0], element: "木", nature: "雷" },
    { name: "巽", symbol: "☴", lines: [0, 1, 1], element: "木", nature: "风" },
    { name: "坎", symbol: "☵", lines: [0, 1, 0], element: "水", nature: "水" },
    { name: "艮", symbol: "☶", lines: [0, 0, 1], element: "土", nature: "山" },
    { name: "坤", symbol: "☷", lines: [0, 0, 0], element: "土", nature: "地" }
  ];
  var TRIGRAM_BY_NAME = new Map(TRIGRAMS.map((trigram) => [trigram.name, trigram]));
  var TRIGRAM_BY_LINES = new Map(TRIGRAMS.map((trigram) => [trigram.lines.join(""), trigram]));
  var PALACE_ORDER = ["乾", "坎", "艮", "震", "巽", "离", "坤", "兑"];
  var NAJIA = {
    乾: { inner: ["甲子", "甲寅", "甲辰"], outer: ["壬午", "壬申", "壬戌"] },
    坎: { inner: ["戊寅", "戊辰", "戊午"], outer: ["戊申", "戊戌", "戊子"] },
    艮: { inner: ["丙辰", "丙午", "丙申"], outer: ["丙戌", "丙子", "丙寅"] },
    震: { inner: ["庚子", "庚寅", "庚辰"], outer: ["庚午", "庚申", "庚戌"] },
    巽: { inner: ["辛丑", "辛亥", "辛酉"], outer: ["辛未", "辛巳", "辛卯"] },
    离: { inner: ["己卯", "己丑", "己亥"], outer: ["己酉", "己未", "己巳"] },
    坤: { inner: ["乙未", "乙巳", "乙卯"], outer: ["癸丑", "癸亥", "癸酉"] },
    兑: { inner: ["丁巳", "丁卯", "丁丑"], outer: ["丁亥", "丁酉", "丁未"] }
  };
  var ELEMENT_GENERATES = { 木: "火", 火: "土", 土: "金", 金: "水", 水: "木" };
  var ELEMENT_CONTROLS = { 木: "土", 土: "水", 水: "火", 火: "金", 金: "木" };
  var relativeOf = (palaceElement, branch) => {
    const other = BRANCH_ELEMENT[branch];
    if (other === void 0) throw new Error(`relativeOf: 未知地支 ${branch}`);
    if (other === palaceElement) return "兄弟";
    if (ELEMENT_GENERATES[palaceElement] === other) return "子孙";
    if (ELEMENT_CONTROLS[palaceElement] === other) return "妻财";
    if (ELEMENT_CONTROLS[other] === palaceElement) return "官鬼";
    return "父母";
  };

  // lib/engine/palace.js
  var PALACE_STEPS = [
    { index: 0, name: "八纯", shi: 6, ying: 3, flip: [] },
    { index: 1, name: "一世", shi: 1, ying: 4, flip: [0] },
    { index: 2, name: "二世", shi: 2, ying: 5, flip: [0, 1] },
    { index: 3, name: "三世", shi: 3, ying: 6, flip: [0, 1, 2] },
    { index: 4, name: "四世", shi: 4, ying: 1, flip: [0, 1, 2, 3] },
    { index: 5, name: "五世", shi: 5, ying: 2, flip: [0, 1, 2, 3, 4] },
    // 游魂：五世卦再变第四爻（下标 3）。
    { index: 6, name: "游魂", shi: 4, ying: 1, from: 5, flip: [3] },
    // 归魂：游魂卦内卦三爻一并还原为本宫内卦。
    { index: 7, name: "归魂", shi: 3, ying: 6, from: 6, flip: [0, 1, 2] }
  ];
  var flipAt = (lines, indices) => {
    const next = [...lines];
    for (const index of indices) next[index] = next[index] ? 0 : 1;
    return next;
  };
  var pureHexagramLines = (palaceName) => {
    const trigram = TRIGRAM_BY_NAME.get(palaceName);
    if (trigram === void 0) throw new Error(`未知卦宫 ${palaceName}`);
    return [...trigram.lines, ...trigram.lines];
  };
  var buildPalace = (palaceName) => {
    const trigram = TRIGRAM_BY_NAME.get(palaceName);
    const pure = pureHexagramLines(palaceName);
    const produced = [{ lines: pure, step: PALACE_STEPS[0] }];
    for (const step of PALACE_STEPS.slice(1)) {
      const base = step.from === void 0 ? pure : produced.find((entry) => entry.step.index === step.from)?.lines;
      if (base === void 0) throw new Error(`八宫推导失败：${palaceName} 缺少世次 ${String(step.from)}`);
      produced.push({ lines: flipAt(base, step.flip), step });
    }
    return { palaceName, element: trigram.element, entries: produced };
  };
  var allPalaceEntries = () => {
    const list = [];
    for (const palaceName of PALACE_ORDER) {
      const { element, entries } = buildPalace(palaceName);
      for (const entry of entries) {
        list.push({
          palace: palaceName,
          palaceElement: element,
          step: entry.step.index,
          stepName: entry.step.name,
          shi: entry.step.shi,
          ying: entry.step.ying,
          lines: entry.lines
        });
      }
    }
    return list;
  };
  var INDEX = new Map(allPalaceEntries().map((entry) => [entry.lines.join(""), entry]));
  var palaceOf = (lines) => {
    const found = INDEX.get(lines.join(""));
    if (found === void 0) throw new Error(`无法为 [${lines.join(",")}] 定位八宫归属`);
    return {
      palace: found.palace,
      palaceElement: found.palaceElement,
      step: found.step,
      stepName: found.stepName,
      shi: found.shi,
      ying: found.ying
    };
  };

  // lib/engine/hexagram.js
  var trigramOf = (lines) => {
    const trigram = TRIGRAM_BY_LINES.get(lines.join(""));
    if (trigram === void 0) throw new Error(`无法由三爻 [${lines.join(",")}] 反查八卦`);
    return trigram;
  };

  // lib/engine/najia.js
  var najiaOf = (upperName, lowerName) => {
    const inner = NAJIA[lowerName];
    const outer = NAJIA[upperName];
    if (inner === void 0) throw new Error(`纳甲表缺少下卦 ${lowerName}`);
    if (outer === void 0) throw new Error(`纳甲表缺少上卦 ${upperName}`);
    return [...inner.inner, ...outer.outer];
  };
  var elementOfBranch = (branch) => {
    const element = BRANCH_ELEMENT[branch];
    if (element === void 0) throw new Error(`未知地支 ${branch}`);
    return element;
  };
  return __toCommonJS(selected_exports);
})();
