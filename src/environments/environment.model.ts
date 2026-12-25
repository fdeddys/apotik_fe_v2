export interface AppEnvironment {
  production: boolean;
  environmentName: 'development' | 'production' | 'cloud';
  apiEndpoint: string;
}
