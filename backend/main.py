import os
import pandas as pd
from fastapi import FastAPI, Query, HTTPException
from fastapi.middleware.cors import CORSMiddleware
import time

app = FastAPI(title="Logistics & Import Dashboard API")

# Configure CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Permits all origins for easy development
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Resolve paths
BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CSV_PATH = os.path.join(BASE_DIR, "BASE_IMPORTACAO_TRATADA.csv")

# Global data containers
df = None
df_agg = None
default_products_cache = None

@app.on_event("startup")
def load_and_prepare_data():
    global df, df_agg, default_products_cache
    print(f"[{time.strftime('%H:%M:%S')}] Starting data load from: {CSV_PATH}...")
    t0 = time.time()
    
    if not os.path.exists(CSV_PATH):
        raise FileNotFoundError(f"Database file not found at: {CSV_PATH}")
        
    # Read the full dataset (2.4M rows)
    df = pd.read_csv(CSV_PATH, sep=";")
    
    # Memory Optimisation: Convert high-cardinality/repetitive string columns to Category
    cat_cols = ['Produto_NCM', 'Categoria_Produto', 'Pais_Origem', 'UF_Destino', 'Via_Transporte']
    for col in cat_cols:
        df[col] = df[col].astype('category')
        
    t1 = time.time()
    print(f"[{time.strftime('%H:%M:%S')}] Loaded raw data ({len(df)} rows) in {t1 - t0:.2f} seconds.")
    
    # Pre-aggregate data for dashboard filter queries (excluding individual NCM product names)
    # This reduces queries to 160k rows for standard dashboard interactions
    df_agg = df.groupby(['Ano', 'Mes', 'Categoria_Produto', 'Pais_Origem', 'UF_Destino', 'Via_Transporte'], observed=True).agg({
        'Peso_Liquido_KG': 'sum',
        'Valor_FOB': 'sum',
        'Valor_Frete': 'sum',
        'Valor_Seguro': 'sum',
        'Valor_CIF': 'sum',
        'Ano': 'count'
    }).rename(columns={'Ano': 'Qtd_Registros'}).reset_index()
    
    # Further memory efficiency for aggregated dataframe
    for col in ['Categoria_Produto', 'Pais_Origem', 'UF_Destino', 'Via_Transporte']:
        df_agg[col] = df_agg[col].astype('category')
        
    t2 = time.time()
    print(f"[{time.strftime('%H:%M:%S')}] Pre-aggregated dashboard data ({len(df_agg)} rows) in {t2 - t1:.2f} seconds.")
    
    # Pre-cache the default unfiltered products list (first 100 products by Valor_CIF)
    print(f"[{time.strftime('%H:%M:%S')}] Pre-caching default product lists...")
    prod_grouped = df.groupby('Produto_NCM', observed=True).agg({
        'Valor_CIF': 'sum',
        'Peso_Liquido_KG': 'sum',
        'Valor_FOB': 'sum',
        'Valor_Frete': 'sum',
        'Ano': 'count'
    }).rename(columns={'Ano': 'Qtd_Registros'}).reset_index()
    
    prod_grouped = prod_grouped.sort_values('Valor_CIF', ascending=False)
    
    default_products_cache = {
        "total": len(prod_grouped),
        "data": [
            {
                "produto": str(row['Produto_NCM']),
                "valor_cif": int(row['Valor_CIF']),
                "peso_kg": int(row['Peso_Liquido_KG']),
                "valor_fob": int(row['Valor_FOB']),
                "valor_frete": int(row['Valor_Frete']),
                "qtd_registros": int(row['Qtd_Registros'])
            }
            for _, row in prod_grouped.iterrows()
        ]
    }
    t3 = time.time()
    print(f"[{time.strftime('%H:%M:%S')}] Pre-cache complete in {t3 - t2:.2f} seconds. Server is ready!")


