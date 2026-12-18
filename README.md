# PCB Quality Inspection System

## Project Overview

A deep learning research prototype for classifying printed
circuit board (PCB) images as Normal or Defective.

The application uses a fine-tuned ResNet18 model trained
using the VisA dataset and deployed through ONNX Runtime
and Flask.

## Requirements

- Python 3.11
- Flask
- NumPy
- Pillow
- ONNX Runtime

## Installation

Open a terminal in the project directory.

Create a virtual environment:

```cmd
python -m venv venv
```

Install the required dependencies:

```cmd
venv\Scripts\python.exe -m pip install -r requirements.txt
```

## Running the Application

Start the Flask server:

```cmd
venv\Scripts\python.exe app.py
```

Open the following address in a web browser:

http://127.0.0.1:5000

## Application Features

- PCB image upload and preview
- Normal and defective classification
- Classification score visualisation
- Inspection history
- CSV export
- Invalid input handling

## Model Configuration

- Model: ResNet18
- Inference engine: ONNX Runtime
- Input size: 224 x 224 pixels
- Decision threshold: 0.3685874342918396
- Execution device: CPU

## Model Performance

- Internal test accuracy: 94.57%
- Internal test ROC-AUC: 0.9662
- Internal test F1-score: 0.7327
- Held-out PCB4 accuracy: 29.05%

## Deployment Validation

- Images tested: 16
- PyTorch and ONNX prediction agreement: 100%
- Sample classification accuracy: 81.25%
- Maximum numerical difference: 0.00000163
- False positives: 3
- False negatives: 0
- Single CPU prediction time: 82.43 milliseconds
- Invalid input test: Passed (HTTP 400)

The CPU measurement includes preprocessing and inference,
excluding model loading and image reading.

## Reproducing Deployment Validation

Keep the Flask server running and open a second terminal.

```cmd
venv\Scripts\python.exe validate_app.py
```

The results are saved to deployment_validation_results.csv.

## Limitations

The model demonstrates strong performance on familiar PCB
categories but limited generalisation to unfamiliar designs.

Classification scores are not calibrated probabilities.

This application is a research prototype and is not intended
to replace professional industrial quality inspection.

Human verification is required.

## Academic Project

MSc Data Science
University of Roehampton
Deep Learning Applications