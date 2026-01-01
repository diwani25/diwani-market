/**
 * Security Configuration for Diwani Platform
 * Production-ready security settings
 */

// API Rate Limiting Configuration
export const RATE_LIMITS = {
  // Authentication endpoints
  LOGIN: {
    maxAttempts: 5,
    windowMs: 15 * 60 * 1000, // 15 minutes
    message: 'Too many login attempts. Please try again later.'
  },
  REGISTER: {
    maxAttempts: 3,
    windowMs: 60 * 60 * 1000, // 1 hour
    message: 'Too many registration attempts. Please try again later.'
  },
  OTP: {
    maxAttempts: 3,
    windowMs: 5 * 60 * 1000, // 5 minutes
    message: 'Too many OTP requests. Please wait before requesting again.'
  },
  PASSWORD_RESET: {
    maxAttempts: 3,
    windowMs: 60 * 60 * 1000, // 1 hour
    message: 'Too many password reset attempts. Please try again later.'
  },
  
  // API endpoints
  SEARCH: {
    maxAttempts: 60,
    windowMs: 60 * 1000, // 1 minute
    message: 'Too many search requests. Please slow down.'
  },
  ORDER: {
    maxAttempts: 10,
    windowMs: 60 * 1000, // 1 minute
    message: 'Too many order requests. Please wait.'
  },
  UPLOAD: {
    maxAttempts: 10,
    windowMs: 60 * 60 * 1000, // 1 hour
    message: 'Too many upload attempts. Please try again later.'
  }
};

// JWT Token Configuration
export const TOKEN_CONFIG = {
  ACCESS_TOKEN_EXPIRY: 15 * 60 * 1000, // 15 minutes
  REFRESH_TOKEN_EXPIRY: 7 * 24 * 60 * 60 * 1000, // 7 days
  REMEMBER_ME_EXPIRY: 30 * 24 * 60 * 60 * 1000, // 30 days
  TOKEN_REFRESH_THRESHOLD: 5 * 60 * 1000, // Refresh if less than 5 minutes left
};

// Session Configuration
export const SESSION_CONFIG = {
  IDLE_TIMEOUT: 30 * 60 * 1000, // 30 minutes
  WARNING_BEFORE_TIMEOUT: 5 * 60 * 1000, // Show warning 5 minutes before timeout
  HEARTBEAT_INTERVAL: 60 * 1000, // Send heartbeat every minute
  MAX_SESSIONS_PER_USER: 3, // Maximum concurrent sessions
};

// Password Policy
export const PASSWORD_POLICY = {
  MIN_LENGTH: 8,
  REQUIRE_UPPERCASE: true,
  REQUIRE_LOWERCASE: true,
  REQUIRE_NUMBER: true,
  REQUIRE_SPECIAL_CHAR: true,
  SPECIAL_CHARS: '!@#$%^&*()_+-=[]{}|;:,.<>?',
  PREVENT_COMMON_PASSWORDS: true,
  PREVENT_REUSE: 5, // Prevent reusing last 5 passwords
  EXPIRY_DAYS: 90, // Password expires after 90 days
};

// Content Security Policy
export const CSP_POLICY = {
  'default-src': ["'self'"],
  'script-src': [
    "'self'",
    "'unsafe-inline'", // Remove in production if possible
    'https://www.googletagmanager.com',
    'https://www.google-analytics.com',
  ],
  'style-src': [
    "'self'",
    "'unsafe-inline'",
    'https://fonts.googleapis.com',
  ],
  'font-src': [
    "'self'",
    'https://fonts.gstatic.com',
    'data:',
  ],
  'img-src': [
    "'self'",
    'data:',
    'blob:',
    'https:',
  ],
  'connect-src': [
    "'self'",
    process.env.REACT_APP_API_URL,
    'wss://*.diwanico.com',
    'https://*.diwanico.com',
  ],
  'media-src': ["'self'"],
  'object-src': ["'none'"],
  'frame-src': ["'self'"],
  'worker-src': ["'self'", 'blob:'],
  'form-action': ["'self'"],
  'frame-ancestors': ["'none'"],
  'base-uri': ["'self'"],
  'manifest-src': ["'self'"],
};

// CORS Configuration
export const CORS_CONFIG = {
  ALLOWED_ORIGINS: [
    'https://www.diwanico.com',
    'https://diwanico.com',
    'https://api.diwanico.com',
    process.env.NODE_ENV === 'development' ? 'http://localhost:3000' : null,
  ].filter(Boolean),
  ALLOWED_METHODS: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  ALLOWED_HEADERS: [
    'Content-Type',
    'Authorization',
    'X-Requested-With',
    'X-CSRF-Token',
    'Accept',
    'Accept-Language',
  ],
  CREDENTIALS: true,
  MAX_AGE: 86400, // 24 hours
};

