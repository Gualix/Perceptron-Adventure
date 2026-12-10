export type ScreenId =
  | 'splash'
  | 'menu'
  | 'new-adventure'
  | 'intro'
  | 'character-creator'
  | 'continue'
  | 'settings'
  | 'credits'
  | 'account-mock'
  | 'admin-mock'
  | 'tech-demo-3d';

export type MenuActionId = 'new-adventure' | 'continue' | 'settings' | 'credits';

export interface MenuActionDefinition {
  readonly id: MenuActionId;
  readonly targetScreen: ScreenId;
  readonly labelKey: string;
  readonly descriptionKey: string;
  readonly isPrimary?: boolean;
}

export const MAIN_MENU_ACTIONS: readonly MenuActionDefinition[] = [
  {
    id: 'new-adventure',
    targetScreen: 'new-adventure',
    labelKey: 'menu.actions.newAdventure',
    descriptionKey: 'menu.descriptions.newAdventure',
    isPrimary: true,
  },
  {
    id: 'continue',
    targetScreen: 'continue',
    labelKey: 'menu.actions.continue',
    descriptionKey: 'menu.descriptions.continue',
  },
  {
    id: 'settings',
    targetScreen: 'settings',
    labelKey: 'menu.actions.settings',
    descriptionKey: 'menu.descriptions.settings',
  },
  {
    id: 'credits',
    targetScreen: 'credits',
    labelKey: 'menu.actions.credits',
    descriptionKey: 'menu.descriptions.credits',
  },
] as const;

export interface NavigationState {
  readonly current: ScreenId;
  readonly previous: ScreenId | null;
}

export function resolveInitialScreen(search: string): ScreenId {
  const params = new URLSearchParams(search);
  if (params.get('autostart') === '1') {
    return 'menu';
  }
  const requested = params.get('screen');
  if (requested === 'admin') {
    return 'admin-mock';
  }
  if (
    requested === 'splash' ||
    requested === 'menu' ||
    requested === 'new-adventure' ||
    requested === 'intro' ||
    requested === 'character-creator' ||
    requested === 'continue' ||
    requested === 'settings' ||
    requested === 'credits' ||
    requested === 'account-mock' ||
    requested === 'admin-mock' ||
    requested === 'tech-demo-3d'
  ) {
    return requested;
  }
  return 'splash';
}

export function createInitialNavigation(search = ''): NavigationState {
  return {
    current: resolveInitialScreen(search),
    previous: null,
  };
}

export function navigateToScreen(
  state: NavigationState,
  target: ScreenId
): NavigationState {
  if (state.current === target) {
    return state;
  }
  return {
    current: target,
    previous: state.current,
  };
}

export function navigateToHome(state: NavigationState): NavigationState {
  return navigateToScreen(state, 'splash');
}

export function navigateBack(state: NavigationState): NavigationState {
  if (state.current === 'splash') {
    return state;
  }
  if (state.current === 'menu') {
    return {
      current: 'splash',
      previous: 'menu',
    };
  }
  if (state.current === 'intro' || state.current === 'character-creator') {
    return {
      current: state.previous === 'menu' ? 'menu' : 'new-adventure',
      previous: state.current,
    };
  }
  if (state.previous === 'splash') {
    return {
      current: 'splash',
      previous: state.current,
    };
  }
  return {
    current: 'menu',
    previous: state.current,
  };
}

export function getNextFocusIndex(
  currentIndex: number,
  direction: 'up' | 'down' | 'home' | 'end',
  totalItems: number
): number {
  if (totalItems <= 0) {
    return 0;
  }
  if (direction === 'home') {
    return 0;
  }
  if (direction === 'end') {
    return totalItems - 1;
  }
  const normalized = ((currentIndex % totalItems) + totalItems) % totalItems;
  if (direction === 'down') {
    return (normalized + 1) % totalItems;
  }
  return (normalized - 1 + totalItems) % totalItems;
}
