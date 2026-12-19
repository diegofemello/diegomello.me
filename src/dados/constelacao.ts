export type TipoDeNo = 'tecnologia' | 'projeto' | 'empresa' | 'formacao' | 'ano';
export type Familia = 'projeto' | 'backend' | 'frontend' | 'nuvem' | 'ia' | 'dados' | 'trajetoria';

/**
 * Nó da constelação. `porte` 3 e 2 = projetos com rótulo grande; `familia` dá a cor; `en` = rótulo em inglês
 * quando difere. Nós `ano` não entram na constelação: marcam a trajetória (`destaque` = aglomerado maior).
 */
export interface No {
  id: string;
  tipo: TipoDeNo;
  rotulo: string;
  familia: Familia;
  porte: 1 | 2 | 3;
  en?: string;
  destaque?: boolean;
}

export const CORES_DAS_FAMILIAS: Record<Familia, string> = {
  projeto: '#ffd27a',
  backend: '#7ea6ff',
  frontend: '#ff7ab8',
  nuvem: '#5ee0c1',
  ia: '#b592ff',
  dados: '#ffa36b',
  trajetoria: '#9aa3bb',
};

const tecnologia = (id: string, rotulo: string, familia: Familia, en?: string): No =>
  en ? { id, tipo: 'tecnologia', rotulo, familia, porte: 1, en } : { id, tipo: 'tecnologia', rotulo, familia, porte: 1 };
const ano = (valor: number, destaque = false): No => ({
  id: `ano-${valor}`,
  tipo: 'ano',
  rotulo: String(valor),
  familia: 'trajetoria',
  porte: 1,
  destaque,
});

export const NOS: readonly No[] = [
  { id: 'bit', tipo: 'projeto', rotulo: 'Bit', familia: 'projeto', porte: 3 },
  { id: 'firjan', tipo: 'empresa', rotulo: 'Firjan', familia: 'projeto', porte: 3 },
  { id: 'harness-claude', tipo: 'projeto', rotulo: 'harness-claude', familia: 'projeto', porte: 2 },
  tecnologia('nestjs', 'NestJS', 'backend'),
  tecnologia('nodejs', 'Node.js', 'backend'),
  tecnologia('dotnet', '.NET 8', 'backend'),
  tecnologia('csharp', 'C#', 'backend'),
  tecnologia('rabbitmq', 'RabbitMQ', 'backend'),
  tecnologia('angular', 'Angular', 'frontend'),
  tecnologia('ionic', 'Ionic', 'frontend'),
  tecnologia('typescript', 'TypeScript', 'frontend'),
  tecnologia('storybook', 'Storybook', 'frontend'),
  tecnologia('design-system', 'Design system', 'frontend'),
  tecnologia('azure', 'Azure', 'nuvem'),
  tecnologia('azure-devops', 'Azure DevOps', 'nuvem'),
  tecnologia('terraform', 'Terraform', 'nuvem'),
  tecnologia('aks', 'AKS', 'nuvem'),
  tecnologia('docker', 'Docker', 'nuvem'),
  tecnologia('claude-code', 'Claude Code', 'ia'),
  tecnologia('mcp', 'MCP', 'ia'),
  tecnologia('agentes', 'Agentes', 'ia', 'Agents'),
  tecnologia('mongodb', 'MongoDB', 'dados'),
  tecnologia('redis', 'Redis', 'dados'),
  tecnologia('cosmos-db', 'Cosmos DB', 'dados'),
  tecnologia('app-insights', 'App Insights', 'nuvem'),
  tecnologia('gateway', 'gateway', 'backend'),
  tecnologia('pwa', 'PWA', 'frontend'),
  tecnologia('alexa', 'Alexa', 'ia'),
  tecnologia('discord', 'Discord', 'projeto'),
  { id: 'randstad', tipo: 'empresa', rotulo: 'Randstad', familia: 'trajetoria', porte: 1 },
  { id: 'eco-sistemas', tipo: 'empresa', rotulo: 'Eco Sistemas', familia: 'trajetoria', porte: 1 },
  { id: 'usp-esalq', tipo: 'formacao', rotulo: 'USP/Esalq', familia: 'trajetoria', porte: 1 },
  { id: 'az-900', tipo: 'formacao', rotulo: 'AZ-900', familia: 'trajetoria', porte: 1 },
  ano(2015),
  ano(2018),
  ano(2021, true),
  ano(2022, true),
  ano(2023),
  ano(2024),
  ano(2025),
  ano(2026),
];

const ligar = (origem: string, destinos: readonly string[]) => destinos.map((destino) => [origem, destino] as const);

export const LIGACOES: ReadonlyArray<readonly [string, string]> = [
  ...ligar('bit', [
    'nestjs', 'nodejs', 'rabbitmq', 'angular', 'ionic', 'typescript', 'mongodb', 'docker', 'claude-code', 'mcp',
    'agentes', 'gateway', 'pwa', 'alexa', 'discord', 'app-insights', 'azure',
  ]),
  ...ligar('firjan', [
    'dotnet', 'csharp', 'angular', 'ionic', 'nestjs', 'nodejs', 'storybook', 'design-system', 'azure', 'azure-devops',
    'terraform', 'aks', 'docker', 'claude-code', 'mcp', 'redis', 'cosmos-db', 'app-insights', 'typescript',
  ]),
  ...ligar('harness-claude', ['claude-code', 'mcp', 'agentes', 'nodejs', 'typescript']),
  ['nestjs', 'nodejs'],
  ['nestjs', 'typescript'],
  ['dotnet', 'csharp'],
  ['angular', 'typescript'],
  ['angular', 'ionic'],
  ['storybook', 'design-system'],
  ['azure', 'azure-devops'],
  ['azure', 'aks'],
  ['terraform', 'aks'],
  ['aks', 'docker'],
  ['claude-code', 'mcp'],
  ['claude-code', 'agentes'],
  ['gateway', 'rabbitmq'],
  ['gateway', 'nestjs'],
  ['pwa', 'angular'],
  ['pwa', 'ionic'],
  ['alexa', 'mcp'],
  ['mongodb', 'nestjs'],
  ['azure', 'cosmos-db'],
  ['azure', 'app-insights'],
  ['discord', 'gateway'],
  ['randstad', 'eco-sistemas'],
  ['eco-sistemas', 'firjan'],
  ['usp-esalq', 'firjan'],
  ['az-900', 'azure'],
];
