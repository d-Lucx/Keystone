export type LoanTermYears = 15 | 20 | 30;
export type FilingStatus = 'single' | 'married';

export interface CalculatorInputs {
  homePrice: number;
  downPaymentPercent: number;
  interestRate: number;
  propertyTaxRate: number;
  monthlyRent: number;
  loanTermYears: LoanTermYears;
  homeInsuranceAnnual: number;
  hoaMonthly: number;
  maintenanceRate: number;
  homeAppreciationRate: number;
  rentGrowthRate: number;
  inflationRate: number;
  investmentReturnRate: number;
  opportunityCostRate: number;
  buyingClosingCostRate: number;
  sellingCostRate: number;
  pmiRate: number;
  includeTaxDeduction: boolean;
  marginalTaxRate: number;
  filingStatus: FilingStatus;
}

export const DEFAULT_INPUTS: CalculatorInputs = {
  homePrice: 480000,
  downPaymentPercent: 20,
  interestRate: 6.5,
  propertyTaxRate: 1.15,
  monthlyRent: 2650,
  loanTermYears: 30,
  homeInsuranceAnnual: 1800,
  hoaMonthly: 0,
  maintenanceRate: 1.0,
  homeAppreciationRate: 3.5,
  rentGrowthRate: 3.0,
  inflationRate: 3.0,
  investmentReturnRate: 7.0,
  opportunityCostRate: 7.0,
  buyingClosingCostRate: 3.0,
  sellingCostRate: 6.0,
  pmiRate: 0.55,
  includeTaxDeduction: false,
  marginalTaxRate: 24,
  filingStatus: 'single',
};

export type ScenarioId = 'conservative' | 'moderate' | 'aggressive';

export interface PresetScenario {
  id: ScenarioId;
  label: string;
  summary: string;
  inputs: Partial<CalculatorInputs>;
}

export const PRESET_SCENARIOS: PresetScenario[] = [
  {
    id: 'conservative',
    label: 'Conservative',
    summary: 'Slow home growth (2.0%/yr) · Higher mortgage rate (7.25%) · Strong 8.0% market return',
    inputs: {
      homePrice: 440000,
      downPaymentPercent: 20,
      interestRate: 7.25,
      propertyTaxRate: 1.3,
      monthlyRent: 2450,
      loanTermYears: 30,
      hoaMonthly: 0,
      maintenanceRate: 1.2,
      homeAppreciationRate: 2.0,
      rentGrowthRate: 2.25,
      inflationRate: 2.25,
      investmentReturnRate: 8.0,
      opportunityCostRate: 8.0,
    },
  },
  {
    id: 'moderate',
    label: 'Moderate',
    summary: 'Balanced appreciation (3.5%/yr) · 6.50% rate · 7.0% market return',
    inputs: {
      homePrice: 480000,
      downPaymentPercent: 20,
      interestRate: 6.5,
      propertyTaxRate: 1.15,
      monthlyRent: 2650,
      loanTermYears: 30,
      hoaMonthly: 0,
      maintenanceRate: 1.0,
      homeAppreciationRate: 3.5,
      rentGrowthRate: 3.0,
      inflationRate: 3.0,
      investmentReturnRate: 7.0,
      opportunityCostRate: 7.0,
    },
  },
  {
    id: 'aggressive',
    label: 'Aggressive',
    summary: 'Strong home appreciation (5.25%/yr) · Faster rent inflation (4.25%/yr) · 10% down',
    inputs: {
      homePrice: 580000,
      downPaymentPercent: 10,
      interestRate: 5.75,
      propertyTaxRate: 1.05,
      monthlyRent: 2950,
      loanTermYears: 30,
      hoaMonthly: 0,
      maintenanceRate: 0.8,
      homeAppreciationRate: 5.25,
      rentGrowthRate: 4.25,
      inflationRate: 4.25,
      investmentReturnRate: 6.0,
      opportunityCostRate: 6.0,
    },
  },
];

export interface AssumptionGuideItem {
  id: string;
  title: string;
  shortTip: string;
  explanation: string;
  modelImpact: string;
  inputKey?: keyof CalculatorInputs;
  unit?: string;
}

