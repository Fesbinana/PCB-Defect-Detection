import json
from pathlib import Path

import numpy as np
import onnxruntime as ort

from PIL import Image, UnidentifiedImageError
from flask import Flask, jsonify, request, render_template

app = Flask(__name__)

# Limit uploaded files to 10 MB
app.config["MAX_CONTENT_LENGTH"] = 10 * 1024 * 1024

BASE_DIR = Path(__file__).resolve().parent

MODEL_PATH = BASE_DIR / "model" / "pcb_resnet18.onnx"
CONFIG_PATH = BASE_DIR / "model" / "model_config.json"

# Load model configuration
with open(CONFIG_PATH, "r") as f:
    config = json.load(f)

# Load trained ResNet18
session = ort.InferenceSession(
    str(MODEL_PATH),
    providers=["CPUExecutionProvider"]
)

THRESHOLD = float(config["threshold"])
IMAGE_SIZE = config["image_size"]

MEAN = np.array(config["mean"], dtype=np.float32)
STD = np.array(config["std"], dtype=np.float32)

print("ResNet18 model loaded successfully.")
print("Classification threshold:", THRESHOLD)


# Image preprocessing
def preprocess_image(image):

    image = image.convert("RGB")

    image = image.resize(
        (IMAGE_SIZE, IMAGE_SIZE),
        Image.Resampling.BILINEAR
    )

    image = np.asarray(
        image, dtype=np.float32
    ) / 255.0

    image = (image - MEAN) / STD

    image = np.transpose(image, (2, 0, 1))

    image = np.expand_dims(image, axis=0)

    return image.astype(np.float32)


# Defect classification
def predict_image(image):

    input_tensor = preprocess_image(image)

    logits = session.run(
        None,
        {"image": input_tensor}
    )[0][0]

    # Numerically stable softmax
    exp_values = np.exp(logits - np.max(logits))
    scores = exp_values / np.sum(exp_values)

    defect_score = float(scores[1])

    prediction = (
        "Defective"
        if defect_score >= THRESHOLD
        else "Normal"
    )

    return {
        "prediction": prediction,
        "defect_score": round(defect_score, 6),
        "normal_score": round(float(scores[0]), 6),
        "threshold": THRESHOLD,
        "model": "ResNet18"
    }


# Dashboard homepage
@app.route("/")
def dashboard():
    return render_template("index.html")
# Application status
@app.route("/api/status")
def home():

    return jsonify({
        "application": "PCB Quality Inspection System",
        "inference_engine": "ONNX Runtime",
        "model": "ResNet18",
        "status": "Running",
        "threshold": THRESHOLD
    })


# Image upload and prediction
@app.route("/predict", methods=["GET", "POST"])
def predict():

    if request.method == "GET":
        return """
        <h1>PCB Inspection Test</h1>
        <p>Upload a PCB image for classification.</p>
        <form method="POST"
              enctype="multipart/form-data">
            <input type="file" name="image"
                   accept="image/*" required>
            <button type="submit">Inspect PCB</button>
        </form>
        """

    if "image" not in request.files:
        return jsonify({"error": "No image uploaded"}), 400

    file = request.files["image"]

    if not file.filename:
        return jsonify({"error": "No file selected"}), 400

    try:
        with Image.open(file.stream) as image:
            result = predict_image(image)

    except (UnidentifiedImageError, OSError,
            Image.DecompressionBombError):
        return jsonify({"error": "Invalid image"}), 400

    return jsonify(result)


if __name__ == "__main__":
    app.run(
        host="127.0.0.1",
        port=5000,
        debug=False
    )