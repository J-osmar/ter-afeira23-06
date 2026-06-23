import pandas as pd

# 1. Configurando os seus caminhos exatos
caminho_imp = r"C:\Users\jobal\Downloads\trabalho quartaouterca\IMP_2025.csv"
caminho_aux = r"C:\Users\jobal\Downloads\trabalho quartaouterca\TABELAS_AUXILIARES.xlsx"
caminho_saida = r"C:\Users\jobal\Downloads\trabalho quartaouterca\BASE_IMPORTACAO_TRATADA.csv"

# 2. Carregar a Tabela Fato
print("Carregando arquivo CSV de Importações...")
df_imp = pd.read_csv(caminho_imp, sep=";", dtype=str)

# 3. Carregar as Tabelas Auxiliares (Dicionários)
print("Carregando Tabelas Auxiliares...")
df_ncm = pd.read_excel(caminho_aux, sheet_name='1') 
df_pais = pd.read_excel(caminho_aux, sheet_name='10') 
df_via = pd.read_excel(caminho_aux, sheet_name='14') 

# 4. Tratamento de Tipos
print("Padronizando os códigos...")
df_pais['CO_PAIS'] = df_pais['CO_PAIS'].astype(str).str.zfill(3)
df_via['CO_VIA'] = df_via['CO_VIA'].astype(str).str.zfill(2)
df_ncm['CO_NCM'] = df_ncm['CO_NCM'].astype(str).str.zfill(8)

df_imp['CO_PAIS'] = df_imp['CO_PAIS'].astype(str).str.zfill(3)
df_imp['CO_VIA'] = df_imp['CO_VIA'].astype(str).str.zfill(2)
df_imp['CO_NCM'] = df_imp['CO_NCM'].astype(str).str.zfill(8)

# 5. Cruzamento de Dados (Merge/JOIN)
print("Cruzando tabelas...")
df_merged = df_imp.merge(df_pais[['CO_PAIS', 'NO_PAIS']], on='CO_PAIS', how='left')
df_merged = df_merged.merge(df_via[['CO_VIA', 'NO_VIA']], on='CO_VIA', how='left')
df_merged = df_merged.merge(df_ncm[['CO_NCM', 'NO_NCM_POR', 'NO_SEC_POR']], on='CO_NCM', how='left')

# 6. Transformando colunas financeiras em números
print("Calculando o Valor CIF...")
colunas_numericas = ['VL_FOB', 'VL_FRETE', 'VL_SEGURO', 'KG_LIQUIDO']
for col in colunas_numericas:
    df_merged[col] = pd.to_numeric(df_merged[col], errors='coerce').fillna(0)

# Criando a coluna de Valor CIF total
df_merged['VL_CIF'] = df_merged['VL_FOB'] + df_merged['VL_FRETE'] + df_merged['VL_SEGURO']

# 7. Limpeza e Exportação
colunas_finais = [
    'CO_ANO', 'CO_MES', 'NO_NCM_POR', 'NO_SEC_POR', 'NO_PAIS', 'SG_UF_NCM', 
    'NO_VIA', 'KG_LIQUIDO', 'VL_FOB', 'VL_FRETE', 'VL_SEGURO', 'VL_CIF'
]
df_final = df_merged[colunas_finais]

df_final.columns = [
    'Ano', 'Mes', 'Produto_NCM', 'Categoria_Produto', 'Pais_Origem', 'UF_Destino', 
    'Via_Transporte', 'Peso_Liquido_KG', 'Valor_FOB', 'Valor_Frete', 'Valor_Seguro', 'Valor_CIF'
]

print("Exportando a base final limpa...")
df_final.to_csv(caminho_saida, index=False, encoding='utf-8-sig', sep=';')

print("Finalizado com sucesso! O arquivo BASE_IMPORTACAO_TRATADA.csv foi gerado na sua pasta.")