export const FINANCIAL_ASSUMPTIONS_GUIDE: AssumptionGuideItem[] = [
  {
    id: 'home-appreciation',
    title: 'Annual Home Appreciation',
    inputKey: 'homeAppreciationRate',
    unit: '%/yr',
    shortTip: 'Expected yearly compound growth in the property’s market value.',
    explanation:
      'Compounds your home’s value monthly over the loan term. Historically, U.S. residential real estate has averaged roughly 3%–4% annually, though local supply and inflation shift this significantly.',
    modelImpact:
      'Higher appreciation accelerates home equity and moves the rent-vs-buy break-even point earlier.',
  },
  {
    id: 'rent-growth',
    title: 'Expected Annual Rent Increase',
    inputKey: 'rentGrowthRate',
    unit: '%/yr',
    shortTip: 'Yearly percentage increase applied at each annual lease renewal.',
    explanation:
      'Models how much your comparable monthly rent rises each year. While a fixed-rate mortgage locks in principal and interest for 15–30 years, market rent typically compounds alongside local wages and inflation.',
    modelImpact:
      'Higher rent growth makes long-term renting substantially costlier and widens the buyer’s wealth lead over time.',
  },
  {
    id: 'opportunity-cost',
    title: 'Opportunity Cost of Down Payment',
    inputKey: 'opportunityCostRate',
    unit: '%/yr',
    shortTip: 'Annual return foregone by locking upfront down payment and closing cash into home equity.',
    explanation:
      'Purchasing a home ties up substantial upfront capital in the down payment and closing costs. This input sets the annualized return that same upfront lump sum would earn in an alternative portfolio (such as equities or Treasuries) if you rented instead.',
    modelImpact:
      'Higher opportunity cost increases the renter’s starting portfolio growth rate and delays the rent-vs-buy break-even year.',
  },
  {
    id: 'investment-return',
    title: 'Renter Investment Return (Monthly Cashflow Savings)',
    inputKey: 'investmentReturnRate',
    unit: '%/yr',
    shortTip: 'Annualized yield on monthly cashflow differences invested by whichever side spends less.',
    explanation:
      'Whenever renting costs less per month than owning (or vice versa), the cashflow difference is invested into a side portfolio that compounds monthly at this rate.',
    modelImpact:
      'Higher market returns amplify ongoing monthly savings surpluses over long horizons.',
  },
  {
    id: 'property-tax-maintenance',
    title: 'Property Tax & Maintenance Reserve',
    inputKey: 'propertyTaxRate',
    unit: '%/yr',
    shortTip: 'Recurring ownership expenses that scale with property value and build zero equity.',
    explanation:
      'Both property taxes and routine upkeep (roof, HVAC, appliances) grow gradually as the home appreciates. Maintenance is modeled as an annual percentage reserve divided evenly across months.',
    modelImpact:
      'Higher tax or maintenance rates increase unrecoverable monthly ownership costs and delay break-even.',
  },
  {
    id: 'pmi-ltv',
    title: 'Down Payment & Automatic PMI Removal',
    inputKey: 'downPaymentPercent',
    unit: '%',
    shortTip: 'Private Mortgage Insurance applies under 20% down and drops automatically at 78% LTV.',
    explanation:
      'Loans with less than 20% down include PMI (modeled at 0.55%/yr of the initial loan). As monthly principal payments reduce your loan balance to 78% of the original purchase price, PMI is removed automatically.',
    modelImpact:
      'Lower down payments increase monthly costs early on and leave more upfront cash for a renter to invest, though leverage amplifies appreciation.',
  },
  {
    id: 'closing-selling-costs',
    title: 'Transaction Friction (Closing & Selling Costs)',
    inputKey: 'sellingCostRate',
    unit: '%',
    shortTip: 'Includes 3.0% upfront buyer closing costs and agent/transfer fees upon sale.',
    explanation:
      'Real estate is illiquid to enter and exit. Buyer net equity in the projection chart deducts estimated selling costs (commissions, transfer taxes, concessions) so wealth reflects actual realizable cash if sold that year.',
    modelImpact:
      'Transaction costs create an initial equity deficit that typically takes 4–8 years of appreciation and principal paydown to overcome.',
  },
  {
    id: 'tax-deduction',
    title: 'Federal Tax Deduction (Interest & Property Tax)',
    inputKey: 'marginalTaxRate',
    unit: '%',
    shortTip: 'Itemized deduction savings above the federal Standard Deduction ($750k loan cap, $10k SALT cap).',
    explanation:
      'Itemizing allows deducting mortgage interest on up to $750,000 of loan principal plus state/local property taxes up to the $10,000 SALT cap. Tax savings only apply to the portion exceeding your Standard Deduction ($15,000 Single / $30,000 Married).',
    modelImpact:
      'When itemized housing deductions exceed the standard deduction, after-tax monthly ownership cost drops, accelerating break-even.',
  },
  {
    id: 'inflation-rate',
    title: 'Inflation Rate (Rent, Maintenance & HOA)',
    inputKey: 'inflationRate',
    unit: '%/yr',
    shortTip: 'Annual cost inflation applied to rent renewals, property upkeep, insurance, and HOA dues.',
    explanation:
      'Models broad price inflation across recurring housing expenses. Adjusting the Inflation Rate slider updates rent growth, property maintenance reserves, homeowners insurance, and HOA dues simultaneously.',
    modelImpact:
      'Higher inflation accelerates rising rent and ownership upkeep, while fixed mortgage P&I remains locked in nominal dollars.',
  },
];

