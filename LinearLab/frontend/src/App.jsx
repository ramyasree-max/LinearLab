import React, { useEffect, useMemo, useState } from 'react';
import Plot from 'react-plotly.js';
import {
  Activity, ArrowDownRight, ArrowUpRight, Atom, BookOpen, Calculator,
  CheckCircle2, ChevronRight, CircleHelp, Compass, GraduationCap, Grid2X2,
  Layers3, Menu, MoveUpRight, Play, Plus, RotateCcw, Sparkles, Target,
  TrendingUp, X, Zap
} from 'lucide-react';
import { solveMatrix, solveVector, transformVector, API_URL } from './api';

const nav = [
  { id: 'overview', label: 'Overview', icon: Grid2X2, group: 'Workspace' },
  { id: 'solver', label: 'Matrix solver', icon: Calculator, group: 'Workspace' },
  { id: 'vectors', label: 'Vector lab', icon: Activity, group: 'Explore' },
  { id: 'transform', label: 'Transform lab', icon: Layers3, group: 'Explore' },
  { id: 'learn', label: 'Learn & practice', icon: BookOpen, group: 'Learning' },
];

const topics = [
  { title: 'Vectors & spaces', level: 'Beginner', time: '12 min', progress: 72, color: 'violet', desc: 'Understand vectors, span, basis and dimension.' },
  { title: 'Matrices & operations', level: 'Beginner', time: '18 min', progress: 35, color: 'blue', desc: 'Explore matrix arithmetic and matrix properties.' },
  { title: 'Linear transformations', level: 'Intermediate', time: '16 min', progress: 0, color: 'mint', desc: 'See how matrices move and reshape space.' },
  { title: 'Eigenvalues & eigenvectors', level: 'Advanced', time: '22 min', progress: 0, color: 'orange', desc: 'Find directions that remain unchanged by a transformation.' },
];