def get_filtered_df(
    ano: int = None,
    meses: list[int] = None,
    paises: list[str] = None,
    ufs: list[str] = None,
    vias: list[str] = None,
    categorias: list[str] = None,
    busca_produto: str = None,
    force_raw_df: bool = False
):
    # If searching by NCM text or forced, we must search the raw 'df' containing product names
    if force_raw_df or busca_produto:
        query_df = df
    else:
        query_df = df_agg
        
    mask = pd.Series(True, index=query_df.index)
    
    if ano is not None:
        mask &= (query_df['Ano'] == ano)
    if meses:
        mask &= (query_df['Mes'].isin(meses))
    if paises:
        mask &= (query_df['Pais_Origem'].isin(paises))
    if ufs:
        mask &= (query_df['UF_Destino'].isin(ufs))
    if vias:
        mask &= (query_df['Via_Transporte'].isin(vias))
    if categorias:
        mask &= (query_df['Categoria_Produto'].isin(categorias))
    if busca_produto:
        # Vectorised case-insensitive contains
        mask &= (query_df['Produto_NCM'].str.contains(busca_produto, case=False, na=False))
        
    return query_df[mask]


@app.get("/api/metadata")
def get_metadata():
    if df_agg is None:
        raise HTTPException(status_code=503, detail="Application is starting up, please wait.")
    return {
        "anos": sorted(df_agg['Ano'].unique().tolist()),
        "meses": sorted(df_agg['Mes'].unique().tolist()),
        "categorias": sorted(df_agg['Categoria_Produto'].unique().astype(str).tolist()),
        "paises": sorted(df_agg['Pais_Origem'].unique().astype(str).tolist()),
        "ufs": sorted(df_agg['UF_Destino'].unique().astype(str).tolist()),
        "vias": sorted(df_agg['Via_Transporte'].unique().astype(str).tolist())
    }


@app.get("/api/summary")
def get_summary(
    ano: int = Query(None),
    mes: list[int] = Query(None),
    pais: list[str] = Query(None),
    uf: list[str] = Query(None),
    via: list[str] = Query(None),
    categoria: list[str] = Query(None),
    busca: str = Query(None)
):
    if df_agg is None:
        raise HTTPException(status_code=503, detail="Application is starting up, please wait.")
        
    f_df = get_filtered_df(ano, mes, pais, uf, via, categoria, busca)
    
    total_fob = int(f_df['Valor_FOB'].sum())
    total_frete = int(f_df['Valor_Frete'].sum())
    total_seguro = int(f_df['Valor_Seguro'].sum())
    total_cif = int(f_df['Valor_CIF'].sum())
    total_peso = int(f_df['Peso_Liquido_KG'].sum())
    
    if 'Qtd_Registros' in f_df.columns:
        total_ops = int(f_df['Qtd_Registros'].sum())
    else:
        total_ops = len(f_df)
        
    freight_ratio = total_frete / total_fob if total_fob > 0 else 0
    cif_per_kg = total_cif / total_peso if total_peso > 0 else 0
    
    return {
        "total_fob": total_fob,
        "total_frete": total_frete,
        "total_seguro": total_seguro,
        "total_cif": total_cif,
        "total_peso_kg": total_peso,
        "total_operacoes": total_ops,
        "freight_ratio": freight_ratio,
        "cif_per_kg": cif_per_kg
    }


@app.get("/api/trends")
def get_trends(
    ano: int = Query(None),
    mes: list[int] = Query(None),
    pais: list[str] = Query(None),
    uf: list[str] = Query(None),
    via: list[str] = Query(None),
    categoria: list[str] = Query(None),
    busca: str = Query(None)
):
    if df_agg is None:
        raise HTTPException(status_code=503, detail="Application is starting up.")
        
    f_df = get_filtered_df(ano, mes, pais, uf, via, categoria, busca)
    
    trends = f_df.groupby(['Ano', 'Mes'], observed=True).agg({
        'Valor_CIF': 'sum',
        'Peso_Liquido_KG': 'sum',
        'Valor_FOB': 'sum',
        'Valor_Frete': 'sum'
    }).reset_index().sort_values(['Ano', 'Mes'])
    
    result = []
    for _, row in trends.iterrows():
        result.append({
            "ano": int(row['Ano']),
            "mes": int(row['Mes']),
            "valor_cif": int(row['Valor_CIF']),
            "peso_kg": int(row['Peso_Liquido_KG']),
            "valor_fob": int(row['Valor_FOB']),
            "valor_frete": int(row['Valor_Frete'])
        })
    return result


