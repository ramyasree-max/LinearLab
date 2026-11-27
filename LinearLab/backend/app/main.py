
from __future__ import annotations

from typing import List, Optional
from pathlib import Path
import math
import numpy as np
import sympy as sp

from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field, ConfigDict

app = FastAPI(
    title="LinearLab API",
    version="2.1.0",
    description="Calculation engine for the LinearLab interactive learning platform.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class MatrixRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    matrix_a: List[List[float]]
    matrix_b: Optional[List[List[float]]] = None
    operation: str = Field(min_length=1, max_length=30)
    power: int = Field(default=2, ge=0, le=10)


class VectorRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    vector_a: List[float]
    vector_b: Optional[List[float]] = None
    operation: str = Field(default="add", min_length=1, max_length=30)
    scalar: float = 2.0


class TransformRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    matrix: List[List[float]]
    vector: List[float]


def fail(message: str, status: int = 400):
    raise HTTPException(status_code=status, detail=message)


def as_matrix(values: List[List[float]]) -> sp.Matrix:
    if not values or not values[0]:
        fail("Enter a non-empty matrix.")

    if len(values) > 8 or len(values[0]) > 8:
        fail("LinearLab currently supports up to 8 rows and 8 columns.")

    if any(len(row) != len(values[0]) for row in values):
        fail("Every matrix row must contain the same number of values.")

    if any(not math.isfinite(float(x)) for row in values for x in row):
        fail("Matrix entries must be finite numbers.")

    return sp.Matrix(values)


def clean(value):
    if isinstance(value, sp.MatrixBase):
        return [
            [str(sp.simplify(value[i, j])) for j in range(value.cols)]
            for i in range(value.rows)
        ]

    if isinstance(value, dict):
        return {str(clean(k)): clean(v) for k, v in value.items()}

    if isinstance(value, (list, tuple)):
        return [clean(v) for v in value]

    if isinstance(value, (sp.Integer, sp.Float, sp.Rational, sp.Expr)):
        return str(sp.simplify(value))

    if isinstance(value, (np.integer, np.floating)):
        return float(value)

    return value


def require_square(a: sp.Matrix, operation: str):
    if a.rows != a.cols:
        fail(
            f"{operation} is defined only for square matrices. "
            f"Your matrix is {a.rows}×{a.cols}."
        )


def matrix_snapshot(matrix: sp.Matrix):
    return clean(matrix)


def row_operation_history(matrix: sp.Matrix):
    """
    Perform Gauss-Jordan elimination and record every elementary
    row operation with the resulting matrix.
    """
    work = sp.Matrix(matrix)
    rows, cols = work.shape
    history = []

    def save(description, operation):
        history.append({
            "description": description,
            "operation": operation,
            "matrix": matrix_snapshot(work),
        })

    save("Start with the augmented matrix.", "Start")

    pivot_row = 0
    pivot_columns = []

    for col in range(cols):
        if pivot_row >= rows:
            break

        selected = None

        for r in range(pivot_row, rows):
            if work[r, col] != 0:
                selected = r
                break

        if selected is None:
            continue

        if selected != pivot_row:
            work.row_swap(selected, pivot_row)

            save(
                f"Swap R{selected + 1} and R{pivot_row + 1}.",
                f"R{selected + 1} ↔ R{pivot_row + 1}",
            )

        pivot = sp.simplify(work[pivot_row, col])

        if pivot != 1:
            work.row_op(
                pivot_row,
                lambda value, j: sp.simplify(value / pivot),
            )

            save(
                f"Divide R{pivot_row + 1} by {pivot} to make the pivot 1.",
                f"R{pivot_row + 1} → R{pivot_row + 1} / ({pivot})",
            )

        for r in range(rows):
            if r == pivot_row:
                continue

            factor = sp.simplify(work[r, col])

            if factor == 0:
                continue

            work.row_op(
                r,
                lambda value, j: sp.simplify(
                    value - factor * work[pivot_row, j]
                ),
            )

            save(
                f"Replace R{r + 1} with R{r + 1} - ({factor})R{pivot_row + 1}.",
                f"R{r + 1} → R{r + 1} - ({factor})R{pivot_row + 1}",
            )

        pivot_columns.append(col)
        pivot_row += 1

    save("The matrix is now in reduced row-echelon form.", "Complete")

    return work, pivot_columns, history


# Frontend production build location
FRONTEND_DIST = Path(__file__).resolve().parents[2] / "frontend" / "dist"
FRONTEND_INDEX = FRONTEND_DIST / "index.html"


@app.get("/")
def root():
    if FRONTEND_INDEX.is_file():
        return FileResponse(FRONTEND_INDEX)

    return {
        "name": "LinearLab API",
        "version": "2.1.0",
        "status": "running",
        "frontend": "Build frontend with: npm run build --prefix frontend",
    }


@app.get("/api/health")
def health():
    return {"status": "ok"}


@app.post("/api/matrix/solve")
def solve_matrix(req: MatrixRequest):
    try:
        a = as_matrix(req.matrix_a)
        op = req.operation.strip().lower()
        b = as_matrix(req.matrix_b) if req.matrix_b is not None else None

        steps = []
        metadata = {"input_shape": [a.rows, a.cols]}
        row_steps = []

        if op in {"add", "subtract", "multiply"}:
            if b is None:
                fail("This operation needs Matrix B.")

            if op in {"add", "subtract"}:
                if a.shape != b.shape:
                    fail(
                        f"{op.title()} requires matrices with the same dimensions. "
                        f"A is {a.rows}×{a.cols}; B is {b.rows}×{b.cols}."
                    )

                result = a + b if op == "add" else a - b

                steps = [
                    "Match entries that occupy the same row and column.",
                    ("Add" if op == "add" else "Subtract")
                    + " the matching entries.",
                    f"The result has {result.rows} rows and {result.cols} columns.",
                ]

            else:
                if a.cols != b.rows:
                    fail(
                        f"Multiplication is not possible: columns of A "
                        f"({a.cols}) must equal rows of B ({b.rows})."
                    )

                result = a * b

                steps = [
                    f"A is {a.rows}×{a.cols} and B is {b.rows}×{b.cols}.",
                    "Multiply each row of A by each column of B.",
                    "Add the products to get each entry of the result.",
                ]

            metadata["result_shape"] = [result.rows, result.cols]

        elif op == "determinant":
            require_square(a, "Determinant")
            result = sp.factor(a.det())

            steps = [
                "Confirm that A is square.",
                "Calculate the determinant using elimination or cofactor expansion.",
                f"det(A) = {result}.",
            ]

        elif op == "inverse":
            require_square(a, "Inverse")
            determinant = sp.factor(a.det())

            if determinant == 0:
                fail(
                    "This matrix is singular (determinant = 0), "
                    "so its inverse does not exist."
                )

            identity = sp.eye(a.rows)
            augmented = a.row_join(identity)

            reduced, _, row_steps = row_operation_history(augmented)
            result = reduced[:, a.cols:]

            steps = [
                "Check that A is square.",
                f"Calculate det(A) = {determinant}.",
                "The determinant is non-zero, so the inverse exists.",
                "Join A with the identity matrix to form [A | I].",
                "Apply Gauss-Jordan row operations until the left side becomes I.",
                "The right side is A⁻¹.",
            ]

            metadata["determinant"] = str(determinant)
            metadata["row_operation_steps"] = row_steps

        elif op == "rank":
            result = sp.Integer(a.rank())

            steps = [
                "Reduce A to row-echelon form.",
                "Count the pivot positions (equivalently, the non-zero rows).",
                f"rank(A) = {result}.",
            ]

        elif op == "rref":
            result, pivots, row_steps = row_operation_history(a)

            steps = [
                "Use elementary row operations to reach reduced row-echelon form.",
                f"Pivot columns (1-based): {[p + 1 for p in pivots]}.",
                f"There are {len(pivots)} pivot columns.",
            ]

            metadata["pivot_columns"] = [p + 1 for p in pivots]
            metadata["row_operation_steps"] = row_steps

        elif op == "eigen":
            require_square(a, "Eigenvalues")
            eigen = a.eigenvals()
            result = {str(k): int(v) for k, v in eigen.items()}

            steps = [
                "Form the characteristic equation det(A − λI) = 0.",
                "Solve the characteristic equation for λ.",
                "The output lists each eigenvalue and its algebraic multiplicity.",
            ]

        elif op == "trace":
            require_square(a, "Trace")
            result = sp.trace(a)
            diagonal = [a[i, i] for i in range(a.rows)]

            steps = [
                f"Read the main diagonal: {diagonal}.",
                "Add the diagonal entries.",
                f"tr(A) = {result}.",
            ]

        elif op == "transpose":
            result = a.T

            steps = [
                "Turn every row of A into a column.",
                f"The {a.rows}×{a.cols} matrix becomes {result.rows}×{result.cols}.",
            ]

        elif op == "power":
            require_square(a, "Matrix powers")
            result = a ** req.power

            steps = [
                f"Multiply A by itself {req.power} times."
                if req.power > 1
                else ("A⁰ is the identity matrix." if req.power == 0 else "A¹ = A."),
                f"Computed A^{req.power}.",
            ]

        elif op == "nullspace":
            basis = a.nullspace()
            result = [list(v) for v in basis]

            steps = [
                "Solve the homogeneous system A x = 0.",
                "Find the free-variable directions that satisfy every row.",
                f"The null space has dimension {len(basis)} (nullity).",
            ]

            metadata["nullity"] = len(basis)

        elif op == "columnspace":
            basis = a.columnspace()
            result = [list(v) for v in basis]

            steps = [
                "Find the pivot columns using row reduction.",
                "Take those corresponding columns from the original matrix A.",
                f"The column space has dimension {len(basis)}.",
            ]

            metadata["dimension"] = len(basis)

        elif op == "lu":
            lower, upper, permutation = a.LUdecomposition()

            result = {
                "L": lower,
                "U": upper,
                "row_swaps": permutation,
            }

            steps = [
                "Factor A into lower-triangular L and upper-triangular U matrices.",
                "If row swaps are needed, they are listed separately.",
                "Check the factorization using the permutation information and L × U.",
            ]

        elif op == "svd":
            numeric = np.array(a.tolist(), dtype=float)

            u, singular_values, vt = np.linalg.svd(
                numeric,
                full_matrices=False,
            )

            result = {
                "U": np.round(u, 8).tolist(),
                "singular_values": np.round(singular_values, 8).tolist(),
                "V_transpose": np.round(vt, 8).tolist(),
            }

            steps = [
                "Compute the singular value decomposition A = UΣVᵀ.",
                "U and V contain orthonormal directions.",
                "The singular values in Σ describe how strongly those directions are scaled.",
            ]

        else:
            fail(
                "Unknown matrix operation. Choose a supported operation "
                "from the Matrix Solver."
            )

        response = {
            "operation": op,
            "result": clean(result),
            "steps": steps,
            "metadata": metadata,
        }

        return response

    except HTTPException:
        raise

    except Exception as exc:
        raise HTTPException(
            status_code=400,
            detail=f"Could not solve this matrix: {str(exc)}",
        )


@app.post("/api/vector/solve")
def solve_vector(req: VectorRequest):
    try:
        a = np.asarray(req.vector_a, dtype=float)

        if a.ndim != 1 or a.size not in (2, 3):
            fail("A vector must have either 2 components (2D) or 3 components (3D).")

        if not np.all(np.isfinite(a)):
            fail("Vector A must contain finite numbers.")

        op = req.operation.strip().lower()
        b = None

        if req.vector_b is not None:
            b = np.asarray(req.vector_b, dtype=float)

            if b.shape != a.shape:
                fail("Vectors A and B must have the same number of components.")

            if not np.all(np.isfinite(b)):
                fail("Vector B must contain finite numbers.")

        explanation = ""
        steps = []
        metadata = {"dimension": int(a.size)}

        if op == "scale":
            result = (req.scalar * a).tolist()
            explanation = f"Multiply every component of a by {req.scalar}."

            steps = [
                f"Multiply each component by k = {req.scalar}.",
                f"Result = {result}.",
            ]

        elif op == "magnitude":
            result = float(np.linalg.norm(a))
            explanation = "Square the components, add them, then take the square root."

            steps = [
                f"Square the components: {(a * a).tolist()}.",
                f"Add them and take the square root: |a| = {result:.8g}.",
            ]

        elif op == "unit":
            norm = float(np.linalg.norm(a))

            if np.isclose(norm, 0):
                fail("The zero vector has no unit vector.")

            result = (a / norm).tolist()
            explanation = "Divide every component of a by its magnitude."

            steps = [
                f"Find |a| = {norm:.8g}.",
                "Divide each component by that magnitude.",
            ]

        else:
            if b is None:
                fail("This operation needs Vector B.")

            if op == "add":
                result = (a + b).tolist()
                explanation = "Add matching components of a and b."

                steps = [
                    f"a = {a.tolist()} and b = {b.tolist()}.",
                    f"Add component by component: {result}.",
                ]

            elif op == "subtract":
                result = (a - b).tolist()
                explanation = "Subtract each component of b from the matching component of a."

                steps = [
                    "Subtract matching components.",
                    f"a − b = {result}.",
                ]

            elif op == "dot":
                products = (a * b).tolist()
                result = float(np.dot(a, b))
                explanation = "Multiply matching components and add the products."

                steps = [
                    f"Component products = {products}.",
                    f"Add the products: a · b = {result:.8g}.",
                ]

            elif op == "cross":
                if a.size != 3:
                    fail("Cross product is available only for 3D vectors.")

                result = np.cross(a, b).tolist()
                explanation = "Use the determinant formula to find a vector perpendicular to both a and b."

                steps = [
                    "Set up the 3D cross-product determinant.",
                    f"a × b = {result}.",
                ]

            elif op == "angle":
                denom = float(np.linalg.norm(a) * np.linalg.norm(b))

                if np.isclose(denom, 0):
                    fail("The angle is undefined if either vector is the zero vector.")

                cosine = float(np.clip(np.dot(a, b) / denom, -1, 1))
                result = float(np.degrees(np.arccos(cosine)))
                explanation = "Use cos(θ) = (a · b) / (|a||b|), then convert the angle to degrees."

                steps = [
                    f"Calculate a · b = {float(np.dot(a, b)):.8g}.",
                    f"Calculate |a||b| = {denom:.8g}.",
                    f"θ = cos⁻¹({cosine:.8g}) = {result:.8g}°.",
                ]

            elif op == "projection":
                denom = float(np.dot(b, b))

                if np.isclose(denom, 0):
                    fail("Cannot project onto the zero vector.")

                coefficient = float(np.dot(a, b) / denom)
                result = (coefficient * b).tolist()
                explanation = "Projection of a onto b is ((a · b) / (b · b))b."

                steps = [
                    f"Calculate a · b = {float(np.dot(a, b)):.8g}.",
                    f"Calculate b · b = {denom:.8g}.",
                    f"Multiply b by {coefficient:.8g}.",
                ]

            else:
                fail("Unknown vector operation. Choose a supported Vector Studio operation.")

        return {
            "operation": op,
            "result": clean(result),
            "explanation": explanation,
            "steps": steps,
            "metadata": metadata,
        }

    except HTTPException:
        raise

    except Exception as exc:
        raise HTTPException(
            status_code=400,
            detail=f"Could not solve this vector: {str(exc)}",
        )


@app.post("/api/transform")
def transform(req: TransformRequest):
    try:
        matrix = np.asarray(req.matrix, dtype=float)
        vector = np.asarray(req.vector, dtype=float)

        if matrix.ndim != 2 or matrix.shape[0] != matrix.shape[1]:
            fail("A transformation matrix must be square.")

        if matrix.shape[0] not in (2, 3) or vector.shape != (matrix.shape[1],):
            fail("Use a 2×2 matrix with a 2D vector, or a 3×3 matrix with a 3D vector.")

        if not np.all(np.isfinite(matrix)) or not np.all(np.isfinite(vector)):
            fail("Transformation values must be finite numbers.")

        output = matrix @ vector

        return {
            "result": output.tolist(),
            "matrix": matrix.tolist(),
            "vector": vector.tolist(),
            "determinant": float(np.linalg.det(matrix)),
            "rank": int(np.linalg.matrix_rank(matrix)),
            "dimension": int(matrix.shape[0]),
        }

    except HTTPException:
        raise

    except Exception as exc:
        raise HTTPException(
            status_code=400,
            detail=f"Could not apply this transformation: {str(exc)}",
        )


# Serve Vite assets and React client-side routes from the same service.
# This catch-all route must remain after all API routes.
@app.get("/{full_path:path}", include_in_schema=False)
def serve_frontend(full_path: str):

    if full_path == "api" or full_path.startswith("api/"):
        raise HTTPException(status_code=404, detail="API endpoint not found.")

    if full_path in {"docs", "redoc", "openapi.json"}:
        raise HTTPException(status_code=404, detail="Page not found.")

    if not FRONTEND_INDEX.is_file():
        raise HTTPException(
            status_code=404,
            detail="Frontend build not found. Build the frontend before deployment.",
        )

    dist_root = FRONTEND_DIST.resolve()
    requested_file = (FRONTEND_DIST / full_path).resolve()

    # Prevent requests from accessing files outside the frontend build directory.
    if dist_root not in requested_file.parents and requested_file != dist_root:
        raise HTTPException(status_code=404, detail="File not found.")

    if requested_file.is_file():
        return FileResponse(requested_file)

    # Send unknown frontend routes to React.
    return FileResponse(FRONTEND_INDEX)
