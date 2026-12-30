/* Question bank: entrance tests, semester exams and job interviews.
 * f = field, l = level (1 Diploma, 2 Bachelor, 3 Masters, 4 PhD; harder as it rises), a = index of correct option.
 * The administrator can extend this list: add objects with a unique id. */
(function (root) {
  const Q = [
    // ---------------- general (entrance tests)
    ['gen', 1, 'Scarcity in economics means that:', ['Resources are limited relative to wants', 'Goods are always expensive', 'Governments control supply', 'Money is unlimited'], 0],
    ['gen', 1, 'If the price of a normal good falls, quantity demanded usually:', ['Rises', 'Falls', 'Stays the same', 'Becomes zero'], 0],
    ['gen', 1, 'Opportunity cost is:', ['The value of the next best alternative given up', 'The money price of a good', 'The total cost of production', 'A tax on imports'], 0],
    ['gen', 1, 'Inflation is best described as:', ['A sustained rise in the general price level', 'A rise in the price of one good', 'A fall in unemployment', 'An increase in exports'], 0],
    ['gen', 1, 'GDP measures:', ['The market value of final goods and services produced in a country in a period', 'Total government revenue', 'The money supply', 'Total exports only'], 0],
    ['gen', 1, 'Simple interest on 100,000 at 10% per year for 2 years is:', ['20,000', '10,000', '21,000', '12,100'], 0],
    ['gen', 1, 'A person who is willing and able to work but cannot find a job is:', ['Unemployed', 'Out of the labour force', 'Underemployed by choice', 'Retired'], 0],
    ['gen', 1, 'Which of these is a direct tax?', ['Income tax', 'VAT', 'Import duty', 'Excise duty'], 0],
    ['gen', 1, 'A central bank is mainly responsible for:', ['Monetary policy and price stability', 'Collecting income tax', 'Building roads', 'Running private firms'], 0],
    ['gen', 1, 'If 40 of 50 people in the labour force are employed, the unemployment rate is:', ['20%', '40%', '80%', '10%'], 0],
    ['gen', 2, 'A depreciation of the home currency usually makes exports:', ['Cheaper for foreign buyers', 'More expensive for foreign buyers', 'Illegal', 'Unaffected'], 0],
    ['gen', 2, 'Insurance works mainly by:', ['Pooling risks across many policyholders', 'Guaranteeing profits to firms', 'Printing money', 'Lending to governments'], 0],

    // ---------------- economics
    ['econ', 1, 'The law of supply states that, other things equal, a higher price leads to:', ['A higher quantity supplied', 'A lower quantity supplied', 'No change in supply', 'Lower demand'], 0],
    ['econ', 1, 'A market equilibrium occurs where:', ['Quantity demanded equals quantity supplied', 'Price equals zero', 'Supply is greatest', 'Government sets the price'], 0],
    ['econ', 1, 'Price elasticity of demand of -0.4 means demand is:', ['Inelastic', 'Elastic', 'Unit elastic', 'Perfectly elastic'], 0],
    ['econ', 2, 'Expansionary fiscal policy includes:', ['Higher government spending or lower taxes', 'Higher policy interest rates', 'Lower money supply', 'Higher reserve requirements'], 0],
    ['econ', 2, 'Real GDP differs from nominal GDP because it:', ['Removes the effect of price changes', 'Includes exports only', 'Excludes government spending', 'Is measured in foreign currency'], 0],
    ['econ', 2, 'The marginal propensity to consume is 0.8. The simple spending multiplier is:', ['5', '0.8', '1.25', '8'], 0],
    ['econ', 2, 'Demand-pull inflation is caused by:', ['Aggregate demand growing faster than productive capacity', 'Rising oil prices only', 'A fall in money supply', 'Higher productivity'], 0],
    ['econ', 2, 'The Phillips curve shows a short-run trade-off between:', ['Inflation and unemployment', 'Exports and imports', 'Taxes and spending', 'Savings and investment'], 0],
    ['econ', 3, 'Under the Taylor rule, if inflation rises 1 point above target with a zero output gap, the policy rate should rise by about:', ['1.5 points', '0.5 points', '0 points', '3 points'], 0],
    ['econ', 3, 'Crowding out refers to:', ['Government borrowing raising interest rates and reducing private investment', 'Too many firms in a market', 'Imports replacing local goods', 'Banks refusing deposits'], 0],
    ['econ', 3, 'Under purchasing power parity, if home inflation is 10% and foreign inflation 2%, the home currency should:', ['Depreciate by about 8%', 'Appreciate by about 8%', 'Stay fixed', 'Depreciate by about 12%'], 0],
    ['econ', 3, 'A Gini coefficient closer to 1 indicates:', ['Greater income inequality', 'Greater equality', 'Higher GDP', 'Lower inflation'], 0],

    // ---------------- finance
    ['fin', 1, 'The present value of 110,000 received in one year at a 10% discount rate is:', ['100,000', '110,000', '99,000', '121,000'], 0],
    ['fin', 1, 'Equity in a firm represents:', ['Owners\' claims on the firm\'s assets', 'Money owed to banks', 'Sales revenue', 'Taxes payable'], 0],
    ['fin', 1, 'Diversification reduces:', ['Unsystematic (firm-specific) risk', 'All market risk', 'Inflation', 'Interest rates'], 0],
    ['fin', 2, 'A project should be accepted under the NPV rule when NPV is:', ['Greater than zero', 'Less than zero', 'Equal to the initial cost', 'Equal to the interest rate'], 0],
    ['fin', 2, 'When market interest rates rise, the price of an existing fixed-coupon bond:', ['Falls', 'Rises', 'Stays the same', 'Doubles'], 0],
    ['fin', 2, 'Working capital equals:', ['Current assets minus current liabilities', 'Total assets minus equity', 'Revenue minus costs', 'Long-term debt plus equity'], 0],
    ['fin', 2, 'Financial leverage means using:', ['Debt to finance assets', 'Only equity', 'Government grants', 'Retained earnings only'], 0],
    ['fin', 3, 'In the CAPM, a stock with beta 1.5, risk-free rate 5% and market return 11% has expected return:', ['14%', '16.5%', '11%', '9%'], 0],
    ['fin', 3, 'The internal rate of return is the discount rate at which:', ['NPV equals zero', 'Profit is maximised', 'Cash flows double', 'Debt equals equity'], 0],
    ['fin', 3, 'The weighted average cost of capital is used as:', ['The discount rate for average-risk projects', 'The tax rate', 'The inflation target', 'The dividend payout ratio'], 0],

    // ---------------- banking
    ['bank', 1, 'A bank\'s main source of funds is usually:', ['Customer deposits', 'Taxes', 'Import duties', 'Insurance claims'], 0],
    ['bank', 1, 'The spread of a bank is:', ['Lending rate minus deposit rate', 'Deposits minus loans', 'Profit minus tax', 'Capital minus reserves'], 0],
    ['bank', 1, 'A non-performing loan is one where:', ['Repayments are seriously overdue', 'The loan is fully repaid', 'Interest is zero', 'The borrower is the government'], 0],
    ['bank', 2, 'With a 10% reserve requirement, the simple money multiplier is:', ['10', '0.1', '100', '1'], 0],
    ['bank', 2, 'Raising the reserve requirement tends to:', ['Reduce bank lending', 'Increase bank lending', 'Lower inflation expectations to zero', 'Raise exports immediately'], 0],
    ['bank', 2, 'Credit risk is the risk that:', ['A borrower fails to repay', 'Interest rates change', 'The currency depreciates', 'Staff make errors'], 0],
    ['bank', 2, 'Liquidity risk for a bank is the risk of:', ['Being unable to meet withdrawals as they fall due', 'Making a loss on loans', 'Paying too much tax', 'Having too many branches'], 0],
    ['bank', 3, 'Basel capital rules mainly require banks to hold:', ['Minimum capital relative to risk-weighted assets', 'All deposits as cash', 'Only government bonds', 'No foreign currency'], 0],
    ['bank', 3, 'A lender of last resort is:', ['The central bank lending to solvent but illiquid banks', 'The largest commercial bank', 'The Ministry of Finance', 'An insurance company'], 0],
    ['bank', 3, 'A bank run is most likely when:', ['Depositors lose confidence and withdraw at once', 'Interest rates are stable', 'Loans are well collateralised', 'Deposits are fully insured'], 0],

    // ---------------- taxation
    ['tax', 1, 'VAT is charged on:', ['Value added at each stage of production and sale', 'Income only', 'Property only', 'Imports only'], 0],
    ['tax', 1, 'PAYE refers to:', ['Income tax withheld by employers from wages', 'A tax on profits', 'A customs duty', 'A property rate'], 0],
    ['tax', 1, 'Tax evasion is:', ['Illegally avoiding paying tax owed', 'Legally reducing tax through allowances', 'Paying tax early', 'A type of VAT'], 0],
    ['tax', 2, 'A progressive tax is one where:', ['The average tax rate rises as income rises', 'Everyone pays the same amount', 'The rate falls as income rises', 'Only firms pay'], 0],
    ['tax', 2, 'The tax gap is the difference between:', ['Tax owed and tax actually collected', 'Income tax and VAT', 'Imports and exports', 'Revenue and spending'], 0],
    ['tax', 2, 'The incidence of a tax refers to:', ['Who ultimately bears its burden', 'Who collects it', 'When it is paid', 'Its legal name'], 0],
    ['tax', 2, 'Raising audit intensity mainly aims to:', ['Increase compliance by raising the chance of detection', 'Lower tax rates', 'Reduce government spending', 'Increase imports'], 0],
    ['tax', 3, 'The Laffer curve suggests that beyond some rate, raising tax rates can:', ['Reduce total tax revenue', 'Always raise revenue', 'Have no effect', 'Reduce inflation to zero'], 0],
    ['tax', 3, 'Transfer pricing risk arises when:', ['Related companies set internal prices to shift profits to low-tax places', 'Firms change their logo', 'VAT is refunded', 'Customs officers rotate'], 0],
    ['tax', 3, 'Import duty of 10% on goods worth 200,000 plus VAT of 18% on the duty-inclusive value gives total taxes of:', ['59,600', '56,000', '36,000', '39,600'], 0],

    // ---------------- insurance
    ['ins', 1, 'An insurance premium is:', ['The price paid for insurance cover', 'The amount paid on a claim', 'The insurer\'s capital', 'A tax'], 0],
    ['ins', 1, 'The principle of indemnity means the insured should:', ['Be restored to their position before the loss, not profit', 'Receive double the loss', 'Receive nothing', 'Pay the insurer for losses'], 0],
    ['ins', 1, 'Insurable interest means the policyholder:', ['Would suffer a financial loss if the insured event happens', 'Works for the insurer', 'Owns shares in the insurer', 'Has never made a claim'], 0],
    ['ins', 2, 'Adverse selection occurs when:', ['Higher-risk people are more likely to buy insurance', 'Insurers refuse all claims', 'Premiums are too low for everyone', 'The insurer goes bankrupt'], 0],
    ['ins', 2, 'Moral hazard in insurance is:', ['Taking more risk because one is insured', 'Selling insurance without a licence', 'Fraud by the insurer', 'A natural disaster'], 0],
    ['ins', 2, 'The loss ratio is:', ['Claims paid divided by premiums earned', 'Premiums divided by capital', 'Profit divided by assets', 'Policies sold divided by staff'], 0],
    ['ins', 2, 'Reinsurance is:', ['Insurance bought by insurers to share large risks', 'Renewing a policy', 'A government grant', 'A type of life cover'], 0],
    ['ins', 3, 'If the chance of a loss is 1% per year and the loss is 2,000,000, the pure (fair) annual premium is:', ['20,000', '200,000', '2,000', '10,000'], 0],
    ['ins', 3, 'The combined ratio above 100% means an insurer:', ['Is making an underwriting loss', 'Is very profitable', 'Has no claims', 'Holds too much capital'], 0],
    ['ins', 3, 'Solvency regulation for insurers mainly ensures:', ['They hold enough capital to pay future claims', 'They pay dividends', 'Premiums are equal for all', 'They only sell health cover'], 0],

    // ---------------- accounting
    ['acc', 1, 'The accounting equation is:', ['Assets = Liabilities + Equity', 'Assets = Revenue - Expenses', 'Equity = Assets + Liabilities', 'Profit = Assets - Equity'], 0],
    ['acc', 1, 'Revenue minus expenses equals:', ['Profit (or loss)', 'Equity', 'Cash', 'Assets'], 0],
    ['acc', 1, 'Depreciation allocates:', ['The cost of a fixed asset over its useful life', 'Revenue to customers', 'Cash to owners', 'Tax to the government'], 0],
    ['acc', 2, 'A firm with current assets 300,000 and current liabilities 150,000 has a current ratio of:', ['2.0', '0.5', '1.5', '450,000'], 0],
    ['acc', 2, 'Accrual accounting records revenue when:', ['It is earned, not when cash is received', 'Cash is received only', 'The year ends', 'Tax is paid'], 0],
    ['acc', 2, 'An audit provides:', ['An independent opinion on whether financial statements are fairly presented', 'A guarantee of profit', 'A tax refund', 'A loan'], 0],
    ['acc', 2, 'Gross profit equals:', ['Sales minus cost of goods sold', 'Sales minus all expenses', 'Assets minus liabilities', 'Net profit plus tax'], 0],
    ['acc', 3, 'Straight-line depreciation on an asset costing 500,000 with residual value 100,000 over 4 years is:', ['100,000 per year', '125,000 per year', '150,000 per year', '80,000 per year'], 0],
    ['acc', 3, 'Return on equity is:', ['Net income divided by shareholders\' equity', 'Sales divided by assets', 'Debt divided by equity', 'Cash divided by liabilities'], 0],
    ['acc', 3, 'Under double entry, every transaction affects:', ['At least two accounts with equal debits and credits', 'Only the cash account', 'Only revenue', 'Only the balance sheet total'], 0],

    // ---------------- planning & policy
    ['plan', 1, 'A national development plan sets out:', ['Priorities, targets and strategies for development over a period', 'Daily market prices', 'Bank interest rates', 'Firm wages'], 0],
    ['plan', 1, 'A budget deficit occurs when:', ['Government spending exceeds revenue', 'Revenue exceeds spending', 'Exports exceed imports', 'Inflation is negative'], 0],
    ['plan', 1, 'Monitoring and evaluation is used to:', ['Track progress and assess results of policies', 'Collect customs duty', 'Print currency', 'Set exchange rates'], 0],
    ['plan', 2, 'Cost-benefit analysis compares:', ['The social costs and benefits of a project', 'Only financial profit', 'Tax revenue and inflation', 'Imports and exports'], 0],
    ['plan', 2, 'A public good is:', ['Non-rival and non-excludable', 'Sold only by government', 'Always free of charge', 'Rival and excludable'], 0],
    ['plan', 2, 'Infrastructure investment mainly raises growth through:', ['Higher productivity of private firms', 'Lower exports', 'Higher reserve requirements', 'Reduced education'], 0],
    ['plan', 2, 'A medium-term expenditure framework links:', ['Policy priorities to multi-year budget ceilings', 'Exchange rates to wages', 'Banks to insurers', 'Imports to tariffs only'], 0],
    ['plan', 3, 'Debt sustainability analysis assesses whether:', ['A government can service its debt without major adjustment', 'Banks hold enough deposits', 'Inflation is on target', 'Firms pay dividends'], 0],
    ['plan', 3, 'The primary balance excludes:', ['Interest payments on debt', 'Tax revenue', 'Capital spending', 'Wages'], 0],
    ['plan', 3, 'A logframe (logical framework) links:', ['Inputs, activities, outputs, outcomes and impact', 'Assets and liabilities', 'Supply and demand', 'Premiums and claims'], 0],

    // ---------------- education
    ['edu', 1, 'Human capital refers to:', ['Skills, knowledge and health that raise productivity', 'Factory machines', 'Money in banks', 'Land'], 0],
    ['edu', 1, 'Formative assessment is mainly used to:', ['Give feedback that improves learning during a course', 'Award final certificates', 'Rank schools nationally', 'Set fees'], 0],
    ['edu', 1, 'The pupil-teacher ratio measures:', ['Number of pupils per teacher', 'Teacher salaries', 'Exam pass rate', 'School fees'], 0],
    ['edu', 2, 'Private returns to education include:', ['Higher lifetime earnings', 'Lower tax revenue', 'Higher inflation', 'Lower exports'], 0],
    ['edu', 2, 'A positive externality of education is:', ['Benefits to society beyond the individual, such as better civic participation', 'Higher fees', 'Teacher strikes', 'Exam cheating'], 0],
    ['edu', 2, 'Learner-centred teaching emphasises:', ['Active participation of learners', 'Only lectures', 'Memorising without understanding', 'Punishment'], 0],
    ['edu', 3, 'Bloom\'s taxonomy classifies:', ['Levels of learning objectives', 'Types of school buildings', 'Teacher pay grades', 'Government budgets'], 0],
    ['edu', 3, 'Validity of an assessment means it:', ['Measures what it is intended to measure', 'Gives the same result every time', 'Is very difficult', 'Is short'], 0],
    ['edu', 3, 'Subsidising tuition is justified economically when:', ['Social benefits of education exceed private benefits', 'Students are rich', 'Universities have no costs', 'Inflation is high'], 0],
    ['edu', 2, 'Reliability of a test refers to:', ['Consistency of its results', 'Its relevance to the job', 'Its cost', 'Its length'], 0],

    // ---------------- agriculture
    ['agri', 1, 'Crop rotation helps to:', ['Maintain soil fertility and reduce pests', 'Increase rainfall', 'Raise food prices', 'Reduce labour supply'], 0],
    ['agri', 1, 'Food security exists when people have:', ['Reliable access to sufficient, safe and nutritious food', 'Only cash crops', 'Government jobs', 'Imported food only'], 0],
    ['agri', 1, 'Irrigation mainly reduces dependence on:', ['Rainfall', 'Fertiliser', 'Labour', 'Seeds'], 0],
    ['agri', 2, 'Post-harvest losses can be reduced by:', ['Better storage and processing', 'Planting later', 'Selling seeds', 'Raising taxes'], 0],
    ['agri', 2, 'Agricultural prices are often volatile because:', ['Supply depends on weather and demand is inelastic', 'Farmers set prices together', 'Demand is very elastic', 'There are no markets'], 0],
    ['agri', 2, 'Crop insurance mainly protects farmers against:', ['Losses from weather shocks such as drought', 'High profits', 'Low wages', 'Taxes'], 0],
    ['agri', 2, 'Value addition in agriculture means:', ['Processing raw produce into higher-value products', 'Selling at harvest', 'Using more land', 'Paying lower wages'], 0],
    ['agri', 3, 'Diminishing marginal returns to fertiliser means:', ['Each extra unit adds less output than the one before', 'Output falls immediately', 'Output doubles', 'Fertiliser has no effect'], 0],
    ['agri', 3, 'Contract farming links:', ['Farmers and buyers through agreements on supply and price', 'Banks and insurers', 'Teachers and pupils', 'Importers and customs'], 0],
    ['agri', 3, 'Total factor productivity in agriculture rises when:', ['More output is produced from the same inputs', 'More land is used', 'More labour is hired', 'Prices rise'], 0],

    // ---------------- engineering
    ['eng', 1, 'Preventive maintenance aims to:', ['Reduce breakdowns before they happen', 'Repair only after failure', 'Increase energy use', 'Replace workers'], 0],
    ['eng', 1, 'A bill of quantities lists:', ['Materials and work items with quantities for a project', 'Employee names', 'Tax rates', 'Bank loans'], 0],
    ['eng', 1, 'Capacity utilisation is:', ['Actual output as a share of potential output', 'Number of machines', 'Total wages', 'Energy price'], 0],
    ['eng', 2, 'A Gantt chart is used for:', ['Scheduling project activities over time', 'Measuring inflation', 'Designing bridges', 'Calculating tax'], 0],
    ['eng', 2, 'The critical path in a project is:', ['The longest sequence of dependent tasks determining minimum duration', 'The cheapest route', 'The safest method', 'The first task'], 0],
    ['eng', 2, 'Economies of scale occur when:', ['Average cost falls as output rises', 'Average cost rises with output', 'Prices fall for buyers', 'Wages rise'], 0],
    ['eng', 2, 'Quality control in manufacturing aims to:', ['Ensure products meet specified standards', 'Increase output regardless of defects', 'Lower wages', 'Avoid taxes'], 0],
    ['eng', 3, 'Labour productivity is:', ['Output per worker or per hour', 'Wage per worker', 'Workers per firm', 'Hours per week'], 0],
    ['eng', 3, 'Lean production focuses on:', ['Eliminating waste in processes', 'Holding large inventories', 'Hiring more managers', 'Raising prices'], 0],
    ['eng', 3, 'A project with cost 1,000,000 that saves 250,000 per year has a simple payback period of:', ['4 years', '2.5 years', '5 years', '0.25 years'], 0],

    // ---------------- business management
    ['bus', 1, 'Marketing mix (4Ps) includes product, price, place and:', ['Promotion', 'Profit', 'People only', 'Production'], 0],
    ['bus', 1, 'A SWOT analysis covers strengths, weaknesses, opportunities and:', ['Threats', 'Taxes', 'Targets', 'Trends'], 0],
    ['bus', 1, 'Break-even is where:', ['Total revenue equals total cost', 'Profit is maximised', 'Sales are zero', 'Costs are zero'], 0],
    ['bus', 2, 'A firm with fixed costs 100,000, price 50 and variable cost 30 per unit breaks even at:', ['5,000 units', '2,000 units', '3,333 units', '10,000 units'], 0],
    ['bus', 2, 'Market share is:', ['A firm\'s sales as a percentage of total market sales', 'Shares sold on the stock market', 'Profit per share', 'Number of customers'], 0],
    ['bus', 2, 'Delegation in management means:', ['Assigning authority and tasks to subordinates', 'Doing all tasks yourself', 'Firing staff', 'Raising prices'], 0],
    ['bus', 2, 'A competitive advantage is:', ['Something that lets a firm outperform rivals', 'A government subsidy only', 'High costs', 'A tax exemption only'], 0],
    ['bus', 3, 'Price discrimination requires that a firm:', ['Has market power and can separate customer groups', 'Sells one product only', 'Has no competitors abroad', 'Pays high wages'], 0],
    ['bus', 3, 'Cash flow differs from profit because:', ['Timing of cash receipts and payments differs from when revenue and costs are recognised', 'Profit ignores sales', 'Cash includes taxes only', 'They are always equal'], 0],
    ['bus', 3, 'Corporate governance concerns:', ['How a company is directed and controlled', 'Only marketing', 'Production lines', 'Customer service only'], 0],
    // ---------------- law
    ['law', 1, 'In a criminal case, the prosecution must usually prove guilt:', ['Beyond reasonable doubt', 'On a balance of probabilities', 'Only with a confession', 'By majority vote of the public'], 0],
    ['law', 1, 'A contract generally requires offer, acceptance and:', ['Consideration', 'A court stamp', 'Three witnesses', 'A government licence'], 0],
    ['law', 1, 'A limited liability company is:', ['A separate legal person from its owners', 'Owned by the government', 'Always a sole proprietorship', 'Not allowed to sue'], 0],
    ['law', 2, 'Bribing a public official is primarily an offence of:', ['Corruption', 'Defamation', 'Trespass', 'Negligence'], 0],
    ['law', 2, 'Tort law mainly deals with:', ['Civil wrongs that cause harm, such as negligence', 'Crimes against the state', 'Tax collection', 'International treaties'], 0],
    ['law', 2, 'When a company cannot pay its debts as they fall due, creditors may petition for:', ['Insolvency (winding up)', 'A trademark', 'Citizenship', 'A work permit'], 0],
    ['law', 3, 'The principle that like cases should be decided alike is known as:', ['Judicial precedent (stare decisis)', 'Res ipsa loquitur', 'Habeas corpus', 'Force majeure'], 0],
    ['law', 3, 'An employer who fails to pay wages for months may face:', ['A labour dispute and an order to pay arrears', 'Automatic citizenship loss', 'A customs duty', 'A patent claim'], 0],
    // ---------------- medicine & health
    ['med', 1, 'Malnutrition over a long period mainly weakens:', ['The immune system', 'Eyesight only', 'Hair colour', 'Height of adults'], 0],
    ['med', 1, 'Oral rehydration solution is used to treat:', ['Dehydration from diarrhoea', 'Broken bones', 'Short sight', 'Tooth decay'], 0],
    ['med', 1, 'Vaccination works by:', ['Training the immune system to recognise a pathogen', 'Killing all bacteria in the body', 'Replacing blood cells', 'Lowering body temperature'], 0],
    ['med', 2, 'Malaria is transmitted to humans by:', ['Female Anopheles mosquitoes', 'Contaminated water', 'Houseflies', 'Handshakes'], 0],
    ['med', 2, 'Health insurance pools risk so that:', ['Many people pay premiums to cover the costs of those who fall sick', 'Nobody gets sick', 'Hospitals become free for everyone', 'Doctors earn less'], 0],
    ['med', 2, 'A key measure of a population\'s health outcome is:', ['Life expectancy', 'Number of cars', 'Exchange rate', 'Stock market index'], 0],
    ['med', 3, 'Primary health care emphasises:', ['Prevention and basic services close to communities', 'Only specialist surgery', 'Private hospitals only', 'Treatment abroad'], 0],
    ['med', 3, 'Out-of-pocket health spending tends to:', ['Push poor households into poverty when illness strikes', 'Reduce inequality', 'Increase insurance coverage', 'Lower drug prices'], 0],
    // ---------------- languages & linguistics
    ['lang', 1, 'A translator mainly works with:', ['Written text', 'Only spoken words', 'Computer code', 'Sign language only'], 0],
    ['lang', 1, 'An interpreter mainly works with:', ['Spoken language', 'Written contracts only', 'Financial statements', 'Maps'], 0],
    ['lang', 1, 'Kiswahili belongs to which language family?', ['Bantu (Niger-Congo)', 'Indo-European', 'Afro-Asiatic', 'Austronesian'], 0],
    ['lang', 2, 'The Kiswahili word "uchumi" means:', ['Economy', 'Education', 'Health', 'Market'], 0],
    ['lang', 2, 'The Kiswahili word "kodi" can mean:', ['Tax or rent', 'Loan', 'Salary', 'Price'], 0],
    ['lang', 2, 'A good translation should be:', ['Faithful to the meaning and natural in the target language', 'Word-for-word even if unclear', 'Shorter than the original by half', 'Written in both languages mixed'], 0],
    ['lang', 3, 'Semantics is the study of:', ['Meaning in language', 'Sounds of speech', 'Word order only', 'Handwriting'], 0],
    ['lang', 3, '"Mfumuko wa bei" is the Kiswahili term for:', ['Inflation', 'Interest rate', 'Exchange rate', 'Unemployment'], 0],
    // ---------------- ICT
    ['ict', 1, 'A database is mainly used to:', ['Store and retrieve organised data', 'Print documents', 'Cool the computer', 'Connect to electricity'], 0],
    ['ict', 1, 'Mobile money services depend mainly on:', ['Telecom networks and secure transaction systems', 'Printed cash', 'Bank branches only', 'Postal services'], 0],
    ['ict', 1, 'A strong password should be:', ['Long and hard to guess', 'Your name', '123456', 'The same for every account'], 0],
    ['ict', 2, 'Phishing is:', ['Tricking people into revealing passwords or data', 'A way of cooling servers', 'A programming language', 'A type of cable'], 0],
    ['ict', 2, 'Bandwidth refers to:', ['The amount of data a connection can carry per second', 'The length of a cable', 'The size of a screen', 'The price of airtime'], 0],
    ['ict', 2, 'Backing up data protects an organisation against:', ['Loss from failures or cyber attacks', 'Inflation', 'Higher taxes', 'Staff turnover'], 0],
    ['ict', 3, 'Two-factor authentication adds:', ['A second proof of identity, such as a one-time code', 'A second password typed twice', 'A faster connection', 'Free data bundles'], 0],
    ['ict', 3, 'A network effect means a service becomes:', ['More valuable as more people use it', 'Cheaper to produce every year', 'Slower with more users always', 'Illegal after a certain size'], 0],
    // ---------------- Primary School Leaving Examination (PSLE, Standard VII)
    ['psle', 1, 'What is 15 + 27?', ['42', '32', '41', '52'], 0],
    ['psle', 1, 'What is 9 × 8?', ['72', '64', '81', '98'], 0],
    ['psle', 1, 'A pen costs 500 shillings. How much do 6 pens cost?', ['3,000 shillings', '2,500 shillings', '3,500 shillings', '600 shillings'], 0],
    ['psle', 1, 'Half of 250 is:', ['125', '150', '100', '120'], 0],
    ['psle', 1, 'How many days are in a leap year?', ['366', '365', '364', '360'], 0],
    ['psle', 1, 'The capital city of Tanzania is:', ['Dodoma', 'Arusha', 'Mwanza', 'Tanga'], 0],
    ['psle', 1, 'The highest mountain in Africa is:', ['Kilimanjaro', 'Meru', 'Kenya', 'Rwenzori'], 0],
    ['psle', 1, 'Plants make their own food through:', ['Photosynthesis', 'Digestion', 'Evaporation', 'Respiration only'], 0],
    ['psle', 1, 'Which of these is a source of clean drinking water when boiled?', ['Well water', 'Sea water', 'Petrol', 'Paint'], 0],
    ['psle', 1, 'The plural of "child" is:', ['Children', 'Childs', 'Childes', 'Child'], 0],
    ['psle', 1, 'Choose the correct sentence:', ['She goes to school every day.', 'She go to school every day.', 'She going to school every day.', 'She gone to school every day.'], 0],
    ['psle', 1, 'Saving money means:', ['Keeping part of your income for later', 'Spending all your money today', 'Borrowing from friends', 'Giving money away'], 0],
    ['psle', 1, 'What is 1,000 − 375?', ['625', '725', '635', '675'], 0],
    ['psle', 1, 'A rectangle 6 m long and 4 m wide has an area of:', ['24 square metres', '20 square metres', '10 square metres', '12 square metres'], 0],
    ['psle', 1, 'Which is a duty of a good citizen?', ['Obeying the law and paying taxes', 'Destroying public property', 'Avoiding school', 'Ignoring elections'], 0],
    ['psle', 1, 'Malaria is spread by:', ['Female Anopheles mosquitoes', 'Dirty clothes', 'Cold weather', 'Eating fruit'], 0],
    // ---------------- Certificate of Secondary Education Examination (CSEE, Form IV)
    ['csee', 1, 'Solve for x: 3x + 5 = 20', ['5', '15', '25/3', '6'], 0],
    ['csee', 1, 'A shirt bought for 20,000 shillings is sold for 25,000 shillings. The profit as a percentage of cost is:', ['25%', '20%', '5%', '50%'], 0],
    ['csee', 1, 'Simple interest on 100,000 shillings at 10% a year for 2 years is:', ['20,000 shillings', '10,000 shillings', '21,000 shillings', '200,000 shillings'], 0],
    ['csee', 1, 'In bookkeeping, a debit entry is recorded on the:', ['Left side of an account', 'Right side of an account', 'Front of an invoice', 'Bottom of a receipt'], 0],
    ['csee', 1, 'The document a seller sends to request payment is:', ['An invoice', 'A receipt', 'A delivery note only', 'A cheque book'], 0],
    ['csee', 1, 'Wholesalers usually buy goods from:', ['Producers, in large quantities', 'Consumers, in small quantities', 'Retail shops only', 'Banks'], 0],
    ['csee', 1, 'Which is a function of the Bank of Tanzania?', ['Issuing currency and setting monetary policy', 'Selling food to households', 'Collecting school fees', 'Building roads'], 0],
    ['csee', 1, 'Inflation means:', ['A general rise in prices over time', 'A fall in all prices', 'An increase in population', 'A rise in exports only'], 0],
    ['csee', 1, 'The main purpose of insurance is to:', ['Share the risk of losses among many people', 'Guarantee a profit', 'Avoid paying taxes', 'Increase prices'], 0],
    ['csee', 1, 'Which of these is a renewable source of energy?', ['Solar energy', 'Coal', 'Natural gas', 'Petroleum'], 0],
    ['csee', 1, 'The Great Rift Valley was formed mainly by:', ['Faulting of the Earth\'s crust', 'River erosion only', 'Wind deposition', 'Human activity'], 0],
    ['csee', 1, 'The mean of 4, 8, 10 and 18 is:', ['10', '9', '12', '40'], 0],
    ['csee', 1, 'Separation of powers divides government into:', ['The executive, the legislature and the judiciary', 'Regions and districts', 'Parties and voters', 'Banks and ministries'], 0],
    ['csee', 1, 'A trial balance is prepared to:', ['Check that total debits equal total credits', 'Calculate taxes owed', 'List all customers', 'Pay employees'], 0],
    ['csee', 1, 'If 1 US dollar = 2,500 shillings, then 40 dollars is worth:', ['100,000 shillings', '62,500 shillings', '2,540 shillings', '10,000 shillings'], 0],
    ['csee', 1, 'Fixed assets of a business include:', ['Machinery and buildings', 'Cash in the till', 'Goods for sale', 'Money owed by customers'], 0]
  ];
  // ---------------- v4.9: more questions. Levels: 1 Diploma, 2 Bachelor, 3 Masters, 4 PhD (harder as the level rises)
  const Q2 = [
    // general (entrance and interviews)
    ['gen', 1, 'A budget deficit occurs when government:', ['Spends more than it collects in revenue', 'Collects more than it spends', 'Prints no money', 'Has no debt'], 0],
    ['gen', 1, 'Which of these is a public good?', ['Street lighting', 'A bottle of soda', 'A private car', 'A mobile phone'], 0],
    ['gen', 1, 'The central bank of Tanzania is the:', ['Bank of Tanzania', 'National Microfinance Bank', 'Tanzania Revenue Authority', 'Capital Markets and Securities Authority'], 0],
    ['gen', 1, 'An entrepreneur is a person who:', ['Organises resources and bears the risk of a business', 'Only works for wages', 'Collects taxes', 'Audits accounts'], 0],
    ['gen', 2, 'A fall in the exchange rate of the shilling usually makes imports:', ['More expensive in shillings', 'Cheaper in shillings', 'Unaffected', 'Illegal'], 0],
    ['gen', 2, 'Economies of scale mean that as output rises:', ['Average cost per unit falls', 'Total cost falls', 'Prices must rise', 'Quality falls'], 0],
    ['gen', 2, 'A progressive tax takes:', ['A larger share of income as income rises', 'The same amount from everyone', 'A smaller share from the rich', 'Only from businesses'], 0],
    ['gen', 2, 'Which is the best indicator of living standards across countries?', ['GDP per capita adjusted for prices', 'Total GDP', 'Population size', 'Total exports'], 0],
    ['gen', 3, 'Crowding out refers to:', ['Government borrowing raising interest rates and reducing private investment', 'Too many firms in a market', 'Migration to cities', 'Imports replacing local goods'], 0],
    ['gen', 3, 'The Phillips curve originally suggested a trade-off between:', ['Inflation and unemployment', 'Exports and imports', 'Savings and taxes', 'Growth and population'], 0],
    ['gen', 4, 'The Lucas critique argues that:', ['Policy evaluation using historical relationships fails because expectations change with policy', 'Money is always neutral in the short run', 'Fiscal policy never works', 'Growth comes only from capital'], 0],
    ['gen', 4, 'Endogeneity in a regression arises when:', ['An explanatory variable is correlated with the error term', 'The sample is large', 'Variables are measured in logs', 'The R-squared is low'], 0],

    // economics
    ['econ', 1, 'A market with only one seller is called:', ['A monopoly', 'Perfect competition', 'An oligopoly', 'A monopsony'], 0],
    ['econ', 1, 'Complementary goods are goods that are:', ['Used together, such as tea and sugar', 'Used instead of each other', 'Always free', 'Produced by government'], 0],
    ['econ', 1, 'A price ceiling set below the equilibrium price causes:', ['A shortage', 'A surplus', 'No change', 'Lower demand'], 0],
    ['econ', 2, 'Price elasticity of demand above 1 (in absolute value) means demand is:', ['Elastic', 'Inelastic', 'Unit elastic', 'Perfectly inelastic'], 0],
    ['econ', 2, 'In perfect competition in the long run, firms earn:', ['Normal profit (zero economic profit)', 'Very high profit', 'Losses forever', 'Monopoly profit'], 0],
    ['econ', 2, 'The marginal propensity to consume is:', ['The share of extra income that is spent', 'Total spending divided by income', 'Savings divided by income', 'The interest rate'], 0],
    ['econ', 3, 'In the IS-LM model, an expansionary fiscal policy shifts:', ['The IS curve to the right', 'The LM curve to the left', 'Both curves to the left', 'Neither curve'], 0],
    ['econ', 3, 'A Nash equilibrium is a situation where:', ['No player can gain by changing strategy alone', 'All players cooperate', 'Total payoff is maximised', 'One player wins everything'], 0],
    ['econ', 3, 'The Heckscher-Ohlin theory says countries export goods that use intensively:', ['Their abundant factors of production', 'Their scarce factors', 'Imported inputs', 'Only labour'], 0],
    ['econ', 4, 'In the Solow model, a higher saving rate raises in the long run:', ['The level of output per worker, not its growth rate', 'The growth rate of output per worker forever', 'Population growth', 'Nothing at all'], 0],
    ['econ', 4, 'Ricardian equivalence states that:', ['Debt-financed tax cuts do not change consumption because people expect future taxes', 'Trade always benefits both countries', 'Prices adjust instantly', 'Money supply drives output'], 0],
    ['econ', 4, 'A difference-in-differences estimate relies mainly on the assumption of:', ['Parallel trends between treated and control groups without treatment', 'Random sampling of countries', 'No measurement error in income', 'A perfectly elastic supply'], 0],
    ['econ', 4, 'An instrumental variable must be:', ['Relevant to the endogenous regressor and unrelated to the error term', 'Highly correlated with the error term', 'The dependent variable lagged', 'A dummy variable only'], 0],
    ['econ', 4, 'Time inconsistency of monetary policy is commonly solved by:', ['An independent central bank with a credible mandate', 'Printing more money', 'Fixed government spending', 'Removing interest rates'], 0],

    // finance
    ['fin', 1, 'A share represents:', ['Part ownership of a company', 'A loan to a company', 'A tax receipt', 'An insurance policy'], 0],
    ['fin', 1, 'Diversification reduces risk by:', ['Spreading money across many investments', 'Putting all money in one stock', 'Borrowing more', 'Keeping all cash at home'], 0],
    ['fin', 2, 'A bond price and its yield move:', ['In opposite directions', 'In the same direction', 'Independently', 'Only with inflation'], 0],
    ['fin', 2, 'Systematic risk is risk that:', ['Affects the whole market and cannot be diversified away', 'Affects one firm only', 'Can be removed by diversification', 'Comes only from fraud'], 0],
    ['fin', 3, 'The efficient market hypothesis in its semi-strong form says prices reflect:', ['All publicly available information', 'Only past prices', 'Private information too', 'Nothing useful'], 0],
    ['fin', 3, 'Modigliani-Miller (no taxes) says a firm\'s value is:', ['Independent of its capital structure', 'Maximised with all debt', 'Maximised with no debt', 'Equal to its book value'], 0],
    ['fin', 4, 'A call option holder has:', ['The right but not the obligation to buy at the strike price', 'The obligation to buy', 'The right to sell', 'No rights'], 0],
    ['fin', 4, 'Put-call parity links call and put prices through:', ['The underlying price and the present value of the strike', 'Only the dividend yield', 'The company\'s profit', 'The tax rate'], 0],
    ['fin', 4, 'In the Black-Scholes model, higher volatility makes a call option:', ['More valuable', 'Less valuable', 'Worthless', 'Unchanged'], 0],
    ['fin', 4, 'Value at Risk (VaR) at 95% tells you:', ['The loss not expected to be exceeded on 95% of days', 'The maximum possible loss', 'The average profit', 'The expected return'], 0],

    // banking
    ['bank', 1, 'A current account is mainly used for:', ['Daily payments and withdrawals', 'Long-term saving only', 'Buying shares', 'Paying taxes only'], 0],
    ['bank', 1, 'Collateral is:', ['An asset pledged to secure a loan', 'Interest paid on a deposit', 'A bank fee', 'A type of tax'], 0],
    ['bank', 2, 'Open market operations involve the central bank:', ['Buying or selling government securities', 'Setting tax rates', 'Lending to the public directly', 'Printing coins only'], 0],
    ['bank', 2, 'Know Your Customer (KYC) rules help banks to:', ['Prevent money laundering and fraud', 'Raise interest rates', 'Avoid taxes', 'Pay dividends'], 0],
    ['bank', 3, 'Maturity transformation means banks:', ['Fund long-term loans with short-term deposits', 'Hold only short-term assets', 'Never lend', 'Match every deposit to a loan of equal length'], 0],
    ['bank', 3, 'Deposit insurance mainly aims to:', ['Prevent bank runs by protecting small depositors', 'Raise bank profits', 'Fix interest rates', 'Replace the central bank'], 0],
    ['bank', 4, 'The liquidity coverage ratio requires banks to hold enough high-quality liquid assets to cover:', ['30 days of net cash outflows under stress', 'One year of all deposits', 'All loans', 'Only tax payments'], 0],
    ['bank', 4, 'Moral hazard in banking is increased by:', ['Expectations of government bailouts', 'Strict capital rules', 'Higher deposit rates for savers', 'Lower bank profits'], 0],
    ['bank', 4, 'In the Diamond-Dybvig model, bank runs can occur because:', ['Depositors fear others will withdraw first', 'Banks hold too much cash', 'Interest rates are fixed by law', 'Loans are always bad'], 0],
    ['bank', 4, 'The bank lending channel of monetary policy works through:', ['Changes in banks\' ability and willingness to lend', 'Changes in tax rates', 'Changes in import duties', 'Government wages'], 0],

    // taxation
    ['tax', 1, 'A direct tax is paid:', ['By the person on whom it is imposed, such as income tax', 'Through prices of goods', 'Only by importers', 'Only by foreigners'], 0],
    ['tax', 1, 'The Tanzania Revenue Authority mainly:', ['Collects taxes', 'Sets interest rates', 'Prints money', 'Runs hospitals'], 0],
    ['tax', 2, 'A tax is regressive when:', ['Poor people pay a larger share of their income', 'Rich people pay a larger share', 'Everyone pays the same share', 'It is collected monthly'], 0],
    ['tax', 2, 'Excise duty is usually charged on:', ['Specific goods such as alcohol, tobacco and fuel', 'All incomes', 'Land only', 'Exports only'], 0],
    ['tax', 3, 'Tax incidence falls more on buyers when demand is:', ['Inelastic compared with supply', 'Elastic', 'Perfectly elastic', 'Unrelated to elasticity'], 0],
    ['tax', 3, 'Transfer pricing rules aim to stop multinationals:', ['Shifting profits to low-tax countries through internal prices', 'Paying wages', 'Exporting goods', 'Borrowing locally'], 0],
    ['tax', 4, 'The Laffer curve suggests that beyond some rate, higher tax rates:', ['Reduce total tax revenue', 'Always raise revenue', 'Have no effect', 'Reduce inflation'], 0],
    ['tax', 4, 'The excess burden of a tax rises roughly with:', ['The square of the tax rate', 'The tax rate itself', 'The number of taxpayers only', 'Inflation'], 0],
    ['tax', 4, 'Optimal commodity taxation (Ramsey rule) suggests taxing more heavily goods with:', ['More inelastic demand', 'More elastic demand', 'Higher quality', 'Lower prices'], 0],
    ['tax', 4, 'A tax expenditure is:', ['Revenue given up through exemptions or reliefs', 'Spending by the tax authority', 'A tax on spending', 'A refund of VAT'], 0],

    // insurance
    ['ins', 1, 'The sum insured is:', ['The maximum amount the insurer will pay', 'The premium paid each month', 'The insurer\'s profit', 'The tax on the policy'], 0],
    ['ins', 1, 'An insurance policy is:', ['The written contract between insurer and insured', 'A government law', 'A bank account', 'A share certificate'], 0],
    ['ins', 2, 'The principle of indemnity means the insured should be:', ['Restored to the same financial position as before the loss', 'Made richer by the claim', 'Paid twice', 'Paid nothing'], 0],
    ['ins', 2, 'Insurable interest means the insured:', ['Would suffer a financial loss if the event happened', 'Likes the item', 'Owns shares in the insurer', 'Paid cash'], 0],
    ['ins', 3, 'Adverse selection in insurance occurs when:', ['High-risk people are more likely to buy cover', 'Insured people take more risks after buying', 'Insurers pay claims late', 'Premiums are too low'], 0],
    ['ins', 3, 'Reinsurance is:', ['Insurance bought by insurers to share large risks', 'A second policy for the same car', 'A refund of premium', 'A government tax'], 0],
    ['ins', 4, 'Solvency II style rules link an insurer\'s capital requirement to:', ['Its risk profile', 'Its number of branches', 'Its advertising budget', 'The age of its staff'], 0],
    ['ins', 4, 'The law of large numbers helps insurers because:', ['Actual losses become more predictable as the pool grows', 'Claims stop as the pool grows', 'Premiums can be zero', 'Risks disappear'], 0],
    ['ins', 4, 'A deductible reduces moral hazard by:', ['Making the insured bear part of each loss', 'Raising the sum insured', 'Removing all claims', 'Lowering the premium to zero'], 0],
    ['ins', 4, 'Microinsurance products for low-income households should mainly be:', ['Simple, affordable and quick to pay claims', 'Complex with many exclusions', 'Sold only to companies', 'Paid once every ten years'], 0],

    // accounting
    ['acc', 1, 'The accounting equation is:', ['Assets = Liabilities + Equity', 'Assets = Revenue - Expenses', 'Equity = Assets + Liabilities', 'Profit = Assets - Equity'], 0],
    ['acc', 1, 'An invoice is:', ['A bill sent to a customer for goods or services', 'A bank statement', 'A tax return', 'A payslip'], 0],
    ['acc', 2, 'Accruals accounting records revenue when:', ['It is earned, not when cash is received', 'Cash is received only', 'The year ends', 'Tax is paid'], 0],
    ['acc', 2, 'A provision for doubtful debts is made because:', ['Some customers may not pay', 'Sales are too high', 'Taxes are due', 'Stock is low'], 0],
    ['acc', 3, 'IFRS stands for:', ['International Financial Reporting Standards', 'Internal Finance Rules and Statements', 'Income and Revenue Standards', 'International Fiscal Revenue System'], 0],
    ['acc', 3, 'Goodwill arises when a company is bought for:', ['More than the fair value of its net assets', 'Less than its assets', 'Exactly its book value', 'Cash only'], 0],
    ['acc', 4, 'Under IFRS 16, most leases appear on the lessee\'s balance sheet as:', ['A right-of-use asset and a lease liability', 'An expense only', 'Equity', 'Revenue'], 0],
    ['acc', 4, 'Earnings management through accruals is detected in research using models such as:', ['The modified Jones model', 'The Solow model', 'The IS-LM model', 'The Gordon model'], 0],
    ['acc', 4, 'Consolidated financial statements combine:', ['A parent company and its subsidiaries as one economic entity', 'All companies in a country', 'Only cash flows', 'Tax returns of directors'], 0],
    ['acc', 4, 'The going concern assumption is in doubt when:', ['The entity may not be able to continue operating for the next year', 'Profits rise', 'The auditor changes', 'Dividends are paid'], 0],

    // planning & policy
    ['plan', 1, 'A national development plan sets out:', ['Goals and priorities for the country over a period', 'Only the tax rates', 'Daily prices', 'Bank interest rates'], 0],
    ['plan', 1, 'A baseline survey is done:', ['Before a project starts, to measure the starting situation', 'After the project ends only', 'To pay staff', 'To collect taxes'], 0],
    ['plan', 2, 'A logical framework (logframe) links:', ['Activities, outputs, outcomes and impact', 'Only budgets and salaries', 'Taxes and loans', 'Imports and exports'], 0],
    ['plan', 2, 'SMART indicators are:', ['Specific, measurable, achievable, relevant and time-bound', 'Simple, modern, accurate, rapid and true', 'Short and memorable', 'Set by the market'], 0],
    ['plan', 3, 'The social discount rate is used to:', ['Compare future and present costs and benefits of public projects', 'Set bank lending rates', 'Tax imports', 'Measure poverty'], 0],
    ['plan', 3, 'A counterfactual in impact evaluation is:', ['What would have happened without the programme', 'The programme budget', 'The baseline only', 'A political target'], 0],
    ['plan', 4, 'Shadow prices in cost-benefit analysis are used when:', ['Market prices do not reflect true social value', 'Markets work perfectly', 'There are no costs', 'Projects are private'], 0],
    ['plan', 4, 'A randomised controlled trial gives credible impact estimates because:', ['Random assignment makes treatment and control groups comparable', 'It uses large budgets', 'It avoids data collection', 'It needs no comparison group'], 0],
    ['plan', 4, 'The Rodrik-Hausmann-Velasco growth diagnostics approach looks for:', ['The binding constraint on growth', 'The average of all constraints', 'The highest tax rate', 'The richest region'], 0],
    ['plan', 4, 'Theory of change differs from a logframe mainly by:', ['Explaining the causal assumptions behind each step', 'Listing only activities', 'Removing indicators', 'Focusing only on the budget'], 0],

    // education
    ['edu', 1, 'A lesson plan helps a teacher to:', ['Organise objectives, activities and assessment', 'Collect school fees', 'Build classrooms', 'Pay salaries'], 0],
    ['edu', 1, 'Formative assessment is done:', ['During learning to guide improvement', 'Only at the end of the year', 'Only for admission', 'By parents'], 0],
    ['edu', 2, 'Bloom\'s taxonomy classifies:', ['Levels of learning objectives', 'School buildings', 'Types of teachers', 'Exam fees'], 0],
    ['edu', 2, 'Inclusive education means:', ['All learners, including those with disabilities, learn together', 'Only the best pupils attend', 'Separate schools for every group', 'No assessment'], 0],
    ['edu', 3, 'The returns to education are usually estimated with:', ['A Mincer earnings equation', 'A demand curve', 'The quantity theory of money', 'A trial balance'], 0],
    ['edu', 3, 'Reliability of a test refers to:', ['Consistency of its results', 'Whether it measures what it should', 'Its length', 'Its cost'], 0],
    ['edu', 4, 'Validity of an assessment refers to:', ['Whether it measures what it claims to measure', 'How cheap it is', 'How many pupils sit it', 'How fast it is marked'], 0],
    ['edu', 4, 'Value-added models of school performance compare:', ['Pupils\' progress with what was expected from their starting point', 'Only final exam pass rates', 'School fees', 'Teacher ages'], 0],
    ['edu', 4, 'Signalling theory of education argues that degrees mainly:', ['Show employers a worker\'s ability rather than raise it', 'Raise productivity directly', 'Reduce taxes', 'Have no value'], 0],
    ['edu', 4, 'Hierarchical (multilevel) models are used in education research because:', ['Pupils are nested within classes and schools', 'Data are always small', 'Schools have no differences', 'Tests are random'], 0],

    // agriculture
    ['agri', 1, 'Crop rotation helps to:', ['Maintain soil fertility and reduce pests', 'Increase the price of seed', 'Remove the need for rain', 'Make land larger'], 0],
    ['agri', 1, 'Irrigation is:', ['Supplying water to crops artificially', 'Removing weeds', 'Harvesting crops', 'Selling produce'], 0],
    ['agri', 2, 'Post-harvest losses can be reduced by:', ['Better storage and drying', 'Harvesting late', 'Leaving crops in the field', 'Using less packaging'], 0],
    ['agri', 2, 'Agricultural extension services mainly provide:', ['Advice and training to farmers', 'Loans only', 'Land titles', 'Export permits'], 0],
    ['agri', 3, 'Contract farming links farmers to:', ['Buyers who agree in advance to purchase their output', 'Tax collectors', 'Banks only', 'Foreign governments'], 0],
    ['agri', 3, 'Land tenure security tends to increase:', ['Long-term investment in land', 'Soil erosion', 'Crop theft', 'Migration only'], 0],
    ['agri', 4, 'Stochastic frontier analysis in agriculture measures:', ['Technical efficiency of farms', 'Rainfall only', 'Crop prices', 'Land size'], 0],
    ['agri', 4, 'Climate-smart agriculture aims to:', ['Raise productivity, build resilience and reduce emissions', 'Use more land only', 'Stop all fertiliser use', 'Export all crops'], 0],
    ['agri', 4, 'Selection bias in studies of improved seed adoption arises because:', ['Adopters may differ systematically from non-adopters', 'Seeds are expensive', 'All farmers adopt', 'Yields are measured in kilograms'], 0],
    ['agri', 4, 'Propensity score matching compares farmers who:', ['Have similar probabilities of adopting, given their characteristics', 'Live in the same village only', 'Have the same name', 'Grow different crops'], 0],

    // engineering
    ['eng', 1, 'The SI unit of force is the:', ['Newton', 'Joule', 'Watt', 'Pascal'], 0],
    ['eng', 1, 'A conductor allows:', ['Electric current to flow easily', 'No current at all', 'Only heat to flow', 'Only light to pass'], 0],
    ['eng', 2, 'Kinetic energy depends on:', ['Mass and the square of velocity', 'Height only', 'Temperature only', 'Colour'], 0],
    ['eng', 2, 'A transformer works only with:', ['Alternating current', 'Direct current', 'Static electricity', 'Batteries'], 0],
    ['eng', 3, 'The factor of safety in design is:', ['Failure load divided by working load', 'Cost divided by weight', 'Speed divided by time', 'Length divided by width'], 0],
    ['eng', 3, 'Life-cycle costing of a project includes:', ['Construction, operation, maintenance and disposal costs', 'Only construction costs', 'Only fuel', 'Only labour'], 0],
    ['eng', 4, 'Finite element analysis is used to:', ['Approximate stresses and behaviour of complex structures numerically', 'Count workers', 'Design logos', 'Estimate taxes'], 0],
    ['eng', 4, 'In control systems, a PID controller combines:', ['Proportional, integral and derivative actions', 'Power, inertia and distance', 'Price, income and demand', 'Pressure, intake and drainage'], 0],
    ['eng', 4, 'Fatigue failure occurs under:', ['Repeated cyclic loading below the static strength', 'A single very large load only', 'Zero load', 'Heating only'], 0],
    ['eng', 4, 'The levelised cost of electricity compares technologies by:', ['Total lifetime cost per unit of energy produced', 'Only the fuel price', 'Only the build cost', 'The number of workers'], 0],

    // business management
    ['bus', 1, 'Marketing mix (4Ps) stands for:', ['Product, price, place and promotion', 'People, profit, planet and power', 'Plan, produce, pack and post', 'Price, pay, push and pull'], 0],
    ['bus', 1, 'A sole proprietor is:', ['A business owned by one person', 'A company owned by shareholders', 'A government agency', 'A cooperative'], 0],
    ['bus', 2, 'Delegation means a manager:', ['Gives authority for a task to a subordinate', 'Does every task alone', 'Fires staff', 'Raises prices'], 0],
    ['bus', 2, 'Market segmentation divides customers into:', ['Groups with similar needs', 'Single individuals only', 'Taxpayers and non-taxpayers', 'Debtors and creditors'], 0],
    ['bus', 3, 'Porter\'s generic strategies are:', ['Cost leadership, differentiation and focus', 'Growth, decline and exit', 'Buy, hold and sell', 'Plan, do and check'], 0],
    ['bus', 3, 'A balanced scorecard measures performance from:', ['Financial, customer, internal process and learning perspectives', 'Profit only', 'Sales only', 'Staff numbers only'], 0],
    ['bus', 4, 'The resource-based view says lasting advantage comes from resources that are:', ['Valuable, rare, hard to imitate and well organised', 'Cheap and common', 'Bought on the market easily', 'Owned by government'], 0],
    ['bus', 4, 'Agency theory studies conflicts between:', ['Owners (principals) and managers (agents)', 'Buyers and sellers only', 'Countries', 'Banks and central banks'], 0],
    ['bus', 4, 'Transaction cost economics explains why firms:', ['Make some things internally instead of buying them on markets', 'Pay taxes', 'Advertise', 'Hire lawyers'], 0],
    ['bus', 4, 'Structural equation modelling in management research is used to:', ['Test relationships among latent constructs measured by several items', 'Draw organisation charts', 'Calculate taxes', 'Set prices'], 0],

    // law
    ['law', 1, 'A contract needs offer, acceptance and:', ['Consideration', 'A lawyer', 'A court order', 'A newspaper notice'], 0],
    ['law', 1, 'The Constitution of a country is:', ['Its supreme law', 'A tax schedule', 'A company document', 'A court case'], 0],
    ['law', 1, 'A plaintiff is the person who:', ['Brings a civil case to court', 'Decides the case', 'Defends the case', 'Records evidence'], 0],
    ['law', 2, 'Tort law deals with:', ['Civil wrongs such as negligence', 'Crimes against the state only', 'Company tax', 'International trade'], 0],
    ['law', 2, 'Limited liability means shareholders lose at most:', ['The amount they invested', 'Their personal property', 'Nothing ever', 'Double their investment'], 0],
    ['law', 2, 'In criminal cases, guilt must be proved:', ['Beyond reasonable doubt', 'On the balance of probabilities', 'By confession only', 'By the accused'], 0],
    ['law', 3, 'Res judicata means:', ['A matter already decided cannot be tried again between the same parties', 'The thing speaks for itself', 'Let the buyer beware', 'You shall have the body'], 0],
    ['law', 3, 'An injunction is a court order that:', ['Requires a person to do or stop doing something', 'Awards money only', 'Sends a person to prison automatically', 'Registers a company'], 0],
    ['law', 3, 'Ultra vires describes an act that is:', ['Beyond the legal powers of the body that did it', 'Within the law', 'A criminal offence', 'A tax'], 0],
    ['law', 4, 'Judicial review examines whether a public body:', ['Acted lawfully, rationally and fairly', 'Made a profit', 'Paid its staff', 'Won an election'], 0],
    ['law', 4, 'Under international investment law, fair and equitable treatment protects:', ['Foreign investors against arbitrary state conduct', 'Only local companies', 'Workers\' wages', 'Import duties'], 0],
    ['law', 4, 'The doctrine of legitimate expectation protects a person who:', ['Relied on a clear promise or practice of a public authority', 'Signed no contract', 'Broke the law', 'Owns shares'], 0],
    ['law', 4, 'Lifting the corporate veil means a court:', ['Holds shareholders or directors liable despite separate legal personality', 'Dissolves the company', 'Registers a new company', 'Exempts the company from tax'], 0],
    ['law', 4, 'Law and economics analyses legal rules mainly in terms of:', ['Their efficiency and incentives', 'Their age', 'Their length', 'Their language'], 0],

    // medicine & health
    ['med', 1, 'Malaria is transmitted by:', ['The bite of an infected female Anopheles mosquito', 'Drinking milk', 'Shaking hands', 'Eating vegetables'], 0],
    ['med', 1, 'Oral rehydration solution is used to treat:', ['Dehydration from diarrhoea', 'Broken bones', 'Short sight', 'Toothache'], 0],
    ['med', 1, 'Washing hands with soap mainly helps to:', ['Prevent the spread of infections', 'Cure malaria', 'Treat diabetes', 'Improve eyesight'], 0],
    ['med', 2, 'A vaccine works by:', ['Training the immune system to recognise a germ', 'Killing all bacteria in the body', 'Replacing blood', 'Lowering body temperature only'], 0],
    ['med', 2, 'Hypertension means:', ['High blood pressure', 'Low blood sugar', 'High body temperature', 'Low heart rate'], 0],
    ['med', 2, 'Antibiotics are effective against:', ['Bacterial infections', 'Viral infections such as the common cold', 'All diseases', 'Broken bones'], 0],
    ['med', 3, 'Incidence measures:', ['New cases of a disease in a period', 'All existing cases', 'Deaths only', 'Hospital beds'], 0],
    ['med', 3, 'Antimicrobial resistance is driven mainly by:', ['Overuse and misuse of antimicrobials', 'Clean water', 'Vaccination', 'Good nutrition'], 0],
    ['med', 3, 'A double-blind trial means:', ['Neither patients nor researchers know who gets the treatment', 'Two treatments are given', 'Patients are blind', 'The trial is repeated twice'], 0],
    ['med', 4, 'A disability-adjusted life year (DALY) combines:', ['Years of life lost and years lived with disability', 'Hospital costs and drug prices', 'Births and deaths only', 'Doctors and nurses'], 0],
    ['med', 4, 'An incremental cost-effectiveness ratio compares:', ['Extra cost per extra unit of health gained between two options', 'Total hospital spending', 'Drug prices across countries', 'Doctor salaries'], 0],
    ['med', 4, 'Universal health coverage aims for:', ['Everyone getting needed services without financial hardship', 'Free private hospitals for the rich', 'Only emergency care', 'Higher drug prices'], 0],
    ['med', 4, 'In a case-control study, the usual measure of association is:', ['The odds ratio', 'The incidence rate', 'Life expectancy', 'GDP per capita'], 0],
    ['med', 4, 'Herd immunity protects unvaccinated people because:', ['Enough immune people interrupt transmission', 'Germs die in cities', 'Medicines are cheaper', 'Doctors are more available'], 0],

    // languages & linguistics
    ['lang', 1, 'A noun is a word that names:', ['A person, place, thing or idea', 'An action', 'A quality', 'A connection between words'], 0],
    ['lang', 1, '"Shule" in English means:', ['School', 'Market', 'Hospital', 'Farm'], 0],
    ['lang', 1, 'The plural of "child" is:', ['Children', 'Childs', 'Childes', 'Child'], 0],
    ['lang', 2, 'Kiswahili is classified as a:', ['Bantu language', 'Semitic language', 'Germanic language', 'Nilotic language'], 0],
    ['lang', 2, 'A synonym of "rapid" is:', ['Quick', 'Slow', 'Heavy', 'Late'], 0],
    ['lang', 2, '"Uchumi" in English means:', ['Economy', 'Education', 'Health', 'Weather'], 0],
    ['lang', 3, 'Pragmatics studies:', ['How context affects meaning', 'The sounds of a language', 'Word spelling', 'Alphabets'], 0],
    ['lang', 3, 'Code-switching is:', ['Alternating between two languages in conversation', 'Writing computer code', 'Translating documents', 'Learning grammar'], 0],
    ['lang', 3, 'In Kiswahili, nouns are grouped into:', ['Noun classes marked by prefixes', 'Masculine and feminine genders', 'Cases like Latin', 'No groups at all'], 0],
    ['lang', 4, 'Sociolinguistics studies:', ['The relationship between language and society', 'Only grammar rules', 'Brain surgery', 'Musical notes'], 0],
    ['lang', 4, 'Language planning that chooses a national language is called:', ['Status planning', 'Corpus planning', 'Phonology', 'Morphology'], 0],
    ['lang', 4, 'The Sapir-Whorf hypothesis proposes that:', ['Language influences how people think', 'All languages have the same grammar', 'Languages never change', 'Writing came before speech'], 0],
    ['lang', 4, 'Corpus linguistics analyses:', ['Large collections of real texts', 'Single words in isolation', 'Only spoken accents', 'Handwriting styles'], 0],
    ['lang', 4, 'A morpheme is:', ['The smallest unit of meaning in a language', 'A sound with no meaning', 'A full sentence', 'A paragraph'], 0],

    // ICT
    ['ict', 1, 'A web browser is used to:', ['View pages on the internet', 'Type documents only', 'Store electricity', 'Print money'], 0],
    ['ict', 1, 'RAM is:', ['Temporary memory used while the computer runs', 'Permanent storage for files', 'A printer', 'A network cable'], 0],
    ['ict', 1, 'Phishing is an attempt to:', ['Trick people into revealing passwords or money', 'Catch fish online', 'Speed up the internet', 'Repair computers'], 0],
    ['ict', 2, 'A database primary key:', ['Uniquely identifies each record', 'Encrypts the database', 'Is the first column always', 'Deletes duplicates automatically'], 0],
    ['ict', 2, 'Cloud computing means:', ['Using computing resources over the internet', 'Computers that predict weather', 'Wireless printers', 'Offline storage only'], 0],
    ['ict', 2, 'HTTPS differs from HTTP by:', ['Encrypting the connection', 'Being faster always', 'Using no server', 'Working offline'], 0],
    ['ict', 3, 'Big-O notation describes:', ['How an algorithm\'s running time grows with input size', 'The size of a computer screen', 'Internet speed', 'Memory brand'], 0],
    ['ict', 3, 'SQL injection is prevented mainly by:', ['Using parameterised queries', 'Buying faster servers', 'Using longer passwords only', 'Turning off the database'], 0],
    ['ict', 3, 'Mobile money interoperability allows:', ['Transfers between different networks\' wallets', 'Free airtime', 'Only bank-to-bank transfers', 'Phones without SIM cards'], 0],
    ['ict', 4, 'Public-key cryptography uses:', ['A pair of keys: one public to encrypt and one private to decrypt', 'One shared secret only', 'No keys', 'Passwords written on paper'], 0],
    ['ict', 4, 'Overfitting in machine learning means a model:', ['Fits training data well but predicts new data poorly', 'Is too simple', 'Uses no data', 'Always predicts perfectly'], 0],
    ['ict', 4, 'A blockchain records transactions in:', ['Linked blocks secured by cryptographic hashes', 'A single spreadsheet', 'Paper ledgers', 'Email messages'], 0],
    ['ict', 4, 'The CAP theorem says a distributed system cannot fully guarantee at once:', ['Consistency, availability and partition tolerance', 'Cost, accuracy and power', 'Speed, size and security', 'Code, apps and people'], 0],
    ['ict', 4, 'Gradient descent trains a model by:', ['Repeatedly adjusting parameters in the direction that reduces the error', 'Guessing randomly once', 'Sorting the data', 'Deleting outliers'], 0],

    // primary school leaving (PSLE)
    ['psle', 1, 'Which animal gives us milk?', ['Cow', 'Hen', 'Fish', 'Snake'], 0],
    ['psle', 1, 'The capital city of Tanzania is:', ['Dodoma', 'Arusha', 'Mwanza', 'Tanga'], 0],
    ['psle', 1, 'Plants make their own food through:', ['Photosynthesis', 'Digestion', 'Evaporation', 'Respiration only'], 0],
    ['psle', 1, 'The highest mountain in Africa is:', ['Mount Kilimanjaro', 'Mount Meru', 'Mount Kenya', 'Mount Elgon'], 0],
    ['psle', 1, 'How many days are there in a week?', ['7', '5', '10', '12'], 0],
    ['psle', 1, 'Water boils at:', ['100 degrees Celsius', '50 degrees Celsius', '0 degrees Celsius', '200 degrees Celsius'], 0],
    ['psle', 1, 'A triangle has how many sides?', ['3', '4', '5', '6'], 0],
    ['psle', 1, 'The opposite of "big" is:', ['Small', 'Tall', 'Long', 'Wide'], 0],
    ['psle', 1, 'Which of these is a source of light?', ['The sun', 'The moon', 'A stone', 'A table'], 0],
    ['psle', 1, 'Lake Victoria is shared by Tanzania, Uganda and:', ['Kenya', 'Zambia', 'Malawi', 'Burundi'], 0],
    ['psle', 1, 'Saving money in a bank helps you to:', ['Keep it safe and earn interest', 'Lose it', 'Pay more tax', 'Spend it faster'], 0],
    ['psle', 1, 'Which organ pumps blood around the body?', ['The heart', 'The lungs', 'The stomach', 'The liver'], 0],
    ['psle', 1, 'A good citizen should:', ['Obey the law and respect others', 'Destroy public property', 'Avoid school', 'Cheat in exams'], 0],
    ['psle', 1, 'The Indian Ocean lies to the ___ of Tanzania.', ['East', 'West', 'North', 'South'], 0],
    ['psle', 1, '"Kitabu" in English is:', ['Book', 'Pen', 'Chair', 'Door'], 0],
    // secondary (CSEE)
    ['csee', 1, 'The chemical symbol for water is:', ['H2O', 'CO2', 'O2', 'NaCl'], 0],
    ['csee', 1, 'Newton\'s first law is about:', ['Inertia', 'Gravity only', 'Electricity', 'Heat'], 0],
    ['csee', 1, 'Tanzania was formed in 1964 by the union of Tanganyika and:', ['Zanzibar', 'Kenya', 'Uganda', 'Rwanda'], 0],
    ['csee', 1, 'The demand for a good falls when its price rises because of:', ['The law of demand', 'The law of supply', 'Inflation targeting', 'Taxes only'], 0],
    ['csee', 1, 'Photosynthesis takes place mainly in the:', ['Leaves', 'Roots', 'Flowers', 'Seeds'], 0],
    ['csee', 1, 'A balance sheet shows:', ['Assets, liabilities and capital at a date', 'Sales for a year', 'Daily cash only', 'Tax paid'], 0],
    ['csee', 1, 'The gas most responsible for global warming from burning fuels is:', ['Carbon dioxide', 'Oxygen', 'Nitrogen', 'Helium'], 0],
    ['csee', 1, 'The organelle that produces energy in a cell is the:', ['Mitochondrion', 'Nucleus', 'Cell wall', 'Vacuole'], 0],
    ['csee', 1, 'Division of labour increases:', ['Productivity through specialisation', 'Unemployment always', 'Costs always', 'Prices always'], 0],
    ['csee', 1, 'The East African Community headquarters is in:', ['Arusha', 'Nairobi', 'Kampala', 'Kigali'], 0],
    ['csee', 1, 'A cooperative society is owned by:', ['Its members', 'The government only', 'One person', 'Foreign investors'], 0],
    ['csee', 1, 'The main function of red blood cells is to:', ['Carry oxygen', 'Fight infection', 'Clot blood', 'Digest food'], 0],    // more: languages
    ['lang', 1, 'A verb is a word that shows:', ['An action or state', 'A name', 'A place', 'A number'], 0],
    ['lang', 1, '"Maji" in English means:', ['Water', 'Fire', 'Food', 'Road'], 0],
    ['lang', 1, 'Which sentence is correct?', ['She goes to school every day.', 'She go to school every day.', 'She going to school every day.', 'She gone to school every day.'], 0],
    ['lang', 1, 'The past tense of "write" is:', ['Wrote', 'Writed', 'Written', 'Writes'], 0],
    ['lang', 1, '"Asante sana" means:', ['Thank you very much', 'Good morning', 'Goodbye', 'Welcome'], 0],
    ['lang', 1, 'An adjective describes:', ['A noun', 'A verb only', 'A sentence', 'A punctuation mark'], 0],
    ['lang', 2, 'An antonym of "generous" is:', ['Mean', 'Kind', 'Giving', 'Helpful'], 0],
    ['lang', 2, 'The Kiswahili word "mkulima" means:', ['Farmer', 'Teacher', 'Trader', 'Doctor'], 0],
    ['lang', 2, 'A simile compares two things using:', ['"Like" or "as"', 'Only numbers', 'Rhymes', 'Capital letters'], 0],
    ['lang', 2, 'Passive voice of "The farmer sold the maize" is:', ['The maize was sold by the farmer.', 'The farmer was sold the maize.', 'The maize sells the farmer.', 'The farmer is selling maize.'], 0],
    ['lang', 2, 'In Kiswahili, "watoto" is the plural of:', ['Mtoto', 'Kitoto', 'Toto', 'Matoto'], 0],
    ['lang', 2, 'Phonetics studies:', ['The physical sounds of speech', 'Meaning of words', 'Sentence structure', 'Spelling rules'], 0],
    ['lang', 3, 'Syntax is the study of:', ['How words combine into sentences', 'Word meanings', 'Speech sounds', 'Language history'], 0],
    ['lang', 3, 'A lingua franca is:', ['A language used for communication between speakers of different languages', 'A dead language', 'A secret code', 'A dialect of French only'], 0],
    ['lang', 3, 'Kiswahili is an official language of the:', ['African Union', 'European Union', 'ASEAN', 'Arab League only'], 0],
    ['lang', 3, 'Agglutinative languages like Kiswahili build words by:', ['Adding many affixes to a root', 'Changing tones only', 'Never changing word forms', 'Using only loanwords'], 0],
    ['lang', 3, 'Back-translation in research is used to:', ['Check the accuracy of a translated questionnaire', 'Translate faster', 'Avoid translation', 'Remove local words'], 0],
    ['lang', 4, 'Critical discourse analysis examines:', ['How language reflects and reproduces power in society', 'Only grammar errors', 'Spelling in newspapers', 'Typing speed'], 0],
    ['lang', 4, 'Language shift occurs when a community:', ['Gradually abandons its language for another', 'Learns a second language while keeping the first', 'Invents a new alphabet', 'Standardises spelling'], 0],
    ['lang', 4, 'In translation theory, "dynamic equivalence" aims at:', ['The same effect on readers rather than word-for-word match', 'Literal word-for-word rendering', 'Keeping the source word order', 'Shortening the text'], 0],
    // more: law
    ['law', 1, 'A minor in law is a person who is:', ['Below the age of majority', 'A miner', 'A judge', 'A foreigner'], 0],
    ['law', 1, 'The court of final appeal in Tanzania is the:', ['Court of Appeal', 'Primary Court', 'District Court', 'Resident Magistrate Court'], 0],
    ['lang', 1, 'A full stop is used to:', ['End a sentence', 'Join two words', 'Show possession', 'Start a quotation'], 0],
    ['law', 1, 'A will is a document that:', ['States how a person\'s property is shared after death', 'Registers a company', 'Records a crime', 'Sets tax rates'], 0],
    ['law', 1, 'Bail allows an accused person to:', ['Stay out of custody while awaiting trial', 'Avoid trial forever', 'Choose the judge', 'Skip paying fines'], 0],
    ['law', 1, 'An affidavit is:', ['A written statement confirmed by oath', 'A court fee', 'A type of contract', 'A police uniform'], 0],
    ['law', 4, 'The rule of law means:', ['Everyone, including government, is subject to the law', 'The ruler makes the law', 'Laws apply only to citizens', 'Courts serve the government'], 0],
    ['law', 4, 'Arbitration awards are enforced internationally mainly under the:', ['New York Convention of 1958', 'Geneva Convention', 'Kyoto Protocol', 'Paris Agreement'], 0],
    ['law', 4, 'Strict liability means a person is liable:', ['Without proof of fault or intention', 'Only if negligent', 'Only with intention', 'Never'], 0],
    // more: education, general, tax, plan, eng, bus, agri, ict at higher levels
    ['edu', 3, 'Curriculum evaluation asks mainly:', ['Whether the curriculum achieves its intended learning outcomes', 'How much teachers earn', 'How many schools exist', 'Who built the school'], 0],
    ['edu', 3, 'Item analysis of a test examines:', ['Difficulty and discrimination of each question', 'The school budget', 'Pupils\' attendance', 'Teacher qualifications'], 0],
    ['edu', 3, 'The human capital theory sees education as:', ['An investment that raises future productivity and earnings', 'Pure consumption', 'A tax', 'A public cost with no return'], 0],
    ['edu', 4, 'Cronbach\'s alpha measures:', ['Internal consistency of a scale', 'Sample size', 'Test validity', 'Pass rates'], 0],
    ['edu', 4, 'Regression discontinuity can evaluate a scholarship awarded above a score cut-off by comparing:', ['Students just above and just below the cut-off', 'All students with all non-students', 'Boys with girls', 'Different years only'], 0],
    ['gen', 3, 'A Gini coefficient of 0 means:', ['Perfect equality', 'Perfect inequality', 'High growth', 'Zero income'], 0],
    ['gen', 3, 'Purchasing power parity compares countries by:', ['Adjusting for differences in price levels', 'Using market exchange rates only', 'Population only', 'Exports only'], 0],
    ['gen', 3, 'A recession is commonly defined as:', ['Two consecutive quarters of falling real GDP', 'Any rise in prices', 'A fall in the stock market', 'A budget deficit'], 0],
    ['gen', 4, 'Heteroskedasticity in a regression means:', ['The error variance is not constant', 'Errors are correlated over time', 'Variables are perfectly correlated', 'The model has no constant'], 0],
    ['gen', 4, 'Panel data with fixed effects control for:', ['Unobserved characteristics that do not change over time', 'All variables that change over time', 'Measurement error', 'Sample selection only'], 0],
    ['tax', 1, 'Customs duty is a tax on:', ['Imported goods', 'Salaries', 'Land', 'Savings'], 0],
    ['tax', 1, 'A TIN is:', ['A taxpayer identification number', 'A type of import', 'A tax exemption', 'A bank account'], 0],
    ['tax', 1, 'Withholding tax is:', ['Deducted at source by the payer', 'Paid only by exporters', 'A tax on gifts', 'Refunded every month'], 0],
    ['tax', 2, 'Input VAT can be:', ['Deducted from output VAT by a registered trader', 'Never recovered', 'Charged twice', 'Paid only by consumers'], 0],
    ['tax', 2, 'A tax amnesty offers:', ['Reduced penalties for people who declare past unpaid taxes', 'Permanent tax freedom', 'Higher tax rates', 'Double taxation'], 0],
    ['tax', 3, 'Double taxation agreements aim to:', ['Avoid taxing the same income in two countries', 'Double tax revenue', 'Tax imports twice', 'Remove income tax'], 0],
    ['tax', 3, 'The tax gap is:', ['The difference between tax owed and tax actually collected', 'The gap between tax rates', 'Tax paid minus spending', 'The deficit'], 0],
    ['tax', 3, 'Presumptive taxation is used mainly for:', ['Small businesses with poor records', 'Large multinational firms', 'Government agencies', 'Banks only'], 0],
    ['plan', 3, 'Results-based financing pays providers for:', ['Verified outputs or outcomes', 'Inputs bought', 'Meetings held', 'Reports written'], 0],
    ['plan', 3, 'Decentralisation by devolution transfers power to:', ['Local government authorities', 'Foreign donors', 'Private firms only', 'The central bank'], 0],
    ['plan', 3, 'A medium-term expenditure framework links:', ['Policy priorities to budgets over several years', 'Daily cash to salaries', 'Imports to exports', 'Taxes to fines'], 0],
    ['eng', 3, 'Ohm\'s law states that:', ['Voltage equals current times resistance', 'Power equals force times distance', 'Energy cannot be created', 'Pressure equals force divided by volume'], 0],
    ['eng', 3, 'Critical path method in project management identifies:', ['The longest chain of dependent tasks that sets the project duration', 'The cheapest task', 'The first task only', 'Tasks with no workers'], 0],
    ['eng', 3, 'Renewable mini-grids are most useful for:', ['Rural areas far from the national grid', 'City centres only', 'Ships at sea only', 'Replacing all roads'], 0],
    ['bus', 3, 'SWOT analysis examines:', ['Strengths, weaknesses, opportunities and threats', 'Sales, wages, output and taxes', 'Shares, warrants, options and treasuries', 'Suppliers, workers, owners and traders'], 0],
    ['bus', 3, 'Lean management aims to:', ['Remove waste and improve flow', 'Increase stock levels', 'Hire more managers', 'Raise prices'], 0],
    ['bus', 3, 'Corporate governance deals with:', ['How companies are directed and controlled', 'Only marketing', 'Factory layout', 'Product design'], 0],
    ['agri', 4, 'Value chain analysis in agriculture studies:', ['All stages from input supply to the final consumer', 'Only farm yields', 'Only export prices', 'Only rainfall'], 0],
    ['agri', 4, 'Index-based crop insurance pays farmers based on:', ['A measured index such as rainfall, not individual losses', 'Individual farm inspections only', 'The farmer\'s income', 'Crop prices abroad'], 0],
    ['ict', 1, 'An operating system is:', ['Software that manages the computer\'s hardware and programs', 'A web page', 'A computer virus', 'A keyboard'], 0],
    ['ict', 2, 'A firewall:', ['Controls network traffic based on security rules', 'Cools the computer', 'Speeds up typing', 'Prints documents'], 0],
    ['ict', 4, 'Differential privacy protects individuals in datasets by:', ['Adding calibrated noise to results', 'Deleting the dataset', 'Publishing names', 'Using longer passwords'], 0],
  ];
  // ---------------- calculation questions made from templates, with different numbers each time (stable ids)
  const fmtN = (x, d) => { const v = d ? Number(x).toFixed(d) : String(Math.round(x)); const [a, b] = v.split('.'); return a.replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (b ? '.' + b : ''); };
  // options: the correct value first, then wrong answers from common mistakes; extra near values fill gaps
  function opts(right, wrongs, f) {
    const r = f(right); const seen = { [r]: 1 }; const out = [r];
    wrongs.concat([right * 1.1, right * 0.9, right * 1.25, right * 0.8, right * 2, right / 2]).forEach((w) => { if (out.length >= 4 || !isFinite(w)) return; const t = f(w); if (!seen[t]) { seen[t] = 1; out.push(t); } });
    return out;
  }
  const money = (x) => fmtN(x); const pct = (x) => fmtN(x, Number.isInteger(Math.round(x * 10) / 10) ? 0 : 1) + '%'; const dec = (d) => (x) => fmtN(x, d);
  const yrs = (t) => t + (t === 1 ? ' year' : ' years'); const T = []; // [field, level, make(i) -> [question, options]]
  const add = (f, l, n, make) => T.push([f, l, n, make]);
  let cur = 0; const pick = (arr, j) => { const k = Math.max(0, j - cur); return arr[(Math.floor(cur / Math.pow(2, k)) + k) % arr.length]; };
  // general
  add('gen', 1, 8, (i) => { const P = pick([200000, 450000, 800000, 1200000], i), r = pick([10, 15, 20, 25], i + 1); return ['What is ' + r + '% of ' + money(P) + ' shillings?', opts(P * r / 100, [P * r / 10, P * (100 - r) / 100], money)]; });
  add('gen', 2, 8, (i) => { const a = pick([40000, 50000, 80000, 120000], i), b = pick([50000, 60000, 100000, 150000], i + 1); return ['A price rises from ' + money(a) + ' to ' + money(b) + '. The percentage increase is:', opts((b - a) / a * 100, [(b - a) / b * 100, (b - a) / 1000], pct)]; });
  add('gen', 3, 6, (i) => { const P = pick([1e6, 2e6, 5e6], i), r = pick([10, 12, 8], i + 1); return [money(P) + ' shillings invested at ' + r + '% a year, compounded yearly, grows after 2 years to:', opts(P * Math.pow(1 + r / 100, 2), [P * (1 + 2 * r / 100), P * (1 + r / 100)], money)]; });
  add('gen', 4, 6, (i) => { const g = pick([2, 3.5, 5, 7, 1.4, 2.8, 10, 4], i); return ['Using the rule of 70, an economy growing ' + g + '% a year doubles its output in about:', opts(70 / g, [100 / g, 70 * g / 10, g * 2], (x) => fmtN(x, 0) + ' years')]; });
  // economics
  add('econ', 1, 8, (i) => { const n = pick([15, 20, 12, 9], i), inf = pick([5, 8, 4, 6], i + 1); return ['The nominal interest rate is ' + n + '% and inflation is ' + inf + '%. The approximate real interest rate is:', opts(n - inf, [n + inf, inf - n, n / inf], pct)]; });
  add('econ', 2, 8, (i) => { const dq = pick([20, 10, 30, 6], i), dp = pick([10, 20, 15, 12], i + 1); return ['Price rises by ' + dp + '% and quantity demanded falls by ' + dq + '%. The price elasticity of demand (absolute value) is:', opts(dq / dp, [dp / dq, dq - dp, dq * dp / 100], dec(2))]; });
  add('econ', 2, 8, (i) => { const a = pick([100, 120, 90, 150], i), b = pick([2, 3, 1, 4], i), c = pick([10, 0, 20, 30], i + 1), d = pick([3, 2, 4, 1], i + 2); return ['Demand Qd = ' + a + ' - ' + b + 'P and supply Qs = ' + c + ' + ' + d + 'P. The equilibrium price is:', opts((a - c) / (b + d), [(a + c) / (b + d), (a - c) / (d - b || 1), a / b], dec(2))]; });
  add('econ', 3, 8, (i) => { const m = pick([0.8, 0.75, 0.9, 0.6], i), g = pick([100, 50, 200, 80], i + 1); return ['With a marginal propensity to consume of ' + m + ', a rise in government spending of ' + g + ' billion raises equilibrium income by (simple multiplier):', opts(g / (1 - m), [g * m, g / m, g * (1 - m)], (x) => fmtN(x, 0) + ' billion')]; });
  add('econ', 3, 8, (i) => { const a = pick([100, 120, 80, 200], i), b = pick([1, 2, 0.5, 4], i), c = pick([20, 40, 10, 40], i + 1); return ['A monopolist faces demand P = ' + a + ' - ' + b + 'Q and constant marginal cost ' + c + '. Its profit-maximising output is:', opts((a - c) / (2 * b), [(a - c) / b, a / (2 * b), (a + c) / (2 * b)], dec(1))]; });
  add('econ', 4, 8, (i) => { const al = pick([0.3, 0.4, 0.35, 0.33], i), gY = pick([6, 5, 7, 4], i + 1), gK = pick([8, 6, 9, 5], i + 2), gL = pick([3, 2.5, 3, 2], i); return ['With output elasticity of capital ' + al + ', output growth ' + gY + '%, capital growth ' + gK + '% and labour growth ' + gL + '%, total factor productivity growth (growth accounting) is:', opts(gY - al * gK - (1 - al) * gL, [gY - gK - gL, gY - (1 - al) * gK - al * gL, gY - al * gK], (x) => fmtN(x, 2) + '%')]; });
  add('econ', 4, 8, (i) => { const a = pick([120, 100, 90, 150], i), c = pick([30, 10, 30, 60], i + 1); return ['Two identical Cournot firms face P = ' + a + ' - Q (Q = q1 + q2) with marginal cost ' + c + '. Each firm produces:', opts((a - c) / 3, [(a - c) / 2, (a - c) / 4, (a - c)], dec(1))]; });
  // finance
  add('fin', 1, 8, (i) => { const P = pick([500000, 1e6, 2e6, 800000], i), r = pick([10, 12, 8, 15], i + 1), t = pick([2, 3, 1, 4], i + 2); return ['Simple interest on ' + money(P) + ' at ' + r + '% a year for ' + yrs(t) + ' is:', opts(P * r / 100 * t, [P * r / 100, P * (Math.pow(1 + r / 100, t) - 1), P * r * t / 10], money)]; });
  add('fin', 2, 8, (i) => { const P = pick([1e6, 2e6, 5e5, 3e6], i), r = pick([10, 8, 12, 15], i + 1), t = pick([3, 2, 4, 3], i + 2); return ['The future value of ' + money(P) + ' invested for ' + t + ' years at ' + r + '% compounded yearly is about:', opts(P * Math.pow(1 + r / 100, t), [P * (1 + r / 100 * t), P * Math.pow(1 + r / 100, t - 1), P * (1 + r / 100)], money)]; });
  add('fin', 3, 8, (i) => { const C = pick([1e6, 2e6, 5e5, 1.5e6], i), r = pick([10, 8, 12, 15], i + 1), t = pick([2, 3, 2, 4], i + 2); return ['The present value of ' + money(C) + ' received in ' + yrs(t) + ', discounted at ' + r + '%, is about:', opts(C / Math.pow(1 + r / 100, t), [C * Math.pow(1 + r / 100, t), C / (1 + r / 100 * t) * 1.02, C * (1 - r / 100 * t)], money)]; });
  add('fin', 3, 8, (i) => { const rf = pick([5, 6, 4, 7], i), b = pick([1.2, 0.8, 1.5, 2], i + 1), rm = pick([12, 11, 10, 13], i + 2); return ['By the CAPM, with risk-free rate ' + rf + '%, beta ' + b + ' and expected market return ' + rm + '%, the required return is:', opts(rf + b * (rm - rf), [b * rm, rf + b * rm, rm - rf], (x) => fmtN(x, 1) + '%')]; });
  add('fin', 4, 8, (i) => { const D = pick([500, 300, 1000, 250], i), r = pick([14, 12, 15, 10], i + 1), g = pick([4, 5, 6, 3], i + 2); return ['A share will pay a dividend of ' + D + ' next year, growing ' + g + '% a year forever. With a required return of ' + r + '%, its value (Gordon model) is:', opts(D / ((r - g) / 100), [D / (r / 100), D * (1 + g / 100) / ((r - g) / 100) * 1.05, D / ((r + g) / 100)], money)]; });
  add('fin', 4, 8, (i) => { const E = pick([60, 70, 50, 40], i), re = pick([16, 18, 15, 20], i + 1), rd = pick([12, 10, 14, 11], i + 2), t = pick([30, 30, 25, 30], i); return ['A firm is financed ' + E + '% by equity (cost ' + re + '%) and ' + (100 - E) + '% by debt (cost ' + rd + '%, tax rate ' + t + '%). Its WACC is:', opts((E * re + (100 - E) * rd * (1 - t / 100)) / 100, [(E * re + (100 - E) * rd) / 100, (re + rd) / 2, (E * rd + (100 - E) * re) / 100], (x) => fmtN(x, 2) + '%')]; });
  add('fin', 4, 6, (i) => { const C = pick([100, 120, 80], i), r = pick([10, 12, 8], i + 1); return ['A perpetual bond pays ' + C + ' a year forever. With a yield of ' + r + '%, its price is:', opts(C / (r / 100), [C * r, C / r, C * (1 + r / 100)], dec(0))]; });
  // banking
  add('bank', 1, 8, (i) => { const D = pick([1e6, 500000, 2e6, 3e6], i), r = pick([5, 6, 4, 8], i + 1); return ['A savings deposit of ' + money(D) + ' earns ' + r + '% a year. The interest after one year is:', opts(D * r / 100, [D * r / 10, D * r, D / r], money)]; });
  add('bank', 2, 8, (i) => { const rr = pick([10, 20, 5, 25, 8, 12.5, 4, 40], i); return ['With a reserve requirement of ' + rr + '% the simple money multiplier is:', opts(100 / rr, [rr / 100, rr, 100 - rr], dec(1))]; });
  add('bank', 3, 8, (i) => { const K = pick([12, 15, 18, 20], i), R = pick([100, 120, 150, 80], i + 1); return ['A bank has capital of ' + K + ' billion and risk-weighted assets of ' + R + ' billion. Its capital adequacy ratio is:', opts(K / R * 100, [R / K, K / R, (R - K) / R * 100], pct)]; });
  add('bank', 3, 6, (i) => { const L = pick([500, 400, 800], i), D = pick([600, 500, 1000], i + 1); return ['A bank has loans of ' + L + ' billion and deposits of ' + D + ' billion. Its loan-to-deposit ratio is:', opts(L / D * 100, [D / L * 100, (D - L) / D * 100, L / D], pct)]; });
  add('bank', 4, 8, (i) => { const P = pick([1e6, 2e6, 5e6, 3e6], i), r = pick([12, 18, 24, 12], i + 1), n = pick([12, 12, 24, 36], i + 2); const m = r / 1200; const pay = P * m / (1 - Math.pow(1 + m, -n)); return ['A loan of ' + money(P) + ' at ' + r + '% a year is repaid in ' + n + ' equal monthly instalments. Each instalment is about:', opts(pay, [P / n, P * (1 + r / 100 * n / 12) / n * 1.06, P / n * (1 + r / 100)], money)]; });
  // tax
  add('tax', 1, 8, (i) => { const P = pick([10000, 50000, 100000, 25000, 4000, 75000, 120000, 35000, 8000, 60000, 15000, 200000], i); return ['A good costs ' + money(P) + ' before VAT of 18%. The price including VAT is:', opts(P * 1.18, [P * 0.82, P * 1.8, P + 18], money)]; });
  add('tax', 2, 8, (i) => { const inc = pick([800000, 1200000, 1500000, 1000000, 400000, 650000, 2000000, 900000, 450000, 1800000, 750000, 2500000], i); const tax = Math.max(0, Math.min(inc, 500000) - 300000) * 0.1 + Math.max(0, inc - 500000) * 0.2; return ['Income tax is 0% on the first 300,000, 10% on income from 300,000 to 500,000 and 20% above 500,000. Tax on a monthly income of ' + money(inc) + ' is:', opts(tax, [inc * 0.2, (inc - 300000) * 0.2, inc * 0.1], money)]; });
  add('tax', 3, 8, (i) => { const inc = pick([1200000, 2000000, 1500000, 3000000, 900000, 2500000, 1000000, 4000000, 700000, 1800000, 5000000, 600000], i); const tax = Math.max(0, Math.min(inc, 500000) - 300000) * 0.1 + Math.max(0, inc - 500000) * 0.2; return ['Using bands of 0% up to 300,000, 10% from 300,000 to 500,000 and 20% above, the average (effective) tax rate on ' + money(inc) + ' is:', opts(tax / inc * 100, [20, tax / (inc - 300000) * 100, 10], (x) => fmtN(x, 1) + '%')]; });
  add('tax', 4, 8, (i) => { const t = pick([100, 200, 50, 150], i), dq = pick([1000, 500, 2000, 800], i + 1); return ['A tax of ' + t + ' per unit reduces quantity traded by ' + money(dq) + ' units (linear curves). The deadweight loss is:', opts(0.5 * t * dq, [t * dq, 2 * t * dq, t * dq / 4], money)]; });
  // insurance
  add('ins', 1, 8, (i) => { const S = pick([10e6, 20e6, 5e6, 50e6], i), r = pick([2, 3, 1.5, 4], i + 1); return ['The premium rate is ' + r + '% of the sum insured. For a sum insured of ' + money(S) + ' the premium is:', opts(S * r / 100, [S * r / 10, S * r / 1000, S / r], money)]; });
  add('ins', 2, 8, (i) => { const p = pick([2, 5, 1, 10], i), L = pick([10e6, 4e6, 50e6, 2e6], i + 1); return ['The probability of a loss is ' + p + '% and the loss would be ' + money(L) + '. The expected loss is:', opts(L * p / 100, [L * p / 10, L / p, L * (100 - p) / 100], money)]; });
  add('ins', 3, 8, (i) => { const V = pick([100e6, 80e6, 50e6, 200e6], i), S = pick([60e6, 40e6, 30e6, 150e6], i), L = pick([20e6, 10e6, 10e6, 40e6], i + 1); return ['A building worth ' + money(V) + ' is insured for ' + money(S) + ' with an average clause. A loss of ' + money(L) + ' is paid as:', opts(L * S / V, [L, S, L * V / S], money)]; });
  add('ins', 4, 8, (i) => { const p = pick([1, 2, 0.5, 4], i), L = pick([20e6, 10e6, 100e6, 5e6], i + 1), k = pick([30, 25, 40, 20], i + 2); return ['Expected loss is ' + p + '% of ' + money(L) + '. With a loading of ' + k + '% for costs and profit, the gross premium is:', opts(L * p / 100 * (1 + k / 100), [L * p / 100, L * p / 100 * k / 100, L * (p + k) / 100], money)]; });
  // accounting
  add('acc', 1, 8, (i) => { const S = pick([5e6, 8e6, 12e6, 3e6], i), C = pick([3e6, 5e6, 7e6, 2e6], i); return ['Sales are ' + money(S) + ' and the cost of goods sold is ' + money(C) + '. Gross profit is:', opts(S - C, [S + C, C - S, S], money)]; });
  add('acc', 2, 8, (i) => { const C = pick([10e6, 20e6, 6e6, 15e6], i), R = pick([1e6, 2e6, 0, 3e6], i + 1), n = pick([5, 4, 3, 6], i + 2); return ['A machine costs ' + money(C) + ', has a residual value of ' + money(R) + ' and a life of ' + n + ' years. Straight-line depreciation per year is:', opts((C - R) / n, [C / n, (C + R) / n, (C - R) / (n - 1)], money)]; });
  add('acc', 3, 8, (i) => { const C = pick([10e6, 20e6, 8e6, 16e6], i), r = pick([20, 25, 10, 30], i + 1); return ['A machine costing ' + money(C) + ' is depreciated by the reducing balance method at ' + r + '%. Its book value after 2 years is:', opts(C * Math.pow(1 - r / 100, 2), [C * (1 - 2 * r / 100), C * (1 - r / 100), C * r / 100 * 2], money)]; });
  add('acc', 3, 6, (i) => { const CA = pick([12e6, 9e6, 15e6], i), CL = pick([6e6, 6e6, 10e6], i), Inv = pick([4e6, 3e6, 5e6], i); return ['Current assets are ' + money(CA) + ' (including inventory of ' + money(Inv) + ') and current liabilities ' + money(CL) + '. The quick (acid-test) ratio is:', opts((CA - Inv) / CL, [CA / CL, Inv / CL, (CA - Inv) / CA], dec(2))]; });
  add('acc', 4, 8, (i) => { const m = pick([10, 8, 5, 12], i), t = pick([1.5, 2, 1.2, 0.8], i + 1), l = pick([2, 1.5, 2.5, 3], i + 2); return ['DuPont analysis: net margin ' + m + '%, asset turnover ' + t + ' and equity multiplier ' + l + '. Return on equity is:', opts(m * t * l, [m * t, m + t + l, m * l], (x) => fmtN(x, 1) + '%')]; });
  // planning
  add('plan', 1, 8, (i) => { const P = pick([1000, 2000, 5000, 1200], i), g = pick([3, 2, 5, 4], i + 1); return ['A village of ' + money(P) + ' people grows by ' + g + '% in a year. Its population next year is:', opts(P * (1 + g / 100), [P * g / 100, P + g, P * (1 + g / 10)], money)]; });
  add('plan', 2, 8, (i) => { const I = pick([10e6, 12e6, 20e6, 9e6], i), A = pick([2e6, 3e6, 4e6, 3e6], i + 1); return ['A project costs ' + money(I) + ' and returns ' + money(A) + ' a year. Its simple payback period is:', opts(I / A, [A / I, I / A + 1, I / A / 2], (x) => fmtN(x, 1) + ' years')]; });
  add('plan', 3, 8, (i) => { const B = pick([150, 120, 90, 200], i), C = pick([100, 100, 100, 160], i); return ['The present value of benefits is ' + B + ' million and of costs ' + C + ' million. The benefit-cost ratio is:', opts(B / C, [C / B, B - C, (B - C) / B], dec(2))]; });
  add('plan', 4, 8, (i) => { const I = pick([100, 200, 150, 100], i), A = pick([60, 120, 90, 70], i + 1), r = pick([10, 12, 8, 15], i + 2); const npv = -I + A / (1 + r / 100) + A / Math.pow(1 + r / 100, 2); return ['A project costs ' + I + ' million now and gives ' + A + ' million at the end of each of the next 2 years. At a discount rate of ' + r + '%, its NPV is about:', opts(npv, [2 * A - I, -I + 2 * A / (1 + r / 100), -I + A / (1 + r / 100)], (x) => fmtN(x, 1) + ' million')]; });
  // education
  add('edu', 1, 8, (i) => { const P = pick([450, 600, 900, 1200], i), T = pick([9, 12, 15, 20], i + 1); return ['A school has ' + P + ' pupils and ' + T + ' teachers. The pupil-teacher ratio is:', opts(P / T, [T / P * 100, P * T / 100, P / T * 2], dec(0))]; });
  add('edu', 2, 8, (i) => { const E = pick([3600, 4500, 8000, 2700], i), A = pick([4000, 5000, 10000, 3000], i); return ['A district has ' + money(A) + ' children of school age and ' + money(E) + ' of them are enrolled. The net enrolment rate is:', opts(E / A * 100, [A / E * 100, (A - E) / A * 100, E / A], pct)]; });
  add('edu', 3, 6, (i) => { const xs = pick([[40, 55, 60, 70, 75], [35, 50, 50, 65, 90], [45, 60, 62, 70, 88]], i); const m = xs.reduce((a, b) => a + b, 0) / xs.length; return ['The mean of the scores ' + xs.join(', ') + ' is:', opts(m, [xs[2], (xs[0] + xs[4]) / 2, m + 5], dec(1))]; });
  add('edu', 4, 6, (i) => { const xs = pick([[2, 4, 4, 4, 5, 5, 7, 9], [10, 12, 14, 16, 18], [1, 3, 5, 7, 9]], i); const m = xs.reduce((a, b) => a + b, 0) / xs.length; const sd = Math.sqrt(xs.reduce((a, b) => a + (b - m) * (b - m), 0) / xs.length); return ['The population standard deviation of ' + xs.join(', ') + ' is:', opts(sd, [sd * sd, m, sd / 2], dec(2))]; });
  // agriculture
  add('agri', 1, 8, (i) => { const Y = pick([6000, 9000, 4500, 12000], i), H = pick([3, 4, 1.5, 5], i + 1); return ['A farmer harvests ' + money(Y) + ' kg of maize from ' + H + ' hectares. The yield per hectare is:', opts(Y / H, [Y * H, Y / H / 2, Y - H], (x) => fmtN(x) + ' kg')]; });
  add('agri', 2, 8, (i) => { const Y = pick([2000, 2500, 1800, 3000], i), P = pick([700, 600, 800, 500], i + 1), C = pick([800000, 900000, 600000, 1000000], i + 2); return ['One acre yields ' + money(Y) + ' kg sold at ' + P + ' shillings per kg. Costs are ' + money(C) + '. The profit per acre is:', opts(Y * P - C, [Y * P, Y * P + C, C - Y * P], money)]; });
  add('agri', 3, 8, (i) => { const y1 = pick([2000, 2400, 1800, 3000], i), y2 = pick([2600, 2900, 2300, 3300], i), f = pick([50, 50, 25, 50], i + 1); return ['Adding ' + f + ' kg of fertiliser raises yield from ' + money(y1) + ' to ' + money(y2) + ' kg per hectare. The marginal product of fertiliser is:', opts((y2 - y1) / f, [y2 / f, (y2 - y1), y1 / f], (x) => fmtN(x, 1) + ' kg per kg')]; });
  add('agri', 4, 8, (i) => { const R = pick([5e6, 4e6, 8e6, 6e6], i), V = pick([3e6, 2.8e6, 5e6, 3.6e6], i); return ['Gross revenue is ' + money(R) + ' and variable costs ' + money(V) + '. The gross margin as a share of revenue is:', opts((R - V) / R * 100, [(R - V) / V * 100, V / R * 100, (R - V) / 1e5], pct)]; });
  // engineering
  add('eng', 1, 8, (i) => { const L = pick([12, 20, 15, 8], i), W = pick([8, 10, 6, 5], i + 1); return ['A rectangular plot is ' + L + ' m long and ' + W + ' m wide. Its area is:', opts(L * W, [2 * (L + W), L + W, L * W / 2], (x) => fmtN(x) + ' m²')]; });
  add('eng', 2, 8, (i) => { const V = pick([230, 12, 220, 24], i), I = pick([5, 2, 10, 3], i + 1); return ['A device draws ' + I + ' A at ' + V + ' V. Its power is:', opts(V * I, [V / I, I / V, V + I], (x) => fmtN(x, x < 1 ? 2 : 0) + ' W')]; });
  add('eng', 3, 8, (i) => { const out = pick([750, 800, 450, 1200], i), inp = pick([1000, 1000, 600, 1500], i); return ['A motor uses ' + inp + ' W and delivers ' + out + ' W of useful power. Its efficiency is:', opts(out / inp * 100, [inp / out * 100, (inp - out) / inp * 100, out / inp], pct)]; });
  add('eng', 4, 8, (i) => { const F = pick([50000, 20000, 100000, 30000], i), A = pick([0.002, 0.001, 0.005, 0.0015], i + 1); return ['A steel rod with cross-section ' + A + ' m² carries a load of ' + money(F) + ' N. The stress is:', opts(F / A / 1e6, [F * A, F / A / 1e3, A / F * 1e6], (x) => fmtN(x, 1) + ' MPa')]; });
  // business
  add('bus', 1, 8, (i) => { const C = pick([8000, 20000, 5000, 12000], i), m = pick([25, 20, 40, 50], i + 1); return ['A shop buys an item for ' + money(C) + ' and adds a mark-up of ' + m + '%. The selling price is:', opts(C * (1 + m / 100), [C * m / 100, C * (1 - m / 100), C + m], money)]; });
  add('bus', 2, 8, (i) => { const F = pick([2e6, 3e6, 1.2e6, 5e6], i), P = pick([5000, 8000, 3000, 10000], i + 1), V = pick([3000, 5000, 1800, 6000], i + 1); return ['Fixed costs are ' + money(F) + ' a month, price ' + money(P) + ' and variable cost ' + money(V) + ' per unit. The break-even output is:', opts(F / (P - V), [F / P, F / V, F / (P + V)], (x) => fmtN(x) + ' units')]; });
  add('bus', 3, 8, (i) => { const P = pick([5000, 8000, 3000, 10000], i), V = pick([3000, 5000, 1800, 6000], i); return ['Price is ' + money(P) + ' and variable cost ' + money(V) + ' per unit. The contribution margin ratio is:', opts((P - V) / P * 100, [(P - V) / V * 100, V / P * 100, (P - V) / 100], pct)]; });
  add('bus', 4, 8, (i) => { const D = pick([12000, 5000, 20000, 8000], i), S = pick([50000, 40000, 25000, 100000], i + 1), H = pick([1200, 1000, 2500, 1600], i + 2); const q = Math.sqrt(2 * D * S / H); return ['Annual demand is ' + money(D) + ' units, the cost per order ' + money(S) + ' and the holding cost ' + money(H) + ' per unit per year. The economic order quantity is about:', opts(q, [Math.sqrt(D * S / H), 2 * D * S / H / 100, D / 12], (x) => fmtN(x) + ' units')]; });
  // law (dates and amounts that lawyers calculate)
  add('law', 2, 6, (i) => { const P = pick([10e6, 5e6, 20e6], i), r = pick([12, 10, 7], i + 1), y = pick([2, 3, 1], i + 2); return ['A court awards ' + money(P) + ' with simple interest at ' + r + '% a year for ' + yrs(y) + '. The total due is:', opts(P * (1 + r / 100 * y), [P * r / 100 * y, P * Math.pow(1 + r / 100, y) * 1.03, P], money)]; });
  add('law', 3, 6, (i) => { const fee = pick([2, 3, 5], i), v = pick([50e6, 80e6, 20e6], i + 1); return ['An advocate charges ' + fee + '% of a claim of ' + money(v) + ' as a fee. The fee is:', opts(v * fee / 100, [v * fee / 10, v / fee, v * fee / 1000], money)]; });
  // medicine
  add('med', 1, 8, (i) => { const kg = pick([70, 60, 90, 50], i), m = pick([1.75, 1.6, 1.8, 1.55], i + 1); return ['A person weighs ' + kg + ' kg and is ' + m + ' m tall. The body mass index is about:', opts(kg / (m * m), [kg / m, kg * m, kg / (m * 2)], dec(1))]; });
  add('med', 2, 8, (i) => { const kg = pick([20, 15, 30, 12], i), d = pick([10, 15, 5, 25], i + 1); return ['A drug is given at ' + d + ' mg per kg. The dose for a child of ' + kg + ' kg is:', opts(kg * d, [kg / d, kg + d, kg * d / 10], (x) => fmtN(x) + ' mg')]; });
  add('med', 3, 8, (i) => { const n = pick([150, 60, 240, 90], i), P = pick([50000, 20000, 80000, 30000], i + 1); return [n + ' new cases occur in a year in a population of ' + money(P) + '. The incidence per 1,000 people is:', opts(n / P * 1000, [n / P * 100, n / P * 10000, P / n], dec(1))]; });
  add('med', 4, 8, (i) => { const tp = pick([90, 80, 45, 95], i), fn = pick([10, 20, 5, 5], i + 1); return ['A test detects ' + tp + ' of the sick people (true positives) and misses ' + fn + ' (false negatives). Its sensitivity is:', opts(tp / (tp + fn) * 100, [fn / (tp + fn) * 100, tp / fn * 100, tp], pct)]; });
  // ICT
  add('ict', 1, 6, (i) => { const g = pick([2, 4, 8, 16, 3, 32, 5, 64], i); return [g + ' GB is equal to how many MB (using 1 GB = 1,024 MB)?', opts(g * 1024, [g * 1000 * 1.5, g * 100, g * 8], money)]; });
  add('ict', 2, 8, (i) => { const n = pick([13, 21, 45, 100, 37, 58, 77, 90, 26, 120, 63, 85], i); return ['The binary number ' + n.toString(2) + ' in decimal is:', opts(n, [n + 1, n - 2, parseInt(n.toString(2), 10) % 1000], money)]; });
  add('ict', 3, 8, (i) => { const f = pick([600, 1200, 300, 900], i), sp = pick([10, 20, 5, 30], i + 1); return ['A ' + f + ' MB file is downloaded at ' + sp + ' megabits per second. It takes about:', opts(f * 8 / sp, [f / sp, f * 8 * sp / 100, f / sp / 8], (x) => fmtN(x) + ' seconds')]; });
  add('ict', 4, 8, (i) => { const b = pick([24, 26, 28, 22, 25, 27, 29, 23, 30, 21], i); return ['A /' + b + ' IPv4 subnet gives how many usable host addresses?', opts(Math.pow(2, 32 - b) - 2, [Math.pow(2, 32 - b), Math.pow(2, b), 32 - b], money)]; });
  // primary school (PSLE) and secondary (CSEE)
  add('psle', 1, 12, (i) => { const a = 120 + i * 37, b = 45 + i * 23; return ['What is ' + a + ' + ' + b + '?', opts(a + b, [a + b + 10, a - b, a + b - 1], money)]; });
  add('psle', 1, 12, (i) => { const a = 12 + i * 3, b = 4 + (i % 7); return ['What is ' + a + ' × ' + b + '?', opts(a * b, [a + b, a * b + b, a * (b - 1)], money)]; });
  add('psle', 1, 8, (i) => { const n = pick([24, 36, 60, 48, 120, 90, 72, 30], i), d = pick([3, 4, 5, 6], i + 1); return ['What is 1/' + d + ' of ' + n + '?', opts(n / d, [n * d, n - d, n / 2], dec(n % d ? 1 : 0))]; });
  add('psle', 1, 8, (i) => { const p = pick([500, 1000, 1500, 2000], i), q = pick([3, 4, 5, 6], i + 1), m = 10000; return ['Juma buys ' + q + ' books at ' + money(p) + ' shillings each and pays with ' + money(m) + ' shillings. How much change does he get?', opts(m - p * q, [p * q, m - p, m + p * q], money)]; });
  add('csee', 1, 10, (i) => { const a = pick([2, 3, 4, 5, 6], i), b = pick([5, 7, 3, 9, 11], i + 1), c = a * pick([4, 6, 3, 5, 2], i + 2) + b; return ['Solve for x: ' + a + 'x + ' + b + ' = ' + c, opts((c - b) / a, [(c + b) / a, c / a, c - b], dec(Number.isInteger((c - b) / a) ? 0 : 2))]; });
  add('csee', 1, 8, (i) => { const r = pick([7, 14, 21, 3.5], i); return ['Using π = 22/7, the area of a circle of radius ' + r + ' cm is:', opts(22 / 7 * r * r, [2 * 22 / 7 * r, 22 / 7 * r, r * r], (x) => fmtN(x, Number.isInteger(x) ? 0 : 1) + ' cm²')]; });
  add('csee', 1, 8, (i) => { const P = pick([200000, 500000, 1000000, 300000], i), r = pick([5, 10, 8, 12], i + 1), t = pick([2, 3, 4, 2], i + 2); return ['Simple interest on ' + money(P) + ' shillings at ' + r + '% per year for ' + yrs(t) + ' is:', opts(P * r * t / 100, [P * r / 100, P * (1 + r * t / 100), P * r * t / 10], money)]; });
  add('csee', 1, 8, (i) => { const c = pick([40000, 25000, 60000, 80000], i), s = pick([50000, 30000, 54000, 100000], i); return ['A trader buys a radio for ' + money(c) + ' and sells it for ' + money(s) + '. The percentage profit or loss on cost is:', opts((s - c) / c * 100, [(s - c) / s * 100, (s - c) / 1000, (c - s) / c * 100 - 5], (x) => (x < 0 ? 'Loss ' : 'Profit ') + fmtN(Math.abs(x), Number.isInteger(Math.round(x * 10) / 10) ? 0 : 1) + '%')]; });
  // ---------------- 4.13: more field questions, harder at each level (1 Diploma, 2 Bachelor, 3 Masters, 4 PhD)
  const Q3 = [
    // economics
    ['econ', 1, 'When the price of tea rises, demand for coffee (a substitute) usually:', ['Increases', 'Decreases', 'Stays the same', 'Falls to zero'], 0],
    ['econ', 1, 'A market with only one seller is called:', ['A monopoly', 'An oligopoly', 'Perfect competition', 'A monopsony'], 0],
    ['econ', 1, 'Which of these is a factor of production?', ['Labour', 'Money in a wallet', 'A share certificate', 'A price list'], 0],
    ['econ', 1, 'A tax on cigarettes that is meant to reduce smoking corrects a:', ['Negative externality', 'Positive externality', 'Public good problem', 'Natural monopoly'], 0],
    ['econ', 2, 'If price elasticity of demand is -0.4, a 10% price rise will:', ['Raise total revenue', 'Lower total revenue', 'Leave revenue unchanged', 'Make demand perfectly elastic'], 0],
    ['econ', 2, 'In the short run, a perfectly competitive firm keeps producing at a loss as long as price covers:', ['Average variable cost', 'Average total cost', 'Marginal revenue', 'Average fixed cost'], 0],
    ['econ', 2, 'With a marginal propensity to consume of 0.75 and no taxes or imports, the simple spending multiplier is:', ['4', '0.75', '1.33', '7.5'], 0],
    ['econ', 2, 'A real depreciation of the shilling, other things equal, tends to:', ['Make exports cheaper abroad', 'Make imports cheaper at home', 'Lower export volumes', 'Raise the foreign price of exports'], 0],
    ['econ', 3, 'In the IS-LM model, an expansionary fiscal policy under a liquidity trap:', ['Raises output with no crowding out through interest rates', 'Has no effect on output', 'Raises interest rates sharply', 'Shifts the LM curve left'], 0],
    ['econ', 3, 'Under the Mundell-Fleming model with perfect capital mobility and a fixed exchange rate, monetary policy is:', ['Ineffective at changing output', 'Very effective', 'Effective only for exports', 'Effective only in the long run'], 0],
    ['econ', 3, 'A Nash equilibrium is a set of strategies in which:', ['No player can gain by changing strategy alone', 'Total payoff is maximised', 'All players cooperate', 'One player dominates all others'], 0],
    ['econ', 3, 'The Slutsky equation splits the effect of a price change into:', ['A substitution effect and an income effect', 'Short-run and long-run effects', 'Supply and demand effects', 'Real and nominal effects'], 0],
    ['econ', 4, 'In a dynamic panel with a lagged dependent variable and fixed effects, the within estimator is biased because:', ['The lagged outcome is correlated with the demeaned error (Nickell bias)', 'Fixed effects remove all variation', 'The errors are always heteroskedastic', 'The panel is unbalanced'], 0],
    ['econ', 4, 'The Lucas critique argues that:', ['Estimated relationships change when policy rules change, because expectations change', 'Money is neutral in the short run', 'Fiscal policy always crowds out investment', 'Prices are sticky'], 0],
    ['econ', 4, 'In a difference-in-differences design, the key identifying assumption is:', ['Parallel trends without treatment', 'Random assignment of treatment', 'No serial correlation', 'Equal group sizes'], 0],
    ['econ', 4, 'In the Solow model with technological progress, steady-state growth of output per worker equals:', ['The rate of technological progress', 'The saving rate', 'Population growth', 'Zero'], 0],
    // finance
    ['fin', 1, 'The return on a share includes dividends and:', ['Capital gains', 'Interest on deposits', 'Corporate tax', 'Loan repayments'], 0],
    ['fin', 1, 'Diversification reduces mainly:', ['Unsystematic (specific) risk', 'Market risk', 'Inflation', 'Interest rates'], 0],
    ['fin', 1, 'A bond pays a fixed coupon. If market interest rates rise, its price:', ['Falls', 'Rises', 'Does not change', 'Doubles'], 0],
    ['fin', 1, 'Working capital is:', ['Current assets minus current liabilities', 'Total assets minus equity', 'Long-term debt', 'Retained earnings'], 0],
    ['fin', 2, 'The present value of 1,100,000 received in one year at a 10% discount rate is:', ['1,000,000', '990,000', '1,210,000', '1,100,000'], 0],
    ['fin', 2, 'Under CAPM, a share with beta 1.5, risk-free rate 5% and market return 11% should earn:', ['14%', '16.5%', '11%', '9%'], 0],
    ['fin', 2, 'A project should be accepted when its NPV is:', ['Positive', 'Negative', 'Below the IRR', 'Equal to the payback period'], 0],
    ['fin', 2, 'The weighted average cost of capital (WACC) uses the cost of debt:', ['After tax', 'Before tax', 'Without interest', 'At the dividend rate'], 0],
    ['fin', 3, 'Modigliani-Miller Proposition I (no taxes) states that firm value is:', ['Independent of capital structure', 'Maximised with all debt', 'Maximised with no debt', 'Equal to book equity'], 0],
    ['fin', 3, 'Put-call parity links a European call and put with the same strike and maturity to:', ['The share price and the present value of the strike', 'Only the share price', 'The dividend yield only', 'The beta of the share'], 0],
    ['fin', 3, 'Duration measures a bond\'s:', ['Price sensitivity to interest-rate changes', 'Default probability', 'Coupon frequency', 'Credit rating'], 0],
    ['fin', 3, 'Value at Risk (VaR) at 95% over one day is:', ['The loss not exceeded on 95% of days', 'The average loss', 'The worst possible loss', 'The expected return'], 0],
    ['fin', 4, 'The Fama-French three-factor model adds to the market factor:', ['Size (SMB) and value (HML)', 'Momentum and liquidity', 'Inflation and GDP', 'Profitability and investment'], 0],
    ['fin', 4, 'In an event study, abnormal returns are calculated as:', ['Actual returns minus returns expected from a model such as the market model', 'Returns above zero', 'Dividends divided by price', 'Returns on the event day only'], 0],
    ['fin', 4, 'A GARCH(1,1) model is used mainly to model:', ['Time-varying volatility', 'Mean returns', 'Dividend policy', 'Capital structure'], 0],
    ['fin', 4, 'The Black-Scholes model assumes the share price follows:', ['A geometric Brownian motion with constant volatility', 'A random walk with jumps', 'A mean-reverting process', 'A fixed growth path'], 0],
    // banking
    ['bank', 1, 'A current account is mainly used for:', ['Daily payments and cheques', 'Long-term savings at high interest', 'Buying shares', 'Insurance'], 0],
    ['bank', 1, 'The central bank of Tanzania is:', ['The Bank of Tanzania', 'CRDB Bank', 'NMB Bank', 'The Tanzania Revenue Authority'], 0],
    ['bank', 1, 'Collateral is:', ['An asset pledged to secure a loan', 'The interest on a loan', 'A type of deposit', 'A bank charge'], 0],
    ['bank', 1, 'A bank earns most of its income from:', ['The spread between lending and deposit rates', 'Printing money', 'Taxes', 'Selling insurance only'], 0],
    ['bank', 2, 'With a reserve requirement of 10%, the simple money multiplier is:', ['10', '0.1', '1.1', '100'], 0],
    ['bank', 2, 'A non-performing loan is usually one with payments overdue for more than:', ['90 days', '7 days', '30 days', '2 years'], 0],
    ['bank', 2, 'Maturity transformation means banks:', ['Fund long-term loans with short-term deposits', 'Lend only short term', 'Keep all deposits as reserves', 'Issue only long-term bonds'], 0],
    ['bank', 2, 'Raising the central bank rate usually:', ['Makes loans more expensive and slows credit growth', 'Increases lending', 'Lowers deposit rates', 'Weakens the currency'], 0],
    ['bank', 3, 'Under Basel III, the Common Equity Tier 1 minimum ratio (before buffers) is:', ['4.5% of risk-weighted assets', '8% of total assets', '10.5% of deposits', '2% of loans'], 0],
    ['bank', 3, 'The Liquidity Coverage Ratio requires banks to hold high-quality liquid assets covering:', ['30 days of net cash outflows under stress', 'One year of deposits', 'All long-term loans', 'Seven days of payroll'], 0],
    ['bank', 3, 'IFRS 9 requires loan-loss provisions based on:', ['Expected credit losses', 'Incurred losses only', 'Tax rules', 'Collateral values only'], 0],
    ['bank', 3, 'A bank run is most likely when:', ['Depositors fear the bank cannot pay them all', 'Interest rates fall', 'The bank opens new branches', 'Loans are fully collateralised'], 0],
    ['bank', 4, 'The Diamond-Dybvig model explains bank runs as:', ['A self-fulfilling equilibrium among depositors', 'The result of fraud only', 'A failure of monetary policy', 'A consequence of high reserves'], 0],
    ['bank', 4, 'Moral hazard from deposit insurance arises because:', ['Banks may take more risk when depositors are protected', 'Depositors save more', 'Interest rates rise', 'Banks hold more capital'], 0],
    ['bank', 4, 'The bank lending channel of monetary policy works through:', ['Changes in the supply of bank loans', 'Exchange-rate changes only', 'Government spending', 'Stock prices only'], 0],
    ['bank', 4, 'A stress test of a banking system mainly measures:', ['Capital adequacy under severe but plausible scenarios', 'Daily profit', 'Branch efficiency', 'Customer satisfaction'], 0],
    // taxation
    ['tax', 1, 'VAT is a tax on:', ['Consumption (value added at each stage)', 'Income', 'Property', 'Imports only'], 0],
    ['tax', 1, 'The body that collects taxes in Tanzania is:', ['The Tanzania Revenue Authority', 'The Bank of Tanzania', 'The Ministry of Health', 'BRELA'], 0],
    ['tax', 1, 'PAYE is deducted from:', ['Employees\' salaries', 'Company profits', 'Imported goods', 'Bank deposits'], 0],
    ['tax', 1, 'A tax whose rate rises as income rises is:', ['Progressive', 'Regressive', 'Proportional', 'Flat'], 0],
    ['tax', 2, 'The standard VAT rate in mainland Tanzania is:', ['18%', '10%', '15%', '20%'], 0],
    ['tax', 2, 'The burden of a tax falls more on buyers when demand is:', ['Inelastic', 'Perfectly elastic', 'Elastic', 'Unit elastic'], 0],
    ['tax', 2, 'Withholding tax is:', ['Tax deducted at source by the payer', 'A tax on savings only', 'A refund to taxpayers', 'An import duty'], 0],
    ['tax', 2, 'Corporate income tax in Tanzania is generally charged at:', ['30%', '18%', '25%', '40%'], 0],
    ['tax', 3, 'The deadweight loss of a tax rises approximately with:', ['The square of the tax rate', 'The tax rate itself', 'The number of taxpayers', 'Government spending'], 0],
    ['tax', 3, 'Transfer pricing rules require transactions between related companies to be priced at:', ['Arm\'s length', 'Cost', 'Zero', 'The parent\'s chosen price'], 0],
    ['tax', 3, 'The Laffer curve suggests that beyond some rate, higher tax rates:', ['Reduce total revenue', 'Always raise revenue', 'Do not affect behaviour', 'Increase savings'], 0],
    ['tax', 3, 'A double taxation agreement mainly aims to:', ['Prevent the same income being taxed twice by two countries', 'Double tax revenue', 'Remove VAT', 'Harmonise all tax rates'], 0],
    ['tax', 4, 'In optimal commodity taxation, the Ramsey rule says goods should be taxed in inverse proportion to:', ['Their demand elasticities', 'Their prices', 'Their import shares', 'Their production costs'], 0],
    ['tax', 4, 'Mirrlees optimal income tax theory weighs efficiency costs against:', ['Redistribution of welfare', 'Administrative costs only', 'Inflation', 'Trade balance'], 0],
    ['tax', 4, 'The elasticity of taxable income measures how reported income responds to:', ['The net-of-tax rate', 'Government spending', 'Interest rates', 'Inflation'], 0],
    ['tax', 4, 'A tax gap study estimates the difference between:', ['Tax owed under the law and tax actually collected', 'Budget and spending', 'Imports and exports', 'Revenue this year and last year'], 0],
    // insurance
    ['ins', 1, 'An insurance premium is:', ['The amount paid for cover', 'The claim paid out', 'The excess', 'The sum insured'], 0],
    ['ins', 1, 'The body that regulates insurance in Tanzania is:', ['TIRA', 'TRA', 'BOT', 'CMSA'], 0],
    ['ins', 1, 'Insurable interest means the insured:', ['Would suffer a financial loss if the event happens', 'Pays a high premium', 'Is related to the insurer', 'Owns shares in the insurer'], 0],
    ['ins', 1, 'Third-party motor insurance covers:', ['Damage or injury you cause to others', 'Damage to your own car', 'Theft of your car', 'Your medical bills'], 0],
    ['ins', 2, 'The principle of indemnity aims to put the insured:', ['Back in the same financial position as before the loss', 'In a better position', 'In profit', 'Out of insurance'], 0],
    ['ins', 2, 'Adverse selection occurs when:', ['High-risk people are more likely to buy insurance', 'The insurer refuses claims', 'Premiums fall', 'Low-risk people buy more cover'], 0],
    ['ins', 2, 'Reinsurance is:', ['Insurance bought by insurers to share large risks', 'A second policy for the same car', 'A claim refund', 'A savings product'], 0],
    ['ins', 2, 'The loss ratio is:', ['Claims divided by premiums earned', 'Premiums divided by assets', 'Expenses divided by claims', 'Profit divided by capital'], 0],
    ['ins', 3, 'A combined ratio above 100% means the insurer:', ['Makes an underwriting loss', 'Makes an underwriting profit', 'Has no claims', 'Has too much capital'], 0],
    ['ins', 3, 'Solvency II\'s Solvency Capital Requirement is calibrated to a:', ['99.5% one-year value at risk', '90% one-month VaR', '50% expected loss', '99.9% ten-year VaR'], 0],
    ['ins', 3, 'IBNR reserves are held for claims that are:', ['Incurred but not yet reported', 'Already paid', 'Rejected', 'Reinsured'], 0],
    ['ins', 3, 'Takaful insurance is based on:', ['Mutual cooperation consistent with Islamic law', 'Fixed interest returns', 'Government guarantees', 'Gambling contracts'], 0],
    ['ins', 4, 'In the Rothschild-Stiglitz model, a separating equilibrium offers:', ['Different contracts that high- and low-risk types choose', 'One contract to all', 'No contracts', 'Full cover to low risks only'], 0],
    ['ins', 4, 'The chain-ladder method is used to:', ['Project ultimate claims from development triangles', 'Price life annuities', 'Rate credit risk', 'Value shares'], 0],
    ['ins', 4, 'Credibility theory blends:', ['A risk\'s own experience with the wider portfolio\'s experience', 'Premiums and claims', 'Assets and liabilities', 'Domestic and foreign rates'], 0],
    ['ins', 4, 'A catastrophe bond pays investors high coupons but:', ['They lose principal if a defined disaster occurs', 'It is guaranteed by the state', 'It has no maturity', 'It pays only in dividends'], 0],
    // accounting
    ['acc', 1, 'The accounting equation is:', ['Assets = Liabilities + Equity', 'Assets = Revenue - Expenses', 'Equity = Assets + Liabilities', 'Profit = Assets - Equity'], 0],
    ['acc', 1, 'A debit entry increases:', ['Assets and expenses', 'Liabilities and income', 'Equity only', 'Revenue only'], 0],
    ['acc', 1, 'Depreciation spreads the cost of:', ['A non-current asset over its useful life', 'Inventory over a year', 'Salaries over months', 'Taxes over years'], 0],
    ['acc', 1, 'A trial balance checks that:', ['Total debits equal total credits', 'Profit is correct', 'Cash is in the bank', 'All invoices are paid'], 0],
    ['acc', 2, 'Under the accruals concept, revenue is recognised when:', ['It is earned, not when cash is received', 'Cash is received', 'The year ends', 'Tax is paid'], 0],
    ['acc', 2, 'Gross profit is sales minus:', ['Cost of goods sold', 'All expenses', 'Tax', 'Dividends'], 0],
    ['acc', 2, 'Straight-line depreciation on a 10,000,000 machine with 2,000,000 residual value over 4 years is per year:', ['2,000,000', '2,500,000', '3,000,000', '1,500,000'], 0],
    ['acc', 2, 'The current ratio is:', ['Current assets divided by current liabilities', 'Cash divided by sales', 'Debt divided by equity', 'Profit divided by sales'], 0],
    ['acc', 3, 'Under IFRS 16, most leases are shown by the lessee as:', ['A right-of-use asset and a lease liability', 'An expense only', 'Off-balance-sheet items', 'Revenue'], 0],
    ['acc', 3, 'Goodwill arising on acquisition under IFRS is:', ['Tested annually for impairment, not amortised', 'Amortised over 5 years', 'Expensed immediately', 'Added to equity'], 0],
    ['acc', 3, 'Activity-based costing assigns overheads using:', ['Cost drivers of activities', 'Labour hours only', 'Sales value only', 'Floor space only'], 0],
    ['acc', 3, 'A deferred tax liability arises when:', ['Accounting profit exceeds taxable profit because of temporary differences', 'Tax is paid early', 'There is a permanent difference', 'The company makes a loss'], 0],
    ['acc', 4, 'Earnings management through discretionary accruals is often estimated with:', ['The (modified) Jones model', 'The CAPM', 'The Altman Z-score', 'The Gordon growth model'], 0],
    ['acc', 4, 'Agency theory explains audits as a way to:', ['Reduce information asymmetry between owners and managers', 'Increase taxes', 'Set prices', 'Replace management'], 0],
    ['acc', 4, 'Value relevance studies test whether accounting numbers:', ['Explain share prices or returns', 'Follow tax law', 'Are audited', 'Are reported on time'], 0],
    ['acc', 4, 'The Ohlson (1995) model values a firm as book value plus:', ['The present value of expected abnormal earnings', 'Total dividends', 'Cash flows only', 'Market capitalisation'], 0],
    // planning & policy
    ['plan', 1, 'A five-year development plan sets out:', ['National goals and priorities over five years', 'Daily government spending', 'Exchange rates', 'Bank interest rates'], 0],
    ['plan', 1, 'A baseline survey is done:', ['Before a project starts, to measure the starting situation', 'After it ends', 'Only for budgets', 'To hire staff'], 0],
    ['plan', 1, 'Monitoring is:', ['Continuous tracking of activities and outputs', 'A one-time final review', 'Only financial audit', 'Choosing projects'], 0],
    ['plan', 1, 'SMART objectives are specific, measurable, achievable, relevant and:', ['Time-bound', 'Theoretical', 'Simple', 'Shared'], 0],
    ['plan', 2, 'In a logical framework, outputs lead to:', ['Outcomes', 'Inputs', 'Activities', 'Assumptions only'], 0],
    ['plan', 2, 'Cost-benefit analysis accepts a project when:', ['Discounted benefits exceed discounted costs', 'Costs are low', 'Benefits are immediate', 'It is popular'], 0],
    ['plan', 2, 'A shadow price is used when:', ['Market prices do not reflect true social value', 'Prices are high', 'There is no tax', 'Goods are imported'], 0],
    ['plan', 2, 'Decentralisation by devolution transfers power to:', ['Local government authorities', 'Private companies', 'Foreign donors', 'The central bank'], 0],
    ['plan', 3, 'A theory of change explains:', ['How and why an intervention is expected to lead to results', 'The budget line items', 'Staff job descriptions', 'Procurement rules'], 0],
    ['plan', 3, 'Input-output analysis is used in planning to measure:', ['Linkages and multipliers between sectors', 'Inflation only', 'Household preferences', 'Exchange rates'], 0],
    ['plan', 3, 'A medium-term expenditure framework links:', ['Policy priorities to multi-year budget ceilings', 'Daily cash and payments', 'Tax rates and tariffs', 'Interest rates and loans'], 0],
    ['plan', 3, 'Policy coherence means:', ['Different policies support rather than undermine each other', 'All policies are new', 'Policies are written in one document', 'Only one ministry plans'], 0],
    ['plan', 4, 'A computable general equilibrium (CGE) model is calibrated mainly to:', ['A social accounting matrix', 'A single household survey', 'Daily price data', 'Opinion polls'], 0],
    ['plan', 4, 'Regression discontinuity evaluates a policy by comparing units:', ['Just above and just below an eligibility cut-off', 'Before and after in one region', 'Chosen at random', 'In different countries'], 0],
    ['plan', 4, 'Contribution analysis is used when:', ['Attribution by experiment is not feasible', 'Data are perfect', 'The sample is very large', 'Results are already known'], 0],
    ['plan', 4, 'Multi-criteria decision analysis ranks options using:', ['Weighted scores on several criteria', 'Net present value only', 'Votes only', 'Lowest cost only'], 0],
    // education
    ['edu', 1, 'A lesson plan mainly sets out:', ['Objectives, activities and assessment for a lesson', 'The school budget', 'Teachers\' salaries', 'Exam results'], 0],
    ['edu', 1, 'Formative assessment is used to:', ['Improve learning during teaching', 'Rank pupils at the end', 'Select for university', 'Pay teachers'], 0],
    ['edu', 1, 'A learner-centred class:', ['Engages pupils actively in their own learning', 'Relies only on lectures', 'Has no teacher', 'Uses only exams'], 0],
    ['edu', 1, 'The pupil-teacher ratio measures:', ['Pupils per teacher', 'Teachers per school', 'Classrooms per pupil', 'Books per pupil'], 0],
    ['edu', 2, 'Bloom\'s taxonomy orders thinking skills from remembering up to:', ['Creating', 'Understanding', 'Applying', 'Listing'], 0],
    ['edu', 2, 'Vygotsky\'s zone of proximal development is what a learner:', ['Can do with guidance but not yet alone', 'Already masters', 'Can never learn', 'Learns by repetition only'], 0],
    ['edu', 2, 'Reliability of a test means it:', ['Gives consistent results', 'Measures what it claims', 'Is easy', 'Is long'], 0],
    ['edu', 2, 'Inclusive education means:', ['All learners, including those with disabilities, learn together', 'Only gifted pupils are taught', 'Boys and girls are separated', 'Private schools only'], 0],
    ['edu', 3, 'Human capital theory treats education as:', ['An investment that raises productivity and earnings', 'Pure consumption', 'A cost with no return', 'A signal only'], 0],
    ['edu', 3, 'The signalling theory of education (Spence) argues that degrees:', ['Reveal ability to employers even if they add little skill', 'Always raise productivity', 'Are worthless', 'Reduce wages'], 0],
    ['edu', 3, 'Value-added models of school performance measure:', ['Progress of pupils after controlling for prior attainment', 'Raw exam pass rates', 'School size', 'Fees charged'], 0],
    ['edu', 3, 'A Mincer earnings equation regresses log earnings on:', ['Years of schooling and experience', 'Age only', 'Parental income only', 'School fees'], 0],
    ['edu', 4, 'Using distance to school as an instrument for schooling assumes distance:', ['Affects earnings only through schooling', 'Is random', 'Is measured without error', 'Affects ability'], 0],
    ['edu', 4, 'Item response theory models the probability of a correct answer as a function of:', ['Learner ability and item parameters', 'Test length only', 'Teacher quality', 'Class size'], 0],
    ['edu', 4, 'Hierarchical (multilevel) models suit education data because:', ['Pupils are nested in classes and schools', 'Samples are always small', 'Scores are binary', 'There is no variance'], 0],
    ['edu', 4, 'The education production function relates outcomes to:', ['School, family and pupil inputs', 'Teacher pay only', 'Government debt', 'Exchange rates'], 0],
    // agriculture
    ['agri', 1, 'Crop rotation helps to:', ['Maintain soil fertility and reduce pests', 'Increase rainfall', 'Reduce labour to zero', 'Raise crop prices'], 0],
    ['agri', 1, 'Which nutrient do legumes add to the soil?', ['Nitrogen', 'Potassium', 'Phosphorus', 'Calcium'], 0],
    ['agri', 1, 'Irrigation reduces a farmer\'s dependence on:', ['Rainfall', 'Seeds', 'Markets', 'Labour'], 0],
    ['agri', 1, 'Post-harvest losses can be reduced by:', ['Proper drying and storage', 'Planting later', 'Selling at once at any price', 'Using more fertiliser'], 0],
    ['agri', 2, 'A cooperative helps smallholders mainly by:', ['Pooling inputs and marketing to gain bargaining power', 'Fixing world prices', 'Removing taxes', 'Owning all land'], 0],
    ['agri', 2, 'The cobweb model explains:', ['Cycles in farm prices caused by lagged supply responses', 'Weather patterns', 'Soil erosion', 'Export taxes'], 0],
    ['agri', 2, 'Total factor productivity in farming rises when:', ['More output is produced from the same inputs', 'More land is used', 'More labour is hired', 'Prices rise'], 0],
    ['agri', 2, 'Contract farming links farmers to:', ['Buyers who agree in advance on price or quantity', 'Banks only', 'The government only', 'Other farmers only'], 0],
    ['agri', 3, 'A stochastic frontier production function separates:', ['Inefficiency from random noise', 'Fixed from variable costs', 'Prices from quantities', 'Crops from livestock'], 0],
    ['agri', 3, 'Insecure land tenure tends to reduce:', ['Long-term investment in land', 'Rainfall', 'Market prices', 'Household size'], 0],
    ['agri', 3, 'Weather index insurance pays out based on:', ['A measured index such as rainfall, not farm losses', 'Each farmer\'s claim form', 'Market prices', 'Yield on every farm'], 0],
    ['agri', 3, 'The agricultural household model shows that when markets are missing, production and consumption decisions are:', ['Non-separable', 'Always separable', 'Independent of prices', 'Made by the government'], 0],
    ['agri', 4, 'Estimating adoption impacts with propensity score matching assumes:', ['Selection on observables (conditional independence)', 'Random adoption', 'No covariates', 'Parallel trends'], 0],
    ['agri', 4, 'An endogenous switching regression is used to estimate technology adoption effects while accounting for:', ['Selection bias on both observed and unobserved factors', 'Measurement error only', 'Price changes only', 'Autocorrelation only'], 0],
    ['agri', 4, 'The Ricardian approach to climate impacts regresses:', ['Land values or net revenue on climate variables', 'Rainfall on yield', 'Prices on output', 'Labour on capital'], 0],
    ['agri', 4, 'A multivariate probit is suited to modelling:', ['Several related binary adoption decisions at once', 'One continuous outcome', 'Count data', 'Time series'], 0],
    // engineering
    ['eng', 1, 'Ohm\'s law states that voltage equals:', ['Current × resistance', 'Current ÷ resistance', 'Power × time', 'Resistance ÷ current'], 0],
    ['eng', 1, 'The SI unit of force is the:', ['Newton', 'Joule', 'Watt', 'Pascal'], 0],
    ['eng', 1, 'Concrete is strong in:', ['Compression', 'Tension', 'Torsion only', 'Shear only'], 0],
    ['eng', 1, 'Power is the rate of doing:', ['Work', 'Force', 'Pressure', 'Current'], 0],
    ['eng', 2, 'Steel reinforcement is added to concrete beams mainly to resist:', ['Tension', 'Compression', 'Heat', 'Water'], 0],
    ['eng', 2, 'A 2 kW heater running for 3 hours uses:', ['6 kWh', '1.5 kWh', '5 kWh', '0.67 kWh'], 0],
    ['eng', 2, 'The factor of safety is the ratio of:', ['Failure load to working load', 'Working load to weight', 'Cost to benefit', 'Length to width'], 0],
    ['eng', 2, 'Bernoulli\'s principle states that in a flowing fluid, faster speed means:', ['Lower pressure', 'Higher pressure', 'Higher density', 'Lower temperature always'], 0],
    ['eng', 3, 'The critical path in project scheduling is:', ['The longest sequence of dependent tasks', 'The cheapest path', 'The shortest path', 'Tasks done in parallel'], 0],
    ['eng', 3, 'A PID controller combines proportional, integral and:', ['Derivative action', 'Digital action', 'Delay action', 'Direct action'], 0],
    ['eng', 3, 'Fatigue failure occurs under:', ['Repeated cyclic loading below the ultimate strength', 'A single large load', 'High temperature only', 'Pure compression'], 0],
    ['eng', 3, 'Life-cycle costing of infrastructure includes:', ['Construction, operation, maintenance and disposal costs', 'Construction costs only', 'Design fees only', 'Land only'], 0],
    ['eng', 4, 'The finite element method solves engineering problems by:', ['Dividing a structure into small elements and solving the system numerically', 'Testing full-size models only', 'Using exact formulas only', 'Ignoring boundary conditions'], 0],
    ['eng', 4, 'A Monte Carlo reliability analysis estimates failure probability by:', ['Simulating many random combinations of loads and strengths', 'One worst-case calculation', 'Expert opinion only', 'Historical cost data'], 0],
    ['eng', 4, 'In power systems, economic dispatch allocates generation to:', ['Meet demand at least cost within limits', 'Maximise voltage', 'Equalise plant sizes', 'Minimise transmission length only'], 0],
    ['eng', 4, 'The levelised cost of electricity divides lifetime discounted costs by:', ['Lifetime discounted energy output', 'Peak capacity', 'Construction time', 'Fuel price'], 0],
    // business management
    ['bus', 1, 'Planning, organising, leading and controlling are the:', ['Functions of management', 'Stages of production', 'Types of companies', 'Parts of marketing'], 0],
    ['bus', 1, 'The four Ps of marketing are product, price, place and:', ['Promotion', 'People', 'Profit', 'Planning'], 0],
    ['bus', 1, 'A sole proprietor:', ['Owns the business alone and has unlimited liability', 'Has limited liability', 'Must have shareholders', 'Is owned by the state'], 0],
    ['bus', 1, 'Break-even is where total revenue equals:', ['Total cost', 'Fixed cost only', 'Profit', 'Variable cost only'], 0],
    ['bus', 2, 'Fixed costs 6,000,000, price 10,000, variable cost 7,000 per unit. Break-even quantity is:', ['2,000 units', '600 units', '857 units', '6,000 units'], 0],
    ['bus', 2, 'Maslow\'s hierarchy places at the top:', ['Self-actualisation', 'Safety', 'Esteem', 'Belonging'], 0],
    ['bus', 2, 'A SWOT analysis looks at strengths, weaknesses, opportunities and:', ['Threats', 'Targets', 'Trends', 'Tasks'], 0],
    ['bus', 2, 'Span of control is:', ['The number of subordinates a manager supervises', 'The length of the supply chain', 'The budget a manager controls', 'Office space'], 0],
    ['bus', 3, 'Porter\'s five forces include the bargaining power of suppliers, buyers, threat of entrants, substitutes and:', ['Rivalry among competitors', 'Government policy', 'Technology', 'Inflation'], 0],
    ['bus', 3, 'The resource-based view says sustained advantage comes from resources that are:', ['Valuable, rare, hard to imitate and well organised', 'Cheap and common', 'Borrowed', 'Easy to copy'], 0],
    ['bus', 3, 'A balanced scorecard measures performance from financial, customer, internal process and:', ['Learning and growth perspectives', 'Tax perspectives', 'Legal perspectives', 'Competitor perspectives'], 0],
    ['bus', 3, 'Transformational leadership:', ['Inspires followers to exceed their own interests for a shared vision', 'Relies on rewards and punishments only', 'Avoids decisions', 'Controls every task'], 0],
    ['bus', 4, 'Structural equation modelling is often used in management research to:', ['Test relationships among latent constructs measured by several items', 'Forecast sales only', 'Count customers', 'Compute break-even'], 0],
    ['bus', 4, 'Common method bias arises when:', ['Variables are measured with the same instrument and respondent', 'Samples are large', 'Data are secondary', 'Variables are unrelated'], 0],
    ['bus', 4, 'Institutional theory explains organisations adopting practices because of:', ['Pressures for legitimacy (coercive, mimetic, normative)', 'Cost minimisation only', 'Random chance', 'Owner preference only'], 0],
    ['bus', 4, 'Dynamic capabilities refer to a firm\'s ability to:', ['Integrate, build and reconfigure resources as the environment changes', 'Keep routines fixed', 'Lower prices', 'Avoid change'], 0],
    // law
    ['law', 1, 'The supreme law of Tanzania is:', ['The Constitution', 'A presidential speech', 'A court ruling', 'A ministry circular'], 0],
    ['law', 1, 'A valid contract requires offer, acceptance and:', ['Consideration', 'A lawyer', 'Registration', 'A witness in every case'], 0],
    ['law', 1, 'In a criminal case, the case is brought by:', ['The state (Republic)', 'The victim only', 'The judge', 'The accused'], 0],
    ['law', 1, 'Negligence is a:', ['Tort (civil wrong)', 'Crime in every case', 'Contract term', 'Tax'], 0],
    ['law', 2, 'The standard of proof in a criminal trial is:', ['Beyond reasonable doubt', 'On a balance of probabilities', 'Prima facie', 'Any evidence'], 0],
    ['law', 2, 'A company has separate legal personality, as established in:', ['Salomon v Salomon & Co Ltd', 'Donoghue v Stevenson', 'Carlill v Carbolic Smoke Ball Co', 'R v Dudley and Stephens'], 0],
    ['law', 2, 'The doctrine of precedent means lower courts follow:', ['Decisions of higher courts', 'Their own preferences', 'Foreign statutes', 'Parliamentary debates'], 0],
    ['law', 2, 'Donoghue v Stevenson established the:', ['Neighbour principle (duty of care)', 'Postal rule', 'Separate personality of companies', 'Right to silence'], 0],
    ['law', 3, 'Lifting the corporate veil allows courts to:', ['Hold shareholders liable where the company is used for fraud', 'Close a company for losses', 'Tax shareholders twice', 'Change company names'], 0],
    ['law', 3, 'Judicial review examines whether a public decision was:', ['Lawful, rational and procedurally fair', 'Popular', 'Profitable', 'Cheap'], 0],
    ['law', 3, 'In Tanzania, all land is vested in:', ['The President as trustee for all citizens', 'Village chiefs', 'Private owners outright', 'Foreign investors'], 0],
    ['law', 3, 'Under the doctrine of frustration, a contract ends when:', ['Performance becomes impossible through no party\'s fault', 'One party changes its mind', 'Prices rise', 'A party is late'], 0],
    ['law', 4, 'Law and economics analyses legal rules mainly in terms of:', ['Efficiency and incentives', 'Religious values only', 'Historical origin only', 'Linguistic meaning'], 0],
    ['law', 4, 'The Coase theorem states that with low transaction costs, the efficient outcome:', ['Is reached regardless of who holds the legal right', 'Requires regulation', 'Depends on the court', 'Never happens'], 0],
    ['law', 4, 'Legal pluralism describes:', ['More than one legal system (state, customary, religious) operating together', 'A single national code', 'International law only', 'Many lawyers in a case'], 0],
    ['law', 4, 'Doctrinal legal research mainly analyses:', ['Statutes, cases and legal principles', 'Survey data only', 'Laboratory experiments', 'Market prices'], 0],
    // medicine & health
    ['med', 1, 'Malaria is transmitted by:', ['Female Anopheles mosquitoes', 'Contaminated water', 'Houseflies', 'Air droplets'], 0],
    ['med', 1, 'Oral rehydration solution is the first treatment for:', ['Dehydration from diarrhoea', 'Malaria', 'Broken bones', 'Tuberculosis'], 0],
    ['med', 1, 'Normal adult body temperature is about:', ['37 °C', '33 °C', '40 °C', '30 °C'], 0],
    ['med', 1, 'Vaccines protect by:', ['Training the immune system to recognise a disease', 'Killing all bacteria', 'Replacing blood', 'Lowering temperature'], 0],
    ['med', 2, 'Antibiotics are effective against:', ['Bacterial infections', 'Viral infections', 'Fungal spores only', 'All diseases'], 0],
    ['med', 2, 'Incidence measures:', ['New cases in a period', 'All existing cases at a point', 'Deaths only', 'Recoveries'], 0],
    ['med', 2, 'Hypertension is generally diagnosed when blood pressure is repeatedly at or above:', ['140/90 mmHg', '100/60 mmHg', '120/80 mmHg', '180/120 mmHg only'], 0],
    ['med', 2, 'Tuberculosis is caused by:', ['Mycobacterium tuberculosis', 'A virus', 'A parasite', 'A fungus'], 0],
    ['med', 3, 'Sensitivity of a diagnostic test is:', ['The proportion of true positives correctly identified', 'The proportion of true negatives identified', 'The overall accuracy', 'The cost per test'], 0],
    ['med', 3, 'A randomised controlled trial reduces:', ['Selection bias and confounding', 'Sample size needs', 'Costs', 'Ethical review'], 0],
    ['med', 3, 'The number needed to treat is:', ['1 divided by the absolute risk reduction', 'The relative risk', 'The odds ratio', 'The sample size'], 0],
    ['med', 3, 'Antiretroviral therapy aims to:', ['Suppress HIV viral load', 'Cure HIV completely', 'Vaccinate against HIV', 'Treat malaria'], 0],
    ['med', 4, 'A cost per QALY (quality-adjusted life year) is used in:', ['Cost-effectiveness analysis of health interventions', 'Hospital accounting only', 'Drug pricing by pharmacies', 'Insurance claims'], 0],
    ['med', 4, 'In survival analysis, the Cox model estimates:', ['Hazard ratios without specifying the baseline hazard', 'Mean survival only', 'Odds ratios', 'Incidence rates only'], 0],
    ['med', 4, 'A meta-analysis with high I² indicates:', ['Substantial heterogeneity between studies', 'No variation', 'Publication bias proven', 'A very large sample'], 0],
    ['med', 4, 'Catastrophic health expenditure is usually defined as out-of-pocket spending above:', ['A set share of household income or capacity to pay', 'Any amount', 'The minimum wage', 'Insurance premiums'], 0],
    // languages & linguistics
    ['lang', 1, 'A noun names:', ['A person, place, thing or idea', 'An action', 'A quality', 'A connection'], 0],
    ['lang', 1, 'Kiswahili belongs to the language family:', ['Bantu (Niger-Congo)', 'Semitic', 'Indo-European', 'Nilotic'], 0],
    ['lang', 1, 'A synonym is a word with:', ['A similar meaning', 'The opposite meaning', 'The same sound', 'No meaning'], 0],
    ['lang', 1, 'In Kiswahili, nouns are grouped into:', ['Noun classes', 'Genders only', 'Cases', 'Tones'], 0],
    ['lang', 2, 'A morpheme is:', ['The smallest unit of meaning', 'A sound', 'A sentence', 'A letter'], 0],
    ['lang', 2, 'Phonology studies:', ['Sound patterns of a language', 'Word meanings', 'Sentence structure', 'Language history'], 0],
    ['lang', 2, 'A pidgin that becomes a community\'s first language is a:', ['Creole', 'Dialect', 'Register', 'Jargon'], 0],
    ['lang', 2, 'Code-switching is:', ['Alternating between languages in one conversation', 'Translating documents', 'Learning a code', 'Writing in shorthand'], 0],
    ['lang', 3, 'Sociolinguistics examines:', ['How language varies with social factors', 'Brain injuries', 'Grammar rules only', 'Spelling'], 0],
    ['lang', 3, 'The Sapir-Whorf hypothesis concerns how language:', ['Influences thought', 'Evolves biologically', 'Is learned by children', 'Is written'], 0],
    ['lang', 3, 'Pragmatics studies:', ['Meaning in context', 'Sounds', 'Word formation', 'Alphabets'], 0],
    ['lang', 3, 'Language planning that decides which language is used in schools is:', ['Status and acquisition planning', 'Corpus planning only', 'Phonetics', 'Dialect mapping'], 0],
    ['lang', 4, 'Corpus linguistics relies on:', ['Large collections of real texts analysed systematically', 'Intuition only', 'Single interviews', 'Dictionaries only'], 0],
    ['lang', 4, 'Generative grammar (Chomsky) proposes that humans have:', ['An innate capacity for language (universal grammar)', 'No grammar', 'Only learned habits', 'One universal vocabulary'], 0],
    ['lang', 4, 'Critical discourse analysis studies how language:', ['Reflects and reproduces power relations', 'Is pronounced', 'Is spelled', 'Is translated'], 0],
    ['lang', 4, 'Language shift occurs when a community:', ['Gradually abandons its language for another', 'Adds new words', 'Writes in a new script', 'Changes accent'], 0],
    // ICT
    ['ict', 1, 'RAM is:', ['Temporary working memory', 'Permanent storage', 'A printer', 'An operating system'], 0],
    ['ict', 1, 'A strong password should:', ['Be long and mix letters, numbers and symbols', 'Be your name', 'Be short', 'Be shared with friends'], 0],
    ['ict', 1, 'A spreadsheet is best for:', ['Calculating and organising numbers in tables', 'Editing photos', 'Browsing the web', 'Sending SMS'], 0],
    ['ict', 1, 'Phishing is:', ['Tricking people into revealing information', 'A type of virus scan', 'Backing up files', 'A network cable'], 0],
    ['ict', 2, 'In a relational database, a primary key:', ['Uniquely identifies each record', 'Encrypts data', 'Links to the internet', 'Stores images'], 0],
    ['ict', 2, 'HTTPS differs from HTTP because it:', ['Encrypts data in transit', 'Is faster always', 'Works offline', 'Needs no server'], 0],
    ['ict', 2, 'The binary number 1011 equals in decimal:', ['11', '13', '9', '7'], 0],
    ['ict', 2, 'An IP address identifies:', ['A device on a network', 'A website\'s owner', 'A file type', 'A programming language'], 0],
    ['ict', 3, 'The time complexity of binary search on a sorted list is:', ['O(log n)', 'O(n)', 'O(n²)', 'O(1)'], 0],
    ['ict', 3, 'Database normalisation aims to:', ['Reduce redundancy and update anomalies', 'Speed up the internet', 'Encrypt data', 'Add duplicate records'], 0],
    ['ict', 3, 'Public-key cryptography uses:', ['A public key to encrypt and a private key to decrypt', 'One shared secret only', 'No keys', 'Passwords only'], 0],
    ['ict', 3, 'Agile software development emphasises:', ['Short iterations and working software with feedback', 'One long plan fixed at the start', 'No testing', 'Documentation over code'], 0],
    ['ict', 4, 'Overfitting in machine learning means a model:', ['Fits training data well but generalises poorly', 'Is too simple', 'Has no parameters', 'Always predicts the mean'], 0],
    ['ict', 4, 'Cross-validation is used to:', ['Estimate how a model performs on unseen data', 'Encrypt data', 'Compress files', 'Clean HTML'], 0],
    ['ict', 4, 'The technology acceptance model explains use through:', ['Perceived usefulness and perceived ease of use', 'Price only', 'Network speed only', 'Age only'], 0],
    ['ict', 4, 'A blockchain ledger is tamper-resistant mainly because:', ['Each block contains a hash of the previous block and copies are distributed', 'It is stored on one server', 'It has a password', 'It is encrypted with one key'], 0],
  ];
  // build the generated questions: q = text, o = options (correct first), stable ids g<template>_<variant>
  const GEN = [];
  T.forEach(([f, l, n, make], ti) => { for (let i = 0; i < Math.max(n, 16); i++) { cur = i; const [q, o] = make(i); if (o.length < 4 || GEN.some((x) => x.q === q)) continue; GEN.push({ id: 'g' + ti + '_' + i, f, l, q, o, a: 0 }); } });
  const Q12 = Q.concat(Q2.filter((x) => !Q.some((y) => y[2] === x[2]))); const out = Q12.concat(Q3.filter((x) => !Q12.some((y) => y[2] === x[2]))).map((x, i) => ({ id: 'q' + i, f: x[0], l: x[1], q: x[2], o: x[3], a: x[4] })).concat(GEN);
  // shuffle option order deterministically so the correct answer is not always first
  out.forEach((q, i) => {
    const k = (i * 7 + 3) % 4; if (!k) return;
    const opts = q.o.slice(); const correct = opts[q.a];
    const rot = opts.slice(k).concat(opts.slice(0, k));
    q.o = rot; q.a = rot.indexOf(correct);
  });
  if (typeof module !== 'undefined' && module.exports) module.exports = out; else root.EcoQuestions = out;
})(typeof window !== 'undefined' ? window : globalThis);