@app.get("/api/countries")
def get_countries(
    ano: int = Query(None),
    mes: list[int] = Query(None),
    pais: list[str] = Query(None),
    uf: list[str] = Query(None),
    via: list[str] = Query(None),
    categoria: list[str] = Query(None),
    busca: str = Query(None),
    limit: int = Query(10)
):
    if df_agg is None:
        raise HTTPException(status_code=503, detail="Application is starting up.")
        
    f_df = get_filtered_df(ano, mes, pais, uf, via, categoria, busca)
    
    countries = f_df.groupby('Pais_Origem', observed=True).agg({
        'Valor_CIF': 'sum',
        'Peso_Liquido_KG': 'sum'
    }).reset_index()
    
    top_countries = countries.sort_values('Valor_CIF', ascending=False).head(limit)
    
    result = []
    for _, row in top_countries.iterrows():
        result.append({
            "pais": str(row['Pais_Origem']),
            "valor_cif": int(row['Valor_CIF']),
            "peso_kg": int(row['Peso_Liquido_KG'])
        })
    return result


@app.get("/api/categories")
def get_categories(
    ano: int = Query(None),
    mes: list[int] = Query(None),
    pais: list[str] = Query(None),
    uf: list[str] = Query(None),
    via: list[str] = Query(None),
    categoria: list[str] = Query(None),
    busca: str = Query(None),
    limit: int = Query(10)
):
    if df_agg is None:
        raise HTTPException(status_code=503, detail="Application is starting up.")
        
    f_df = get_filtered_df(ano, mes, pais, uf, via, categoria, busca)
    
    cats = f_df.groupby('Categoria_Produto', observed=True).agg({
        'Valor_CIF': 'sum',
        'Peso_Liquido_KG': 'sum'
    }).reset_index()
    
    top_cats = cats.sort_values('Valor_CIF', ascending=False).head(limit)
    
    result = []
    for _, row in top_cats.iterrows():
        result.append({
            "categoria": str(row['Categoria_Produto']),
            "valor_cif": int(row['Valor_CIF']),
            "peso_kg": int(row['Peso_Liquido_KG'])
        })
    return result


@app.get("/api/states")
def get_states(
    ano: int = Query(None),
    mes: list[int] = Query(None),
    pais: list[str] = Query(None),
    uf: list[str] = Query(None),
    via: list[str] = Query(None),
    categoria: list[str] = Query(None),
    busca: str = Query(None)
):
    if df_agg is None:
        raise HTTPException(status_code=503, detail="Application is starting up.")
        
    f_df = get_filtered_df(ano, mes, pais, uf, via, categoria, busca)
    
    states = f_df.groupby('UF_Destino', observed=True).agg({
        'Valor_CIF': 'sum',
        'Peso_Liquido_KG': 'sum'
    }).reset_index()
    
    result = []
    for _, row in states.iterrows():
        result.append({
            "uf": str(row['UF_Destino']),
            "valor_cif": int(row['Valor_CIF']),
            "peso_kg": int(row['Peso_Liquido_KG'])
        })
    return result


