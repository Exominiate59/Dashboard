export type WidgetInstanceProps = {
  instanceId: string;
  initialConfig: Record<string, string>;
  refreshRate: number;
  onSave: (config: Record<string, string>) => void;
};
