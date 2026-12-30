import React from 'react';
import type { MetricsOverview } from '../services/apiFactory';

interface MetricsOverviewCardsProps {
  metrics: MetricsOverview | null;
  isLoading: boolean;
}

const MetricsOverviewCards: React.FC<MetricsOverviewCardsProps> = ({ metrics, isLoading }) => {
  const formatHours = (hours: number | null) => {
    if (hours === null) return '-';
    if (hours < 1) return `${Math.round(hours * 60)}m`;
    if (hours < 24) return `${hours.toFixed(1)}h`;
    return `${(hours / 24).toFixed(1)}d`;
  };

  const formatPercent = (percent: number | null) => (percent === null ? '-' : `${percent.toFixed(1)}%`);

  const cards = [
    {
      title: 'Avg Resolution Time',
      value: metrics ? formatHours(metrics.avg_resolution_hours) : '-',
      color: 'blue',
      description: 'Average time to resolve issues'
    },
    {
      title: 'Open Issues',
      value: metrics ? metrics.open_issues.toString() : '-',
      color: 'orange',
      description: `${metrics?.total_issues || 0} total issues`
    },
    {
      title: 'SLA Compliance',
      value: metrics ? formatPercent(metrics.sla_compliance) : '-',
      color: metrics && metrics.sla_compliance !== null && metrics.sla_compliance < 75 ? 'red' : 'green',
      description: 'Resolved by their due date'
    },
    {
      title: 'Active Users',
      value: metrics ? metrics.active_users.toString() : '-',
      color: 'purple',
      description: 'Active in last 7 days'
    },
    {
      title: 'Resolved This Period',
      value: metrics ? metrics.resolved_this_period.toString() : '-',
      color: 'green',
      description: 'Issues completed'
    },
    {
      title: 'First Response Time',
      value: metrics ? formatHours(metrics.avg_first_response_hours) : '-',
      color: 'teal',
      description: 'Average time to first response'
    }
  ];

  const getColorClasses = (color: string) => {
    const colors: Record<string, { bg: string; text: string; border: string }> = {
      blue: { bg: 'bg-white', text: 'text-gray-900', border: 'border-gray-200' },
      orange: { bg: 'bg-white', text: 'text-gray-900', border: 'border-gray-200' },
      green: { bg: 'bg-white', text: 'text-gray-900', border: 'border-gray-200' },
      yellow: { bg: 'bg-white', text: 'text-gray-900', border: 'border-gray-200' },
      red: { bg: 'bg-white', text: 'text-red-600', border: 'border-gray-200' },
      purple: { bg: 'bg-white', text: 'text-gray-900', border: 'border-gray-200' },
      teal: { bg: 'bg-white', text: 'text-gray-900', border: 'border-gray-200' }
    };
    return colors[color] || colors.blue;
  };

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4 mb-6">
        {[...Array(6)].map((_, i) => (
          <div key={i} className="bg-white rounded-xl shadow-md border border-gray-200 p-6 animate-pulse">
            <div className="h-4 bg-gray-200 rounded w-24 mb-4"></div>
            <div className="h-8 bg-gray-200 rounded w-16 mb-2"></div>
            <div className="h-3 bg-gray-200 rounded w-32"></div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4 mb-6">
      {cards.map((card, index) => {
        const colors = getColorClasses(card.color);
        return (
          <div
            key={index}
            className={`bg-white rounded-lg border ${colors.border} p-4`}
          >
            <h3 className="text-sm font-medium text-gray-600 mb-1">
              {card.title}
            </h3>
            <div className={`text-2xl font-semibold tabular-nums ${colors.text} mb-1`}>
              {card.value}
            </div>
            <p className="text-xs text-gray-500">
              {card.description}
            </p>
          </div>
        );
      })}
    </div>
  );
};

export default MetricsOverviewCards;