// Input Validation Rules
export const VALIDATION_RULES = {
  // User inputs
  NAME: {
    minLength: 2,
    maxLength: 50,
    pattern: /^[\u0600-\u06FF\u0750-\u077Fa-zA-Z\s'-]+$/, // Arabic, English, spaces, apostrophes, hyphens
  },
  EMAIL: {
    pattern: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
    maxLength: 100,
  },
  PHONE: {
    pattern: /^(05|5)(5|0|3|6|4|9|1|8|7)([0-9]{7})$/, // Saudi phone format
    minLength: 9,
    maxLength: 10,
  },
  COMMERCIAL_REGISTRATION: {
    pattern: /^[0-9]{10}$/, // Saudi CR format
    length: 10,
  },
  
  // Product inputs
  PRICE: {
    min: 0,
    max: 999999999,
    decimalPlaces: 2,
  },
  QUANTITY: {
    min: 1,
    max: 999999,
  },
  DESCRIPTION: {
    minLength: 10,
    maxLength: 5000,
  },
};

// File Upload Security
export const FILE_UPLOAD_CONFIG = {
  // Allowed MIME types
  ALLOWED_TYPES: {
    IMAGE: ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'],
    DOCUMENT: ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
    SPREADSHEET: ['application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
  },
  
  // Max file sizes (in bytes)
  MAX_SIZE: {
    IMAGE: 5 * 1024 * 1024, // 5MB
    DOCUMENT: 10 * 1024 * 1024, // 10MB
    SPREADSHEET: 5 * 1024 * 1024, // 5MB
    TOTAL_PER_REQUEST: 50 * 1024 * 1024, // 50MB total
  },
  
  // File name restrictions
  FILE_NAME: {
    maxLength: 255,
    pattern: /^[a-zA-Z0-9_\-\.]+$/, // Alphanumeric, underscore, hyphen, dot only
  },
  
  // Virus scanning (if available)
  ENABLE_VIRUS_SCAN: true,
};

// XSS Protection
export const XSS_PROTECTION = {
  // HTML elements to strip
  BLOCKED_TAGS: ['script', 'iframe', 'object', 'embed', 'form', 'input', 'button'],
  
  // Attributes to strip
  BLOCKED_ATTRIBUTES: ['onclick', 'onload', 'onerror', 'onmouseover', 'javascript:', 'data:'],
  
  // Allowed HTML tags for rich text
  ALLOWED_TAGS: ['b', 'i', 'u', 'strong', 'em', 'p', 'br', 'ul', 'ol', 'li', 'a', 'h3', 'h4'],
  
  // Sanitize function
  sanitize: (input) => {
    if (!input) return '';
    
    // Basic XSS protection
    let sanitized = input
      .replace(/[<>]/g, '') // Remove angle brackets
      .replace(/javascript:/gi, '') // Remove javascript: protocol
      .replace(/on\w+=/gi, ''); // Remove event handlers
    
    return sanitized;
  }
};

// API Security Headers
export const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'X-XSS-Protection': '1; mode=block',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
};

// Encryption Configuration
export const ENCRYPTION_CONFIG = {
  ALGORITHM: 'AES-256-GCM',
  KEY_SIZE: 32,
  IV_SIZE: 16,
  TAG_SIZE: 16,
  SALT_ROUNDS: 10, // For bcrypt
  PBKDF2_ITERATIONS: 100000,
};

// Monitoring & Alerting
export const MONITORING_CONFIG = {
  // Events to track
  TRACK_EVENTS: {
    LOGIN_SUCCESS: true,
    LOGIN_FAILURE: true,
    REGISTRATION: true,
    PASSWORD_RESET: true,
    SUSPICIOUS_ACTIVITY: true,
    PERMISSION_DENIED: true,
    DATA_EXPORT: true,
  },
  
  // Alert thresholds
  ALERT_THRESHOLDS: {
    FAILED_LOGINS: 10, // Alert after 10 failed logins from same IP
    RATE_LIMIT_HITS: 50, // Alert after 50 rate limit hits
    ERROR_RATE: 0.05, // Alert if error rate > 5%
    RESPONSE_TIME: 3000, // Alert if response time > 3 seconds
  },
  
  // Sentry configuration
  SENTRY: {
    DSN: process.env.REACT_APP_SENTRY_DSN,
    ENVIRONMENT: process.env.REACT_APP_ENV || 'production',
    SAMPLE_RATE: process.env.NODE_ENV === 'production' ? 0.1 : 1.0,
  },
};

// CAPTCHA Configuration
export const CAPTCHA_CONFIG = {
  ENABLE: process.env.NODE_ENV === 'production',
  PROVIDER: 'recaptcha', // 'recaptcha' | 'hcaptcha' | 'cloudflare'
  SITE_KEY: process.env.REACT_APP_CAPTCHA_SITE_KEY,
  THRESHOLD: 0.5, // Minimum score for reCAPTCHA v3
  
  // Pages requiring CAPTCHA
  REQUIRED_FOR: {
    LOGIN: false, // Enable after 3 failed attempts
    REGISTRATION: true,
    PASSWORD_RESET: true,
    CONTACT_FORM: true,
  },
};

// Saudi-specific Compliance
export const SAUDI_COMPLIANCE = {
  // PDPL (Personal Data Protection Law)
  PDPL: {
    CONSENT_REQUIRED: true,
    DATA_RETENTION_DAYS: 365,
    RIGHT_TO_DELETE: true,
    DATA_PORTABILITY: true,
    BREACH_NOTIFICATION_HOURS: 72,
  },
  
  // ZATCA (Zakat, Tax and Customs Authority)
  ZATCA: {
    VAT_RATE: 0.15, // 15%
    INVOICE_REQUIRED: true,
    E_INVOICE_ENABLED: false, // Enable when ready
  },
  
  // NCA (National Cybersecurity Authority)
  NCA: {
    COMPLIANCE_LEVEL: 'ESSENTIAL', // ESSENTIAL | CORE | COMPREHENSIVE
    MFA_REQUIRED: false, // Enable for sensitive operations
    AUDIT_LOG_RETENTION_DAYS: 180,
  },
};

export default {
  RATE_LIMITS,
  TOKEN_CONFIG,
  SESSION_CONFIG,
  PASSWORD_POLICY,
  CSP_POLICY,
  CORS_CONFIG,
  VALIDATION_RULES,
  FILE_UPLOAD_CONFIG,
  XSS_PROTECTION,
  SECURITY_HEADERS,
  ENCRYPTION_CONFIG,
  MONITORING_CONFIG,
  CAPTCHA_CONFIG,
  SAUDI_COMPLIANCE,
};