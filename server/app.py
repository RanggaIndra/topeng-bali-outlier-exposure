import io, os, time
from typing import Dict
from PIL import Image

import torch
import torch.nn.functional as F
from torchvision import transforms, models

from fastapi import FastAPI, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware

DEVICE = "cuda" if torch.cuda.is_available() else "cpu"
MODEL_PATH = os.getenv("MODEL_PATH", "./models/best_oe_binary.pt")
THRESHOLD = float(os.getenv("THRESHOLD", "0.5"))  # sesuaikan dari validasi AUC/Youden

app = FastAPI(title="TopengAI OE Inference", version="1.0")

# CORS: izinkan localhost dev dan domain produksi
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # set khusus domain produksi nanti
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# --- Preprocess: samakan dengan training (ImageNet mean/std, 224x224)
preprocess = transforms.Compose([
    transforms.Resize(256, interpolation=transforms.InterpolationMode.BILINEAR),
    transforms.CenterCrop(224),
    transforms.ToTensor(),
    transforms.Normalize(mean=[0.485,0.456,0.406], std=[0.229,0.224,0.225]),
])

def build_model(num_classes=2):
    m = models.mobilenet_v3_large(weights=models.MobileNet_V3_Large_Weights.IMAGENET1K_V1)
    # ganti classifier akhir ke 2 kelas
    in_feats = m.classifier[-1].in_features
    m.classifier[-1] = torch.nn.Linear(in_feats, num_classes)
    return m

def load_checkpoint(path: str):
    ckpt = torch.load(path, map_location="cpu")
    if isinstance(ckpt, dict) and "model" in ckpt:
        state_dict = ckpt["model"]
    else:
        state_dict = ckpt
    model = build_model(num_classes=2)
    model.load_state_dict(state_dict, strict=True)
    model.eval().to(DEVICE)
    return model

MODEL = load_checkpoint(MODEL_PATH)

@app.get("/health")
def health():
    return {"status": "ok", "device": DEVICE}

def predict_pil(img: Image.Image) -> Dict:
    t0 = time.time()
    x = preprocess(img).unsqueeze(0).to(DEVICE)
    with torch.no_grad():
        logits = MODEL(x)
        probs = F.softmax(logits, dim=1).cpu().numpy()[0]
    # asumsikan idx 1 = IN-DISTRIBUTION (Topeng Bali), idx 0 = OUTLIER (Non-Bali)
    p_in = float(probs[1])
    decision = "IN-DISTRIBUTION" if p_in >= THRESHOLD else "OUTLIER"
    label = "Topeng Bali (ID)" if decision == "IN-DISTRIBUTION" else "Bukan Topeng Bali (OOD)"
    latency_ms = int((time.time() - t0)*1000)

    return {
        "label": label,
        "decision": decision,
        "prob_inlier": round(p_in, 4),
        "threshold": THRESHOLD,
        "latency_ms": latency_ms,
        "explanation": "Keputusan berbasis probabilitas inlier dari model OE biner.",
    }

@app.post("/predict")
async def predict(file: UploadFile = File(...)):
    content = await file.read()
    img = Image.open(io.BytesIO(content)).convert("RGB")
    res = predict_pil(img)
    return res
