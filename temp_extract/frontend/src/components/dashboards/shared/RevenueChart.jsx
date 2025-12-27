/**
 * RevenueChart - رسم بياني تفاعلي للإيرادات
 * ===========================================
 * 
 * رسم بياني متقدم مع:
 * - خطوط متعددة (إيرادات، طلبات، منتجات)
 * - تفاعل عند Hover
 * - اختيار الفترة (يومي، أسبوعي، شهري، سنوي)
 * - مقارنة الفترات
 * - توقعات (Forecasting)
 */

import React, { useState } from 'react';
import { cn } from '../../../lib/utils';
import { Button } from '../../ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../../ui/card';
import {
  ChartBarIcon,
  ArrowTrendingUpIcon,
  ArrowTrendingDownIcon
} from '@heroicons/react/24/outline';

// Simple Line Chart Component (بدون recharts للآن)
const SimpleLineChart = ({ data, metrics = ['revenue'] }) => {
  const maxValue = Math.max(...data.flatMap(d => metrics.map(m => d[m] || 0)));
  const minValue = Math.min(...data.flatMap(d => metrics.map(m => d[m] || 0)));
  const range = maxValue - minValue || 1;

  return (
    <div className="w-full h-64 relative">
      <svg viewBox="0 0 800 200" className="w-full h-full">
        {/* Grid Lines */}
        {[0, 1, 2, 3, 4].map(i => (
          <line
            key={i}
            x1="0"
            y1={i * 50}
            x2="800"
            y2={i * 50}
            stroke="#e5e7eb"
            strokeWidth="1"
          />
        ))}

        {/* Data Lines */}
        {metrics.map((metric, metricIdx) => {
          const points = data.map((d, idx) => {
            const x = (idx / (data.length - 1 || 1)) * 800;
            const y = 200 - ((d[metric] - minValue) / range) * 200;
            return `${x},${y}`;
          }).join(' ');

          const colors = ['#2563EB', '#10B981', '#F59E0B', '#EF4444'];
          const color = colors[metricIdx % colors.length];

          return (
            <polyline
              key={metric}
              points={points}
              fill="none"
              stroke={color}
              strokeWidth="2"
              strokeLinecap="round"
            />
          );
        })}

        {/* Data Points */}
        {metrics.map((metric, metricIdx) => {
          const colors = ['#2563EB', '#10B981', '#F59E0B', '#EF4444'];
          const color = colors[metricIdx % colors.length];

          return data.map((d, idx) => {
            const x = (idx / (data.length - 1 || 1)) * 800;
            const y = 200 - ((d[metric] - minValue) / range) * 200;
            return (
              <circle
                key={`${metric}-${idx}`}
                cx={x}
                cy={y}
                r="4"
                fill={color}
                className="hover:r-6 transition-all"
              />
            );
          });
        })}
      </svg>

      {/* X Axis Labels */}
      <div className="absolute bottom-0 left-0 right-0 flex justify-between px-4">
        {data.map((d, idx) => (
          <span key={idx} className="text-xs text-gray-500">
            {d.label || d.date}
          </span>
        ))}
      </div>
    </div>
  );
};

const RevenueChart = ({
  data = [],
  period = 'monthly',
  onPeriodChange,
  metrics = ['revenue'],
  showForecast = false,
  title = 'الإيرادات',
  className
}) => {
  const [selectedPeriod, setSelectedPeriod] = useState(period);

  const periods = [
    { value: 'daily', label: 'يومي' },
    { value: 'weekly', label: 'أسبوعي' },
    { value: 'monthly', label: 'شهري' },
    { value: 'yearly', label: 'سنوي' }
  ];

  const handlePeriodChange = (newPeriod) => {
    setSelectedPeriod(newPeriod);
    if (onPeriodChange) {
      onPeriodChange(newPeriod);
    }
  };

  // حساب الإحصائيات
  const stats = React.useMemo(() => {
    if (data.length === 0) return null;

    const lastValue = data[data.length - 1]?.[metrics[0]] || 0;
    const prevValue = data[data.length - 2]?.[metrics[0]] || 0;
    const change = prevValue !== 0 ? ((lastValue - prevValue) / prevValue) * 100 : 0;
    const total = data.reduce((sum, d) => sum + (d[metrics[0]] || 0), 0);
    const average = total / data.length;

    return {
      total,
      average,
      change,
      lastValue
    };
  }, [data, metrics]);

  return (
    <Card className={cn("", className)}>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle>{title}</CardTitle>
          <div className="flex items-center gap-2">
            {periods.map(p => (
              <Button
                key={p.value}
                variant={selectedPeriod === p.value ? 'default' : 'outline'}
                size="sm"
                onClick={() => handlePeriodChange(p.value)}
              >
                {p.label}
              </Button>
            ))}
          </div>
        </div>

        {/* Stats */}
        {stats && (
          <div className="flex items-center gap-6 mt-4">
            <div>
              <p className="text-sm text-gray-600">الإجمالي</p>
              <p className="text-2xl font-bold text-gray-900">
                {stats.total.toLocaleString('ar-SA')} ر.س
              </p>
            </div>
            <div>
              <p className="text-sm text-gray-600">المتوسط</p>
              <p className="text-2xl font-bold text-gray-900">
                {stats.average.toLocaleString('ar-SA')} ر.س
              </p>
            </div>
            <div>
              <p className="text-sm text-gray-600">التغيير</p>
              <div className="flex items-center gap-1">
                {stats.change >= 0 ? (
                  <ArrowTrendingUpIcon className="h-5 w-5 text-green-600" />
                ) : (
                  <ArrowTrendingDownIcon className="h-5 w-5 text-red-600" />
                )}
                <p className={cn(
                  "text-2xl font-bold",
                  stats.change >= 0 ? "text-green-600" : "text-red-600"
                )}>
                  {Math.abs(stats.change).toFixed(1)}%
                </p>
              </div>
            </div>
          </div>
        )}
      </CardHeader>
      <CardContent>
        {data.length === 0 ? (
          <div className="h-64 flex items-center justify-center text-gray-500">
            لا توجد بيانات
          </div>
        ) : (
          <SimpleLineChart data={data} metrics={metrics} />
        )}

        {/* Legend */}
        <div className="flex items-center gap-4 mt-4">
          {metrics.map((metric, idx) => {
            const colors = ['#2563EB', '#10B981', '#F59E0B', '#EF4444'];
            const color = colors[idx % colors.length];
            const labels = {
              revenue: 'الإيرادات',
              orders: 'الطلبات',
              products: 'المنتجات',
              customers: 'العملاء'
            };

            return (
              <div key={metric} className="flex items-center gap-2">
                <div
                  className="w-4 h-4 rounded-full"
                  style={{ backgroundColor: color }}
                />
                <span className="text-sm text-gray-600">
                  {labels[metric] || metric}
                </span>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
};

export default RevenueChart;



