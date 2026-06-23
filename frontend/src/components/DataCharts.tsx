import React from 'react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  Filler
} from 'chart.js';
import { Line, Bar, Doughnut } from 'react-chartjs-2';

// Register ChartJS core modules
ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  Filler
);

// Custom ChartJS Plugin to add soft shadow glows to datasets in light mode
const glowPlugin = {
  id: 'glowPlugin',
  beforeDatasetDraw(chart: any, args: any) {
    const ctx = chart.ctx;
    ctx.save();
    const dataset = chart.data.datasets[args.index];
    ctx.shadowColor = dataset.borderColor || 'rgba(0, 75, 147, 0.2)';
    ctx.shadowBlur = 8;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 2;
  },
  afterDatasetDraw(chart: any) {
    chart.ctx.restore();
  }
};

const formatCurrency = (val: number) => {
  if (val >= 1e9) return `$${(val / 1e9).toFixed(2)}B`;
  if (val >= 1e6) return `$${(val / 1e6).toFixed(2)}M`;
  return `$${val.toLocaleString()}`;
};

const formatWeight = (val: number) => {
  if (val >= 1e9) return `${(val / 1e9).toFixed(2)}M Ton`;
  if (val >= 1e6) return `${(val / 1e6).toFixed(2)}K Ton`;
  return `${val.toLocaleString()} KG`;
};

const MONTH_NAMES = [
  'Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun',
  'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'
];

interface TrendData {
  ano: number;
  mes: number;
  valor_cif: number;
  peso_kg: number;
  valor_fob: number;
  valor_frete: number;
}

interface ItemData {
  pais?: string;
  categoria?: string;
  via?: string;
  valor_cif: number;
  peso_kg: number;
}

// 1. Trends Line Chart Component
export const TrendsChart: React.FC<{ data: TrendData[]; loading?: boolean }> = ({ data, loading }) => {
  const sortedData = [...data].sort((a, b) => (a.ano - b.ano) || (a.mes - b.mes));
  const labels = sortedData.map(d => `${MONTH_NAMES[d.mes - 1]} / ${d.ano.toString().slice(-2)}`);
  
  const chartData = {
    labels,
    datasets: [
      {
        label: 'Valor CIF (USD)',
        data: sortedData.map(d => d.valor_cif),
        borderColor: '#004b93', // Corporate blue
        backgroundColor: 'rgba(0, 75, 147, 0.05)',
        borderWidth: 3,
        pointBackgroundColor: '#004b93',
        pointBorderColor: '#ffffff',
        pointHoverRadius: 6,
        tension: 0.4,
        fill: true,
        yAxisID: 'y-cif',
      },
      {
        label: 'Peso Líquido (KG)',
        data: sortedData.map(d => d.peso_kg),
        borderColor: '#e65c00', // Corporate orange
        backgroundColor: 'rgba(230, 92, 0, 0.01)',
        borderWidth: 2,
        pointBackgroundColor: '#e65c00',
        pointBorderColor: '#ffffff',
        pointHoverRadius: 6,
        tension: 0.4,
        fill: false,
        borderDash: [5, 5],
        yAxisID: 'y-weight',
      }
    ]
  };

  const options: any = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'top',
        labels: {
          color: '#0f172a',
          font: { family: 'Outfit', size: 12, weight: 'bold' }
        }
      },
      tooltip: {
        backgroundColor: 'rgba(15, 23, 42, 0.95)',
        titleColor: '#38bdf8',
        bodyColor: '#ffffff',
        borderColor: 'rgba(255, 255, 255, 0.1)',
        borderWidth: 1,
        padding: 12,
        callbacks: {
          label: (context: any) => {
            let label = context.dataset.label || '';
            if (label) label += ': ';
            if (context.datasetIndex === 0) {
              label += formatCurrency(context.raw);
            } else {
              label += formatWeight(context.raw);
            }
            return label;
          }
        }
      }
    },
    scales: {
      x: {
        grid: { color: 'rgba(15, 23, 42, 0.04)' },
        ticks: { color: '#475569', font: { family: 'Outfit' } }
      },
      'y-cif': {
        type: 'linear',
        position: 'left',
        grid: { color: 'rgba(15, 23, 42, 0.05)' },
        ticks: {
          color: '#004b93',
          font: { family: 'Outfit', weight: 'bold' },
          callback: (value: any) => formatCurrency(value)
        }
      },
      'y-weight': {
        type: 'linear',
        position: 'right',
        grid: { drawOnChartArea: false },
        ticks: {
          color: '#e65c00',
          font: { family: 'Outfit', weight: 'bold' },
          callback: (value: any) => formatWeight(value)
        }
      }
    }
  };

  return (
    <div className="glass-card" style={{ position: 'relative', height: '100%' }}>
      {loading && (
        <div className="loading-overlay">
          <div className="spinner"></div>
          <div className="loading-text">Atualizando Tendências...</div>
        </div>
      )}
      <div className="chart-title-section">
        <h3>Evolução Mensal das Importações</h3>
        <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>CIF vs Peso Líquido</span>
      </div>
      <div className="chart-container">
        <Line data={chartData} options={options} plugins={[glowPlugin]} />
      </div>
    </div>
  );
};

