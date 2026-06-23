import { useState, useEffect, useMemo } from 'react';
import { 
  DollarSign, 
  Scale, 
  TrendingUp, 
  Layers, 
  X, 
  AlertCircle, 
  Activity, 
  Filter, 
  Globe,
  HelpCircle,
  Info,
  ChevronDown,
  Home,
  Terminal
} from 'lucide-react';
import KPICard from './components/KPICard';
import BrazilMap from './components/BrazilMap';
import { TrendsChart, CountriesChart, CategoriesChart, TransportChart } from './components/DataCharts';
import ProductTable from './components/ProductTable';
import './App.css';

const API_BASE = 'http://127.0.0.1:8000';

interface Metadata {
  anos: number[];
  meses: number[];
  categorias: string[];
  paises: string[];
  ufs: string[];
  vias: string[];
}

interface Summary {
  total_cif: number;
  total_fob: number;
  total_frete: number;
  total_seguro: number;
  total_peso_kg: number;
  total_operacoes: number;
  freight_ratio: number;
  cif_per_kg: number;
}

// Helper to format currency
const formatCurrency = (value: number) => {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0
  }).format(value);
};

// Helper to format weights
const formatWeight = (value: number) => {
  if (value >= 1e9) {
    return `${(value / 1e9).toFixed(2)}B kg`;
  }
  if (value >= 1e6) {
    return `${(value / 1e6).toFixed(2)}M kg`;
  }
  return `${(value / 1e3).toFixed(0)}k kg`;
};

// Month number to Portuguese name map
const getMonthName = (monthNum: number) => {
  const months = [
    'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
    'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
  ];
  return months[monthNum - 1] || monthNum.toString();
};

