# Smart Plant Care System (SPCS)

An IoT-based Smart Plant Care System built using **ESP32**, **Flask**, **React**, **PostgreSQL**, and **Machine Learning** to monitor plant conditions, manage devices, and provide intelligent plant care assistance.

---

## Overview

Smart Plant Care System (SPCS) is a full-stack IoT application designed to help users monitor and manage plant health remotely.

The system combines:

- **ESP32 hardware monitoring**
- **Real-time sensor data collection**
- **Full-stack web dashboard**
- **User authentication & device onboarding**
- **Weather integration**
- **Machine Learning prediction/recommendation support**

---

## Features

### User Management
- User registration & login
- JWT-based authentication
- Secure access control

### Device Management
- ESP32 device onboarding
- Device claiming system
- Device authentication

### Plant Management
- Add plants
- Edit plant information
- Create and organize gardens
- Plant dashboard interface

### Monitoring & Data
- Sensor data collection
- Environmental monitoring
- Device-specific data tracking

### Weather Integration
- OpenWeather API integration
- Weather-aware plant assistance

### Machine Learning
- Random Forest prediction model
- Intelligent recommendation / prediction logic

---

## Tech Stack

### Frontend
- React
- TypeScript
- Vite

### Backend
- Flask
- SQLAlchemy
- JWT Authentication

### Database
- PostgreSQL

### Hardware / IoT
- ESP32

### Machine Learning
- Scikit-learn
- Random Forest Model

---

## Project Structure

```txt
Smart_plant_care_system/
│
├── Frontend/
│   ├── src/
│   ├── package.json
│   └── vite.config.ts
│
├── backend/
│   ├── routes/
│   ├── utils/
│   ├── ml/
│   ├── app.py
│   └── requirements.txt
│
├── esp32/
│   └── Final_esp32_code/
│
└── README.md
```

---

## Installation & Setup

### Clone Repository

```bash
git clone https://github.com/Fahim-004/Smart-Plant-Care-System.git
cd Smart-Plant-Care-System
```

---

### Backend Setup

Navigate to backend:

```bash
cd backend
```

Create virtual environment:

```bash
python -m venv venv
```

Activate environment:

#### Windows

```bash
venv\Scripts\activate
```

#### macOS / Linux

```bash
source venv/bin/activate
```

Install dependencies:

```bash
pip install -r requirements.txt
```

Create environment configuration:

Copy:

```txt
.env.example
```

to:

```txt
.env
```

Run backend:

```bash
python app.py
```

---

### Frontend Setup

Navigate to frontend:

```bash
cd Frontend
```

Install dependencies:

```bash
npm install
```

Run frontend:

```bash
npm run dev
```

---

### ESP32 Setup

1. Open Arduino IDE
2. Navigate to:

```txt
esp32/Final_esp32_code/
```

3. Open:

```txt
Final_esp32_code.ino
```

4. Configure:
   - WiFi credentials
   - Backend API URL
   - Device configuration

5. Upload code to ESP32 board.

---

## Environment Variables

Example environment configuration:

```env
DATABASE_URL=your_database_url
JWT_SECRET_KEY=your_secret
CLAIM_TOKEN_SECRET=your_claim_secret
OPENWEATHER_API_KEY=your_api_key
```

---

## API Routes

Backend routes include:

- Authentication Routes
- Device Routes
- Plant Routes
- Weather Routes
- Admin Routes
- Data Routes

---

## Future Enhancements

- Image-based plant disease detection
- Advanced ML prediction models
- Mobile application support
- Real-time notifications
- Cloud deployment
- Analytics dashboard

---


## Contributors

Mohammed Fahim R

Dinesh Sharma B

Sreyasree R Joshi

Narasimha M K

---

## License

This project was developed for academic and learning purposes.
