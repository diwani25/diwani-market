/**
 * Number Formatting Utilities
 * ============================
 *
 * Provides language-aware number formatting for statistics and currency.
 */

import i18n from '../i18n';

/**
 * Format numbers with proper suffix positioning based on language
 *
 * @param {number} value - The number to format
 * @param {string} suffix - The suffix (e.g., '+', 'K', 'M')
 * @returns {string} Formatted string
 *
 * @example
 * // Arabic (RTL): "+150"
 * // English (LTR): "150+"
 */
export const formatStatNumber = (value, suffix = '+') => {
  if (!value && value !== 0) return '0';

  const formatted = Number(value).toLocaleString();
  const currentLang = i18n.language || 'ar';
  const isRTL = currentLang.toLowerCase().startsWith('ar');

  // RTL: suffix before number (e.g., "+150")
  // LTR: suffix after number (e.g., "150+")
  return isRTL ? `${suffix}${formatted}` : `${formatted}${suffix}`;
};

/**
 * Format currency with proper symbol positioning
 *
 * @param {number} amount - The amount to format
 * @param {string} currency - Currency code (default: 'SAR')
 * @returns {string} Formatted currency string
 *
 * @example
 * // Arabic: "١٥٠ ر.س"
 * // English: "SAR 150"
 */
export const formatCurrency = (amount, currency = 'SAR') => {
  if (!amount && amount !== 0) return `0 ${currency}`;

  const formatted = Number(amount).toLocaleString();
  const currentLang = i18n.language || 'ar';
  const isRTL = currentLang.toLowerCase().startsWith('ar');

  const currencySymbol = currency === 'SAR' ? 'ر.س' : currency;

  // RTL: number then currency (e.g., "150 ر.س")
  // LTR: currency then number (e.g., "SAR 150")
  return isRTL ? `${formatted} ${currencySymbol}` : `${currencySymbol} ${formatted}`;
};

/**
 * Format large numbers with K/M suffixes
 *
 * @param {number} value - The number to format
 * @returns {string} Formatted string with K/M suffix
 *
 * @example
 * formatLargeNumber(1500) // "1.5K"
 * formatLargeNumber(1500000) // "1.5M"
 */
export const formatLargeNumber = (value) => {
  if (!value && value !== 0) return '0';

  const num = Number(value);

  if (num >= 1000000) {
    return formatStatNumber((num / 1000000).toFixed(1), 'M');
  }

  if (num >= 1000) {
    return formatStatNumber((num / 1000).toFixed(1), 'K');
  }

  return formatStatNumber(num, '');
};

/**
 * Format percentage with proper symbol
 *
 * @param {number} value - The percentage value (0-100)
 * @param {number} decimals - Number of decimal places (default: 0)
 * @returns {string} Formatted percentage
 */
export const formatPercentage = (value, decimals = 0) => {
  if (!value && value !== 0) return '0%';

  const formatted = Number(value).toFixed(decimals);
  return `${formatted}%`;
};
