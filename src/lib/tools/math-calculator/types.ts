export type PercentageOperation =
  "percentage-of" | "what-percentage" | "percentage-change";

export interface PercentageOfRequest {
  mode: "percentage";
  operation: "percentage-of";
  percentage: string;
  value: string;
}

export interface WhatPercentageRequest {
  mode: "percentage";
  operation: "what-percentage";
  part: string;
  whole: string;
}

export interface PercentageChangeRequest {
  mode: "percentage";
  operation: "percentage-change";
  original: string;
  current: string;
}

export type PercentageRequest =
  PercentageOfRequest | WhatPercentageRequest | PercentageChangeRequest;

export interface RatioSimplifyRequest {
  mode: "ratio";
  operation: "simplify";
  left: string;
  right: string;
}

export interface RatioSolveRequest {
  mode: "ratio";
  operation: "solve";
  left: string;
  right: string;
  targetLeft: string;
}

export type RatioRequest = RatioSimplifyRequest | RatioSolveRequest;

export interface AverageRequest {
  mode: "average";
  operation: "arithmetic-mean";
  values: string[];
}

export type CombinatoricsOperation =
  "factorial" | "permutation" | "combination";

export interface FactorialRequest {
  mode: "combinatorics";
  operation: "factorial";
  n: string;
}

export interface PermutationRequest {
  mode: "combinatorics";
  operation: "permutation";
  n: string;
  r: string;
}

export interface CombinationRequest {
  mode: "combinatorics";
  operation: "combination";
  n: string;
  r: string;
}

export type CombinatoricsRequest =
  FactorialRequest | PermutationRequest | CombinationRequest;

export type MathCalculatorRequest =
  PercentageRequest | RatioRequest | AverageRequest | CombinatoricsRequest;

export interface PercentageResult {
  mode: "percentage";
  operation: PercentageOperation;
  result: string;
}

export interface RatioSimplifyResult {
  mode: "ratio";
  operation: "simplify";
  left: string;
  right: string;
}

export interface RatioSolveResult {
  mode: "ratio";
  operation: "solve";
  result: string;
}

export type RatioResult = RatioSimplifyResult | RatioSolveResult;

export interface AverageResult {
  mode: "average";
  operation: "arithmetic-mean";
  count: string;
  sum: string;
  mean: string;
}

export interface CombinatoricsResult {
  mode: "combinatorics";
  operation: CombinatoricsOperation;
  result: string;
}

export type MathCalculatorResult =
  PercentageResult | RatioResult | AverageResult | CombinatoricsResult;
