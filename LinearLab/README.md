# LinearLab — Linear Algebra Solver & Visual Learning Platform

A polished starter MVP with a React + Vite frontend and a FastAPI mathematical backend.

## Included
- Matrix operations: addition, subtraction, multiplication, determinant, inverse, rank, RREF, eigenvalues/eigenvectors
- Step-oriented explanations for core matrix operations
- Interactive 2D vector playground (Plotly)
- Linear transformation playground (rotation, scaling, reflection, shear)
- Learning cards and practice quiz
- Responsive dashboard UI

## Requirements
- Node.js 18+
- Python 3.10+

## Run locally

### 1. Start the backend
```bash
cd backend
python -m venv .venv
# Windows PowerShell:
.venv\Scripts\Activate.ps1
# macOS/Linux:
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload
```
Backend: http://127.0.0.1:8000  
API docs: http://127.0.0.1:8000/docs

### 2. Start the frontend (new terminal)
```bash
cd frontend
npm install
npm run dev
```
Frontend: http://localhost:5173

The frontend uses the local backend by default. You can override it by creating `frontend/.env`:
```env
VITE_API_URL=http://127.0.0.1:8000
```

## Notes
- Calculations are performed by SymPy/NumPy on the backend; the browser does not guess mathematical results.
- This is an MVP starter, not a production deployment. Add authentication, database persistence, rate limiting, monitoring, and more extensive numerical edge-case tests before public launch.
- Eigenvalues may be complex. The UI displays values returned by SymPy.
