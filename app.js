(() => {
  "use strict";

  /* ------------------------------------------------------------------
     Helpers
     ------------------------------------------------------------------ */
  const $ = (selector, root = document) => root.querySelector(selector);
  const clamp = (value, min, max) => Math.min(Math.max(value, min), max);
  const lerp = (a, b, t) => a + (b - a) * t;
  const rand = (min, max) => min + Math.random() * (max - min);
  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  const chance = (probability) => Math.random() < probability;
  const TAU = Math.PI * 2;
  const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

  const smoothstep = (edge0, edge1, value) => {
    const t = clamp((value - edge0) / (edge1 - edge0 || 1), 0, 1);
    return t * t * (3 - 2 * t);
  };

  const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
  const easeOutQuint = (t) => 1 - Math.pow(1 - t, 5);

  function hexToRgb(hex) {
    const value = hex.replace("#", "");
    const expanded = value.length === 3
      ? value.split("").map((character) => character + character).join("")
      : value;
    const number = Number.parseInt(expanded, 16);
    return {
      r: (number >> 16) & 255,
      g: (number >> 8) & 255,
      b: number & 255,
    };
  }

  function rgba(hex, alpha) {
    const { r, g, b } = hexToRgb(hex);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  function isEditableTarget(target) {
    if (!(target instanceof Element)) return false;
    return Boolean(target.closest("input, textarea, select, [contenteditable='true']"));
  }

  const reduceMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  let prefersReducedMotion = reduceMotionQuery.matches;

  const app = $("#app");
  const fireworksCanvas = $("#fireworks");
  const backdropCanvas = $("#backdrop");
  const fwCtx = fireworksCanvas.getContext("2d");
  const bgCtx = backdropCanvas.getContext("2d");

  const drawLayer = $("#drawLayer");
  const drawBoard = $("#drawBoard");
  const drawCanvas = $("#drawCanvas");
  const drawCtx = drawCanvas.getContext("2d");
  const drawEmpty = $("#drawEmpty");
  const drawSave = $("#drawSave");
  const drawClose = $("#drawClose");
  const drawCancel = $("#drawCancel");
  const undoDraw = $("#undoDraw");
  const clearDraw = $("#clearDraw");
  const strokeCount = $("#strokeCount");
  const shapeGrid = $("#shapeGrid");
  const launchBtn = $("#launchBtn");
  const launchSub = $("#launchSub");
  const selectedHint = $("#selectedHint");
  const launchCount = $("#launchCount");
  const autoToggle = $("#autoToggle");
  const randomBtn = $("#randomBtn");
  const soundToggle = $("#soundToggle");
  const fullscreenToggle = $("#fullscreenToggle");
  const toast = $("#toast");
  const toastText = $("#toastText");
  const yearLabel = $("#yearLabel");
  const heroYear = $("#heroYear");
  const consoleElement = $(".console");

  if (!fwCtx || !bgCtx || !drawCtx) return;

  /* ------------------------------------------------------------------
     Shape catalogue
     ------------------------------------------------------------------ */
  const PALETTES = {
    peony: {
      label: "暮金",
      colors: ["#fff0cb", "#ffd08d", "#ffae91", "#ffe9be"],
      glow: "#ffc57e",
    },
    chrysanthemum: {
      label: "流金",
      colors: ["#fff5d4", "#ffdc83", "#ffb45f", "#ffecba"],
      glow: "#ffd27b",
    },
    willow: {
      label: "月白",
      colors: ["#fff7dd", "#ffdda0", "#ffc47e", "#f6e9c8"],
      glow: "#ffd59a",
    },
    ring: {
      label: "霜蓝",
      colors: ["#e2feff", "#9ceeff", "#8dc5ff", "#c8f7ff"],
      glow: "#9de9ff",
    },
    heart: {
      label: "流霞",
      colors: ["#fff1f5", "#ffc2d3", "#ff91b1", "#ffdbe5"],
      glow: "#ff9fbe",
    },
    star: {
      label: "碎金",
      colors: ["#fff9de", "#ffe27a", "#ffc260", "#fff3bb"],
      glow: "#ffda79",
    },
    twin: {
      label: "青瓷",
      colors: ["#d4fff4", "#84f5d5", "#7dd6ff", "#c5fff0"],
      glow: "#88f2d7",
    },
    spiral: {
      label: "紫雾",
      colors: ["#eee2ff", "#d0a8ff", "#f0baff", "#c7b4ff"],
      glow: "#cba3ff",
    },
    custom: {
      label: "心事",
      colors: ["#fff3d6", "#ffda9b", "#ffaf86", "#ff93a4", "#d6efff"],
      glow: "#ffcc91",
    },
  };

  const SHAPES = [
    {
      id: "peony",
      name: "牡丹",
      en: "PEONY",
      hint: "层叠舒展，盛大而温柔。",
      palette: "peony",
      count: 186,
      form: 0.58,
      life: 1.28,
      fall: 10,
      sway: 1.2,
      size: [1.05, 2.05],
    },
    {
      id: "chrysanthemum",
      name: "金菊",
      en: "CHRYSANTHEMUM",
      hint: "金丝四散，像一场小小的焰火雨。",
      palette: "chrysanthemum",
      count: 158,
      form: 0.64,
      life: 1.36,
      fall: 16,
      sway: 1.6,
      size: [0.95, 1.75],
    },
    {
      id: "willow",
      name: "垂柳",
      en: "WILLOW",
      hint: "光点垂落，把夜色拉成金色的丝。",
      palette: "willow",
      count: 112,
      form: 0.74,
      life: 2.35,
      fall: 55,
      sway: 7.5,
      size: [1.0, 2.0],
    },
    {
      id: "ring",
      name: "圆环",
      en: "RING",
      hint: "一枚悬在夜里的光圈。",
      palette: "ring",
      count: 98,
      form: 0.52,
      life: 1.22,
      fall: 3,
      sway: 0.8,
      size: [0.9, 1.55],
    },
    {
      id: "heart",
      name: "心形",
      en: "HEART",
      hint: "把没说出口的话，交给一颗心。",
      palette: "heart",
      count: 136,
      form: 0.57,
      life: 1.34,
      fall: 4.5,
      sway: 1.2,
      size: [1.0, 1.75],
    },
    {
      id: "star",
      name: "星芒",
      en: "STAR",
      hint: "五角星芒，替今夜签一个名字。",
      palette: "star",
      count: 126,
      form: 0.52,
      life: 1.3,
      fall: 4.7,
      sway: 1.1,
      size: [1.0, 1.8],
    },
    {
      id: "twin",
      name: "双环",
      en: "TWIN RINGS",
      hint: "两道冷光，在夜里彼此靠近。",
      palette: "twin",
      count: 146,
      form: 0.59,
      life: 1.26,
      fall: 3.5,
      sway: 1.0,
      size: [0.9, 1.55],
    },
    {
      id: "spiral",
      name: "螺旋",
      en: "SPIRAL",
      hint: "旋开的星河，像一封没写完的信。",
      palette: "spiral",
      count: 132,
      form: 0.62,
      life: 1.4,
      fall: 5.5,
      sway: 1.8,
      size: [0.95, 1.75],
    },
  ];

  const CUSTOM_SHAPE = {
    id: "custom",
    name: "手绘",
    en: "HAND-DRAWN",
    hint: "沿着你的笔迹，亮成只属于你的形状。",
    palette: "custom",
    count: 196,
    form: 0.62,
    life: 1.5,
    fall: 5,
    sway: 1.4,
    size: [1.0, 1.8],
    custom: true,
  };

  const ALL_SHAPES = [...SHAPES, CUSTOM_SHAPE];
  const SHAPE_BY_ID = new Map(ALL_SHAPES.map((shape) => [shape.id, shape]));

  /* ------------------------------------------------------------------
     Canvas size and state
     ------------------------------------------------------------------ */
  const state = {
    width: 0,
    height: 0,
    dpr: 1,
    selected: "peony",
    autoPlay: !prefersReducedMotion,
    soundOn: true,
    launchTotal: 0,
    modalOpen: false,
    customStrokes: [],
    drawSavedStrokes: [],
    customPoints: null,
    customAspect: 1,
    drawPointerId: null,
    activeStroke: null,
    drawRenderQueued: false,
    lastFocused: null,
    openTimer: null,
    toastTimer: null,
    autoTimer: null,
  };

  let stars = [];
  let meteor = null;
  let nextMeteorAt = 0;
  let lastBackdropDraw = 0;

  const rockets = [];
  const particles = [];
  const sparks = [];
  const flashes = [];

  function qualityFactor() {
    if (state.width < 560) return 0.68;
    if (state.width < 900) return 0.82;
    return 1;
  }

  function shapeRadius() {
    return clamp(Math.min(state.width * 0.25, state.height * 0.2), 82, 172);
  }

  function setupCanvas(canvas, context) {
    const width = Math.max(1, Math.round(state.width * state.dpr));
    const height = Math.max(1, Math.round(state.height * state.dpr));
    canvas.width = width;
    canvas.height = height;
    context.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
  }

  function createStars() {
    const areaCount = Math.round((state.width * state.height) / 7200);
    const count = Math.round(clamp(areaCount, 72, 228));
    stars = Array.from({ length: count }, () => {
      const bright = chance(0.08);
      return {
        x: rand(0, state.width),
        y: rand(0, state.height * 0.76),
        radius: bright ? rand(1.0, 1.7) : rand(0.32, 0.95),
        alpha: bright ? rand(0.52, 0.85) : rand(0.13, 0.5),
        phase: rand(0, TAU),
        speed: rand(0.22, 0.9),
        warm: chance(0.48),
      };
    });
  }

  function resizeAll() {
    const rect = app.getBoundingClientRect();
    state.width = Math.max(1, rect.width);
    state.height = Math.max(1, rect.height);
    state.dpr = Math.min(window.devicePixelRatio || 1, 2);

    setupCanvas(fireworksCanvas, fwCtx);
    setupCanvas(backdropCanvas, bgCtx);
    createStars();
    drawBackdrop(performance.now(), true);

    if (state.modalOpen) {
      requestAnimationFrame(resizeDrawCanvas);
    }
  }

  function scheduleResize() {
    let frame = 0;
    return () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(resizeAll);
    };
  }

  /* ------------------------------------------------------------------
     Background: stars, faint dust, an occasional meteor
     ------------------------------------------------------------------ */
  function drawBackdrop(now, force = false) {
    if (!force && now - lastBackdropDraw < 68) return;
    lastBackdropDraw = now;

    bgCtx.clearRect(0, 0, state.width, state.height);
    bgCtx.save();
    bgCtx.globalCompositeOperation = "lighter";

    for (const star of stars) {
      const twinkle = prefersReducedMotion
        ? 1
        : 0.74 + Math.sin(now * 0.001 * star.speed + star.phase) * 0.26;
      bgCtx.globalAlpha = star.alpha * twinkle;
      bgCtx.fillStyle = star.warm ? "#ffe8c4" : "#d8e5ff";
      bgCtx.beginPath();
      bgCtx.arc(star.x, star.y, star.radius, 0, TAU);
      bgCtx.fill();

      if (star.radius > 1.25) {
        bgCtx.globalAlpha = star.alpha * twinkle * 0.15;
        bgCtx.beginPath();
        bgCtx.arc(star.x, star.y, star.radius * 3.4, 0, TAU);
        bgCtx.fill();
      }
    }

    if (!prefersReducedMotion) {
      if (!meteor && now > nextMeteorAt) {
        const startX = rand(state.width * 0.08, state.width * 0.72);
        const startY = rand(state.height * 0.08, state.height * 0.34);
        meteor = {
          start: now,
          duration: rand(720, 1180),
          x: startX,
          y: startY,
          dx: rand(170, 330),
          dy: rand(65, 150),
        };
      }

      if (meteor) {
        const progress = (now - meteor.start) / meteor.duration;
        if (progress >= 1) {
          meteor = null;
          nextMeteorAt = now + rand(6800, 14800);
        } else {
          const x = meteor.x + meteor.dx * progress;
          const y = meteor.y + meteor.dy * progress;
          const tailX = x - meteor.dx * 0.115;
          const tailY = y - meteor.dy * 0.115;
          const alpha = Math.sin(progress * Math.PI) * 0.54;
          const gradient = bgCtx.createLinearGradient(tailX, tailY, x, y);
          gradient.addColorStop(0, "rgba(255,241,213,0)");
          gradient.addColorStop(0.75, `rgba(255,241,213,${alpha * 0.5})`);
          gradient.addColorStop(1, `rgba(255,249,235,${alpha})`);
          bgCtx.globalAlpha = 1;
          bgCtx.strokeStyle = gradient;
          bgCtx.lineWidth = 1.05;
          bgCtx.lineCap = "round";
          bgCtx.beginPath();
          bgCtx.moveTo(tailX, tailY);
          bgCtx.lineTo(x, y);
          bgCtx.stroke();

          bgCtx.fillStyle = `rgba(255,250,237,${alpha})`;
          bgCtx.beginPath();
          bgCtx.arc(x, y, 1.5, 0, TAU);
          bgCtx.fill();
        }
      }
    }

    bgCtx.restore();
    bgCtx.globalAlpha = 1;
  }

  /* ------------------------------------------------------------------
     Geometry builders
     ------------------------------------------------------------------ */

  function resamplePolyline(rawPoints, count, closed = false) {
    if (!rawPoints.length) return [];
    if (rawPoints.length === 1) {
      return Array.from({ length: count }, () => [rawPoints[0][0], rawPoints[0][1]]);
    }

    const points = closed ? [...rawPoints, rawPoints[0]] : rawPoints;
    const lengths = [];
    let total = 0;

    for (let index = 1; index < points.length; index += 1) {
      const distance = Math.hypot(
        points[index][0] - points[index - 1][0],
        points[index][1] - points[index - 1][1],
      );
      lengths.push(distance);
      total += distance;
    }

    if (total < 0.00001) {
      return Array.from({ length: count }, () => [points[0][0], points[0][1]]);
    }

    const denominator = closed ? count : Math.max(1, count - 1);
    const output = [];
    let segment = 0;
    let travelled = 0;

    for (let index = 0; index < count; index += 1) {
      const target = (total * index) / denominator;
      while (segment < lengths.length - 1 && travelled + lengths[segment] < target) {
        travelled += lengths[segment];
        segment += 1;
      }
      const local = clamp((target - travelled) / (lengths[segment] || 1), 0, 1);
      output.push([
        lerp(points[segment][0], points[segment + 1][0], local),
        lerp(points[segment][1], points[segment + 1][1], local),
      ]);
    }

    return output;
  }

  function normalizePoints(rawPoints, extent = 1) {
    if (!rawPoints.length) return [];
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;

    for (const point of rawPoints) {
      minX = Math.min(minX, point[0]);
      maxX = Math.max(maxX, point[0]);
      minY = Math.min(minY, point[1]);
      maxY = Math.max(maxY, point[1]);
    }

    const span = Math.max(maxX - minX, maxY - minY, 0.00001);
    const centerX = (minX + maxX) / 2;
    const centerY = (minY + maxY) / 2;

    return rawPoints.map((point) => [
      ((point[0] - centerX) / span) * extent * 2,
      ((point[1] - centerY) / span) * extent * 2,
    ]);
  }

  function buildPeony(count) {
    const points = [];
    for (let index = 0; index < count; index += 1) {
      const angle = index * GOLDEN_ANGLE + rand(-0.12, 0.12);
      const band = index % 5;
      let radius;
      if (band < 2) radius = rand(0.12, 0.58);
      else if (band < 4) radius = rand(0.49, 0.84);
      else radius = rand(0.7, 1);
      points.push([
        Math.cos(angle) * radius,
        Math.sin(angle) * radius * rand(0.9, 0.98),
      ]);
    }
    return points;
  }

  function buildChrysanthemum(count) {
    const points = [];
    const rays = 20;
    const perRay = Math.max(4, Math.round(count / rays));
    for (let ray = 0; ray < rays; ray += 1) {
      const rayAngle = (ray / rays) * TAU + rand(-0.035, 0.035);
      for (let step = 0; step < perRay; step += 1) {
        const t = (step + rand(0.25, 0.9)) / perRay;
        const radius = 0.3 + 0.7 * Math.pow(t, 0.82);
        const angle = rayAngle + rand(-0.035, 0.035);
        points.push([
          Math.cos(angle) * radius,
          Math.sin(angle) * radius * rand(0.92, 0.99),
        ]);
      }
    }
    return points;
  }

  function buildWillow(count) {
    const points = [];
    for (let index = 0; index < count; index += 1) {
      const angle = index * GOLDEN_ANGLE + rand(-0.18, 0.18);
      const radius = Math.sqrt(rand(0.03, 1)) * rand(0.7, 1.02);
      points.push([
        Math.cos(angle) * radius,
        Math.sin(angle) * radius * 0.82 - 0.04,
      ]);
    }
    return points;
  }

  function buildRing(count) {
    const points = [];
    const rotation = -0.1;
    const cos = Math.cos(rotation);
    const sin = Math.sin(rotation);
    for (let index = 0; index < count; index += 1) {
      const angle = (index / count) * TAU;
      const x = Math.cos(angle) + rand(-0.012, 0.012);
      const y = Math.sin(angle) * 0.46 + rand(-0.012, 0.012);
      points.push([x * cos - y * sin, x * sin + y * cos]);
    }
    return points;
  }

  function buildHeart(count) {
    const raw = [];
    const samples = 280;
    for (let index = 0; index < samples; index += 1) {
      const t = (index / samples) * TAU;
      const x = 16 * Math.pow(Math.sin(t), 3);
      const y = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
      raw.push([x, y]);
    }
    return normalizePoints(resamplePolyline(raw, count, true), 0.95);
  }

  function buildStar(count) {
    const vertices = [];
    const outer = 1;
    const inner = 0.395;
    for (let index = 0; index < 10; index += 1) {
      const angle = -Math.PI / 2 + (index * Math.PI) / 5;
      const radius = index % 2 === 0 ? outer : inner;
      vertices.push([Math.cos(angle) * radius, Math.sin(angle) * radius]);
    }
    return normalizePoints(resamplePolyline(vertices, count, true), 0.96);
  }

  function buildTwinRings(count) {
    const points = [];
    const outerCount = Math.round(count * 0.66);
    const innerCount = count - outerCount;
    const outerRotation = -0.16;
    const innerRotation = 0.18;

    for (let index = 0; index < outerCount; index += 1) {
      const angle = (index / outerCount) * TAU;
      const x = Math.cos(angle) + rand(-0.01, 0.01);
      const y = Math.sin(angle) * 0.44 + rand(-0.01, 0.01);
      points.push([
        (x * Math.cos(outerRotation) - y * Math.sin(outerRotation)) * 0.98,
        (x * Math.sin(outerRotation) + y * Math.cos(outerRotation)) * 0.98,
        0,
      ]);
    }

    for (let index = 0; index < innerCount; index += 1) {
      const angle = (index / innerCount) * TAU;
      const x = Math.cos(angle) * 0.58 + rand(-0.01, 0.01);
      const y = Math.sin(angle) * 0.48 + rand(-0.01, 0.01);
      points.push([
        x * Math.cos(innerRotation) - y * Math.sin(innerRotation),
        x * Math.sin(innerRotation) + y * Math.cos(innerRotation),
        1,
      ]);
    }

    return points;
  }

  function buildSpiral(count) {
    const raw = [];
    const samples = 280;
    for (let index = 0; index < samples; index += 1) {
      const t = index / (samples - 1);
      const angle = t * TAU * 1.9 - Math.PI / 2;
      const radius = 0.09 + 0.9 * t;
      raw.push([
        Math.cos(angle) * radius,
        Math.sin(angle) * radius * 0.9,
      ]);
    }
    return normalizePoints(resamplePolyline(raw, count, false), 0.97);
  }

  function buildShapePoints(shapeId, count) {
    switch (shapeId) {
      case "peony":
        return buildPeony(count);
      case "chrysanthemum":
        return buildChrysanthemum(count);
      case "willow":
        return buildWillow(count);
      case "ring":
        return buildRing(count);
      case "heart":
        return buildHeart(count);
      case "star":
        return buildStar(count);
      case "twin":
        return buildTwinRings(count);
      case "spiral":
        return buildSpiral(count);
      case "custom":
        return state.customPoints ? state.customPoints.slice() : [];
      default:
        return buildPeony(count);
    }
  }

  function pathLengthInAspect(stroke, aspect) {
    let length = 0;
    for (let index = 1; index < stroke.length; index += 1) {
      length += Math.hypot(
        (stroke[index][0] - stroke[index - 1][0]),
        (stroke[index][1] - stroke[index - 1][1]) * aspect,
      );
    }
    return length;
  }

  function sampleStroke(stroke, count, aspect) {
    if (stroke.length === 1) {
      const point = [stroke[0][0], stroke[0][1] * aspect];
      return Array.from({ length: count }, () => point.slice());
    }

    const aspectPoints = stroke.map((point) => [point[0], point[1] * aspect]);
    return resamplePolyline(aspectPoints, count, false);
  }

  function buildCustomPointsFromStrokes(strokes, aspect, targetCount = 196) {
    const usable = strokes
      .filter((stroke) => Array.isArray(stroke) && stroke.length)
      .filter((stroke) => stroke.every((point) => (
        Array.isArray(point)
        && Number.isFinite(point[0])
        && Number.isFinite(point[1])
      )));

    if (!usable.length) return null;

    const lengths = usable.map((stroke) => pathLengthInAspect(stroke, aspect));
    const totalLength = lengths.reduce((sum, length) => sum + length, 0);
    const count = Math.max(42, Math.round(targetCount * clamp(qualityFactor(), 0.7, 1)));
    const raw = [];

    if (totalLength < 0.012) {
      const center = usable[0][0];
      for (let index = 0; index < Math.max(42, Math.round(count * 0.7)); index += 1) {
        const angle = index * GOLDEN_ANGLE;
        const radius = Math.sqrt(rand(0.02, 1)) * 0.72;
        raw.push([
          center[0] + Math.cos(angle) * radius,
          center[1] * aspect + Math.sin(angle) * radius * 0.9,
        ]);
      }
    } else {
      usable.forEach((stroke, index) => {
        const share = lengths[index] / totalLength;
        const allocated = Math.max(
          stroke.length === 1 ? 3 : 4,
          Math.round(count * share),
        );
        raw.push(...sampleStroke(stroke, allocated, aspect));
      });
    }

    if (!raw.length) return null;
    return normalizePoints(raw, 0.94);
  }

  function customPointsFromStored(strokes, aspect) {
    return buildCustomPointsFromStrokes(strokes, aspect, 196);
  }

  /* ------------------------------------------------------------------
     Painterly icon previews
     ------------------------------------------------------------------ */
  function paintShapeIcon(canvas, points, palette, prominent = false) {
    if (!canvas) return;
    const pixelSize = 96;
    const drawSize = 48;
    canvas.width = pixelSize;
    canvas.height = pixelSize;

    const context = canvas.getContext("2d");
    if (!context) return;
    context.clearRect(0, 0, pixelSize, pixelSize);
    context.save();
    context.scale(2, 2);

    if (!points || !points.length) {
      context.restore();
      return;
    }

    let extent = 0.01;
    for (const point of points) {
      extent = Math.max(extent, Math.abs(point[0]), Math.abs(point[1]));
    }
    const scale = 16.2 / extent;

    context.translate(drawSize / 2, drawSize / 2);
    context.globalCompositeOperation = "lighter";

    points.forEach((point, index) => {
      const x = point[0] * scale;
      const y = point[1] * scale;
      const color = palette.colors[index % palette.colors.length];
      const twinkle = 0.7 + ((index * 37) % 30) / 100;
      const radius = point[2] === 1 ? 0.72 : 0.82;

      context.globalAlpha = (prominent ? 0.19 : 0.14) * twinkle;
      context.fillStyle = color;
      context.beginPath();
      context.arc(x, y, radius * 4.2, 0, TAU);
      context.fill();

      context.globalAlpha = 0.76 * twinkle;
      context.beginPath();
      context.arc(x, y, radius, 0, TAU);
      context.fill();
    });

    context.globalAlpha = 0.55;
    context.fillStyle = palette.colors[0];
    const centerGlow = context.createRadialGradient(0, 0, 0, 0, 0, 14);
    centerGlow.addColorStop(0, rgba(palette.glow, 0.24));
    centerGlow.addColorStop(1, rgba(palette.glow, 0));
    context.fillStyle = centerGlow;
    context.beginPath();
    context.arc(0, 0, 14, 0, TAU);
    context.fill();

    context.restore();
    context.globalAlpha = 1;
  }

  /* ------------------------------------------------------------------
     Audio: tiny synthesized fireworks, no external assets
     ------------------------------------------------------------------ */
  const Sound = (() => {
    let context = null;
    let master = null;
    let compressor = null;
    let noiseBuffer = null;
    let enabled = true;
    let available = true;

    function createNoiseBuffer() {
      const length = Math.floor(context.sampleRate * 1.8);
      const buffer = context.createBuffer(1, length, context.sampleRate);
      const data = buffer.getChannelData(0);
      for (let index = 0; index < length; index += 1) {
        data[index] = Math.random() * 2 - 1;
      }
      return buffer;
    }

    function ensure() {
      if (!enabled || !available) return false;
      if (context) {
        if (context.state === "suspended") {
          context.resume().catch(() => {});
        }
        return true;
      }

      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) {
        available = false;
        return false;
      }

      try {
        context = new AudioContextClass();
        master = context.createGain();
        master.gain.value = 0.34;
        compressor = context.createDynamicsCompressor();
        compressor.threshold.value = -22;
        compressor.knee.value = 22;
        compressor.ratio.value = 5;
        compressor.attack.value = 0.004;
        compressor.release.value = 0.25;
        master.connect(compressor);
        compressor.connect(context.destination);
        noiseBuffer = createNoiseBuffer();
        return true;
      } catch (error) {
        available = false;
        context = null;
        return false;
      }
    }

    function isAudible() {
      return enabled && context && context.state === "running";
    }

    function unlock() {
      ensure();
    }

    function setEnabled(value) {
      enabled = Boolean(value);
      if (enabled) {
        ensure();
        if (master && context) {
          master.gain.cancelScheduledValues(context.currentTime);
          master.gain.setTargetAtTime(0.34, context.currentTime, 0.03);
        }
      } else if (master && context) {
        master.gain.cancelScheduledValues(context.currentTime);
        master.gain.setTargetAtTime(0, context.currentTime, 0.035);
      }
    }

    function makeNoiseBurst({
      delay = 0,
      duration = 0.3,
      volume = 0.1,
      type = "bandpass",
      frequency = 1200,
      endFrequency = null,
      q = 1,
    }) {
      if (!isAudible()) return;
      const start = context.currentTime + delay;
      const source = context.createBufferSource();
      source.buffer = noiseBuffer;
      const filter = context.createBiquadFilter();
      filter.type = type;
      filter.frequency.setValueAtTime(frequency, start);
      if (endFrequency) {
        filter.frequency.exponentialRampToValueAtTime(Math.max(30, endFrequency), start + duration);
      }
      filter.Q.value = q;

      const gain = context.createGain();
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume), start + Math.min(0.02, duration * 0.2));
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

      source.connect(filter);
      filter.connect(gain);
      gain.connect(master);
      source.start(start);
      source.stop(start + duration + 0.04);
    }

    function launch(volume = 1) {
      if (!isAudible()) return;
      makeNoiseBurst({
        duration: 0.5,
        volume: 0.016 * volume,
        type: "bandpass",
        frequency: 420,
        endFrequency: 2100,
        q: 0.9,
      });
    }

    function boom(volume = 1, withCrackle = true) {
      if (!isAudible()) return;
      const now = context.currentTime;

      makeNoiseBurst({
        volume: 0.16 * volume,
        duration: 0.78,
        type: "lowpass",
        frequency: 1350,
        endFrequency: 90,
        q: 0.7,
      });

      const sine = context.createOscillator();
      sine.type = "sine";
      sine.frequency.setValueAtTime(84, now);
      sine.frequency.exponentialRampToValueAtTime(35, now + 0.55);
      const sineGain = context.createGain();
      sineGain.gain.setValueAtTime(0.0001, now);
      sineGain.gain.exponentialRampToValueAtTime(0.13 * volume, now + 0.012);
      sineGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.62);
      sine.connect(sineGain);
      sineGain.connect(master);
      sine.start(now);
      sine.stop(now + 0.66);

      if (withCrackle) {
        const pops = 8;
        for (let index = 0; index < pops; index += 1) {
          makeNoiseBurst({
            delay: rand(0.08, 0.92),
            duration: rand(0.025, 0.07),
            volume: rand(0.008, 0.023) * volume,
            type: "highpass",
            frequency: rand(1100, 3000),
            q: 0.8,
          });
        }
      }
    }

    function confirm() {
      if (!isAudible()) return;
      const now = context.currentTime;
      [523.25, 783.99].forEach((frequency, index) => {
        const oscillator = context.createOscillator();
        const gain = context.createGain();
        oscillator.type = "sine";
        oscillator.frequency.value = frequency;
        const start = now + index * 0.075;
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(0.055, start + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.45);
        oscillator.connect(gain);
        gain.connect(master);
        oscillator.start(start);
        oscillator.stop(start + 0.5);
      });
    }

    return { unlock, setEnabled, launch, boom, confirm };
  })();

  /* ------------------------------------------------------------------
     Rockets, buds, sparks, light
     ------------------------------------------------------------------ */
  function getBurstZone() {
    const radius = shapeRadius();
    const consoleTop = consoleElement
      ? consoleElement.getBoundingClientRect().top
      : state.height * 0.75;
    const minY = Math.max(radius * 0.9 + 45, state.height * 0.1);
    const maxY = Math.max(
      minY + 55,
      Math.min(state.height * 0.58, consoleTop - radius * 0.62 - 28),
    );
    return { minY, maxY, radius, consoleTop };
  }

  function createRocket(targetX, targetY, shapeId, options = {}) {
    const zone = getBurstZone();
    const clampedX = clamp(targetX, state.width * 0.07, state.width * 0.93);
    const clampedY = clamp(targetY, zone.minY, zone.maxY);
    const startX = clamp(clampedX + rand(-26, 26), 18, state.width - 18);
    const startY = state.height + 12;
    const midX = clampedX + rand(-14, 14);

    rockets.push({
      startX,
      startY,
      midX,
      targetX: clampedX,
      targetY: clampedY,
      x: startX,
      y: startY,
      prevX: startX,
      prevY: startY,
      age: 0,
      duration: rand(0.66, 0.9),
      shapeId,
      auto: Boolean(options.auto),
    });

    Sound.launch(options.auto ? 0.42 : 0.82);
  }

  function burst(x, y, shapeId, options = {}) {
    const shape = SHAPE_BY_ID.get(shapeId) || SHAPES[0];
    const palette = PALETTES[shape.palette] || PALETTES.peony;
    const quality = qualityFactor();
    const radius = shapeRadius();
    const count = Math.max(48, Math.round(shape.count * quality));
    const points = buildShapePoints(shapeId, count);

    if (!points.length) return;

    const now = performance.now();
    const rotation = shape.custom ? rand(-0.035, 0.035) : rand(-0.16, 0.16);
    const rotationCos = Math.cos(rotation);
    const rotationSin = Math.sin(rotation);
    const particleLimit = state.width < 700 ? 2600 : 4200;

    if (particles.length + sparks.length > particleLimit) {
      state.launchTotal += 1;
      updateLaunchCount();
      return;
    }

    flashes.push({
      x,
      y,
      age: 0,
      life: 0.72,
      radius: radius * 1.42,
      color: palette.glow,
    });

    for (let index = 0; index < points.length; index += 1) {
      const point = points[index];
      const directionJitter = shape.custom ? 0.004 : 0.012;
      let baseX = point[0] + rand(-directionJitter, directionJitter);
      let baseY = point[1] + rand(-directionJitter, directionJitter);

      const rotatedX = baseX * rotationCos - baseY * rotationSin;
      const rotatedY = baseX * rotationSin + baseY * rotationCos;
      const spread = shape.custom ? rand(0.98, 1.02) : rand(0.94, 1.045);
      const distance = Math.hypot(rotatedX, rotatedY);
      const colorIndex = Number.isInteger(point[2]) ? point[2] : index;
      const color = palette.colors[colorIndex % palette.colors.length];
      const sizeRoll = Math.random();

      particles.push({
        originX: x + rand(-4, 4),
        originY: y + rand(-4, 4),
        offsetX: rotatedX * radius * spread,
        offsetY: rotatedY * radius * spread,
        x,
        y,
        prevX: x,
        prevY: y,
        age: 0,
        delay: rand(0, 0.055),
        form: Math.max(0.28, shape.form * rand(0.8, 1.15) * (0.92 + Math.min(0.22, distance * 0.14))),
        life: shape.life * rand(0.8, 1.14),
        fall: shape.fall * rand(0.72, 1.3),
        sway: shape.sway * rand(0.4, 1.2),
        phase: rand(0, TAU),
        color,
        size: rand(shape.size[0], shape.size[1]) * (sizeRoll > 0.91 ? 1.45 : 1),
        bright: rand(0.68, 1),
        shimmer: rand(5, 10),
        sparkle: sizeRoll > 0.84,
        firstFrame: true,
      });
    }

    spawnBurstSparks(x, y, radius, palette, shape);
    state.launchTotal += 1;
    updateLaunchCount();
    Sound.boom(options.auto ? 0.46 : 0.9, shapeId !== "willow" && shapeId !== "ring");
  }

  function spawnSpark({
    x,
    y,
    vx,
    vy,
    life,
    size,
    color,
    gravity = 36,
    drag = 1.3,
    delay = 0,
    glint = false,
  }) {
    sparks.push({
      x,
      y,
      prevX: x,
      prevY: y,
      vx,
      vy,
      age: 0,
      delay,
      life,
      size,
      color,
      gravity,
      drag,
      phase: rand(0, TAU),
      glint,
      firstFrame: true,
    });
  }

  function spawnBurstSparks(x, y, radius, palette, shape) {
    const count = state.width < 620 ? 24 : 38;

    for (let index = 0; index < count; index += 1) {
      const angle = rand(0, TAU);
      const speed = rand(45, 270);
      const distance = rand(0, 15);
      spawnSpark({
        x: x + Math.cos(angle) * distance,
        y: y + Math.sin(angle) * distance,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed * rand(0.72, 1.05),
        life: rand(0.55, 1.4),
        size: rand(0.48, 1.35),
        color: pick(palette.colors),
        gravity: rand(28, 90),
        drag: rand(0.9, 1.55),
        glint: chance(0.22),
      });
    }

    for (let index = 0; index < 16; index += 1) {
      const angle = rand(0, TAU);
      const distance = radius * rand(0.25, 1.02);
      spawnSpark({
        x: x + Math.cos(angle) * distance,
        y: y + Math.sin(angle) * distance * 0.9,
        vx: rand(-8, 8),
        vy: rand(-8, 8),
        life: rand(0.35, 0.82),
        size: rand(0.34, 0.9),
        color: chance(0.55) ? "#fff8e7" : pick(palette.colors),
        gravity: rand(4, 13),
        drag: 0.6,
        delay: rand(0.28, 0.92),
        glint: true,
      });
    }

    if (shape.id === "willow") {
      for (let index = 0; index < 22; index += 1) {
        const angle = rand(0, TAU);
        const speed = rand(18, 85);
        spawnSpark({
          x: x + Math.cos(angle) * radius * rand(0.35, 0.92),
          y: y + Math.sin(angle) * radius * rand(0.2, 0.72),
          vx: Math.cos(angle) * speed * 0.45,
          vy: rand(2, 20),
          life: rand(1.45, 2.8),
          size: rand(0.6, 1.45),
          color: chance(0.35) ? "#fff6d8" : pick(palette.colors),
          gravity: rand(14, 27),
          drag: rand(0.08, 0.25),
          delay: rand(0.4, 0.75),
        });
      }
    }
  }

  function explodeRocket(rocket) {
    burst(rocket.targetX, rocket.targetY, rocket.shapeId, { auto: rocket.auto });
  }

  function updateRockets(dtSeconds) {
    for (let index = rockets.length - 1; index >= 0; index -= 1) {
      const rocket = rockets[index];
      rocket.age += dtSeconds;
      const progress = clamp(rocket.age / rocket.duration, 0, 1);
      const eased = 1 - Math.pow(1 - progress, 1.7);
      rocket.prevX = rocket.x;
      rocket.prevY = rocket.y;
      rocket.x = (1 - eased) * (1 - eased) * rocket.startX
        + 2 * (1 - eased) * eased * rocket.midX
        + eased * eased * rocket.targetX;
      rocket.y = lerp(rocket.startY, rocket.targetY, eased);

      if (progress >= 1) {
        explodeRocket(rocket);
        rockets.splice(index, 1);
        continue;
      }

      if (rocket.y < state.height - 10 && chance(0.75)) {
        spawnSpark({
          x: rocket.x + rand(-2, 2),
          y: rocket.y + rand(-1, 4),
          vx: rand(-18, 18),
          vy: rand(8, 54),
          life: rand(0.22, 0.55),
          size: rand(0.34, 0.95),
          color: chance(0.5) ? "#fff2d2" : "#ffc777",
          gravity: rand(12, 38),
          drag: rand(1.4, 2.2),
        });
      }
    }
  }

  function updateParticles(dtSeconds) {
    for (let index = particles.length - 1; index >= 0; index -= 1) {
      const particle = particles[index];
      particle.age += dtSeconds;

      if (particle.age < particle.delay) continue;

      const sinceVisible = particle.age - particle.delay;
      const formation = clamp(sinceVisible / particle.form, 0, 1);
      const afterFormation = Math.max(0, sinceVisible - particle.form);
      const eased = 1 - Math.pow(1 - formation, 3.2);

      particle.prevX = particle.firstFrame ? particle.originX : particle.x;
      particle.prevY = particle.firstFrame ? particle.originY : particle.y;
      particle.firstFrame = false;

      const drop = 0.5 * particle.fall * afterFormation * afterFormation;
      const sway = Math.sin(afterFormation * 2.3 + particle.phase) * particle.sway * afterFormation;
      const shimmerX = Math.sin(particle.age * particle.shimmer + particle.phase) * 0.5 * formation;
      const shimmerY = Math.cos(particle.age * (particle.shimmer * 0.73) + particle.phase) * 0.42 * formation;

      particle.x = particle.originX + particle.offsetX * eased + sway + shimmerX;
      particle.y = particle.originY + particle.offsetY * eased + drop + shimmerY;

      particle.alpha = clamp(sinceVisible / 0.055, 0, 1)
        * (1 - smoothstep(particle.life * 0.55, particle.life, afterFormation))
        * (0.82 + Math.sin(particle.age * 7.3 + particle.phase) * 0.18)
        * particle.bright;

      if (afterFormation > particle.life) {
        particles.splice(index, 1);
      }
    }
  }

  function updateSparks(dtSeconds) {
    for (let index = sparks.length - 1; index >= 0; index -= 1) {
      const spark = sparks[index];
      spark.age += dtSeconds;
      const visibleAge = spark.age - spark.delay;

      if (visibleAge < 0) continue;

      spark.prevX = spark.x;
      spark.prevY = spark.y;
      spark.vy += spark.gravity * dtSeconds;
      const damping = Math.exp(-spark.drag * dtSeconds);
      spark.vx *= damping;
      spark.vy *= damping;
      spark.x += spark.vx * dtSeconds;
      spark.y += spark.vy * dtSeconds;

      spark.alpha = (1 - smoothstep(spark.life * 0.55, spark.life, visibleAge))
        * (0.7 + Math.sin(spark.age * 17 + spark.phase) * 0.3);

      if (visibleAge > spark.life) {
        sparks.splice(index, 1);
      }
    }
  }

  function updateFlashes(dtSeconds) {
    for (let index = flashes.length - 1; index >= 0; index -= 1) {
      flashes[index].age += dtSeconds;
      if (flashes[index].age > flashes[index].life) {
        flashes.splice(index, 1);
      }
    }
  }

  function drawFlashes() {
    for (const flash of flashes) {
      const t = clamp(flash.age / flash.life, 0, 1);
      const fade = Math.pow(1 - t, 2.2);
      const radius = flash.radius * (0.36 + easeOutQuint(t) * 1.32);
      const { r, g, b } = hexToRgb(flash.color);

      fwCtx.globalAlpha = 1;
      const gradient = fwCtx.createRadialGradient(flash.x, flash.y, 0, flash.x, flash.y, radius);
      gradient.addColorStop(0, `rgba(255, 251, 235, ${0.34 * fade})`);
      gradient.addColorStop(0.16, `rgba(${r}, ${g}, ${b}, ${0.2 * fade})`);
      gradient.addColorStop(0.55, `rgba(${r}, ${g}, ${b}, ${0.055 * fade})`);
      gradient.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
      fwCtx.fillStyle = gradient;
      fwCtx.fillRect(flash.x - radius, flash.y - radius, radius * 2, radius * 2);

      fwCtx.globalAlpha = 0.22 * fade;
      fwCtx.strokeStyle = "#fff3d4";
      fwCtx.lineWidth = 1.1;
      fwCtx.beginPath();
      fwCtx.arc(flash.x, flash.y, radius * (0.25 + t * 0.92), 0, TAU);
      fwCtx.stroke();
    }
  }

  function drawRockets() {
    for (const rocket of rockets) {
      const tailX = rocket.x - (rocket.x - rocket.prevX) * 3.4;
      const tailY = rocket.y - (rocket.y - rocket.prevY) * 3.4;
      const gradient = fwCtx.createLinearGradient(tailX, tailY, rocket.x, rocket.y);
      gradient.addColorStop(0, "rgba(255, 171, 81, 0)");
      gradient.addColorStop(0.55, "rgba(255, 201, 126, 0.42)");
      gradient.addColorStop(1, "rgba(255, 249, 230, 0.96)");

      fwCtx.globalAlpha = 0.95;
      fwCtx.strokeStyle = gradient;
      fwCtx.lineWidth = 1.65;
      fwCtx.lineCap = "round";
      fwCtx.beginPath();
      fwCtx.moveTo(tailX, tailY);
      fwCtx.lineTo(rocket.x, rocket.y);
      fwCtx.stroke();

      fwCtx.globalAlpha = 0.28;
      fwCtx.fillStyle = "#ffd28b";
      fwCtx.beginPath();
      fwCtx.arc(rocket.x, rocket.y, 4.6, 0, TAU);
      fwCtx.fill();

      fwCtx.globalAlpha = 0.88;
      fwCtx.fillStyle = "#fff8e8";
      fwCtx.beginPath();
      fwCtx.arc(rocket.x, rocket.y, 1.4, 0, TAU);
      fwCtx.fill();
    }
  }

  function drawParticles() {
    fwCtx.lineCap = "round";
    fwCtx.lineJoin = "round";

    for (const particle of particles) {
      if (particle.age < particle.delay) continue;
      const alpha = clamp(particle.alpha || 0, 0, 1);

      // Soft outer trail
      fwCtx.globalAlpha = alpha * 0.105;
      fwCtx.strokeStyle = particle.color;
      fwCtx.lineWidth = particle.size * 4.2;
      fwCtx.beginPath();
      fwCtx.moveTo(particle.prevX, particle.prevY);
      fwCtx.lineTo(particle.x, particle.y);
      fwCtx.stroke();

      // Bright center streak
      fwCtx.globalAlpha = alpha * 0.9;
      fwCtx.strokeStyle = particle.color;
      fwCtx.lineWidth = particle.size;
      fwCtx.beginPath();
      fwCtx.moveTo(particle.prevX, particle.prevY);
      fwCtx.lineTo(particle.x, particle.y);
      fwCtx.stroke();

      if (particle.sparkle) {
        fwCtx.globalAlpha = alpha * 0.55;
        fwCtx.fillStyle = "#fff9ed";
        fwCtx.beginPath();
        fwCtx.arc(particle.x, particle.y, particle.size * 0.44, 0, TAU);
        fwCtx.fill();
      }
    }
  }

  function drawSparks() {
    for (const spark of sparks) {
      if (spark.age < spark.delay) continue;
      const alpha = clamp(spark.alpha || 0, 0, 1);

      fwCtx.globalAlpha = alpha * 0.16;
      fwCtx.strokeStyle = spark.color;
      fwCtx.lineWidth = spark.size * 3.4;
      fwCtx.beginPath();
      fwCtx.moveTo(spark.prevX, spark.prevY);
      fwCtx.lineTo(spark.x, spark.y);
      fwCtx.stroke();

      fwCtx.globalAlpha = alpha * 0.78;
      fwCtx.strokeStyle = spark.color;
      fwCtx.lineWidth = spark.size;
      fwCtx.beginPath();
      fwCtx.moveTo(spark.prevX, spark.prevY);
      fwCtx.lineTo(spark.x, spark.y);
      fwCtx.stroke();

      if (spark.glint) {
        fwCtx.globalAlpha = alpha * 0.7;
        fwCtx.fillStyle = "#fffaf0";
        fwCtx.beginPath();
        fwCtx.arc(spark.x, spark.y, spark.size * 0.65, 0, TAU);
        fwCtx.fill();
      }
    }
  }

  function drawWorks() {
    fwCtx.globalCompositeOperation = "lighter";
    drawFlashes();
    drawParticles();
    drawSparks();
    drawRockets();
    fwCtx.globalAlpha = 1;
    fwCtx.globalCompositeOperation = "source-over";
  }

  function clearFireworks() {
    rockets.length = 0;
    particles.length = 0;
    sparks.length = 0;
    flashes.length = 0;
    fwCtx.clearRect(0, 0, state.width, state.height);
  }

  /* ------------------------------------------------------------------
     Launching and the auto show
     ------------------------------------------------------------------ */
  function launchAt(x, y, shapeId = state.selected, options = {}) {
    if (!shapeId) return;
    if (shapeId === "custom" && (!state.customPoints || state.customPoints.length === 0)) {
      openDrawStudio();
      return;
    }
    createRocket(x, y, shapeId, options);
  }

  function niceLaunchTarget() {
    const zone = getBurstZone();
    const x = state.width < 760
      ? rand(state.width * 0.27, state.width * 0.73)
      : rand(state.width * 0.4, state.width * 0.72);
    const y = rand(zone.minY + (zone.maxY - zone.minY) * 0.12, zone.maxY - (zone.maxY - zone.minY) * 0.12);
    return { x, y };
  }

  function launchSelected() {
    const target = niceLaunchTarget();
    launchAt(target.x, target.y, state.selected);
  }

  function autoLaunch() {
    if (!state.autoPlay || state.modalOpen || document.hidden) return;
    if (rockets.length > 2) return;

    const ids = SHAPES.map((shape) => shape.id);
    if (state.customPoints && chance(0.1)) ids.push("custom");
    const shapeId = pick(ids);
    const zone = getBurstZone();
    const x = state.width < 760
      ? rand(state.width * 0.2, state.width * 0.8)
      : rand(state.width * 0.34, state.width * 0.82);
    const y = rand(zone.minY, zone.maxY);
    launchAt(x, y, shapeId, { auto: true });

    if (chance(0.2) && rockets.length < 3) {
      window.setTimeout(() => {
        if (!state.autoPlay || state.modalOpen || document.hidden) return;
        const secondZone = getBurstZone();
        launchAt(
          clamp(x + rand(-state.width * 0.12, state.width * 0.12), state.width * 0.16, state.width * 0.86),
          rand(secondZone.minY, secondZone.maxY),
          pick(SHAPES).id,
          { auto: true },
        );
      }, rand(260, 520));
    }
  }

  function scheduleAuto(delay = 2400) {
    if (state.autoTimer) {
      window.clearTimeout(state.autoTimer);
      state.autoTimer = null;
    }
    if (!state.autoPlay) return;
    state.autoTimer = window.setTimeout(() => {
      if (!state.autoPlay) return;
      if (!state.modalOpen && !document.hidden) autoLaunch();
      scheduleAuto(rand(1600, 2700));
    }, delay);
  }

  function startOpeningSalvo() {
    if (!state.autoPlay) return;
    const shots = [
      { delay: 620, shape: "peony", x: 0.66, y: 0.31 },
      { delay: 1320, shape: "ring", x: 0.46, y: 0.38 },
      { delay: 2010, shape: "star", x: 0.76, y: 0.22 },
    ];

    for (const shot of shots) {
      window.setTimeout(() => {
        if (!state.autoPlay || state.modalOpen || document.hidden) return;
        const zone = getBurstZone();
        launchAt(
          state.width * shot.x,
          clamp(state.height * shot.y, zone.minY, zone.maxY),
          shot.shape,
          { auto: true },
        );
      }, shot.delay);
    }
    scheduleAuto(rand(2200, 3000));
  }

  function updateLaunchCount() {
    launchCount.textContent = String(state.launchTotal).padStart(2, "0");
    launchCount.classList.remove("is-bumping");
    void launchCount.offsetWidth;
    launchCount.classList.add("is-bumping");
    window.setTimeout(() => launchCount.classList.remove("is-bumping"), 380);
  }

  function updateAutoUI() {
    autoToggle.classList.toggle("is-on", state.autoPlay);
    autoToggle.setAttribute("aria-pressed", String(state.autoPlay));
    autoToggle.title = state.autoPlay ? "暂停自动展演（A）" : "开启自动展演（A）";
  }

  function setAutoPlay(enabled, announce = true) {
    state.autoPlay = Boolean(enabled);
    updateAutoUI();
    if (state.autoPlay) {
      scheduleAuto(1100);
    } else if (state.autoTimer) {
      window.clearTimeout(state.autoTimer);
      state.autoTimer = null;
    }
    if (announce) {
      showToast(state.autoPlay ? "自动展演已开启，让夜空自己热闹一会儿。" : "自动展演已暂停，现在只等你亲手点亮。");
    }
  }

  function toggleAutoPlay() {
    setAutoPlay(!state.autoPlay);
  }

  function updateSoundUI() {
    soundToggle.setAttribute("aria-pressed", String(state.soundOn));
    soundToggle.setAttribute("aria-label", state.soundOn ? "关闭音效" : "开启音效");
    soundToggle.title = state.soundOn ? "音效开启（M）" : "音效关闭（M）";
  }

  function toggleSound() {
    state.soundOn = !state.soundOn;
    Sound.setEnabled(state.soundOn);
    updateSoundUI();
    if (state.soundOn) {
      Sound.unlock();
      Sound.confirm();
      showToast("音效已开启。放一枚，听听夜空的回应。");
    }
  }

  async function toggleFullscreen() {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await document.documentElement.requestFullscreen();
      }
    } catch (error) {
      showToast("这个浏览器暂时没有允许全屏，不过夜空已经在这里了。");
    }
  }

  function syncFullscreenUI() {
    const isFullscreen = Boolean(document.fullscreenElement);
    app.classList.toggle("is-fullscreen", isFullscreen);
    fullscreenToggle.setAttribute("aria-label", isFullscreen ? "退出全屏" : "进入全屏");
    fullscreenToggle.title = isFullscreen ? "退出全屏（F）" : "全屏（F）";
  }

  /* ------------------------------------------------------------------
     Toast
     ------------------------------------------------------------------ */
  function showToast(message, duration = 2800) {
    if (!toast || !toastText) return;
    toastText.textContent = message;
    toast.classList.add("is-visible");
    if (state.toastTimer) window.clearTimeout(state.toastTimer);
    state.toastTimer = window.setTimeout(() => {
      toast.classList.remove("is-visible");
    }, duration);
  }

  /* ------------------------------------------------------------------
     Shape picker UI
     ------------------------------------------------------------------ */
  const iconCanvases = new Map();

  function createShapeButton(shape) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "shape-btn";
    button.dataset.shape = shape.id;
    button.setAttribute("aria-pressed", "false");
    button.setAttribute("aria-label", `${shape.name}烟花。${shape.hint}`);
    button.title = `${shape.name} · ${shape.en}`;
    button.innerHTML = `
      <span class="shape-btn__glyph"><canvas width="96" height="96" aria-hidden="true"></canvas></span>
      <span class="shape-btn__name">${shape.name}</span>
    `;
    const canvas = $("canvas", button);
    const palette = PALETTES[shape.palette];
    const points = buildShapePoints(shape.id, 62);
    paintShapeIcon(canvas, points, palette);
    iconCanvases.set(shape.id, canvas);
    return button;
  }

  function buildShapePicker() {
    shapeGrid.innerHTML = "";

    for (const shape of SHAPES) {
      const button = createShapeButton(shape);
      button.addEventListener("click", () => selectShape(shape.id));
      shapeGrid.appendChild(button);
    }

    const customSlot = document.createElement("div");
    customSlot.className = "custom-slot";
    customSlot.dataset.shape = "custom";

    const customButton = document.createElement("button");
    customButton.type = "button";
    customButton.className = "shape-btn";
    customButton.dataset.shape = "custom";
    customButton.setAttribute("aria-pressed", "false");
    customButton.setAttribute("aria-label", "手绘烟花。打开画布，画下自己的形状。");
    customButton.title = "手绘一枚自己的烟花（H）";
    customButton.innerHTML = `
      <span class="shape-btn__glyph">
        <canvas width="96" height="96" aria-hidden="true"></canvas>
        <span class="pen-glyph" aria-hidden="true">
          <svg viewBox="0 0 40 40" fill="none">
            <path d="M27.5 6.8a3.5 3.5 0 0 1 5 5L13 31.3 5 35l3.8-8L27.5 6.8Z" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/>
            <path d="m24.5 10 5 5" stroke="currentColor" stroke-width="1.2"/>
          </svg>
        </span>
      </span>
      <span class="shape-btn__name">手绘</span>
    `;
    customButton.addEventListener("click", () => {
      if (!state.customPoints || !state.customPoints.length) {
        openDrawStudio();
        return;
      }

      if (state.selected === "custom") {
        openDrawStudio();
        return;
      }

      selectShape("custom");
    });

    const redrawButton = document.createElement("button");
    redrawButton.type = "button";
    redrawButton.className = "redraw-btn";
    redrawButton.id = "redrawBtn";
    redrawButton.setAttribute("aria-label", "重新绘制手绘烟花");
    redrawButton.title = "重新绘制（H）";
    redrawButton.hidden = true;
    redrawButton.innerHTML = `
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M4 20h4L19 9l-4-4L4 16v4Z"/>
        <path d="m13.5 6.5 4 4"/>
      </svg>
    `;
    redrawButton.addEventListener("click", (event) => {
      event.stopPropagation();
      openDrawStudio();
    });

    customSlot.append(customButton, redrawButton);
    shapeGrid.appendChild(customSlot);
    iconCanvases.set("custom", $("canvas", customButton));

    refreshCustomCard();
  }
  function refreshCustomCard() {
    const slot = $(".custom-slot", shapeGrid);
    const redraw = $("#redrawBtn", shapeGrid);
    const canvas = iconCanvases.get("custom");
    const hasDrawing = Boolean(state.customPoints && state.customPoints.length);

    if (slot) slot.classList.toggle("has-drawing", hasDrawing);
    if (redraw) redraw.hidden = !hasDrawing;
    updateCustomButtonHints();

    if (hasDrawing && canvas) {
      paintShapeIcon(canvas, state.customPoints, PALETTES.custom);
    } else if (canvas) {
      const context = canvas.getContext("2d");
      if (context) context.clearRect(0, 0, canvas.width, canvas.height);
    }
  }

  function updateCustomButtonHints() {
    const button = $(".custom-slot .shape-btn", shapeGrid);
    if (!button) return;
    const hasDrawing = Boolean(state.customPoints && state.customPoints.length);

    if (!hasDrawing) {
      button.title = "手绘一枚自己的烟花（H）";
      button.setAttribute("aria-label", "手绘烟花。打开画布，画下自己的形状。");
    } else if (state.selected === "custom") {
      button.title = "手绘烟花 · 再次点击可重画（H）";
      button.setAttribute("aria-label", "手绘烟花已选中。再次点击可重新绘制。");
    } else {
      button.title = "手绘烟花 · 点击选用，右上角铅笔可重画（H）";
      button.setAttribute("aria-label", "手绘烟花。点击选用，或使用右上角按钮重新绘制。");
    }
  }

  function selectShape(shapeId, options = {}) {
    if (shapeId === "custom" && (!state.customPoints || !state.customPoints.length)) {
      openDrawStudio();
      return;
    }

    const shape = SHAPE_BY_ID.get(shapeId);
    if (!shape) return;
    state.selected = shapeId;

    shapeGrid.querySelectorAll(".shape-btn").forEach((button) => {
      const selected = button.dataset.shape === shapeId;
      button.setAttribute("aria-pressed", String(selected));
    });

    launchSub.textContent = `${shape.name} · ${shape.en}`;
    selectedHint.textContent = shape.hint;
    launchBtn.title = `燃放${shape.name}烟花（Space）`;
    launchBtn.dataset.shape = shapeId;
    updateCustomButtonHints();

    if (options.focus) {
      const button = shapeGrid.querySelector(`.shape-btn[data-shape="${shapeId}"]`);
      button?.focus();
    }
  }

  function randomLaunch() {
    const ids = SHAPES.map((shape) => shape.id);
    if (state.customPoints && state.customPoints.length) ids.push("custom");
    const candidates = ids.filter((id) => id !== state.selected);
    const next = pick(candidates.length ? candidates : ids);
    selectShape(next);
    const target = niceLaunchTarget();
    window.setTimeout(() => launchAt(target.x, target.y, next), 80);
  }

  /* ------------------------------------------------------------------
     Persistence for hand-drawn fireworks
     ------------------------------------------------------------------ */
  const STORAGE_KEY = "suimo-fireworks.handdrawn.v1";

  function persistCustomDrawing() {
    try {
      const payload = {
        version: 1,
        strokes: state.drawSavedStrokes,
        points: state.customPoints,
        aspect: state.customAspect,
        savedAt: Date.now(),
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch (error) {
      // A private or file:// context can reject storage. The drawing still works for this visit.
    }
  }

  function loadStoredDrawing() {
    let payload;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      payload = JSON.parse(raw);
    } catch (error) {
      return;
    }

    if (!payload || typeof payload !== "object") return;

    const strokes = Array.isArray(payload.strokes)
      ? payload.strokes
        .filter((stroke) => Array.isArray(stroke) && stroke.length)
        .map((stroke) => stroke
          .filter((point) => Array.isArray(point)
            && Number.isFinite(point[0])
            && Number.isFinite(point[1]))
          .map((point) => [clamp(point[0], 0, 1), clamp(point[1], 0, 1)]))
        .filter((stroke) => stroke.length)
      : [];

    if (!strokes.length) return;

    state.drawSavedStrokes = cloneStrokes(strokes);
    state.customStrokes = cloneStrokes(strokes);
    state.customAspect = Number.isFinite(payload.aspect) && payload.aspect > 0.02
      ? payload.aspect
      : 1;

    const storedPoints = Array.isArray(payload.points)
      ? payload.points
        .filter((point) => Array.isArray(point)
          && Number.isFinite(point[0])
          && Number.isFinite(point[1]))
        .slice(0, 520)
        .map((point) => [point[0], point[1]])
      : [];

    state.customPoints = storedPoints.length
      ? storedPoints
      : customPointsFromStored(strokes, state.customAspect);
  }

  /* ------------------------------------------------------------------
     Drawing studio
     ------------------------------------------------------------------ */

  function drawStroke(context, stroke, width, height) {
    if (!stroke.length) return;
    const points = stroke.map((point) => [point[0] * width, point[1] * height]);

    if (points.length === 1) {
      const [x, y] = points[0];
      context.beginPath();
      context.arc(x, y, 3.4, 0, TAU);
      context.fillStyle = "rgba(255, 238, 201, 0.9)";
      context.fill();
      context.beginPath();
      context.arc(x, y, 1.2, 0, TAU);
      context.fillStyle = "#fffdf5";
      context.fill();
      return;
    }

    context.beginPath();
    context.moveTo(points[0][0], points[0][1]);

    if (points.length === 2) {
      context.lineTo(points[1][0], points[1][1]);
    } else {
      for (let index = 1; index < points.length - 1; index += 1) {
        const current = points[index];
        const next = points[index + 1];
        const midX = (current[0] + next[0]) / 2;
        const midY = (current[1] + next[1]) / 2;
        context.quadraticCurveTo(current[0], current[1], midX, midY);
      }
      const last = points[points.length - 1];
      context.lineTo(last[0], last[1]);
    }

    context.save();
    context.lineCap = "round";
    context.lineJoin = "round";

    context.strokeStyle = "rgba(255, 208, 135, 0.3)";
    context.lineWidth = 8.5;
    context.shadowColor = "rgba(255, 196, 105, 0.55)";
    context.shadowBlur = 16;
    context.stroke();

    context.strokeStyle = "rgba(255, 237, 200, 0.93)";
    context.lineWidth = 2.15;
    context.shadowColor = "rgba(255, 217, 155, 0.68)";
    context.shadowBlur = 6;
    context.stroke();

    context.strokeStyle = "rgba(255, 255, 249, 0.62)";
    context.lineWidth = 0.7;
    context.shadowBlur = 0;
    context.stroke();
    context.restore();
  }

  function redrawDrawing() {
    const rect = drawCanvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    drawCtx.clearRect(0, 0, rect.width, rect.height);
    drawCtx.save();
    drawCtx.globalCompositeOperation = "lighter";
    for (const stroke of state.customStrokes) {
      drawStroke(drawCtx, stroke, rect.width, rect.height);
    }
    drawCtx.restore();
  }

  function scheduleDrawingRender() {
    if (state.drawRenderQueued) return;
    state.drawRenderQueued = true;
    requestAnimationFrame(() => {
      state.drawRenderQueued = false;
      redrawDrawing();
    });
  }

  function resizeDrawCanvas() {
    if (!state.modalOpen) return;
    const rect = drawBoard.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    drawCanvas.width = Math.max(1, Math.round(rect.width * dpr));
    drawCanvas.height = Math.max(1, Math.round(rect.height * dpr));
    drawCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    redrawDrawing();
  }

  function updateDrawUI() {
    const count = state.customStrokes.length;
    const hasInk = count > 0;
    strokeCount.textContent = `${count} 笔`;
    undoDraw.disabled = !hasInk;
    clearDraw.disabled = !hasInk;
    drawSave.disabled = !hasInk;
    drawEmpty.classList.toggle("is-hidden", hasInk);
  }

  function openDrawStudio() {
    if (state.modalOpen) return;
    state.modalOpen = true;
    state.lastFocused = document.activeElement;
    state.customStrokes = cloneStrokes(state.drawSavedStrokes);
    drawLayer.hidden = false;
    app.inert = true;

    const hadDrawing = state.customStrokes.length > 0;
    updateDrawUI();
    drawEmpty.classList.toggle("is-hidden", hadDrawing);

    requestAnimationFrame(() => {
      resizeDrawCanvas();
      drawEmpty.classList.toggle("is-hidden", state.customStrokes.length > 0);
      drawClose.focus();
    });
  }

  function closeDrawStudio({ restoreFocus = true } = {}) {
    if (!state.modalOpen) return;
    finishActiveStroke();
    state.modalOpen = false;
    drawLayer.hidden = true;
    app.inert = false;
    state.customStrokes = cloneStrokes(state.drawSavedStrokes);
    if (restoreFocus) {
      const target = state.lastFocused;
      if (target instanceof HTMLElement && document.contains(target)) {
        target.focus();
      }
    }
    if (state.autoPlay) scheduleAuto(1400);
  }

  function finishActiveStroke() {
    if (state.drawPointerId !== null && drawCanvas.hasPointerCapture?.(state.drawPointerId)) {
      try {
        drawCanvas.releasePointerCapture(state.drawPointerId);
      } catch (error) {
        // Ignore a capture that has already gone away.
      }
    }
    state.drawPointerId = null;
    state.activeStroke = null;
    updateDrawUI();
  }

  function cloneStrokes(strokes) {
    return strokes.map((stroke) => stroke.map((point) => [point[0], point[1]]));
  }

  function pointerPoint(event) {
    const rect = drawCanvas.getBoundingClientRect();
    return {
      x: clamp((event.clientX - rect.left) / rect.width, 0, 1),
      y: clamp((event.clientY - rect.top) / rect.height, 0, 1),
      rect,
    };
  }

  function startStroke(event) {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    if (state.drawPointerId !== null) return;

    event.preventDefault();
    const { x, y } = pointerPoint(event);
    const stroke = [[x, y]];
    state.customStrokes.push(stroke);
    state.activeStroke = stroke;
    state.drawPointerId = event.pointerId;

    try {
      drawCanvas.setPointerCapture(event.pointerId);
    } catch (error) {
      // Pointer capture is a nice-to-have; drawing still works without it.
    }

    drawEmpty.classList.add("is-hidden");
    updateDrawUI();
    scheduleDrawingRender();
  }

  function moveStroke(event) {
    if (state.drawPointerId !== event.pointerId || !state.activeStroke) return;
    event.preventDefault();

    const { x, y, rect } = pointerPoint(event);
    const lastPoint = state.activeStroke[state.activeStroke.length - 1];
    if (!lastPoint) return;

    const moved = Math.hypot(
      (x - lastPoint[0]) * rect.width,
      (y - lastPoint[1]) * rect.height,
    );
    if (moved < 1.35) return;

    if (state.activeStroke.length > 1600) {
      // Keep a single very long stroke from becoming expensive to draw and store.
      state.activeStroke.splice(0, 1);
    }
    state.activeStroke.push([x, y]);
    scheduleDrawingRender();
  }

  function endStroke(event) {
    if (state.drawPointerId !== event.pointerId) return;
    if (event.cancelable) event.preventDefault();
    finishActiveStroke();
    scheduleDrawingRender();
  }

  function undoLastStroke() {
    if (!state.customStrokes.length) return;
    state.customStrokes.pop();
    updateDrawUI();
    redrawDrawing();
  }

  function clearDrawing() {
    if (!state.customStrokes.length) return;
    state.customStrokes = [];
    state.activeStroke = null;
    state.drawPointerId = null;
    updateDrawUI();
    redrawDrawing();
  }

  function saveDrawingAndLaunch() {
    if (!state.customStrokes.length) return;
    const rect = drawCSize();
    const aspect = rect && rect.width ? rect.height / rect.width : state.customAspect;
    const points = buildCustomPointsFromStrokes(state.customStrokes, aspect, 210);

    if (!points || points.length < 12) {
      showToast("再画一笔吧，一点微光还不足以成为一枚烟花。");
      return;
    }

    state.customPoints = points;
    state.customAspect = aspect;
    state.drawSavedStrokes = cloneStrokes(state.customStrokes);
    persistCustomDrawing();
    refreshCustomCard();

    closeDrawStudio();
    selectShape("custom");
    showToast("你的烟花已被夜空收下。", 3000);

    const zone = getBurstZone();
    const targetX = state.width < 760 ? state.width * 0.5 : state.width * 0.61;
    const targetY = clamp(
      zone.minY + (zone.maxY - zone.minY) * 0.34,
      zone.minY,
      zone.maxY,
    );

    window.setTimeout(() => {
      launchAt(targetX, targetY, "custom");
    }, 330);
  }

  function drawCSize() {
    const rect = drawCanvas.getBoundingClientRect();
    return rect.width ? rect : drawBoard.getBoundingClientRect();
  }

  function trapFocus(event) {
    const focusables = [...drawLayer.querySelectorAll("button:not([disabled]), [tabindex='0']")]
      .filter((element) => element.offsetWidth > 0 || element.offsetHeight > 0);
    if (!focusables.length) return;

    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  /* ------------------------------------------------------------------
     Events
     ------------------------------------------------------------------ */

  function onSkyPointerDown(event) {
    if (!event.isPrimary) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;

    if (state.soundOn) Sound.unlock();
    const zone = getBurstZone();
    const x = clamp(event.clientX, state.width * 0.05, state.width * 0.95);
    const y = clamp(event.clientY, zone.minY, zone.maxY);
    if (event.cancelable) event.preventDefault();
    launchAt(x, y, state.selected);
  }

  function onGlobalKeydown(event) {
    if (isEditableTarget(event.target)) return;

    if (state.modalOpen) {
      if (event.key === "Escape") {
        event.preventDefault();
        closeDrawStudio();
        return;
      }
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "z") {
        event.preventDefault();
        undoLastStroke();
        return;
      }
      if (event.key === "Tab") {
        trapFocus(event);
      }
      return;
    }

    if (event.ctrlKey || event.metaKey || event.altKey) return;

    const targetIsButton = event.target instanceof Element && Boolean(event.target.closest("button"));
    if (event.code === "Space" && !targetIsButton) {
      event.preventDefault();
      if (state.soundOn) Sound.unlock();
      launchSelected();
      return;
    }

    if (event.key === "r" || event.key === "R") {
      event.preventDefault();
      if (state.soundOn) Sound.unlock();
      randomLaunch();
      return;
    }

    if (event.key === "m" || event.key === "M") {
      event.preventDefault();
      toggleSound();
      return;
    }

    if (event.key === "f" || event.key === "F") {
      event.preventDefault();
      toggleFullscreen();
      return;
    }

    if (event.key === "a" || event.key === "A") {
      event.preventDefault();
      toggleAutoPlay();
      return;
    }

    if (event.key === "h" || event.key === "H") {
      event.preventDefault();
      openDrawStudio();
      return;
    }

    if (/^[1-8]$/.test(event.key)) {
      const shape = SHAPES[Number(event.key) - 1];
      if (shape) {
        event.preventDefault();
        selectShape(shape.id);
      }
    }
  }

  function setupShapeKeyboardNavigation() {
    shapeGrid.addEventListener("keydown", (event) => {
      const targetButton = event.target.closest(".shape-btn");
      if (!targetButton) return;
      if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"].includes(event.key)) {
        return;
      }
      event.preventDefault();
      const buttons = [...shapeGrid.querySelectorAll(".shape-btn")];
      const index = buttons.indexOf(targetButton);
      let nextIndex = index;
      if (event.key === "ArrowLeft" || event.key === "ArrowUp") nextIndex = (index - 1 + buttons.length) % buttons.length;
      if (event.key === "ArrowRight" || event.key === "ArrowDown") nextIndex = (index + 1) % buttons.length;
      if (event.key === "Home") nextIndex = 0;
      if (event.key === "End") nextIndex = buttons.length - 1;
      const nextButton = buttons[nextIndex];
      if (!nextButton) return;
      if (nextButton.dataset.shape === "custom") {
        nextButton.focus();
        if (state.customPoints && state.customPoints.length) selectShape("custom");
      } else {
        nextButton.focus();
        selectShape(nextButton.dataset.shape);
      }
    });
  }

  function attachEvents() {
    fireworksCanvas.addEventListener("pointerdown", onSkyPointerDown);
    fireworksCanvas.addEventListener("contextmenu", (event) => event.preventDefault());

    window.addEventListener("pointerdown", () => {
      if (state.soundOn) Sound.unlock();
    }, { passive: true, capture: true });

    document.addEventListener("keydown", onGlobalKeydown);

    launchBtn.addEventListener("click", () => {
      if (state.soundOn) Sound.unlock();
      launchSelected();
    });

    randomBtn.addEventListener("click", randomLaunch);
    autoToggle.addEventListener("click", toggleAutoPlay);
    soundToggle.addEventListener("click", toggleSound);
    fullscreenToggle.addEventListener("click", toggleFullscreen);

    drawCanvas.addEventListener("pointerdown", startStroke);
    drawCanvas.addEventListener("pointermove", moveStroke);
    drawCanvas.addEventListener("pointerup", endStroke);
    drawCanvas.addEventListener("pointercancel", endStroke);
    drawCanvas.addEventListener("lostpointercapture", () => {
      if (state.drawPointerId !== null) {
        finishActiveStroke();
        scheduleDrawingRender();
      }
    });
    drawCanvas.addEventListener("contextmenu", (event) => event.preventDefault());

    const backdrop = $(".draw-layer__veil", drawLayer);
    if (backdrop) backdrop.addEventListener("click", () => closeDrawStudio());
    drawClose.addEventListener("click", () => closeDrawStudio());
    drawCancel.addEventListener("click", () => closeDrawStudio());
    undoDraw.addEventListener("click", undoLastStroke);
    clearDraw.addEventListener("click", clearDrawing);
    drawSave.addEventListener("click", saveDrawingAndLaunch);

    document.addEventListener("fullscreenchange", syncFullscreenUI);

    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) {
        lastFrameTime = performance.now();
        if (state.autoPlay) scheduleAuto(rand(1300, 2200));
      }
    });

    const handleResize = scheduleResize();
    window.addEventListener("resize", handleResize, { passive: true });
    if (window.visualViewport) {
      window.visualViewport.addEventListener("resize", handleResize, { passive: true });
    }

    reduceMotionQuery.addEventListener?.("change", (event) => {
      prefersReducedMotion = event.matches;
      if (prefersReducedMotion && state.autoPlay) {
        setAutoPlay(false, false);
      }
      drawBackdrop(performance.now(), true);
    });
  }

  /* ------------------------------------------------------------------
     Main loop and boot
     ------------------------------------------------------------------ */
  let lastFrameTime = performance.now();

  function frame(now) {
    const rawDelta = now - lastFrameTime;
    lastFrameTime = now;
    const dtMilliseconds = clamp(rawDelta, 0, 48);
    const dtSeconds = dtMilliseconds / 1000;

    if (!document.hidden) {
      updateRockets(dtSeconds);
      updateParticles(dtSeconds);
      updateSparks(dtSeconds);
      updateFlashes(dtSeconds);

      fwCtx.save();
      fwCtx.globalAlpha = 1;
      fwCtx.globalCompositeOperation = "destination-out";
      const erase = 1 - Math.pow(0.862, dtMilliseconds / 16.667);
      fwCtx.fillStyle = `rgba(0, 0, 0, ${clamp(erase, 0.03, 0.55)})`;
      fwCtx.fillRect(0, 0, state.width, state.height);
      fwCtx.restore();

      drawWorks();
      drawBackdrop(now);
    }

    requestAnimationFrame(frame);
  }

  function init() {
    const year = String(new Date().getFullYear());
    yearLabel.textContent = year;
    heroYear.textContent = year;
    document.title = "岁末烟火 · 把心事放上夜空";

    loadStoredDrawing();
    buildShapePicker();
    setupShapeKeyboardNavigation();
    attachEvents();

    selectShape("peony");
    updateSoundUI();
    updateAutoUI();
    launchCount.textContent = "00";

    resizeAll();
    if (toastText) toastText.textContent = "";

    startOpeningSalvo();

    requestAnimationFrame((now) => {
      lastFrameTime = now;
      requestAnimationFrame(frame);
    });
  }

  init();
})();
