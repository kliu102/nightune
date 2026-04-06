// Simple shared state for cross-component communication
let previousTab = 'Browse';

export function setPreviousTab(tab: string) {
  previousTab = tab;
}

export function getPreviousTab(): string {
  return previousTab;
}
