import torch
import json
import base64
import numpy as np
from PIL import Image
import io as python_io
from comfy_api.latest import io

class DuffyPainterNode(io.ComfyNode):
    @classmethod
    def define_schema(cls) -> io.Schema:
        return io.Schema(
            node_id="Duffy_PainterNode",
            display_name="Advanced Painter",
            category="Duffy/Image",
            description="Vue 3 + Fabric.js powered advanced painting node.",
            inputs=[
                io.String.Input("json_data", default="{}", socketless=True),
                io.Int.Input("width", default=512, min=64, max=4096),
                io.Int.Input("height", default=512, min=64, max=4096),
                io.String.Input("bg_color", default="#ffffff"),
                io.Image.Input("background_image", display_name="Background Image", optional=True),
            ],
            outputs=[
                io.Image.Output("image", display_name="Image"),
                io.Mask.Output("mask", display_name="Mask"),
            ],
        )

    @classmethod
    def execute(cls, json_data: str, width: int, height: int, bg_color: str, background_image: torch.Tensor = None, **kwargs) -> io.NodeOutput:
        try:
            data = json.loads(json_data)
            image_b64 = data.get("image", None)
        except json.JSONDecodeError:
            image_b64 = None

        if image_b64:
            # Strip prefix if present
            if "," in image_b64:
                image_b64 = image_b64.split(",")[1]
            
            img_bytes = base64.b64decode(image_b64)
            img = Image.open(python_io.BytesIO(img_bytes)).convert("RGBA")
        else:
            # Create a blank image if no canvas data yet
            img = Image.new("RGBA", (width, height), bg_color)

        # Convert to ComfyUI format [B, H, W, C]
        img_np = np.array(img).astype(np.float32) / 255.0
        img_tensor = torch.from_numpy(img_np).unsqueeze(0) # [1, H, W, 4]

        # Split into RGB and Mask
        rgb_output = img_tensor[:, :, :, :3]
        # Mask is 1.0 - alpha (ComfyUI standard: 1.0 is masked/black, 0.0 is unmasked/white)
        # Actually in ComfyUI masks are often [B, H, W]
        mask_output = 1.0 - img_tensor[:, :, :, 3]

        return io.NodeOutput(rgb_output, mask_output)