export interface MonthlyBreakdown {
  loanAmount: number;
  downPaymentAmount: number;
  buyingClosingCosts: number;
  upfrontCashRequired: number;
  principalAndInterest: number;
  month1Principal: number;
  month1Interest: number;
  propertyTax: number;
  homeInsurance: number;
  pmi: number;
  hoa: number;
  maintenance: number;
  totalMortgagePayment: number; // P&I + Tax + Insurance + PMI + HOA
  totalOwnershipOutflow: number; // totalMortgagePayment + Maintenance (pre-tax)
  annualDeductibleInterest: number;
  annualDeductiblePropertyTax: number;
  annualHousingItemized: number;
  standardDeductionBaseline: number;
  annualIncrementalDeduction: number;
  estimatedAnnualTaxSavings: number;
  estimatedMonthlyTaxSavings: number;
  afterTaxOwnershipOutflow: number; // totalOwnershipOutflow - estimatedMonthlyTaxSavings
  effectiveOwnershipOutflow: number; // uses afterTax if includeTaxDeduction is active
  monthlyRent: number;
  renterInsurance: number;
  totalRentOutflow: number;
  monthlyCashDifference: number; // effectiveOwnershipOutflow - totalRentOutflow
  netUnrecoverableOwnershipCost: number; // effectiveOwnershipOutflow - month1Principal
  monthlyForegoneDownPaymentReturn: number; // annualized foregone return on down payment / 12
}

export interface YearlyProjection {
  year: number;
  homeValue: number;
  loanBalance: number;
  annualPrincipalPaid: number;
  annualInterestPaid: number;
  cumulativePrincipalPaid: number;
  cumulativeInterestPaid: number;
  grossHomeEquity: number;
  netHomeEquity: number; // After selling costs
  buyerSideSavings: number;
  buyerTotalWealth: number; // netHomeEquity + buyerSideSavings
  renterPortfolio: number;
  foregoneDownPaymentReturn: number; // cumulative return foregone on down payment capital
  cumulativeAppreciation: number; // currentHomeValue - initial homePrice
  renterContributions: number; // upfrontCashRequired + cumulative monthly diff invested
  renterInvestmentGains: number; // renterPortfolio - renterContributions
  buyerSideContributions: number;
  buyerSideGains: number;
  netBuyAdvantage: number; // buyerTotalWealth - renterPortfolio
  annualBuyOutflow: number;
  annualRentOutflow: number;
  monthlyFixedPI: number;
  monthlyMortgagePITI: number;
  monthlyRentProjected: number;
  monthlyTotalRentOutflow: number;
  cumulativeBuyOutflow: number;
  cumulativeRentOutflow: number;
  pmiActive: boolean;
}

