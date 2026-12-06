export interface CurrencyDefinition {
  code: string;
  minorUnits: number;
  symbol: string;
  short: string;
  ascii: string;
  roundingStep: number;
  format: {
    decimalSeparator: string;
    groupSeparator: string;
    symbolFirst: boolean;
  };
}
