import {
  ArrowLeftRight,
  CalendarDays,
  ChartLine,
  CloudSun,
  Coins,
  CircleDollarSign,
  Gamepad2,
  Star,
  Swords,
  Trophy,
  type LucideIcon,
} from 'lucide-react';
import type { ComponentType } from 'react';

import MarketWidget from './MarketWidget';
import RiotWidget from './RiotWidget';
import WeatherWidget from './WeatherWidget';
import type { WidgetInstanceProps } from './types';

export type WidgetTypeMeta = {
  key: string;
  label: string;
  icon: LucideIcon;
  width: number;
  height: number;
  component: ComponentType<WidgetInstanceProps>;
};

export type ServiceMeta = {
  id: string;
  icon: LucideIcon;
  title: string;
  description: string;
  widgetTypes: WidgetTypeMeta[];
};

export const SERVICES: ServiceMeta[] = [
  {
    id: 'weather',
    icon: CloudSun,
    title: 'Météo',
    description: 'Température et prévisions pour la ville de votre choix.',
    widgetTypes: [
      {
        key: 'city_temperature',
        width: 3,
        height: 6,
        label: 'Température actuelle',
        icon: CloudSun,
        component: (props) => (
          <WeatherWidget
            mode="current"
            {...props}
          />
        ),
      },
      {
        key: 'forecast',
        width: 6,
        height: 6,
        label: 'Prévisions',
        icon: CalendarDays,
        component: (props) => (
          <WeatherWidget
            mode="forecast"
            {...props}
          />
        ),
      },
    ],
  },
  {
    id: 'riot',
    icon: Gamepad2,
    title: 'League of Legends',
    description: 'Classement, historique de matchs et maîtrise des champions.',
    widgetTypes: [
      {
        key: 'rank',
        width: 4,
        height: 5,
        label: 'Classement',
        icon: Trophy,
        component: (props) => (
          <RiotWidget
            mode="rank"
            {...props}
          />
        ),
      },
      {
        key: 'match_history',
        width: 4,
        height: 7,
        label: 'Derniers matchs',
        icon: Swords,
        component: (props) => (
          <RiotWidget
            mode="matches"
            {...props}
          />
        ),
      },
      {
        key: 'champion_mastery',
        width: 4,
        height: 6,
        label: 'Maîtrise des champions',
        icon: Star,
        component: (props) => (
          <RiotWidget
            mode="mastery"
            {...props}
          />
        ),
      },
    ],
  },
  {
    id: 'market',
    icon: CircleDollarSign,
    title: 'Crypto & devises',
    description: 'Cours des cryptomonnaies, historique et taux de change.',
    widgetTypes: [
      {
        key: 'crypto_price',
        label: 'Cours d’une crypto',
        icon: Coins,
        width: 3,
        height: 4,
        component: (props) => (
          <MarketWidget
            mode="price"
            {...props}
          />
        ),
      },
      {
        key: 'price_history',
        label: 'Historique des prix',
        icon: ChartLine,
        width: 6,
        height: 5,
        component: (props) => (
          <MarketWidget
            mode="history"
            {...props}
          />
        ),
      },
      {
        key: 'exchange_rate',
        label: 'Taux de change',
        icon: ArrowLeftRight,
        width: 3,
        height: 4,
        component: (props) => (
          <MarketWidget
            mode="rate"
            {...props}
          />
        ),
      },
    ],
  },
];

export function findWidgetType(serviceId: string, widgetKey: string): WidgetTypeMeta | null {
  const service = SERVICES.find((entry) => entry.id === serviceId);
  return service?.widgetTypes.find((entry) => entry.key === widgetKey) ?? null;
}
