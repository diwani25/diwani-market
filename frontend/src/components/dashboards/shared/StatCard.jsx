/**
 * StatCard - بطاقة إحصائية ذكية
 * ===============================
 * 
 * مكون يعرض إحصائية مع مؤشر نمو وتغيير
 * 
 * الميزات:
 * - قيمة رئيسية مع مؤشر نمو (سهم أخضر/أحمر)
 * - نسبة التغيير (يومي، أسبوعي، شهري)
 * - أيقونة ديناميكية
 * - لون ديناميكي حسب القيمة
 * - Animation عند التحديث
 */

import React from 'react';
import { cn } from '../../../lib/utils';
import { 
  ArrowUpIcon, 
  ArrowDownIcon,
  MinusIcon 
} from '@heroicons/react/24/outline';

const StatCard = ({
  title,
  value,
  change = null, // نسبة التغيير (مثال: +15.3 أو -5.2)
  period = 'يومي', // 'يومي', 'أسبوعي', 'شهري'
  icon: Icon,
  color = 'blue', // 'blue', 'green', 'yellow', 'red', 'purple'
  trend = null, // 'up', 'down', 'neutral'
  description,
  className,
  onClick,
  loading = false
}) => {
  // تحديد اللون
  const colorClasses = {
    blue: {
      bg: 'bg-blue-50',
      icon: 'text-blue-600',
      border: 'border-blue-200'
    },
    green: {
      bg: 'bg-green-50',
      icon: 'text-green-600',
      border: 'border-green-200'
    },
    yellow: {
      bg: 'bg-yellow-50',
      icon: 'text-yellow-600',
      border: 'border-yellow-200'
    },
    red: {
      bg: 'bg-red-50',
      icon: 'text-red-600',
      border: 'border-red-200'
    },
    purple: {
      bg: 'bg-purple-50',
      icon: 'text-purple-600',
      border: 'border-purple-200'
    }
  };

  const colors = colorClasses[color] || colorClasses.blue;

  // تحديد الاتجاه من نسبة التغيير
  const getTrend = () => {
    if (trend) return trend;
    if (change === null) return 'neutral';
    return change > 0 ? 'up' : change < 0 ? 'down' : 'neutral';
  };

  const currentTrend = getTrend();

  // تنسيق القيمة
  const formatValue = (val) => {
    if (typeof val === 'number') {
      if (val >= 1000000) return `${(val / 1000000).toFixed(1)}M`;
      if (val >= 1000) return `${(val / 1000).toFixed(1)}K`;
      return val.toLocaleString('ar-SA');
    }
    return val;
  };

  if (loading) {
    return (
      <div className={cn(
        "rounded-xl border bg-white p-6 shadow-sm",
        colors.border,
        className
      )}>
        <div className="animate-pulse">
          <div className="h-4 bg-gray-200 rounded w-1/2 mb-4"></div>
          <div className="h-8 bg-gray-200 rounded w-1/3 mb-2"></div>
          <div className="h-3 bg-gray-200 rounded w-1/4"></div>
        </div>
      </div>
    );
  }

  return (
    <div
      onClick={onClick}
      className={cn(
        "rounded-xl border bg-white p-6 shadow-sm transition-all duration-200",
        colors.border,
        onClick && "cursor-pointer hover:shadow-md hover:scale-[1.02]",
        className
      )}
    >
      <div className="flex items-start justify-between">
        <div className="flex-1">
          {/* العنوان */}
          <p className="text-sm font-medium text-gray-600 mb-1">{title}</p>
          
          {/* القيمة */}
          <p className="text-3xl font-bold text-gray-900 mb-2">
            {formatValue(value)}
          </p>

          {/* التغيير */}
          {change !== null && (
            <div className="flex items-center gap-1">
              {currentTrend === 'up' && (
                <ArrowUpIcon className="h-4 w-4 text-green-600" />
              )}
              {currentTrend === 'down' && (
                <ArrowDownIcon className="h-4 w-4 text-red-600" />
              )}
              {currentTrend === 'neutral' && (
                <MinusIcon className="h-4 w-4 text-gray-400" />
              )}
              <span
                className={cn(
                  "text-sm font-medium",
                  currentTrend === 'up' && "text-green-600",
                  currentTrend === 'down' && "text-red-600",
                  currentTrend === 'neutral' && "text-gray-500"
                )}
              >
                {Math.abs(change).toFixed(1)}%
              </span>
              <span className="text-sm text-gray-500">من {period}</span>
            </div>
          )}

          {/* الوصف */}
          {description && (
            <p className="text-xs text-gray-500 mt-2">{description}</p>
          )}
        </div>

        {/* الأيقونة */}
        {Icon && (
          <div className={cn(
            "p-3 rounded-lg",
            colors.bg
          )}>
            <Icon className={cn("h-6 w-6", colors.icon)} />
          </div>
        )}
      </div>
    </div>
  );
};

export default StatCard;



