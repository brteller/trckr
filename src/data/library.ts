/**
 * Reference library. Educational only: no dosing guidance is given anywhere in the app.
 * halfLifeHours is the commonly cited elimination half-life; null when not well established in humans.
 */
export type CompoundCategory = 'GLP-1 / metabolic' | 'Recovery' | 'Growth hormone axis' | 'Longevity' | 'Cognitive' | 'Other';

export type Compound = {
  id: string;
  name: string;
  aka?: string;
  category: CompoundCategory;
  route: 'Injection' | 'Oral' | 'Nasal' | 'Injection or oral';
  halfLifeHours: number | null;
  halfLifeNote: string;
  summary: string;
  defaultUnit: DoseUnit;
  approved?: string;
};

export type DoseUnit = 'mg' | 'mcg' | 'IU' | 'units' | 'mL';

export const LIBRARY: Compound[] = [
  {
    id: 'semaglutide',
    name: 'Semaglutide',
    category: 'GLP-1 / metabolic',
    route: 'Injection or oral',
    halfLifeHours: 165,
    halfLifeNote: 'About 7 days',
    summary: 'A GLP-1 receptor agonist that slows gastric emptying and reduces appetite. Usually taken once weekly by injection.',
    defaultUnit: 'mg',
    approved: 'FDA-approved for type 2 diabetes and chronic weight management.',
  },
  {
    id: 'tirzepatide',
    name: 'Tirzepatide',
    category: 'GLP-1 / metabolic',
    route: 'Injection',
    halfLifeHours: 120,
    halfLifeNote: 'About 5 days',
    summary: 'A dual GIP and GLP-1 receptor agonist. Usually taken once weekly by injection.',
    defaultUnit: 'mg',
    approved: 'FDA-approved for type 2 diabetes, chronic weight management and sleep apnea in obesity.',
  },
  {
    id: 'retatrutide',
    name: 'Retatrutide',
    category: 'GLP-1 / metabolic',
    route: 'Injection',
    halfLifeHours: 144,
    halfLifeNote: 'About 6 days (clinical trial data)',
    summary: 'An investigational triple agonist of GIP, GLP-1 and glucagon receptors, studied for obesity.',
    defaultUnit: 'mg',
  },
  {
    id: 'liraglutide',
    name: 'Liraglutide',
    category: 'GLP-1 / metabolic',
    route: 'Injection',
    halfLifeHours: 13,
    halfLifeNote: 'About 13 hours',
    summary: 'A once-daily GLP-1 receptor agonist.',
    defaultUnit: 'mg',
    approved: 'FDA-approved for type 2 diabetes and chronic weight management.',
  },
  {
    id: 'cagrilintide',
    name: 'Cagrilintide',
    category: 'GLP-1 / metabolic',
    route: 'Injection',
    halfLifeHours: 168,
    halfLifeNote: 'About 7 days (clinical trial data)',
    summary: 'An investigational long-acting amylin analogue, studied alone and with semaglutide.',
    defaultUnit: 'mg',
  },
  {
    id: 'aod-9604',
    name: 'AOD-9604',
    category: 'GLP-1 / metabolic',
    route: 'Injection',
    halfLifeHours: null,
    halfLifeNote: 'Not well established',
    summary: 'A fragment of human growth hormone researched for fat metabolism.',
    defaultUnit: 'mcg',
  },
  {
    id: 'bpc-157',
    name: 'BPC-157',
    category: 'Recovery',
    route: 'Injection or oral',
    halfLifeHours: null,
    halfLifeNote: 'Not well established in humans',
    summary: 'A synthetic peptide derived from a gastric protein, researched mostly in animals for tissue repair.',
    defaultUnit: 'mcg',
  },
  {
    id: 'tb-500',
    name: 'TB-500',
    aka: 'Thymosin beta-4 fragment',
    category: 'Recovery',
    route: 'Injection',
    halfLifeHours: null,
    halfLifeNote: 'Not well established in humans',
    summary: 'A synthetic fragment of thymosin beta-4, researched in animals for healing and recovery.',
    defaultUnit: 'mg',
  },
  {
    id: 'ghk-cu',
    name: 'GHK-Cu',
    aka: 'Copper peptide',
    category: 'Recovery',
    route: 'Injection',
    halfLifeHours: null,
    halfLifeNote: 'Short; not well established',
    summary: 'A naturally occurring copper-binding peptide, best known in skincare research.',
    defaultUnit: 'mg',
  },
  {
    id: 'kpv',
    name: 'KPV',
    category: 'Recovery',
    route: 'Injection or oral',
    halfLifeHours: null,
    halfLifeNote: 'Not well established',
    summary: 'A tripeptide fragment of alpha-MSH researched for inflammation.',
    defaultUnit: 'mcg',
  },
  {
    id: 'cjc-1295',
    name: 'CJC-1295 (with DAC)',
    category: 'Growth hormone axis',
    route: 'Injection',
    halfLifeHours: 168,
    halfLifeNote: 'About 6 to 8 days',
    summary: 'A long-acting GHRH analogue researched for raising growth hormone and IGF-1.',
    defaultUnit: 'mg',
  },
  {
    id: 'ipamorelin',
    name: 'Ipamorelin',
    category: 'Growth hormone axis',
    route: 'Injection',
    halfLifeHours: 2,
    halfLifeNote: 'About 2 hours',
    summary: 'A selective growth hormone secretagogue (ghrelin receptor agonist).',
    defaultUnit: 'mcg',
  },
  {
    id: 'tesamorelin',
    name: 'Tesamorelin',
    category: 'Growth hormone axis',
    route: 'Injection',
    halfLifeHours: 0.5,
    halfLifeNote: 'About 30 minutes',
    summary: 'A GHRH analogue.',
    defaultUnit: 'mg',
    approved: 'FDA-approved for reducing abdominal fat in HIV-associated lipodystrophy.',
  },
  {
    id: 'sermorelin',
    name: 'Sermorelin',
    category: 'Growth hormone axis',
    route: 'Injection',
    halfLifeHours: 0.2,
    halfLifeNote: 'About 10 to 20 minutes',
    summary: 'A short GHRH analogue consisting of the first 29 amino acids of GHRH.',
    defaultUnit: 'mcg',
  },
  {
    id: 'mots-c',
    name: 'MOTS-c',
    category: 'Longevity',
    route: 'Injection',
    halfLifeHours: null,
    halfLifeNote: 'Not well established',
    summary: 'A mitochondria-derived peptide researched for metabolism and exercise capacity.',
    defaultUnit: 'mg',
  },
  {
    id: 'epitalon',
    name: 'Epitalon',
    category: 'Longevity',
    route: 'Injection',
    halfLifeHours: null,
    halfLifeNote: 'Not well established',
    summary: 'A synthetic tetrapeptide researched for telomerase activity and sleep.',
    defaultUnit: 'mg',
  },
  {
    id: 'nad',
    name: 'NAD+',
    category: 'Longevity',
    route: 'Injection',
    halfLifeHours: null,
    halfLifeNote: 'Varies by route',
    summary: 'A coenzyme central to cellular energy metabolism.',
    defaultUnit: 'mg',
  },
  {
    id: 'semax',
    name: 'Semax',
    category: 'Cognitive',
    route: 'Nasal',
    halfLifeHours: null,
    halfLifeNote: 'Short; not well established',
    summary: 'A synthetic ACTH fragment analogue researched for cognition.',
    defaultUnit: 'mcg',
  },
  {
    id: 'selank',
    name: 'Selank',
    category: 'Cognitive',
    route: 'Nasal',
    halfLifeHours: null,
    halfLifeNote: 'Short; not well established',
    summary: 'A synthetic analogue of tuftsin researched for anxiety and focus.',
    defaultUnit: 'mcg',
  },
  {
    id: 'pt-141',
    name: 'PT-141',
    aka: 'Bremelanotide',
    category: 'Other',
    route: 'Injection',
    halfLifeHours: 2.7,
    halfLifeNote: 'About 2.7 hours',
    summary: 'A melanocortin receptor agonist.',
    defaultUnit: 'mg',
    approved: 'FDA-approved (as bremelanotide) for low sexual desire in premenopausal women.',
  },
];

export const CATEGORIES: CompoundCategory[] = ['GLP-1 / metabolic', 'Recovery', 'Growth hormone axis', 'Longevity', 'Cognitive', 'Other'];

export function getCompound(id?: string | null): Compound | undefined {
  return LIBRARY.find((c) => c.id === id);
}
