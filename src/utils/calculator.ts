/**
 * Safe recursive-descent arithmetic expression evaluator for the built-in calculator.
 * Supports +, -, × (*), ÷ (/), and decimal numbers.
 */
export function evaluateExpression(expr: string): number {
  const normalized = expr
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-')
    .replace(/,/g, '')
    .trim();

  if (!normalized) return 0;

  // Strip trailing operators so live preview evaluates cleanly while typing e.g. "100 +"
  const cleaned = normalized.replace(/[+\-*/.]+$/, '');
  if (!cleaned) return 0;

  let pos = 0;

  function peek(): string {
    while (pos < cleaned.length && cleaned[pos] === ' ') pos++;
    return cleaned[pos] ?? '';
  }

  function consume(): string {
    const ch = peek();
    pos++;
    return ch;
  }

  function parseExpression(): number {
    let left = parseTerm();
    while (true) {
      const op = peek();
      if (op === '+' || op === '-') {
        consume();
        const right = parseTerm();
        left = op === '+' ? left + right : left - right;
      } else {
        break;
      }
    }
    return left;
  }

  function parseTerm(): number {
    let left = parseFactor();
    while (true) {
      const op = peek();
      if (op === '*' || op === '/') {
        consume();
        const right = parseFactor();
        if (op === '/') {
          left = right === 0 ? 0 : left / right;
        } else {
          left = left * right;
        }
      } else {
        break;
      }
    }
    return left;
  }

  function parseFactor(): number {
    const ch = peek();
    if (ch === '-') {
      consume();
      return -parseFactor();
    }
    if (ch === '+') {
      consume();
      return parseFactor();
    }
    let numStr = '';
    while (pos < cleaned.length && /[0-9.]/.test(cleaned[pos])) {
      numStr += cleaned[pos++];
    }
    const parsed = parseFloat(numStr);
    return Number.isFinite(parsed) ? parsed : 0;
  }

  const result = parseExpression();
  return Number.isFinite(result) ? result : 0;
}

export function formatCurrencyAmount(value: number, currencyDecimals = 2): string {
  if (!Number.isFinite(value)) return '0';
  if (Math.abs(value) < 1e-9) return '0';

  const abs = Math.abs(value);
  let maxDecimals = currencyDecimals;

  // Smart precision for small converted numbers (e.g. 100 LAK -> 0.06 KRW or 0.0046 USD)
  if (abs < 0.01) {
    maxDecimals = 6;
  } else if (abs < 1) {
    maxDecimals = 4;
  } else if (abs < 100 && currencyDecimals === 0) {
    maxDecimals = 2;
  } else if (abs >= 10000 && currencyDecimals > 0) {
    maxDecimals = 2;
  }

  const rounded = Number(value.toFixed(maxDecimals));
  return rounded.toLocaleString('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: maxDecimals,
  });
}

export function formatUnitRate(rate: number): string {
  if (!Number.isFinite(rate) || rate === 0) return '0';
  const abs = Math.abs(rate);
  if (abs >= 1000) return rate.toLocaleString('en-US', { maximumFractionDigits: 2 });
  if (abs >= 1) return rate.toLocaleString('en-US', { maximumFractionDigits: 4 });
  if (abs >= 0.01) return rate.toLocaleString('en-US', { maximumFractionDigits: 5 });
  return rate.toLocaleString('en-US', { maximumFractionDigits: 7 });
}

export function formatExpressionDisplay(expr: string): string {
  if (!expr) return '0';
  // Format numeric tokens with commas while preserving operators and trailing decimals
  return expr.replace(/\d+(\.\d*)?/g, (match) => {
    const [intPart, decPart] = match.split('.');
    const formattedInt = Number(intPart || '0').toLocaleString('en-US');
    return decPart !== undefined ? `${formattedInt}.${decPart}` : formattedInt;
  });
}
