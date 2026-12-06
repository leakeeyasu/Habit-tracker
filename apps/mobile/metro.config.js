const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

// Workspace root — two levels up from apps/mobile
const workspaceRoot = path.resolve(__dirname, '../..');
const projectRoot = __dirname;

const config = getDefaultConfig(projectRoot);

// 1. Watch the workspace root so Metro sees packages/shared
config.watchFolders = [workspaceRoot];

// 2. Resolve modules from workspace root node_modules first,
//    then fall back to the app's own node_modules
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, 'node_modules'),
  path.resolve(workspaceRoot, 'node_modules'),
];

// 3. Needed for monorepo symlinks
config.resolver.disableHierarchicalLookup = false;

module.exports = config;
