<template>
  <div class="duffy-painter-container">
    <div class="duffy-painter-toolbar">
      <div class="tool-group">
        <button :class="{ active: tool === 'pencil' }" @click="setTool('pencil')" title="Pencil">✏️</button>
        <button :class="{ active: tool === 'eraser' }" @click="setTool('eraser')" title="Eraser">🧽</button>
        <button @click="addText" title="Add Text">🔤</button>
        <button @click="resetCanvas" title="Clear All">🔄</button>
      </div>
      
      <div class="tool-config">
        <div class="config-item">
          <label>Stroke:</label>
          <input type="color" v-model="color" @input="updateBrush" />
        </div>
        <div class="config-item">
          <label>BG:</label>
          <input type="color" v-model="localBgColor" @input="updateBackground" />
        </div>
        <div class="config-item">
          <input type="range" min="1" max="100" v-model.number="brushSize" @input="updateBrush" />
          <span class="size-label">{{ brushSize }}px</span>
        </div>
      </div>
    </div>
    <div class="canvas-wrapper" ref="canvasWrapper">
      <canvas ref="canvasEl"></canvas>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted, watch, defineExpose } from "vue";
import { fabric } from "fabric";
import "fabric-eraser-brush";

const props = defineProps<{
  width: number;
  height: number;
  bgColor: string;
  onChange?: (json: string) => void;
}>();

const canvasEl = ref<HTMLCanvasElement | null>(null);
const canvasWrapper = ref<HTMLElement | null>(null);
const tool = ref("pencil");
const color = ref("#ff0000");
const brushSize = ref(10);
const localBgColor = ref(props.bgColor);

let canvas: fabric.Canvas | null = null;

onMounted(() => {
  if (!canvasEl.value) return;

  canvas = new fabric.Canvas(canvasEl.value, {
    width: props.width,
    height: props.height,
    backgroundColor: localBgColor.value,
    isDrawingMode: true,
    preserveObjectStacking: true,
  });

  updateBrush();

  // Fabric events
  canvas.on("path:created", () => {
    canvas?.renderAll();
    emitChange();
  });
  
  canvas.on("object:added", () => {
    canvas?.renderAll();
    emitChange();
  });

  canvas.on("object:modified", () => {
    canvas?.renderAll();
    emitChange();
  });

  canvas.on("object:removed", () => {
    canvas?.renderAll();
    emitChange();
  });
  
  // Initial sync
  emitChange();
});

onUnmounted(() => {
  cleanup();
});

function cleanup() {
  if (canvas) {
    canvas.dispose();
    canvas = null;
  }
}

function updateBrush() {
  if (!canvas) return;

  if (tool.value === "pencil") {
    canvas.isDrawingMode = true;
    const pencil = new fabric.PencilBrush(canvas);
    pencil.color = color.value;
    pencil.width = brushSize.value;
    canvas.freeDrawingBrush = pencil;
  } else if (tool.value === "eraser") {
    canvas.isDrawingMode = true;
    // @ts-ignore
    const eraser = new fabric.EraserBrush(canvas);
    eraser.width = brushSize.value;
    canvas.freeDrawingBrush = eraser;
  } else {
    canvas.isDrawingMode = false;
  }
}

function updateBackground() {
  if (!canvas) return;
  canvas.backgroundColor = localBgColor.value;
  canvas.renderAll();
  emitChange();
}

function setTool(t: string) {
  tool.value = t;
  updateBrush();
}

function addText() {
  if (!canvas) return;
  const text = new fabric.IText("Type here", {
    left: canvas.width! / 2 - 50,
    top: canvas.height! / 2 - 12,
    fill: color.value,
    fontSize: 24,
  });
  canvas.add(text);
  canvas.setActiveObject(text);
  tool.value = "select";
  canvas.isDrawingMode = false;
  // Change event will be fired by object:added
}

function resetCanvas() {
  if (!canvas) return;
  canvas.clear();
  canvas.backgroundColor = localBgColor.value;
  canvas.renderAll();
  emitChange();
}

function emitChange() {
  if (!canvas || !props.onChange) return;
  
  // Ensure we capture the absolute latest state
  setTimeout(() => {
    if (!canvas) return;
    const data = {
      state: canvas.toObject(),
      image: canvas.toDataURL({ format: "png", quality: 1.0 })
    };
    props.onChange(JSON.stringify(data));
  }, 10);
}

function serialise() {
  if (!canvas) return "{}";
  return JSON.stringify({
    state: canvas.toObject(),
    image: canvas.toDataURL({ format: "png", quality: 1.0 })
  });
}

function deserialise(json: string) {
  if (!canvas || !json) return;
  try {
    const data = JSON.parse(json);
    if (data.state) {
      canvas.loadFromJSON(data.state, () => {
        canvas?.renderAll();
      });
    }
  } catch (e) {
    console.error("Failed to deserialise painter state", e);
  }
}

// Watchers for external dimension changes
watch(() => props.width, (val) => {
  if (canvas && val !== canvas.width) {
    canvas.setDimensions({ width: val, height: canvas.height });
    canvas.renderAll();
  }
});

watch(() => props.height, (val) => {
  if (canvas && val !== canvas.height) {
    canvas.setDimensions({ width: canvas.width, height: val });
    canvas.renderAll();
  }
});

watch(() => props.bgColor, (val) => {
  if (val !== localBgColor.value) {
    localBgColor.value = val;
    updateBackground();
  }
});

defineExpose({ serialise, deserialise, cleanup });
</script>

<style scoped>
.duffy-painter-container {
  display: flex;
  flex-direction: column;
  gap: 8px;
  background: #2a2a2a;
  padding: 10px;
  border-radius: 8px;
  color: #eee;
  width: 100%;
  box-shadow: inset 0 0 10px rgba(0,0,0,0.5);
}

.duffy-painter-toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  align-items: center;
  background: #383838;
  padding: 6px 12px;
  border-radius: 6px;
  border: 1px solid #444;
}

.tool-group {
  display: flex;
  gap: 4px;
}

.tool-group button {
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  background: #444;
  border: 1px solid #555;
  color: white;
  border-radius: 4px;
  font-size: 16px;
  transition: all 0.2s;
}

.tool-group button:hover {
  background: #555;
}

.tool-group button.active {
  background: #007bff;
  border-color: #0056b3;
}

.tool-config {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-grow: 1;
}

.config-item {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 11px;
  font-weight: bold;
  text-transform: uppercase;
  color: #aaa;
}

.config-item input[type="color"] {
  width: 24px;
  height: 24px;
  padding: 0;
  border: 1px solid #555;
  background: none;
  cursor: pointer;
}

.size-label {
  min-width: 35px;
  text-align: right;
}

.canvas-wrapper {
  border: 2px solid #111;
  background: #1a1a1a;
  border-radius: 4px;
  overflow: hidden;
  position: relative;
  display: flex;
  justify-content: center;
  align-items: center;
}

canvas {
  box-shadow: 0 0 20px rgba(0,0,0,0.8);
}
</style>
