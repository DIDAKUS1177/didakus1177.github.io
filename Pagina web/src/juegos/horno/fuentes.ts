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
} satisfies Record<string, Fuente>;
export type IdFuente = keyof typeof FUENTES;

/** Qué parte del modelo se apoya en cada una. */
export const USOS: { es: string; en: string; de: IdFuente[] }[] = [
  { es: 'Sínter, mineral en trozos y pellets', en: 'Sinter, lump ore and pellets', de: ['harvey', 'li', 'naito', 'kemppainen'] },
  { es: 'Mineral oolítico, con los análisis de Paz de Río (la cal y la magnesia son supuestas)', en: 'Oolitic ore, from published Paz de Río analyses (lime and magnesia are assumed)', de: ['ulloa', 'alvarez'] },
  { es: 'Caliza, dolomita y cuarcita', en: 'Limestone, dolomite and quartzite', de: ['kokal', 'bis'] },
  { es: 'Coque, su ceniza y lo que gasta cada cosa', en: 'Coke, its ash and what each change costs', de: ['carpenter', 'bhagat'] },
  { es: 'Rangos normales del arrabio y la escoria', en: 'Usual ranges for hot metal and slag', de: ['bref', 'naito', 'iima'] },
  { es: 'Reparto del azufre', en: 'Sulfur split', de: ['ma', 'zhang', 'banya'] },
  { es: 'Viscosidad y magnesia de la escoria', en: 'Slag viscosity and magnesia', de: ['chen', 'shen'] },
  { es: 'Carbono de saturación', en: 'Carbon saturation', de: ['schrama'] },
  { es: 'Temperatura de llama', en: 'Flame temperature', de: ['mousa'] },
];
