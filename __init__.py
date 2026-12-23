"""STRATA LoRA stack. The workflow snapshot is authoritative at execution time."""
import json
import math

import folder_paths
from nodes import LoraLoader


def resolve_stack(stack):
    data = json.loads(stack)
    if not isinstance(data, dict) or not isinstance(data.get("rows"), list):
        raise ValueError("STRATA: 无效的预设快照，请重新选择预设")
    available = {name.replace("\\", "/"): name for name in folder_paths.get_filename_list("loras")}
    layers = []
    missing = []
    for row in data["rows"]:
        if not isinstance(row, dict) or not isinstance(row.get("on"), bool):
            raise ValueError("STRATA: 无效的 LoRA 开关")
        if not row["on"]:
            continue
        path = row.get("id")
        if not isinstance(path, str) or not path:
            raise ValueError("STRATA: 缺少 LoRA 文件名")
        weight = row.get("w")
        if (type(weight) not in (float, int) or not -2 <= weight <= 2
                or not math.isclose(weight * 20, round(weight * 20), abs_tol=1e-8)):
            raise ValueError(f"STRATA: {path} 权重必须在 -2 至 2 之间，步进 0.05")
        if not weight:
            continue
        filename = available.get(path.replace("\\", "/"))
        if filename is None:
            missing.append(path)
        else:
            layers.append((filename, weight))
    if missing:
        raise ValueError("STRATA: 找不到 LoRA，请替换或关闭：" + "、".join(missing))
    return layers


class StrataLoRAManager:
    CATEGORY = "STRATA"
    RETURN_TYPES = ("MODEL", "CLIP")
    FUNCTION = "apply_stack"
    DESCRIPTION = "按工作流快照依次加载 LoRA。CLIP 可不连接，权重步进 0.05。"

    @classmethod
    def INPUT_TYPES(cls):
        return {
            "required": {
                "model": ("MODEL",),
                "stack": ("HANA_LORA_STACK",),
            },
            "optional": {"clip": ("CLIP",)},
        }

    def apply_stack(self, model, stack, clip=None):
        loader = LoraLoader()
        for filename, weight in resolve_stack(stack):
            model, clip = loader.load_lora(model, clip, filename, weight, weight if clip is not None else 0)
        return model, clip


NODE_CLASS_MAPPINGS = {"HanaLoRAManager": StrataLoRAManager}
NODE_DISPLAY_NAME_MAPPINGS = {"HanaLoRAManager": "STRATA LoRA 管理器"}
WEB_DIRECTORY = "./web"

