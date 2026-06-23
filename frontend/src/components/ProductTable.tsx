import React from 'react';
import { Search, Download, ChevronLeft, ChevronRight, ArrowUpDown, ArrowUp, ArrowDown } from 'lucide-react';

interface Product {
  produto: string;
  valor_cif: number;
  peso_kg: number;
  valor_fob: number;
  valor_frete: number;
  qtd_registros: number;
}

interface ProductTableProps {
  products: Product[];
  total: number;
  page: number;
  limit: number;
  onChangePage: (page: number) => void;
  onChangeLimit: (limit: number) => void;
  search: string;
  onChangeSearch: (search: string) => void;
  sortBy: string;
  sortAsc: boolean;
  onSort: (column: string) => void;
  loading?: boolean;
}

const ProductTable: React.FC<ProductTableProps> = ({
  products,
  total,
  page,
  limit,
  onChangePage,
  onChangeLimit,
  search,
  onChangeSearch,
  sortBy,
  sortAsc,
  onSort,
  loading = false,
}) => {
  const totalPages = Math.ceil(total / limit) || 1;
  const startRow = (page - 1) * limit + 1;
  const endRow = Math.min(page * limit, total);

  const formatCurrency = (val: number) => {
    return `$${val.toLocaleString('en-US')}`;
  };

  const formatWeight = (val: number) => {
    return `${val.toLocaleString('pt-BR')} KG`;
  };

  const handleExportCSV = () => {
    // Generate CSV contents
    const headers = ['Produto NCM', 'Valor CIF (USD)', 'Valor FOB (USD)', 'Valor Frete (USD)', 'Peso Liquido (KG)', 'Operacoes'];
    const rows = products.map(p => [
      `"${p.produto.replace(/"/g, '""')}"`,
      p.valor_cif,
      p.valor_fob,
      p.valor_frete,
      p.peso_kg,
      p.qtd_registros
    ]);
    
    const csvContent = 'data:text/csv;charset=utf-8-sig,' 
      + [headers.join(';'), ...rows.map(e => e.join(';'))].join('\n');
      
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `importacoes_ncm_pag_${page}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const renderSortIcon = (column: string) => {
    if (sortBy.toLowerCase() !== column.toLowerCase()) {
      return <ArrowUpDown size={14} className="sort-icon-muted" style={{ marginLeft: '6px', opacity: 0.4 }} />;
    }
    return sortAsc 
      ? <ArrowUp size={14} style={{ color: 'var(--neon-blue)', marginLeft: '6px' }} />
      : <ArrowDown size={14} style={{ color: 'var(--neon-blue)', marginLeft: '6px' }} />;
  };

  return (
    <div className="glass-card" style={{ position: 'relative' }}>
      {loading && (
        <div className="loading-overlay">
          <div className="spinner"></div>
          <div className="loading-text">Filtrando Produtos...</div>
        </div>
      )}
      
      <div className="chart-title-section">
        <h3>Detalhamento por Produto (NCM)</h3>
        <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Lista Geral de Operações</span>
      </div>

      <div className="table-controls">
        <div className="search-wrapper">
          <Search size={18} className="search-icon" />
          <input
            type="text"
            className="glass-input"
            placeholder="Pesquisar descrição do Produto NCM..."
            value={search}
            onChange={(e) => onChangeSearch(e.target.value)}
          />
        </div>

        <div style={{ display: 'flex', gap: '12px' }}>
          <button onClick={handleExportCSV} className="glass-input" style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', background: 'rgba(255, 255, 255, 0.03)', fontWeight: 600 }}>
            <Download size={16} style={{ color: 'var(--neon-blue)' }} />
            Exportar CSV (Pág)
          </button>
          
          <select
            className="glass-select"
            value={limit}
            onChange={(e) => onChangeLimit(Number(e.target.value))}
            style={{ width: '120px' }}
          >
            <option value={10}>10 linhas</option>
            <option value={20}>20 linhas</option>
            <option value={50}>50 linhas</option>
          </select>
        </div>
      </div>

      <div className="table-wrapper">
        <table className="glass-table">
          <thead>
            <tr>
              <th onClick={() => onSort('produto')} style={{ width: '45%' }}>
                Produto (NCM) {renderSortIcon('produto')}
              </th>
              <th onClick={() => onSort('valor_cif')} style={{ textAlign: 'right' }}>
                Valor CIF (USD) {renderSortIcon('valor_cif')}
              </th>
              <th onClick={() => onSort('valor_fob')} style={{ textAlign: 'right' }}>
                Valor FOB (USD) {renderSortIcon('valor_fob')}
              </th>
              <th onClick={() => onSort('valor_frete')} style={{ textAlign: 'right' }}>
                Valor Frete (USD) {renderSortIcon('valor_frete')}
              </th>
              <th onClick={() => onSort('peso_kg')} style={{ textAlign: 'right' }}>
                Peso Líq (KG) {renderSortIcon('peso_kg')}
              </th>
              <th onClick={() => onSort('qtd_registros')} style={{ textAlign: 'right' }}>
                Operações {renderSortIcon('qtd_registros')}
              </th>
            </tr>
          </thead>
          <tbody>
            {products.length > 0 ? (
              products.map((p, idx) => (
                <tr key={idx}>
                  <td className="product-cell" title={p.produto}>{p.produto}</td>
                  <td style={{ textAlign: 'right', fontWeight: 600, color: 'var(--neon-blue)' }}>{formatCurrency(p.valor_cif)}</td>
                  <td style={{ textAlign: 'right' }}>{formatCurrency(p.valor_fob)}</td>
                  <td style={{ textAlign: 'right', color: 'var(--text-secondary)' }}>{formatCurrency(p.valor_frete)}</td>
                  <td style={{ textAlign: 'right' }}>{formatWeight(p.peso_kg)}</td>
                  <td style={{ textAlign: 'right', fontWeight: 600, color: 'var(--neon-orange)' }}>{p.qtd_registros.toLocaleString()}</td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={6} style={{ textAlign: 'center', padding: '30px', color: 'var(--text-muted)' }}>
                  Nenhum produto encontrado com os filtros selecionados.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="pagination-controls">
        <div>
          Mostrando <span>{total > 0 ? startRow : 0}</span> a <span>{endRow}</span> de <span>{total.toLocaleString()}</span> registros
        </div>
        
        <div className="pagination-buttons">
          <button
            className="page-btn"
            disabled={page === 1}
            onClick={() => onChangePage(page - 1)}
          >
            <ChevronLeft size={16} />
          </button>
          
          <span style={{ display: 'flex', alignItems: 'center', padding: '0 8px', fontWeight: 600 }}>
            {page} / {totalPages}
          </span>
          
          <button
            className="page-btn"
            disabled={page === totalPages}
            onClick={() => onChangePage(page + 1)}
          >
            <ChevronRight size={16} />
          </button>
        </div>
      </div>
    </div>
  );
};

export default ProductTable;