// 2. Top Countries Bar Chart Component
export const CountriesChart: React.FC<{ data: ItemData[]; loading?: boolean }> = ({ data, loading }) => {
  const chartData = {
    labels: data.map(d => d.pais || ''),
    datasets: [
      {
        label: 'Valor CIF (USD)',
        data: data.map(d => d.valor_cif),
        backgroundColor: 'rgba(0, 75, 147, 0.65)',
        borderColor: '#004b93',
        borderWidth: 1.5,
        borderRadius: 4,
        hoverBackgroundColor: '#004b93'
      }
    ]
  };

  const options: any = {
    indexAxis: 'y',
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: 'rgba(15, 23, 42, 0.95)',
        padding: 12,
        callbacks: {
          label: (context: any) => `CIF: ${formatCurrency(context.raw)}`
        }
      }
    },
    scales: {
      x: {
        grid: { color: 'rgba(15, 23, 42, 0.04)' },
        ticks: {
          color: '#475569',
          font: { family: 'Outfit' },
          callback: (value: any) => formatCurrency(value)
        }
      },
      y: {
        grid: { display: false },
        ticks: { color: '#0f172a', font: { family: 'Outfit', size: 12, weight: '500' } }
      }
    }
  };

  return (
    <div className="glass-card" style={{ position: 'relative', height: '100%' }}>
      {loading && (
        <div className="loading-overlay">
          <div className="spinner"></div>
          <div className="loading-text">Atualizando Países...</div>
        </div>
      )}
      <div className="chart-title-section">
        <h3>Top 10 Países de Origem</h3>
        <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>USD CIF</span>
      </div>
      <div className="chart-container">
        <Bar data={chartData} options={options} plugins={[glowPlugin]} />
      </div>
    </div>
  );
};

// 3. Product Categories Doughnut Component
export const CategoriesChart: React.FC<{ data: ItemData[]; loading?: boolean }> = ({ data, loading }) => {
  const topCats = data.slice(0, 5);
  const othersVal = data.slice(5).reduce((acc, curr) => acc + curr.valor_cif, 0);
  
  const labels = topCats.map(d => {
    const name = d.categoria || '';
    return name.length > 25 ? name.substring(0, 25) + '...' : name;
  });
  const values = topCats.map(d => d.valor_cif);
  
  if (othersVal > 0) {
    labels.push('Outros');
    values.push(othersVal);
  }

  const chartData = {
    labels,
    datasets: [
      {
        data: values,
        backgroundColor: [
          'rgba(0, 75, 147, 0.7)',   // deep blue
          'rgba(230, 92, 0, 0.7)',   // deep orange
          'rgba(16, 185, 129, 0.7)', // emerald green
          'rgba(59, 130, 246, 0.7)', // light blue
          'rgba(168, 85, 247, 0.7)', // purple
          'rgba(100, 116, 139, 0.5)'  // slate gray
        ],
        borderColor: '#ffffff',
        borderWidth: 2,
        hoverOffset: 12
      }
    ]
  };

  const options: any = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'right',
        labels: {
          color: '#0f172a',
          font: { family: 'Outfit', size: 11, weight: '500' },
          boxWidth: 12,
          padding: 10
        }
      },
      tooltip: {
        backgroundColor: 'rgba(15, 23, 42, 0.95)',
        padding: 12,
        callbacks: {
          label: (context: any) => {
            const sum = context.dataset.data.reduce((a: number, b: number) => a + b, 0);
            const val = context.raw;
            const percentage = ((val / sum) * 100).toFixed(1);
            return `${context.label}: ${formatCurrency(val)} (${percentage}%)`;
          }
        }
      }
    },
    cutout: '65%'
  };

  return (
    <div className="glass-card" style={{ position: 'relative', height: '100%' }}>
      {loading && (
        <div className="loading-overlay">
          <div className="spinner"></div>
          <div className="loading-text">Atualizando Categorias...</div>
        </div>
      )}
      <div className="chart-title-section">
        <h3>Divisão por Categoria</h3>
        <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Participação CIF</span>
      </div>
      <div className="chart-container" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <Doughnut data={chartData} options={options} />
      </div>
    </div>
  );
};

// 4. Transport Methods Doughnut Component
export const TransportChart: React.FC<{ data: ItemData[]; loading?: boolean }> = ({ data, loading }) => {
  const chartData = {
    labels: data.map(d => d.via || ''),
    datasets: [
      {
        data: data.map(d => d.valor_cif),
        backgroundColor: [
          'rgba(0, 75, 147, 0.75)',   // deep blue
          'rgba(230, 92, 0, 0.75)',   // deep orange
          'rgba(168, 85, 247, 0.75)',  // purple
          'rgba(16, 185, 129, 0.75)',  // green
          'rgba(239, 68, 68, 0.75)'    // red
        ],
        borderColor: '#ffffff',
        borderWidth: 2,
      }
    ]
  };

  const options: any = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'bottom',
        labels: {
          color: '#0f172a',
          font: { family: 'Outfit', size: 12, weight: '500' },
          boxWidth: 12
        }
      },
      tooltip: {
        backgroundColor: 'rgba(15, 23, 42, 0.95)',
        padding: 12,
        callbacks: {
          label: (context: any) => {
            const sum = context.dataset.data.reduce((a: number, b: number) => a + b, 0);
            const val = context.raw;
            const percentage = ((val / sum) * 100).toFixed(1);
            return `${context.label}: ${formatCurrency(val)} (${percentage}%)`;
          }
        }
      }
    },
    cutout: '70%'
  };

  return (
    <div className="glass-card" style={{ position: 'relative', height: '100%' }}>
      {loading && (
        <div className="loading-overlay">
          <div className="spinner"></div>
          <div className="loading-text">Atualizando Vias...</div>
        </div>
      )}
      <div className="chart-title-section">
        <h3>Vias de Transporte</h3>
        <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Participação CIF</span>
      </div>
      <div className="chart-container">
        <Doughnut data={chartData} options={options} />
      </div>
    </div>
  );
};
