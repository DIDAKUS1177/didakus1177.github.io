// De dónde sale cada número del balance. Las usa la página del juego y la nota técnica.
import type { Fuente } from '../../Referencia';

export const FUENTES = {
  harvey: { quien: 'Harvey, L. D. D.', titulo: 'From Iron Ore to Crude Steel: Mass Flows Associated with Lump, Pellet, Sinter and Scrap Iron Inputs', anio: '2020', url: 'https://doi.org/10.2355/isijinternational.ISIJINT-2019-239' },
  li: { quien: 'Li, J. et al.', titulo: 'Mathematical Modeling and Analyses of Integrated Process with Blast Furnace Iron Making and Co-gasification of Coal-COG-BF Top Gas', anio: '2023', url: 'https://www.jstage.jst.go.jp/article/isijinternational/63/5/63_ISIJINT-2022-505/_html/-char/en' },
  naito: { quien: 'Naito, M.', titulo: 'Development of Ironmaking Technology, Nippon Steel Technical Report 94', anio: '2006', url: 'https://www.nipponsteel.com/en/tech/report/nsc/pdf/n9402.pdf' },
  kemppainen: { quien: 'Kemppainen, A. et al.', titulo: 'Softening Behaviors of Acid and Olivine Fluxed Iron Ore Pellets in the Cohesive Zone of a Blast Furnace', anio: '2015', url: 'https://www.jstage.jst.go.jp/article/isijinternational/55/10/55_ISIJINT-2015-023/_html/-char/en' },
  kokal: { quien: 'Kokal, H. R. y Ranade, M. G.', titulo: 'Fluxes for Metallurgy', anio: '1994', url: 'https://911metallurgist.com/wp-content/uploads/2016/03/FLUXES-FOR-METALLURGY.pdf' },
  bis: { quien: 'Bureau of Indian Standards', titulo: 'IS 13676: Quartzite for iron making in blast furnaces', anio: '1993', url: 'https://law.resource.org/pub/in/bis/S10/is.13676.1993.pdf' },
  carpenter: { quien: 'Carpenter, A. M.', titulo: 'Use of PCI in blast furnaces, IEA Clean Coal Centre', anio: '2006', url: 'https://www.sustainable-carbon.org/wp-content/uploads/dlm_uploads/reports/Combustion/use-of-pci-in-blast-furnaces-ccc-116.pdf' },
  ulloa: { quien: 'Ulloa, C.', titulo: 'Hierro, en Recursos minerales de Colombia, vol. 2, Servicio Geológico Colombiano', anio: '2019', url: 'https://libros.sgc.gov.co/index.php/editorial/catalog/download/37/24/322?inline=1' },
  alvarez: { quien: 'Álvarez, L. Y. y Rojas, M. A.', titulo: 'Estudio de concentración de minerales de hierro por métodos físicos para el proceso de sinterización en Acerías Paz del Río S.A., Universidad Industrial de Santander', anio: '2009', url: 'https://noesis.uis.edu.co/bitstreams/5b7a072a-d22f-4447-8cb1-150b09541224/download' },
  bref: { quien: 'Remus, R. et al.', titulo: 'Best Available Techniques Reference Document for Iron and Steel Production, Joint Research Centre', anio: '2013', url: 'https://doi.org/10.2791/97469' },
  iima: { quien: 'International Iron Metallics Association', titulo: 'Pig iron', anio: 's. f.', url: 'https://www.metallics.org/pig-iron/' },
  chen: { quien: 'Chen, M. et al.', titulo: 'Viscosities of Iron Blast Furnace Slags', anio: '2014', url: 'https://doi.org/10.2355/isijinternational.54.2025' },
  shen: { quien: 'Shen, F. et al.', titulo: 'Proper MgO/Al₂O₃ Ratio in Blast-Furnace Slag', anio: '2020', url: 'https://doi.org/10.3390/met10060784' },
  ma: { quien: 'Ma, X. et al.', titulo: 'Sulphide Capacity of CaO–SiO₂–Al₂O₃–MgO System Relevant to Low MgO Blast Furnace Slags', anio: '2016', url: 'https://doi.org/10.2355/isijinternational.ISIJINT-2016-274' },
  zhang: { quien: 'Zhang, G.-H., Chou, K.-C. y Pal, U.', titulo: 'Estimation of Sulfide Capacities of Multicomponent Slags using Optical Basicity', anio: '2013', url: 'https://www.jstage.jst.go.jp/article/isijinternational/53/5/53_761/_html/-char/en' },
  banya: { quien: 'Ban-ya, S. y Matoba, S.', titulo: 'Activity of Carbon and Oxygen in Liquid Iron', anio: '1962', url: 'https://www.jstage.jst.go.jp/article/tetsutohagane1955/48/8/48_8_925/_article/-char/en' },
  schrama: { quien: 'Schrama, F. N. H. et al.', titulo: 'The hampering effect of precipitated carbon on hot metal desulfurization with magnesium', anio: '2019', url: 'https://doi.org/10.1002/srin.201900441' },
  bhagat: { quien: 'Bhagat, R. P., Ray, H. S. y Gupta, S. K.', titulo: 'Improvement in Performance of the Blast Furnace at Bhilai through Statistical Analysis and Improvement in Burden Preparation', anio: '1991', url: 'https://doi.org/10.2355/isijinternational.31.669' },
  mousa: { quien: 'Mousa, E. A.', titulo: 'Modern Blast Furnace Ironmaking Technology: Potentials to Meet the Demand of High Hot Metal Production and Lower Energy Consumption', anio: '2019', url: 'https://doi.org/10.30544/414' },
  worldsteel: { quien: 'worldsteel', titulo: 'World Steel in Figures 2026', anio: '2026', url: 'https://worldsteel.org/wp-content/uploads/World-Steel-in-Figures-2026.pdf' },
  hadi: { quien: 'Hadi, A. et al.', titulo: 'Industrial-scale DEM modelling of segregation in the blast furnace charging system', anio: '2026', url: 'https://doi.org/10.1016/j.powtec.2026.122116' },
  niu: { quien: 'Niu, Q. et al.', titulo: 'Analysis of the Coke Particle Size Distribution and Porosity of Deadman Based on Blast Furnace Hearth Dissection', anio: '2019', url: 'https://doi.org/10.2355/isijinternational.ISIJINT-2019-253' },
  iljana: { quien: 'Iljana, M. et al.', titulo: 'Effect of Iron Ore Pellet Size on Metallurgical Properties', anio: '2022', url: 'https://doi.org/10.3390/met12020302' },
  coche: { quien: 'Coche, L.', titulo: 'Essais industriels d’enrichissement par séparation magnétique à haute intensité d’un minerai lorrain à Kahlenberg (Allemagne), IRSID', anio: '1953', url: 'https://orage.univ-lorraine.fr/files/original/63348a173f93c2c7aa4fb449e368a3ed79919cd7.pdf' },
  kanbara: { quien: 'Kanbara, K. et al.', titulo: 'Dissection of Blast Furnaces and Their Internal State', anio: '1977', url: 'https://doi.org/10.2355/isijinternational1966.17.371' },
  johnson: { quien: 'Johnson, J. E.', titulo: 'Blast-Furnace Construction in America', anio: '1917', url: 'https://archive.org/details/blastfurnacecon00johngoog' },
  satyendra: { quien: 'Satyendra', titulo: 'Blast Furnace Stock House, IspatGuru', anio: '2016', url: 'https://web.archive.org/web/20260715201340/https://www.ispatguru.com/blast-furnace-stock-house/' },
  azovmash: { quien: 'Azovmash', titulo: 'Scale car', anio: 's. f.', url: 'https://azovmash.com/en/catalog/242' },
  gozeling: { quien: 'Gozeling, J. A. et al.', titulo: 'Blast furnace taphole drill, US 4,456,083', anio: '1984', url: 'https://patents.google.com/patent/US4456083A/en' },
  geyer: { quien: 'Geyer, P. G. y Halifa, Z.', titulo: 'Blast furnace tapping practice at ArcelorMittal South Africa, Vanderbijlpark Works', anio: '2014', url: 'https://www.saimm.co.za/Conferences/FurnaceTapping/097-Geyer.pdf' },
  nelson: { quien: 'Nelson, L. R. y Hundermark, R. J.', titulo: '‘The tap-hole’: key to furnace performance', anio: '2014', url: 'https://www.saimm.co.za/Conferences/FurnaceTapping/001-Nelson.pdf' },
  he: { quien: 'He, Q. et al.', titulo: 'Cold Model Study of Blast Gas Discharge from the Taphole during the Blast Furnace Hearth Drainage', anio: '2012', url: 'https://doi.org/10.2355/isijinternational.52.774' },
  sahin: { quien: 'Şahin, A. y Morari, M.', titulo: 'Optimizing Control of Hot Blast Stoves in Staggered Parallel Operation', anio: '2008', url: 'https://doi.org/10.3182/20080706-5-KR-1001.00337' },
} satisfies Record<string, Fuente>;
export type IdFuente = keyof typeof FUENTES;

