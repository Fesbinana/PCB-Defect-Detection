import csv
import json
import zipfile
import uuid

from pathlib import Path
from urllib.request import Request, urlopen

BASE_DIR = Path(__file__).resolve().parent

ZIP_PATH = BASE_DIR / "PCB_Test_Images.zip"

REFERENCE_PATH = (
    BASE_DIR / "deployment_reference_predictions.csv"
)

RESULT_PATH = BASE_DIR / "deployment_validation_results.csv"

API_URL = "http://127.0.0.1:5000/predict"

TOLERANCE = 0.0001

# Load original PyTorch predictions
with open(REFERENCE_PATH, newline="") as file:
    references = list(csv.DictReader(file))

assert len(references) == 16
assert len({row["Filename"] for row in references}) == 16

results = []

# Send images to the Flask application
with zipfile.ZipFile(ZIP_PATH) as archive:

    for row in references:

        filename = row["Filename"]
        image_bytes = archive.read(filename)

        boundary = uuid.uuid4().hex

        header = (
            f"--{boundary}\r\n"
            f'Content-Disposition: form-data; name="image"; '
            f'filename="{Path(filename).name}"\r\n'
            "Content-Type: image/jpeg\r\n\r\n"
        ).encode()

        footer = f"\r\n--{boundary}--\r\n".encode()

        request = Request(
            API_URL,
            data=header + image_bytes + footer,
            headers={
                "Content-Type":
                f"multipart/form-data; boundary={boundary}"
            },
            method="POST"
        )

        with urlopen(request, timeout=60) as response:
            prediction = json.load(response)

        actual = row["Actual"]
        pytorch_prediction = row["PyTorch Prediction"]
        onnx_prediction = prediction["prediction"]

        pytorch_score = float(row["PyTorch Defect Score"])
        onnx_score = float(prediction["defect_score"])

        difference = abs(pytorch_score - onnx_score)

        results.append({
            "Filename": filename,
            "Category": row["Category"],
            "Actual": actual,
            "PyTorch Prediction": pytorch_prediction,
            "ONNX Prediction": onnx_prediction,
            "PyTorch Defect Score": pytorch_score,
            "ONNX Defect Score": onnx_score,
            "Absolute Difference": difference,
            "Prediction Agreement":
                pytorch_prediction == onnx_prediction,
            "Correct Classification":
                actual == onnx_prediction,
            "Within Tolerance":
                difference <= TOLERANCE
        })

        print(
            filename,
            "| Actual:", actual,
            "| Predicted:", onnx_prediction
        )

# Calculate validation metrics
total = len(results)

agreement = sum(
    row["Prediction Agreement"] for row in results
)

correct = sum(
    row["Correct Classification"] for row in results
)

max_difference = max(
    row["Absolute Difference"] for row in results
)

false_positives = sum(
    row["Actual"] == "Normal"
    and row["ONNX Prediction"] == "Defective"
    for row in results
)

false_negatives = sum(
    row["Actual"] == "Defective"
    and row["ONNX Prediction"] == "Normal"
    for row in results
)

# Save validation evidence
with open(RESULT_PATH, "w", newline="") as file:

    writer = csv.DictWriter(
        file,
        fieldnames=results[0].keys()
    )

    writer.writeheader()
    writer.writerows(results)

print("\nDEPLOYMENT VALIDATION SUMMARY")
print("-" * 45)

print("Total images:", total)
print(f"Prediction agreement: {agreement / total:.2%}")
print(f"Classification accuracy: {correct / total:.2%}")
print("Maximum score difference:", max_difference)
print("False positives:", false_positives)
print("False negatives:", false_negatives)

if agreement == total and max_difference <= TOLERANCE:
    print("Deployment validation: PASSED")
else:
    print("Deployment validation: REVIEW REQUIRED")

print("Results saved to:", RESULT_PATH)