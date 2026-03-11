/**
 * Advanced Painter - Frontend UI (Nodes 2.0 Compatible)
 * Provides an interactive Fabric.js canvas for painting, text, and erasing.
 */

import { createApp, reactive } from "vue";
import { api } from "/scripts/api.js";
import { app } from "/scripts/app.js";
import PainterWidget from "./PainterWidget.vue";

app.registerExtension({
    name: "Duffy.PainterNode.Vue",

    async nodeCreated(node: any) {
        if (node.comfyClass !== "Duffy_PainterNode") return;

        // Find the hidden data widget
        const dataWidget = node.widgets?.find((w: any) => w.name === "json_data");
        if (dataWidget) {
            dataWidget.type = "hidden";
            dataWidget.computeSize = () => [0, -4];
        }

        // Get initial values from native widgets
        const getWidgetValue = (name: string) => node.widgets?.find((w: any) => w.name === name)?.value;
        
        const state = reactive({
            width: getWidgetValue("width") || 512,
            height: getWidgetValue("height") || 512,
            bgColor: getWidgetValue("bg_color") || "#ffffff"
        });

        const container = document.createElement("div");
        container.style.cssText = "width:100%; box-sizing:border-box; overflow:hidden;";
        container.addEventListener("pointerdown", (e) => e.stopPropagation());
        container.addEventListener("wheel", (e) => e.stopPropagation());

        const vueApp = createApp(PainterWidget, {
            ...state,
            onChange: (json: string) => {
                if (dataWidget) {
                    dataWidget.value = json;
                }
                node.setDirtyCanvas(true, true);
            }
        });

        const instance = vueApp.mount(container) as any;

        // Sync state back to Vue if native widgets change
        const origOnWidgetChanged = node.onWidgetChanged;
        node.onWidgetChanged = function(name: string, value: any) {
            if (name === "width") state.width = value;
            if (name === "height") state.height = value;
            if (name === "bg_color") state.bgColor = value;
            origOnWidgetChanged?.apply(this, arguments);
        };

        const domWidget = node.addDOMWidget("painter_ui", "custom", container, { serialize: false });
        
        domWidget.computeSize = () => {
            return [Math.max(400, state.width + 20), state.height + 100];
        };

        // Restore saved workflow state
        if (dataWidget?.value) {
            instance.deserialise(dataWidget.value);
        }

        // Safe unmount
        const origRemoved = node.onRemoved;
        node.onRemoved = function () {
            instance.cleanup?.();
            vueApp.unmount();
            origRemoved?.apply(this, arguments);
        };

        // Minimum dimensions
        const MIN_W = 400, MIN_H = 300;
        const origOnResize = node.onResize;
        node.onResize = function(size: [number, number]) {
            size[0] = Math.max(MIN_W, size[0]);
            size[1] = Math.max(MIN_H, size[1]);
            origOnResize?.call(this, size);
        };
    }
});
