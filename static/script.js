// Dashboard elements

const imageInput = document.getElementById("imageInput");
const imagePreview = document.getElementById("imagePreview");
const uploadText = document.getElementById("uploadText");
const fileName = document.getElementById("fileName");

const inspectionForm = document.getElementById("inspectionForm");
const inspectButton = document.getElementById("inspectButton");
const predictionResult = document.getElementById("predictionResult");

const defectScore = document.getElementById("defectScore");
const normalScore = document.getElementById("normalScore");
const defectBar = document.getElementById("defectBar");
const normalBar = document.getElementById("normalBar");

const thresholdValue = document.getElementById("thresholdValue");
const decisionExplanation = document.getElementById("decisionExplanation");
const errorMessage = document.getElementById("errorMessage");

const historyBody = document.getElementById("historyBody");
const exportButton = document.getElementById("exportButton");
const systemStatus = document.getElementById("systemStatus");

const inspectionHistory = [];

let previewURL = null;

inspectButton.disabled = true;
exportButton.disabled = true;


// Check backend availability

async function checkSystemStatus() {

    try {

        const response = await fetch("/api/status");

        if (!response.ok) {
            throw new Error("Backend unavailable");
        }

        const data = await response.json();

        if (data.status !== "Running") {
            throw new Error("Model unavailable");
        }

        systemStatus.textContent = "System Online";
        systemStatus.className = "system-status online";

        thresholdValue.textContent =
            (data.threshold * 100).toFixed(2) + "%";

    } catch (error) {

        systemStatus.textContent = "System Offline";
        systemStatus.className = "system-status offline";

    }
}


// Reset previous prediction

function resetResults() {

    predictionResult.textContent = "Awaiting inspection";
    predictionResult.className = "prediction-result";

    defectScore.textContent = "--";
    normalScore.textContent = "--";

    defectBar.style.width = "0%";
    normalBar.style.width = "0%";

    decisionExplanation.textContent =
        "Upload an image to generate a prediction.";

    errorMessage.textContent = "";
}


// Display selected image

imageInput.addEventListener("change", function () {

    resetResults();

    if (previewURL) {
        URL.revokeObjectURL(previewURL);
        previewURL = null;
    }

    imagePreview.hidden = true;
    imagePreview.removeAttribute("src");
    uploadText.hidden = false;
    inspectButton.disabled = true;

    const file = imageInput.files[0];

    if (!file) {

        fileName.textContent = "No image selected";
        return;

    }

    const allowedTypes = ["image/jpeg", "image/png"];

    if (!allowedTypes.includes(file.type)) {

        errorMessage.textContent =
            "Please select a JPG or PNG image.";

        imageInput.value = "";
        fileName.textContent = "No valid image selected";
        return;

    }

    if (file.size > 10 * 1024 * 1024) {

        errorMessage.textContent =
            "Image must be smaller than 10 MB.";

        imageInput.value = "";
        fileName.textContent = "No valid image selected";
        return;

    }

    previewURL = URL.createObjectURL(file);

    imagePreview.src = previewURL;
    imagePreview.hidden = false;
    uploadText.hidden = true;

    fileName.textContent = file.name;

    inspectButton.disabled = false;

});


// Send image to Flask for prediction

inspectionForm.addEventListener("submit", async function (event) {

    event.preventDefault();

    const file = imageInput.files[0];

    if (!file) {
        errorMessage.textContent = "Please select an image.";
        return;
    }

    const formData = new FormData();

    formData.append("image", file);

    resetResults();

    inspectButton.disabled = true;
    imageInput.disabled = true;

    inspectButton.textContent = "Inspecting...";
    predictionResult.textContent = "Processing image...";

    try {

        const response = await fetch("/predict", {
            method: "POST",
            body: formData
        });

        if (response.status === 413) {
            throw new Error("Uploaded image is too large.");
        }

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.error || "Inspection failed.");
        }

        displayPrediction(result);

        addToHistory(file.name, result);

    } catch (error) {

        resetResults();

        predictionResult.textContent = "Inspection failed";

        errorMessage.textContent =
            error.message || "Unable to complete inspection.";

    } finally {

        inspectButton.disabled = false;
        imageInput.disabled = false;

        inspectButton.textContent = "Inspect PCB";

    }

});


// Display model prediction and scores

function displayPrediction(result) {

    const defectPercentage = result.defect_score * 100;
    const normalPercentage = result.normal_score * 100;
    const thresholdPercentage = result.threshold * 100;

    predictionResult.textContent = result.prediction;

    predictionResult.className =
        "prediction-result " + result.prediction.toLowerCase();

    defectScore.textContent =
        defectPercentage.toFixed(2) + "%";

    normalScore.textContent =
        normalPercentage.toFixed(2) + "%";

    thresholdValue.textContent =
        thresholdPercentage.toFixed(2) + "%";

    defectBar.style.width = defectPercentage + "%";
    normalBar.style.width = normalPercentage + "%";

    if (result.prediction === "Defective") {

        decisionExplanation.textContent =
            "The defect score meets or exceeds the decision threshold. Human inspection is recommended.";

    } else {

        decisionExplanation.textContent =
            "The defect score is below the decision threshold. The model predicts a normal PCB.";

    }

}


// Record inspection history

function addToHistory(filename, result) {

    const record = {

        filename: filename,
        prediction: result.prediction,
        defectScore: (result.defect_score * 100).toFixed(2),
        time: new Date().toISOString()

    };

    inspectionHistory.unshift(record);

    renderHistory();

    exportButton.disabled = false;

}


// Update inspection history table

function renderHistory() {

    historyBody.replaceChildren();

    inspectionHistory.forEach(function (record) {

        const row = document.createElement("tr");

        const values = [
            record.filename,
            record.prediction,
            record.defectScore + "%",
            new Date(record.time).toLocaleString()
        ];

        values.forEach(function (value, index) {

            const cell = document.createElement("td");

            cell.textContent = value;

            if (index === 1) {
                cell.className =
                    record.prediction.toLowerCase();
            }

            row.appendChild(cell);

        });

        historyBody.appendChild(row);

    });

}


// Safely format CSV values

function escapeCSV(value) {

    let text = String(value);

    if (/^\s*[=+\-@]/.test(text)) {
        text = "'" + text;
    }

    return '"' + text.replace(/"/g, '""') + '"';

}


// Export inspection history

exportButton.addEventListener("click", function () {

    if (inspectionHistory.length === 0) {
        return;
    }

    const rows = [
        ["Filename", "Prediction", "Defect Score (%)", "Inspection Time (UTC)"]
    ];

    inspectionHistory.forEach(function (record) {

        rows.push([
            record.filename,
            record.prediction,
            record.defectScore,
            record.time
        ]);

    });

    const csvContent = rows
        .map(row => row.map(escapeCSV).join(","))
        .join("\r\n");

    const blob = new Blob(
        [csvContent],
        { type: "text/csv;charset=utf-8;" }
    );

    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");

    link.href = url;
    link.download = "pcb_inspection_history.csv";

    document.body.appendChild(link);

    link.click();
    link.remove();

    setTimeout(() => URL.revokeObjectURL(url), 1000);

});


// Initialise dashboard

checkSystemStatus();