export interface CalculationResult {
  monthly: MonthlyBreakdown;
  yearly: YearlyProjection[];
  breakEvenMonth: number | null; // 1-indexed month when buyerTotalWealth >= renterPortfolio
  breakEvenYear: number | null; // decimal years
  pmiDropOffMonth: number | null;
  totalInterestOverLoan: number;
}

export function calculateMortgageAndRentVsBuy(inputs: CalculatorInputs): CalculationResult {
  const {
    homePrice,
    downPaymentPercent,
    interestRate,
    propertyTaxRate,
    monthlyRent,
    loanTermYears,
    homeInsuranceAnnual,
    hoaMonthly,
    maintenanceRate,
    homeAppreciationRate,
    rentGrowthRate,
    inflationRate,
    investmentReturnRate,
    opportunityCostRate,
    buyingClosingCostRate,
    sellingCostRate,
    pmiRate,
    includeTaxDeduction,
    marginalTaxRate,
    filingStatus,
  } = inputs;

  const downPaymentAmount = Math.round(homePrice * (downPaymentPercent / 100));
  const loanAmount = Math.max(0, homePrice - downPaymentAmount);
  const buyingClosingCosts = Math.round(homePrice * (buyingClosingCostRate / 100));
  const upfrontCashRequired = downPaymentAmount + buyingClosingCosts;

  const totalMonths = loanTermYears * 12;
  const monthlyRate = interestRate / 100 / 12;

  let principalAndInterest = 0;
  if (loanAmount > 0) {
    if (monthlyRate === 0) {
      principalAndInterest = loanAmount / totalMonths;
    } else {
      const factor = Math.pow(1 + monthlyRate, totalMonths);
      principalAndInterest = (loanAmount * (monthlyRate * factor)) / (factor - 1);
    }
  }

  const month1Interest = loanAmount * monthlyRate;
  const month1Principal = Math.min(loanAmount, Math.max(0, principalAndInterest - month1Interest));

  const propertyTax = (homePrice * (propertyTaxRate / 100)) / 12;
  const homeInsurance = homeInsuranceAnnual / 12;
  const hasInitialPMI = downPaymentPercent < 20 && loanAmount > 0;
  const pmi = hasInitialPMI ? (loanAmount * (pmiRate / 100)) / 12 : 0;
  const hoa = hoaMonthly;
  const maintenance = (homePrice * (maintenanceRate / 100)) / 12;

  const totalMortgagePayment = principalAndInterest + propertyTax + homeInsurance + pmi + hoa;
  const totalOwnershipOutflow = totalMortgagePayment + maintenance;

  // Federal Tax Deduction Estimate (Year 1 run-rate: $750k loan cap, $10k SALT cap)
  const qualifiedLoanRatio = loanAmount > 0 ? Math.min(1, 750000 / loanAmount) : 0;
  const annualDeductibleInterest = month1Interest * 12 * qualifiedLoanRatio;
  const annualDeductiblePropertyTax = Math.min(10000, propertyTax * 12);
  const annualHousingItemized = annualDeductibleInterest + annualDeductiblePropertyTax;
  const standardDeductionBaseline = filingStatus === 'married' ? 30000 : 15000;
  const annualIncrementalDeduction = Math.max(0, annualHousingItemized - standardDeductionBaseline);
  const estimatedAnnualTaxSavings = annualIncrementalDeduction * (marginalTaxRate / 100);
  const estimatedMonthlyTaxSavings = estimatedAnnualTaxSavings / 12;
  const afterTaxOwnershipOutflow = Math.max(0, totalOwnershipOutflow - estimatedMonthlyTaxSavings);
  const effectiveOwnershipOutflow = includeTaxDeduction
    ? afterTaxOwnershipOutflow
    : totalOwnershipOutflow;

  const renterInsurance = 20;
  const totalRentOutflow = monthlyRent + renterInsurance;
  const monthlyCashDifference = effectiveOwnershipOutflow - totalRentOutflow;
  const netUnrecoverableOwnershipCost = effectiveOwnershipOutflow - month1Principal;
  const monthlyForegoneDownPaymentReturn = (downPaymentAmount * (opportunityCostRate / 100)) / 12;

  const monthly: MonthlyBreakdown = {
    loanAmount,
    downPaymentAmount,
    buyingClosingCosts,
    upfrontCashRequired,
    principalAndInterest,
    month1Principal,
    month1Interest,
    propertyTax,
    homeInsurance,
    pmi,
    hoa,
    maintenance,
    totalMortgagePayment,
    totalOwnershipOutflow,
    annualDeductibleInterest,
    annualDeductiblePropertyTax,
    annualHousingItemized,
    standardDeductionBaseline,
    annualIncrementalDeduction,
    estimatedAnnualTaxSavings,
    estimatedMonthlyTaxSavings,
    afterTaxOwnershipOutflow,
    effectiveOwnershipOutflow,
    monthlyRent,
    renterInsurance,
    totalRentOutflow,
    monthlyCashDifference,
    netUnrecoverableOwnershipCost,
    monthlyForegoneDownPaymentReturn,
  };

  // Monthly simulation across full loan term
  const monthlyHomeAppreciation = Math.pow(1 + homeAppreciationRate / 100, 1 / 12) - 1;
  const monthlyRentGrowth = Math.pow(1 + rentGrowthRate / 100, 1 / 12) - 1;
  const monthlyInvReturn = Math.pow(1 + investmentReturnRate / 100, 1 / 12) - 1;
  const monthlyOppCostReturn = Math.pow(1 + opportunityCostRate / 100, 1 / 12) - 1;

  let balance = loanAmount;
  let currentHomeValue = homePrice;
  let currentRent = monthlyRent;
  let currentRenterInsurance = renterInsurance;

  // Renter invests the buyer's upfront cash (down payment + closing costs) at opportunityCostRate
  // and monthly cashflow savings at investmentReturnRate
  let renterUpfrontPortfolio = upfrontCashRequired;
  let renterSavingsPortfolio = 0;
  let renterPortfolio = upfrontCashRequired;
  let renterContributions = upfrontCashRequired;
  let buyerSideSavings = 0;
  let buyerSideContributions = 0;

  let cumulativePrincipalPaid = 0;
  let cumulativeInterestPaid = 0;
  let cumulativeBuyOutflow = upfrontCashRequired;
  let cumulativeRentOutflow = 0;

  let breakEvenMonth: number | null = null;
  let pmiDropOffMonth: number | null = null;

  const yearly: YearlyProjection[] = [];

  let yearPrincipal = 0;
  let yearInterest = 0;
  let yearMortgagePITI = 0;
  let yearRentBase = 0;
  let yearBuyOutflow = 0;
  let yearRentOutflow = 0;

  for (let m = 1; m <= totalMonths; m++) {
    // Appreciate home and grow rent each month
    currentHomeValue *= 1 + monthlyHomeAppreciation;
    if (m > 1 && (m - 1) % 12 === 0) {
      // Annual step for rent & renter insurance feels realistic, or smooth monthly:
      // Let's apply annual rent adjustment at start of each new lease year (month 13, 25, ...)
    }
    const leaseYearIndex = Math.floor((m - 1) / 12);
    const activeMonthlyRent = monthlyRent * Math.pow(1 + rentGrowthRate / 100, leaseYearIndex);
    const activeRenterIns = renterInsurance * Math.pow(1 + inflationRate / 100, leaseYearIndex);

    // Mortgage amortization for month m
    const interestForMonth = balance * monthlyRate;
    const principalForMonth = balance > 0 ? Math.min(balance, Math.max(0, principalAndInterest - interestForMonth)) : 0;
    const actualPI = principalForMonth + interestForMonth;
    balance = Math.max(0, balance - principalForMonth);

    // PMI drops off automatically once loan balance <= 78% of original home price
    const currentOriginalLTV = homePrice > 0 ? balance / homePrice : 0;
    const pmiActiveThisMonth = hasInitialPMI && currentOriginalLTV > 0.78;
    if (hasInitialPMI && !pmiActiveThisMonth && pmiDropOffMonth === null) {
      pmiDropOffMonth = m;
    }
    const pmiForMonth = pmiActiveThisMonth ? pmi : 0;

    // Property tax scales with home value; insurance, maintenance, and HOA scale with inflationRate
    const taxForMonth = (currentHomeValue * (propertyTaxRate / 100)) / 12;
    const insForMonth = (homeInsuranceAnnual * Math.pow(1 + inflationRate / 100, (m - 1) / 12)) / 12;
    const maintForMonth =
      (homePrice * (maintenanceRate / 100) * Math.pow(1 + inflationRate / 100, (m - 1) / 12)) / 12;
    const hoaForMonth = hoaMonthly * Math.pow(1 + inflationRate / 100, (m - 1) / 12);
    void currentRent;
    void currentRenterInsurance;
    void monthlyRentGrowth;

    const qualifiedRatioMonth = balance > 0 ? Math.min(1, 750000 / balance) : 0;
    const deductibleInterestMonth = interestForMonth * qualifiedRatioMonth;
    const deductibleTaxMonth = Math.min(10000 / 12, taxForMonth);
    const incrementalDeductionMonth = Math.max(
      0,
      deductibleInterestMonth + deductibleTaxMonth - standardDeductionBaseline / 12
    );
    const taxSavingsMonth = includeTaxDeduction
      ? incrementalDeductionMonth * (marginalTaxRate / 100)
      : 0;

    const buyOutflowThisMonth = Math.max(
      0,
      actualPI +
        taxForMonth +
        insForMonth +
        pmiForMonth +
        hoaForMonth +
        maintForMonth -
        taxSavingsMonth
    );
    const rentOutflowThisMonth = activeMonthlyRent + activeRenterIns;

    // Compound existing investment portfolios
    renterUpfrontPortfolio *= 1 + monthlyOppCostReturn;
    renterSavingsPortfolio *= 1 + monthlyInvReturn;
    buyerSideSavings *= 1 + monthlyInvReturn;

    // Invest monthly cashflow difference into whichever side spends less this month
    const cashDiff = buyOutflowThisMonth - rentOutflowThisMonth;
    if (cashDiff > 0) {
      renterSavingsPortfolio += cashDiff;
      renterContributions += cashDiff;
    } else if (cashDiff < 0) {
      buyerSideSavings += -cashDiff;
      buyerSideContributions += -cashDiff;
    }
    renterPortfolio = renterUpfrontPortfolio + renterSavingsPortfolio;

    yearPrincipal += principalForMonth;
    yearInterest += interestForMonth;
    yearMortgagePITI += actualPI + taxForMonth + insForMonth + pmiForMonth + hoaForMonth;
    yearRentBase += activeMonthlyRent;
    cumulativePrincipalPaid += principalForMonth;
    cumulativeInterestPaid += interestForMonth;
    yearBuyOutflow += buyOutflowThisMonth;
    yearRentOutflow += rentOutflowThisMonth;
    cumulativeBuyOutflow += buyOutflowThisMonth;
    cumulativeRentOutflow += rentOutflowThisMonth;

    const sellingCost = currentHomeValue * (sellingCostRate / 100);
    const grossHomeEquity = currentHomeValue - balance;
    const netHomeEquity = grossHomeEquity - sellingCost;
    const buyerTotalWealth = netHomeEquity + buyerSideSavings;

    if (breakEvenMonth === null && buyerTotalWealth >= renterPortfolio) {
      breakEvenMonth = m;
    }

    if (m % 12 === 0) {
      const year = m / 12;
      const foregoneDownPaymentReturn =
        downPaymentAmount * (Math.pow(1 + monthlyOppCostReturn, m) - 1);
      yearly.push({
        year,
        homeValue: currentHomeValue,
        loanBalance: balance,
        annualPrincipalPaid: yearPrincipal,
        annualInterestPaid: yearInterest,
        cumulativePrincipalPaid,
        cumulativeInterestPaid,
        grossHomeEquity,
        netHomeEquity,
        buyerSideSavings,
        buyerTotalWealth,
        renterPortfolio,
        foregoneDownPaymentReturn,
        cumulativeAppreciation: currentHomeValue - homePrice,
        renterContributions,
        renterInvestmentGains: renterPortfolio - renterContributions,
        buyerSideContributions,
        buyerSideGains: buyerSideSavings - buyerSideContributions,
        netBuyAdvantage: buyerTotalWealth - renterPortfolio,
        annualBuyOutflow: yearBuyOutflow,
        annualRentOutflow: yearRentOutflow,
        monthlyFixedPI: principalAndInterest,
        monthlyMortgagePITI: yearMortgagePITI / 12,
        monthlyRentProjected: yearRentBase / 12,
        monthlyTotalRentOutflow: yearRentOutflow / 12,
        cumulativeBuyOutflow,
        cumulativeRentOutflow,
        pmiActive: pmiActiveThisMonth,
      });

      yearPrincipal = 0;
      yearInterest = 0;
      yearMortgagePITI = 0;
      yearRentBase = 0;
      yearBuyOutflow = 0;
      yearRentOutflow = 0;
    }
  }

  return {
    monthly,
    yearly,
    breakEvenMonth,
    breakEvenYear: breakEvenMonth !== null ? Number((breakEvenMonth / 12).toFixed(1)) : null,
    pmiDropOffMonth,
    totalInterestOverLoan: cumulativeInterestPaid,
  };
}

