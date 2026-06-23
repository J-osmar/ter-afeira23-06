import React from 'react';

interface KPICardProps {
  title: string;
  value: string;
  subtext: string;
  trend?: string;
  trendType?: 'positive' | 'negative' | 'accent' | 'neutral';
  icon: React.ReactNode;
  isOrange?: boolean;
}

const KPICard: React.FC<KPICardProps> = ({
  title,
  value,
  subtext,
  trend,
  trendType = 'neutral',
  icon,
  isOrange = false,
}) => {
  return (
    <div className={`glass-card kpi-card ${isOrange ? 'orange' : ''}`}>
      <div className="kpi-header">
        <span>{title}</span>
        <div className="kpi-icon">{icon}</div>
      </div>
      <div className="kpi-value">{value}</div>
      <div className={`kpi-footer ${trendType}`}>
        {trend && <span>{trend} </span>}
        {subtext}
      </div>
    </div>
  );
};

export default KPICard;