function MatrixGrid({ value, onChange, label }) {
  const update = (r, c, v) =>
    onChange(value.map((row, ri) =>
      row.map((cell, ci) => ri === r && ci === c ? v : cell)
    ));

  return (
    <div className="matrix-wrap">
      <span className="matrix-label">{label}</span>
      <div className="matrix-bracket">
        {value.map((row, r) => (
          <div className="matrix-row" key={r}>
            {row.map((cell, c) => (
              <input
                aria-label={`${label} row ${r + 1} column ${c + 1}`}
                key={`${r}-${c}`}
                value={cell}
                onChange={e => update(r, c, e.target.value)}
                inputMode="decimal"
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

function resizeMatrix(matrix, rows, cols) {
  return Array.from({ length: rows }, (_, r) =>
    Array.from({ length: cols }, (_, c) => matrix[r]?.[c] ?? '0')
  );
}

function MatrixSizeControls({ label, value, onChange }) {
  return (
    <div className="matrix-size-controls">
      <b>{label} size</b>
      <label>
        Rows
        <select
          value={value.length}
          onChange={e => onChange(resizeMatrix(value, Number(e.target.value), value[0].length))}
        >
          {[1, 2, 3, 4, 5].map(n => <option key={n} value={n}>{n}</option>)}
        </select>
      </label>
      <label>
        Columns
        <select
          value={value[0].length}
          onChange={e => onChange(resizeMatrix(value, value.length, Number(e.target.value)))}
        >
          {[1, 2, 3, 4, 5].map(n => <option key={n} value={n}>{n}</option>)}
        </select>
      </label>
    </div>
  );
}

function ResultMatrix({ data }) {
  if (!Array.isArray(data) && data && typeof data === 'object') {
    return (
      <div className="result-object">
        {Object.entries(data).map(([key, value]) => (
          <div key={key}>
            <b>{key}</b>
            <span>{String(value)}</span>
          </div>
        ))}
      </div>
    );
  }

  if (!Array.isArray(data)) {
    return <strong className="scalar-result">{String(data)}</strong>;
  }

  if (data.length && !Array.isArray(data[0])) {
    return (
      <div className="result-vector">
        {data.map((v, i) => <span key={i}>{String(v)}</span>)}
      </div>
    );
  }

  return (
    <div className="result-matrix">
      {data.map((row, i) => (
        <div key={i}>
          {row.map((v, j) => <span key={j}>{String(v)}</span>)}
        </div>
      ))}
    </div>
  );
}

/* Displays the actual intermediate matrices returned by the backend. */
function RowOperationSteps({ steps }) {
  const [currentStep, setCurrentStep] = useState(0);

  useEffect(() => {
    setCurrentStep(0);
  }, [steps]);

  if (!Array.isArray(steps) || steps.length === 0) {
    return <p>No row-operation steps were returned.</p>;
  }

  const activeStep = steps[currentStep] || {};

  return (
    <div className="row-operation-viewer">
      <div className="row-operation-navigation">
        <span>
          Step {currentStep + 1} of {steps.length}
        </span>
        <div>
          <button
            className="subtle-btn"
            disabled={currentStep === 0}
            onClick={() => setCurrentStep(s => Math.max(0, s - 1))}
          >
            Previous
          </button>
          <button
            className="subtle-btn"
            disabled={currentStep === steps.length - 1}
            onClick={() => setCurrentStep(s => Math.min(steps.length - 1, s + 1))}
          >
            Next
          </button>
        </div>
      </div>

      <div className="row-operation-step">
        <div className="row-operation-description">
          {activeStep.description || activeStep.operation || activeStep.label || `Step ${currentStep + 1}`}
        </div>

        {activeStep.matrix && (
          <div className="answer-box">
            <ResultMatrix data={activeStep.matrix} />
          </div>
        )}
      </div>

      <div className="row-operation-progress">
        {steps.map((_, index) => (
          <button
            key={index}
            className={index === currentStep ? 'active' : ''}
            aria-label={`Go to step ${index + 1}`}
            onClick={() => setCurrentStep(index)}
          />
        ))}
      </div>
    </div>
  );
}

function Stat({ icon: Icon, label, value, note, tint }) {
  return (
    <div className="stat-card">
      <div className={`stat-icon ${tint}`}><Icon size={18} /></div>
      <div className="stat-label">{label}</div>
      <div className="stat-value">{value}</div>
      <div className="stat-note">{note}</div>
    </div>
  );
}

function VectorCanvas({
  vectorA, vectorB, setVectorA, setVectorB,
  showComponents, showGrid, resultVector, resultLabel, showResult
}) {
  const size = 48;
  const ox = 400;
  const oy = 300;
  const [dragging, setDragging] = useState(null);

  const point = v => [ox + v[0] * size, oy - v[1] * size];

  const move = event => {
    if (!dragging) return;

    const svg = event.currentTarget;
    const rect = svg.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * 800;
    const y = ((event.clientY - rect.top) / rect.height) * 600;

    const next = [
      Math.max(-6, Math.min(6, Math.round(((x - ox) / size) * 2) / 2)),
      Math.max(-6, Math.min(6, Math.round(((oy - y) / size) * 2) / 2))
    ];

    (dragging === 'a' ? setVectorA : setVectorB)(next);
  };

  const a = point(vectorA);
  const b = point(vectorB);
  const result = point(
    resultVector || [vectorA[0] + vectorB[0], vectorA[1] + vectorB[1]]
  );

  const grid = [];

  for (let i = -7; i <= 7; i++) {
    const x = ox + i * size;
    const y = oy + i * size;

    grid.push(
      <line key={`v${i}`} x1={x} y1="0" x2={x} y2="600" className="vector-grid-line" />
    );
    grid.push(
      <line key={`h${i}`} x1="0" y1={y} x2="800" y2={y} className="vector-grid-line" />
    );
  }

  return (
    <svg
      className="vector-canvas"
      viewBox="0 0 800 600"
      role="img"
      aria-label="Interactive vector coordinate plane"
      onPointerMove={move}
      onPointerUp={() => setDragging(null)}
      onPointerLeave={() => setDragging(null)}
    >
      <defs>
        <marker id="arrowA" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
          <path d="M0,0 L0,6 L7,3 z" fill="#1769e8" />
        </marker>
        <marker id="arrowB" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
          <path d="M0,0 L0,6 L7,3 z" fill="#22a88a" />
        </marker>
        <marker id="arrowSum" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
          <path d="M0,0 L0,6 L7,3 z" fill="#e28a27" />
        </marker>
      </defs>

      {showGrid && grid}

      <line x1="0" y1={oy} x2="800" y2={oy} className="vector-axis" />
      <line x1={ox} y1="0" x2={ox} y2="600" className="vector-axis" />

      <text x="780" y={oy - 12} className="vector-axis-label">x</text>
      <text x={ox + 12} y="22" className="vector-axis-label">y</text>

      {Array.from({ length: 13 }, (_, i) => i - 6)
        .filter(v => v !== 0)
        .map(v => (
          <g key={v}>
            <text x={ox + v * size} y={oy + 20} className="vector-tick">{v}</text>
            <text x={ox - 18} y={oy - v * size + 4} className="vector-tick">{v}</text>
          </g>
        ))}

      {showComponents && (
        <g className="vector-components">
          <line x1={a[0]} y1={a[1]} x2={a[0]} y2={oy} />
          <line x1={a[0]} y1={oy} x2={ox} y2={oy} />
          <line x1={b[0]} y1={b[1]} x2={b[0]} y2={oy} />
          <line x1={b[0]} y1={oy} x2={ox} y2={oy} />
        </g>
      )}

      {showResult && (
        <line
          x1={ox}
          y1={oy}
          x2={result[0]}
          y2={result[1]}
          stroke="#e28a27"
          strokeWidth="4"
          markerEnd="url(#arrowSum)"
          className="vector-result-line"
        />
      )}

      <line
        x1={ox} y1={oy} x2={a[0]} y2={a[1]}
        stroke="#1769e8" strokeWidth="5" markerEnd="url(#arrowA)"
      />
      <line
        x1={ox} y1={oy} x2={b[0]} y2={b[1]}
        stroke="#22a88a" strokeWidth="5" markerEnd="url(#arrowB)"
      />

      <circle
        cx={a[0]} cy={a[1]} r="10"
        className="vector-handle handle-a"
        onPointerDown={e => {
          e.currentTarget.setPointerCapture(e.pointerId);
          setDragging('a');
        }}
      />

      <circle
        cx={b[0]} cy={b[1]} r="10"
        className="vector-handle handle-b"
        onPointerDown={e => {
          e.currentTarget.setPointerCapture(e.pointerId);
          setDragging('b');
        }}
      />

      <text x={a[0] + 13} y={a[1] - 13} className="vector-name">a</text>
      <text x={b[0] + 13} y={b[1] - 13} className="vector-name">b</text>

      {showResult && (
        <text x={result[0] + 13} y={result[1] - 12} className="vector-name sum-name">
          {resultLabel}
        </text>
      )}

      <circle cx={ox} cy={oy} r="5" className="vector-origin" />
    </svg>
  );
}

export default function App() {
  const [active, setActive] = useState('overview');
  const [mobileOpen, setMobileOpen] = useState(false);

  const [matrixA, setMatrixA] = useState([['2', '1'], ['1', '2']]);
  const [matrixB, setMatrixB] = useState([['1', '0'], ['0', '1']]);
  const [operation, setOperation] = useState('determinant');
  const [matrixPower, setMatrixPower] = useState(2);
  const [matrixResult, setMatrixResult] = useState(null);
  const [matrixLoading, setMatrixLoading] = useState(false);
  const [matrixError, setMatrixError] = useState('');

  const [vectorDimension, setVectorDimension] = useState(2);
  const [vectorA, setVectorA] = useState([2, 1]);
  const [vectorB, setVectorB] = useState([1, 2]);
  const [vectorResult, setVectorResult] = useState(null);
  const [vectorOperation, setVectorOperation] = useState('add');
  const [vectorScalar, setVectorScalar] = useState(2);
  const [vectorError, setVectorError] = useState('');

  const [transform, setTransform] = useState('rotate');
  const [angle, setAngle] = useState(30);
  const [scaleX, setScaleX] = useState(1.5);
  const [scaleY, setScaleY] = useState(0.8);
  const [customMatrix, setCustomMatrix] = useState([[1, 0], [0, 1]]);

  const [quizChoice, setQuizChoice] = useState('');
  const [quizSubmitted, setQuizSubmitted] = useState(false);
  const [toast, setToast] = useState('');

  const [completedTopics, setCompletedTopics] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('linearlab_completed_topics') || '[]');
    } catch {
      return [];
    }
  });

  const [practiceIndex, setPracticeIndex] = useState(0);
  const [practiceChoice, setPracticeChoice] = useState('');
  const [practiceChecked, setPracticeChecked] = useState(false);

  const practiceQuestions = [
    {
      topic: 'Vectors',
      question: 'What is the magnitude of (3, 4)?',
      options: ['5', '7', '12', '25'],
      answer: '5',
      hint: 'Use √(3² + 4²).',
      explain: '√(9 + 16) = √25 = 5.'
    },
    {
      topic: 'Matrices',
      question: 'What is the trace of [[2, 1], [0, 3]]?',
      options: ['2', '3', '5', '6'],
      answer: '5',
      hint: 'Add the main diagonal entries.',
      explain: 'The diagonal entries are 2 and 3, so trace = 2 + 3 = 5.'
    },
    {
      topic: 'Transformations',
      question: 'What does a determinant of 0 tell us about a square matrix?',
      options: ['It preserves area', 'It is invertible', 'It is singular', 'It is an identity matrix'],
      answer: 'It is singular',
      hint: 'A zero determinant means no inverse exists.',
      explain: 'A square matrix with determinant 0 is singular and collapses at least one dimension.'
    },
    {
      topic: 'Eigenvalues',
      question: 'If Av = 4v for a non-zero vector v, what is the eigenvalue?',
      options: ['0', '1', '4', 'v'],
      answer: '4',
      hint: 'Compare Av = λv.',
      explain: 'The scalar multiplying v is the eigenvalue λ = 4.'
    }
  ];

  useEffect(() => {
    localStorage.setItem('linearlab_completed_topics', JSON.stringify(completedTopics));
  }, [completedTopics]);

  const notify = message => {
    setToast(message);
    window.setTimeout(() => setToast(''), 2600);
  };

  const plotLayout = {
    autosize: true,
    margin: { l: 28, r: 12, t: 12, b: 28 },
    paper_bgcolor: 'rgba(0,0,0,0)',
    plot_bgcolor: 'rgba(0,0,0,0)',
    xaxis: { range: [-5, 5], dtick: 1, gridcolor: '#e8ebf3', zerolinecolor: '#aab2c5' },
    yaxis: {
      range: [-5, 5],
      dtick: 1,
      gridcolor: '#e8ebf3',
      zerolinecolor: '#aab2c5',
      scaleanchor: 'x',
      scaleratio: 1
    },
    showlegend: true,
    legend: { orientation: 'h', y: -0.18, font: { size: 11 } },
    font: { family: 'DM Sans', color: '#69738a' }
  };

  const vectorPlot = useMemo(() => [
    {
      type: 'scatter',
      mode: 'lines+markers',
      name: 'Vector a',
      x: [0, vectorA[0]],
      y: [0, vectorA[1]],
      line: { color: '#7667ed', width: 4 },
      marker: { size: 8 }
    },
    {
      type: 'scatter',
      mode: 'lines+markers',
      name: 'Vector b',
      x: [0, vectorB[0]],
      y: [0, vectorB[1]],
      line: { color: '#20b99a', width: 4 },
      marker: { size: 8 }
    }
  ], [vectorA, vectorB]);

  const vectorResultValue = useMemo(() => {
    const a = vectorA;
    const b = vectorB;
    const dot = a.reduce((sum, value, i) => sum + value * b[i], 0);

    if (vectorOperation === 'add') return a.map((v, i) => v + b[i]);
    if (vectorOperation === 'subtract') return a.map((v, i) => v - b[i]);
    if (vectorOperation === 'scale') return a.map(v => v * vectorScalar);

    if (vectorOperation === 'projection') {
      const d = b.reduce((sum, v) => sum + v * v, 0);
      return d ? b.map(v => dot / d * v) : a.map(() => 0);
    }

    if (vectorOperation === 'unit') {
      const n = Math.hypot(...a);
      return n ? a.map(v => v / n) : a.map(() => 0);
    }

    if (vectorOperation === 'cross' && a.length === 3) {
      return [
        a[1] * b[2] - a[2] * b[1],
        a[2] * b[0] - a[0] * b[2],
        a[0] * b[1] - a[1] * b[0]
      ];
    }

    return a.map(() => 0);
  }, [vectorA, vectorB, vectorOperation, vectorScalar]);

  const vectorOperationLabel = {
    add: 'a + b',
    subtract: 'a − b',
    dot: 'a · b',
    scale: `${vectorScalar}a`,
    magnitude: '|a|',
    angle: 'angle(a,b)',
    projection: 'projᵦ a',
    unit: 'unit(a)',
    cross: 'a × b'
  }[vectorOperation] || 'result';

  const vectorDot = vectorA.reduce((sum, v, i) => sum + v * vectorB[i], 0);

  const vectorScalarResult =
    vectorOperation === 'dot'
      ? vectorDot
      : vectorOperation === 'magnitude'
        ? Math.hypot(...vectorA)
        : vectorOperation === 'angle'
          ? (
              Math.hypot(...vectorA) * Math.hypot(...vectorB)
                ? Math.acos(
                    Math.max(
                      -1,
                      Math.min(
                        1,
                        vectorDot / (Math.hypot(...vectorA) * Math.hypot(...vectorB))
                      )
                    )
                  ) * 180 / Math.PI
                : NaN
            )
          : null;

  const vectorHasVectorOutput = !['dot', 'magnitude', 'angle'].includes(vectorOperation);

  const vector3DPlot = useMemo(() => [
    {
      type: 'scatter3d',
      mode: 'lines+markers',
      name: 'Vector a',
      x: [0, vectorA[0]],
      y: [0, vectorA[1]],
      z: [0, vectorA[2]],
      line: { color: '#1769e8', width: 7 },
      marker: { size: 4 }
    },
    {
      type: 'scatter3d',
      mode: 'lines+markers',
      name: 'Vector b',
      x: [0, vectorB[0]],
      y: [0, vectorB[1]],
      z: [0, vectorB[2]],
      line: { color: '#20a889', width: 7 },
      marker: { size: 4 }
    },
    ...(vectorHasVectorOutput ? [{
      type: 'scatter3d',
      mode: 'lines+markers',
      name: vectorOperationLabel,
      x: [0, vectorResultValue[0]],
      y: [0, vectorResultValue[1]],
      z: [0, vectorResultValue[2]],
      line: { color: '#df922f', width: 7 },
      marker: { size: 4 }
    }] : [])
  ], [vectorA, vectorB, vectorResultValue, vectorHasVectorOutput, vectorOperationLabel]);

  const activeMatrix = useMemo(() => {
    if (transform === 'rotate') {
      const t = angle * Math.PI / 180;
      return [[Math.cos(t), -Math.sin(t)], [Math.sin(t), Math.cos(t)]];
    }
    if (transform === 'scale') return [[scaleX, 0], [0, scaleY]];
    if (transform === 'reflect') return [[1, 0], [0, -1]];
    if (transform === 'reflectY') return [[-1, 0], [0, 1]];
    if (transform === 'reflectOrigin') return [[-1, 0], [0, -1]];
    if (transform === 'custom') return customMatrix;
    return [[1, 1], [0, 1]];
  }, [transform, angle, scaleX, scaleY, customMatrix]);

  const activeDeterminant =
    activeMatrix[0][0] * activeMatrix[1][1] -
    activeMatrix[0][1] * activeMatrix[1][0];

  const activeRank =
    Math.abs(activeDeterminant) > 1e-8
      ? 2
      : (activeMatrix.flat().some(v => Math.abs(v) > 1e-8) ? 1 : 0);

  const transformed = useMemo(() => {
    const m = activeMatrix;
    const grid = [];

    for (let i = -4; i <= 4; i++) {
      grid.push({ x: [i, i], y: [-4, 4] });
      grid.push({ x: [-4, 4], y: [i, i] });
    }

    const lines = grid.map(line => ({
      type: 'scatter',
      mode: 'lines',
      x: line.x,
      y: line.y,
      showlegend: false,
      hoverinfo: 'skip',
      line: { color: '#e5e8f0', width: 1 }
    }));

    const transformedLines = grid.map(line => {
      const p1 = [
        m[0][0] * line.x[0] + m[0][1] * line.y[0],
        m[1][0] * line.x[0] + m[1][1] * line.y[0]
      ];
      const p2 = [
        m[0][0] * line.x[1] + m[0][1] * line.y[1],
        m[1][0] * line.x[1] + m[1][1] * line.y[1]
      ];

      return {
        type: 'scatter',
        mode: 'lines',
        x: [p1[0], p2[0]],
        y: [p1[1], p2[1]],
        showlegend: false,
        hoverinfo: 'skip',
        line: { color: '#b5aafa', width: 1.5 }
      };
    });

    return [
      ...lines,
      ...transformedLines,
      {
        type: 'scatter',
        mode: 'lines+markers',
        name: 'Original vector',
        x: [0, 2],
        y: [0, 1],
        line: { color: '#20b99a', width: 4 },
        marker: { size: 7 }
      },
      {
        type: 'scatter',
        mode: 'lines+markers',
        name: 'Transformed vector',
        x: [0, m[0][0] * 2 + m[0][1]],
        y: [0, m[1][0] * 2 + m[1][1]],
        line: { color: '#7667ed', width: 4 },
        marker: { size: 7 }
      }
    ];
  }, [activeMatrix]);

  async function runMatrix() {
    setMatrixLoading(true);
    setMatrixError('');
    setMatrixResult(null);

    try {
      const body = {
        operation,
        matrix_a: matrixA.map(row => row.map(Number)),
        power: matrixPower,
        ...(['add', 'subtract', 'multiply'].includes(operation)
          ? { matrix_b: matrixB.map(row => row.map(Number)) }
          : {})
      };

      setMatrixResult(await solveMatrix(body));
    } catch (e) {
      setMatrixError(e.message);
    } finally {
      setMatrixLoading(false);
    }
  }

  async function runVector() {
    setVectorError('');
    setVectorResult(null);

    try {
      setVectorResult(
        await solveVector({
          vector_a: vectorA,
          vector_b: vectorB,
          operation: vectorOperation,
          scalar: vectorScalar
        })
      );
    } catch (e) {
      setVectorError(e.message);
    }
  }

  function changePage(id) {
    setActive(id);
    setMobileOpen(false);
  }

  const Sidebar = () => (
    <aside className={`sidebar ${mobileOpen ? 'open' : ''}`}>
      <div className="brand">
        <div className="brand-mark"><Atom size={22} /></div>
        <div>
          <b>linear<span>lab</span></b>
          <small>LEARN • EXPLORE • SOLVE</small>
        </div>
        <button className="mobile-close" onClick={() => setMobileOpen(false)}>
          <X size={18} />
        </button>
      </div>

      <div className="workspace-pill">
        <span className="online-dot" /> Learning workspace <ChevronRight size={14} />
      </div>

      {['Workspace', 'Explore', 'Learning'].map(group => (
        <div className="nav-group" key={group}>
          <div className="nav-heading">{group}</div>
          {nav.filter(n => n.group === group).map(item => (
            <button
              key={item.id}
              onClick={() => changePage(item.id)}
              className={`nav-item ${active === item.id ? 'active' : ''}`}
            >
              <item.icon size={17} />
              <span>{item.label}</span>
              {active === item.id && <span className="nav-active-dot" />}
            </button>
          ))}
        </div>
      ))}

      <div className="sidebar-bottom">
        <div className="upgrade-card">
          <div className="upgrade-icon"><Sparkles size={17} /></div>
          <b>Curiosity looks good on you.</b>
          <p>Keep exploring. Every concept connects.</p>
          <button onClick={() => changePage('learn')}>
            Explore lessons <ArrowUpRight size={14} />
          </button>
        </div>

        <div className="profile">
          <div className="avatar">S</div>
          <div>
            <b>Student workspace</b>
            <small>Free learning account</small>
          </div>
          <CircleHelp size={17} />
        </div>
      </div>
    </aside>
  );

  return (
    <div className="app-shell">
      <Sidebar />

      {mobileOpen && <div className="scrim" onClick={() => setMobileOpen(false)} />}

      <main className="main-area">
        <header className="topbar">
          <button className="hamburger" onClick={() => setMobileOpen(true)}>
            <Menu />
          </button>

          <div className="breadcrumb">
            Workspace <ChevronRight size={14} />
            <b>{nav.find(n => n.id === active)?.label || 'Overview'}</b>
          </div>

          <div className="top-actions">
            <span className="api-status"><i /> API connected when backend is running</span>
            <button
              className="icon-button"
              title="Help"
              onClick={() => notify('Tip: use the sidebar to explore each lab.')}
            >
              <CircleHelp size={18} />
            </button>
            <div className="avatar small-avatar">S</div>
          </div>
        </header>

        <div className="page-content">
          {active === 'overview' && (
            <>
              <section className="welcome-row">
                <div>
                  <div className="eyebrow"><Sparkles size={14} /> YOUR PERSONAL MATH SPACE</div>
                  <h1>Make math <span>make sense.</span></h1>
                  <p className="lead">
                    Explore the ideas behind the equations. Learn by doing, seeing, and understanding.
                  </p>
                </div>

                <div className="date-chip">
                  <div className="date-spark"><Zap size={17} /></div>
                  <span>YOUR NEXT BIG IDEA<br /><b>Starts with curiosity</b></span>
                </div>
              </section>

              <section className="hero-card">
                <div className="hero-copy">
                  <div className="hero-tag"><span /> A NEW WAY TO LEARN LINEAR ALGEBRA</div>
                  <h2>Don't just solve it.<br /><em>See why it works.</em></h2>
                  <p>
                    Turn abstract equations into things you can see, touch, and understand.
                    Your math journey starts here.
                  </p>
                  <button className="primary-btn" onClick={() => changePage('solver')}>
                    Open matrix solver <MoveUpRight size={16} />
                  </button>
                  <div className="hero-foot">
                    <span><CheckCircle2 size={14} /> Step-by-step solutions</span>
                    <span><CheckCircle2 size={14} /> Interactive visuals</span>
                  </div>
                </div>

                <div className="hero-art">
                  <div className="orb orb-one" />
                  <div className="orb orb-two" />
                  <div className="math-card card-one">
                    <small>MATRIX A</small>
                    <div className="mini-matrix">
                      <span>2</span><span>1</span><span>1</span><span>2</span>
                    </div>
                  </div>
                  <div className="math-card card-two">
                    <small>VECTOR SPACE</small>
                    <svg viewBox="0 0 220 150">
                      <path d="M18 75H205M110 140V8" stroke="#9ba3bd" strokeWidth="1.5" />
                      <path d="M110 75L178 28" stroke="#7768ef" strokeWidth="4" strokeLinecap="round" />
                      <path d="M110 75L160 105" stroke="#1eb89a" strokeWidth="4" strokeLinecap="round" />
                      <circle cx="178" cy="28" r="5" fill="#7768ef" />
                      <circle cx="160" cy="105" r="5" fill="#1eb89a" />
                      <path d="M178 28l-12 2 6 10" fill="none" stroke="#7768ef" strokeWidth="2" />
                    </svg>
                    <div className="legend"><i /> Vector a <i /> Vector b</div>
                  </div>
                  <div className="floating-note"><Sparkles size={14} /> Think visually</div>
                </div>
              </section>

              <section className="stats-grid">
                <Stat icon={BookOpen} label="LEARNING PATHS" value="04" note="Curated topic journeys" tint="violet" />
                <Stat icon={Calculator} label="MATH TOOLKIT" value="08" note="Core matrix operations" tint="blue" />
                <Stat icon={Activity} label="VISUAL LABS" value="02" note="Explore in 2D" tint="mint" />
                <Stat icon={Target} label="YOUR NEXT STEP" value="01" note="Try a guided exercise" tint="orange" />
              </section>

              <section className="section-block">
                <div className="section-head">
                  <div>
                    <div className="eyebrow">PICK UP WHERE YOU LEFT OFF</div>
                    <h3>Explore your learning paths</h3>
                  </div>
                  <button className="text-btn" onClick={() => changePage('learn')}>
                    View all lessons <ChevronRight size={16} />
                  </button>
                </div>

                <div className="topic-grid">
                  {topics.slice(0, 3).map((t, i) => (
                    <button className="topic-card" key={t.title} onClick={() => changePage('learn')}>
                      <div className={`topic-icon ${t.color}`}>
                        {i === 0 ? <Compass /> : i === 1 ? <Grid2X2 /> : <Layers3 />}
                      </div>
                      <div className="topic-meta"><span>{t.level}</span><span>{t.time}</span></div>
                      <h4>{t.title}</h4>
                      <p>{t.desc}</p>
                      <div className="progress-row">
                        <div className="progress">
                          <i style={{ width: `${completedTopics.includes(t.title) ? 100 : t.progress}%` }} />
                        </div>
                        <small>{completedTopics.includes(t.title) ? 100 : t.progress}%</small>
                      </div>
                      <div className="topic-open">Explore topic <ArrowUpRight size={15} /></div>
                    </button>
                  ))}
                </div>
              </section>

              <section className="bottom-banner">
                <div className="banner-icon"><GraduationCap size={23} /></div>
                <div>
                  <b>Small steps. Strong foundations.</b>
                  <p>Every great mathematician started with one question.</p>
                </div>
                <button onClick={() => changePage('learn')}>
                  Start learning <ChevronRight size={16} />
                </button>
              </section>
            </>
          )}

          {active === 'solver' && (
            <>
              <div className="page-title">
                <div className="eyebrow">YOUR MATHEMATICAL WORKBENCH</div>
                <h1>Matrix <span>solver</span></h1>
                <p>Enter your matrices, choose an operation, and unpack the result one step at a time.</p>
              </div>

              <div className="solver-layout">
                <section className="panel solver-panel">
                  <div className="panel-head">
                    <div>
                      <div className="panel-kicker">INPUT</div>
                      <h3>Build your matrices</h3>
                    </div>
                    <button
                      className="subtle-btn"
                      onClick={() => {
                        setMatrixA([['2', '1'], ['1', '2']]);
                        setMatrixB([['1', '0'], ['0', '1']]);
                        setMatrixResult(null);
                        setMatrixError('');
                      }}
                    >
                      <RotateCcw size={14} /> Reset
                    </button>
                  </div>

                  <div className="matrix-inputs">
                    <div>
                      <MatrixSizeControls label="A" value={matrixA} onChange={setMatrixA} />
                      <MatrixGrid label="Matrix A" value={matrixA} onChange={setMatrixA} />
                    </div>

                    {['add', 'subtract', 'multiply'].includes(operation) && (
                      <>
                        <span className="operator-sign">
                          {operation === 'add' ? '+' : operation === 'subtract' ? '−' : '×'}
                        </span>
                        <div>
                          <MatrixSizeControls label="B" value={matrixB} onChange={setMatrixB} />
                          <MatrixGrid label="Matrix B" value={matrixB} onChange={setMatrixB} />
                        </div>
                      </>
                    )}
                  </div>

                  <label className="field-label" htmlFor="operation">Choose operation</label>
                  <select
                    id="operation"
                    className="select-field"
                    value={operation}
                    onChange={e => {
                      setOperation(e.target.value);
                      setMatrixResult(null);
                      setMatrixError('');
                    }}
                  >
                    <optgroup label="Matrix arithmetic">
                      <option value="add">Addition (A + B)</option>
                      <option value="subtract">Subtraction (A − B)</option>
                      <option value="multiply">Multiplication (A × B)</option>
                    </optgroup>
                    <optgroup label="Matrix properties">
                      <option value="determinant">Determinant</option>
                      <option value="inverse">Inverse</option>
                      <option value="rank">Rank</option>
                      <option value="rref">Reduced row echelon form (RREF)</option>
                      <option value="eigen">Eigenvalues</option>
                      <option value="trace">Trace</option>
                      <option value="transpose">Transpose</option>
                      <option value="power">Matrix power</option>
                      <option value="nullspace">Null space</option>
                      <option value="columnspace">Column space</option>
                      <option value="lu">LU decomposition</option>
                      <option value="svd">Singular value decomposition (SVD)</option>
                    </optgroup>
                  </select>

                  {operation === 'power' && (
                    <label className="field-label">
                      Power n
                      <input
                        type="number"
                        min="0"
                        max="10"
                        value={matrixPower}
                        onChange={e => setMatrixPower(Math.max(0, Math.min(10, Number(e.target.value))))}
                      />
                    </label>
                  )}

                  <button className="primary-btn solve-btn" onClick={runMatrix} disabled={matrixLoading}>
                    {matrixLoading ? 'Calculating…' : <>Calculate result <ArrowUpRight size={16} /></>}
                  </button>

                  <p className="hint">
                    <CircleHelp size={13} /> Use numbers in each cell. Matrix dimensions must be compatible.
                  </p>

                  {matrixError && <div className="error-box">{matrixError}</div>}
                </section>

                <section className="panel result-panel">
                  <div className="panel-head">
                    <div>
                      <div className="panel-kicker">OUTPUT</div>
                      <h3>Your solution</h3>
                    </div>
                    <span className="live-pill"><i /> LIVE WORKSPACE</span>
                  </div>

                  {!matrixResult ? (
                    <div className="empty-result">
                      <div className="empty-illustration"><Calculator size={30} /><span>∑</span></div>
                      <h4>Your answer will appear here</h4>
                      <p>Choose an operation and calculate to see your result and the reasoning behind it.</p>
                      <div className="empty-chips"><span>Exact arithmetic</span><span>Clear steps</span></div>
                    </div>
                  ) : (
                    <>
                      <div className="answer-box">
                        <div className="answer-label">
                          RESULT · {(matrixResult.operation || operation).toUpperCase()}
                        </div>
                        <ResultMatrix data={matrixResult.result} />
                      </div>

                      {Array.isArray(matrixResult.row_steps) && matrixResult.row_steps.length > 0 && (
                        <div className="steps-box">
                          <h4><Sparkles size={16} /> Step-by-step row operations</h4>
                          <RowOperationSteps steps={matrixResult.row_steps} />
                        </div>
                      )}

                      {Array.isArray(matrixResult.steps) && matrixResult.steps.length > 0 && (
                        <div className="steps-box">
                          <h4><Sparkles size={16} /> Understand the solution</h4>
                          {matrixResult.steps.map((step, i) => (
                            <div className="step" key={i}>
                              <span>{String(i + 1).padStart(2, '0')}</span>
                              <p>{typeof step === 'string' ? step : (step.description || JSON.stringify(step))}</p>
                            </div>
                          ))}
                        </div>
                      )}

                      <div className="result-foot">
                        <CheckCircle2 size={15} /> Calculated by the LinearLab math engine
                      </div>
                    </>
                  )}
                </section>
              </div>
            </>
          )}

          {active === 'vectors' && (
            <div className="vector-studio">
              <div className="studio-heading">
                <div>
                  <div className="studio-kicker">LINEARLAB / GEOMETRY LAB</div>
                  <h1>Vector <span>Studio</span></h1>
                  <p>Build vectors, move them on the plane, and watch their sum update instantly.</p>
                </div>

                <div className="studio-mode">
                  <label>
                    DIMENSION
                    <select
                      value={vectorDimension}
                      onChange={e => {
                        const d = Number(e.target.value);
                        setVectorDimension(d);
                        setVectorA(d === 3 ? [2, 1, 1] : [2, 1]);
                        setVectorB(d === 3 ? [1, 2, -1] : [1, 2]);
                        setVectorResult(null);
                        setVectorOperation('add');
                      }}
                    >
                      <option value="2">2D</option>
                      <option value="3">3D</option>
                    </select>
                  </label>
                  <span>● LIVE</span>
                </div>
              </div>

              <div className="vector-workspace">
                <section className="vector-board">
                  <div className="board-top">
                    <div>
                      <b>
                        {{
                          add: 'Vector addition',
                          subtract: 'Vector subtraction',
                          dot: 'Dot product',
                          scale: 'Scalar multiplication',
                          magnitude: 'Vector magnitude',
                          unit: 'Unit vector',
                          angle: 'Angle between vectors',
                          projection: 'Vector projection',
                          cross: 'Cross product'
                        }[vectorOperation]}
                      </b>
                      <small>Drag the arrowheads or use the controls to change vector values</small>
                    </div>

                    <div className="board-legend">
                      <span><i className="dot-a" /> a</span>
                      <span><i className="dot-b" /> b</span>
                      <span><i className="dot-sum" /> {vectorOperationLabel}</span>
                    </div>
                  </div>

                  {vectorDimension === 2 ? (
                    <VectorCanvas
                      vectorA={vectorA}
                      vectorB={vectorB}
                      setVectorA={setVectorA}
                      setVectorB={setVectorB}
                      showComponents={true}
                      showGrid={true}
                      resultVector={vectorResultValue}
                      resultLabel={vectorOperationLabel}
                      showResult={vectorHasVectorOutput}
                    />
                  ) : (
                    <Plot
                      data={vector3DPlot}
                      layout={{
                        height: 520,
                        margin: { l: 0, r: 0, t: 20, b: 0 },
                        paper_bgcolor: 'rgba(0,0,0,0)',
                        scene: {
                          xaxis: { title: 'x', range: [-6, 6] },
                          yaxis: { title: 'y', range: [-6, 6] },
                          zaxis: { title: 'z', range: [-6, 6] },
                          aspectmode: 'cube'
                        },
                        showlegend: true,
                        legend: { orientation: 'h' }
                      }}
                      config={{ responsive: true, displayModeBar: true }}
                      style={{ width: '100%' }}
                    />
                  )}

                  <div className="board-bottom">
                    <span>Origin (0, 0)</span>
                    <span>Scale: 1 unit per grid square</span>
                    <button
                      onClick={() => {
                        setVectorA(vectorDimension === 3 ? [2, 1, 1] : [2, 1]);
                        setVectorB(vectorDimension === 3 ? [1, 2, -1] : [1, 2]);
                        setVectorResult(null);
                        setVectorOperation('add');
                        setVectorScalar(2);
                      }}
                    >
                      <RotateCcw size={13} /> Reset vectors
                    </button>
                  </div>
                </section>

                <aside className="vector-inspector">
                  <div className="inspector-title">
                    <div><small>CONTROL PANEL</small><h3>Vector values</h3></div>
                    <Activity size={19} />
                  </div>

                  {[
                    ['a', vectorA, setVectorA, 'blue'],
                    ['b', vectorB, setVectorB, 'green']
                  ].map(([name, val, set, color]) => (
                    <div className="vector-edit" key={name}>
                      <div className="edit-heading">
                        <span className={`vector-chip ${color}`}>{name}</span>
                        <b>Vector {name}</b>
                        <strong>({val.join(', ')})</strong>
                      </div>

                      {val.map((component, index) => (
                        <label key={index}>
                          {['x', 'y', 'z'][index]} component
                          <input
                            type="range"
                            min="-6"
                            max="6"
                            step="0.5"
                            value={component}
                            onChange={e => set(val.map((v, i) => i === index ? Number(e.target.value) : v))}
                          />
                          <output>{component}</output>
                        </label>
                      ))}
                    </div>
                  ))}

                  <div className="vector-operation-controls">
                    <label>
                      Operation
                      <select
                        value={vectorOperation}
                        onChange={e => {
                          setVectorOperation(e.target.value);
                          setVectorResult(null);
                          setVectorError('');
                        }}
                      >
                        <option value="add">Addition (a + b)</option>
                        <option value="subtract">Subtraction (a − b)</option>
                        <option value="dot">Dot product (a · b)</option>
                        <option value="scale">Scalar multiplication (ka)</option>
                        <option value="magnitude">Magnitude of a</option>
                        <option value="unit">Unit vector of a</option>
                        <option value="angle">Angle between a and b</option>
                        <option value="projection">Projection of a onto b</option>
                        {vectorDimension === 3 && <option value="cross">Cross product (a × b)</option>}
                      </select>
                    </label>

                    {vectorOperation === 'scale' && (
                      <label>
                        Scalar k
                        <input
                          type="number"
                          value={vectorScalar}
                          step="0.5"
                          onChange={e => setVectorScalar(Number(e.target.value))}
                        />
                      </label>
                    )}
                  </div>

                  <div className="sum-readout">
                    <small>{vectorOperationLabel.toUpperCase()} · RESULT</small>
                    <b>
                      {vectorScalarResult !== null
                        ? (Number.isNaN(vectorScalarResult) ? 'Undefined' : vectorScalarResult.toFixed(2))
                        : `(${vectorResultValue.map(v => v.toFixed(2)).join(', ')})`}
                    </b>
                    <span>
                      {vectorHasVectorOutput
                        ? `Magnitude: ${Math.hypot(...vectorResultValue).toFixed(2)}`
                        : 'Scalar result'}
                    </span>
                  </div>

                  <button className="vector-calc" onClick={runVector}>
                    <Calculator size={15} /> Explain this operation
                  </button>

                  {vectorError && <div className="error-box">{vectorError}</div>}

                  {vectorResult && (
                    <div className="mini-answer">
                      <small>CALCULATION</small>
                      <b>
                        {Array.isArray(vectorResult.result)
                          ? `(${vectorResult.result.join(', ')})`
                          : vectorResult.result}
                      </b>
                      <p>{vectorResult.explanation}</p>
                    </div>
                  )}
                </aside>
              </div>
            </div>
          )}

          {active === 'transform' && (
            <div className="matrix-studio">
              <div className="page-title matrix-page-title">
                <div className="eyebrow">WATCH SPACE CHANGE</div>
                <h1>Transform <span>lab</span></h1>
                <p>A matrix is more than numbers. It is a rule that reshapes the space around you.</p>
              </div>

              <div className="transform-toolbar panel">
                <div>
                  <div className="panel-kicker">CHOOSE A TRANSFORMATION</div>
                  <div className="transform-tabs">
                    {[
                      ['rotate', 'Rotation'],
                      ['scale', 'Scaling'],
                      ['reflect', 'Reflect X'],
                      ['reflectY', 'Reflect Y'],
                      ['reflectOrigin', 'Reflect origin'],
                      ['shear', 'Shear'],
                      ['custom', 'Custom matrix']
                    ].map(([id, label]) => (
                      <button
                        className={transform === id ? 'selected' : ''}
                        key={id}
                        onClick={() => setTransform(id)}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                {transform === 'rotate' ? (
                  <div className="slider-box">
                    <label>Angle <b>{angle}°</b></label>
                    <input
                      type="range"
                      min="-180"
                      max="180"
                      value={angle}
                      onChange={e => setAngle(Number(e.target.value))}
                    />
                  </div>
                ) : transform === 'scale' ? (
                  <div className="scale-controls">
                    <label>
                      Scale X <b>{scaleX.toFixed(1)}×</b>
                      <input
                        type="range"
                        min=".3"
                        max="2.5"
                        step=".1"
                        value={scaleX}
                        onChange={e => setScaleX(Number(e.target.value))}
                      />
                    </label>
                    <label>
                      Scale Y <b>{scaleY.toFixed(1)}×</b>
                      <input
                        type="range"
                        min=".3"
                        max="2.5"
                        step=".1"
                        value={scaleY}
                        onChange={e => setScaleY(Number(e.target.value))}
                      />
                    </label>
                  </div>
                ) : transform === 'custom' ? (
                  <div className="matrix-custom-controls">
                    {customMatrix.flatMap((row, r) =>
                      row.map((value, c) => (
                        <label key={`${r}-${c}`}>
                          {`M${r + 1}${c + 1}`}
                          <input
                            type="number"
                            step="0.1"
                            value={value}
                            onChange={e => setCustomMatrix(prev =>
                              prev.map((line, i) =>
                                line.map((v, j) => i === r && j === c ? Number(e.target.value) : v)
                              )
                            )}
                          />
                        </label>
                      ))
                    )}
                  </div>
                ) : (
                  <div className="transform-description">
                    <Sparkles size={15} />
                    {transform === 'reflect'
                      ? 'Flip the plane across the x-axis.'
                      : transform === 'reflectY'
                        ? 'Flip the plane across the y-axis.'
                        : transform === 'reflectOrigin'
                          ? 'Rotate every point 180° around the origin.'
                          : 'Slide the top of the grid sideways.'}
                  </div>
                )}
              </div>

              <div className="matrix-state-strip">
                <div className="matrix-state-values">
                  <small>TRANSFORMATION MATRIX</small>
                  <div className="matrix-state-grid">
                    {activeMatrix.map((row, i) => (
                      <div key={i}>
                        {row.map((value, j) => <span key={j}>{value.toFixed(2)}</span>)}
                      </div>
                    ))}
                  </div>
                </div>

                <div className="matrix-state-stat">
                  <small>DETERMINANT</small>
                  <b>{activeDeterminant.toFixed(2)}</b>
                  <span>Area scale</span>
                </div>

                <div className="matrix-state-stat">
                  <small>MATRIX RANK</small>
                  <b>{activeRank}</b>
                  <span>Independent dimensions</span>
                </div>
              </div>

              <section className="panel chart-panel transform-chart">
                <div className="panel-head">
                  <div>
                    <div className="panel-kicker">BEFORE & AFTER</div>
                    <h3>See the transformation</h3>
                  </div>
                  <span className="live-pill"><i /> INTERACTIVE</span>
                </div>

                <Plot
                  data={transformed.map((trace, i) => ({
                    ...trace,
                    line: {
                      ...trace.line,
                      color: i < 18 ? '#34384b' : i < 36 ? '#a78bfa' : trace.line?.color
                    },
                    marker: { ...trace.marker }
                  }))}
                  layout={{
                    ...plotLayout,
                    height: 520,
                    paper_bgcolor: '#101116',
                    plot_bgcolor: '#101116',
                    font: { family: 'DM Sans', color: '#b7bbca' },
                    xaxis: {
                      ...plotLayout.xaxis,
                      range: [-6, 6],
                      gridcolor: '#292c38',
                      zerolinecolor: '#686d80'
                    },
                    yaxis: {
                      ...plotLayout.yaxis,
                      range: [-6, 6],
                      gridcolor: '#292c38',
                      zerolinecolor: '#686d80'
                    }
                  }}
                  config={{ responsive: true, displayModeBar: false }}
                  style={{ width: '100%' }}
                />

                <div className="transform-legend">
                  <span><i className="legend-mint" /> Original vector & grid</span>
                  <span><i className="legend-violet" /> Transformed vector & grid</span>
                </div>
              </section>
            </div>
          )}

          {active === 'learn' && (
            <>
              <div className="page-title">
                <div className="eyebrow">BUILD YOUR FOUNDATIONS</div>
                <h1>Learn by <span>exploring</span></h1>
                <p>Short, focused learning paths that turn abstract ideas into intuition.</p>
              </div>

              <div className="learning-hero">
                <div>
                  <div className="hero-tag"><span /> YOUR LEARNING JOURNEY</div>
                  <h2>One concept at a time.</h2>
                  <p>Start with the building blocks, then connect the ideas.</p>
                </div>
                <div className="learning-orbit">
                  <div>𝑣</div><span>↗</span><span>∑</span><span>λ</span>
                </div>
              </div>

              <div className="lesson-grid">
                {topics.map((t, i) => (
                  <article className="lesson-card" key={t.title}>
                    <div className={`topic-icon ${t.color}`}>
                      {i === 0 ? <Compass /> : i === 1 ? <Grid2X2 /> : i === 2 ? <Layers3 /> : <TrendingUp />}
                    </div>
                    <div className="topic-meta"><span>{t.level}</span><span>{t.time}</span></div>
                    <h3>{t.title}</h3>
                    <p>{t.desc}</p>
                    <div className="lesson-progress">
                      <div className="progress">
                        <i style={{ width: `${completedTopics.includes(t.title) ? 100 : t.progress}%` }} />
                      </div>
                      <small>{completedTopics.includes(t.title) ? 100 : t.progress}% complete</small>
                    </div>
                    <button
                      className="lesson-btn"
                      onClick={() => {
                        setCompletedTopics(prev =>
                          prev.includes(t.title) ? prev : [...prev, t.title]
                        );
                        notify(`${t.title} marked complete`);
                      }}
                    >
                      {completedTopics.includes(t.title) ? 'Completed ✓' : 'Mark as completed'}
                      <ChevronRight size={15} />
                    </button>
                  </article>
                ))}
              </div>

              <section className="panel quiz-panel">
                <div className="panel-kicker">QUICK KNOWLEDGE CHECK</div>
                <h3>Test your intuition</h3>
                <p className="quiz-question">
                  What is the determinant of the identity matrix of order 2?
                </p>

                <div className="quiz-options">
                  {['0', '1', '2', 'It depends on the entries'].map(choice => (
                    <button
                      key={choice}
                      className={quizChoice === choice ? 'chosen' : ''}
                      onClick={() => {
                        setQuizChoice(choice);
                        setQuizSubmitted(false);
                      }}
                    >
                      {choice}
                    </button>
                  ))}
                </div>

                <button
                  className="primary-btn"
                  disabled={!quizChoice}
                  onClick={() => setQuizSubmitted(true)}
                >
                  Check answer <ArrowUpRight size={15} />
                </button>

                {quizSubmitted && (
                  <div className={quizChoice === '1' ? 'success-box' : 'error-box'}>
                    {quizChoice === '1'
                      ? 'Correct! The identity matrix has determinant 1.'
                      : 'Not quite. The identity matrix leaves vectors unchanged, and its determinant is 1.'}
                  </div>
                )}
              </section>

              <section className="panel practice-panel">
                <div className="panel-kicker">
                  PRACTICE MODE · {practiceIndex + 1}/{practiceQuestions.length}
                </div>
                <h3>{practiceQuestions[practiceIndex].topic} challenge</h3>
                <p className="quiz-question">{practiceQuestions[practiceIndex].question}</p>

                <div className="quiz-options">
                  {practiceQuestions[practiceIndex].options.map(choice => (
                    <button
                      key={choice}
                      className={practiceChoice === choice ? 'chosen' : ''}
                      onClick={() => {
                        setPracticeChoice(choice);
                        setPracticeChecked(false);
                      }}
                    >
                      {choice}
                    </button>
                  ))}
                </div>

                <div className="practice-actions">
                  <button
                    className="subtle-btn"
                    onClick={() => notify(`Hint: ${practiceQuestions[practiceIndex].hint}`)}
                  >
                    Show hint
                  </button>

                  <button
                    className="primary-btn"
                    disabled={!practiceChoice}
                    onClick={() => setPracticeChecked(true)}
                  >
                    Check answer
                  </button>

                  <button
                    className="subtle-btn"
                    onClick={() => {
                      setPracticeIndex((practiceIndex + 1) % practiceQuestions.length);
                      setPracticeChoice('');
                      setPracticeChecked(false);
                    }}
                  >
                    Next question <ChevronRight size={14} />
                  </button>
                </div>

                {practiceChecked && (
                  <div className={
                    practiceChoice === practiceQuestions[practiceIndex].answer
                      ? 'success-box'
                      : 'error-box'
                  }>
                    {practiceChoice === practiceQuestions[practiceIndex].answer
                      ? 'Correct! '
                      : 'Not quite. '}
                    {practiceQuestions[practiceIndex].explain}
                  </div>
                )}
              </section>
            </>
          )}

          <footer className="footer">
            <span>© 2026 LinearLab</span>
            <span>Made for curious minds <span className="footer-heart">✦</span></span>
            <span>Math engine: <b>SymPy + NumPy</b></span>
          </footer>
        </div>
      </main>

      {toast && (
        <div className="toast">
          <CheckCircle2 size={16} />{toast}
        </div>
      )}
    </div>
  );
}