export function formatCurrency(value: number, compact = false): string {
  if (!Number.isFinite(value)) return '$0';
  if (compact) {
    const abs = Math.abs(value);
    const sign = value < 0 ? '-' : '';
    if (abs >= 1_000_000) {
      return `${sign}$${(abs / 1_000_000).toFixed(2)}M`;
    }
    if (abs >= 1_000) {
      return `${sign}$${Math.round(abs / 1_000)}k`;
    }
  }
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(Math.round(value));
}

export function formatCurrencyExact(value: number): string {
  if (!Number.isFinite(value)) return '$0.00';
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value);
}

export function exportScheduleToCSV(inputs: CalculatorInputs, result: CalculationResult): void {
  const headers = [
    'Year',
    'Home Value ($)',
    'Loan Balance ($)',
    'Annual Principal ($)',
    'Annual Interest ($)',
    'Gross Home Equity ($)',
    'Net Home Equity After Selling ($)',
    'Buyer Side Savings ($)',
    'Buyer Total Net Wealth ($)',
    'Renter Portfolio ($)',
    'Net Buy Advantage ($)',
    'Annual Ownership Outflow ($)',
    'Annual Rent Outflow ($)',
  ];

  const rows = result.yearly.map((row) => [
    row.year,
    Math.round(row.homeValue),
    Math.round(row.loanBalance),
    Math.round(row.annualPrincipalPaid),
    Math.round(row.annualInterestPaid),
    Math.round(row.grossHomeEquity),
    Math.round(row.netHomeEquity),
    Math.round(row.buyerSideSavings),
    Math.round(row.buyerTotalWealth),
    Math.round(row.renterPortfolio),
    Math.round(row.netBuyAdvantage),
    Math.round(row.annualBuyOutflow),
    Math.round(row.annualRentOutflow),
  ]);

  const meta = [
    `# Keystone Mortgage & Rent-vs-Buy Schedule`,
    `# Home Price: $${inputs.homePrice}, Down Payment: ${inputs.downPaymentPercent}%, Rate: ${inputs.interestRate}%, Term: ${inputs.loanTermYears} yrs, Property Tax: ${inputs.propertyTaxRate}%, Starting Rent: $${inputs.monthlyRent}/mo`,
    headers.join(','),
    ...rows.map((r) => r.join(',')),
  ].join('\n');

  const blob = new Blob([meta], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', `keystone-mortgage-rent-vs-buy-${inputs.loanTermYears}yr.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
