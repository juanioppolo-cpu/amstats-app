/**
 * ORC Performance - Formula Evaluator
 * Safely evaluates simple mathematical expressions and conditional IF statements
 * without using eval() to prevent security issues.
 */

// Evaluates a comparison condition like "soreness > 5" or "sleepHours < 6"
function evaluateCondition(cond: string, values: Record<string, any>): boolean {
  const operators = ['>=', '<=', '==', '>', '<'];
  let op = '';
  let index = -1;

  for (const o of operators) {
    index = cond.indexOf(o);
    if (index !== -1) {
      op = o;
      break;
    }
  }

  if (index === -1) return false;

  const leftExpr = cond.substring(0, index).trim();
  const rightExpr = cond.substring(index + op.length).trim();

  const leftVal = resolveToken(leftExpr, values);
  const rightVal = resolveToken(rightExpr, values);

  if (typeof leftVal === 'number' && typeof rightVal === 'number') {
    switch (op) {
      case '>': return leftVal > rightVal;
      case '<': return leftVal < rightVal;
      case '==': return leftVal === rightVal;
      case '>=': return leftVal >= rightVal;
      case '<=': return leftVal <= rightVal;
    }
  } else {
    // String comparisons or fallback
    const leftStr = String(leftVal);
    const rightStr = String(rightVal);
    switch (op) {
      case '==': return leftStr === rightStr;
      default: return false;
    }
  }

  return false;
}

// Helper to resolve token as variable or number or string literal
function resolveToken(token: string, values: Record<string, any>): any {
  token = token.trim();
  if (!token) return 0;

  // Check if string literal, e.g. "riesgo" or 'riesgo'
  if ((token.startsWith('"') && token.endsWith('"')) || (token.startsWith("'") && token.endsWith("'"))) {
    return token.slice(1, -1);
  }

  // Check if boolean
  if (token === 'true') return true;
  if (token === 'false') return false;

  // Check if variable
  if (token in values) {
    const val = values[token];
    return typeof val === 'number' ? val : (isNaN(Number(val)) ? val : Number(val));
  }

  // Check if number
  const num = Number(token);
  if (!isNaN(num)) return num;

  return token; // fallback
}

// Simple arithmetic evaluator supporting +, -, *, / and parentheses
function evaluateArithmetic(expr: string, values: Record<string, any>): number {
  // Replace variables with values
  // Find all variable names: words starting with letter, excluding IF
  const varRegex = /\b(?!IF\b)[a-zA-Z_][a-zA-Z0-9_]*\b/g;
  let normalized = expr.replace(varRegex, (match) => {
    if (match in values) {
      const val = values[match];
      return typeof val === 'number' ? String(val) : (isNaN(Number(val)) ? '0' : String(Number(val)));
    }
    return '0';
  });

  // Safe evaluation using basic math parser
  try {
    // Strip anything except numbers, operators, dots, and parentheses for safety
    normalized = normalized.replace(/[^0-9+\-*/().]/g, '');
    
    // Evaluate using a simple calculator parser
    return parseSimpleExpression(normalized);
  } catch (e) {
    console.error('Error evaluating math expr:', expr, e);
    return 0;
  }
}

