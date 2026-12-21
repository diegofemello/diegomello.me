# Licenças de recursos de terceiros

Registro informativo da origem e da licença de cada recurso de terceiros servido pelo site. Não é parecer
jurídico.

## Texturas da Terra (`public/texturas/`)

Todas vêm da NASA. Pelas diretrizes de uso de imagens e mídia da NASA
(<https://www.nasa.gov/nasa-brand-center/images-and-media/>), o conteúdo da NASA, inclusive mapas de textura
para modelos 3D, em geral não tem copyright nos Estados Unidos e pode ser usado para fins educacionais ou
informativos em páginas da internet, desde que a NASA seja citada como fonte. Nenhuma das três páginas de origem
marca as imagens como material de terceiros com copyright.

Enquadramento: uso informativo num portfólio pessoal, sem o logotipo da NASA e sem qualquer sugestão de endosso.
O crédito aparece no capítulo do mergulho, em texto discreto ("Imagens da Terra: NASA" / "Earth imagery: NASA").

| Arquivo | Origem | Licença | Tratamento |
|---|---|---|---|
| `terra-dia-v1.webp` (2048×1024) | Blue Marble Next Generation, dezembro, com topografia e batimetria, NASA Earth Observatory (Reto Stöckli). Página: <https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/base-topography-bathymetry/>. Arquivo: <https://assets.science.nasa.gov/content/dam/science/esd/eo/images/bmng/bmng-topography-bathymetry/december/world.topo.bathy.200412.3x5400x2700.jpg> | Em geral sem copyright nos EUA (diretrizes de mídia da NASA); crédito: NASA | Reduzida de 5400×2700 para 2048×1024, WebP qualidade 82, sem metadados |
| `terra-noite-v1.webp` (2048×1024) | Black Marble 2016, mapa colorido a 0,1 grau, NASA Earth Observatory (dados Suomi NPP VIIRS). Página: <https://science.nasa.gov/earth/earth-observatory/earth-at-night/maps/>. Arquivo: <https://assets.science.nasa.gov/content/dam/science/esd/eo/images/imagerecords/144000/144898/BlackMarble_2016_01deg.jpg> | Em geral sem copyright nos EUA (diretrizes de mídia da NASA); crédito: NASA | Reduzida de 3600×1800 para 2048×1024; níveis abaixo de 10 viram preto e o resto ganha 1,6× (o oceano some, as luzes das cidades e um traço do continente ficam); WebP qualidade 82, sem metadados |
| `terra-nuvens-v1.webp` (1024×512) | Blue Marble, nuvens, NASA Goddard Space Flight Center (Reto Stöckli). Página: <https://science.nasa.gov/earth/earth-observatory/the-blue-marble-true-color-global-imagery-at-1km-resolution/>. Arquivo: <https://assets.science.nasa.gov/content/dam/science/esd/eo/content-feature/bluemarble/images/cloud_combined_2048.jpg> | Em geral sem copyright nos EUA (diretrizes de mídia da NASA); crédito: NASA | Reduzida de 2048×1024 para 1024×512, tons de cinza, WebP qualidade 80, sem metadados |
| `terra-noite-sudeste-v1.webp` (2048×1304) | Black Marble 2016 a 500 m por pixel, NASA Earth Observatory (dados Suomi NPP VIIRS), pelo serviço de imagens da NASA (GIBS, camada `VIIRS_Black_Marble`, longitude -65 a -21, latitude -37 a -9). Página: <https://www.earthdata.nasa.gov/engage/open-data-services-software/earthdata-developer-portal/gibs-api>. Serviço: <https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi> | Em geral sem copyright nos EUA (diretrizes de mídia da NASA); crédito: NASA | Só a intensidade da luz das cidades, em cinza (a parte quente da imagem; o solo e o mar azulados viram preto); reduzida de 3520×2240, WebP qualidade 72, sem metadados |
| `terra-noite-rio-v1.webp` (768×768) | A mesma camada e o mesmo serviço, longitude -44,6729 a -41,6729, latitude -24,4068 a -21,4068 | Em geral sem copyright nos EUA (diretrizes de mídia da NASA); crédito: NASA | O mesmo tratamento; reduzida de 1024×1024, WebP qualidade 80, sem metadados |

### Por que não as texturas do protótipo

O protótipo usava `earth_atmos_2048.jpg`, `earth_lights_2048.png` e `earth_clouds_1024.png` da pasta
`examples/textures/planets/` do repositório do three.js (r170). O three.js é MIT, mas essa pasta não traz
arquivo de licença nem de origem das imagens (conferido em 19/12/2026 pela API do GitHub, tag `r170`). Com a
licença incerta, o site usa as fontes da NASA acima.

## Modelos 3D da sala (`public/modelos/*.glb`)
- Origem: gerados pelo autor do site no Tripo AI (Holymolly Limited) em dezembro de 2026 e otimizados com glTF-Transform (meshopt e WebP).
- Termos: "Tripo AI Terms of User Agreement", atualizados em 13/11/2026, seção 5.2. Saídas de plano pago pertencem ao usuário (5.2.2). Saídas de plano gratuito ficam sob renúncia de direitos e licença pública, para qualquer uso e sem atribuição (5.2.1). Nos dois casos o uso neste site é permitido e não exige crédito.
- Os identificadores de conteúdo gerado por IA embutidos nos arquivos (`asset.extras.AIGC`) são mantidos, como os termos exigem.
