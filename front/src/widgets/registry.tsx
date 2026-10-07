import {
  ArrowLeftRight,
  Braces,
  CalendarRange,
  CalendarDays,
  ChartLine,
  CloudSun,
  Coins,
  CircleDollarSign,
  GitBranch,
  GitCommitHorizontal,
  GitPullRequest,
  Gamepad2,
  Star,
  Swords,
  Trophy,
  type LucideIcon,
} from 'lucide-react';
import type { ComponentType } from 'react';

import GithubWidget from './GithubWidget';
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
  {
    id: 'github',
    icon: GitBranch,
    title: 'GitHub',
    description: 'Dépôts, commits, contributions, langages et pull requests.',
    widgetTypes: [
      {
        key: 'repositories',
        label: 'Dépôts',
        icon: Star,
        width: 4,
        height: 5,
        component: (props) => (
          <GithubWidget
            mode="repositories"
            {...props}
          />
        ),
      },
      {
        key: 'repo_commits',
        label: 'Commits d’un dépôt',
        icon: GitCommitHorizontal,
        width: 6,
        height: 5,
        component: (props) => (
          <GithubWidget
            mode="commits"
            {...props}
          />
        ),
      },
      {
        key: 'contributions',
        label: 'Contributions',
        icon: CalendarRange,
        width: 6,
        height: 4,
        component: (props) => (
          <GithubWidget
            mode="contributions"
            {...props}
          />
        ),
      },
      {
        key: 'languages',
        label: 'Langages',
        icon: Braces,
        width: 3,
        height: 5,
        component: (props) => (
          <GithubWidget
            mode="languages"
            {...props}
          />
        ),
      },
      {
        key: 'pull_requests',
        label: 'Pull requests',
        icon: GitPullRequest,
        width: 4,
        height: 5,
        component: (props) => (
          <GithubWidget
            mode="pulls"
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