// Simple recursive expression parser for +, -, *, /
function parseSimpleExpression(expr: string): number {
  if (!expr) return 0;

  // Handle parentheses first
  let parenIndex;
  while ((parenIndex = expr.indexOf('(')) !== -1) {
    let count = 1;
    let endParen = -1;
    for (let i = parenIndex + 1; i < expr.length; i++) {
      if (expr[i] === '(') count++;
      else if (expr[i] === ')') count--;
      if (count === 0) {
        endParen = i;
        break;
      }
    }
    if (endParen === -1) break; // mismatched paren
    const inner = expr.substring(parenIndex + 1, endParen);
    const innerResult = parseSimpleExpression(inner);
    expr = expr.substring(0, parenIndex) + innerResult + expr.substring(endParen + 1);
  }

  // Handle Addition/Subtraction (lowest precedence, evaluated left to right)
  // To evaluate left to right correctly, find the last operator
  let opIndex = -1;
  let opType = '';
  
  for (let i = expr.length - 1; i >= 0; i--) {
    if (expr[i] === '+' || expr[i] === '-') {
      // Check that it's not a scientific notation sign or negative sign at start
      if (i > 0 && ['+', '-', '*', '/'].includes(expr[i - 1])) continue;
      opIndex = i;
      opType = expr[i];
      break;
    }
  }

  if (opIndex !== -1) {
    const left = parseSimpleExpression(expr.substring(0, opIndex));
    const right = parseSimpleExpression(expr.substring(opIndex + 1));
    return opType === '+' ? left + right : left - right;
  }

  // Handle Multiplication/Division (higher precedence)
  for (let i = expr.length - 1; i >= 0; i--) {
    if (expr[i] === '*' || expr[i] === '/') {
      opIndex = i;
      opType = expr[i];
      break;
    }
  }

  if (opIndex !== -1) {
    const left = parseSimpleExpression(expr.substring(0, opIndex));
    const right = parseSimpleExpression(expr.substring(opIndex + 1));
    if (opType === '*') return left * right;
    return right === 0 ? 0 : left / right;
  }

  const num = Number(expr);
  return isNaN(num) ? 0 : num;
}

/**
 * Evaluates a template formula given a set of field values.
 * Formats:
 * - Simple: "field_a + field_b * 0.5"
 * - Conditional: "IF(soreness > 5, 'Riesgo', 'OK')"
 */
export function evaluateFormula(formula: string, values: Record<string, any>): any {
  formula = formula.trim();
  if (!formula) return '';

  // Check if it's an IF statement
  if (formula.toUpperCase().startsWith('IF(') && formula.endsWith(')')) {
    // Extract parameters
    // Format: IF(condition, trueValue, falseValue)
    // Find the parameters split by comma at top level
    const inner = formula.substring(3, formula.length - 1);
    const args: string[] = [];
    let current = '';
    let parenCount = 0;
    let inQuote = false;
    let quoteChar = '';

    for (let i = 0; i < inner.length; i++) {
      const char = inner[i];
      if ((char === '"' || char === "'") && (i === 0 || inner[i - 1] !== '\\')) {
        if (!inQuote) {
          inQuote = true;
          quoteChar = char;
        } else if (char === quoteChar) {
          inQuote = false;
        }
      }

      if (!inQuote) {
        if (char === '(') parenCount++;
        else if (char === ')') parenCount--;
      }

      if (char === ',' && parenCount === 0 && !inQuote) {
        args.push(current);
        current = '';
      } else {
        current += char;
      }
    }
    args.push(current);

    if (args.length !== 3) {
      console.warn('Invalid IF formula args count:', formula, args);
      return 'Error Formula';
    }

    const cond = args[0].trim();
    const trueValExpr = args[1].trim();
    const falseValExpr = args[2].trim();

    const conditionResult = evaluateCondition(cond, values);
    const targetExpr = conditionResult ? trueValExpr : falseValExpr;

    return resolveToken(targetExpr, values);
  }

  // Otherwise, it's an arithmetic math expression
  return evaluateArithmetic(formula, values);
}

/**
 * Validates formula variables against list of pre-existing allowed field IDs.
 * Returns null if valid, or string message describing the validation error.
 */
export function validateFormula(formula: string, allowedFieldIds: string[]): string | null {
  formula = formula.trim();
  if (!formula) return 'La fórmula no puede estar vacía';

  // Extract variables
  const varRegex = /\b(?!IF\b)[a-zA-Z_][a-zA-Z0-9_]*\b/g;
  const variables = formula.match(varRegex) || [];

  for (const v of variables) {
    // If it's a numeric constant skip it (though varRegex shouldn't match pure numbers)
    if (!isNaN(Number(v))) continue;
    if (v === 'true' || v === 'false') continue;

    if (!allowedFieldIds.includes(v)) {
      return `El campo "${v}" referenciado en la fórmula no existe o se encuentra después de este campo.`;
    }
  }

  // Quick IF args check
  if (formula.toUpperCase().startsWith('IF(')) {
    if (!formula.endsWith(')')) {
      return 'Mala sintaxis: El condicional IF debe cerrar con paréntesis ")".';
    }
  }

  return null;
}