/** Qué parte del modelo se apoya en cada una. */
export const USOS: { es: string; en: string; de: IdFuente[] }[] = [
  { es: 'Sínter, mineral en trozos y pellets', en: 'Sinter, lump ore and pellets', de: ['harvey', 'li', 'naito', 'kemppainen'] },
  { es: 'Mineral oolítico, con los análisis de Paz de Río (la cal y la magnesia son supuestas)', en: 'Oolitic ore, from published Paz de Río analyses (lime and magnesia are assumed)', de: ['ulloa', 'alvarez'] },
  { es: 'Caliza, dolomita y cuarcita', en: 'Limestone, dolomite and quartzite', de: ['kokal', 'bis'] },
  { es: 'Coque, su ceniza y lo que gasta cada cosa', en: 'Coke, its ash and what each change costs', de: ['carpenter', 'bhagat'] },
  {
    es: 'Tamaños de la carga (el reparto fino del coque se leyó de una gráfica)', en: 'Burden sizes (the finer split of the coke was read off a chart)',
    de: ['niu', 'kanbara', 'hadi', 'iljana', 'kokal', 'coche', 'bis', 'bref', 'carpenter'],
  },
  { es: 'Carro báscula y camino del coque', en: 'Scale car and the path of the coke', de: ['johnson', 'satyendra', 'azovmash'] },
  { es: 'Rangos normales del arrabio y la escoria', en: 'Usual ranges for hot metal and slag', de: ['bref', 'naito', 'iima'] },
  { es: 'Reparto del azufre', en: 'Sulfur split', de: ['ma', 'zhang', 'banya'] },
  { es: 'Viscosidad y magnesia de la escoria', en: 'Slag viscosity and magnesia', de: ['chen', 'shen'] },
  { es: 'Carbono de saturación', en: 'Carbon saturation', de: ['schrama'] },
  { es: 'Temperatura de llama', en: 'Flame temperature', de: ['mousa'] },
  { es: 'Perforar y tapar la piquera', en: 'Drilling and plugging the taphole', de: ['gozeling', 'geyer', 'nelson', 'he'] },
  { es: 'Las cuatro estufas y sus turnos', en: 'The four stoves and their shifts', de: ['bref', 'sahin'] },
];
