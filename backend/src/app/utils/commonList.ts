export type AccountsCategorization = {
  id: number;
  grp: string;
  name: string;
  order: number;
};

export const accountsCategorizationList = (): AccountsCategorization[] => [
  { id: 1, grp: 'AS', name: 'Long Term Assets/Fixed Assets', order: 2 },
  { id: 2, grp: 'AS', name: 'Short Term Assets/Current Assets', order: 1 },
  { id: 3, grp: 'LB', name: 'Long Term Liabilities/Fixed Liabilities', order: 2 },
  { id: 4, grp: 'LB', name: 'Short Term Liabilities/Short Liabilities', order: 1 },
  { id: 5, grp: 'OE', name: 'Capital', order: 1 },
  { id: 6, grp: 'OE', name: 'Retained Earnings', order: 2 },
  { id: 7, grp: 'EX', name: 'Operating Expenses', order: 1 },
  { id: 8, grp: 'EX', name: 'Non-Operating Expenses', order: 2 },
  { id: 9, grp: 'EX', name: 'Purchase', order: 3 },
  { id: 10, grp: 'RE', name: 'Sales Revenue', order: 1 },
  { id: 11, grp: 'RE', name: 'Others Revenue', order: 4 },
  { id: 12, grp: 'EX', name: 'Sales Return', order: 6 },
  { id: 13, grp: 'AS', name: 'Inventory', order: 3 },
  { id: 14, grp: 'EX', name: 'Cost of Sales', order: 7 },
  { id: 15, grp: 'RE', name: 'Purchase Return', order: 2 },
  { id: 16, grp: 'EX', name: 'Business Tax', order: 8 },
  { id: 17, grp: 'EX', name: 'Trade Discount (Sales)', order: 5 },
  { id: 18, grp: 'RE', name: 'Trade Discount (Purchase)', order: 3 },
  { id: 19, grp: 'EX', name: 'Import', order: 4 },
];