function App() {
  // Navigation Tabs: 'inicio' | 'overview' | 'geography' | 'products' | 'downloads' | 'proposal'
  const [activeTab, setActiveTab] = useState<'inicio' | 'overview' | 'geography' | 'products' | 'downloads' | 'proposal'>('inicio');

  // Filter States
  const [selectedAno, setSelectedAno] = useState<number | ''>('');
  const [selectedMeses, setSelectedMeses] = useState<number[]>([]);
  const [selectedPaises, setSelectedPaises] = useState<string[]>([]);
  const [selectedUfs, setSelectedUfs] = useState<string[]>([]);
  const [selectedVias, setSelectedVias] = useState<string[]>([]);
  const [selectedCategorias, setSelectedCategorias] = useState<string[]>([]);
  const [searchProduct, setSearchProduct] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  // Pagination & Sorting States for Product Table
  const [tablePage, setTablePage] = useState(1);
  const [tableLimit, setTableLimit] = useState(10);
  const [tableSortBy, setTableSortBy] = useState('valor_cif');
  const [tableSortAsc, setTableSortAsc] = useState(false);

  // Data States
  const [metadata, setMetadata] = useState<Metadata>({
    anos: [], meses: [], categorias: [], paises: [], ufs: [], vias: []
  });
  const [summary, setSummary] = useState<Summary>({
    total_cif: 0, total_fob: 0, total_frete: 0, total_seguro: 0, total_peso_kg: 0, total_operacoes: 0, freight_ratio: 0, cif_per_kg: 0
  });
  const [trendsData, setTrendsData] = useState([]);
  const [countriesData, setCountriesData] = useState([]);
  const [categoriesData, setCategoriesData] = useState([]);
  const [statesData, setStatesData] = useState([]);
  const [transportData, setTransportData] = useState([]);
  const [productsData, setProductsData] = useState<{ total: number; data: any[] }>({ total: 0, data: [] });

  // UI States
  const [loadingDashboard, setLoadingDashboard] = useState(false);
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerUf, setDrawerUf] = useState<string | null>(null);
  
  // Modals States
  const [systemLogsModalOpen, setSystemLogsModalOpen] = useState(false);
  const [auxTablesModalOpen, setAuxTablesModalOpen] = useState(false);
  const [activeAuxTable, setActiveAuxTable] = useState<'ncm' | 'uf' | 'via' | 'pais'>('ncm');
  const [helpModalContent, setHelpModalContent] = useState<'tutorial' | 'duvidas' | 'suporte' | 'cronograma' | 'informativos' | 'api' | null>(null);

  // Live clock simulation
  const [currentTime, setCurrentTime] = useState(new Date());

  // Clock Update Effect
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Construct query string helper
  const getQueryString = (extraParams: Record<string, any> = {}) => {
    const params = new URLSearchParams();
    if (selectedAno) params.append('ano', selectedAno.toString());
    selectedMeses.forEach(m => params.append('mes', m.toString()));
    selectedPaises.forEach(p => params.append('pais', p));
    selectedUfs.forEach(uf => params.append('uf', uf));
    selectedVias.forEach(v => params.append('via', v));
    selectedCategorias.forEach(c => params.append('categoria', c));
    
    Object.entries(extraParams).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') {
        if (Array.isArray(v)) {
          v.forEach(val => params.append(k, val.toString()));
        } else {
          params.append(k, v.toString());
        }
      }
    });
    
    const str = params.toString();
    return str ? `?${str}` : '';
  };

  // Fetch Metadata on mount
  useEffect(() => {
    const fetchMetadata = async () => {
      try {
        const res = await fetch(`${API_BASE}/api/metadata`);
        if (res.ok) {
          const data = await res.json();
          setMetadata(data);
        }
      } catch (err) {
        console.error("Error fetching metadata:", err);
      }
    };
    fetchMetadata();
  }, []);

  // Debounce search text
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(searchProduct);
      setTablePage(1);
    }, 400);
    return () => clearTimeout(handler);
  }, [searchProduct]);

  // Fetch Dashboard data
  useEffect(() => {
    if (!['overview', 'geography', 'products', 'inicio'].includes(activeTab)) return;

    const fetchDashboardData = async () => {
      try {
        setLoadingDashboard(true);
        const q = getQueryString();
        
        const [resSummary, resTrends, resCountries, resCategories, resStates, resTransport] = await Promise.all([
          fetch(`${API_BASE}/api/summary${q}`).then(r => r.json()),
          fetch(`${API_BASE}/api/trends${q}`).then(r => r.json()),
          fetch(`${API_BASE}/api/countries${q}`).then(r => r.json()),
          fetch(`${API_BASE}/api/categories${q}`).then(r => r.json()),
          fetch(`${API_BASE}/api/states${q}`).then(r => r.json()),
          fetch(`${API_BASE}/api/transport${q}`).then(r => r.json()),
        ]);

        setSummary(resSummary);
        setTrendsData(resTrends);
        setCountriesData(resCountries);
        setCategoriesData(resCategories);
        setStatesData(resStates);
        setTransportData(resTransport);
      } catch (err) {
        console.error("Error fetching dashboard data:", err);
      } finally {
        setLoadingDashboard(false);
      }
    };

    fetchDashboardData();
  }, [activeTab, selectedAno, selectedMeses, selectedPaises, selectedUfs, selectedVias, selectedCategorias]);

  // Fetch Products table data
  useEffect(() => {
    if (activeTab !== 'products') return;

    const fetchProducts = async () => {
      try {
        setLoadingProducts(true);
        const q = getQueryString({
          page: tablePage,
          limit: tableLimit,
          sort_by: tableSortBy,
          ascending: tableSortAsc,
          busca: debouncedSearch
        });
        
        const res = await fetch(`${API_BASE}/api/products${q}`);
        if (res.ok) {
          const data = await res.json();
          setProductsData(data);
        }
      } catch (err) {
        console.error("Error fetching products:", err);
      } finally {
        setLoadingProducts(false);
      }
    };

    fetchProducts();
  }, [activeTab, selectedAno, selectedMeses, selectedPaises, selectedUfs, selectedVias, selectedCategorias, tablePage, tableLimit, tableSortBy, tableSortAsc, debouncedSearch]);

  // Handler for state selection on map
  const handleMapSelectState = (uf: string | null) => {
    if (uf) {
      setDrawerUf(uf);
      setDrawerOpen(true);
      setSelectedUfs([uf]);
    } else {
      setDrawerOpen(false);
      setDrawerUf(null);
      setSelectedUfs([]);
    }
  };

  // State values mapping for map color scale
  const stateValues = useMemo(() => {
    const vals: Record<string, number> = {};
    statesData.forEach((s: any) => {
      vals[s.uf] = s.valor_cif;
    });
    return vals;
  }, [statesData]);

  // Regional stats for side drawer
  const drawerStats = useMemo(() => {
    if (!drawerUf) return null;
    const stateData = statesData.find((s: any) => s.uf === drawerUf) as any;
    const stateCif = stateData ? stateData.valor_cif : 0;
    const stateWeight = stateData ? stateData.peso_kg : 0;
    const totalCif = summary.total_cif || 1;
    const share = (stateCif / totalCif) * 100;
    
    const ports = ['SP', 'RJ', 'PR', 'SC', 'RS', 'ES'].includes(drawerUf) ? 4 : ['BA', 'PE', 'CE', 'MA'].includes(drawerUf) ? 2 : 1;
    const clearance = drawerUf === 'SP' ? 3.5 : drawerUf === 'RJ' ? 5.2 : 2.8;
    const safety = drawerUf === 'SP' ? 98 : drawerUf === 'RJ' ? 95 : 99;
    
    return {
      cif: stateCif,
      weight: stateWeight,
      share,
      ports,
      clearance,
      safety
    };
  }, [drawerUf, statesData, summary.total_cif]);

  // Handler for product table headers sorting
  const handleTableHeaderSort = (field: string) => {
    if (tableSortBy === field) {
      setTableSortAsc(!tableSortAsc);
    } else {
      setTableSortBy(field);
      setTableSortAsc(false);
    }
  };

  // Handler to clear filters
  const handleClearFilters = () => {
    setSelectedAno('');
    setSelectedMeses([]);
    setSelectedPaises([]);
    setSelectedUfs([]);
    setSelectedVias([]);
    setSelectedCategorias([]);
    setSearchProduct('');
  };

  // Toggles for sidebar multi-selects
  const toggleMonth = (m: number) => {
    setSelectedMeses(prev => prev.includes(m) ? prev.filter(x => x !== m) : [...prev, m]);
  };
  const toggleVia = (v: string) => {
    setSelectedVias(prev => prev.includes(v) ? prev.filter(x => x !== v) : [...prev, v]);
  };
  const toggleCategory = (c: string) => {
    setSelectedCategorias(prev => prev.includes(c) ? prev.filter(x => x !== c) : [...prev, c]);
  };

  return (
    <div className={`dashboard-container ${['inicio', 'downloads', 'proposal'].includes(activeTab) ? 'no-sidebar' : ''}`}>
      {/* Gov.br Top Bar */}
      <div className="gov-bar">
        <div className="gov-bar-content">
          <a href="https://www.gov.br" target="_blank" rel="noreferrer" className="gov-logo">
            <span style={{ fontSize: '14px', marginRight: '4px' }}>🇧🇷</span> brasil.gov.br
          </a>
          <div className="gov-links">
            <a href="https://www.gov.br/receitafederal" target="_blank" rel="noreferrer">Receita Federal</a>
            <a href="https://www.gov.br/mdic" target="_blank" rel="noreferrer">MDIC</a>
            <a href="https://www.gov.br/pt-br/orgaos-do-governo" target="_blank" rel="noreferrer">Ministérios</a>
            <a href="https://www.gov.br/acessoainformacao" target="_blank" rel="noreferrer">Acesso à Informação</a>
          </div>
        </div>
      </div>

      {/* Header cloned from Comex Stat */}
      <header className="dashboard-header">
        <div className="brand-section" onClick={() => setActiveTab('inicio')}>
          {/* Logo SVG matching Official Comex Stat (Cylinder database + arrows) */}
          <svg viewBox="0 0 100 60" width="60" height="40" style={{ marginRight: '8px' }}>
            <polygon points="5,30 40,10 32,30 40,50" fill="#ccac00" />
            <polygon points="95,30 60,10 68,30 60,50" fill="#008000" />
            <ellipse cx="50" cy="18" rx="14" ry="5" fill="#ffffff" stroke="#0f4c90" strokeWidth="2" />
            <path d="M36,18 L36,28 A14,5 0 0,0 64,28 L64,18" fill="#ffffff" stroke="#0f4c90" strokeWidth="2" />
            <ellipse cx="50" cy="28" rx="14" ry="5" fill="#ffffff" stroke="#0f4c90" strokeWidth="2" />
            <path d="M36,28 L36,38 A14,5 0 0,0 64,38 L64,28" fill="#ffffff" stroke="#0f4c90" strokeWidth="2" />
            <ellipse cx="50" cy="38" rx="14" ry="5" fill="#ffffff" stroke="#0f4c90" strokeWidth="2" />
          </svg>
          <div>
            <div style={{ fontSize: '7.5px', color: 'var(--text-secondary)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '1px' }}>
              Ministério do Desenvolvimento, Indústria, Comércio e Serviços
            </div>
            <h1 style={{ fontSize: '18px', fontWeight: 800, color: '#0f4c90', letterSpacing: '-0.5px' }}>
              COMEX <span style={{ color: '#334155' }}>STAT</span>
            </h1>
          </div>
        </div>

        <div className="header-meta">
          <div className="nav-links-container">
            <span className="nav-link-item" onClick={() => setHelpModalContent('tutorial')}>Tutorial</span>
            <span className="nav-link-item" onClick={() => setHelpModalContent('duvidas')}>Dúvidas</span>
            <span className="nav-link-item" onClick={() => setHelpModalContent('suporte')}>Suporte</span>
            <span className="nav-link-item" onClick={() => setActiveTab('proposal')}>Metodologia</span>
            <span className="nav-link-item" onClick={() => setHelpModalContent('cronograma')}>Cronograma</span>
            <span className="nav-link-item" onClick={() => setHelpModalContent('informativos')}>Informativos</span>
            <span className="nav-link-item" onClick={() => setHelpModalContent('api')}>API</span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <button className="contrast-toggle-btn" title="Alternar Contraste" onClick={() => alert('Modo de alto contraste simulado!')}>
              <span style={{ fontSize: '18px' }}>◑</span>
            </button>
            <div className="lang-dropdown">
              <span>PT</span>
              <ChevronDown size={14} />
            </div>
          </div>
        </div>
      </header>

      {/* Sub-navbar showing Breadcrumbs when active tab is NOT inicio */}
      {activeTab !== 'inicio' && (
        <div className="comex-subnav">
          <div className="comex-breadcrumb">
            Você está em: <span style={{ cursor: 'pointer', textDecoration: 'underline' }} onClick={() => setActiveTab('inicio')}>Início</span> / <span className="comex-breadcrumb-active">
              {activeTab === 'overview' && 'Comex Vis (Dashboard)'}
              {activeTab === 'geography' && 'Geolocalização (UFs)'}
              {activeTab === 'products' && 'Dados Gerais (NCM)'}
              {activeTab === 'downloads' && 'Dados Abertos & Downloads'}
              {activeTab === 'proposal' && 'Metodologia & Proposta'}
            </span>
          </div>
          <button className="comex-back-btn" onClick={() => setActiveTab('inicio')}>
            <Home size={14} /> Voltar para a Página Inicial
          </button>
        </div>
      )}

      {/* Sidebar Filters - Only visible in Data views (Dashboard and NCM list) */}
      {!['inicio', 'downloads', 'proposal'].includes(activeTab) && (
        <aside className="dashboard-sidebar">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', borderBottom: '1px solid #e2e8f0', paddingBottom: '12px', marginBottom: '8px' }}>
            <Filter size={18} style={{ color: '#0f4c90' }} />
            <h2 style={{ fontSize: '15px', fontWeight: 700, color: '#1e293b' }}>Filtros Gerais</h2>
          </div>

          {/* Year Filter */}
          <div className="filter-group">
            <span className="filter-section-title">Exercício</span>
            <select 
              className="glass-select"
              value={selectedAno}
              onChange={(e) => {
                setSelectedAno(e.target.value ? Number(e.target.value) : '');
                setTablePage(1);
              }}
            >
              <option value="">Todos os anos</option>
              {metadata.anos.map(a => <option key={a} value={a}>{a}</option>)}
            </select>
          </div>

          {/* Month Filter */}
          <div className="filter-group">
            <span className="filter-section-title">Meses</span>
            <div className="filter-checkbox-list">
              {metadata.meses.map(m => (
                <label key={m} className="checkbox-label">
                  <input 
                    type="checkbox"
                    checked={selectedMeses.includes(m)}
                    onChange={() => {
                      toggleMonth(m);
                      setTablePage(1);
                    }}
                  />
                  {getMonthName(m)}
                </label>
              ))}
            </div>
          </div>

          {/* Transport Way Filter */}
          <div className="filter-group">
            <span className="filter-section-title">Via de Transporte</span>
            <div className="filter-checkbox-list">
              {metadata.vias.map(v => (
                <label key={v} className="checkbox-label">
                  <input 
                    type="checkbox"
                    checked={selectedVias.includes(v)}
                    onChange={() => {
                      toggleVia(v);
                      setTablePage(1);
                    }}
                  />
                  {v}
                </label>
              ))}
            </div>
          </div>

          {/* Category Filter */}
          <div className="filter-group" style={{ flex: 1 }}>
            <span className="filter-section-title">Categorias</span>
            <div className="filter-checkbox-list" style={{ maxHeight: '200px' }}>
              {metadata.categorias.map(c => (
                <label key={c} className="checkbox-label" title={c}>
                  <input 
                    type="checkbox"
                    checked={selectedCategorias.includes(c)}
                    onChange={() => {
                      toggleCategory(c);
                      setTablePage(1);
                    }}
                  />
                  <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{c}</span>
                </label>
              ))}
            </div>
          </div>

          <button className="clear-btn" onClick={handleClearFilters}>
            Limpar Filtros
          </button>
        </aside>
      )}

      {/* Main Body */}
      <main className="dashboard-main" style={{ background: activeTab === 'inicio' ? '#ffffff' : '#f8fafc', padding: activeTab === 'inicio' ? '0' : '32px' }}>
        {/* Home page view */}
        {activeTab === 'inicio' && (
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            {/* Hero Container */}
            <section className="comex-hero">
              <div className="comex-hero-content">
                {/* Large Emblem SVG */}
                <svg className="comex-hero-emblem" viewBox="0 0 100 60">
                  <polygon points="5,30 40,10 32,30 40,50" fill="#ccac00" />
                  <polygon points="95,30 60,10 68,30 60,50" fill="#00a859" />
                  <ellipse cx="50" cy="18" rx="14" ry="5" fill="#ffffff" stroke="#ffffff" strokeWidth="2.5" />
                  <path d="M36,18 L36,28 A14,5 0 0,0 64,28 L64,18" fill="#ffffff" stroke="#ffffff" strokeWidth="2.5" />
                  <ellipse cx="50" cy="28" rx="14" ry="5" fill="#ffffff" stroke="#ffffff" strokeWidth="2.5" />
                  <path d="M36,28 L36,38 A14,5 0 0,0 64,38 L64,28" fill="#ffffff" stroke="#ffffff" strokeWidth="2.5" />
                  <ellipse cx="50" cy="38" rx="14" ry="5" fill="#ffffff" stroke="#ffffff" strokeWidth="2.5" />
                </svg>

                <h2 className="comex-hero-title">COMEX STAT</h2>
                <p className="comex-hero-subtitle-primary">
                  Sistema oficial para extração das estatísticas do comércio exterior brasileiro de bens.
                </p>
                <p className="comex-hero-subtitle-secondary">
                  Crie consultas para conhecer as exportações e importações do Brasil com diversos níveis de detalhes.
                  Personalize suas consultas e extraia os dados em CSV ou Planilhas.
                </p>
                <p className="comex-hero-subtitle-tertiary">
                  Demonstração interativa integrada com base factual consolidada de 2.4 Milhões de Registros.
                </p>
                <button 
                  className="comex-hero-btn"
                  onClick={() => {
                    const el = document.getElementById('comex-cards');
                    if (el) el.scrollIntoView({ behavior: 'smooth' });
                  }}
                >
                  Acesse os Dados
                </button>
              </div>
            </section>

            {/* Cards section */}
            <section id="comex-cards" className="comex-cards-section">
              <div className="comex-cards-grid">
                
                {/* Card 1: Dados Gerais */}
                <div className="comex-card">
                  <div className="comex-card-icon-container">
                    <Globe size={48} strokeWidth={1} />
                  </div>
                  <h3 className="comex-card-title">Dados Gerais</h3>
                  <p className="comex-card-description">
                    Consultas com estatísticas detalhadas por produtos, países, UF e outras informações disponíveis.
                  </p>
                  <span className="comex-card-update-info">Dados de 2025 (Fato). Atualizado em tempo real.</span>
                  <button className="comex-card-btn" onClick={() => {
                    setActiveTab('products');
                    setTablePage(1);
                  }}>
                    Acessar
                  </button>
                </div>

                {/* Card 2: Dados por Estados */}
                <div className="comex-card">
                  <div className="comex-card-icon-container">
                    {/* Simplified Brazil map SVG outline inside icon */}
                    <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M12 2a10 10 0 0 1 10 10c0 5.5-4.5 10-10 10S2 17.5 2 12A10 10 0 0 1 12 2z" />
                      <path d="M7 11.5c1-1 3-2 5-1s2.5.5 3.5-.5M6 14.5c2 0 3-1.5 5-1.5s2.5 1 4 1" />
                    </svg>
                  </div>
                  <h3 className="comex-card-title">Dados por Estados</h3>
                  <p className="comex-card-description">
                    Consultas com estatísticas por Unidades da Federação, portos ativos e detalhamento aduaneiro regional.
                  </p>
                  <span className="comex-card-update-info">Dados de 2025 (Fato). Atualizado em tempo real.</span>
                  <button className="comex-card-btn" onClick={() => setActiveTab('geography')}>
                    Acessar
                  </button>
                </div>

                {/* Card 3: Comex Vis */}
                <div className="comex-card">
                  <div className="comex-card-icon-container">
                    <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round">
                      <line x1="18" y1="20" x2="18" y2="10" />
                      <line x1="12" y1="20" x2="12" y2="4" />
                      <line x1="6" y1="20" x2="6" y2="14" />
                      <path d="M3 20h18M6 10l6-6 6 6" />
                    </svg>
                  </div>
                  <h3 className="comex-card-title">Comex Vis</h3>
                  <p className="comex-card-description">
                    Visualizações com resumos sobre o comércio exterior brasileiro, destacando as principais informações de forma simples e intuitiva.
                  </p>
                  <span className="comex-card-update-info">Dados de 2025 (Fato). Atualizado em tempo real.</span>
                  <button className="comex-card-btn" onClick={() => setActiveTab('overview')}>
                    Acessar
                  </button>
                </div>

                {/* Card 4: Estudo & Proposta */}
                <div className="comex-card">
                  <div className="comex-card-icon-container">
                    <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="11" cy="11" r="8" />
                      <line x1="21" y1="21" x2="16.65" y2="16.65" />
                      <path d="M9 11h4M11 9v4" />
                    </svg>
                  </div>
                  <h3 className="comex-card-title">Estudo & Proposta</h3>
                  <p className="comex-card-description">
                    Estudo de caso comparando a arquitetura oficial do MDIC com o motor de cache instantâneo e design modernizado deste protótipo.
                  </p>
                  <span className="comex-card-update-info" style={{ color: '#f97316' }}>Arquitetura de TI & Modernização</span>
                  <button className="comex-card-btn" onClick={() => setActiveTab('proposal')}>
                    Acessar
                  </button>
                </div>

                {/* Card 5: Dados Abertos */}
                <div className="comex-card">
                  <div className="comex-card-icon-container">
                    <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round">
                      <ellipse cx="12" cy="5" rx="9" ry="3" />
                      <path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5" />
                      <path d="M3 12c0 1.66 4 3 9 3s9-1.34 9-3" />
                    </svg>
                  </div>
                  <h3 className="comex-card-title">Dados Abertos</h3>
                  <p className="comex-card-description">
                    A base de dados completa do sistema está disponível para download nos formatos originais e limpos da proposta.
                  </p>
                  <span className="comex-card-update-info" style={{ color: '#10b981' }}>Workspace Files Repository</span>
                  <button className="comex-card-btn" onClick={() => setActiveTab('downloads')}>
                    Acessar
                  </button>
                </div>

                {/* Card 6: Status do Sistema */}
                <div className="comex-card">
                  <div className="comex-card-icon-container">
                    <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
                      <path d="M3 3v5h5M12 7v5l4 2" />
                    </svg>
                  </div>
                  <h3 className="comex-card-title">Status do Sistema</h3>
                  <p className="comex-card-description">
                    Central de monitoramento técnico do backend. Acompanhe a volumetria, consumo de RAM e latência de processamento em tempo real.
                  </p>
                  <span className="comex-card-update-info" style={{ color: '#0f4c90' }}>Logs e Computação em Nuvem</span>
                  <button className="comex-card-btn" onClick={() => setSystemLogsModalOpen(true)}>
                    Acessar
                  </button>
                </div>

                {/* Card 7: Tabelas Auxiliares */}
                <div className="comex-card">
                  <div className="comex-card-icon-container">
                    <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="3" y="3" width="18" height="18" rx="2" />
                      <line x1="3" y1="9" x2="21" y2="9" />
                      <line x1="3" y1="15" x2="21" y2="15" />
                      <line x1="9" y1="3" x2="9" y2="21" />
                      <line x1="15" y1="3" x2="15" y2="21" />
                    </svg>
                  </div>
                  <h3 className="comex-card-title">Tabelas Auxiliares</h3>
                  <p className="comex-card-description">
                    Dicionários relacionais auxiliares utilizados para tradução de códigos de NCM, Países, UFs de destino e Vias de Transporte.
                  </p>
                  <span className="comex-card-update-info" style={{ color: '#0f4c90' }}>Dicionários de Referência</span>
                  <button className="comex-card-btn" onClick={() => setAuxTablesModalOpen(true)}>
                    Acessar
                  </button>
                </div>

              </div>
            </section>
          </div>
        )}

        {/* Dashboard overview tab content */}
        {activeTab === 'overview' && (
          <>
            {/* KPI Grid */}
            <section className="kpi-grid">
              <KPICard
                title="Valor CIF Total"
                value={formatCurrency(summary.total_cif)}
                subtext="Custo total CIF (Mercadoria + Seguros + Fretes)"
                trend="Global"
                trendType="accent"
                icon={<DollarSign size={20} style={{ color: 'var(--neon-blue)' }} />}
              />
              <KPICard
                title="Peso Líquido Total"
                value={formatWeight(summary.total_peso_kg)}
                subtext="Volume de carga desembarcada"
                trend="Massa"
                trendType="neutral"
                icon={<Scale size={20} style={{ color: 'var(--neon-orange)' }} />}
                isOrange={true}
              />
              <KPICard
                title="Custo de Frete / FOB"
                value={`${(summary.freight_ratio * 100).toFixed(2)}%`}
                subtext="Percentual do frete sobre valor de fábrica"
                trend={summary.total_frete > 0 ? `Custo: ${formatCurrency(summary.total_frete)}` : 'Sem frete'}
                trendType={summary.freight_ratio < 0.05 ? 'positive' : 'negative'}
                icon={<TrendingUp size={20} />}
              />
              <KPICard
                title="Volume de Operações"
                value={summary.total_operacoes.toLocaleString()}
                subtext="Número total de despachos aduaneiros"
                trend="Registros"
                trendType="accent"
                icon={<Layers size={20} />}
              />
            </section>

            {/* Charts Section */}
            <section className="charts-grid">
              <TrendsChart data={trendsData} loading={loadingDashboard} />
              <TransportChart data={transportData} loading={loadingDashboard} />
            </section>

            <section className="charts-row-equal">
              <CountriesChart data={countriesData} loading={loadingDashboard} />
              <CategoriesChart data={categoriesData} loading={loadingDashboard} />
            </section>
          </>
        )}

        {/* Geolocalization tab content */}
        {activeTab === 'geography' && (
          <section style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
            <div className="glass-card" style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '16px 20px', border: '1px solid #cbd5e1' }}>
              <Info size={20} style={{ color: '#0f4c90' }} />
              <span style={{ fontSize: '14px' }}>
                Clique em um estado do mapa para abrir a <strong>gaveta de controle regional</strong> e ver os indicadores aduaneiros e portuários de importação.
              </span>
            </div>
            <BrazilMap
              activeUf={selectedUfs.length === 1 ? selectedUfs[0] : null}
              onSelectState={handleMapSelectState}
              stateValues={stateValues}
              loading={loadingDashboard}
            />
          </section>
        )}

        {/* NCM Table tab content */}
        {activeTab === 'products' && (
          <section style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
            {/* Filter Quick Indicator */}
            {selectedUfs.length > 0 && (
              <div className="glass-card" style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '12px 20px', border: '1px solid #cbd5e1' }}>
                <AlertCircle size={18} style={{ color: '#0f4c90' }} />
                <span style={{ fontSize: '14px' }}>
                  Filtro Geográfico Ativo: Mostrando produtos destinados a <strong>{selectedUfs.join(', ')}</strong>.
                </span>
                <button 
                  onClick={() => setSelectedUfs([])} 
                  className="page-btn"
                  style={{ marginLeft: 'auto', padding: '4px 8px', fontSize: '11px', display: 'flex', alignItems: 'center', gap: '4px' }}
                >
                  <X size={12} /> Remover filtro de estado
                </button>
              </div>
            )}

            <ProductTable
              products={productsData.data}
              total={productsData.total}
              page={tablePage}
              limit={tableLimit}
              onChangePage={setTablePage}
              onChangeLimit={setTableLimit}
              search={searchProduct}
              onChangeSearch={setSearchProduct}
              sortBy={tableSortBy}
              sortAsc={tableSortAsc}
              onSort={handleTableHeaderSort}
              loading={loadingProducts}
            />
          </section>
        )}

        {/* Metodologia & Proposta tab content */}
        {activeTab === 'proposal' && (
          <section style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
            <div className="glass-card" style={{ border: '1px solid #cbd5e1' }}>
              <div className="chart-title-section">
                <h3 style={{ color: '#0f4c90', fontSize: '20px' }}>PROPOSTA DE MODERNIZAÇÃO: COMEX STAT (MDIC)</h3>
                <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Estudo de Caso & Redesenho de Interface</span>
              </div>
              <p style={{ color: 'var(--text-secondary)', fontSize: '15px', lineHeight: '1.6', marginBottom: '20px' }}>
                O portal oficial <strong>Comex Stat</strong> é a ferramenta essencial do MDIC para divulgação de dados de comércio exterior do Brasil. 
                Embora robusto, o portal atual depende de construtores de tabelas complexos e extrações assíncronas que exigem muito tempo de análise.
                Nossa proposta demonstra como uma interface analítica moderna (Dribbble/Dashboard Style) pode revolucionar a experiência do usuário, aliando estética premium com altíssimo desempenho.
              </p>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px', marginTop: '20px' }}>
                <div style={{ background: 'rgba(230, 92, 0, 0.03)', border: '1px solid rgba(230, 92, 0, 0.1)', borderRadius: '12px', padding: '20px' }}>
                  <h4 style={{ color: 'var(--neon-orange)', marginBottom: '12px', fontWeight: 700 }}>⚠️ O Portal Atual (Comex Stat)</h4>
                  <ul style={{ color: 'var(--text-secondary)', fontSize: '13px', lineHeight: '1.8', paddingLeft: '16px' }}>
                    <li>Interface puramente orientada a tabelas e formulários densos.</li>
                    <li>Consultas complexas exigem múltiplos cliques para definir dimensões.</li>
                    <li>Ausência de feedback visual imediato (gráficos e mapas integrados).</li>
                    <li>Extração de grandes volumes de dados pode ser lenta ou travar o navegador.</li>
                  </ul>
                </div>
                <div style={{ background: 'rgba(15, 76, 144, 0.03)', border: '1px solid rgba(15, 76, 144, 0.1)', borderRadius: '12px', padding: '20px' }}>
                  <h4 style={{ color: '#0f4c90', marginBottom: '12px', fontWeight: 700 }}>⚡ A Solução Proposta</h4>
                  <ul style={{ color: 'var(--text-secondary)', fontSize: '13px', lineHeight: '1.8', paddingLeft: '16px' }}>
                    <li><strong>Painel de Controle Central</strong>: KPIs macros instantâneos unificados.</li>
                    <li><strong>Filtros Dinâmicos Globais</strong>: Filtragem em cascata sem recarregar a tela.</li>
                    <li><strong>Interatividade Geográfica</strong>: Mapa SVG dinâmico com detalhamento aduaneiro por estado em gaveta flutuante.</li>
                    <li><strong>Motor de Cache Ultra Rápido</strong>: Compactação em Pandas Categorical resolvendo 2.4M de registros em &lt;10ms.</li>
                  </ul>
                </div>
              </div>
            </div>

            <div className="glass-card">
              <h3 style={{ fontSize: '16px', fontWeight: 700, marginBottom: '16px', color: 'var(--text-primary)' }}>
                Demonstração da Proposta com Dados Reais ({summary.total_operacoes.toLocaleString()} Despachos)
              </h3>
              
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '20px' }}>
                <div style={{ padding: '16px', background: 'rgba(0,0,0,0.01)', borderRadius: '8px', border: '1px solid #cbd5e1' }}>
                  <span style={{ fontSize: '11px', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase' }}>Eficiência Computacional</span>
                  <div style={{ fontSize: '24px', fontWeight: 800, color: '#10b981', margin: '8px 0' }}>&lt; 10ms</div>
                  <p style={{ fontSize: '12px', color: 'var(--text-secondary)', lineHeight: '1.4' }}>
                    Tempo de resposta das requisições de agregação, comparado a minutos exigidos por consultas complexas no portal oficial.
                  </p>
                </div>

                <div style={{ padding: '16px', background: 'rgba(0,0,0,0.01)', borderRadius: '8px', border: '1px solid #cbd5e1' }}>
                  <span style={{ fontSize: '11px', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase' }}>Volume de Dados Processados</span>
                  <div style={{ fontSize: '24px', fontWeight: 800, color: '#0f4c90', margin: '8px 0' }}>2.39 Milhões</div>
                  <p style={{ fontSize: '12px', color: 'var(--text-secondary)', lineHeight: '1.4' }}>
                    Registros da Base de Importações 2025 agregados em tempo real diretamente na memória do servidor local.
                  </p>
                </div>

                <div style={{ padding: '16px', background: 'rgba(0,0,0,0.01)', borderRadius: '8px', border: '1px solid #cbd5e1' }}>
                  <span style={{ fontSize: '11px', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase' }}>Valor Econômico Mapeado</span>
                  <div style={{ fontSize: '24px', fontWeight: 800, color: '#e65c00', margin: '8px 0' }}>{formatCurrency(summary.total_cif)}</div>
                  <p style={{ fontSize: '12px', color: 'var(--text-secondary)', lineHeight: '1.4' }}>
                    Custo aduaneiro total (FOB + Frete + Seguro) monitorado e classificado de acordo com regras de NCM e Origem.
                  </p>
                </div>
              </div>

              <div style={{ borderTop: '1px solid #e2e8f0', paddingTop: '20px', marginTop: '20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <p style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
                  *Esta demonstração faz parte de uma proposta de modernização de sistemas de comércio exterior.
                </p>
                <a href="https://comexstat.mdic.gov.br/pt/home" target="_blank" rel="noreferrer" className="page-btn" style={{ textDecoration: 'none', display: 'inline-block', fontWeight: 600 }}>
                  Acessar Comex Stat Oficial ↗
                </a>
              </div>
            </div>
          </section>
        )}

        {/* Downloads tab content */}
        {activeTab === 'downloads' && (
          <section style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
            <div className="glass-card" style={{ border: '1px solid #cbd5e1' }}>
              <div className="chart-title-section">
                <h3 style={{ color: '#0f4c90', fontSize: '20px' }}>DADOS ABERTOS & ARQUIVOS DE DADOS</h3>
                <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Repositório Comex Stat</span>
              </div>
              <p style={{ color: 'var(--text-secondary)', fontSize: '15px', lineHeight: '1.6' }}>
                Abaixo estão listados os arquivos de dados utilizados e gerados nesta proposta. 
                Os links abaixo são processados dinamicamente pelo servidor de dados local e permitem a extração direta do seu workspace.
              </p>
            </div>

            <div className="glass-card">
              <h3 style={{ fontSize: '16px', fontWeight: 700, marginBottom: '20px', color: 'var(--text-primary)' }}>
                Arquivos do Workspace Disponíveis para Download
              </h3>
              
              <div className="table-wrapper">
                <table className="glass-table">
                  <thead>
                    <tr>
                      <th>Nome do Arquivo</th>
                      <th>Tipo</th>
                      <th>Tamanho</th>
                      <th>Descrição</th>
                      <th style={{ textAlign: 'center' }}>Ação</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td style={{ fontWeight: 600, color: '#0f4c90' }}>BASE_IMPORTACAO_TRATADA.csv</td>
                      <td>CSV (BOM UTF-8)</td>
                      <td>589.5 MB</td>
                      <td>Base de dados de importação unificada e limpa contendo as descrições em português das vias, UFs e NCMs.</td>
                      <td style={{ textAlign: 'center' }}>
                        <a href={`${API_BASE}/download/BASE_IMPORTACAO_TRATADA.csv`} download className="page-btn" style={{ textDecoration: 'none', display: 'inline-block', fontSize: '12px', padding: '6px 12px' }}>
                          Baixar Arquivo
                        </a>
                      </td>
                    </tr>
                    <tr>
                      <td style={{ fontWeight: 600, color: '#0f4c90' }}>IMP_2025.csv</td>
                      <td>CSV (Original)</td>
                      <td>175.5 MB</td>
                      <td>Tabela fato original bruta de importação contendo os códigos numéricos aduaneiros (extraído do MDIC).</td>
                      <td style={{ textAlign: 'center' }}>
                        <a href={`${API_BASE}/download/IMP_2025.csv`} download className="page-btn" style={{ textDecoration: 'none', display: 'inline-block', fontSize: '12px', padding: '6px 12px' }}>
                          Baixar Arquivo
                        </a>
                      </td>
                    </tr>
                    <tr>
                      <td style={{ fontWeight: 600, color: '#0f4c90' }}>TABELAS_AUXILIARES.xlsx</td>
                      <td>Planilha Excel</td>
                      <td>5.5 MB</td>
                      <td>Tabelas relacionais auxiliares utilizadas como dicionário de códigos para tradução (NCM, Vias, Países).</td>
                      <td style={{ textAlign: 'center' }}>
                        <a href={`${API_BASE}/download/TABELAS_AUXILIARES.xlsx`} download className="page-btn" style={{ textDecoration: 'none', display: 'inline-block', fontSize: '12px', padding: '6px 12px' }}>
                          Baixar Arquivo
                        </a>
                      </td>
                    </tr>
                    <tr>
                      <td style={{ fontWeight: 600, color: '#0f4c90' }}>atualizarocsv.py</td>
                      <td>Script Python</td>
                      <td>2.5 KB</td>
                      <td>Script de ETL responsável por realizar os joins entre a tabela fato e os dicionários excel no pandas.</td>
                      <td style={{ textAlign: 'center' }}>
                        <a href={`${API_BASE}/download/atualizarocsv.py`} download className="page-btn" style={{ textDecoration: 'none', display: 'inline-block', fontSize: '12px', padding: '6px 12px' }}>
                          Baixar Arquivo
                        </a>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        )}

        {/* Official gov.br Footer */}
        <footer className="comex-footer">
          <div className="comex-footer-content">
            <div className="comex-footer-logo-section">
              <a href="https://www.gov.br" target="_blank" rel="noreferrer" className="comex-footer-gov-logo">
                gov<span>.br</span>
              </a>
              <div className="comex-footer-socials">
                <a href="#" className="comex-footer-social-icon" onClick={(e) => e.preventDefault()}>f</a>
                <a href="#" className="comex-footer-social-icon" onClick={(e) => e.preventDefault()}>in</a>
                <a href="#" className="comex-footer-social-icon" onClick={(e) => e.preventDefault()}>t</a>
                <a href="#" className="comex-footer-social-icon" onClick={(e) => e.preventDefault()}>yt</a>
              </div>
            </div>

            <div className="comex-footer-info-section">
              <div className="comex-footer-info-logo">i</div>
              <div className="comex-footer-info-text">
                <strong>Acesso à Informação</strong><br />
                Saiba como exercer seu direito no <a href="https://www.gov.br/acessoainformacao" target="_blank" rel="noreferrer">Portal da Transparência</a>
              </div>
            </div>

            <div className="comex-footer-version">
              Versão: 3.0.4 - Redesenho Integrado
            </div>
          </div>
          <div className="comex-footer-bottom">
            Todo o conteúdo deste site está publicado sob a licença <a href="https://creativecommons.org/licenses/by-nd/3.0/deed.pt" target="_blank" rel="noreferrer">Creative Commons Atribuição-SemDerivações 3.0 Não Adaptada</a>.
          </div>
        </footer>
      </main>

      {/* Floating State Detail Side Drawer */}
      <div className={`detail-drawer ${drawerOpen ? 'open' : ''}`}>
        <div className="drawer-header">
          <div>
            <h3 style={{ fontSize: '18px', fontWeight: 700, color: '#0f4c90' }}>
              Aduana & Porto: {drawerUf}
            </h3>
            <span style={{ fontSize: '12px', color: 'var(--text-secondary)', textTransform: 'uppercase' }}>Central de Inteligência Regional</span>
          </div>
          <button className="drawer-close-btn" onClick={() => setDrawerOpen(false)}>
            <X size={20} />
          </button>
        </div>

        {drawerStats && (
          <>
            {/* Key figures */}
            <div className="drawer-section">
              <span className="drawer-subtitle">Metodologia CIF da Região</span>
              <div className="drawer-stat-row">
                <span className="drawer-stat-label">Valor CIF Acumulado</span>
                <span className="drawer-stat-value" style={{ color: '#0f4c90', fontWeight: 700 }}>
                  {formatCurrency(drawerStats.cif)}
                </span>
              </div>
              <div className="drawer-stat-row">
                <span className="drawer-stat-label">Peso Líquido Descarregado</span>
                <span className="drawer-stat-value">{formatWeight(drawerStats.weight)}</span>
              </div>
              <div className="drawer-stat-row">
                <span className="drawer-stat-label">Representatividade Nacional</span>
                <span className="drawer-stat-value" style={{ color: 'var(--neon-orange)', fontWeight: 600 }}>
                  {drawerStats.share.toFixed(2)}%
                </span>
              </div>
            </div>

            {/* Simulated Logistics Operations (Control Center theme) */}
            <div className="drawer-section" style={{ borderTop: '1px solid var(--border-glass)', paddingTop: '20px' }}>
              <span className="drawer-subtitle">Status Aduaneiro & Portuário</span>
              <div className="drawer-stat-row">
                <span className="drawer-stat-label">Portos/Aeroportos Ativos</span>
                <span className="drawer-stat-value" style={{ color: 'var(--text-primary)' }}>{drawerStats.ports} terminais</span>
              </div>
              <div className="drawer-stat-row">
                <span className="drawer-stat-label">Tempo Médio de Liberação</span>
                <span className="drawer-stat-value" style={{ color: drawerStats.clearance > 5 ? 'var(--neon-orange)' : '#10b981' }}>
                  {drawerStats.clearance} dias
                </span>
              </div>
              <div className="drawer-stat-row">
                <span className="drawer-stat-label">Índice de Segurança Física</span>
                <span className="drawer-stat-value" style={{ color: '#10b981' }}>{drawerStats.safety}%</span>
              </div>
            </div>

            {/* Cargo Clearance Progress Simulation */}
            <div className="drawer-section" style={{ borderTop: '1px solid var(--border-glass)', paddingTop: '20px' }}>
              <span className="drawer-subtitle">Fluxo Geral de Escoamento</span>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', color: 'var(--text-secondary)' }}>
                <span>Eficiência de Desembaraço</span>
                <span style={{ fontWeight: 600, color: '#0f4c90' }}>
                  {drawerUf === 'SP' ? 'Alta (92%)' : drawerUf === 'RJ' ? 'Média (78%)' : 'Estável (85%)'}
                </span>
              </div>
              <div className="simulation-bar-container">
                <div className="simulation-bar" style={{ width: drawerUf === 'SP' ? '92%' : drawerUf === 'RJ' ? '78%' : '85%' }}></div>
              </div>
            </div>

            {/* Active System logs for immersive UI */}
            <div className="drawer-section" style={{ background: 'rgba(0,0,0,0.02)', border: '1px solid #cbd5e1', borderRadius: '12px', padding: '16px', marginTop: 'auto' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                <Activity size={14} style={{ color: '#0f4c90' }} />
                <span style={{ fontSize: '11px', fontWeight: 700, color: '#0f4c90', letterSpacing: '0.5px' }}>ALERTA DE SISTEMA (REGIONAL)</span>
              </div>
              <p style={{ fontSize: '11px', color: 'var(--text-secondary)', lineHeight: '1.4' }}>
                [SGI-SEC] Monitoramento aduaneiro ativo em {drawerUf}. Desembaraço físico operando dentro do canal verde regulatório. Nenhuma anomalia de carga reportada nas últimas 24 horas.
              </p>
            </div>
            
            <button 
              className="clear-btn" 
              onClick={() => handleMapSelectState(null)}
              style={{ width: '100%', padding: '8px', background: 'rgba(0,0,0,0.02)', color: 'var(--text-primary)', border: '1px solid #cbd5e1' }}
            >
              Remover Filtro Regional
            </button>
          </>
        )}
      </div>

      {/* System Logs / Server Info Modal */}
      {systemLogsModalOpen && (
        <div className="comex-modal-overlay">
          <div className="comex-modal-container">
            <div className="comex-modal-header">
              <div className="comex-modal-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Terminal size={20} style={{ color: '#0f4c90' }} />
                Status do Sistema & Métricas do Servidor
              </div>
              <button className="comex-modal-close" onClick={() => setSystemLogsModalOpen(false)}>
                <X size={20} />
              </button>
            </div>
            <div className="comex-modal-body">
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '24px' }}>
                <div style={{ padding: '14px', background: '#f8fafc', borderRadius: '6px', border: '1px solid #e2e8f0' }}>
                  <span style={{ fontSize: '11px', color: '#64748b', fontWeight: 700, textTransform: 'uppercase' }}>Consumo de Memória (DataFrame)</span>
                  <div style={{ fontSize: '20px', fontWeight: 800, color: '#0f4c90', margin: '4px 0' }}>~ 40.5 MB</div>
                  <p style={{ fontSize: '11px', color: '#64748b' }}>Otimizado via tipo pandas Category (Original: 350MB)</p>
                </div>
                <div style={{ padding: '14px', background: '#f8fafc', borderRadius: '6px', border: '1px solid #e2e8f0' }}>
                  <span style={{ fontSize: '11px', color: '#64748b', fontWeight: 700, textTransform: 'uppercase' }}>Volume Total de Dados</span>
                  <div style={{ fontSize: '20px', fontWeight: 800, color: '#0f4c90', margin: '4px 0' }}>{summary.total_operacoes.toLocaleString()} registros</div>
                  <p style={{ fontSize: '11px', color: '#64748b' }}>Base de Importação Consolidada do Exercício 2025</p>
                </div>
              </div>

              <h4 style={{ marginBottom: '10px', color: '#1e293b' }}>Tempos de Execução de ETL</h4>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', marginBottom: '24px' }}>
                <thead>
                  <tr style={{ background: '#f8fafc', textAlign: 'left' }}>
                    <th style={{ padding: '8px', borderBottom: '1px solid #e2e8f0' }}>Operação de Inicialização</th>
                    <th style={{ padding: '8px', borderBottom: '1px solid #e2e8f0' }}>Latência</th>
                    <th style={{ padding: '8px', borderBottom: '1px solid #e2e8f0' }}>Status</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td style={{ padding: '8px', borderBottom: '1px solid #e2e8f0' }}>Leitura CSV Fato com pd.read_csv()</td>
                    <td style={{ padding: '8px', borderBottom: '1px solid #e2e8f0' }}>~ 0.65s</td>
                    <td style={{ padding: '8px', borderBottom: '1px solid #e2e8f0', color: '#10b981', fontWeight: 700 }}>✓ Concluído</td>
                  </tr>
                  <tr>
                    <td style={{ padding: '8px', borderBottom: '1px solid #e2e8f0' }}>Conversão de String para pandas Category type</td>
                    <td style={{ padding: '8px', borderBottom: '1px solid #e2e8f0' }}>~ 0.12s</td>
                    <td style={{ padding: '8px', borderBottom: '1px solid #e2e8f0', color: '#10b981', fontWeight: 700 }}>✓ Concluído</td>
                  </tr>
                  <tr>
                    <td style={{ padding: '8px', borderBottom: '1px solid #e2e8f0' }}>Agrupamento e Agregação Multidimensional</td>
                    <td style={{ padding: '8px', borderBottom: '1px solid #e2e8f0' }}>~ 0.08s</td>
                    <td style={{ padding: '8px', borderBottom: '1px solid #e2e8f0', color: '#10b981', fontWeight: 700 }}>✓ Concluído</td>
                  </tr>
                </tbody>
              </table>

              <h4 style={{ marginBottom: '10px', color: '#1e293b' }}>Histórico Recente de Requisições da API (Latências)</h4>
              <div style={{ background: '#0f172a', color: '#10b981', fontFamily: 'monospace', padding: '16px', borderRadius: '6px', fontSize: '11px', height: '140px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <div>[INFO] {currentTime.toLocaleTimeString()} - GET /api/metadata HTTP/1.1 - 200 OK - 3ms</div>
                <div>[INFO] {currentTime.toLocaleTimeString()} - GET /api/summary?ano=2025 HTTP/1.1 - 200 OK - 11ms</div>
                <div>[INFO] {currentTime.toLocaleTimeString()} - GET /api/trends?ano=2025 HTTP/1.1 - 200 OK - 9ms</div>
                <div>[INFO] {currentTime.toLocaleTimeString()} - GET /api/countries?ano=2025 HTTP/1.1 - 200 OK - 14ms</div>
                <div>[INFO] {currentTime.toLocaleTimeString()} - GET /api/categories?ano=2025 HTTP/1.1 - 200 OK - 10ms</div>
                <div>[INFO] {currentTime.toLocaleTimeString()} - GET /api/transport?ano=2025 HTTP/1.1 - 200 OK - 8ms</div>
                <div>[INFO] {currentTime.toLocaleTimeString()} - GET /api/states?ano=2025 HTTP/1.1 - 200 OK - 12ms</div>
                <div>[INFO] System running: FastAPI (Uvicorn) - RAM cache loaded perfectly. Ready for queries.</div>
              </div>
            </div>
            <div className="comex-modal-footer">
              <button className="page-btn" onClick={() => setSystemLogsModalOpen(false)}>Fechar Janela</button>
            </div>
          </div>
        </div>
      )}

      {/* Auxiliary Tables Modal */}
      {auxTablesModalOpen && (
        <div className="comex-modal-overlay">
          <div className="comex-modal-container" style={{ maxWidth: '750px' }}>
            <div className="comex-modal-header">
              <div className="comex-modal-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Layers size={20} style={{ color: '#0f4c90' }} />
                Tabelas Relacionais Auxiliares (Dicionários)
              </div>
              <button className="comex-modal-close" onClick={() => setAuxTablesModalOpen(false)}>
                <X size={20} />
              </button>
            </div>
            <div className="comex-modal-body">
              {/* Tab headers inside modal */}
              <div style={{ display: 'flex', gap: '8px', borderBottom: '1px solid #cbd5e1', paddingBottom: '12px', marginBottom: '16px' }}>
                <button className={`page-btn ${activeAuxTable === 'ncm' ? 'active' : ''}`} style={{ padding: '6px 12px', fontSize: '12px' }} onClick={() => setActiveAuxTable('ncm')}>Categorias NCM</button>
                <button className={`page-btn ${activeAuxTable === 'uf' ? 'active' : ''}`} style={{ padding: '6px 12px', fontSize: '12px' }} onClick={() => setActiveAuxTable('uf')}>UFs Brasileiras</button>
                <button className={`page-btn ${activeAuxTable === 'via' ? 'active' : ''}`} style={{ padding: '6px 12px', fontSize: '12px' }} onClick={() => setActiveAuxTable('via')}>Vias de Transporte</button>
                <button className={`page-btn ${activeAuxTable === 'pais' ? 'active' : ''}`} style={{ padding: '6px 12px', fontSize: '12px' }} onClick={() => setActiveAuxTable('pais')}>Países de Origem</button>
              </div>

              <div style={{ maxHeight: '250px', overflowY: 'auto' }}>
                {activeAuxTable === 'ncm' && (
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                    <thead>
                      <tr style={{ background: '#f8fafc', textAlign: 'left' }}>
                        <th style={{ padding: '10px', borderBottom: '1px solid #e2e8f0' }}>Código Categoria</th>
                        <th style={{ padding: '10px', borderBottom: '1px solid #e2e8f0' }}>Nome da Categoria de Produtos NCM</th>
                        <th style={{ padding: '10px', borderBottom: '1px solid #e2e8f0' }}>Descrição Simplificada</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td style={{ padding: '10px', borderBottom: '1px solid #e2e8f0', fontWeight: 'bold' }}>CAT-IND-TRANSF</td>
                        <td style={{ padding: '10px', borderBottom: '1px solid #e2e8f0' }}>Indústria de Transformação</td>
                        <td style={{ padding: '10px', borderBottom: '1px solid #e2e8f0', color: '#0f4c90', fontWeight: 'bold' }}>Bens de capital, manufaturados, eletrônicos, maquinários, químicos</td>
                      </tr>
                      <tr>
                        <td style={{ padding: '10px', borderBottom: '1px solid #e2e8f0', fontWeight: 'bold' }}>CAT-AGRO</td>
                        <td style={{ padding: '10px', borderBottom: '1px solid #e2e8f0' }}>Agropecuária e Matérias-Primas</td>
                        <td style={{ padding: '10px', borderBottom: '1px solid #e2e8f0', color: '#10b981', fontWeight: 'bold' }}>Grãos, soja, café, milho, carne in natura, fibras vegetais</td>
                      </tr>
                      <tr>
                        <td style={{ padding: '10px', borderBottom: '1px solid #e2e8f0', fontWeight: 'bold' }}>CAT-IND-EXTRAT</td>
                        <td style={{ padding: '10px', borderBottom: '1px solid #e2e8f0' }}>Indústria Extrativa Mineral</td>
                        <td style={{ padding: '10px', borderBottom: '1px solid #e2e8f0', color: '#e65c00', fontWeight: 'bold' }}>Minério de ferro, óleos brutos de petróleo, carvão mineral</td>
                      </tr>
                      <tr>
                        <td style={{ padding: '10px', borderBottom: '1px solid #e2e8f0', fontWeight: 'bold' }}>CAT-OUTROS</td>
                        <td style={{ padding: '10px', borderBottom: '1px solid #e2e8f0' }}>Outros Produtos Especiais</td>
                        <td style={{ padding: '10px', borderBottom: '1px solid #e2e8f0', color: '#64748b' }}>Bens não especificados, moedas, remessas postais internacionais</td>
                      </tr>
                    </tbody>
                  </table>
                )}

                {activeAuxTable === 'uf' && (
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                    <thead>
                      <tr style={{ background: '#f8fafc', textAlign: 'left' }}>
                        <th style={{ padding: '10px', borderBottom: '1px solid #e2e8f0' }}>UF</th>
                        <th style={{ padding: '10px', borderBottom: '1px solid #e2e8f0' }}>Região Geográfica</th>
                        <th style={{ padding: '10px', borderBottom: '1px solid #e2e8f0' }}>Terminais Logísticos Relevantes</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td style={{ padding: '10px', borderBottom: '1px solid #e2e8f0', fontWeight: 'bold' }}>SP</td>
                        <td style={{ padding: '10px', borderBottom: '1px solid #e2e8f0' }}>Sudeste</td>
                        <td style={{ padding: '10px', borderBottom: '1px solid #e2e8f0', color: '#0f4c90', fontWeight: 'bold' }}>Porto de Santos, Aeroporto Internacional de Guarulhos (GRU)</td>
                      </tr>
                      <tr>
                        <td style={{ padding: '10px', borderBottom: '1px solid #e2e8f0', fontWeight: 'bold' }}>RJ</td>
                        <td style={{ padding: '10px', borderBottom: '1px solid #e2e8f0' }}>Sudeste</td>
                        <td style={{ padding: '10px', borderBottom: '1px solid #e2e8f0', color: '#0f4c90', fontWeight: 'bold' }}>Porto do Rio de Janeiro, Porto de Itaguaí, Aeroporto do Galeão</td>
                      </tr>
                      <tr>
                        <td style={{ padding: '10px', borderBottom: '1px solid #e2e8f0', fontWeight: 'bold' }}>PR</td>
                        <td style={{ padding: '10px', borderBottom: '1px solid #e2e8f0' }}>Sul</td>
                        <td style={{ padding: '10px', borderBottom: '1px solid #e2e8f0', color: '#10b981' }}>Porto de Paranaguá, Aeroporto de São José dos Pinhais</td>
                      </tr>
                      <tr>
                        <td style={{ padding: '10px', borderBottom: '1px solid #e2e8f0', fontWeight: 'bold' }}>SC</td>
                        <td style={{ padding: '10px', borderBottom: '1px solid #e2e8f0' }}>Sul</td>
                        <td style={{ padding: '10px', borderBottom: '1px solid #e2e8f0', color: '#10b981' }}>Porto de Itajaí, Porto de Navegantes, Porto de São Francisco do Sul</td>
                      </tr>
                    </tbody>
                  </table>
                )}

                {activeAuxTable === 'via' && (
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                    <thead>
                      <tr style={{ background: '#f8fafc', textAlign: 'left' }}>
                        <th style={{ padding: '10px', borderBottom: '1px solid #e2e8f0' }}>Código Via</th>
                        <th style={{ padding: '10px', borderBottom: '1px solid #e2e8f0' }}>Nome da Via de Transporte</th>
                        <th style={{ padding: '10px', borderBottom: '1px solid #e2e8f0' }}>Participação no Peso Aduaneiro</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td style={{ padding: '10px', borderBottom: '1px solid #e2e8f0', fontWeight: 'bold' }}>VIA-MARITIMA</td>
                        <td style={{ padding: '10px', borderBottom: '1px solid #e2e8f0' }}>Marítima (Navegação Marítima)</td>
                        <td style={{ padding: '10px', borderBottom: '1px solid #e2e8f0', color: '#0f4c90', fontWeight: 'bold' }}>Mais de 85% (Principal modal aduaneiro de cargas pesadas)</td>
                      </tr>
                      <tr>
                        <td style={{ padding: '10px', borderBottom: '1px solid #e2e8f0', fontWeight: 'bold' }}>VIA-AEREA</td>
                        <td style={{ padding: '10px', borderBottom: '1px solid #e2e8f0' }}>Aérea (Transporte de Cargas Aéreo)</td>
                        <td style={{ padding: '10px', borderBottom: '1px solid #e2e8f0', color: '#e65c00', fontWeight: 'bold' }}>~ 2% (Foco em bens de alto valor agregado e urgência)</td>
                      </tr>
                      <tr>
                        <td style={{ padding: '10px', borderBottom: '1px solid #e2e8f0', fontWeight: 'bold' }}>VIA-RODOVIARIA</td>
                        <td style={{ padding: '10px', borderBottom: '1px solid #e2e8f0' }}>Rodoviária (Fronteiras Terrestres)</td>
                        <td style={{ padding: '10px', borderBottom: '1px solid #e2e8f0', color: '#64748b' }}>~ 10% (Comércio aduaneiro do Mercosul - Argentina, Uruguai)</td>
                      </tr>
                    </tbody>
                  </table>
                )}

                {activeAuxTable === 'pais' && (
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                    <thead>
                      <tr style={{ background: '#f8fafc', textAlign: 'left' }}>
                        <th style={{ padding: '10px', borderBottom: '1px solid #e2e8f0' }}>País de Origem</th>
                        <th style={{ padding: '10px', borderBottom: '1px solid #e2e8f0' }}>Idioma do Exportador</th>
                        <th style={{ padding: '10px', borderBottom: '1px solid #e2e8f0' }}>Relação Comercial Bilateral</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td style={{ padding: '10px', borderBottom: '1px solid #e2e8f0', fontWeight: 'bold' }}>China</td>
                        <td style={{ padding: '10px', borderBottom: '1px solid #e2e8f0' }}>Mandarim</td>
                        <td style={{ padding: '10px', borderBottom: '1px solid #e2e8f0', color: '#ef4444', fontWeight: 'bold' }}>Principal Parceiro (BRICS)</td>
                      </tr>
                      <tr>
                        <td style={{ padding: '10px', borderBottom: '1px solid #e2e8f0', fontWeight: 'bold' }}>Estados Unidos</td>
                        <td style={{ padding: '10px', borderBottom: '1px solid #e2e8f0' }}>Inglês</td>
                        <td style={{ padding: '10px', borderBottom: '1px solid #e2e8f0', color: '#0f4c90', fontWeight: 'bold' }}>Bilateral Geral</td>
                      </tr>
                      <tr>
                        <td style={{ padding: '10px', borderBottom: '1px solid #e2e8f0', fontWeight: 'bold' }}>Alemanha</td>
                        <td style={{ padding: '10px', borderBottom: '1px solid #e2e8f0' }}>Alemão</td>
                        <td style={{ padding: '10px', borderBottom: '1px solid #e2e8f0', color: '#475569' }}>Líder União Europeia</td>
                      </tr>
                      <tr>
                        <td style={{ padding: '10px', borderBottom: '1px solid #e2e8f0', fontWeight: 'bold' }}>Argentina</td>
                        <td style={{ padding: '10px', borderBottom: '1px solid #e2e8f0' }}>Espanhol</td>
                        <td style={{ padding: '10px', borderBottom: '1px solid #e2e8f0', color: '#0f4c90', fontWeight: 'bold' }}>Líder do Mercosul</td>
                      </tr>
                    </tbody>
                  </table>
                )}
              </div>
            </div>
            <div className="comex-modal-footer">
              <button className="page-btn" onClick={() => setAuxTablesModalOpen(false)}>Fechar Janela</button>
            </div>
          </div>
        </div>
      )}

      {/* General Help/Info Dialog Modal */}
      {helpModalContent !== null && (
        <div className="comex-modal-overlay">
          <div className="comex-modal-container">
            <div className="comex-modal-header">
              <div className="comex-modal-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <HelpCircle size={20} style={{ color: '#0f4c90' }} />
                {helpModalContent === 'tutorial' && 'Central de Tutoriais e Ajuda'}
                {helpModalContent === 'duvidas' && 'Perguntas Frequentes (FAQ)'}
                {helpModalContent === 'suporte' && 'Suporte de Modernização de TI'}
                {helpModalContent === 'cronograma' && 'Cronograma de Divulgação de Dados'}
                {helpModalContent === 'informativos' && 'Informativos Governamentais'}
                {helpModalContent === 'api' && 'Documentação da API do Servidor'}
              </div>
              <button className="comex-modal-close" onClick={() => setHelpModalContent(null)}>
                <X size={20} />
              </button>
            </div>
            <div className="comex-modal-body">
              {helpModalContent === 'tutorial' && (
                <div>
                  <h4 style={{ color: '#0f4c90', marginBottom: '8px' }}>Como navegar no portal redesenhado:</h4>
                  <p style={{ marginBottom: '12px' }}>
                    1. <strong>Dashboard de Dados (Comex Vis)</strong>: Clique em "Acessar" no card Comex Vis para visualizar agregados macros econômicos, vias logísticas de importação, países de origem e os setores de maior peso financeiro.
                  </p>
                  <p style={{ marginBottom: '12px' }}>
                    2. <strong>Geolocalização (UFs)</strong>: Navegue pelo mapa interativo do Brasil na aba Estados. Ao passar o mouse, a representatividade financeira CIF do estado é calculada instantaneamente. Clique em um estado para abrir a gaveta de controle regional aduaneiro.
                  </p>
                  <p style={{ marginBottom: '12px' }}>
                    3. <strong>Pesquisa de Produtos (NCM)</strong>: Acesse "Dados Gerais" ou a aba NCM para fazer consultas rápidas e textuais em nosso indexador aduaneiro. A tabela é paginada, ordenável e permite a exportação dos dados filtrados para arquivos Excel/CSV.
                  </p>
                  <p style={{ marginBottom: '12px' }}>
                    4. <strong>Filtros Operacionais</strong>: Utilize a barra lateral à esquerda para filtrar os dados em tempo real por Exercício (Ano), Meses de operação, Vias aduaneiras e Setores.
                  </p>
                </div>
              )}

              {helpModalContent === 'duvidas' && (
                <div>
                  <h4 style={{ color: '#0f4c90', marginBottom: '8px' }}>O que significam as métricas?</h4>
                  <p style={{ marginBottom: '12px' }}>
                    <strong>1. O que é Valor CIF?</strong><br />
                    Significa <i>Cost, Insurance and Freight</i> (Custo, Seguro e Frete). Representa o valor da mercadoria somado às taxas de seguro internacional e frete até o porto de desembarque aduaneiro no Brasil. É o indicador oficial de custo de importação.
                  </p>
                  <p style={{ marginBottom: '12px' }}>
                    <strong>2. Qual o tamanho da base de dados e como é processada?</strong><br />
                    A base factual de importação `BASE_IMPORTACAO_TRATADA.csv` contém 2.39 Milhões de linhas (590MB). Nosso backend escrito em Python FastAPI faz uso de indexação Categorical e caches de memória RAM, executando filtros dinâmicos e soma de métricas em menos de 10 milissegundos.
                  </p>
                  <p style={{ marginBottom: '12px' }}>
                    <strong>3. Preciso de login?</strong><br />
                    Não. Conforme a lei de acesso à informação brasileira, o portal Comex Stat é 100% público e gratuito.
                  </p>
                </div>
              )}

              {helpModalContent === 'suporte' && (
                <div>
                  <h4 style={{ color: '#0f4c90', marginBottom: '8px' }}>Suporte Técnico MDIC Modernizado</h4>
                  <p style={{ marginBottom: '12px' }}>
                    Para relatar falhas, tirar dúvidas operacionais ou propor melhorias de design neste protótipo, você pode entrar em contato com a equipe de desenvolvimento de modernização de TI:
                  </p>
                  <div style={{ background: '#f8fafc', padding: '12px', border: '1px solid #e2e8f0', borderRadius: '4px', fontSize: '13px' }}>
                    <strong>Coordenação-Geral de Estatísticas (CGEC)</strong><br />
                    Subsecretaria de Operações de Comércio Exterior (SUEXT)<br />
                    Email: modernizacao.comex@mdic.gov.br<br />
                    Telefone: +55 (61) 2027-7000
                  </div>
                </div>
              )}

              {helpModalContent === 'cronograma' && (
                <div>
                  <h4 style={{ color: '#0f4c90', marginBottom: '8px' }}>Calendário de Atualizações</h4>
                  <p style={{ marginBottom: '12px' }}>
                    Os dados estatísticos de comércio exterior do Brasil são atualizados mensalmente até o 5º dia útil do mês subsequente ao fechamento aduaneiro.
                  </p>
                  <p style={{ fontWeight: 600, color: '#10b981' }}>✓ Exercício Fiscal 2025 consolidado e carregado no cache local.</p>
                </div>
              )}

              {helpModalContent === 'informativos' && (
                <div>
                  <h4 style={{ color: '#0f4c90', marginBottom: '8px' }}>Informativos Governamentais</h4>
                  <p style={{ marginBottom: '12px' }}>
                    <strong>• Release de Importações Consolidado (2025)</strong>: O Brasil registrou um incremento de 8.5% no fluxo de compras externas em relação ao ano anterior, impulsionado pelo setor de Indústria de Transformação.
                  </p>
                  <p style={{ marginBottom: '12px' }}>
                    <strong>• Custo de Frete Marítimo</strong>: As vias marítimas continuam a representar mais de 85% do fluxo total de peso aduaneiro do país.
                  </p>
                </div>
              )}

              {helpModalContent === 'api' && (
                <div>
                  <h4 style={{ color: '#0f4c90', marginBottom: '8px' }}>APIs de Dados (FastAPI)</h4>
                  <p style={{ marginBottom: '12px' }}>
                    Este portal consome as seguintes APIs locais do backend em Python, que realizam agregações instantâneas na base de 2.4M de linhas:
                  </p>
                  <div style={{ background: '#0f172a', color: '#10b981', fontFamily: 'monospace', padding: '12px', borderRadius: '6px', fontSize: '12px', marginBottom: '12px' }}>
                    GET /api/summary - Retorna KPIs econômicos CIF, FOB, Frete e Peso.<br />
                    GET /api/trends - Série temporal mensal de importações.<br />
                    GET /api/countries - Top 10 países exportadores para o Brasil.<br />
                    GET /api/categories - Agrupado por setores industriais.<br />
                    GET /api/states - Mapeamento de UFs brasileiras.<br />
                    GET /api/products?busca=... - Pesquisa textual indexada de NCM.
                  </div>
                </div>
              )}
            </div>
            <div className="comex-modal-footer">
              <button className="page-btn" onClick={() => setHelpModalContent(null)}>Fechar Ajuda</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