@app.get("/api/transport")
def get_transport(
    ano: int = Query(None),
    mes: list[int] = Query(None),
    pais: list[str] = Query(None),
    uf: list[str] = Query(None),
    via: list[str] = Query(None),
    categoria: list[str] = Query(None),
    busca: str = Query(None)
):
    if df_agg is None:
        raise HTTPException(status_code=503, detail="Application is starting up.")
        
    f_df = get_filtered_df(ano, mes, pais, uf, via, categoria, busca)
    
    vias = f_df.groupby('Via_Transporte', observed=True).agg({
        'Valor_CIF': 'sum',
        'Peso_Liquido_KG': 'sum'
    }).reset_index()
    
    result = []
    for _, row in vias.iterrows():
        result.append({
            "via": str(row['Via_Transporte']),
            "valor_cif": int(row['Valor_CIF']),
            "peso_kg": int(row['Peso_Liquido_KG'])
        })
    return result


@app.get("/api/products")
def get_products(
    ano: int = Query(None),
    mes: list[int] = Query(None),
    pais: list[str] = Query(None),
    uf: list[str] = Query(None),
    via: list[str] = Query(None),
    categoria: list[str] = Query(None),
    busca: str = Query(None),
    page: int = Query(1, ge=1),
    limit: int = Query(10, ge=1),
    sort_by: str = Query("valor_cif"),
    ascending: bool = Query(False)
):
    if df is None or default_products_cache is None:
        raise HTTPException(status_code=503, detail="Application is starting up.")
        
    # Serve from pre-cached data if it is a default query (no filters or searches)
    is_default = not any([ano, mes, pais, uf, via, categoria, busca])
    
    if is_default and sort_by == "valor_cif" and not ascending:
        total = default_products_cache["total"]
        prod_list = default_products_cache["data"]
    else:
        # Group by NCM product name dynamically for the filtered set
        f_df = get_filtered_df(ano, mes, pais, uf, via, categoria, busca, force_raw_df=True)
        
        prod_grouped = f_df.groupby('Produto_NCM', observed=True).agg({
            'Valor_CIF': 'sum',
            'Peso_Liquido_KG': 'sum',
            'Valor_FOB': 'sum',
            'Valor_Frete': 'sum',
            'Ano': 'count'
        }).rename(columns={'Ano': 'Qtd_Registros'}).reset_index()
        
        sort_col_map = {
            "valor_cif": "Valor_CIF",
            "peso_kg": "Peso_Liquido_KG",
            "valor_fob": "Valor_FOB",
            "valor_frete": "Valor_Frete",
            "qtd_registros": "Qtd_Registros",
            "produto": "Produto_NCM"
        }
        sort_col = sort_col_map.get(sort_by.lower(), "Valor_CIF")
        
        prod_grouped = prod_grouped.sort_values(sort_col, ascending=ascending)
        
        total = len(prod_grouped)
        prod_list = [
            {
                "produto": str(row['Produto_NCM']),
                "valor_cif": int(row['Valor_CIF']),
                "peso_kg": int(row['Peso_Liquido_KG']),
                "valor_fob": int(row['Valor_FOB']),
                "valor_frete": int(row['Valor_Frete']),
                "qtd_registros": int(row['Qtd_Registros'])
            }
            for _, row in prod_grouped.iterrows()
        ]
        
    start_idx = (page - 1) * limit
    end_idx = start_idx + limit
    paginated_data = prod_list[start_idx:end_idx]
    
    return {
        "total": total,
        "page": page,
        "limit": limit,
        "data": paginated_data
    }

from fastapi.responses import FileResponse

@app.get("/download/{filename}")
def download_file(filename: str):
    # Prevent directory traversal vulnerabilities
    if ".." in filename or filename.startswith("/") or filename.startswith("\\"):
        raise HTTPException(status_code=400, detail="Acesso negado: Caminho inválido")
    
    file_path = os.path.join(BASE_DIR, filename)
    if os.path.exists(file_path):
        return FileResponse(file_path, filename=filename)
    raise HTTPException(status_code=404, detail="Arquivo não encontrado no workspace")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="127.0.0.1", port=8000, reload=False)
