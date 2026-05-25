import os
from typing import Any, Dict

import joblib
import numpy as np

# Label encodings for Plant Name (input)
PLANT_NAME_TO_ID = {
    "Aloe Vera": 0,
    "Areca Palm": 1,
    "Betel Leaf": 2,
    "Chinese Evergreen": 3,
    "Coleus": 4,
    "Curry Leaf": 5,
    "Ixora": 6,
    "Jasmine": 7,
    "Lemongrass": 8,
    "Money Plant": 9,
    "Peace Lily": 10,
    "Rubber Plant": 11,
    "Snake Plant": 12,
    "Spider Plant": 13,
    "Tulsi": 14,
}

# Output label mappings for decoding predictions
WATERING_NEEDS_LABELS = ["High", "Low", "Moderate", "Regular"]
SOIL_TYPE_LABELS = [
    "Fertile loam",
    "Light sandy loam",
    "Loamy compost mix",
    "Loamy organic mix",
    "Peat & perlite mix",
    "Porous soil mix",
    "Rich loam",
    "Rich loam with compost",
    "Sandy loam",
    "Sandy well-drained",
    "Sandy/cactus mix",
    "Slightly acidic loam",
    "Well-drained loamy",
]
SOIL_MOISTURE_REQ_LABELS = [
    "Allow topsoil to dry",
    "Consistently moist",
    "Dry between watering",
    "Keep moist",
    "Moist",
    "Slightly moist",
]
HUMIDITY_REQ_LABELS = ["High", "Low", "Moderate"]

_model = None


def _load_model():
    global _model
    if _model is None:
        model_path = os.path.join(os.path.dirname(__file__), "multi_output_rf_encoded.pkl")
        if not os.path.exists(model_path):
            raise FileNotFoundError(
                f"Model file not found at {model_path}. Please verify the path and filename."
            )
        _model = joblib.load(model_path)
    return _model


def _coerce_float(value: Any, field: str) -> float:
    try:
        return float(value)
    except (TypeError, ValueError):
        raise ValueError(f"Field '{field}' must be a number.")


def predict(plant_name: str, temperature: Any, soil_moisture: Any, humidity: Any) -> Dict[str, str]:
    if not isinstance(plant_name, str):
        raise ValueError("Field 'plant_name' must be a string.")
    plant_name = plant_name.strip()
    if plant_name not in PLANT_NAME_TO_ID:
        raise ValueError(
            "Unknown plant_name. Expected one of: " + ", ".join(PLANT_NAME_TO_ID.keys())
        )

    encoded_plant = PLANT_NAME_TO_ID[plant_name]
    temp_f = _coerce_float(temperature, "temperature")
    soil_m_f = _coerce_float(soil_moisture, "soil_moisture")
    humidity_f = _coerce_float(humidity, "humidity")

    X = np.array([[encoded_plant, temp_f, soil_m_f, humidity_f]], dtype=float)

    model = _load_model()
    y_pred = model.predict(X)  # shape: (1, 4)
    if y_pred.ndim != 2 or y_pred.shape[1] != 4:
        raise RuntimeError("Model returned unexpected prediction shape.")

    w_idx, s_idx, sm_idx, h_idx = [int(i) for i in y_pred[0]]

    try:
        result = {
            "Watering Needs": WATERING_NEEDS_LABELS[w_idx],
            "Soil Type": SOIL_TYPE_LABELS[s_idx],
            "Soil Moisture Requirement": SOIL_MOISTURE_REQ_LABELS[sm_idx],
            "Humidity Requirement": HUMIDITY_REQ_LABELS[h_idx],
        }
    except IndexError:
        raise RuntimeError("Prediction indices out of range for provided label mappings.")

    return result


