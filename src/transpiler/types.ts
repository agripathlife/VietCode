import type { IdentifierMode, TargetLang } from '../types';

export type TokenType =
  | 'whitespace'
  | 'newline'
  | 'comment'
  | 'string'
  | 'template_start'
  | 'template_middle'
  | 'template_end'
  | 'identifier'
  | 'number'
  | 'punctuation'
  | 'operator';

export interface Token {
  type: TokenType;
  value: string;
  line: number;
  column: number;
}

export interface LineMapEntry {
  targetLine: number;
  sourceLine: number;
}

export interface TranspileResult {
  code: string;
  targetLang: TargetLang;
  identifierMode: IdentifierMode;
  lineMap: LineMapEntry[];
  replacedKeywords: number;
  normalizedIdentifiers: number;
  warnings: string[];
}
