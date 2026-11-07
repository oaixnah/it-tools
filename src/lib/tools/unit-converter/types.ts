export type UnitCategory =
  | "length"
  | "area"
  | "mass"
  | "temperature"
  | "speed"
  | "pressure"
  | "energy"
  | "data-capacity";

export type LengthUnitId =
  | "millimeter"
  | "centimeter"
  | "meter"
  | "kilometer"
  | "inch"
  | "foot"
  | "mile";

export type AreaUnitId =
  | "square-centimeter"
  | "square-meter"
  | "square-kilometer"
  | "hectare"
  | "square-foot"
  | "acre"
  | "square-mile";

export type MassUnitId =
  "milligram" | "gram" | "kilogram" | "metric-tonne" | "ounce" | "pound";

export type TemperatureUnitId = "celsius" | "fahrenheit" | "kelvin" | "rankine";

export type SpeedUnitId =
  | "meter-per-second"
  | "kilometer-per-hour"
  | "mile-per-hour"
  | "foot-per-second"
  | "knot";

export type PressureUnitId =
  | "pascal"
  | "kilopascal"
  | "megapascal"
  | "bar"
  | "pound-per-square-inch"
  | "standard-atmosphere"
  | "torr";

export type EnergyUnitId =
  | "joule"
  | "kilojoule"
  | "watt-hour"
  | "kilowatt-hour"
  | "calorie"
  | "kilocalorie";

export type DataCapacityUnitId =
  | "bit"
  | "byte"
  | "kilobit"
  | "kilobyte"
  | "megabit"
  | "megabyte"
  | "gigabit"
  | "gigabyte"
  | "kibibit"
  | "kibibyte"
  | "mebibit"
  | "mebibyte"
  | "gibibit"
  | "gibibyte";

export interface UnitIdByCategory {
  length: LengthUnitId;
  area: AreaUnitId;
  mass: MassUnitId;
  temperature: TemperatureUnitId;
  speed: SpeedUnitId;
  pressure: PressureUnitId;
  energy: EnergyUnitId;
  "data-capacity": DataCapacityUnitId;
}

export interface UnitDefinition<Id extends string = string> {
  id: Id;
  symbol: string;
}

export type UnitCatalog = {
  readonly [Category in UnitCategory]: readonly UnitDefinition<
    UnitIdByCategory[Category]
  >[];
};

export type UnitConversionRequest = {
  [Category in UnitCategory]: {
    category: Category;
    value: string;
    fromUnit: UnitIdByCategory[Category];
    toUnit: UnitIdByCategory[Category];
  };
}[UnitCategory];

export type UnitConversionResult = {
  [Category in UnitCategory]: {
    category: Category;
    inputValue: string;
    fromUnit: UnitIdByCategory[Category];
    convertedValue: string;
    toUnit: UnitIdByCategory[Category];
  };
}[UnitCategory];
