import {
  Atom, BookOpen, Braces, Bug, Cloud, Code, Cpu, Database, FileType, Flame, GitBranch, Globe, Layers, Layout,
  Network, Package, Palette, Route, Server, Shield, Smartphone, Terminal, Triangle, Wind, Zap, type LucideIcon,
} from 'lucide-react';

export const MODULE_ICONS: Record<string, LucideIcon> = {
  'book-open': BookOpen, braces: Braces, atom: Atom, triangle: Triangle, 'file-type': FileType, layout: Layout,
  wind: Wind, server: Server, route: Route, flame: Flame, database: Database, network: Network,
  'git-branch': GitBranch, cloud: Cloud, code: Code, terminal: Terminal, cpu: Cpu, globe: Globe, shield: Shield,
  layers: Layers, package: Package, smartphone: Smartphone, zap: Zap, bug: Bug, palette: Palette,
};

export const ICON_NAMES = Object.keys(MODULE_ICONS);

export function ModuleIcon({ name, className, style }: { name: string; className?: string; style?: React.CSSProperties }) {
  const Icon = MODULE_ICONS[name] ?? BookOpen;
  return <Icon className={className} style={style} aria-hidden />;
}

export const COLOR_SWATCHES = [
  '#6366f1', '#38bdf8', '#34d399', '#f7c948', '#fb923c', '#f87171', '#f472b6', '#c084fc', '#2dd4bf', '#a1a1aa',
];
